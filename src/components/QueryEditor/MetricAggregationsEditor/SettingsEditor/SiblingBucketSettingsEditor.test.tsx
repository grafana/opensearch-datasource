import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import selectEvent from 'react-select-event';

import { setupMockedDataSource } from '__mocks__/OpenSearchDatasource';
import { OpenSearchQuery } from '../../../../types';
import { OpenSearchProvider } from '../../OpenSearchQueryContext';
import { BaseSiblingPipelineMetricAggregation, MetricAggregation } from '../aggregations';
import { SettingsEditor } from '.';

const renderEditor = (metric: MetricAggregation, otherMetrics: MetricAggregation[] = []) => {
  const onChange = jest.fn();
  const metrics = [{ id: '1', type: 'count' } as MetricAggregation, ...otherMetrics, metric];
  const query: OpenSearchQuery = { refId: 'A', query: '', metrics, bucketAggs: [] };
  const datasource = setupMockedDataSource();
  datasource.getFields = jest.fn().mockResolvedValue([{ text: 'host' }, { text: 'service' }]);

  render(
    <OpenSearchProvider query={query} onChange={onChange} datasource={datasource}>
      <SettingsEditor metric={metric} previousMetrics={metrics.slice(0, -1)} />
    </OpenSearchProvider>
  );

  return { onChange, datasource };
};

const lastMetric = (onChange: jest.Mock) => {
  const changed: OpenSearchQuery = onChange.mock.calls[onChange.mock.calls.length - 1][0];
  return changed.metrics![changed.metrics!.length - 1] as BaseSiblingPipelineMetricAggregation;
};

describe('Sibling pipeline metric settings', () => {
  const metric: BaseSiblingPipelineMetricAggregation = {
    id: '3',
    type: 'sum_bucket',
    field: 'bytes',
    settings: { metric: 'avg', groupBy: 'host', limit: '50' },
  };

  it('describes the settings in the collapsed row', () => {
    renderEditor(metric);
    expect(screen.getByText('Metric: avg, Group by: host, Limit: 50')).toBeInTheDocument();
  });

  it('describes an unset group by in the collapsed row', () => {
    renderEditor({ ...metric, settings: { metric: 'max' } });
    expect(screen.getByText('Metric: max, Group by: not set, Limit: 500')).toBeInTheDocument();
  });

  it('renders the stat, group by and limit settings and flags a missing group by', async () => {
    renderEditor({ ...metric, settings: { metric: 'max' } });
    await userEvent.click(screen.getByText(/Metric: max/));

    expect(screen.getByText('Metric')).toBeInTheDocument();
    expect(screen.getByText('Group By')).toBeInTheDocument();
    expect(screen.getByText('Limit')).toBeInTheDocument();
    expect(screen.getByText('Group By is required')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('500')).toBeInTheDocument();
  });

  it('does not flag the group by when it is set', async () => {
    renderEditor(metric);
    await userEvent.click(screen.getByText(/Metric: avg/));
    expect(screen.queryByText('Group By is required')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('50')).toBeInTheDocument();
  });

  it('saves the selected stat', async () => {
    const { onChange } = renderEditor(metric);
    await userEvent.click(screen.getByText(/Metric: avg/));

    await selectEvent.select(screen.getByLabelText('Metric'), 'Min', { container: document.body });

    expect(lastMetric(onChange).settings?.metric).toBe('min');
  });

  it('saves the selected group by from the fields of the index', async () => {
    const { onChange, datasource } = renderEditor({ ...metric, settings: { metric: 'max' } });
    await userEvent.click(screen.getByText(/Metric: max/));

    await userEvent.click(screen.getByText('Select Field'));
    await userEvent.click(await screen.findByText('service'));

    expect(datasource.getFields).toHaveBeenCalledWith();
    expect(lastMetric(onChange).settings?.groupBy).toBe('service');
  });

  it('saves the limit', async () => {
    const { onChange } = renderEditor(metric);
    await userEvent.click(screen.getByText(/Metric: avg/));

    const limit = screen.getByDisplayValue('50');
    await userEvent.clear(limit);
    await userEvent.type(limit, '1000');
    await userEvent.tab();

    expect(lastMetric(onChange).settings?.limit).toBe('1000');
  });
});
