package opensearch

import (
	"context"
	"strconv"

	"github.com/grafana/opensearch-datasource/pkg/opensearch/client"
	"github.com/grafana/opensearch-datasource/pkg/tsdb"
)

// termsCardinality counts the distinct values of each terms field of q among the
// documents that q matches, keyed by terms aggregation ID. It sends one search
// with a cardinality aggregation per terms field. The count is approximate, and
// less accurate above the default precision threshold of 3000 values. It returns
// nil when the search fails, so the caller keeps its worst-case estimate.
//
// A terms aggregation with min_doc_count 0 also returns values that match no
// document, so it gets no count.
func (h *luceneHandler) termsCardinality(ctx context.Context, q *Query, fromMs, toMs int64) map[string]int64 {
	ms := client.NewMultiSearchRequestBuilder(h.client.GetFlavor(), h.client.GetVersion())
	b := ms.Search(tsdb.Interval{})
	if q.Index != "" {
		b.SetIndex(q.Index)
	}
	b.Size(0)
	addQueryFilters(b.Query().Bool().Filter(), q, h.client.GetConfiguredFields().TimeField, fromMs, toMs)

	aggBuilder := b.Agg()
	ids := make([]string, 0)
	for _, bucketAgg := range q.BucketAggs {
		if bucketAgg.Type != termsType || bucketAgg.Field == "" || hasZeroMinDocCount(bucketAgg) {
			continue
		}
		missing, missingErr := bucketAgg.Settings.Get("missing").String()
		aggBuilder.Metric(bucketAgg.ID, "cardinality", bucketAgg.Field, func(a *client.MetricAggregation) {
			if missingErr == nil {
				a.Settings["missing"] = missing
			}
		})
		ids = append(ids, bucketAgg.ID)
	}
	if len(ids) == 0 {
		return nil
	}

	req, err := ms.Build()
	if err != nil {
		return nil
	}
	res, err := h.client.ExecuteMultisearch(ctx, req)
	if err != nil || len(res.Responses) != 1 {
		return nil
	}

	counts := make(map[string]int64, len(ids))
	for _, id := range ids {
		agg, ok := res.Responses[0].Aggregations[id].(map[string]interface{})
		if !ok {
			continue
		}
		if value, ok := agg["value"].(float64); ok {
			counts[id] = int64(value)
		}
	}
	return counts
}

// hasZeroMinDocCount reports whether a terms aggregation has min_doc_count 0. The
// setting arrives as a number or as a string, the same as size.
func hasZeroMinDocCount(bucketAgg *BucketAgg) bool {
	setting := bucketAgg.Settings.Get("min_doc_count")
	if n, err := setting.Int(); err == nil {
		return n == 0
	}
	if s, err := setting.String(); err == nil {
		n, err := strconv.Atoi(s)
		return err == nil && n == 0
	}
	return false
}
