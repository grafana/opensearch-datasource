import {
  AdHocVariableFilter,
  CoreApp,
  CustomVariableSupport,
  DataFrame,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceInstanceSettings,
  DateTime,
  Field,
  FieldType,
  MetricFindValue,
  SupplementaryQueryType,
  TimeRange,
  toUtc,
  VariableSupportType,
} from '@grafana/data';
import _ from 'lodash';
import { enhanceDataFrame, OpenSearchDatasource } from './opensearchDatasource';
import { extractSQLQuery } from './variables';
import { DataSourceWithBackend } from '@grafana/runtime';
import { Flavor, LuceneQueryType, OpenSearchOptions, OpenSearchQuery, QueryType } from './types';
import { DateHistogram, Filters } from './components/QueryEditor/BucketAggregationsEditor/aggregations';
import { matchers } from './dependencies/matchers';
import { firstValueFrom, lastValueFrom, of } from 'rxjs';

expect.extend(matchers);

const OPENSEARCH_MOCK_URL = 'http://opensearch.local';

const backendSrv = {
  datasourceRequest: jest.fn(),
};
const templateSrvReplace = jest.fn((text: string | undefined, _scopedVars?: unknown, format?: string) => {
  if (format && text) {
    return replaceWithFormat(text, format);
  }
  // Replace all $ words, except global variables ($__interval, $__interval_ms, etc.) - they get interpolated on the BE
  return text?.replace(/\$(?!__)\w+/g, 'resolvedVariable') ?? '';
});
const mockedSuperQuery = jest
  .spyOn(DataSourceWithBackend.prototype, 'query')
  .mockImplementation((request: DataQueryRequest<OpenSearchQuery>) => of());

jest.mock('./tracking.ts', () => ({
  trackQuery: jest.fn(),
}));

const getAdHocFiltersMock = jest.fn<AdHocVariableFilter[], any>(() => []);

// Renders a $var placeholder the way Grafana renders a multi value variable in
// each interpolation format. Only the formats the datasource asks for matter.
const multiValueFormats: Record<string, string> = {
  sqlstring: '"catalog","payments"',
  singlequote: "'catalog','payments'",
};

const replaceWithFormat = (text: string, format: string): string =>
  text
    // ${var:format} keeps the format written in the query
    .replace(/\$\{(\w+):(\w+)\}/g, (_m, _name, explicit) => multiValueFormats[explicit] ?? 'resolvedVariable')
    .replace(/\$(?!__)\w+/g, multiValueFormats[format] ?? 'resolvedVariable');

jest.mock('@grafana/runtime', () => ({
  ...(jest.requireActual('@grafana/runtime') as unknown as object),
  getBackendSrv: () => backendSrv,
  getDataSourceSrv: () => {
    return {
      getInstanceSettings: () => {
        return { name: 'OSds' };
      },
    };
  },
  getTemplateSrv: () => ({
    replace: templateSrvReplace,
    getAdhocFilters: getAdHocFiltersMock,
  }),
}));

const createTimeRange = (from: DateTime, to: DateTime): TimeRange => ({
  from,
  to,
  raw: {
    from,
    to,
  },
});

