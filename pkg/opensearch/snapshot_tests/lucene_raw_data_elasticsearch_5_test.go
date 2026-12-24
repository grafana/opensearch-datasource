package snapshot_tests

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"testing"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/opensearch-datasource/pkg/opensearch"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newElasticsearch5TestDsSettings() *backend.DataSourceInstanceSettings {
	return &backend.DataSourceInstanceSettings{
		JSONData: json.RawMessage(`{
			"database":"opensearch_dashboards_sample_data_flights",
			"flavor":"elasticsearch",
			"version":"5.6.16",
			"timeField":"timestamp",
			"interval":"Daily",
			"timeInterval":"1s",
			"maxConcurrentShardRequests":42
		}`),
		Database: "[testdb-]YYYY.MM.DD",
		URL:      "http://localhost:9200",
	}
}

func Test_raw_data_request_elasticsearch_5(t *testing.T) {
	queries, err := setUpDataQueriesFromFileWithFixedTimeRange(t, "testdata/lucene_raw_data.query_input.json")
	require.NoError(t, err)
	var interceptedRequest []byte
	openSearchDatasource := opensearch.OpenSearchDatasource{
		HttpClient: &http.Client{
			// we don't assert the response in this test
			Transport: &queryDataTestRoundTripper{body: []byte(`{"responses":[]}`), statusCode: 200, requestCallback: func(req *http.Request) error {
				interceptedRequest, err = io.ReadAll(req.Body)
				if err != nil {
					return err
				}
				return req.Body.Close()
			}},
		},
	}

	_, err = openSearchDatasource.QueryData(context.Background(), &backend.QueryDataRequest{
		PluginContext: backend.PluginContext{DataSourceInstanceSettings: newElasticsearch5TestDsSettings()},
		Queries:       queries,
	})
	require.NoError(t, err)

	lines := bytes.Split(bytes.TrimSpace(interceptedRequest), []byte("\n"))
	require.Len(t, lines, 2)
	var body map[string]interface{}
	require.NoError(t, json.Unmarshal(lines[1], &body))
	assert.Equal(t, []interface{}{"timestamp"}, body["docvalue_fields"])
	assert.NotContains(t, body, "fields")
}

func Test_raw_data_response_elasticsearch_5(t *testing.T) {
	// Elasticsearch 5.x returns the requested docvalue_fields of a date field as epoch milliseconds
	responseFromElasticsearch := []byte(`{"responses":[{"hits":{"total":1,"hits":[{"_index":"flights","_type":"doc","_id":"1","_source":{"FlightNum":"BJ4UMEM","timestamp":"2023-04-09T14:54:34"},"fields":{"timestamp":[1681052074000]}}]}}]}`)
	queries, err := setUpDataQueriesFromFileWithFixedTimeRange(t, "testdata/lucene_raw_data.query_input.json")
	require.NoError(t, err)
	openSearchDatasource := opensearch.OpenSearchDatasource{
		HttpClient: &http.Client{
			Transport: &queryDataTestRoundTripper{body: responseFromElasticsearch, statusCode: 200, requestCallback: func(req *http.Request) error { return nil }},
		},
	}

	result, err := openSearchDatasource.QueryData(context.Background(), &backend.QueryDataRequest{
		PluginContext: backend.PluginContext{DataSourceInstanceSettings: newElasticsearch5TestDsSettings()},
		Queries:       queries,
	})
	require.NoError(t, err)

	responseForRefIdA, ok := result.Responses["A"]
	require.True(t, ok)
	require.NoError(t, responseForRefIdA.Error)
	require.Len(t, responseForRefIdA.Frames, 1)
	timeField, _ := responseForRefIdA.Frames[0].FieldByName("timestamp")
	require.NotNil(t, timeField)
	require.Equal(t, 1, timeField.Len())
	actual, ok := timeField.ConcreteAt(0)
	require.True(t, ok)
	assert.Equal(t, time.Date(2023, time.April, 9, 14, 54, 34, 0, time.UTC), actual)
}
