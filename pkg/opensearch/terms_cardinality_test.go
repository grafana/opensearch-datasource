package opensearch

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/grafana/opensearch-datasource/pkg/opensearch/client"
	"github.com/grafana/opensearch-datasource/pkg/utils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTermsBucketProduct_Counts(t *testing.T) {
	const ceiling int64 = 58981
	agg := func(id, size string) *BucketAgg {
		return &BucketAgg{ID: id, Type: termsType, Settings: utils.NewJsonFromAny(map[string]interface{}{"size": size})}
	}

	tests := []struct {
		name     string
		aggs     []*BucketAgg
		counts   map[string]int64
		expected int64
	}{
		{name: "count below the estimate replaces it", aggs: []*BucketAgg{agg("2", "0")}, counts: map[string]int64{"2": 15}, expected: 15},
		{name: "count above the estimate is ignored", aggs: []*BucketAgg{agg("2", "5")}, counts: map[string]int64{"2": 1000}, expected: 85},
		{name: "aggregation without a count keeps the estimate", aggs: []*BucketAgg{agg("2", "5")}, counts: map[string]int64{"3": 1}, expected: 85},
		{name: "counts apply to each nested terms", aggs: []*BucketAgg{agg("2", "0"), agg("3", "0")}, counts: map[string]int64{"2": 15, "3": 4}, expected: 60},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := termsBucketProduct(tt.aggs, 5, ceiling, tt.counts)
			assert.Equal(t, tt.expected, got, "the bucket budget uses the wrong number of terms buckets")
		})
	}
}

func TestHasZeroMinDocCount(t *testing.T) {
	tests := []struct {
		name     string
		settings map[string]interface{}
		expected bool
	}{
		{name: "string zero", settings: map[string]interface{}{"min_doc_count": "0"}, expected: true},
		{name: "number zero", settings: map[string]interface{}{"min_doc_count": 0}, expected: true},
		{name: "string one", settings: map[string]interface{}{"min_doc_count": "1"}, expected: false},
		{name: "unset", settings: map[string]interface{}{}, expected: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := hasZeroMinDocCount(&BucketAgg{Settings: utils.NewJsonFromAny(tt.settings)})
			assert.Equal(t, tt.expected, got, "a terms aggregation that returns empty values gets a count, or the reverse")
		})
	}
}

