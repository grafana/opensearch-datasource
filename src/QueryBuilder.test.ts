import { QueryBuilder } from './QueryBuilder';
import { Flavor } from './types';
import { DateHistogram } from './components/QueryEditor/BucketAggregationsEditor/aggregations';

describe('QueryBuilder', () => {
  const builder = new QueryBuilder({ timeField: '@timestamp', version: '2.19.0', flavor: Flavor.OpenSearch });

  describe('getDateHistogramAgg time zone', () => {
    const agg = (settings: DateHistogram['settings']): DateHistogram => ({ id: '2', type: 'date_histogram', settings });

    it('adds time_zone when the time zone is not UTC', () => {
      expect(builder.getDateHistogramAgg(agg({ interval: '1d', timeZone: 'America/New_York', offset: '' }))).toEqual(
        expect.objectContaining({ time_zone: 'America/New_York', interval: '1d' })
      );
    });

    it.each(['utc', 'UTC', '', undefined])('does not add time_zone for %p', (timeZone) => {
      expect(builder.getDateHistogramAgg(agg({ interval: '1d', timeZone, offset: '' }))).not.toHaveProperty(
        'time_zone'
      );
    });

    it('keeps the offset and extended bounds alongside time_zone', () => {
      expect(builder.getDateHistogramAgg(agg({ interval: 'auto', timeZone: 'Europe/Amsterdam', offset: '2h' }))).toEqual({
        field: '@timestamp',
        interval: '$__interval',
        min_doc_count: 0,
        extended_bounds: { min: '$timeFrom', max: '$timeTo' },
        format: 'epoch_millis',
        offset: '2h',
        time_zone: 'Europe/Amsterdam',
      });
    });
  });

  describe('serial_diff', () => {
    const build = (lag: string | undefined) =>
      builder.build({
        refId: 'A',
        metrics: [
          { id: '3', type: 'sum', field: 'value' },
          { id: '2', type: 'serial_diff', field: '3', ...(lag !== undefined && { settings: { lag } }) },
        ],
        bucketAggs: [{ id: '4', type: 'date_histogram', field: '@timestamp' }],
      } as any);

    it('uses the referenced metric as buckets_path and casts lag to a number', () => {
      const serialDiff = build('5').aggs['4'].aggs['2'].serial_diff;
      expect(serialDiff.buckets_path).toBe('3');
      expect(serialDiff.lag).toBe(5);
    });

    it('omits lag when it is not set', () => {
      expect(build(undefined).aggs['4'].aggs['2'].serial_diff).not.toHaveProperty('lag');
    });
  });
});
