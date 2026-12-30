package opensearch

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/grafana-plugin-sdk-go/data"
	"github.com/grafana/opensearch-datasource/pkg/opensearch/client"
	"github.com/stretchr/testify/assert"
)

func TestPPLResponseParser(t *testing.T) {
	t.Run("PPL response parser test", func(t *testing.T) {
		t.Run("Simple time series query", func(t *testing.T) {
			t.Run("Time field as first field", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
						"timeField": "@timestamp"
					}`,
				}
				response := `{
					"schema": [
						{ "name": "timeName", "type": "timestamp" },
						{ "name": "testMetric", "type": "integer" }
					],
					"datarows": [
						["%s", 10],
						["%s", 15]
					],
					"total": 2,
					"size": 2
				}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat), formatUnixMs(200, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Equal(t, "testMetric", frame.Name)
				assert.Equal(t, 2, frame.Rows())
				result, _ := frame.FloatAt(0, 0)
				assert.Equal(t, float64(100), result)
				result2, _ := frame.FloatAt(0, 1)
				assert.Equal(t, float64(200), result2)
				result3, _ := frame.FloatAt(1, 0)
				assert.Equal(t, float64(10), result3)
				result4, _ := frame.FloatAt(1, 1)
				assert.Equal(t, float64(15), result4)
			})

			t.Run("Time field as second field", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "testMetric", "type": "integer" },
								{ "name": "timeName", "type": "timestamp" }
							],
							"datarows": [
								[20, "%s"],
								[25, "%s"]
							],
							"total": 2,
							"size": 2
						}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat), formatUnixMs(200, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Equal(t, "testMetric", frame.Name)
				assert.Equal(t, 2, frame.Rows())
				result, _ := frame.FloatAt(0, 0)
				assert.Equal(t, float64(100), result)
				result2, _ := frame.FloatAt(0, 1)
				assert.Equal(t, float64(200), result2)
				result3, _ := frame.FloatAt(1, 0)
				assert.Equal(t, float64(20), result3)
				result4, _ := frame.FloatAt(1, 1)
				assert.Equal(t, float64(25), result4)
			})
		})

		t.Run("Set series name to be value field name", func(t *testing.T) {
			targets := map[string]string{
				"A": `{
							"timeField": "@timestamp"
						}`,
			}
			response := `{
						"schema": [
							{ "name": "valueField", "type": "integer" },
							{ "name": "timeName", "type": "timestamp" }
						],
						"datarows": [
							[20, "%s"]
						],
						"total": 1,
						"size": 1
					}`
			response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
			rp, err := newPPLResponseParserForTest(targets, response)
			assert.NoError(t, err)
			queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
			assert.NoError(t, err)
			assert.NotNil(t, queryRes)
			assert.Len(t, queryRes.Frames, 1)
			frame := queryRes.Frames[0]
			assert.Equal(t, "valueField", frame.Name)
			assert.Len(t, frame.Fields, 2)
			assert.Equal(t, "valueField", frame.Fields[1].Name)
		})

		t.Run("Different date formats", func(t *testing.T) {
			targets := map[string]string{
				"A": `{
							"timeField": "@timestamp"
						}`,
			}
			response := `{
						"schema": [
							{ "name": "timeName", "type": "%s" },
							{ "name": "testMetric", "type": "integer" }
						],
						"datarows": [
							["%s", 10]
						],
						"total": 1,
						"size": 1
					}`

			t.Run("Timestamp time field type", func(t *testing.T) {
				formattedResponse := fmt.Sprintf(response, "timestamp", formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, formattedResponse)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Equal(t, "testMetric", frame.Name)
				assert.Equal(t, 1, frame.Rows())
				result, _ := frame.FloatAt(0, 0)
				assert.Equal(t, float64(100), result)
				result2, _ := frame.FloatAt(1, 0)
				assert.Equal(t, float64(10), result2)
			})

			t.Run("Datetime time field type", func(t *testing.T) {
				formattedResponse := fmt.Sprintf(response, "datetime", formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, formattedResponse)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Equal(t, "testMetric", frame.Name)
				assert.Equal(t, 1, frame.Rows())
				result, _ := frame.FloatAt(0, 0)
				assert.Equal(t, float64(100), result)
				result2, _ := frame.FloatAt(1, 0)
				assert.Equal(t, float64(10), result2)
			})

			t.Run("Date time field type", func(t *testing.T) {
				formattedResponse := fmt.Sprintf(response, "date", formatUnixMs(0, pplDateFormat))
				rp, err := newPPLResponseParserForTest(targets, formattedResponse)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Equal(t, "testMetric", frame.Name)
				assert.Equal(t, 1, frame.Rows())
				result, _ := frame.FloatAt(0, 0)
				assert.Equal(t, float64(0), result)
				result2, _ := frame.FloatAt(1, 0)
				assert.Equal(t, float64(10), result2)
			})
		})

		t.Run("Handle invalid schema for time series", func(t *testing.T) {
			t.Run("More than two fields", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
						"schema": [
							{ "name": "testMetric", "type": "integer" },
							{ "name": "extraMetric", "type": "integer" },
							{ "name": "timeName", "type": "timestamp" }
						],
						"datarows": [
							[20, 20, "%s"]
						],
						"total": 1,
						"size": 1
					}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "response should have 2 fields but found 3")
			})

			t.Run("Less than two fields", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "timeName", "type": "timestamp" }
							],
							"datarows": [
								["%s"]
							],
							"total": 1,
							"size": 1
						}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "response should have 2 fields but found 1")
			})

			t.Run("No valid time field type", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "timeName", "type": "string" },
								{ "name": "testMetric", "type": "integer" }
							],
							"datarows": [
								["%s", 10]
							],
							"total": 1,
							"size": 1
						}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "a valid time field type was not found in response")
			})

			t.Run("Valid time field type with invalid value type", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "timeName", "type": "timestamp" },
								{ "name": "testMetric", "type": "string" }
							],
							"datarows": [
								["%s", "10"]
							],
							"total": 1,
							"size": 1
						}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "found non-numerical value in value field")
			})

			t.Run("Valid schema invalid time field type", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "timeName", "type": "timestamp" },
								{ "name": "testMetric", "type": "integer" }
							],
							"datarows": [
								[10, 10]
							],
							"total": 1,
							"size": 1
						}`
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "unable to parse time field")
			})

			t.Run("Valid schema invalid time field value", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "timeName", "type": "timestamp" },
								{ "name": "testMetric", "type": "integer" }
							],
							"datarows": [
								["foo", 10]
							],
							"total": 1,
							"size": 1
						}`
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.Equal(t, backend.ErrorSourcePlugin, queryRes.ErrorSource)
				assert.ErrorContains(t, queryRes.Error, "cannot parse \"foo\" as \"2006\"")
			})
		})

		t.Run("Parses error response", func(t *testing.T) {
			targets := map[string]string{
				"A": `{
							"timeField": "@timestamp"
						}`,
			}
			response := `{
						"error": {
							"reason": "Error occurred in Elasticsearch engine: no such index [unknown]",
							"details": "org.elasticsearch.index.IndexNotFoundException: no such index [unknown].",
							"type": "IndexNotFoundException"
						}
					}`
			rp, err := newPPLResponseParserForTest(targets, response)
			assert.NoError(t, err)
			queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
			assert.NotNil(t, queryRes)
			assert.Equal(t, backend.ErrorSourceDownstream, queryRes.ErrorSource)
			assert.Equal(t, "Error occurred in Elasticsearch engine: no such index [unknown]", queryRes.Error.Error())
			assert.Len(t, queryRes.Frames, 1)
			assert.NoError(t, err)
		})

		t.Run("Query result frame meta field", func(t *testing.T) {
			t.Run("Should not be set on successful response", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"schema": [
								{ "name": "valueField", "type": "integer" },
								{ "name": "timeName", "type": "timestamp" }
							],
							"datarows": [
								[20, "%s"]
							],
							"total": 1,
							"size": 1
						}`
				response = fmt.Sprintf(response, formatUnixMs(100, pplTSFormat))
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.Nil(t, frame.Meta)
			})
			t.Run("Should be set on error response", func(t *testing.T) {
				targets := map[string]string{
					"A": `{
								"timeField": "@timestamp"
							}`,
				}
				response := `{
							"error": {
								"reason": "Error occurred in Elasticsearch engine: no such index [unknown]",
								"details": "org.elasticsearch.index.IndexNotFoundException: no such index [unknown].",
								"type": "IndexNotFoundException"
							}
						}`
				rp, err := newPPLResponseParserForTest(targets, response)
				assert.NoError(t, err)
				queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
				assert.NoError(t, err)
				assert.NotNil(t, queryRes)
				assert.Len(t, queryRes.Frames, 1)
				frame := queryRes.Frames[0]
				assert.NotNil(t, frame.Meta)
			})
		})
	})
}

func Test_parseResponse_should_return_error_from_ppl_response(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"timeField": "@timestamp"
				}`,
	}
	response := `{
				"error": {
					"reason": "Error occurred in Elasticsearch engine: no such index [unknown]",
					"details": "org.elasticsearch.index.IndexNotFoundException: no such index [unknown].",
					"type": "IndexNotFoundException"
				}
			}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
	assert.NoError(t, err)
	assert.NotNil(t, queryRes)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, backend.ErrorSourceDownstream, queryRes.ErrorSource)
	assert.EqualError(t, queryRes.Error, "Error occurred in Elasticsearch engine: no such index [unknown]")
}

func Test_parseResponse_logs_format_query_should_return_data_frame_with_timefield_first_and_the_rest_of_the_fields_sorted_alphabetically(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "z", "type": "string" },
			{ "name": "a", "type": "string" },
			{ "name": "@timestamp", "type": "timestamp" }
		],
		"datarows": [
			["zzz", "aaa", "2023-09-01 00:00:00"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField: "@timestamp",
	}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 3, len(queryRes.Frames[0].Fields))

	assert.Equal(t, "@timestamp", queryRes.Frames[0].Fields[0].Name)
	assert.Equal(t, "a", queryRes.Frames[0].Fields[1].Name)
	assert.Equal(t, "z", queryRes.Frames[0].Fields[2].Name)
}

func Test_parseResponse_logs_format_query_should_return_log_message_field_as_the_second_field_if_configured(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "message", "type": "string" },
			{ "name": "realMessageField", "type": "struct" }
		],
		"datarows": [
			["2023-09-01 00:00:00", "should not be treated as the message field", "the real message"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField:       "@timestamp",
		LogMessageField: "realMessageField",
	}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 3, len(queryRes.Frames[0].Fields))

	actualRealMessage, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
	assert.Equal(t, "realMessageField", queryRes.Frames[0].Fields[1].Name)
	assert.Equal(t, "the real message", actualRealMessage)
	actualMessage, _ := queryRes.Frames[0].Fields[2].ConcreteAt(0)
	assert.Equal(t, "message", queryRes.Frames[0].Fields[2].Name)
	assert.Equal(t, "should not be treated as the message field", actualMessage)
}

func Test_parseResponse_logs_format_query_should_flatten_nested_fields(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "geo", "type": "struct" }
		],
		"datarows": [
			["2023-09-01 00:00:00", {"src": "US", "dst": "CA"}]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField: "@timestamp",
	}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 3, len(queryRes.Frames[0].Fields))

	actualDst, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
	assert.Equal(t, "geo.dst", queryRes.Frames[0].Fields[1].Name)
	assert.Equal(t, "CA", actualDst)
	actualSrc, _ := queryRes.Frames[0].Fields[2].ConcreteAt(0)
	assert.Equal(t, "geo.src", queryRes.Frames[0].Fields[2].Name)
	assert.Equal(t, "US", actualSrc)
}

func Test_parseResponse_logs_format_query_should_add_level_field_if_log_level_is_configured(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "loglevel", "type": "string" }
		],
		"datarows": [
			["2023-09-01 00:00:00", "success"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField:     "@timestamp",
		LogLevelField: "loglevel",
	}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 3, len(queryRes.Frames[0].Fields))

	actualLevel, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
	assert.Equal(t, "success", actualLevel)
	assert.Equal(t, "level", queryRes.Frames[0].Fields[1].Name)
}

func Test_parseResponse_logs_format_query_should_handle_different_date_and_time_formats(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "@datetime", "type": "datetime" },
			{ "name": "@date", "type": "date" },
			{ "name": "message", "type": "string" }
		],
		"datarows": [
			["2023-09-01 00:00:00", "2023-09-03 00:00:00", "2023-09-02", "foo"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField: "@timestamp",
	}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 4, len(queryRes.Frames[0].Fields))

	expectedTimestamp, _ := time.Parse(pplTSFormat, "2023-09-01 00:00:00")
	actualTimestamp, _ := queryRes.Frames[0].Fields[0].ConcreteAt(0)
	assert.Equal(t, expectedTimestamp, actualTimestamp)
	assert.Equal(t, "@timestamp", queryRes.Frames[0].Fields[0].Name)

	expectedDate, _ := time.Parse(pplDateFormat, "2023-09-02")
	actualDate, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
	assert.Equal(t, expectedDate, actualDate)
	assert.Equal(t, "@date", queryRes.Frames[0].Fields[1].Name)

	expectedDatetime, _ := time.Parse(pplTSFormat, "2023-09-03 00:00:00")
	actualDatetime, _ := queryRes.Frames[0].Fields[2].ConcreteAt(0)
	assert.Equal(t, expectedDatetime, actualDatetime)
	assert.Equal(t, "@datetime", queryRes.Frames[0].Fields[2].Name)
}

func Test_parseResponse_logs_format_query_should_set_preferred_visualization_to_logs(t *testing.T) {
	targets := map[string]string{
		"A": `{
					"format": "logs"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "message", "type": "string" }
		],
		"datarows": [
			["2023-09-01 00:00:00", "foo"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{}, logsType)
	assert.NoError(t, err)
	assert.Equal(t, data.VisTypeLogs, string(queryRes.Frames[0].Meta.PreferredVisualization))
}