describe('OpenSearchDatasource', function (this: any) {
  interface TestContext {
    ds: OpenSearchDatasource;
  }
  const ctx = {} as TestContext;

  beforeEach(() => {
    jest.clearAllMocks();
    ctx.ds = new OpenSearchDatasource({} as DataSourceInstanceSettings<OpenSearchOptions>);
  });

  function createDatasource(instanceSettings: DataSourceInstanceSettings<OpenSearchOptions>) {
    instanceSettings.jsonData = instanceSettings.jsonData || ({} as OpenSearchOptions);
    ctx.ds = new OpenSearchDatasource(instanceSettings);
  }

  describe('When testing datasource with no version', () => {
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          version: null,
          flavor: null,
        } as unknown as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
    });

    it('should error', async () => {
      await expect(ctx.ds.testDatasource()).rejects.toMatchObject({
        status: 'error',
        message: 'No version set',
      });
    });
  });

  describe('When testing datasource with index pattern', () => {
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: '[asd-]YYYY.MM.DD',
          interval: 'Daily',
          version: '1.0.0',
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
    });

    it('should translate index pattern to current day', () => {
      let resourcePath: any;
      ctx.ds.getResource = jest.fn().mockImplementation((path: string) => {
        resourcePath = path;
        return Promise.resolve({ data: {} });
      });

      ctx.ds.testDatasource();

      const today = toUtc().format('YYYY.MM.DD');
      expect(resourcePath).toBe(`asd-${today}/_field_caps`);
    });
  });

  describe('When issuing metric query with interval pattern', () => {
    let query: any;

    beforeEach(async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: '[asd-]YYYY.MM.DD',
          interval: 'Daily',
          version: '1.0.0',
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      mockedSuperQuery.mockImplementation((request: DataQueryRequest<OpenSearchQuery>) => {
        return of({
          data: [],
        });
      });

      query = {
        range: {
          from: toUtc([2015, 4, 30, 10]),
          to: toUtc([2015, 5, 1, 10]),
        },
        targets: [
          {
            alias: '$varAlias',
            bucketAggs: [{ type: 'date_histogram', field: '@timestamp', id: '1' }],
            metrics: [{ type: 'count', id: '1' }],
            query: 'escape\\:test',
          },
        ],
      };

      await ctx.ds.query(query);
    });

    it('should not resolve the variable in the original alias field in the query', () => {
      expect(query.targets[0].alias).toEqual('$varAlias');
    });
  });

  describe('When issuing logs query', () => {
    async function setupDataSource(jsonData?: Partial<OpenSearchOptions>): Promise<DataQueryResponse> {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: 'mock-index',
          interval: 'Daily',
          version: '1.0.0',
          timeField: '@timestamp',
          ...(jsonData || {}),
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      mockedSuperQuery.mockImplementation(() => {
        return of(logsResponse);
      });

      const query: DataQueryRequest<OpenSearchQuery> = {
        range: createTimeRange(toUtc([2015, 4, 30, 10]), toUtc([2019, 7, 1, 10])),
        targets: [
          {
            refId: 'A',
            query: 'escape\\:test',
            isLogsQuery: true,
          },
        ],
      } as DataQueryRequest<OpenSearchQuery>;
      const response: DataQueryResponse = await firstValueFrom(ctx.ds.query(query));
      return response;
    }

    it('should call super.query()', async () => {
      setupDataSource();
      expect(mockedSuperQuery).toHaveBeenCalled();
    });

    it('should enhance fields with links', async () => {
      const response = await setupDataSource({
        dataLinks: [
          {
            field: 'host',
            url: 'http://localhost:3000/${__value.raw}',
            title: 'Host',
          },
        ],
      });

      expect(response?.data.length).toBe(1);
      const links = response?.data[0].fields.find((field: Field) => field.name === 'host').config.links;
      expect(links.length).toBe(1);
      expect(links[0].url).toBe('http://localhost:3000/${__value.raw}');
      expect(links[0].title).toBe('Host');
    });
  });

  describe('When getting fields', () => {
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: 'genuine.es7._mapping.response',
          version: '1.0.0',
          flavor: Flavor.OpenSearch,
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      ctx.ds.getResource = jest.fn().mockResolvedValue({
        fields: {
          timestamp: {
            date: {
              type: 'time',
              searchable: true,
              aggregatable: true,
            },
          },
          references: {
            nested: {
              type: 'nested',
              searchable: false,
              aggregatable: false,
            },
          },

          'integration-instance.name': {
            text: {
              type: 'text',
              searchable: true,
              aggregatable: false,
            },
          },
          'url.accessCount': {
            long: {
              type: 'long',
              searchable: true,
              aggregatable: true,
            },
          },
          'query.query.dataset.type': {
            text: {
              type: 'text',
              searchable: true,
              aggregatable: false,
            },
          },
          'dql-telemetry.optOutCount': {
            long: {
              type: 'integer',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.byteCount': {
            byte: {
              type: 'byte',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.shortCount': {
            short: {
              type: 'short',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.unsignedCount': {
            unsigned_long: {
              type: 'unsigned_long',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.halfFloatCount': {
            half_float: {
              type: 'half_float',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.floatCount': {
            float: {
              type: 'float',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.doubleCount': {
            double: {
              type: 'double',
              searchable: true,
              aggregatable: true,
            },
          },
          'numeric.scaledFloatCount': {
            scaled_float: {
              type: 'scaled_float',
              searchable: true,
              aggregatable: true,
            },
          },
        },
      });
    });

    it('should return nested fields', async () => {
      const fieldObjects = await ctx.ds.getFields();

      const fields = _.map(fieldObjects, 'text');

      expect(fields).toEqual([
        'timestamp',
        'references',
        'integration-instance.name',
        'url.accessCount',
        'query.query.dataset.type',
        'dql-telemetry.optOutCount',
        'numeric.byteCount',
        'numeric.shortCount',
        'numeric.unsignedCount',
        'numeric.halfFloatCount',
        'numeric.floatCount',
        'numeric.doubleCount',
        'numeric.scaledFloatCount',
      ]);
    });

    it('should return number fields', async () => {
      const fieldObjects = await ctx.ds.getFields('number');

      const fields = _.map(fieldObjects, 'text');

      expect(fields).toEqual([
        'url.accessCount',
        'dql-telemetry.optOutCount',
        'numeric.byteCount',
        'numeric.shortCount',
        'numeric.unsignedCount',
        'numeric.halfFloatCount',
        'numeric.floatCount',
        'numeric.doubleCount',
        'numeric.scaledFloatCount',
      ]);
    });

    it('should return date fields', async () => {
      const fieldObjects = await ctx.ds.getFields('date');

      const fields = _.map(fieldObjects, 'text');

      expect(fields).toEqual(['timestamp']);
    });

    it('should request _field_caps on the index override when provided', async () => {
      await ctx.ds.getFields(undefined, undefined, 'inventory');

      expect(ctx.ds.getResource).toHaveBeenCalledWith('inventory/_field_caps', undefined, undefined);
    });

    it('should request _field_caps on the configured index pattern when no override is provided', async () => {
      await ctx.ds.getFields();

      expect(ctx.ds.getResource).toHaveBeenCalledWith(
        'genuine.es7._mapping.response/_field_caps',
        undefined,
        undefined
      );
    });

    it('should request root _field_caps without a leading slash when no database is configured', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: '',
          version: '1.0.0',
          flavor: Flavor.OpenSearch,
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.getResource = jest.fn().mockResolvedValue({ fields: {} });

      await ctx.ds.getFields();

      expect(ctx.ds.getResource).toHaveBeenCalledWith('_field_caps', undefined, undefined);
    });
  });

  describe('When issuing metricFind query', () => {
    let results: MetricFindValue[];
    let mockResource = jest.fn().mockResolvedValue({});

    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: 'test',
          version: '1.0.0',
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      mockResource = jest.fn().mockImplementation((options) => {
        return Promise.resolve({
          responses: [
            {
              aggregations: {
                '1': {
                  buckets: [
                    { doc_count: 1, key: 'test' },
                    {
                      doc_count: 2,
                      key: 'test2',
                      key_as_string: 'test2_as_string',
                    },
                    {
                      doc_count: 2,
                      key: 5,
                    },
                  ],
                },
              },
            },
          ],
        });
      });
      ctx.ds.postResource = mockResource;

      ctx.ds.metricFindQuery('{"find": "terms", "field": "test"}').then((res) => {
        results = res;
      });
    });

    it('should get results with script', () => {
      ctx.ds.metricFindQuery('{"find": "terms", "script": "test"}').then((res) => {
        results = res;
      });

      expect(results.length).toEqual(3);
    });

    it('should get results', () => {
      expect(results.length).toEqual(3);
    });

    it('should use key or key_as_string', () => {
      expect(results[0].text).toEqual('test');
      expect(results[1].text).toEqual('test2_as_string');
      expect(results[2].text).toEqual('5');
    });

    it('should not set search type to count', () => {
      const data = mockResource.mock.lastCall[1];
      const dataArray = data.split('\n');
      const header = JSON.parse(dataArray[0]);
      expect(header.search_type).not.toBe('count');
    });

    it('should set size to 0', () => {
      const data = mockResource.mock.lastCall[1];
      const dataArray = data.split('\n');
      const body = JSON.parse(dataArray[1]);
      expect(body.size).toBe(0);
    });

    it('should not set terms aggregation size to 0', () => {
      const data = mockResource.mock.lastCall[1];
      const dataArray = data.split('\n');
      const body = JSON.parse(dataArray[1]);
      expect(body['aggs']['1']['terms'].size).not.toBe(0);
    });
  });

  describe('When calling metricFindQuery', () => {
    it('should interpolate terms queries with scoped variables', async () => {
      const scopedVars = { Cluster: { value: 'crw', text: 'crw' } };
      ctx.ds.postResource = jest.fn().mockResolvedValue({ responses: [{ aggregations: { '1': { buckets: [] } } }] });

      await ctx.ds.metricFindQuery(
        JSON.stringify({ find: 'terms', field: 'host', query: 'cluster:$Cluster' }),
        { scopedVars }
      );

      expect(templateSrvReplace).toHaveBeenCalledWith('cluster:$Cluster', scopedVars, 'lucene');
    });
  });

  describe('When calling getTagValues', () => {
    const timeRangeMock = createTimeRange(toUtc([2022, 8, 21, 6, 10, 10]), toUtc([2022, 8, 24, 6, 10, 21]));
    let results: MetricFindValue[];
    let mockResource = jest.fn().mockResolvedValue({});

    beforeEach(() => {
      mockResource.mockClear();
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: 'test',
          version: '1.0.0',
          timeField: '@timestamp',
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      mockResource = jest.fn().mockImplementation((options) => {
        return Promise.resolve({
          responses: [
            {
              aggregations: {
                '1': {
                  buckets: [
                    { doc_count: 1, key: 'test' },
                    {
                      doc_count: 2,
                      key: 'test2',
                      key_as_string: 'test2_as_string',
                    },
                    {
                      doc_count: 2,
                      key: 5,
                    },
                  ],
                },
              },
            },
          ],
        });
      });
      ctx.ds.postResource = mockResource;
      ctx.ds.getTagValues({ key: 'test', timeRange: timeRangeMock, filters: [] }).then((res) => {
        results = res;
      });
    });

    it('should respect the currently selected time range', () => {
      expect(mockResource).toHaveBeenCalledTimes(1);
      const esQuery = JSON.parse(mockResource.mock.calls[0][1].split('\n')[1]);
      const { lte, gte } = esQuery.query.bool.filter[0].range['@timestamp'];

      expect(gte).toBe('1663740610000'); // 2022-09-21T06:10:10Z
      expect(lte).toBe('1663999821000'); // 2022-09-24T06:10:21Z
    });

    it('should return numbers as strings', async () => {
      expect(mockResource).toHaveBeenCalledTimes(1);

      expect(results.length).toBe(3);
      expect(results[0].text).toBe('test');
      expect(results[0].value).toBe('test');

      expect(results[1].text).toBe('test2_as_string');
      expect(results[1].value).toBe('test2');

      expect(results[2].text).toBe('5');
      expect(results[2].value).toBe('5');
    });
  });

  describe('annotationQuery for a SQL annotation', () => {
    const range = createTimeRange(toUtc([2026, 5, 1, 0]), toUtc([2026, 5, 1, 4]));

    const sqlResponse = {
      schema: [
        { name: '@timestamp', type: 'timestamp' },
        { name: 'message', type: 'text' },
        { name: 'level', type: 'keyword' },
      ],
      // The engine returns a timestamp as a formatted string in a legacy query.
      datarows: [
        ['2026-06-01 00:01:00', 'disk full', 'error'],
        ['2026-06-01 00:02:00', 'disk full again', 'error'],
      ],
    };

    it('runs the SQL query and turns its rows into annotations', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      const annotations = await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: "SELECT * FROM e2e-logs WHERE level = 'error'" },
          timeField: '@timestamp',
          textField: 'message',
          tagsField: 'level',
        },
        range,
      });

      expect(annotations).toHaveLength(2);
      expect(annotations[0].text).toBe('disk full');
      expect(annotations[0].tags).toEqual(['error']);
      expect(annotations[1].text).toBe('disk full again');

      // A Lucene annotation is sent to _msearch, where the SQL text is read as a
      // Lucene query and matches either nothing or the wrong documents.
      expect(ctx.ds.postResource).toHaveBeenCalledWith(
        expect.stringMatching(/_plugins\/_sql$|_opendistro\/_sql$/),
        expect.objectContaining({ query: expect.stringContaining("SELECT * FROM e2e-logs WHERE level = 'error'") }),
        expect.anything()
      );
    });

    it('filters the SQL query on the time range of the annotation', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT * FROM e2e-logs' },
          timeField: '@timestamp',
        },
        range,
      });

      const query = (ctx.ds.postResource as jest.Mock).mock.calls[0][1].query;
      expect(query).toContain("`@timestamp` >= '2026-06-01T00:00:00.000Z'");
      expect(query).toContain("`@timestamp` <= '2026-06-01T04:00:00.000Z'");
    });

    it('skips a row whose query does not select the time column', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        schema: [
          { name: 'message', type: 'text' },
          { name: 'level', type: 'keyword' },
        ],
        datarows: [['disk full', 'error']],
      });

      const annotations = await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT message FROM e2e-logs' },
          timeField: '@timestamp',
          textField: 'message',
        },
        range,
      });

      // A row without a time has no place on the panel. Placing it at the current
      // time puts an annotation that says nothing about when it happened.
      expect(annotations).toEqual([]);
    });

    it('reads the time of an annotation from the column the query selects first', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        schema: [
          { name: 'event_time', type: 'timestamp' },
          { name: 'message', type: 'text' },
        ],
        datarows: [['2026-06-01 00:01:00', 'disk full']],
      });

      const annotations = await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT @timestamp AS event_time, message FROM e2e-logs' },
          timeField: 'event_time',
          textField: 'message',
        },
        range,
      });

      expect(annotations).toHaveLength(1);
      expect(annotations[0].time).toBe(toUtc('2026-06-01 00:01:00').valueOf());
    });

    it('does not set an end time when the query selects no end time', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        schema: [{ name: '@timestamp', type: 'timestamp' }],
        datarows: [['2026-06-01T00:01:00Z']],
      });

      const annotations = await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT @timestamp FROM e2e-logs' },
          timeField: '@timestamp',
          timeEndField: 'end_time',
        },
        range,
      });

      // Without the guard the end time falls back to the current time, and the
      // annotation covers the whole of the panel.
      expect(annotations[0].timeEnd).toBeUndefined();
    });

    it('splits the tags of an annotation on a comma', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        schema: [
          { name: '@timestamp', type: 'timestamp' },
          { name: 'tags', type: 'keyword' },
        ],
        datarows: [['2026-06-01T00:01:00Z', 'error,disk']],
      });

      const annotations = await ctx.ds.annotationQuery({
        annotation: {
          target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT @timestamp, tags FROM e2e-logs' },
          timeField: '@timestamp',
          tagsField: 'tags',
        },
        range,
      });

      expect(annotations[0].tags).toEqual(['error', 'disk']);
    });

    it('keeps using the Lucene search for an annotation without a SQL target', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        responses: [{ hits: { hits: [{ _source: { '@timestamp': 1, tags: 'foo' } }] } }],
      });

      const annotations = await ctx.ds.annotationQuery({
        annotation: { query: '@hostname:backend', timeField: '@timestamp', tagsField: 'tags' },
        range,
      });

      expect(annotations).toHaveLength(1);
      expect((ctx.ds.postResource as jest.Mock).mock.calls[0][0]).toMatch(/_msearch$/);
    });

    it('returns no annotation for a SQL query that matches nothing', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({ schema: [{ name: '@timestamp' }], datarows: [] });

      const annotations = await ctx.ds.annotationQuery({
        annotation: { target: { refId: 'Anno', queryType: QueryType.SQL, query: 'SELECT 1 FROM e2e-logs WHERE 1 = 0' } },
        range,
      });

      expect(annotations).toEqual([]);
    });
  });

  describe('annotationQuery', () => {
    describe('results processing', () => {
      it('should return simple annotations using defaults', async () => {
        const mockResource = jest.fn().mockResolvedValue({
          responses: [
            {
              hits: {
                hits: [
                  { _source: { '@timestamp': 1, tags: 'foo', text: 'abc' } },
                  { _source: { '@timestamp': 3, tags: 'bar', text: 'def' } },
                ],
              },
            },
          ],
        });
        ctx.ds.postResource = mockResource;

        const annotations = await ctx.ds.annotationQuery({
          annotation: { query: 'abc' },
          range: createTimeRange(toUtc([2015, 4, 30, 10]), toUtc([2015, 5, 1, 10])),
        });

        expect(annotations).toHaveLength(2);
        expect(annotations[0].time).toBe(1);
        expect(annotations[0].tags?.[0]).toBe('foo');
        expect(annotations[0].text).toBe(undefined);
        expect(annotations[1].time).toBe(3);
        expect(annotations[1].tags?.[0]).toBe('bar');
        expect(annotations[1].text).toBe(undefined);
      });

      it('should return annotation events using options', async () => {
        const mockResource = jest.fn().mockResolvedValue({
          responses: [
            {
              hits: {
                hits: [
                  { _source: { '@test_time': 1, '@test_tags': 'foo', text: 'abc' } },
                  { _source: { '@test_time': 3, '@test_tags': 'bar', text: 'def' } },
                ],
              },
            },
          ],
        });
        ctx.ds.postResource = mockResource;

        const annotations = await ctx.ds.annotationQuery({
          annotation: {
            timeField: '@test_time',
            name: 'foo',
            query: 'abc',
            tagsField: '@test_tags',
            textField: 'text',
          },
          range: createTimeRange(toUtc([2015, 4, 30, 10]), toUtc([2015, 5, 1, 10])),
        });
        expect(annotations).toHaveLength(2);
        expect(annotations[0].time).toBe(1);
        expect(annotations[0].tags?.[0]).toBe('foo');
        expect(annotations[0].text).toBe('abc');

        expect(annotations[1].time).toBe(3);
        expect(annotations[1].tags?.[0]).toBe('bar');
        expect(annotations[1].text).toBe('def');
      });
    });
  });

  describe('getSupportedQueryTypes', () => {
    it('should return Lucene when no other types are set', () => {
      const instanceSettings = {
        jsonData: { pplEnabled: false, sqlEnabled: false } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>;
      const ds = new OpenSearchDatasource(instanceSettings);
      const supportedTypes = ds.getSupportedQueryTypes();
      expect(supportedTypes.length).toBe(1);
      expect(supportedTypes).toEqual([QueryType.Lucene]);
    });

    it('should return Lucene and PPL when PPL is set', () => {
      const instanceSettings = {
        jsonData: { pplEnabled: true, sqlEnabled: false } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>;
      const ds = new OpenSearchDatasource(instanceSettings);
      const supportedTypes = ds.getSupportedQueryTypes();
      expect(supportedTypes.length).toBe(2);
      expect(supportedTypes).toEqual(expect.arrayContaining([QueryType.Lucene, QueryType.PPL]));
    });

    it('should return Lucene, PPL and SQL when all types are set', () => {
      const instanceSettings = {
        jsonData: { pplEnabled: true, sqlEnabled: true } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>;
      const ds = new OpenSearchDatasource(instanceSettings);
      const supportedTypes = ds.getSupportedQueryTypes();
      expect(supportedTypes.length).toBe(3);
      expect(supportedTypes).toEqual(
        expect.arrayContaining([QueryType.Lucene, QueryType.PPL, QueryType.SQL])
      );
    });

    it('should return Lucene and SQL when SQL is set', () => {
      const instanceSettings = {
        jsonData: { pplEnabled: false, sqlEnabled: true } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>;
      const ds = new OpenSearchDatasource(instanceSettings);
      const supportedTypes = ds.getSupportedQueryTypes();
      expect(supportedTypes.length).toBe(2);
      expect(supportedTypes).toEqual(expect.arrayContaining([QueryType.Lucene, QueryType.SQL]));
    });
  });

  describe('getOpenSearchVersion', () => {
    beforeEach(() => {
      ctx.ds = new OpenSearchDatasource({} as DataSourceInstanceSettings<OpenSearchOptions>);
    });
    it('should return OpenSearch version', async () => {
      const mockResource = jest.fn().mockResolvedValue({
        version: { distribution: 'opensearch', number: '2.6.0' },
      });
      ctx.ds.getResource = mockResource;

      const version = await ctx.ds.getOpenSearchVersion();
      expect(version.flavor).toBe(Flavor.OpenSearch);
      expect(version.version).toBe('2.6.0');
      expect(version.label).toBe('OpenSearch 2.6.0');

      expect(mockResource.mock.lastCall[0]).toBe('');
    });

    it('should return ElasticSearch version', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue({
        version: { number: '7.6.0' },
      });

      const version = await ctx.ds.getOpenSearchVersion();
      expect(version.flavor).toBe(Flavor.Elasticsearch);
      expect(version.version).toBe('7.6.0');
      expect(version.label).toBe('ElasticSearch 7.6.0');
    });

    it('should error for invalid version', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue({
        version: { number: '7.11.1' },
      });
      await expect(() => ctx.ds.getOpenSearchVersion()).rejects.toThrow(
        'ElasticSearch version 7.11.1 is not supported by the OpenSearch plugin. Use the ElasticSearch plugin.'
      );
    });

    it('should return ElasticSearch for ElasticSearch 7.10.2 without tagline', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue({
        version: { number: '7.10.2' },
      });
      const version = await ctx.ds.getOpenSearchVersion();
      expect(version.flavor).toBe(Flavor.Elasticsearch);
      expect(version.version).toBe('7.10.2');
      expect(version.label).toBe('ElasticSearch 7.10.2');
    });

    it('should return OpenSearch for ElasticSearch 7.10.2 with tagline', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue({
        version: { number: '7.10.2' },
        tagline: 'The OpenSearch Project: https://opensearch.org/',
      });
      const version = await ctx.ds.getOpenSearchVersion();
      expect(version.flavor).toBe(Flavor.OpenSearch);
      expect(version.version).toBe('1.0.0');
      expect(version.label).toBe('OpenSearch (compatibility mode)');
    });
  });

  describe('addAdHocFilters', () => {
    const adHocFilters = [{ key: 'test', operator: '=', value: 'test1', condition: '' }];
    describe('with invalid filters', () => {
      describe('Lucene queries', () => {
        it('should filter out ad hoc filter without key', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'foo:"bar"', queryType: QueryType.Lucene }, [
            { key: '', operator: '=', value: 'a', condition: '' },
          ]);
          expect(query).toBe('foo:"bar"');
        });

        it('should filter out ad hoc filter without key when query is empty', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: '', queryType: QueryType.Lucene }, [
            { key: '', operator: '=', value: 'a', condition: '' },
          ]);
          expect(query).toBe('*');
        });

        it('should filter out ad hoc filter without value', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'foo:"bar"', queryType: QueryType.Lucene }, [
            { key: 'a', operator: '=', value: '', condition: '' },
          ]);
          expect(query).toBe('foo:"bar"');
        });

        it('should filter out filter ad hoc filter with invalid operator', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'foo:"bar"', queryType: QueryType.Lucene }, [
            { key: 'a', operator: 'A', value: '', condition: '' },
          ]);
          expect(query).toBe('foo:"bar"');
        });
      });

      describe('PPL queries', () => {
        it('should filter out ad hoc filter without key', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'source = test-index', queryType: QueryType.PPL }, [
            { key: '', operator: '=', value: 'a', condition: '' },
          ]);
          expect(query).toBe('source = test-index');
        });

        it('should filter out ad hoc filter without value', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'source = test-index', queryType: QueryType.PPL }, [
            { key: 'a', operator: '=', value: '', condition: '' },
          ]);
          expect(query).toBe('source = test-index');
        });

        it('should filter out ad hoc filter with invalid operators', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: 'source = test-index', queryType: QueryType.PPL }, [
            { key: 'a', operator: '=~', value: 'test', condition: '' },
            { key: 'a', operator: '!~', value: 'test', condition: '' },
          ]);
          expect(query).toBe('source = test-index');
        });
      });
    });

    describe('queries with 1 ad hoc filter', () => {
      it('should correctly add 1 ad hoc filter when Lucene query is not empty', () => {
        const query = ctx.ds.addAdHocFilters(
          { refId: 'A', query: 'foo:"bar"', queryType: QueryType.Lucene },
          adHocFilters
        );
        expect(query).toBe('foo:"bar" AND test:"test1"');
      });

      it('should correctly add 1 ad hoc filter when PPL query is not empty', () => {
        const query = ctx.ds.addAdHocFilters(
          { refId: 'A', query: 'foo="bar"', queryType: QueryType.PPL },
          adHocFilters
        );
        expect(query).toBe('foo="bar" | where `test` = \'test1\'');
      });
    });

    describe('Empty queries with 1 ad hoc filter', () => {
      it('Lucene queries should correctly add 1 ad hoc filter when query is empty', () => {
        // an empty string query is transformed to '*' but this can be refactored to have the same behavior as Elasticsearch
        const query = ctx.ds.addAdHocFilters({ refId: 'A', query: '', queryType: QueryType.Lucene }, adHocFilters);
        expect(query).toBe('test:"test1"');
      });

      it('PPL queries should correctly add 1 ad hoc filter when query is empty', () => {
        // an empty string query is transformed to '*' but this can be refactored to have the same behavior as Elasticsearch
        const query = ctx.ds.addAdHocFilters({ refId: 'A', query: '', queryType: QueryType.PPL }, adHocFilters);
        expect(query).toBe("`test` = 'test1'");
      });
    });

    describe('Escaping characters in adhoc filter', () => {
      it('should escape characters in filter keys in Lucene queries', () => {
        const query = ctx.ds.addAdHocFilters({ refId: 'A', query: '', queryType: QueryType.Lucene }, [
          { key: 'field:name', operator: '=', value: 'field:value', condition: '' },
        ]);
        expect(query).toBe('field\\:name:"field:value"');
      });
    });

    describe('with multiple ad hoc filters', () => {
      describe('Lucene queries', () => {
        const adHocFilters = [
          { key: 'bar', operator: '=', value: 'baz', condition: '' },
          { key: 'job', operator: '!=', value: 'grafana', condition: '' },
          { key: 'service', operator: '=~', value: 'service', condition: '' },
          { key: 'count', operator: '>', value: '1', condition: '' },
        ];

        it('should correctly add ad hoc filters when query is not empty', () => {
          const query = ctx.ds.addAdHocFilters(
            { refId: 'A', query: 'foo:"bar" AND test:"test1"', queryType: QueryType.Lucene },
            adHocFilters
          );
          expect(query).toBe(
            'foo:"bar" AND test:"test1" AND bar:"baz" AND -job:"grafana" AND service:/service/ AND count:>1'
          );
        });

        it('should correctly add ad hoc filters when query is  empty', () => {
          const query = ctx.ds.addAdHocFilters({ refId: 'A', query: '', queryType: QueryType.Lucene }, adHocFilters);
          expect(query).toBe('bar:"baz" AND -job:"grafana" AND service:/service/ AND count:>1');
        });
      });

      describe('PPL queries', () => {
        it('should return query with ad-hoc filters applied', () => {
          const adHocFilters: AdHocVariableFilter[] = [
            { key: 'bar', operator: '=', value: 'baz', condition: '' },
            { key: 'job', operator: '!=', value: 'grafana', condition: '' },
            { key: 'bytes', operator: '>', value: '50', condition: '' },
            { key: 'count', operator: '<', value: '100', condition: '' },
            { key: 'timestamp', operator: '=', value: '2020-11-22 16:40:43', condition: '' },
          ];
          const query = ctx.ds.addAdHocFilters(
            { refId: 'A', query: 'source = test-index', queryType: QueryType.PPL },
            adHocFilters
          );
          expect(query).toBe(
            "source = test-index | where `bar` = 'baz' and `job` != 'grafana' and `bytes` > 50 and `count` < 100 and `timestamp` = timestamp('2020-11-22 16:40:43.000000')"
          );
        });
      });
    });
  });

  describe('addAdHocFilters for SQL queries', () => {
    const SQL_INDEX = 'e2e-logs';

    it('adds an equality filter as a WHERE condition', () => {
      const query = ctx.ds.addAdHocFilters(
        { refId: 'A', query: `SELECT COUNT(*) FROM ${SQL_INDEX}`, queryType: QueryType.SQL },
        [{ key: 'level', operator: '=', value: 'error', condition: '' }]
      );

      // A Lucene filter is `level:"error"` appended with AND, which SQL rejects
      // because AND only joins conditions inside a WHERE clause.
      expect(query).toBe(`SELECT COUNT(*) FROM ${SQL_INDEX} WHERE \`level\` = 'error'`);
    });

    it('adds a filter to a query that already has a WHERE clause', () => {
      const query = ctx.ds.addAdHocFilters(
        { refId: 'A', query: `SELECT COUNT(*) FROM ${SQL_INDEX} WHERE status_code = 200`, queryType: QueryType.SQL },
        [{ key: 'level', operator: '=', value: 'error', condition: '' }]
      );

      expect(query).toBe(`SELECT COUNT(*) FROM ${SQL_INDEX} WHERE status_code = 200 AND \`level\` = 'error'`);
    });

    it('adds multiple filters with the operator of each filter', () => {
      const query = ctx.ds.addAdHocFilters(
        { refId: 'A', query: `SELECT COUNT(*) FROM ${SQL_INDEX}`, queryType: QueryType.SQL },
        [
          { key: 'level', operator: '=', value: 'error', condition: '' },
          { key: 'level', operator: '!=', value: 'debug', condition: '' },
          { key: 'bytes', operator: '>', value: '50', condition: '' },
          { key: 'bytes', operator: '<', value: '100', condition: '' },
        ]
      );

      expect(query).toBe(
        `SELECT COUNT(*) FROM ${SQL_INDEX} WHERE \`level\` = 'error' AND \`level\` != 'debug' AND \`bytes\` > 50 AND \`bytes\` < 100`
      );
    });

    it('adds a filter before the GROUP BY clause', () => {
      const query = ctx.ds.addAdHocFilters(
        { refId: 'A', query: `SELECT level, COUNT(*) FROM ${SQL_INDEX} GROUP BY level`, queryType: QueryType.SQL },
        [{ key: 'service', operator: '=', value: 'catalog', condition: '' }]
      );

      // Appended at the end the condition would land after the GROUP BY clause.
      expect(query).toBe(
        `SELECT level, COUNT(*) FROM ${SQL_INDEX} WHERE \`service\` = 'catalog' GROUP BY level`
      );
    });

    it('keeps numeric values unquoted', () => {
      const query = ctx.ds.addAdHocFilters({ refId: 'A', query: `SELECT COUNT(*) FROM ${SQL_INDEX}`, queryType: QueryType.SQL }, [
        { key: 'status_code', operator: '=', value: '200', condition: '' },
      ]);

      expect(query).toBe(`SELECT COUNT(*) FROM ${SQL_INDEX} WHERE \`status_code\` = 200`);
    });

    it('leaves a query without an ad hoc filter untouched', () => {
      const query = ctx.ds.addAdHocFilters({ refId: 'A', query: `SELECT COUNT(*) FROM ${SQL_INDEX}`, queryType: QueryType.SQL }, [
        { key: '', operator: '=', value: 'a', condition: '' },
        { key: 'a', operator: '=', value: '', condition: '' },
      ]);

      expect(query).toBe(`SELECT COUNT(*) FROM ${SQL_INDEX}`);
    });
  });

  describe('toggleQueryFilter for SQL queries', () => {
    it('adds the filter as a WHERE condition', () => {
      const toggled = ctx.ds.toggleQueryFilter(
        { refId: 'A', query: 'SELECT COUNT(*) FROM e2e-logs', queryType: QueryType.SQL },
        { type: 'FILTER_FOR', options: { key: 'level', value: 'error' } }
      );

      expect(toggled.query).toBe("SELECT COUNT(*) FROM e2e-logs WHERE `level` = 'error'");
    });

    it('removes the filter again when it is toggled off', () => {
      const query = { refId: 'A', query: "SELECT COUNT(*) FROM e2e-logs WHERE `level` = 'error'", queryType: QueryType.SQL };

      expect(ctx.ds.queryHasFilter(query, { key: 'level', value: 'error', type: 'FILTER_FOR' })).toBe(true);

      const toggled = ctx.ds.toggleQueryFilter(query, { type: 'FILTER_FOR', options: { key: 'level', value: 'error' } });
      expect(toggled.query).toBe('SELECT COUNT(*) FROM e2e-logs');
    });

    it('builds the condition the SQL syntax needs, not the PPL one', () => {
      // A date value is written differently by the two languages: PPL wraps it in
      // a timestamp() call, SQL compares the literal. Reusing the PPL check would
      // report this query as unfiltered.
      const query = { refId: 'A', query: "SELECT COUNT(*) FROM e2e-logs WHERE `@timestamp` = '2026-06-01T00:00:00Z'", queryType: QueryType.SQL };

      expect(ctx.ds.queryHasFilter(query, { key: '@timestamp', value: '2026-06-01T00:00:00Z', type: 'FILTER_FOR' })).toBe(true);
    });

    it('reports a filter that was added by a different path', () => {
      const query = { refId: 'A', query: 'SELECT COUNT(*) FROM e2e-logs', queryType: QueryType.SQL };

      expect(ctx.ds.queryHasFilter(query, { key: 'level', value: 'error', type: 'FILTER_FOR' })).toBe(false);
    });
  });

  describe('metricFindQuery for a SQL query', () => {
    const timeRange = createTimeRange(toUtc([2022, 8, 21, 6, 10, 10]), toUtc([2022, 8, 24, 6, 10, 21]));
    const sqlResponse = {
      schema: [
        { name: 'service', type: 'keyword' },
        { name: 'count', type: 'integer' },
      ],
      datarows: [
        ['catalog', 54],
        ['payments', 57],
      ],
    };

    it('returns the first column of a SQL query as the variable values', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      const results = await ctx.ds.metricFindQuery(
        { queryType: QueryType.SQL, query: 'SELECT DISTINCT service FROM e2e-logs' },
        { range: timeRange }
      );

      // The query is SQL, not JSON, so parsing it throws and leaves the variable
      // empty with only a console error.
      expect(results).toEqual([{ text: 'catalog' }, { text: 'payments' }]);
      expect(ctx.ds.postResource).toHaveBeenCalledWith(
        expect.stringMatching(/_plugins\/_sql$|_opendistro\/_sql$/),
        expect.objectContaining({ query: expect.stringContaining('SELECT DISTINCT service FROM e2e-logs') }),
        expect.anything()
      );
    });

    it('accepts a query variable given as an object', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      const results = await ctx.ds.metricFindQuery({ queryType: QueryType.SQL, query: 'SELECT DISTINCT service FROM e2e-logs' }, {
        range: timeRange,
      });

      expect(results).toEqual([{ text: 'catalog' }, { text: 'payments' }]);
    });

    it('sends the time range of the variable, from the start to the end', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '3.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      await ctx.ds.metricFindQuery({ queryType: QueryType.SQL, query: 'SELECT DISTINCT service FROM e2e-logs' }, { range: timeRange });

      const query: string = (ctx.ds.postResource as jest.Mock).mock.calls[0][1].query;
      // Swapping the two bounds narrows the range to nothing, and the variable
      // lists no value at all.
      expect(query).toContain("`@timestamp` >= '2022-09-21T06:10:10.000Z'");
      expect(query).toContain("`@timestamp` <= '2022-09-24T06:10:21.000Z'");
    });

    it('skips the values a SQL query leaves empty', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        schema: [{ name: 'service', type: 'keyword' }],
        datarows: [['catalog'], [null], [], [undefined], ['payments']],
      });

      const results = await ctx.ds.metricFindQuery(
        { queryType: QueryType.SQL, query: 'SELECT DISTINCT service FROM e2e-logs' },
        { range: timeRange }
      );

      // A row without a value has nothing to offer the picker, and would render
      // as the text "null" or "undefined".
      expect(results).toEqual([{ text: 'catalog' }, { text: 'payments' }]);
    });

    it.each([[''], ['   '], ['hello'], ['{"broken": ']])(
      'reports the query %p the way it did before SQL existed',
      async (query) => {
        ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

        // None of these is SQL, so none of them may be answered by the SQL
        // endpoint: before SQL existed each one raised, and answering with an empty
        // list turns a broken query into a variable that is quietly empty.
        await expect(async () => ctx.ds.metricFindQuery(query)).rejects.toThrow();
        expect(ctx.ds.postResource).not.toHaveBeenCalled();
      }
    );

    it('does not take a bare string for SQL, because the editor always writes the query type', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      // A variable the editor saved carries its query type, so a bare string came
      // from somewhere else. Sending it to the SQL endpoint would answer with an
      // empty list, hiding whatever is wrong with it.
      await expect(async () =>
        ctx.ds.metricFindQuery('SELECT DISTINCT service FROM e2e-logs', { range: timeRange })
      ).rejects.toThrow();
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it.each([
      ['a target that holds only a refId', { refId: 'A' }],
      ['a target with an empty query', { query: '' }],
      ['a target whose query is not a string', { query: { find: 'terms', field: 'service' } }],
    ])('answers %s without reaching the SQL endpoint', async (_name, target) => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      const results = await ctx.ds.metricFindQuery(target as Record<string, unknown>);

      // These are the shapes a saved Lucene or PPL variable can have. None of them
      // is SQL, and answering with an empty list keeps the variable working the way
      // it did rather than replacing its values with nothing.
      expect(results).toEqual([]);
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it('leaves a JSON value that is not a query to the JSON path', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      // This one parses, it just holds no query, so it resolves empty either way.
      // What matters is that it is not sent to the SQL endpoint, which would make
      // a JSON array look like a supported variable query.
      const results = await ctx.ds.metricFindQuery('["a","b"]');

      expect(results).toEqual([]);
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it.each([
      ['an unterminated comment', 'SELECT DISTINCT service FROM e2e-logs /* open'],
      ['an unterminated string', "SELECT DISTINCT service FROM e2e-logs WHERE level = 'open"],
    ])('reports %s instead of running the query unfiltered', async (_name, query) => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '2.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      // The time range cannot be added to this query, so sending it anyway would
      // list the values of every document rather than of the selected range.
      await expect(ctx.ds.metricFindQuery({ queryType: QueryType.SQL, query }, { range: timeRange })).rejects.toThrow();
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it('sends a SQL variable to the endpoint of the flavor of the data source', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '7.10.2', flavor: Flavor.Elasticsearch, timeField: '@timestamp' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.postResource = jest.fn().mockResolvedValue(sqlResponse);

      await ctx.ds.metricFindQuery({ queryType: QueryType.SQL, query: 'SELECT DISTINCT service FROM e2e-logs' }, { range: timeRange });

      // Elasticsearch exposes the query under the opendistro prefix, and asking
      // the OpenSearch path is a 404 there.
      expect((ctx.ds.postResource as jest.Mock).mock.calls[0][0]).toBe('_opendistro/_sql');
    });

    it('keeps supporting the JSON queries used by Lucene and PPL variables', async () => {
      ctx.ds.getFields = jest.fn().mockResolvedValue([{ text: 'service' }]);

      const results = await ctx.ds.metricFindQuery('{"find": "fields", "type": "keyword"}');

      expect(results).toEqual([{ text: 'service' }]);
    });
  });

  describe('variable support', () => {
    it('exposes a custom variable editor', () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '2.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp', database: 'e2e-logs' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      // Without variable support the datasource has no editor, so the query of a
      // variable can only be typed as the JSON a Lucene variable uses.
      expect(ctx.ds.variables?.getType()).toBe(VariableSupportType.Custom);
      expect(ctx.ds.variables?.editor).toBeDefined();
    });

    it('finds the SQL in the shapes a variable query can have', () => {
      // A variable saved before the editor existed, and the object the editor
      // writes, which Grafana either spreads into the target or nests under it.
      expect(extractSQLQuery({ queryType: QueryType.SQL, query: 'SELECT 1' })).toBe('SELECT 1');
      expect(extractSQLQuery({ refId: 'A', query: { queryType: QueryType.SQL, query: 'SELECT 2' } })).toBe('SELECT 2');
      expect(extractSQLQuery({ refId: 'A', query: { query: { queryType: QueryType.SQL, query: 'SELECT 3' } } })).toBe('SELECT 3');
      expect(extractSQLQuery({ refId: 'A', query: { format: 'table' } })).toBe('');
      expect(extractSQLQuery(undefined)).toBe('');
      // A query without a query type is not SQL, even when it reads like one: the
      // editor always writes the type, so a query without it came from somewhere
      // else and is left to the JSON path, which reports what is wrong with it.
      expect(extractSQLQuery('SELECT 0')).toBe('');
      expect(extractSQLQuery({ refId: 'A', query: 'SELECT 1' })).toBe('');
      expect(extractSQLQuery({ refId: 'A', query: 'hello' })).toBe('');
      expect(extractSQLQuery('hello')).toBe('');
      expect(extractSQLQuery('')).toBe('');
    });

    it('leaves the JSON query of a Lucene or PPL variable alone', () => {
      // A Lucene or PPL variable is written as the JSON query its metricFindQuery
      // understands. The variable support must not take it for SQL and send it to
      // the SQL endpoint, which answers with an error.
      expect(extractSQLQuery({ refId: 'A', query: '{"find": "terms", "field": "service"}' })).toBe('');
      expect(extractSQLQuery('{"find": "fields", "type": "keyword"}')).toBe('');
      // A saved variable target holds the JSON string in the same place as SQL.
      expect(extractSQLQuery({ refId: 'A', query: { query: '{"find": "terms"}' } })).toBe('');
    });

    it('answers a Lucene variable with the values of its JSON query', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '2.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp', database: 'e2e-logs' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.getFields = jest.fn().mockResolvedValue([{ text: 'service' }, { text: 'host' }]);
      ctx.ds.postResource = jest.fn();

      const response = await lastValueFrom(
        (ctx.ds.variables as CustomVariableSupport<OpenSearchDatasource>)!.query({
          targets: [{ refId: 'A', query: '{"find": "fields", "type": "keyword"}' }],
          range: createTimeRange(toUtc([2022, 8, 21, 6, 10, 10]), toUtc([2022, 8, 24, 6, 10, 21])),
        } as unknown as DataQueryRequest<OpenSearchQuery>)
      );

      // The JSON query keeps its own path: the fields are looked up, not the SQL
      // endpoint, which would answer with an error and leave the variable empty.
      expect(response.data).toEqual([{ text: 'service' }, { text: 'host' }]);
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it('answers a Lucene variable whose JSON query is nested in the target', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '2.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp', database: 'e2e-logs' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.getFields = jest.fn().mockResolvedValue([{ text: 'service' }]);
      ctx.ds.postResource = jest.fn();

      const response = await lastValueFrom(
        (ctx.ds.variables as CustomVariableSupport<OpenSearchDatasource>)!.query({
          targets: [{ refId: 'A', query: { query: '{"find": "fields", "type": "keyword"}' } }],
          range: createTimeRange(toUtc([2022, 8, 21, 6, 10, 10]), toUtc([2022, 8, 24, 6, 10, 21])),
        } as unknown as DataQueryRequest<OpenSearchQuery>)
      );

      expect(response.data).toEqual([{ text: 'service' }]);
      expect(ctx.ds.postResource).not.toHaveBeenCalled();
    });

    it('answers a variable query with the values of its SQL query', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { version: '2.0.0', flavor: Flavor.OpenSearch, timeField: '@timestamp', database: 'e2e-logs' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ctx.ds.postResource = jest.fn().mockResolvedValue({ schema: [{ name: 'service' }], datarows: [['catalog'], ['payments']] });

      const response = await lastValueFrom(
        (ctx.ds.variables as CustomVariableSupport<OpenSearchDatasource>)!.query({
          targets: [{ refId: 'A', query: 'SELECT DISTINCT service FROM e2e-logs', queryType: QueryType.SQL }],
          range: createTimeRange(toUtc([2022, 8, 21, 6, 10, 10]), toUtc([2022, 8, 24, 6, 10, 21])),
        } as unknown as DataQueryRequest<OpenSearchQuery>)
      );

      expect(response.data).toEqual([{ text: 'catalog' }, { text: 'payments' }]);
    });
  });

  describe('interpolateQueries for Explore', () => {
    const adHocFilters = [
      { key: 'bar', operator: '=', value: 'baz', condition: '' },
      { key: 'job', operator: '!=', value: 'grafana', condition: '' },
      { key: 'bytes', operator: '>', value: '50', condition: '' },
      { key: 'count', operator: '<', value: '100', condition: '' },
      { key: 'timestamp', operator: '=', value: '2020-11-22 16:40:43', condition: '' },
    ];
    it('correctly applies template variables and adhoc filters to Lucene queries', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        queryType: QueryType.Lucene,
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '$var', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var',
      };

      const interpolatedQueries = ctx.ds.interpolateVariablesInQueries([query], {}, adHocFilters);
      expect(interpolatedQueries[0].query).toBe(
        'resolvedVariable AND bar:"baz" AND -job:"grafana" AND bytes:>50 AND count:<100 AND timestamp:"2020-11-22 16:40:43"'
      );
    });

    it('should correctly apply template variables and adhoc filters to PPL queries', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        queryType: QueryType.PPL,
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '$var', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var',
      };

      const interpolatedQueries = ctx.ds.interpolateVariablesInQueries([query], {}, adHocFilters);
      expect(interpolatedQueries[0].query).toBe(
        "resolvedVariable | where `bar` = 'baz' and `job` != 'grafana' and `bytes` > 50 and `count` < 100 and `timestamp` = timestamp('2020-11-22 16:40:43.000000')"
      );
    });
  });

  describe('applyTemplateVariables', () => {
    it('should correctly handle empty query strings in Lucene queries', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '',
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      expect(interpolatedQuery.query).toBe('*');
      expect((interpolatedQuery.bucketAggs![0] as Filters).settings!.filters![0].query).toBe('*');
    });

    it('should correctly interpolate variables in Lucene query', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '$var', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var AND foo:bar',
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      expect(interpolatedQuery.query).toBe('resolvedVariable AND foo:bar');
      expect((interpolatedQuery.bucketAggs![0] as Filters).settings!.filters![0].query).toBe('resolvedVariable');
    });

    it('should correctly interpolate variables in nested fields in Lucene query', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [
          {
            field: 'avgPrice',
            settings: { interval: '$var', min_doc_count: '$var', trimEdges: '$var' },
            type: 'date_histogram',
            id: '1',
          },
        ],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var AND foo:bar',
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      expect((interpolatedQuery.bucketAggs![0] as DateHistogram).settings!.interval).toBe('resolvedVariable');
      expect((interpolatedQuery.bucketAggs![0] as DateHistogram).settings!.min_doc_count).toBe('resolvedVariable');
      expect((interpolatedQuery.bucketAggs![0] as DateHistogram).settings!.trimEdges).toBe('resolvedVariable');
    });

    it('correctly applies template variables and adhoc filters to Lucene queries', () => {
      const adHocFilters: AdHocVariableFilter[] = [
        { key: 'bar', operator: '=', value: 'baz', condition: '' },
        { key: 'job', operator: '!=', value: 'grafana', condition: '' },
        { key: 'bytes', operator: '>', value: '50', condition: '' },
        { key: 'count', operator: '<', value: '100', condition: '' },
        { key: 'timestamp', operator: '=', value: '2020-11-22 16:40:43', condition: '' },
      ];
      const query: OpenSearchQuery = {
        refId: 'A',
        queryType: QueryType.Lucene,
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '$var', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var',
      };

      // called from grafana runtime
      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {}, adHocFilters);
      expect(interpolatedQuery.query).toBe(
        'resolvedVariable AND bar:"baz" AND -job:"grafana" AND bytes:>50 AND count:<100 AND timestamp:"2020-11-22 16:40:43"'
      );
    });

    it('interpolates a multi value variable into a SQL query with SQL syntax', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [],
        metrics: [{ type: 'count', id: '1' }],
        queryType: QueryType.SQL,
        query: 'SELECT * FROM index WHERE service IN ($svc)',
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      // A Lucene rendered variable is a parenthesized OR expression, which SQL
      // reads as a single string. `IN ('("a" OR "b")')` matches no row and
      // `IN (("a" OR "b"))` matches all of them, both without an error.
      expect(interpolatedQuery.query).toBe('SELECT * FROM index WHERE service IN ("catalog","payments")');
    });

    it('interpolates a variable that is quoted in the SQL query without doubling the quotes', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [],
        metrics: [{ type: 'count', id: '1' }],
        queryType: QueryType.SQL,
        query: "SELECT * FROM index WHERE service IN ('$svc')",
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      // Quoting the variable is how it is done in PPL, so a SQL query written by
      // someone used to PPL has it too. Keeping the quotes around the rendered
      // values gives IN ('"catalog","payments"'), which matches no row.
      expect(interpolatedQuery.query).toBe('SELECT * FROM index WHERE service IN ("catalog","payments")');
    });

    it('keeps an explicit format given in the query', () => {
      const query: OpenSearchQuery = {
        refId: 'A',
        bucketAggs: [],
        metrics: [{ type: 'count', id: '1' }],
        queryType: QueryType.SQL,
        query: "SELECT * FROM index WHERE service IN (${svc:singlequote})",
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {});

      // The format is written by the user, so it is not replaced.
      expect(interpolatedQuery.query).toBe("SELECT * FROM index WHERE service IN ('catalog','payments')");
    });

    it('correctly applies template variables and adhoc filters to PPL queries', () => {
      const adHocFilters: AdHocVariableFilter[] = [
        { key: 'bar', operator: '=', value: 'baz', condition: '' },
        { key: 'job', operator: '!=', value: 'grafana', condition: '' },
        { key: 'bytes', operator: '>', value: '50', condition: '' },
        { key: 'count', operator: '<', value: '100', condition: '' },
        { key: 'timestamp', operator: '=', value: '2020-11-22 16:40:43', condition: '' },
      ];
      const query: OpenSearchQuery = {
        refId: 'A',
        queryType: QueryType.PPL,
        bucketAggs: [{ type: 'filters', settings: { filters: [{ query: '$var', label: '' }] }, id: '1' }],
        metrics: [{ type: 'count', id: '1' }],
        query: '$var',
      };

      const interpolatedQuery = ctx.ds.applyTemplateVariables(query, {}, adHocFilters);
      expect(interpolatedQuery.query).toBe(
        "resolvedVariable | where `bar` = 'baz' and `job` != 'grafana' and `bytes` > 50 and `count` < 100 and `timestamp` = timestamp('2020-11-22 16:40:43.000000')"
      );
    });
  });

  describe('Data links', () => {
    it('should add links to dataframe for logs queries', async () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: '[asd-]YYYY.MM.DD',
          interval: 'Daily',
          version: '1.0.0',
          dataLinks: [
            {
              field: 'geo.coordinates.lat',
              url: 'someUrl',
            },
            {
              field: 'geo.coordinates.lon',
              url: 'query',
              datasourceUid: 'dsUid',
            },
          ],
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);

      const mockedSuperQuery = jest
        .spyOn(DataSourceWithBackend.prototype, 'query')
        .mockImplementation((_: DataQueryRequest<OpenSearchQuery>) => of(dataLinkResponse));
      const logsQuery: OpenSearchQuery = {
        refId: 'A',
        metrics: [{ type: 'logs', id: '1' }],
        query: 'foo="bar"',
        queryType: QueryType.Lucene,
      };
      const request: DataQueryRequest<OpenSearchQuery> = {
        requestId: '',
        interval: '',
        intervalMs: 1,
        scopedVars: {},
        timezone: '',
        app: CoreApp.Explore,
        startTime: 0,
        range: createTimeRange(toUtc([2015, 4, 30, 10]), toUtc([2015, 5, 1, 10])),
        targets: [logsQuery],
      };
      const result = await lastValueFrom(ctx.ds.query(request));

      expect(mockedSuperQuery).toHaveBeenCalled();

      expect(result.data[0].fields[1].config.links?.length).toBe(1);
      expect(result.data[0].fields[1].config.links?.[0]).toEqual({
        title: '',
        url: 'someUrl',
      });
      expect(result.data[0].fields[2].config.links!.length).toBe(1);
      expect(result.data[0].fields[2].config.links![0]).toEqual({
        title: '',
        url: '',
        internal: {
          query: { query: 'query' },
          datasourceName: 'OSds',
          datasourceUid: 'dsUid',
        },
      });
    });
  });

  describe('getSupplementaryQuery', () => {
    let ds: OpenSearchDatasource;
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: '[asd-]YYYY.MM.DD',
          interval: 'Daily',
          version: '1.0.0',
          dataLinks: [
            {
              field: 'geo.coordinates.lat',
              url: 'someUrl',
            },
            {
              field: 'geo.coordinates.lon',
              url: 'query',
              datasourceUid: 'dsUid',
            },
          ],
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ds = ctx.ds;
    });
    it('does not return logs volume query for metric query', () => {
      expect(
        ds.getSupplementaryQuery(
          { type: SupplementaryQueryType.LogsVolume },
          {
            refId: 'A',
            metrics: [{ type: 'count', id: '1' }],
            bucketAggs: [{ type: 'filters', settings: { filters: [{ query: 'foo', label: '' }] }, id: '1' }],
            query: 'foo="bar"',
          }
        )
      ).toEqual(undefined);
    });
    it('returns logs volume query for log query', () => {
      expect(
        ds.getSupplementaryQuery(
          { type: SupplementaryQueryType.LogsVolume },
          {
            refId: 'A',
            metrics: [{ type: 'logs', id: '1' }],
            query: 'foo="bar"',
          }
        )
      ).toEqual({
        bucketAggs: [
          {
            field: '@timestamp',
            id: '3',
            settings: {
              interval: 'auto',
              min_doc_count: '0',
              trimEdges: '0',
            },
            type: 'date_histogram',
          },
        ],
        metrics: [
          {
            id: '1',
            type: 'count',
          },
        ],
        query: 'foo="bar"',
        refId: 'log-volume-A',
        timeField: '@timestamp',
      });
    });

    it('returns logs volume query for PPL logs', () => {
      const result = ds.getSupplementaryQuery(
        { type: SupplementaryQueryType.LogsVolume },
        {
          refId: 'A',
          query: 'source = opensearch_dashboards_sample_data_logs | where response = 200',
          queryType: QueryType.PPL,
          format: 'logs',
        }
      );

      expect(result).toEqual({
        refId: 'log-volume-A',
        query:
          'source = opensearch_dashboards_sample_data_logs | where response = 200\n' +
          '| stats count() by span(`@timestamp`, $__interval)',
        queryType: QueryType.PPL,
        format: 'time_series',
      });
    });

    it('does not return logs volume query for PPL table', () => {
      expect(
        ds.getSupplementaryQuery(
          { type: SupplementaryQueryType.LogsVolume },
          {
            refId: 'A',
            query: 'source = logs | stats count() by host',
            queryType: QueryType.PPL,
            format: 'table',
            metrics: [{ type: 'logs', id: '1' }],
          }
        )
      ).toEqual(undefined);
    });

    it('does not return logs volume query for hidden log query', () => {
      expect(
        ds.getSupplementaryQuery(
          { type: SupplementaryQueryType.LogsVolume },
          {
            refId: 'A',
            metrics: [{ type: 'logs', id: '1' }],
            query: 'foo="bar"',
            hide: true,
          }
        )
      ).toEqual(undefined);
    });
  });

  describe('logs sample', () => {
    let ds: OpenSearchDatasource;
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { database: '[asd-]YYYY.MM.DD', interval: 'Daily', version: '1.0.0' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      ds = ctx.ds;
    });

    const metricQuery: OpenSearchQuery = {
      refId: 'A',
      query: 'foo="bar"',
      metrics: [{ type: 'count', id: '1' }],
      bucketAggs: [{ type: 'date_histogram', id: '2', field: '@timestamp' }],
    };

    it('supports both logs volume and logs sample', () => {
      expect(ds.getSupportedSupplementaryQueryTypes()).toEqual([
        SupplementaryQueryType.LogsVolume,
        SupplementaryQueryType.LogsSample,
      ]);
    });

    it('returns a logs query keeping the query string and with the limit for a metric query', () => {
      expect(ds.getSupplementaryQuery({ type: SupplementaryQueryType.LogsSample, limit: 100 }, metricQuery)).toEqual({
        refId: 'log-sample-A',
        query: 'foo="bar"',
        queryType: QueryType.Lucene,
        luceneQueryType: LuceneQueryType.Logs,
        metrics: [{ type: 'logs', id: '1', settings: { size: '100' } }],
        bucketAggs: [],
        timeField: '@timestamp',
      });
    });

    it('does not set a size when no limit is given', () => {
      const result = ds.getSupplementaryQuery({ type: SupplementaryQueryType.LogsSample }, metricQuery);
      expect(result?.metrics).toEqual([{ type: 'logs', id: '1' }]);
    });

    it('keeps the index override of the metric query', () => {
      const result = ds.getSupplementaryQuery(
        { type: SupplementaryQueryType.LogsSample, limit: 100 },
        { ...metricQuery, index: 'other-index' }
      );
      expect(result?.index).toBe('other-index');
    });

    it('uses the configured time field', () => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: { database: 'x', timeField: 'ts', version: '1.0.0' } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
      const result = ctx.ds.getSupplementaryQuery({ type: SupplementaryQueryType.LogsSample, limit: 100 }, metricQuery);
      expect(result?.timeField).toBe('ts');
    });

    it.each([
      ['a logs query', { ...metricQuery, metrics: [{ type: 'logs', id: '1' }], bucketAggs: [] }],
      ['a raw data query', { ...metricQuery, metrics: [{ type: 'raw_data', id: '1' }], bucketAggs: [] }],
      ['a raw document query', { ...metricQuery, metrics: [{ type: 'raw_document', id: '1' }], bucketAggs: [] }],
      ['a traces query', { ...metricQuery, luceneQueryType: LuceneQueryType.Traces }],
      [
        'a metric query not grouped by date',
        { ...metricQuery, bucketAggs: [{ type: 'terms', id: '2', field: 'host' }] },
      ],
      ['a hidden metric query', { ...metricQuery, hide: true }],
      ['a PPL query', { refId: 'A', query: 'source = logs', queryType: QueryType.PPL, format: 'time_series' as const }],
    ] as Array<[string, OpenSearchQuery]>)('does not return a logs sample for %s', (_name, query) => {
      expect(ds.getSupplementaryQuery({ type: SupplementaryQueryType.LogsSample, limit: 100 }, query)).toBeUndefined();
    });

    it('builds a logs sample request with a limit of 100 only for the suitable targets', () => {
      const logsQuery: OpenSearchQuery = {
        refId: 'B',
        query: '',
        metrics: [{ type: 'logs', id: '1' }],
        bucketAggs: [],
      };
      const request = { targets: [metricQuery, logsQuery], app: 'explore' } as DataQueryRequest<OpenSearchQuery>;

      const result = ds.getSupplementaryRequest(SupplementaryQueryType.LogsSample, request);

      expect(result?.targets).toHaveLength(1);
      expect(result?.targets[0].refId).toBe('log-sample-A');
      expect(result?.targets[0].metrics).toEqual([{ type: 'logs', id: '1', settings: { size: '100' } }]);
      expect(result?.app).toBe('explore');
      // the original request is not mutated
      expect(request.targets).toEqual([metricQuery, logsQuery]);
    });

    it('returns no logs sample request when no target is suitable', () => {
      const logsQuery: OpenSearchQuery = {
        refId: 'B',
        query: '',
        metrics: [{ type: 'logs', id: '1' }],
        bucketAggs: [],
      };
      expect(
        ds.getSupplementaryRequest(SupplementaryQueryType.LogsSample, {
          targets: [logsQuery],
        } as DataQueryRequest<OpenSearchQuery>)
      ).toBeUndefined();
    });

    it('still builds logs volume only for logs queries', () => {
      expect(ds.getSupplementaryQuery({ type: SupplementaryQueryType.LogsVolume }, metricQuery)).toBeUndefined();
    });
  });

  describe('getIndices', () => {
    beforeEach(() => {
      ctx.ds = new OpenSearchDatasource({} as DataSourceInstanceSettings<OpenSearchOptions>);
    });

    it('should call getResourceRequest with _cat/indices', async () => {
      const mockResource = jest
        .fn()
        .mockResolvedValue([{ index: 'test-index', status: 'open', health: 'green', 'docs.count': '100' }]);
      ctx.ds.getResource = mockResource;

      await ctx.ds.getIndices();

      expect(mockResource).toHaveBeenCalledWith('_cat/indices', undefined, undefined);
    });

    it('should filter out indices starting with .', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue([
        { index: '.kibana', status: 'open', health: 'green', 'docs.count': '1' },
        { index: '.opensearch-dashboards', status: 'open', health: 'green', 'docs.count': '5' },
        { index: 'my-logs', status: 'open', health: 'green', 'docs.count': '100' },
        { index: 'metrics', status: 'open', health: 'yellow', 'docs.count': '200' },
      ]);

      const result = await ctx.ds.getIndices();

      expect(result).toHaveLength(2);
      expect(result.map((r: any) => r.index)).toEqual(['metrics', 'my-logs']);
    });

    it('should sort results alphabetically', async () => {
      ctx.ds.getResource = jest.fn().mockResolvedValue([
        { index: 'zebra', status: 'open', health: 'green', 'docs.count': '10' },
        { index: 'alpha', status: 'open', health: 'green', 'docs.count': '20' },
        { index: 'middle', status: 'open', health: 'green', 'docs.count': '30' },
      ]);

      const result = await ctx.ds.getIndices();

      expect(result.map((r: any) => r.index)).toEqual(['alpha', 'middle', 'zebra']);
    });

    it('should throw descriptive error on failure', async () => {
      ctx.ds.getResource = jest.fn().mockRejectedValue(new Error('Network error'));

      await expect(ctx.ds.getIndices()).rejects.toThrow();
    });
  });

  describe('getTerms', () => {
    beforeEach(() => {
      createDatasource({
        url: OPENSEARCH_MOCK_URL,
        jsonData: {
          database: 'configured-index',
          version: '2.0.0',
          flavor: Flavor.OpenSearch,
        } as OpenSearchOptions,
      } as DataSourceInstanceSettings<OpenSearchOptions>);
    });

    it('should use the index override in the msearch header when provided', async () => {
      let requestData = '';
      ctx.ds.postResource = jest.fn().mockImplementation((_path: string, data: string) => {
        requestData = data;
        return Promise.resolve({
          responses: [{ aggregations: { '1': { buckets: [{ key: 'in-stock' }] } } }],
        });
      });

      await ctx.ds.getTerms({ field: 'status', query: '*' }, undefined, false, 'inventory');

      const header = JSON.parse(requestData.split('\n')[0]);
      expect(header.index).toBe('inventory');
    });

    it('should use the configured index pattern in the msearch header when no override is provided', async () => {
      let requestData = '';
      ctx.ds.postResource = jest.fn().mockImplementation((_path: string, data: string) => {
        requestData = data;
        return Promise.resolve({
          responses: [{ aggregations: { '1': { buckets: [{ key: 'in-stock' }] } } }],
        });
      });

      await ctx.ds.getTerms({ field: 'status', query: '*' });

      const header = JSON.parse(requestData.split('\n')[0]);
      expect(header.index).toBe('configured-index');
    });

    it('should use key_as_string for boolean tag values', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        responses: [
          {
            aggregations: {
              '1': {
                buckets: [
                  { key: 0, key_as_string: 'false', doc_count: 3 },
                  { key: 1, key_as_string: 'true', doc_count: 3 },
                ],
              },
            },
          },
        ],
      });

      const result = await ctx.ds.getTerms({ field: 'muted', query: '*' }, undefined, true);

      expect(result).toEqual([
        { text: 'false', value: 'false' },
        { text: 'true', value: 'true' },
      ]);
    });

    it('should keep the numeric key as tag value for non-boolean buckets with key_as_string', async () => {
      ctx.ds.postResource = jest.fn().mockResolvedValue({
        responses: [
          {
            aggregations: {
              '1': { buckets: [{ key: 1700000000000, key_as_string: '2023-11-14T22:13:20.000Z', doc_count: 1 }] },
            },
          },
        ],
      });

      const result = await ctx.ds.getTerms({ field: '@timestamp', query: '*' }, undefined, true);

      expect(result).toEqual([{ text: '2023-11-14T22:13:20.000Z', value: '1700000000000' }]);
    });
  });
});

