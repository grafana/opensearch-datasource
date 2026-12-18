import { MetricAggregation } from '../MetricAggregationsEditor/aggregations';
import { createOrderByOptionsFromMetrics } from './utils';

describe('createOrderByOptionsFromMetrics', () => {
  it('returns options for the metrics in the query', () => {
    const metrics: MetricAggregation[] = [
      { id: '1', type: 'count' },
      { id: '2', type: 'avg', field: 'bytes' },
    ];

    expect(createOrderByOptionsFromMetrics(metrics).map((o) => o.value)).toEqual(
      expect.arrayContaining(['_term', '_count', '1', '2'])
    );
  });

  it.each(['moving_avg', 'moving_fn', 'derivative', 'cumulative_sum', 'bucket_script'] as const)(
    'does not return an option for the %s pipeline aggregation',
    (agg) => {
      const metrics = [
        { id: '1', type: 'count' },
        { id: '3', type: agg, field: '1' },
      ] as MetricAggregation[];

      const values = createOrderByOptionsFromMetrics(metrics).map((o) => o.value);
      expect(values).toContain('1');
      expect(values).not.toContain('3');
    }
  );

  it.each(['sum_bucket', 'max_bucket', 'min_bucket', 'avg_bucket'] as const)(
    'does not return an option for the %s sibling pipeline aggregation',
    (agg) => {
      const metrics: MetricAggregation[] = [
        { id: '1', type: 'count' },
        { id: '3', type: agg, field: 'bytes', settings: { groupBy: 'host' } },
      ];

      const values = createOrderByOptionsFromMetrics(metrics).map((o) => o.value);
      expect(values).toContain('1');
      expect(values).not.toContain('3');
    }
  );
});
