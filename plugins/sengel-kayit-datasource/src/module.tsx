import React from "react";
import {
  DataSourcePlugin,
  DataSourcePluginOptionsEditorProps,
  QueryEditorProps,
} from "@grafana/data";
import { DataSourceHttpSettings, InlineField, Stack } from "@grafana/ui";
import { Source, Query, defaults } from "./datasource";
import { Operation, labels, intervals } from "./aggregate";

function Config({
  options,
  onOptionsChange,
}: DataSourcePluginOptionsEditorProps) {
  return (
    <>
      <h4>Kayıt Nabzı · HTTP API</h4>
      <p>Developed by Arif Mert Şengel</p>
      <DataSourceHttpSettings
        defaultUrl="http://api:8100"
        dataSourceConfig={options}
        onChange={onOptionsChange}
      />
    </>
  );
}
function Editor({
  query,
  onChange,
  onRunQuery,
}: QueryEditorProps<Source, Query>) {
  const value = { ...defaults, ...query };
  const change = (delta: Partial<Query>) => {
    onChange({ ...value, ...delta });
    onRunQuery();
  };
  const style = {
    color: "inherit",
    background: "transparent",
    border: "1px solid #788898",
    borderRadius: 4,
    padding: "5px 12px",
    height: 32,
    width: 152,
    fontSize: 14,
    lineHeight: "20px",
  };
  return (
    <Stack wrap="wrap" gap={1}>
      <InlineField label="İşlem">
        <select
          style={style}
          aria-label="İşlem"
          value={value.operation}
          onChange={(e) => change({ operation: e.target.value as Operation })}
        >
          {Object.entries(labels).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
      </InlineField>
      <InlineField label="Zaman adımı">
        <select
          style={style}
          aria-label="Zaman adımı"
          value={value.seconds}
          onChange={(e) => change({ seconds: Number(e.target.value) })}
        >
          {intervals.map((n) => (
            <option key={n} value={n}>
              {n} sn
            </option>
          ))}
        </select>
      </InlineField>
      <label
        style={{ display: "flex", alignItems: "center", gap: 6, margin: 0 }}
      >
        <input
          aria-label="Canlı akış"
          type="checkbox"
          checked={!!value.live}
          onChange={(e) => change({ live: e.target.checked })}
        />
        WebSocket
      </label>
    </Stack>
  );
}
export const plugin = new DataSourcePlugin<Source, Query>(Source)
  .setConfigEditor(Config)
  .setQueryEditor(Editor);
