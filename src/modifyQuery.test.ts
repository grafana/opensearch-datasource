import { AdHocVariableFilter, ToggleFilterAction } from '@grafana/data';
import {
  luceneQueryHasFilter,
  removeFilterFromLuceneQuery,
  addAdHocFilterToLuceneQuery,
  addStringFilterToQuery,
  PPLQueryHasFilter,
  SQLQueryHasFilter,
  addAdHocFilterToSQLQuery,
  removeFilterFromSQLQuery,
  toggleQueryFilterForPPL,
  toggleQueryFilterForLucene,
} from './modifyQuery';

describe('luceneQueryHasFilter', () => {
  it('should return true if the query contains the positive filter', () => {
    expect(luceneQueryHasFilter('label:"value"', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('label: "value"', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('label : "value"', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('label:value', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('this:"that" AND label:value', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('this:"that" OR (test:test AND label:value)', 'label', 'value')).toBe(true);
    expect(luceneQueryHasFilter('this:"that" OR (test:test AND label:value)', 'test', 'test')).toBe(true);
    expect(luceneQueryHasFilter('(this:"that" OR test:test) AND label:value', 'this', 'that')).toBe(true);
    expect(luceneQueryHasFilter('(this:"that" OR test:test) AND label:value', 'test', 'test')).toBe(true);
    expect(luceneQueryHasFilter('(this:"that" OR test :test) AND label:value', 'test', 'test')).toBe(true);
    expect(
      luceneQueryHasFilter(
        'message:"Jun 20 17:19:47 Xtorm syslogd[348]: ASL Sender Statistics"',
        'message',
        'Jun 20 17:19:47 Xtorm syslogd[348]: ASL Sender Statistics'
      )
    ).toBe(true);
  });
  it('should return false if the query does not contain the positive filter', () => {
    expect(luceneQueryHasFilter('label:"value"', 'label', 'otherValue')).toBe(false);
    expect(luceneQueryHasFilter('-label:"value"', 'label', 'value')).toBe(false);
    expect(luceneQueryHasFilter('-this:"that" AND these:"those"', 'this', 'those')).toBe(false);
  });
  it('should return true if the query contains the negative filter', () => {
    expect(luceneQueryHasFilter('-label:"value"', 'label', 'value', '-')).toBe(true);
    expect(luceneQueryHasFilter('-label: "value"', 'label', 'value', '-')).toBe(true);
    expect(luceneQueryHasFilter('-label : "value"', 'label', 'value', '-')).toBe(true);
    expect(luceneQueryHasFilter('-label:value', 'label', 'value', '-')).toBe(true);
    expect(luceneQueryHasFilter('this:"that" AND -label:value', 'label', 'value', '-')).toBe(true);
  });
  it('should return false if the query does not contain the negative filter', () => {
    expect(luceneQueryHasFilter('label:"value"', 'label', 'otherValue', '-')).toBe(false);
    expect(luceneQueryHasFilter('label:"value"', 'label', 'value', '-')).toBe(false);
  });
  it('should support filters containing colons', () => {
    expect(luceneQueryHasFilter('label\\:name:"value"', 'label:name', 'value')).toBe(true);
    expect(luceneQueryHasFilter('-label\\:name:"value"', 'label:name', 'value', '-')).toBe(true);
  });
  it('should support filters containing quotes', () => {
    expect(luceneQueryHasFilter('label\\:name:"some \\"value\\""', 'label:name', 'some "value"')).toBe(true);
    expect(luceneQueryHasFilter('-label\\:name:"some \\"value\\""', 'label:name', 'some "value"', '-')).toBe(true);
  });
});

describe('addFilterToQuery', () => {
  it('should add a positive filter to the query', () => {
    expect(addAdHocFilterToLuceneQuery('', 'label', 'value')).toBe('label:"value"');
  });
  it('should add a positive filter to the query with other filters', () => {
    expect(addAdHocFilterToLuceneQuery('label2:"value2"', 'label', 'value')).toBe('label2:"value2" AND label:"value"');
  });
  it('should add a negative filter to the query', () => {
    expect(addAdHocFilterToLuceneQuery('', 'label', 'value', '-')).toBe('-label:"value"');
  });
  it('should add a negative filter to the query with other filters', () => {
    expect(addAdHocFilterToLuceneQuery('label2:"value2"', 'label', 'value', '-')).toBe(
      'label2:"value2" AND -label:"value"'
    );
  });
  it('should support filters with colons', () => {
    expect(addAdHocFilterToLuceneQuery('', 'label:name', 'value')).toBe('label\\:name:"value"');
  });
  it('should support filters with quotes', () => {
    expect(addAdHocFilterToLuceneQuery('', 'label:name', 'the "value"')).toBe('label\\:name:"the \\"value\\""');
  });
});

describe('removeFilterFromLucene Query', () => {
  it('should remove filter from query', () => {
    expect(removeFilterFromLuceneQuery('label:"value"', 'label', 'value')).toBe('');
  });
  it('should remove filter from query with other filters', () => {
    expect(removeFilterFromLuceneQuery('label:"value" AND label2:"value2"', 'label', 'value')).toBe('label2:"value2"');
    expect(removeFilterFromLuceneQuery('label:value AND label2:"value2"', 'label', 'value')).toBe('label2:"value2"');
    expect(removeFilterFromLuceneQuery('label : "value" OR label2:"value2"', 'label', 'value')).toBe('label2:"value2"');
    expect(removeFilterFromLuceneQuery('test:"test" OR label:"value" AND label2:"value2"', 'label', 'value')).toBe(
      'test:"test" OR label2:"value2"'
    );
    expect(removeFilterFromLuceneQuery('test:"test" OR (label:"value" AND label2:"value2")', 'label', 'value')).toBe(
      'test:"test" OR label2:"value2"'
    );
    expect(removeFilterFromLuceneQuery('(test:"test" OR label:"value") AND label2:"value2"', 'label', 'value')).toBe(
      '(test:"test") AND label2:"value2"'
    );
    expect(removeFilterFromLuceneQuery('(test:"test" OR label:"value") AND label2:"value2"', 'test', 'test')).toBe(
      'label:"value" AND label2:"value2"'
    );
    expect(removeFilterFromLuceneQuery('test:"test" OR (label:"value" AND label2:"value2")', 'label2', 'value2')).toBe(
      'test:"test" OR (label:"value")'
    );
  });
  it('should not remove the wrong filter', () => {
    expect(removeFilterFromLuceneQuery('-label:"value" AND label2:"value2"', 'label', 'value')).toBe(
      '-label:"value" AND label2:"value2"'
    );
    expect(removeFilterFromLuceneQuery('label2:"value2" OR -label:value', 'label', 'value')).toBe(
      'label2:"value2" OR -label:value'
    );
    expect(removeFilterFromLuceneQuery('-label : "value" OR label2:"value2"', 'label', 'value')).toBe(
      '-label : "value" OR label2:"value2"'
    );
  });
  it('should support filters with colons', () => {
    expect(removeFilterFromLuceneQuery('label\\:name:"value"', 'label:name', 'value')).toBe('');
  });
  it('should support filters with quotes', () => {
    expect(removeFilterFromLuceneQuery('label\\:name:"the \\"value\\""', 'label:name', 'the "value"')).toBe('');
  });
});

describe('addStringFilterToQuery', () => {
  it('should add a positive filter to a query', () => {
    expect(addStringFilterToQuery('label:"value"', 'filter')).toBe('label:"value" AND "filter"');
    expect(addStringFilterToQuery('', 'filter')).toBe('"filter"');
    expect(addStringFilterToQuery(' ', 'filter')).toBe('"filter"');
  });

  it('should add a negative filter to a query', () => {
    expect(addStringFilterToQuery('label:"value"', 'filter', false)).toBe('label:"value" NOT "filter"');
    expect(addStringFilterToQuery('', 'filter', false)).toBe('NOT "filter"');
    expect(addStringFilterToQuery(' ', 'filter', false)).toBe('NOT "filter"');
  });

  it('should escape filter values', () => {
    expect(addStringFilterToQuery('label:"value"', '"filter"')).toBe('label:"value" AND "\\"filter\\""');
    expect(addStringFilterToQuery('label:"value"', '"filter"', false)).toBe('label:"value" NOT "\\"filter\\""');
  });

  it('should escape filter values with backslashes', () => {
    expect(addStringFilterToQuery('label:"value"', '"filter with \\"')).toBe(
      'label:"value" AND "\\"filter with \\\\\\""'
    );
    expect(addStringFilterToQuery('label:"value"', '"filter with \\"', false)).toBe(
      'label:"value" NOT "\\"filter with \\\\\\""'
    );
  });
});
describe('PPLQueryHasFilter', () => {
  const adHocFilter: AdHocVariableFilter = {
    key: 'AvgTicketPrice',
    value: '904',
    operator: '!=',
  };
  it('should return true if the query contains the positive filter', () => {
    expect(PPLQueryHasFilter('search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` != 904', adHocFilter)).toBe(true);
    expect(PPLQueryHasFilter('search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` > 904', {...adHocFilter, operator: '>'})).toBe(true);
  });
  it('should return false if the query does not contain the positive filter', () => {
    expect(PPLQueryHasFilter('search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904', adHocFilter)).toBe(false);
  });
});
describe('SQLQueryHasFilter', () => {
  const adHocFilter: AdHocVariableFilter = { key: 'level', value: 'error', operator: '=' };

  it('reports the filter the query holds', () => {
    expect(SQLQueryHasFilter("SELECT * FROM idx WHERE `level` = 'error'", adHocFilter)).toBe(true);
    expect(SQLQueryHasFilter('SELECT * FROM idx', adHocFilter)).toBe(false);
  });

  it('reports a regex filter by its LIKE condition', () => {
    // A PPL filter has no regex form and builds the empty string, which every
    // query contains, so sharing its check would report any query as filtered.
    expect(SQLQueryHasFilter('SELECT * FROM idx', { ...adHocFilter, operator: '=~' })).toBe(false);
    expect(SQLQueryHasFilter("SELECT * FROM idx WHERE `level` LIKE '%error%'", { ...adHocFilter, operator: '=~' })).toBe(true);
    expect(SQLQueryHasFilter('SELECT * FROM idx', { ...adHocFilter, operator: '!~' })).toBe(false);
    expect(SQLQueryHasFilter("SELECT * FROM idx WHERE `level` NOT LIKE '%error%'", { ...adHocFilter, operator: '!~' })).toBe(true);
  });

  it('does not report a condition that only appears inside a comment', () => {
    expect(SQLQueryHasFilter("SELECT * FROM idx -- `level` = 'error'", adHocFilter)).toBe(false);
  });

  it('reports a condition written with different whitespace and case', () => {
    expect(SQLQueryHasFilter("SELECT * FROM idx WHERE `level`=   'ERROR'", adHocFilter)).toBe(true);
  });
});

describe('addAdHocFilterToSQLQuery', () => {
  const adHocFilter: AdHocVariableFilter = { key: 'level', value: 'error', operator: '=' };

  it('adds a WHERE clause to a query without one', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE `level` = 'error'"
    );
  });

  it('appends the condition to an existing WHERE clause', () => {
    expect(addAdHocFilterToSQLQuery("SELECT * FROM e2e-logs WHERE service = 'api'", adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE service = 'api' AND `level` = 'error'"
    );
  });

  it('places the condition before a comment that ends the query', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs -- note', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE `level` = 'error' -- note"
    );
    expect(addAdHocFilterToSQLQuery("SELECT * FROM e2e-logs WHERE service = 'api' -- note", adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE service = 'api' AND `level` = 'error' -- note"
    );
  });

  it('groups an existing OR condition before appending', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs WHERE a = 1 OR b = 2', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE (a = 1 OR b = 2) AND `level` = 'error'"
    );
  });

  it('handles a WHERE clause followed directly by a parenthesis', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs WHERE(status_code = 500)', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE(status_code = 500) AND `level` = 'error'"
    );
  });

  it('filters every branch of a set operation', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM a UNION SELECT * FROM b', adHocFilter)).toBe(
      "SELECT * FROM a WHERE `level` = 'error' UNION SELECT * FROM b WHERE `level` = 'error'"
    );
  });

  it('inserts before LIMIT and OFFSET', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs LIMIT 10', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE `level` = 'error' LIMIT 10"
    );
    expect(addAdHocFilterToSQLQuery('SELECT * FROM e2e-logs ORDER BY service OFFSET 5', adHocFilter)).toBe(
      "SELECT * FROM e2e-logs WHERE `level` = 'error' ORDER BY service OFFSET 5"
    );
  });

  it('doubles a backtick inside the filter key', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'a`b', value: '1', operator: '=' })).toBe(
      'SELECT * FROM idx WHERE `a``b` = 1'
    );
  });

  it('writes a value that is not a decimal number as a string literal', () => {
    // The engine parses `0x1A` as a hexadecimal expression and rejects it with
    // `Failed to parse SqlExpression of type SQLHexExpr`, and `Infinity` is not
    // a number in SQL at all. Both are string literals the field can hold.
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'level', value: '0x1A', operator: '=' })).toBe(
      "SELECT * FROM idx WHERE `level` = '0x1A'"
    );
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'level', value: 'Infinity', operator: '=' })).toBe(
      "SELECT * FROM idx WHERE `level` = 'Infinity'"
    );
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'level', value: 'NaN', operator: '=' })).toBe(
      "SELECT * FROM idx WHERE `level` = 'NaN'"
    );
  });

  it('writes a decimal number as one', () => {
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'bytes', value: '200', operator: '=' })).toBe(
      'SELECT * FROM idx WHERE `bytes` = 200'
    );
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'bytes', value: '-1.5', operator: '=' })).toBe(
      'SELECT * FROM idx WHERE `bytes` = -1.5'
    );
    expect(addAdHocFilterToSQLQuery('SELECT * FROM idx', { key: 'bytes', value: '1e5', operator: '=' })).toBe(
      'SELECT * FROM idx WHERE `bytes` = 1e5'
    );
  });
});

