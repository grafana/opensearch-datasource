package opensearch

import (
	"errors"
	"fmt"
	"time"

	simplejson "github.com/bitly/go-simplejson"
	"github.com/grafana/grafana-plugin-sdk-go/backend"
	"github.com/grafana/grafana-plugin-sdk-go/data"
	"github.com/grafana/opensearch-datasource/pkg/null"
	"github.com/grafana/opensearch-datasource/pkg/opensearch/client"
	"github.com/grafana/opensearch-datasource/pkg/utils"
)

type pplResponseParser struct {
	Response *client.PPLResponse
}

func newPPLResponseParser(response *client.PPLResponse) *pplResponseParser {
	return &pplResponseParser{
		Response: response,
	}
}

// Stores meta info on response object
type responseMeta struct {
	valueIndex      int
	timeFieldIndex  int
	timeFieldFormat string
}

func (rp *pplResponseParser) parseResponse(configuredFields client.ConfiguredFields, format string) (*backend.DataResponse, error) {
	var debugInfo *simplejson.Json
	if rp.Response.DebugInfo != nil {
		debugInfo = utils.NewJsonFromAny(rp.Response.DebugInfo)
	}

	if rp.Response.Error != nil {
		errResp := backend.ErrorResponseWithErrorSource(backend.DownstreamError(getErrorFromPPLResponse(rp.Response)))
		errResp.Frames = []*data.Frame{
			{
				Meta: &data.FrameMeta{
					Custom: debugInfo,
				},
			}}
		return &errResp, nil
	}

	queryRes := &backend.DataResponse{
		Frames: data.Frames{},
	}

	switch format {
	case logsType:
		return rp.parseLogs(queryRes, configuredFields)
	case tableType:
		return rp.parseTables(queryRes)
	default:
		return rp.parseTimeSeries(queryRes)
	}
}

func (rp *pplResponseParser) parseTables(queryRes *backend.DataResponse) (*backend.DataResponse, error) {
	return rp.parsePPLResponse(queryRes, client.ConfiguredFields{}, false)
}

func (rp *pplResponseParser) parseLogs(queryRes *backend.DataResponse, configuredFields client.ConfiguredFields) (*backend.DataResponse, error) {
	return rp.parsePPLResponse(queryRes, configuredFields, true)
}

// parsePPLResponse parses responses for the logs and table format
func (rp *pplResponseParser) parsePPLResponse(queryRes *backend.DataResponse, configuredFields client.ConfiguredFields, isLogsQuery bool) (*backend.DataResponse, error) {
	propNames := make(map[string]bool)
	docs := make([]map[string]interface{}, len(rp.Response.Datarows))

	for rowIdx, row := range rp.Response.Datarows {
		doc := map[string]interface{}{}

		// convert every timestamp, datetime or date to the correct format
		for fieldIdx, field := range rp.Response.Schema {
			value := row[fieldIdx]
			fieldType := field.Type

			if value != nil && (fieldType == "timestamp" || fieldType == "datetime" || fieldType == "date") {
				timestampFormat := pplTSFormat
				if fieldType == "date" {
					timestampFormat = pplDateFormat
				}
				ts, err := rp.parseTimestamp(row[fieldIdx], timestampFormat)
				if err != nil {
					errResp := backend.ErrorResponseWithErrorSource(backend.PluginError(err))
					return &errResp, nil
				}
				if t := utils.NullFloatToNullableTime(ts); t != nil {
					value = *t
				} else {
					value = nil
				}
			}

			doc[field.Name] = value
		}

		if isLogsQuery && configuredFields.LogLevelField != "" {
			doc["level"] = doc[configuredFields.LogLevelField]
		}

		doc = flatten(doc, maxFlattenDepth)
		for key := range doc {
			// Do not add _source field for the table format as the _source field contains the original
			// payload and table already uses the fields as the column names
			if !isLogsQuery && key == "_source" {
				continue
			}
			if _, ok := propNames[key]; !ok {
				propNames[key] = true
			}
		}

		docs[rowIdx] = doc
	}

	sortedPropNames := sortPropNames(propNames, []string{configuredFields.TimeField, configuredFields.LogMessageField})
	fields := processDocsToDataFrameFields(docs, sortedPropNames, true)

	frame := data.NewFrame("", fields...)
	if frame.Meta == nil {
		frame.Meta = &data.FrameMeta{}
	}

	frame.Meta.PreferredVisualization = data.VisTypeLogs
	if !isLogsQuery {
		frame.Meta.PreferredVisualization = data.VisTypeTable
	}

	queryRes.Frames = append(queryRes.Frames, frame)

	return queryRes, nil
}