describe('enhanceDataFrame', () => {
  it('adds links to dataframe', () => {
    const df: DataFrame = {
      length: 0,
      fields: [
        {
          config: {},
          name: 'urlField',
          values: [],
          type: FieldType.string,
        },
        {
          config: {},
          name: 'traceField',
          values: [],
          type: FieldType.string,
        },
      ],
    };

    enhanceDataFrame(df, [
      {
        field: 'urlField',
        url: 'someUrl',
      },
      {
        field: 'traceField',
        url: 'query',
        datasourceUid: 'dsUid',
      },
    ]);

    expect(df.fields[0].config.links!.length).toBe(1);
    expect(df.fields[0].config.links![0]).toEqual({
      title: '',
      url: 'someUrl',
    });
    expect(df.fields[1].config.links!.length).toBe(1);
    expect(df.fields[1].config.links![0]).toEqual({
      title: '',
      url: '',
      internal: {
        query: { query: 'query' },
        datasourceName: 'OSds',
        datasourceUid: 'dsUid',
      },
    });
  });
});

const logsResponse: DataQueryResponse = {
  data: [
    {
      refId: 'A',
      meta: {},
      name: 'logs',
      fields: [
        {
          config: {},
          name: '@timestamp',
          values: [['2019-06-24T09:51:19.765Z', '2019-06-24T09:52:19.765Z']],
        },
        {
          config: {},
          name: 'message',
          values: [['message1', 'message2']],
        },
        {
          config: {},
          name: 'host',
          values: [['host1', 'host2']],
        },
      ],
    },
  ],
};

const dataLinkResponse: DataQueryResponse = {
  data: [
    {
      refId: 'A',
      meta: {},
      fields: [
        {
          name: 'timestamp',
          type: 'time',
          typeInfo: {
            frame: 'time.Time',
            nullable: true,
          },
          config: {
            filterable: true,
          },
          values: [1682432036905],
          entities: {},
        },
        {
          name: 'geo.coordinates.lat',
          type: 'number',
          typeInfo: {
            frame: 'float64',
            nullable: true,
          },
          config: {
            filterable: true,
          },
          values: [45.36216083],
          entities: {},
        },
        {
          name: 'geo.coordinates.lon',
          type: 'number',
          typeInfo: {
            frame: 'float64',
            nullable: true,
          },
          config: {
            filterable: true,
          },
          values: [-68.53474694],
          entities: {},
        },
      ],
      length: 500,
    },
  ],
};
