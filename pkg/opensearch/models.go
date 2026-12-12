package opensearch

import (
	"context"
	"time"

	"github.com/bitly/go-simplejson"
	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/opensearch-datasource/pkg/opensearch/client"
	"github.com/grafana/opensearch-datasource/pkg/utils"
)

// Query represents the time series query model of the datasource
type Query struct {
	RawQuery        string `json:"query"`
	QueryType       string `json:"queryType"`
	luceneQueryType string
	BucketAggs      []*BucketAgg `json:"bucketAggs"`
	Metrics         []*MetricAgg `json:"metrics"`
	Alias           string       `json:"alias"`
	Interval        time.Duration
	RefID           string
	Format          string
	TimeRange       backend.TimeRange
	TracesSize      string `json:"tracesSize"`
	Index           string `json:"index"`

	// serviceMapInfo is used on the backend to pass information for service map queries
	serviceMapInfo serviceMapInfo
}

// queryHandler is an interface for handling queries of the same type
type queryHandler interface {
	processQuery(q *Query) error
	executeQueries(ctx context.Context) (*backend.QueryDataResponse, error)
}

// BucketAgg represents a bucket aggregation of the time series query model of the datasource
type BucketAgg struct {
	Field    string           `json:"field"`
	ID       string           `json:"id"`
	Settings *simplejson.Json `json:"settings"`
	Type     string           `json:"type"`
}

// MetricAgg represents a metric aggregation of the time series query model of the datasource
type MetricAgg struct {
	Field             string            `json:"field"`
	Hide              bool              `json:"hide"`
	ID                string            `json:"id"`
	PipelineAggregate string            `json:"pipelineAgg"`
	PipelineVariables map[string]string `json:"pipelineVariables"`
	Settings          *simplejson.Json  `json:"settings"`
	Meta              *simplejson.Json  `json:"meta"`
	Type              string            `json:"type"`
}

type serviceMapInfo struct {
	Type       ServiceMapQueryType
	Parameters client.StatsParameters
}

type ServiceMapQueryType int

const (
	Not ServiceMapQueryType = iota
	ServiceMap
	Stats
	Prefetch
)

var metricAggType = map[string]string{
	"count":          "Count",
	"avg":            "Average",
	"sum":            "Sum",
	"max":            "Max",
	"min":            "Min",
	"extended_stats": "Extended Stats",
	"percentiles":    "Percentiles",
	"cardinality":    "Unique Count",
	"moving_avg":     "Moving Average",
	"moving_fn":      "Moving Function",
	"cumulative_sum": "Cumulative Sum",
	"derivative":     "Derivative",
	"bucket_script":  "Bucket Script",
	"sum_bucket":     "Sum Bucket",
	"max_bucket":     "Max Bucket",
	"min_bucket":     "Min Bucket",
	"avg_bucket":     "Average Bucket",
	"raw_document":   "Raw Document",
}

var extendedStats = map[string]string{
	"avg":                        "Avg",
	"min":                        "Min",
	"max":                        "Max",
	"sum":                        "Sum",
	"count":                      "Count",
	"std_deviation":              "Std Dev",
	"std_deviation_bounds_upper": "Std Dev Upper",
	"std_deviation_bounds_lower": "Std Dev Lower",
}

var pipelineAggType = map[string]string{
	"moving_avg":     "moving_avg",
	"moving_fn":      "moving_fn",
	"cumulative_sum": "cumulative_sum",
	"derivative":     "derivative",
	"bucket_script":  "bucket_script",
}

var pipelineAggWithMultipleBucketPathsType = map[string]string{
	"bucket_script": "bucket_script",
}

// Sibling pipeline aggregations are composite metrics: they emit a hidden
// terms aggregation (group-by field with an inner stat) plus an OpenSearch
// sibling pipeline aggregation over it. They are deliberately not part of
// pipelineAggType, whose buckets_path machinery references other metric rows.
var siblingPipelineAggType = map[string]string{
	"sum_bucket": "sum_bucket",
	"max_bucket": "max_bucket",
	"min_bucket": "min_bucket",
	"avg_bucket": "avg_bucket",
}

// siblingAggOuterName maps a sibling pipeline aggregation type to the word
// used for its outer operation in generated series names, e.g. "Sum of Max".
var siblingAggOuterName = map[string]string{
	"sum_bucket": "Sum",
	"max_bucket": "Max",
	"min_bucket": "Min",
	"avg_bucket": "Average",
}

var validSiblingInnerStats = map[string]struct{}{
	"max": {},
	"min": {},
	"sum": {},
	"avg": {},
}

const (
	defaultSiblingInnerStat   = "max"
	defaultSiblingBucketLimit = 500
	// maxSiblingBucketLimit is a conservative cap just below OpenSearch's
	// default search.max_buckets ceiling (65536), which bounds the total buckets
	// a request may create across all aggregations.
	maxSiblingBucketLimit = 65535
)

func isSiblingPipelineAgg(metricType string) bool {
	_, ok := siblingPipelineAggType[metricType]
	return ok
}

// siblingInnerStat returns the stat computed per group by a sibling pipeline aggregation,
// falling back to the default when the setting is missing or unknown.
func siblingInnerStat(m *MetricAgg) string {
	inner := m.Settings.Get("metric").MustString()
	if _, ok := validSiblingInnerStats[inner]; !ok {
		return defaultSiblingInnerStat
	}
	return inner
}

// siblingBucketLimit returns the number of groups (terms size) of a sibling pipeline
// aggregation, defaulting invalid values and capping at maxSiblingBucketLimit.
func siblingBucketLimit(m *MetricAgg) int {
	limit := utils.StringToIntWithDefaultValue(m.Settings.Get("limit").MustString(), defaultSiblingBucketLimit)
	if limit < 1 {
		return defaultSiblingBucketLimit
	}
	if limit > maxSiblingBucketLimit {
		return maxSiblingBucketLimit
	}
	return limit
}

func isPipelineAgg(metricType string) bool {
	if _, ok := pipelineAggType[metricType]; ok {
		return true
	}
	return false
}

func isPipelineAggWithMultipleBucketPaths(metricType string) bool {
	if _, ok := pipelineAggWithMultipleBucketPathsType[metricType]; ok {
		return true
	}
	return false
}

func describeMetric(metricType, field string) string {
	text := metricAggType[metricType]
	if metricType == countType {
		return text
	}
	return text + " " + field
}

// Query Types
const (
	Lucene = "lucene"
	PPL    = "PPL"
)

// PPL date time type formats
const (
	pplTSFormat   = "2006-01-02 15:04:05.999999"
	pplDateFormat = "2006-01-02"
)