describe('removeFilterFromSQLQuery', () => {
  const adHocFilter: AdHocVariableFilter = { key: 'level', value: 'error', operator: '=' };

  it('removes the condition together with the AND that joins it', () => {
    expect(
      removeFilterFromSQLQuery("SELECT * FROM idx WHERE service = 'api' AND `level` = 'error'", adHocFilter)
    ).toBe("SELECT * FROM idx WHERE service = 'api'");
  });

  it('removes a condition written with different whitespace', () => {
    expect(removeFilterFromSQLQuery("SELECT * FROM idx WHERE `level`   =   'error'", adHocFilter)).toBe(
      'SELECT * FROM idx'
    );
  });

  it('leaves the query alone when the condition only appears inside a comment', () => {
    expect(
      removeFilterFromSQLQuery("SELECT * FROM idx -- `level` = 'error'\nWHERE service = 'api'", adHocFilter)
    ).toBe("SELECT * FROM idx -- `level` = 'error'\nWHERE service = 'api'");
  });

  it('removes the condition outside a comment and leaves the comment untouched', () => {
    expect(
      removeFilterFromSQLQuery(
        "SELECT * FROM idx WHERE service = 'api' /* AND `level` = 'error' */ AND `level` = 'error'",
        adHocFilter
      )
    ).toBe("SELECT * FROM idx WHERE service = 'api' /* AND `level` = 'error' */");
  });
});

