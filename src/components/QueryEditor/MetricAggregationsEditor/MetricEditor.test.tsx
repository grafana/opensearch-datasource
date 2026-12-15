import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { PropsWithChildren } from 'react';

import { OpenSearchQuery } from '../../../types';
import { OpenSearchProvider } from '../OpenSearchQueryContext';

import { MetricEditor } from './MetricEditor';
import { setupMockedDataSource } from '__mocks__/OpenSearchDatasource';
import { MetricAggregation } from './aggregations';

describe('Metric Editor', () => {
  it('Should not list special metrics', async () => {
    const count: MetricAggregation = {
      id: '1',
      type: 'count',
    };

    const mockQuery: OpenSearchQuery = {
      refId: 'A',
      query: '',
      metrics: [count],
      bucketAggs: [],
    };

    const wrapper = ({ children }: PropsWithChildren<{}>) => (
      <OpenSearchProvider query={mockQuery} onChange={jest.fn()} datasource={setupMockedDataSource()}>
        {children}
      </OpenSearchProvider>
    );

    render(<MetricEditor value={count} />, { wrapper });
    await userEvent.click(screen.getByText('Count'));

    // we check if the list-of-options is visible by
    // checking for an item to exist
    expect(screen.getByText('Extended Stats')).toBeInTheDocument();

    // now we make sure that special metric aren't shown
    expect(screen.queryByText('Logs')).toBeNull();
    expect(screen.queryByText('Raw Data')).toBeNull();
    expect(screen.queryByText('Raw Document')).toBeNull();
  });

  describe('Sibling pipeline aggregations', () => {
    const renderMetricEditor = (metric: MetricAggregation, metrics: MetricAggregation[]) => {
      const mockQuery: OpenSearchQuery = { refId: 'A', query: '', metrics, bucketAggs: [] };
      const wrapper = ({ children }: PropsWithChildren<{}>) => (
        <OpenSearchProvider query={mockQuery} onChange={jest.fn()} datasource={setupMockedDataSource()}>
          {children}
        </OpenSearchProvider>
      );
      render(<MetricEditor value={metric} />, { wrapper });
    };

    it('lists the sibling pipeline aggregations in the type picker', async () => {
      const count: MetricAggregation = { id: '1', type: 'count' };
      renderMetricEditor(count, [count]);
      await userEvent.click(screen.getByText('Count'));

      for (const label of ['Sum Bucket', 'Max Bucket', 'Min Bucket', 'Average Bucket']) {
        expect(screen.getByText(label)).toBeInTheDocument();
      }
    });

    it('shows the field picker for a sibling pipeline aggregation', () => {
      const sumBucket: MetricAggregation = {
        id: '2',
        type: 'sum_bucket',
        field: 'bytes',
        settings: { metric: 'max', groupBy: 'host', limit: '500' },
      };
      renderMetricEditor(sumBucket, [{ id: '1', type: 'count' }, sumBucket]);

      expect(screen.getByText('Sum Bucket')).toBeInTheDocument();
      expect(screen.getByText('bytes')).toBeInTheDocument();
    });

    it('does not offer a sibling pipeline aggregation for another pipeline aggregation to apply to', async () => {
      const metrics: MetricAggregation[] = [
        { id: '1', type: 'avg', field: 'bytes' },
        { id: '2', type: 'sum_bucket', field: 'bytes', settings: { groupBy: 'host' } },
        { id: '3', type: 'derivative' },
      ];
      renderMetricEditor(metrics[2], metrics);

      await userEvent.click(screen.getByText('Select Metric'));

      expect(screen.getByText('Average bytes')).toBeInTheDocument();
      expect(screen.queryByText('Sum Bucket bytes')).not.toBeInTheDocument();
    });
  });
});
