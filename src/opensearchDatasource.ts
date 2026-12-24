import _ from 'lodash';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import {
  DataSourceInstanceSettings,
  DataQueryRequest,
  DataQueryResponse,
  DataFrame,
  ScopedVars,
  DataLink,
  MetricFindValue,
  TimeRange,
  toUtc,
  getDefaultTimeRange,
  ToggleFilterAction,
  QueryFilterOptions,
  AdHocVariableFilter,
  AnnotationEvent,
  DataSourceWithSupplementaryQueriesSupport,
  LogLevel,
  SupplementaryQueryOptions,
  SupplementaryQueryType,
} from '@grafana/data';
import { IndexPattern } from './index_pattern';
import { QueryBuilder } from './QueryBuilder';
import {
  BackendSrvRequest,
  DataSourceWithBackend,
  FetchError,
  HealthCheckError,
  TemplateSrv,
  getDataSourceSrv,
  getTemplateSrv,
} from '@grafana/runtime';
import {
  DataLinkConfig,
  Flavor,
  LuceneQueryType,
  OpenSearchAnnotationQuery,
  OpenSearchIndex,
  OpenSearchOptions,
  OpenSearchQuery,
  QueryType,
} from './types';
import { metricAggregationConfig } from './components/QueryEditor/MetricAggregationsEditor/utils';
import {
  isMetricAggregationWithField,
  isPipelineAggregationWithMultipleBucketPaths,
} from './components/QueryEditor/MetricAggregationsEditor/aggregations';
import { bucketAggregationConfig } from './components/QueryEditor/BucketAggregationsEditor/utils';
import {
  isBucketAggregationWithField,
  BucketAggregation,
} from './components/QueryEditor/BucketAggregationsEditor/aggregations';
import { gte, lt, satisfies, valid } from 'semver';
import { OpenSearchAnnotationsQueryEditor } from './components/QueryEditor/AnnotationQueryEditor';
import { trackQuery } from 'tracking';
import { enhanceDataFramesWithDataLinks, isTimeSeriesQuery, joinIndexPath, memoizeAsync, sha256 } from 'utils';
import { AVAILABLE_FLAVORS, Version } from 'configuration/utils';
import {
  PPLQueryHasFilter,
  addAdhocFilterToPPLQuery,
  addAdHocFilterToSQLQuery,
  addLuceneAdHocFilter,
  luceneQueryHasFilter,
  toggleQueryFilterForLucene,
  toggleQueryFilterForPPL,
  toggleQueryFilterForSQL,
  SQLQueryHasFilter,
} from 'modifyQuery';
import { PPLCompletionItemProvider } from 'language/ppl/completion/PPLCompletionItemProvider';
import { SQLCompletionItemProvider } from 'language/sql/completion/SQLCompletionItemProvider';
import { applyTimeRangeToSQLQuery } from 'language/sql/sqlQuery';
import { OpenSearchVariableSupport } from 'variables';

// Those are metadata fields as defined in https://www.elastic.co/guide/en/elasticsearch/reference/current/mapping-fields.html#_identity_metadata_fields.
// custom fields can start with underscores, therefore is not safe to exclude anything that starts with one.
const META_FIELDS = ['_index', '_type', '_id', '_source', '_size', '_field_names', '_ignored', '_routing', '_meta'];
export const REF_ID_STARTER_LOG_VOLUME = 'log-volume-';
export const REF_ID_STARTER_LOG_SAMPLE = 'log-sample-';
const LOGS_SAMPLE_LIMIT = 100;

/**
 * The interpolation format to render a variable in for a SQL query.
 *
 * Grafana does not know which language a query is written in and renders a multi
 * value variable as a parenthesized OR expression, which is what Lucene needs. A
 * SQL query reads that expression as a single string, so `IN ($svc)` turns into
 * `IN (("a" OR "b"))` and matches every row, while `IN ('$svc')` matches none.
 * Both are wrong and neither reports an error.
 *
 * SQL string literals are quoted with double quotes, so a variable is rendered
 * with the sqlstring format, which quotes every value of a multi value variable
 * on its own and turns `IN ($svc)` into `IN ("a","b")`. A format written in the
 * query itself, such as `${svc:singlequote}`, takes precedence over this default.
 */
const SQL_VARIABLE_FORMAT = 'sqlstring';

/**
 * Returns the SQL of a query variable, or undefined when the variable is not a
 * SQL variable.
 *
 * A SQL variable is marked as one, because the editor writes the query type
 * along with the query. Anything else is left to the JSON path, where a query
 * that is not the JSON a variable needs raises instead of quietly listing no
 * values.
 */
const getSQLVariableQuery = (query: unknown): string | undefined => {
  if (typeof query !== 'object' || query === null) {
    return undefined;
  }

  const value = query as { queryType?: string; query?: unknown };
  if (value.queryType === QueryType.SQL && typeof value.query === 'string') {
    return value.query;
  }

  return undefined;
};

/**
 * Matches a variable that is wrapped in quotes in the query itself. A variable
 * with an explicit format, such as `${svc:singlequote}`, is not matched because
 * the format is part of the expression.
 */
