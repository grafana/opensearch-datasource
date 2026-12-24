import React from 'react';
import { render, renderHook } from '@testing-library/react';
import { OpenSearchProvider, useDatasource, useQuery } from './OpenSearchQueryContext';
import { LuceneQueryType, OpenSearchQuery } from '../../types';
import { OpenSearchDatasource } from '../../opensearchDatasource';
import { metricAggregationConfig } from './MetricAggregationsEditor/utils';

const query: OpenSearchQuery = {
  refId: 'A',
  query: '',
  metrics: [{ id: '1', type: 'count' }],
  bucketAggs: [{ type: 'date_histogram', id: '2' }],
};

describe('OpenSearchQueryContext', () => {
  it('Should call onChange with the default query when the query is empty', () => {
    const datasource = { timeField: 'TIMEFIELD' } as OpenSearchDatasource;
    const onChange = jest.fn();

    render(<OpenSearchProvider query={{ refId: 'A' }} onChange={onChange} datasource={datasource} />);

    const changedQuery: OpenSearchQuery = onChange.mock.calls[0][0];
    expect(changedQuery.query).toBeDefined();
    expect(changedQuery.alias).toBeDefined();
    expect(changedQuery.metrics).toBeDefined();
    expect(changedQuery.bucketAggs).toBeDefined();

    // Should also set timeField to the configured `timeField` option in datasource configuration
    expect(changedQuery.timeField).toBe(datasource.timeField);
  });

  describe('defaultQueryMode', () => {
    it.each([
      ['metrics', LuceneQueryType.Metric, 'count'],
      ['logs', LuceneQueryType.Logs, 'logs'],
      ['raw_data', LuceneQueryType.RawData, 'raw_data'],
      ['raw_document', LuceneQueryType.RawDocument, 'raw_document'],
      ['traces', LuceneQueryType.Traces, 'count'],
    ] as const)(
      'Should initialize new queries in the %s default query mode',
      (defaultQueryMode, expectedLuceneQueryType, expectedMetricType) => {
        const datasource = { timeField: 'TIMEFIELD', defaultQueryMode } as OpenSearchDatasource;
        const onChange = jest.fn();

        render(<OpenSearchProvider query={{ refId: 'A' }} onChange={onChange} datasource={datasource} />);

        const changedQuery: OpenSearchQuery = onChange.mock.calls[0][0];
        expect(changedQuery.luceneQueryType).toBe(expectedLuceneQueryType);
        expect(changedQuery.metrics).toEqual([
          { id: '1', type: expectedMetricType, ...metricAggregationConfig[expectedMetricType].defaults },
        ]);
      }
    );

    it('Should not override the implied type of a partially populated metric query', () => {
      const datasource = { timeField: 'TIMEFIELD', defaultQueryMode: 'logs' } as OpenSearchDatasource;
      const onChange = jest.fn();
      const partial: OpenSearchQuery = {
        refId: 'A',
        metrics: [{ id: '1', type: 'avg', field: 'bytes' }],
        bucketAggs: [{ type: 'date_histogram', id: '2' }],
      };

      render(<OpenSearchProvider query={partial} onChange={onChange} datasource={datasource} />);

      const changedQuery: OpenSearchQuery = onChange.mock.calls[0][0];
      expect(changedQuery.luceneQueryType).toBe(LuceneQueryType.Metric);
      expect(changedQuery.metrics).toEqual(partial.metrics);
      expect(changedQuery.bucketAggs).toEqual(partial.bucketAggs);
    });

    it('Should not change the type of an initialized query', () => {
      const datasource = { timeField: 'TIMEFIELD', defaultQueryMode: 'logs' } as OpenSearchDatasource;
      const onChange = jest.fn();
      const existing: OpenSearchQuery = {
        refId: 'A',
        query: '',
        luceneQueryType: LuceneQueryType.Metric,
        metrics: [{ id: '1', type: 'count' }],
        bucketAggs: [{ type: 'date_histogram', id: '2' }],
      };

      render(<OpenSearchProvider query={existing} onChange={onChange} datasource={datasource} />);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('useQuery Hook', () => {
    it('Should throw when used outside of OpenSearchQueryContext', () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => {
        renderHook(() => useQuery());
      }).toThrow();
      jest.restoreAllMocks();
    });

    it('Should return the current query object', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <OpenSearchProvider datasource={{} as OpenSearchDatasource} query={query} onChange={() => {}}>
          {children}
        </OpenSearchProvider>
      );

      const { result } = renderHook(() => useQuery(), {
        wrapper,
      });

      expect(result.current).toBe(query);
    });
  });

  describe('useDatasource Hook', () => {
    it('Should throw when used outside of OpenSearchQueryContext', () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => {
        renderHook(() => useDatasource());
      }).toThrow();
      jest.restoreAllMocks();
    });

    it('Should return the current datasource instance', () => {
      const datasource = {} as OpenSearchDatasource;

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <OpenSearchProvider datasource={datasource} query={query} onChange={() => {}}>
          {children}
        </OpenSearchProvider>
      );

      const { result } = renderHook(() => useDatasource(), {
        wrapper,
      });

      expect(result.current).toBe(datasource);
    });
  });
});