func TestParseResponseWithTableFormatQuery(t *testing.T) {
	t.Run("should handle different date and time formats", func(t *testing.T) {
		targets := map[string]string{
			"A": `{
					"format": "table"
				}`,
		}
		response := `{
		"schema": [
			{ "name": "@timestamp", "type": "timestamp" },
			{ "name": "@datetime", "type": "datetime" },
			{ "name": "@date", "type": "date" },
			{ "name": "value", "type": "string" }
		],
		"datarows": [
			["2023-09-01 00:00:00", "2023-09-03 00:00:00", "2023-09-02", "foo"]
		],
		"total": 1,
		"size": 1
	}`
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{
			TimeField: "@timestamp",
		}, tableType)
		assert.NoError(t, err)
		assert.Equal(t, 1, len(queryRes.Frames))
		assert.Equal(t, 4, len(queryRes.Frames[0].Fields))

		expectedDate, _ := time.Parse(pplDateFormat, "2023-09-02")
		actualDate, _ := queryRes.Frames[0].Fields[0].ConcreteAt(0)
		assert.Equal(t, expectedDate, actualDate)
		assert.Equal(t, "@date", queryRes.Frames[0].Fields[0].Name)

		expectedDatetime, _ := time.Parse(pplTSFormat, "2023-09-03 00:00:00")
		actualDatetime, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
		assert.Equal(t, expectedDatetime, actualDatetime)
		assert.Equal(t, "@datetime", queryRes.Frames[0].Fields[1].Name)

		expectedTimestamp, _ := time.Parse(pplTSFormat, "2023-09-01 00:00:00")
		actualTimestamp, _ := queryRes.Frames[0].Fields[2].ConcreteAt(0)
		assert.Equal(t, expectedTimestamp, actualTimestamp)
		assert.Equal(t, "@timestamp", queryRes.Frames[0].Fields[2].Name)
	})

	t.Run("should skip _source field", func(t *testing.T) {
		targets := map[string]string{
			"A": `{
						"format": "table"
					}`,
		}
		response := `{
			"schema": [
				{ "name": "@timestamp", "type": "timestamp" },
				{ "name": "_source", "type": "string" },
				{ "name": "value", "type": "string" }
			],
			"datarows": [
				["2023-09-01 00:00:00", "source", "foo"]
			],
			"total": 1,
			"size": 1
		}`
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{
			TimeField: "@timestamp",
		}, tableType)
		assert.NoError(t, err)
		assert.Equal(t, 1, len(queryRes.Frames))
		assert.Equal(t, 2, len(queryRes.Frames[0].Fields))

		expectedTimestamp, _ := time.Parse(pplTSFormat, "2023-09-01 00:00:00")
		actualTimestamp, _ := queryRes.Frames[0].Fields[0].ConcreteAt(0)
		assert.Equal(t, expectedTimestamp, actualTimestamp)
		assert.Equal(t, "@timestamp", queryRes.Frames[0].Fields[0].Name)
		actualValue, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
		assert.Equal(t, "foo", actualValue)
		assert.Equal(t, "value", queryRes.Frames[0].Fields[1].Name)
	})
	t.Run("should set preferred visualization to table", func(t *testing.T) {
		targets := map[string]string{
			"A": `{
						"format": "table"
					}`,
		}
		response := `{
			"schema": [
				{ "name": "@timestamp", "type": "timestamp" },
				{ "name": "value", "type": "string" }
			],
			"datarows": [
				["2023-09-01 00:00:00", "foo"]
			],
			"total": 1,
			"size": 1
		}`
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{}, tableType)
		assert.NoError(t, err)
		assert.Equal(t, data.VisTypeTable, string(queryRes.Frames[0].Meta.PreferredVisualization))
	})

	t.Run("should not add timefield, level, or logMessageField to the fields", func(t *testing.T) {})
	targets := map[string]string{
		"A": `{
					"format": "table"
				}`,
	}
	response := `{
		"schema": [
			{ "name": "bValue", "type": "string" },
			{ "name": "aValue", "type": "string" }
		],
		"datarows": [
			["foo", "bar"]
		],
		"total": 1,
		"size": 1
	}`
	rp, err := newPPLResponseParserForTest(targets, response)
	assert.NoError(t, err)
	queryRes, err := rp.parseResponse(client.ConfiguredFields{
		TimeField:       "timestamp",
		LogLevelField:   "loglevel",
		LogMessageField: "message",
	}, tableType)
	assert.NoError(t, err)
	assert.Equal(t, 1, len(queryRes.Frames))
	assert.Equal(t, 2, len(queryRes.Frames[0].Fields))

	actualAValue, _ := queryRes.Frames[0].Fields[0].ConcreteAt(0)
	assert.Equal(t, "bar", actualAValue)
	assert.Equal(t, "aValue", queryRes.Frames[0].Fields[0].Name)

	actualBValue, _ := queryRes.Frames[0].Fields[1].ConcreteAt(0)
	assert.Equal(t, "foo", actualBValue)
	assert.Equal(t, "bValue", queryRes.Frames[0].Fields[1].Name)
}