func (rp *pplResponseParser) parseTimeSeries(queryRes *backend.DataResponse) (*backend.DataResponse, error) {
	t, err := getTimeSeriesResponseMeta(rp.Response.Schema)
	if err != nil {
		errResp := backend.ErrorResponseWithErrorSource(backend.PluginError(err))
		return &errResp, nil
	}

	valueName := rp.getSeriesName(t.valueIndex)
	newFrame := data.NewFrame(valueName,
		data.NewFieldFromFieldType(data.FieldTypeNullableTime, len(rp.Response.Datarows)),
		data.NewFieldFromFieldType(data.FieldTypeNullableFloat64, len(rp.Response.Datarows)),
	)
	newFrame.Fields[1].Name = valueName

	for i, datarow := range rp.Response.Datarows {
		err := rp.addDatarow(newFrame, i, datarow, t)
		if err != nil {
			errResp := backend.ErrorResponseWithErrorSource(backend.PluginError(err))
			return &errResp, nil
		}
	}

	queryRes.Frames = append(queryRes.Frames, newFrame)
	return queryRes, nil
}

func (rp *pplResponseParser) addDatarow(frame *data.Frame, i int, datarow client.Datarow, t responseMeta) error {
	value, err := rp.parseValue(datarow[t.valueIndex])
	if err != nil {
		return err
	}

	timestamp, err := rp.parseTimestamp(datarow[t.timeFieldIndex], t.timeFieldFormat)
	if err != nil {
		return err
	}

	frame.Set(0, i, utils.NullFloatToNullableTime(timestamp))
	if value.Valid {
		frame.Set(1, i, &value.Float64)
	} else {
		frame.Set(1, i, nil)
	}
	return nil
}

func (rp *pplResponseParser) parseValue(value interface{}) (null.Float, error) {
	if value == nil {
		return null.FloatFromPtr(nil), nil
	}
	number, ok := value.(float64)
	if !ok {
		return null.FloatFromPtr(nil), errors.New("found non-numerical value in value field")
	}
	return null.FloatFrom(number), nil
}

func (rp *pplResponseParser) parseTimestamp(value interface{}, format string) (null.Float, error) {
	if value == nil {
		return null.FloatFromPtr(nil), nil
	}
	timestampString, ok := value.(string)
	if !ok {
		return null.FloatFromPtr(nil), errors.New("unable to parse time field")
	}
	timestamp, err := time.Parse(format, timestampString)
	if err != nil {
		return null.FloatFromPtr(nil), err
	}
	return null.FloatFrom(float64(timestamp.UnixNano()) / float64(time.Millisecond)), nil
}

func (rp *pplResponseParser) getSeriesName(valueIndex int) string {
	schema := rp.Response.Schema
	return schema[valueIndex].Name
}

func getTimeSeriesResponseMeta(schema []client.FieldSchema) (responseMeta, error) {
	if len(schema) != 2 {
		return responseMeta{}, fmt.Errorf("response should have 2 fields but found %v", len(schema))
	}
	var timeIndex int
	var format string
	found := false
	for i, field := range schema {
		if field.Type == "timestamp" || field.Type == "datetime" || field.Type == "date" {
			timeIndex = i
			found = true
			if field.Type == "date" {
				format = pplDateFormat
			} else {
				format = pplTSFormat
			}
		}
	}
	if !found {
		return responseMeta{}, errors.New("a valid time field type was not found in response")
	}

	var valueIndex int
	if timeIndex == 0 {
		valueIndex = 1
	}
	return responseMeta{valueIndex: valueIndex, timeFieldIndex: timeIndex, timeFieldFormat: format}, nil
}

func getErrorFromPPLResponse(response *client.PPLResponse) error {
	var err error
	json := utils.NewJsonFromAny(response.Error)
	reason := json.Get("reason").MustString()

	if reason != "" {
		err = errors.New(reason)
	} else {
		err = errors.New("unknown OpenSearch error response")
	}

	return err
}