const QUOTED_SQL_VARIABLE = /(['"])(\$\{?[A-Za-z_]\w*\}?)\1/g;

export class OpenSearchDatasource
  extends DataSourceWithBackend<OpenSearchQuery, OpenSearchOptions>
  implements DataSourceWithSupplementaryQueriesSupport<OpenSearchQuery>
{
  basicAuth?: string;
  withCredentials?: boolean;
  url: string;
  name: string;
  uid: string;
  type: string;
  index: string;
  timeField: string;
  flavor: Flavor;
  variables: OpenSearchVariableSupport;
  version: string;
  interval: string;
  maxConcurrentShardRequests?: number;
  queryBuilder: QueryBuilder;
  indexPattern: IndexPattern;
  logMessageField?: string;
  logLevelField?: string;
  dataLinks: DataLinkConfig[];
  pplEnabled?: boolean;
  sqlEnabled?: boolean;
  sigV4Auth?: boolean;
  pplCompletionItemProvider: PPLCompletionItemProvider;
  sqlCompletionItemProvider: SQLCompletionItemProvider;

  constructor(
    instanceSettings: DataSourceInstanceSettings<OpenSearchOptions>,
    private readonly templateSrv: TemplateSrv = getTemplateSrv()
  ) {
    super(instanceSettings);
    this.basicAuth = instanceSettings.basicAuth;
    this.withCredentials = instanceSettings.withCredentials;
    this.url = instanceSettings.url!;
    this.name = instanceSettings.name;
    this.uid = instanceSettings.uid;
    this.type = instanceSettings.type;
    const settingsData = instanceSettings.jsonData || ({} as OpenSearchOptions);
    this.index = settingsData.database ?? '';

    this.timeField = settingsData.timeField;
    this.flavor = settingsData.flavor || Flavor.OpenSearch;
    this.variables = new OpenSearchVariableSupport(this);
    this.version = settingsData.version;
    this.indexPattern = new IndexPattern(this.index, settingsData.interval);
    this.interval = settingsData.timeInterval;
    this.maxConcurrentShardRequests = settingsData.maxConcurrentShardRequests;
    this.queryBuilder = new QueryBuilder({
      timeField: this.timeField,
      flavor: this.flavor,
      version: this.version,
    });
    this.logMessageField = settingsData.logMessageField || '';
    this.logLevelField = settingsData.logLevelField || '';
    this.dataLinks = settingsData.dataLinks || [];
    this.annotations = {
      QueryEditor: OpenSearchAnnotationsQueryEditor,
    };

    if (this.logMessageField === '') {
      this.logMessageField = undefined;
    }

    if (this.logLevelField === '') {
      this.logLevelField = undefined;
    }
    this.pplEnabled = settingsData.pplEnabled ?? true;
    this.sqlEnabled = settingsData.sqlEnabled ?? true;
    this.sigV4Auth = settingsData.sigV4Auth ?? false;
    this.pplCompletionItemProvider = new PPLCompletionItemProvider(
      (index?: string) => this.getFields(undefined, undefined, index),
      this.getIndices.bind(this),
      (field: string, index?: string) => this.getTerms({ field, query: '*' }, undefined, false, index)
    );
    this.sqlCompletionItemProvider = new SQLCompletionItemProvider(
      (index?: string) => this.getFields(undefined, undefined, index),
      this.getIndices.bind(this),
      (field: string, index?: string) => this.getTerms({ field, query: '*' }, undefined, false, index)
    );
  }

  /**
   * Private method used in the `getSupplementaryRequest` for DataSourceWithSupplementaryQueriesSupport, specifically for Logs volume queries.
   * @returns A DataQueryRequest or undefined if no suitable queries are found.
   */
  private getLogsVolumeDataProvider(
    request: DataQueryRequest<OpenSearchQuery>
  ): DataQueryRequest<OpenSearchQuery> | undefined {
    const logsVolumeRequest = _.cloneDeep(request);
    const targets = logsVolumeRequest.targets
      .map((target) => this.getSupplementaryQuery({ type: SupplementaryQueryType.LogsVolume }, target))
      .filter((query): query is OpenSearchQuery => !!query);

    if (!targets.length) {
      return undefined;
    }

    return { ...logsVolumeRequest, targets };
  }

  /**
   * Private method used in the `getSupplementaryRequest` for DataSourceWithSupplementaryQueriesSupport, specifically for Logs sample queries.
   * @returns A DataQueryRequest or undefined if no suitable queries are found.
   */
  private getLogsSampleDataProvider(
    request: DataQueryRequest<OpenSearchQuery>
  ): DataQueryRequest<OpenSearchQuery> | undefined {
    const logsSampleRequest = _.cloneDeep(request);
    const targets = logsSampleRequest.targets
      .map((target) =>
        this.getSupplementaryQuery({ type: SupplementaryQueryType.LogsSample, limit: LOGS_SAMPLE_LIMIT }, target)
      )
      .filter((query): query is OpenSearchQuery => !!query);

    if (!targets.length) {
      return undefined;
    }

    return { ...logsSampleRequest, targets };
  }

  getSupplementaryRequest(
    type: SupplementaryQueryType,
    request: DataQueryRequest<OpenSearchQuery>
  ): DataQueryRequest<OpenSearchQuery> | undefined {
    switch (type) {
      case SupplementaryQueryType.LogsVolume:
        return this.getLogsVolumeDataProvider(request);
      case SupplementaryQueryType.LogsSample:
        return this.getLogsSampleDataProvider(request);
      default:
        return undefined;
    }
  }

  /**
   * Implemented for DataSourceWithSupplementaryQueriesSupport.
   * It returns the supplementary types that the data source supports.
   * @returns An array of supported supplementary query types.
   */
  getSupportedSupplementaryQueryTypes(): SupplementaryQueryType[] {
    return [SupplementaryQueryType.LogsVolume, SupplementaryQueryType.LogsSample];
  }

  /**
   * Implemented for DataSourceWithSupplementaryQueriesSupport.
   * It retrieves supplementary queries based on the provided options and ES query.
   * @returns A supplemented ES query or undefined if unsupported.
   */
  getSupplementaryQuery(options: SupplementaryQueryOptions, query: OpenSearchQuery): OpenSearchQuery | undefined {
    if (query.hide) {
      return undefined;
    }

    const isPPL = query.queryType === QueryType.PPL;

    const isLuceneLogQuery = !isPPL && query.metrics?.length === 1 && query.metrics[0].type === 'logs';

    const isPPLLogQuery = isPPL && query.format === 'logs';

    switch (options.type) {
      case SupplementaryQueryType.LogsVolume:
        if (!isLuceneLogQuery && !isPPLLogQuery) {
          return undefined;
        }

        if (isPPL) {
          return this.buildPPLLogsVolumeQuery(query);
        }

        return this.buildLuceneLogsVolumeQuery(query);

      case SupplementaryQueryType.LogsSample:
        if (isPPL || !isTimeSeriesQuery(query)) {
          return undefined;
        }

        return this.buildLuceneLogsSampleQuery(query, options.limit);

      default:
        return undefined;
    }
  }

  private buildLuceneLogsVolumeQuery(query: OpenSearchQuery): OpenSearchQuery {
    const bucketAggs: BucketAggregation[] = [];
    const timeField = this.timeField ?? '@timestamp';

    if (this.logLevelField) {
      bucketAggs.push({
        id: '2',
        type: 'terms',
        settings: {
          min_doc_count: '0',
          size: '0',
          order: 'desc',
          orderBy: '_count',
          missing: LogLevel.unknown,
        },
        field: this.logLevelField,
      });
    }

    bucketAggs.push({
      id: '3',
      type: 'date_histogram',
      settings: {
        interval: 'auto',
        min_doc_count: '0',
        trimEdges: '0',
      },
      field: timeField,
    });

    return {
      refId: `${REF_ID_STARTER_LOG_VOLUME}${query.refId}`,
      query: query.query,
      metrics: [{ type: 'count', id: '1' }],
      timeField,
      bucketAggs,
    };
  }

  private buildLuceneLogsSampleQuery(query: OpenSearchQuery, limit?: number): OpenSearchQuery {
    return {
      refId: `${REF_ID_STARTER_LOG_SAMPLE}${query.refId}`,
      query: query.query,
      queryType: QueryType.Lucene,
      luceneQueryType: LuceneQueryType.Logs,
      metrics: [{ type: 'logs', id: '1', ...(limit ? { settings: { size: limit.toString() } } : {}) }],
      bucketAggs: [],
      timeField: this.timeField ?? '@timestamp',
      // Query the same index as the metric query when it overrides the data source's index
      ...(query.index ? { index: query.index } : {}),
    };
  }

  private buildPPLLogsVolumeQuery(query: OpenSearchQuery): OpenSearchQuery {
    const timeField = this.timeField ?? '@timestamp';
    const queryText = query.query?.trim() || '';
    const statsClause = `| stats count() by span(\`${timeField}\`, $__interval)`;

    return {
      refId: `${REF_ID_STARTER_LOG_VOLUME}${query.refId}`,
      query: [queryText, statsClause].filter(Boolean).join('\n'),
      queryType: QueryType.PPL,
      format: 'time_series',
    };
  }

  /**
   * Sends a GET request to the specified url on the newest matching and available index.
   *
   * When multiple indices span the provided time range, the request is sent starting from the newest index,
   * and then going backwards until an index is found.
   *
   * @param url the url to query the index on, for example `_mapping`.
   */
  private get(url: string, range = getDefaultTimeRange(), indexOverride?: string) {
    if (indexOverride) {
      return this.getResourceRequest(joinIndexPath(indexOverride, url)).then((results: any) => {
        return results;
      });
    }

    const indexList = this.indexPattern.getIndexList(range.from, range.to);
    // @ts-ignore-next-line
    let requestObservable: Promise<any>;
    if (_.isArray(indexList) && indexList.length) {
      requestObservable = this.requestAllIndices(indexList, url);
    } else {
      const path = joinIndexPath(this.indexPattern.getIndexForToday(), url);
      requestObservable = this.getResourceRequest(path);
    }
    return requestObservable.then((results: any) => {
      let data = results;
      return data;
    });
  }

  private async requestAllIndices(indexList: string[], url: string): Promise<any> {
    const maxTraversals = 7; // do not go beyond one week (for a daily pattern)
    const listLen = indexList.length;
    for (let i = 0; i < Math.min(listLen, maxTraversals); i++) {
      const path = joinIndexPath(indexList[listLen - i - 1], url);
      try {
        return await this.getResourceRequest(path);
      } catch (err) {
        // TODO: use `isFetchError` when using grafana9
        if ((err as FetchError).status !== 404 || i === maxTraversals - 1) {
          throw err;
        }
      }
    }
  }

  getResourceRequest(path: string, params?: BackendSrvRequest['params'], options?: Partial<BackendSrvRequest>) {
    return this.getResource(path, params, options);
  }

  async postResourceRequest(path: string, data?: BackendSrvRequest['data'], options?: Partial<BackendSrvRequest>) {
    const resourceOptions = options ?? {};
    resourceOptions.headers = resourceOptions.headers ?? {};
    resourceOptions.headers['content-type'] = 'application/x-ndjson';
    if (this.sigV4Auth && data) {
      resourceOptions.headers['x-amz-content-sha256'] = await sha256(data);
    }

    return this.postResource(path, data, resourceOptions);
  }

  annotationQuery(options: any): Promise<AnnotationEvent[]> {
    const annotation: OpenSearchAnnotationQuery = options.annotation;
    if (annotation.target?.queryType === QueryType.SQL) {
      return this.annotationQueryWithSQL(annotation, options.range);
    }

    const payload = this.prepareAnnotationRequest(options);
    // TODO: make this a query instead of a resource request
    const annotationObservable = this.postResourceRequest('_msearch', payload);
    return annotationObservable.then(
      (res: any) => {
        const hits = res.responses[0].hits.hits ?? [];
        return this.processHitsToAnnotationEvents(options.annotation, hits);
      },
      (reason: any) => {
        throw new Error('Error querying annotations: ' + reason);
      }
    );
  }

  /**
   * Runs the SQL query of an annotation and turns the rows of the result into
   * annotations.
   *
   * A SQL query is not a Lucene query, so it cannot be sent to _msearch: the
   * query text would be read as a Lucene query and match nothing. The time range
   * is a condition of the query, so the query itself has to select the columns
   * the annotation needs.
   */
  private async annotationQueryWithSQL(
    annotation: OpenSearchAnnotationQuery,
    range: TimeRange
  ): Promise<AnnotationEvent[]> {
    const timeField = annotation.timeField || '@timestamp';
    const query = applyTimeRangeToSQLQuery(
      annotation.target.query ?? annotation.query ?? '',
      timeField,
      range.from.toISOString(),
      range.to.toISOString()
    );

    const response = (await this.postResource(this.getSQLUrl(), { query }, {
      headers: { 'content-type': 'application/json' },
    })) as { schema?: Array<{ name: string }>; datarows?: unknown[][] };

    const columns = (response?.schema ?? []).map((field) => field.name);
    const rows = response?.datarows ?? [];

    return rows.flatMap((row) => {
      // A column is found by the name it is selected as, or by the field the
      // annotation configures, which is how a Lucene annotation is written.
      const value = (name?: string) => {
        if (!name) {
          return undefined;
        }
        const index = columns.indexOf(name);
        return index === -1 ? undefined : row[index];
      };

      const rowTime = value(timeField);
      // An annotation without a time has no place on the panel, and the date
      // conversion falls back to the current time, which would put it at the end
      // of the range. The query has to select the time column to be an annotation.
      if (rowTime === undefined || rowTime === null || rowTime === '') {
        return [];
      }

      const time = toUtc(rowTime as string | number).valueOf();
      const event: { annotation: any; time: number; timeEnd?: number; text: string; tags?: string[] } = {
        annotation,
        time,
        text: (value(annotation.textField) ?? value(annotation.titleField) ?? '') as string,
      };

      if (annotation.timeEndField) {
        const rowTimeEnd = value(annotation.timeEndField);
        const timeEnd = rowTimeEnd === undefined || rowTimeEnd === null ? NaN : toUtc(rowTimeEnd as string | number).valueOf();
        if (!isNaN(timeEnd)) {
          event.timeEnd = timeEnd;
        }
      }

      const tags = value(annotation.tagsField);
      if (typeof tags === 'string') {
        event.tags = tags.split(',');
      } else if (Array.isArray(tags)) {
        event.tags = tags.map(String);
      }

      return event;
    });
  }

  private prepareAnnotationRequest(options: { annotation: OpenSearchAnnotationQuery; range: TimeRange }) {
    const annotation = options.annotation;
    const timeField = annotation.timeField || '@timestamp';
    const timeEndField = annotation.timeEndField || null;
    const queryString = annotation.query || annotation.target.query;

    const dateRanges = [];
    const rangeStart: any = {};
    rangeStart[timeField] = {
      from: options.range.from.valueOf(),
      to: options.range.to.valueOf(),
      format: 'epoch_millis',
    };
    dateRanges.push({ range: rangeStart });

    if (timeEndField) {
      const rangeEnd: any = {};
      rangeEnd[timeEndField] = {
        from: options.range.from.valueOf(),
        to: options.range.to.valueOf(),
        format: 'epoch_millis',
      };
      dateRanges.push({ range: rangeEnd });
    }

    const queryInterpolated = getTemplateSrv().replace(queryString, {}, 'lucene');
    const query = {
      bool: {
        filter: [
          {
            bool: {
              should: dateRanges,
              minimum_should_match: 1,
            },
          },
          {
            query_string: {
              query: queryInterpolated,
            },
          },
        ],
      },
    };

    const data: any = {
      query,
      size: 10000,
    };

    // fields field are only supported in ES < 5.x
    if (this.flavor === Flavor.Elasticsearch && lt(this.version, '5.0.0')) {
      data.fields = [timeField, '_source'];
    }

    const header: any = {
      search_type: 'query_then_fetch',
      ignore_unavailable: true,
    };

    // old elastic annotations had index specified on them
    if (annotation.index) {
      header.index = annotation.index;
    } else {
      header.index = this.indexPattern.getIndexList(options.range.from, options.range.to);
    }

    return JSON.stringify(header) + '\n' + JSON.stringify(data) + '\n';
  }

  // Private method used in the `annotationQuery` to process Elasticsearch hits into AnnotationEvents
  private processHitsToAnnotationEvents(annotation: OpenSearchAnnotationQuery, hits: Array<{ [key: string]: any }>) {
    const timeField = annotation.timeField || '@timestamp';
    const timeEndField = annotation.timeEndField || null;
    const tagsField = annotation.tagsField || 'tags';
    const textField = annotation.textField || null;
    const list: AnnotationEvent[] = [];
    const getFieldFromSource = (source: any, fieldName: any) => {
      if (!fieldName) {
        return;
      }

      const fieldNames = fieldName.split('.');
      let fieldValue = source;

      for (let i = 0; i < fieldNames.length; i++) {
        fieldValue = fieldValue[fieldNames[i]];
        if (!fieldValue) {
          console.log('could not find field in annotation: ', fieldName);
          return '';
        }
      }

      return fieldValue;
    };

    for (let i = 0; i < hits.length; i++) {
      const source = hits[i]._source;
      let time = getFieldFromSource(source, timeField);
      if (typeof hits[i].fields !== 'undefined') {
        const fields = hits[i].fields;
        if (_.isString(fields[timeField]) || _.isNumber(fields[timeField])) {
          time = fields[timeField];
        }
      }

      const event: {
        annotation: any;
        time: number;
        timeEnd?: number;
        text: string;
        tags?: string[];
      } = {
        annotation: annotation,
        time: toUtc(time).valueOf(),
        text: getFieldFromSource(source, textField),
      };

      if (timeEndField) {
        const timeEnd = getFieldFromSource(source, timeEndField);
        if (timeEnd) {
          event.timeEnd = toUtc(timeEnd).valueOf();
        }
      }

      // legacy support for title field
      if (annotation.titleField) {
        const title = getFieldFromSource(source, annotation.titleField);
        if (title) {
          event.text = title + '\n' + event.text;
        }
      }

      let tags = getFieldFromSource(source, tagsField);
      if (typeof tags === 'string') {
        tags = tags.split(',');
      }
      event.tags = tags;

      list.push(event);
    }
    return list;
  }

  // called when an ad hoc filter is added in Explore
  toggleQueryFilter(query: OpenSearchQuery, filter: ToggleFilterAction): OpenSearchQuery {
    if (query.queryType === QueryType.Lucene) {
      return { ...query, query: toggleQueryFilterForLucene(query.query || '', filter) };
    } else if (query.queryType === QueryType.SQL) {
      return { ...query, query: toggleQueryFilterForSQL(query.query || '', filter) };
    } else {
      return { ...query, query: toggleQueryFilterForPPL(query.query || '', filter) };
    }
  }

  queryHasFilter(query: OpenSearchQuery, options: QueryFilterOptions): boolean {
    if (query.queryType === QueryType.PPL) {
      const adHocFilter: AdHocVariableFilter = {
        key: options.key,
        value: options.value,
        // explore ad hoc filters only have equality operators
        operator: options.type === 'FILTER_FOR' ? '=' : '!=',
      };
      return PPLQueryHasFilter(query.query || '', adHocFilter);
    } else if (query.queryType === QueryType.SQL) {
      const adHocFilter: AdHocVariableFilter = {
        key: options.key,
        value: options.value,
        // explore ad hoc filters only have equality operators
        operator: options.type === 'FILTER_FOR' ? '=' : '!=',
      };
      return SQLQueryHasFilter(query.query || '', adHocFilter);
    } else {
      return luceneQueryHasFilter(query.query || '', options.key, options.value);
    }
  }

  private interpolateLuceneQuery(queryString: string, scopedVars: ScopedVars) {
    return this.templateSrv.replace(queryString, scopedVars, 'lucene');
  }

  private interpolatePPLQuery(queryString: string, scopedVars: ScopedVars) {
    return this.templateSrv.replace(queryString, scopedVars, 'csv');
  }

  private interpolateSQLQuery(queryString: string, scopedVars: ScopedVars) {
    // A variable wrapped in quotes is quoted by the query itself, which is how it
    // is written in PPL. The sqlstring format quotes every value of a multi value
    // variable on its own, so the quotes around the variable would end up around
    // the whole list and turn `IN ('$svc')` into `IN ('"a","b"')`, which matches
    // no row.
    const unquoted = queryString.replace(QUOTED_SQL_VARIABLE, '$2');
    return this.templateSrv.replace(unquoted, scopedVars, SQL_VARIABLE_FORMAT);
  }

  // called from Explore
  interpolateVariablesInQueries(
    queries: OpenSearchQuery[],
    scopedVars: ScopedVars | {},
    filters?: AdHocVariableFilter[]
  ): OpenSearchQuery[] {
    return queries.map((q) => this.applyTemplateVariables(q, scopedVars, filters));
  }

  applyTemplateVariables(
    query: OpenSearchQuery,
    scopedVars: ScopedVars,
    adHocFilters?: AdHocVariableFilter[]
  ): OpenSearchQuery {
    let interpolatedQuery: string;
    if (query.queryType === QueryType.PPL) {
      interpolatedQuery = this.interpolatePPLQuery(query.query || '', scopedVars);
    } else if (query.queryType === QueryType.SQL) {
      // SQL is not Lucene: a variable rendered by the Lucene format is a
      // parenthesized OR expression, which SQL reads as a single string.
      interpolatedQuery = this.interpolateSQLQuery(query.query || '', scopedVars);
    } else {
      interpolatedQuery = this.interpolateLuceneQuery(query.query || '*', scopedVars);
    }
    // We need a separate interpolation format for lucene queries, therefore we first interpolate any
    // lucene query string and then everything else
    for (let bucketAgg of query.bucketAggs || []) {
      if (bucketAgg.type === 'filters') {
        for (let filter of bucketAgg.settings?.filters || []) {
          filter.query = this.interpolateLuceneQuery(filter.query, scopedVars) || '*';
        }
      }
    }

    const queryWithAppliedAdHocFilters = adHocFilters?.length
      ? this.addAdHocFilters({ ...query, query: interpolatedQuery }, adHocFilters)
      : interpolatedQuery;

    // interpolate any nested fields (interval etc.)
    const finalQuery = JSON.parse(
      this.templateSrv.replace(JSON.stringify({ ...query, query: queryWithAppliedAdHocFilters }), scopedVars)
    );
    return finalQuery;
  }

  addAdHocFilters(target: OpenSearchQuery, adHocFilters: AdHocVariableFilter[]): string {
    if (target.queryType === QueryType.PPL) {
      let finalQuery: string = target.query || '';
      adHocFilters.forEach((filter, i) => {
        finalQuery = addAdhocFilterToPPLQuery(finalQuery, filter, i);
      });
      return finalQuery;
    }
    if (target.queryType === QueryType.SQL) {
      let finalQuery: string = target.query || '';
      adHocFilters.forEach((filter) => {
        finalQuery = addAdHocFilterToSQLQuery(finalQuery, filter);
      });
      return finalQuery;
    }
    let finalQuery: string = target.query ?? '';
    adHocFilters.forEach((filter) => {
      finalQuery = addLuceneAdHocFilter(finalQuery, filter);
    });
    return finalQuery || '*';
  }

  testDatasource() {
    // @ts-ignore-next-line
    // TODO: run through backend health check

    if (!this.flavor || !valid(this.version)) {
      return Promise.reject({
        status: 'error',
        message: 'No version set',
        error: new HealthCheckError('No version set', {}),
      });
    }

    // validate that the index exist and has date field
    // TODO this doesn't work with many indices have different date field names
    return this.getFields('date').then(
      (dateFields: any) => {
        const timeField: any = _.find(dateFields, { text: this.timeField });
        if (!timeField) {
          return {
            status: 'success',
            message: 'Index OK. Note: No date field named ' + this.timeField + ' found',
          };
        }
        return { status: 'success', message: 'Index OK. Time field name OK.' };
      },
      (err: any) => {
        if (err.message) {
          return Promise.reject({
            status: 'error',
            message: err.message,
            error: new HealthCheckError(err.message, {}),
          });
        } else if (err.data.message) {
          return Promise.reject({
            status: 'error',
            message: err.data.message,
            error: new HealthCheckError(err.data.message, {}),
          });
        } else {
          return Promise.reject({ status: 'error', message: err.status, error: new HealthCheckError(err.status, {}) });
        }
      }
    );
  }

  getQueryHeader(searchType: any, timeFrom: any, timeTo: any, indexOverride?: string) {
    const queryHeader: any = {
      search_type: searchType,
      ignore_unavailable: true,
      index: indexOverride ?? this.indexPattern.getIndexList(timeFrom, timeTo),
    };

    if (this.flavor === Flavor.Elasticsearch && satisfies(this.version, '>=5.6.0 <7.0.0')) {
      queryHeader['max_concurrent_shard_requests'] = this.maxConcurrentShardRequests;
    }

    return JSON.stringify(queryHeader);
  }

  getQueryDisplayText(query: OpenSearchQuery) {
    // TODO: This might be refactored a bit.
    const metricAggs = query.metrics;
    const bucketAggs = query.bucketAggs;
    let text = '';

    if (query.query) {
      text += 'Query: ' + query.query + ', ';
    }

    text += 'Metrics: ';

    text += metricAggs?.reduce((acc, metric) => {
      const metricConfig = metricAggregationConfig[metric.type];

      let text = metricConfig.label + '(';

      if (isMetricAggregationWithField(metric)) {
        text += metric.field;
      }
      if (isPipelineAggregationWithMultipleBucketPaths(metric)) {
        text += metric.settings?.script?.replace(new RegExp('params.', 'g'), '');
      }
      text += '), ';

      return `${acc} ${text}`;
    }, '');

    text += bucketAggs?.reduce((acc, bucketAgg, index) => {
      const bucketConfig = bucketAggregationConfig[bucketAgg.type];

      let text = '';
      if (index === 0) {
        text += ' Group by: ';
      }

      text += bucketConfig.label + '(';
      if (isBucketAggregationWithField(bucketAgg)) {
        text += bucketAgg.field;
      }

      return `${acc} ${text}), `;
    }, '');

    if (query.alias) {
      text += 'Alias: ' + query.alias;
    }

    return text;
  }

  query(request: DataQueryRequest<OpenSearchQuery>): Observable<DataQueryResponse> {
    return super.query(request).pipe(
      tap({
        next: (response) => {
          trackQuery(response, request.targets, request.app);
        },
        error: (error) => {
          trackQuery({ error, data: [] }, request.targets, request.app);
        },
      }),
      map((response) => {
        return enhanceDataFramesWithDataLinks(response, this.dataLinks, this.uid, this.name, this.type);
      })
    );
  }

  async getOpenSearchVersion(): Promise<Version> {
    return this.getResourceRequest('').then(
      (results: any) => {
        const newVersion: Version = {
          flavor: results.version.distribution === 'opensearch' ? Flavor.OpenSearch : Flavor.Elasticsearch,
          version: results.version.number,
        };
        newVersion.label = `${
          AVAILABLE_FLAVORS.find((f) => f.value === newVersion.flavor)?.label || newVersion.flavor
        } ${newVersion.version}`;

        // Elasticsearch versions after 7.10 are unsupported
        if (newVersion.flavor === Flavor.Elasticsearch && gte(newVersion.version, '7.11.0')) {
          throw new Error(
            'ElasticSearch version ' +
              newVersion.version +
              ` is not supported by the OpenSearch plugin. Use the ElasticSearch plugin.`
          );
        }

        // Handle an Opensearch instance in compatibility mode. They report ElasticSearch version 7.10.2 but they still use the OpenSearch tagline
        if (
          newVersion.flavor === Flavor.Elasticsearch &&
          newVersion.version === '7.10.2' &&
          results.tagline === 'The OpenSearch Project: https://opensearch.org/'
        ) {
          newVersion.flavor = Flavor.OpenSearch;
          newVersion.version = '1.0.0';
          newVersion.label = 'OpenSearch (compatibility mode)';
        }

        return newVersion;
      },
      () => {
        throw new Error('Failed to connect to server');
      }
    );
  }

  async getIndices(): Promise<OpenSearchIndex[]> {
    return this.getResourceRequest('_cat/indices').then(
      (results: OpenSearchIndex[]) => {
        // Filter out system indices and sort alphabetically
        return results.filter((idx) => !idx.index.startsWith('.')).sort((a, b) => a.index.localeCompare(b.index));
      },
      (err: any) => {
        throw new Error('Failed to fetch indices: ' + (err?.message || err?.statusText || String(err)));
      }
    );
  }

  isMetadataField(fieldName: string) {
    return META_FIELDS.includes(fieldName);
  }

  getFields = memoizeAsync(async (type?: string, range?: TimeRange, index?: string): Promise<MetricFindValue[]> => {
    // use field_caps and not _mapping to get fields across clusters
    return this.get('_field_caps', range, index)
      .then((result: any) => {
        const typeMap: any = {
          byte: 'number',
          short: 'number',
          float: 'number',
          half_float: 'number',
          double: 'number',
          integer: 'number',
          long: 'number',
          unsigned_long: 'number',
          date: 'date',
          date_nanos: 'date',
          string: 'string',
          text: 'string',
          scaled_float: 'number',
          nested: 'nested',
          histogram: 'number',
        };

        const shouldAddField = (obj: Record<string, Record<string, { metadata_field: string }>>) => {
          // equal query type filter, or via type map translation
          for (const objField in obj) {
            if (objField === 'object') {
              continue;
            }
            if (obj[objField].metadata_field) {
              continue;
            }

            if (!type || type.length === 0) {
              return true;
            }

            if (type.includes(objField) || type.includes(typeMap[objField])) {
              return true;
            }
          }
          return false;
        };

        const fields: Record<string, { text: string; type: string }> = {};

        const fieldsData = result['fields'];
        for (const fieldName in fieldsData) {
          const fieldInfo = fieldsData[fieldName];
          if (shouldAddField(fieldInfo)) {
            fields[fieldName] = {
              text: fieldName,
              type: fieldInfo.type,
            };
          }
        }

        // transform to array
        return _.map(fields, (value) => {
          return value;
        });
      })
      .catch((err) => {
        throw new Error(
          `Unable to fetch fields from the datasource: ${err.data?.error?.root_cause[0]?.reason || 'unknown error'}`
        );
      });
  });

  getTerms(queryDef: any, range = getDefaultTimeRange(), isTagValueQuery = false, index?: string) {
    const searchType = this.flavor === Flavor.Elasticsearch && lt(this.version, '5.0.0') ? 'count' : 'query_then_fetch';
    const header = this.getQueryHeader(searchType, range.from, range.to, index);
    let esQuery = JSON.stringify(this.queryBuilder.getTermsQuery(queryDef));

    esQuery = esQuery.replace(/\$timeFrom/g, range.from.valueOf().toString());
    esQuery = esQuery.replace(/\$timeTo/g, range.to.valueOf().toString());
    esQuery = header + '\n' + esQuery + '\n';

    const url = this.getMultiSearchUrl();

    return this.postResourceRequest(url, esQuery).then((res: any) => {
      if (!res.responses[0].aggregations) {
        return [];
      }

      const buckets = res.responses[0].aggregations['1'].buckets;
      return _.map(buckets, (bucket) => {
        const keyString = String(bucket.key);
        // Boolean terms aggregations return key 0/1; the Lucene filter needs true/false (key_as_string)
        const isBoolean = bucket.key_as_string === 'true' || bucket.key_as_string === 'false';
        return {
          text: bucket.key_as_string || keyString,
          value: isTagValueQuery ? (isBoolean ? bucket.key_as_string : keyString) : bucket.key,
        };
      });
    });
  }

  getMultiSearchUrl() {
    if (
      this.maxConcurrentShardRequests &&
      // Setting max_concurrent_shard_requests in query params is supported in ES >= 7.0
      ((this.flavor === Flavor.Elasticsearch && gte(this.version, '7.0.0')) ||
        // And all OpenSearch versions
        this.flavor === Flavor.OpenSearch)
    ) {
      return `_msearch?max_concurrent_shard_requests=${this.maxConcurrentShardRequests}`;
    }

    return '_msearch';
  }

  getPPLUrl() {
    return '_opendistro/_ppl';
  }

  /**
   * The SQL endpoint for a query variable, which is called through the resource
   * route because a variable query is not a time series query.
   */
  getSQLUrl() {
    return this.flavor === Flavor.Elasticsearch ? '_opendistro/_sql' : '_plugins/_sql';
  }

  async getSQLVariableValues(sqlQuery: string, range?: TimeRange): Promise<MetricFindValue[]> {
    const timeRange = range ?? getDefaultTimeRange();
    // A datasource without a time field cannot filter on the time range, which is
    // the same situation the backend reports for a panel query.
    const query = applyTimeRangeToSQLQuery(
      sqlQuery,
      this.timeField ?? '',
      timeRange.from.toISOString(),
      timeRange.to.toISOString()
    );

    const response = (await this.postResource(this.getSQLUrl(), { query }, {
      headers: { 'content-type': 'application/json' },
    })) as { datarows?: unknown[][] };

    const rows = response?.datarows ?? [];
    // A variable is a list of values, so the first column is the one that holds them.
    return rows.filter((row) => row.length > 0 && row[0] !== null && row[0] !== undefined).map((row) => ({ text: String(row[0]) }));
  }

  metricFindQuery(query: string | Record<string, unknown>, options?: any): Promise<MetricFindValue[]> {
    const range = options?.range;
    const scopedVars = options?.scopedVars ?? {};

    // A SQL variable is written as SQL, not as the JSON query a Lucene or PPL
    // variable uses, so it is recognized before the JSON is parsed.
    const sqlQuery = getSQLVariableQuery(query);
    if (sqlQuery !== undefined) {
      return this.getSQLVariableValues(sqlQuery, range);
    }

    if (typeof query !== 'string') {
      return Promise.resolve([]);
    }

    const parsedQuery = JSON.parse(query);
    if (query) {
      if (parsedQuery.find === 'fields') {
        parsedQuery.type = getTemplateSrv().replace(parsedQuery.type, scopedVars, 'lucene');
        return this.getFields(parsedQuery.type, range);
      }

      if (parsedQuery.find === 'terms') {
        if (parsedQuery.field) {
          parsedQuery.field = getTemplateSrv().replace(parsedQuery.field, scopedVars, 'lucene');
        }
        if (parsedQuery.script) {
          parsedQuery.script = getTemplateSrv().replace(parsedQuery.script, scopedVars);
        }
        parsedQuery.query = getTemplateSrv().replace(parsedQuery.query || '*', scopedVars, 'lucene');
        return this.getTerms(parsedQuery, range);
      }
    }

    return Promise.resolve([]);
  }

  getTagKeys() {
    return this.getFields();
  }

  getTagValues(options: any) {
    return this.getTerms({ field: options.key, query: '*' }, options.timeRange, true);
  }

  targetContainsTemplate(target: any) {
    // @ts-ignore
    if (getTemplateSrv().variableExists(target.query) || getTemplateSrv().variableExists(target.alias)) {
      return true;
    }

    for (const bucketAgg of target.bucketAggs) {
      // @ts-ignore
      if (getTemplateSrv().variableExists(bucketAgg.field) || this.objectContainsTemplate(bucketAgg.settings)) {
        return true;
      }
    }

    for (const metric of target.metrics) {
      if (
        // @ts-ignore
        getTemplateSrv().variableExists(metric.field) ||
        this.objectContainsTemplate(metric.settings) ||
        this.objectContainsTemplate(metric.meta)
      ) {
        return true;
      }
    }

    return false;
  }

  private isPrimitive(obj: any) {
    if (obj === null || obj === undefined) {
      return true;
    }
    if (['string', 'number', 'boolean'].some((type) => type === typeof true)) {
      return true;
    }

    return false;
  }

  private objectContainsTemplate(obj: any) {
    if (!obj) {
      return false;
    }

    for (const key of Object.keys(obj)) {
      if (this.isPrimitive(obj[key])) {
        // @ts-ignore
        if (getTemplateSrv().variableExists(obj[key])) {
          return true;
        }
      } else if (Array.isArray(obj[key])) {
        for (const item of obj[key]) {
          if (this.objectContainsTemplate(item)) {
            return true;
          }
        }
      } else {
        if (this.objectContainsTemplate(obj[key])) {
          return true;
        }
      }
    }

    return false;
  }

  getSupportedQueryTypes(): QueryType[] {
    return [QueryType.Lucene, ...(this.pplEnabled ? [QueryType.PPL] : []), ...(this.sqlEnabled ? [QueryType.SQL] : [])];
  }
}

/**
 * Modifies dataframe and adds dataLinks from the config.
 * Exported for tests.
 */
export function enhanceDataFrame(dataFrame: DataFrame, dataLinks: DataLinkConfig[]) {
  const dataSourceSrv = getDataSourceSrv();

  if (!dataLinks.length) {
    return;
  }

  for (const field of dataFrame.fields) {
    const dataLinkConfig = dataLinks.find((dataLink) => field.name && field.name.match(dataLink.field));

    if (!dataLinkConfig) {
      continue;
    }

    let link: DataLink;

    if (dataLinkConfig.datasourceUid) {
      // @ts-ignore
      const dsSettings = dataSourceSrv.getInstanceSettings(dataLinkConfig.datasourceUid);

      link = {
        title: dataLinkConfig.title ?? '',
        url: '',
        internal: {
          query: { query: dataLinkConfig.url },
          datasourceUid: dataLinkConfig.datasourceUid,
          // @ts-ignore
          datasourceName: dsSettings?.name ?? 'Data source not found',
        },
      };
    } else {
      link = {
        title: dataLinkConfig.title ?? '',
        url: dataLinkConfig.url,
      };
    }

    field.config = field.config || {};
    field.config.links = [...(field.config.links || []), link];
  }
}