// TestTermsCardinality_IntervalBudget covers issue #1172: "No limit" on a 4-shard
// index gives a worst case of 3040 terms buckets. That left fewer than 20 time
// buckets and failed the query, even when the field had only a few values.
func TestTermsCardinality_IntervalBudget(t *testing.T) {
	from := time.Date(2026, 8, 25, 0, 0, 0, 0, time.UTC)
	to := from.Add(24 * time.Hour)

	cardinality := func(value float64) *client.MultiSearchResponse {
		return &client.MultiSearchResponse{Responses: []*client.SearchResponse{{
			Aggregations: map[string]interface{}{"2": map[string]interface{}{"value": value}},
		}}}
	}

	tests := []struct {
		name string
		// index is unique per case, because the shard count cache is process-wide.
		index        string
		termsSize    string
		minDocCount  string
		missing      string
		shards       int
		cardinality  *client.MultiSearchResponse
		lookupErr    error
		wantRequests int
		wantInterval string
		wantErr      bool
	}{
		{
			name: "few real values keep the natural interval", index: "i1172-few",
			termsSize: "0", minDocCount: "1", shards: 4, cardinality: cardinality(15),
			wantRequests: 2, wantInterval: "1m",
		},
		{
			name: "many real values keep the worst case", index: "i1172-many",
			termsSize: "0", minDocCount: "1", shards: 4, cardinality: cardinality(100000),
			wantRequests: 1, wantErr: true,
		},
		{
			name: "missing value is counted too", index: "i1172-missing",
			termsSize: "0", minDocCount: "1", missing: "none", shards: 4, cardinality: cardinality(15),
			wantRequests: 2, wantInterval: "1m",
		},
		{
			name: "lookup error in the response keeps the worst case", index: "i1172-response-error",
			termsSize: "0", minDocCount: "1", shards: 4,
			cardinality: &client.MultiSearchResponse{Responses: []*client.SearchResponse{{
				Error: map[string]interface{}{"type": "search_phase_execution_exception"},
			}}},
			wantRequests: 1, wantErr: true,
		},
		{
			name: "failed lookup keeps the worst case", index: "i1172-fail",
			termsSize: "0", minDocCount: "1", shards: 4, cardinality: cardinality(15), lookupErr: errors.New("lookup failed"),
			wantRequests: 1, wantErr: true,
		},
		{
			name: "min_doc_count 0 sends no lookup", index: "i1172-mdc0",
			termsSize: "0", minDocCount: "0", shards: 4, cardinality: cardinality(15),
			wantRequests: 0, wantErr: true,
		},
		{
			name: "budget that does not raise the interval sends no lookup", index: "i1172-small",
			termsSize: "5", minDocCount: "1", shards: 1, cardinality: cardinality(3),
			wantRequests: 1, wantInterval: "1m",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := newFakeClient(client.OpenSearch, "2.3.0")
			c.numberOfShards = tt.shards
			var lookups []*client.MultiSearchRequest
			c.executeMultisearch = func(r *client.MultiSearchRequest) (*client.MultiSearchResponse, error) {
				body, err := json.Marshal(r.Requests[0])
				require.NoError(t, err)
				if !strings.Contains(string(body), `"cardinality"`) {
					return &client.MultiSearchResponse{}, nil
				}
				lookups = append(lookups, r)
				return tt.cardinality, tt.lookupErr
			}

			termsSettings := map[string]string{"size": tt.termsSize, "min_doc_count": tt.minDocCount}
			if tt.missing != "" {
				termsSettings["missing"] = tt.missing
			}
			settingsJSON, err := json.Marshal(termsSettings)
			require.NoError(t, err)

			result, err := executeTsdbQuery(c, fmt.Sprintf(`{
				"index": %q,
				"query": "host:web*",
				"bucketAggs": [
					{"type": "terms", "field": "host", "id": "2", "settings": %s},
					{"type": "date_histogram", "field": "@timestamp", "id": "3", "settings": {"interval": "auto"}}
				],
				"metrics": [{"type": "count", "id": "1"}]
			}`, tt.index, settingsJSON), from, to, 15*time.Second)
			require.NoError(t, err)

			if tt.wantErr {
				assert.Error(t, result.Responses["A"].Error, "the query runs although the bucket budget cannot hold it")
			} else {
				require.NoError(t, result.Responses["A"].Error, "the query fails although the field has few values")
				last := c.multisearchRequests[len(c.multisearchRequests)-1]
				assert.Equal(t, tt.wantInterval, last.Requests[0].Interval.Text, "the graph does not get the resolution it had before the bucket budget")
			}
			assert.Equal(t, tt.wantRequests, len(c.multisearchRequests), "OpenSearch gets the wrong number of searches")

			if len(lookups) == 0 {
				return
			}
			lookup := lookups[0].Requests[0]
			body, err := json.Marshal(lookup)
			require.NoError(t, err)
			assert.Equal(t, tt.index, lookup.IndexOverride, "the lookup counts values in another index")
			assert.Equal(t, 0, lookup.Size, "the lookup fetches documents it does not need")
			wantAgg := `"cardinality":{"field":"host"}`
			if tt.missing != "" {
				wantAgg = fmt.Sprintf(`"cardinality":{"field":"host","missing":%q}`, tt.missing)
			}
			assert.Contains(t, string(body), wantAgg, "the lookup counts another field, or skips the documents without the field")
			assert.Contains(t, string(body), `"query":"host:web*"`, "the lookup ignores the Lucene query, so it counts other documents")
			assert.Contains(t, string(body), fmt.Sprintf(`"gte":%d,"lte":%d`, from.UnixMilli(), to.UnixMilli()), "the lookup counts values outside the time range")
		})
	}
}