describe('toggleQueryFilterForLucene', () => {
  describe('FILTER_FOR', () => {
    it('should add a positive filter to the query', () => {
      const queryString = "AvgTicketPrice:400";
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_FOR'
      };
      expect(toggleQueryFilterForLucene(queryString, filter)).toBe("AvgTicketPrice:400 AND DestAirport:\"Paris\"");
    });
    it('should add a negative filter to the query', () => {
      const queryString = "AvgTicketPrice:400";
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_OUT'
      };
      expect(toggleQueryFilterForLucene(queryString, filter)).toBe("AvgTicketPrice:400 AND -DestAirport:\"Paris\"");
    });
    it('should remove a positive filter if the query already contains it', () => {
      const queryString = "AvgTicketPrice:400 AND DestAirport:\"Paris\"";
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_FOR'
      };
      expect(toggleQueryFilterForLucene(queryString, filter)).toBe("AvgTicketPrice:400");
    });
    it('should remove a positive filter if a negative filter is passed, then add the negative filter', () => {
      const queryString = "AvgTicketPrice:400 AND DestAirport:\"Paris\"";
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_OUT'
      };
      expect(toggleQueryFilterForLucene(queryString, filter)).toBe("AvgTicketPrice:400 AND -DestAirport:\"Paris\"");
    });
  });
})
describe('toggleQueryFilterForPPL', () => {
  describe('FILTER_FOR', () => {
    it('should add a positive filter to the query', () => {
      const queryString = 'search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904';
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_FOR'
      };
      expect(toggleQueryFilterForPPL(queryString, filter)).toBe("search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904 | where `DestAirport` = 'Paris'");
    });
    it('should add a negative filter to the query', () => {
      const queryString = 'search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904';
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_OUT'
      };
      expect(toggleQueryFilterForPPL(queryString, filter)).toBe("search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904 | where `DestAirport` != 'Paris'");
    });
    it('should remove a positive filter if the query already contains it', () => {
      const queryString = "search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904 | where `DestAirport` = 'Paris'"
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_FOR'
      };
      expect(toggleQueryFilterForPPL(queryString, filter)).toBe("search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904");
    });
    it('should remove a positive filter if a negative filter is passed, then add the negative filter', () => {
      const queryString = "search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904 | where `DestAirport` = 'Paris'"
      const filter: ToggleFilterAction = {
        options: {
          key: 'DestAirport',
          value: 'Paris'
        },
        type: 'FILTER_OUT'
      };
      expect(toggleQueryFilterForPPL(queryString, filter)).toBe("search source=opensearch_dashboards_sample_data_flights | where `AvgTicketPrice` = 904 | where `DestAirport` != 'Paris'");
    });
  });
}) 
