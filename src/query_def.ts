import { DateHistogram } from './components/QueryEditor/BucketAggregationsEditor/aggregations';
import {
  ExtendedStat,
  MetricAggregation,
  MovingAverageModelOption,
  MetricAggregationType,
} from './components/QueryEditor/MetricAggregationsEditor/aggregations';
import { metricAggregationConfig, pipelineOptions } from './components/QueryEditor/MetricAggregationsEditor/utils';
import { DefaultQueryMode, LuceneQueryType } from './types';
import { PPLFormatType } from 'components/QueryEditor/PPLQueryEditor/PPLFormatEditor/FormatEditor';

export const extendedStats: ExtendedStat[] = [
  { label: 'Avg', value: 'avg' },
  { label: 'Min', value: 'min' },
  { label: 'Max', value: 'max' },
  { label: 'Sum', value: 'sum' },
  { label: 'Count', value: 'count' },
  { label: 'Std Dev', value: 'std_deviation' },
  { label: 'Std Dev Upper', value: 'std_deviation_bounds_upper' },
  { label: 'Std Dev Lower', value: 'std_deviation_bounds_lower' },
];

export const movingAvgModelOptions: MovingAverageModelOption[] = [
  { label: 'Simple', value: 'simple' },
  { label: 'Linear', value: 'linear' },
  { label: 'Exponentially Weighted', value: 'ewma' },
  { label: 'Holt Linear', value: 'holt' },
  { label: 'Holt Winters', value: 'holt_winters' },
];

export function defaultMetricAgg(id = '1', type: MetricAggregationType = 'count'): MetricAggregation {
  return { id, type, ...metricAggregationConfig[type].defaults } as MetricAggregation;
}

export function defaultBucketAgg(id = '1'): DateHistogram {
  return { type: 'date_histogram', id, settings: { interval: 'auto' } };
}

export const DEFAULT_QUERY_MODES: Array<{ value: DefaultQueryMode; label: string }> = [
  { value: 'metrics', label: 'Metric' },
  { value: 'logs', label: 'Logs' },
  { value: 'raw_data', label: 'Raw Data' },
  { value: 'raw_document', label: 'Raw Document' },
  { value: 'traces', label: 'Traces' },
];

/**
 * Coerces the value stored in `jsonData.defaultQueryMode` to a valid mode, falling back to `metrics`.
 */
export function coerceDefaultQueryMode(mode: unknown): DefaultQueryMode {
  return DEFAULT_QUERY_MODES.some((m) => m.value === mode) ? (mode as DefaultQueryMode) : 'metrics';
}

const DEFAULT_MODE_TO_LUCENE_TYPE: Record<DefaultQueryMode, LuceneQueryType> = {
  metrics: LuceneQueryType.Metric,
  logs: LuceneQueryType.Logs,
  raw_data: LuceneQueryType.RawData,
  raw_document: LuceneQueryType.RawDocument,
  traces: LuceneQueryType.Traces,
};

/**
 * Converts the `defaultQueryMode` datasource setting to a Lucene query type.
 */
export function defaultQueryModeToLuceneQueryType(mode: DefaultQueryMode): LuceneQueryType {
  return DEFAULT_MODE_TO_LUCENE_TYPE[mode];
}

/**
 * The metric type that a new query of the given Lucene query type starts with.
 */
export function luceneQueryTypeToMetricType(type: LuceneQueryType | undefined): MetricAggregationType {
  switch (type) {
    case LuceneQueryType.Logs:
      return 'logs';
    case LuceneQueryType.RawData:
      return 'raw_data';
    case LuceneQueryType.RawDocument:
      return 'raw_document';
    default:
      return 'count';
  }
}

/**
 * Resolves the Lucene query type used to initialize a query. What the query already contains wins over the
 * datasource default, so existing queries keep their type.
 */
export function resolveInitLuceneQueryType(
  query: { luceneQueryType?: LuceneQueryType; metrics?: Array<{ type: MetricAggregationType }> },
  datasourceDefault: DefaultQueryMode
): LuceneQueryType {
  const firstMetric = query.metrics?.[0];
  return (
    query.luceneQueryType ??
    (firstMetric ? metricAggregationConfig[firstMetric.type]?.impliedLuceneQueryType : undefined) ??
    defaultQueryModeToLuceneQueryType(datasourceDefault)
  );
}

export function defaultPPLFormat(): PPLFormatType {
  return 'table';
}

export const findMetricById = (metrics: MetricAggregation[], id: MetricAggregation['id']) =>
  metrics.find((metric) => metric.id === id);

export function hasMetricOfType(target: any, type: string): boolean {
  return target && target.metrics && target.metrics.some((m: any) => m.type === type);
}

// Even if we have type guards when building a query, we currently have no way of getting this information from the response.
// We should try to find a better (type safe) way of doing the following 2.
export function isPipelineAgg(metricType: MetricAggregationType) {
  return metricType in pipelineOptions;
}

export function isPipelineAggWithMultipleBucketPaths(metricType: MetricAggregationType) {
  return !!metricAggregationConfig[metricType].supportsMultipleBucketPaths;
}