func TestPPLResponseParser_NullValues(t *testing.T) {
	t.Run("table format allows null timestamp and date fields", func(t *testing.T) {
		targets := map[string]string{
			"A": `{"format": "table"}`,
		}
		response := `{
			"schema": [
				{ "name": "@timestamp", "type": "timestamp" },
				{ "name": "event_date", "type": "date" },
				{ "name": "value", "type": "string" }
			],
			"datarows": [
				["2023-09-01 00:00:00", null, "foo"],
				[null, "2023-09-02", "bar"]
			],
			"total": 2,
			"size": 2
		}`
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{}, tableType)
		assert.NoError(t, err)
		assert.NoError(t, queryRes.Error)
		if !assert.Len(t, queryRes.Frames, 1) {
			return
		}
		frame := queryRes.Frames[0]
		assert.Equal(t, 2, frame.Rows())

		expectedTS, _ := time.Parse(pplTSFormat, "2023-09-01 00:00:00")
		expectedDate, _ := time.Parse(pplDateFormat, "2023-09-02")

		ts0, ok := frame.Fields[0].ConcreteAt(0)
		assert.True(t, ok)
		assert.Equal(t, expectedTS, ts0)
		_, ok = frame.Fields[0].ConcreteAt(1)
		assert.False(t, ok)

		_, ok = frame.Fields[1].ConcreteAt(0)
		assert.False(t, ok)
		date1, ok := frame.Fields[1].ConcreteAt(1)
		assert.True(t, ok)
		assert.Equal(t, expectedDate, date1)
	})

	t.Run("logs format allows null timestamp fields", func(t *testing.T) {
		targets := map[string]string{
			"A": `{"format": "logs"}`,
		}
		response := `{
			"schema": [
				{ "name": "@timestamp", "type": "timestamp" },
				{ "name": "message", "type": "string" }
			],
			"datarows": [
				[null, "first log"],
				["2023-09-01 00:00:00", "second log"]
			],
			"total": 2,
			"size": 2
		}`
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{
			TimeField:       "@timestamp",
			LogMessageField: "message",
		}, logsType)
		assert.NoError(t, err)
		assert.NoError(t, queryRes.Error)
		if !assert.Len(t, queryRes.Frames, 1) {
			return
		}
		frame := queryRes.Frames[0]
		assert.Equal(t, 2, frame.Rows())

		_, ok := frame.Fields[0].ConcreteAt(0)
		assert.False(t, ok)
		expectedTS, _ := time.Parse(pplTSFormat, "2023-09-01 00:00:00")
		ts1, ok := frame.Fields[0].ConcreteAt(1)
		assert.True(t, ok)
		assert.Equal(t, expectedTS, ts1)
	})

	t.Run("time series format allows null value and null timestamp", func(t *testing.T) {
		targets := map[string]string{
			"A": `{"timeField": "@timestamp"}`,
		}
		response := fmt.Sprintf(`{
			"schema": [
				{ "name": "timeName", "type": "timestamp" },
				{ "name": "testMetric", "type": "integer" }
			],
			"datarows": [
				["%s", null],
				[null, 15],
				["%s", 20]
			],
			"total": 3,
			"size": 3
		}`, formatUnixMs(100, pplTSFormat), formatUnixMs(300, pplTSFormat))
		rp, err := newPPLResponseParserForTest(targets, response)
		assert.NoError(t, err)
		queryRes, err := rp.parseResponse(client.ConfiguredFields{}, "")
		assert.NoError(t, err)
		assert.NoError(t, queryRes.Error)
		if !assert.Len(t, queryRes.Frames, 1) {
			return
		}
		frame := queryRes.Frames[0]
		assert.Equal(t, 3, frame.Rows())

		t0, err := frame.FloatAt(0, 0)
		assert.NoError(t, err)
		assert.Equal(t, float64(100), t0)
		_, ok := frame.Fields[1].ConcreteAt(0)
		assert.False(t, ok)

		_, ok = frame.Fields[0].ConcreteAt(1)
		assert.False(t, ok)
		v1, err := frame.FloatAt(1, 1)
		assert.NoError(t, err)
		assert.Equal(t, float64(15), v1)

		t2, err := frame.FloatAt(0, 2)
		assert.NoError(t, err)
		assert.Equal(t, float64(300), t2)
		v2, err := frame.FloatAt(1, 2)
		assert.NoError(t, err)
		assert.Equal(t, float64(20), v2)
	})
}

func newPPLResponseParserForTest(tsdbQueries map[string]string, responseBody string) (*pplResponseParser, error) {
	var response client.PPLResponse
	err := json.Unmarshal([]byte(responseBody), &response)
	if err != nil {
		return nil, err
	}

	response.DebugInfo = &client.PPLDebugInfo{
		Response: &client.PPLResponseInfo{
			Status: 200,
		},
	}

	var query Query
	err = json.Unmarshal([]byte(tsdbQueries["A"]), &query)
	if err != nil {
		return nil, err
	}

	return newPPLResponseParser(&response), nil
}

func formatUnixMs(ms int64, format string) string {
	return time.Unix(0, ms*int64(time.Millisecond)).UTC().Format(format)
}
