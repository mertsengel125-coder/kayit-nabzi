import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { loadEnvFile } from "node:process";
loadEnvFile();
const base = "http://127.0.0.1:" + (process.env.GRAFANA_PORT || 3233);
const until = Date.now() - 2500,
  from = until - 60000;
const headers = {
  Authorization:
    "Basic " +
    Buffer.from("admin:" + process.env.GF_PASSWORD).toString("base64"),
  "Content-Type": "application/json",
};
const sources = await fetch(base + "/api/datasources", { headers }).then((r) =>
  r.json(),
);
const sqlSource = sources.find((s) => s.uid === "kayit-sql");
assert.ok(sqlSource, "Kayıt SQL not provisioned");
for (const op of ["register", "search"]) {
  const sql = `SELECT count(*)::int AS samples FROM samples WHERE operation='${op}' AND ts >= '${new Date(from).toISOString()}' AND ts < '${new Date(until).toISOString()}'`;
  const direct = Number(
    execFileSync(
      "./scripts/compose",
      ["exec", "-T", "db", "psql", "-U", "monitor", "-d", "kayit", "-Atc", sql],
      { encoding: "utf8" },
    ).trim(),
  );
  const query = {
    refId: "A",
    datasource: { type: sqlSource.type, uid: sqlSource.uid },
    rawSql: sql,
    format: "table",
    rawQuery: true,
  };
  const resp = await fetch(base + "/api/ds/query", {
    method: "POST",
    headers,
    body: JSON.stringify({
      from: String(from),
      to: String(until),
      queries: [query],
    }),
  });
  const data = await resp.json();
  const result = data.results?.A;
  if (!result?.frames?.length)
    throw Error(result?.error || JSON.stringify(data).slice(0, 350));
  const grafana = result.frames[0].data.values[0][0];
  assert.ok(direct > 0);
  assert.equal(grafana, direct);
  let rest;
  if (sources.some((s) => s.uid === "kayit-api")) {
    const url =
      base +
      "/api/datasources/proxy/uid/kayit-api/samples?" +
      new URLSearchParams({ operation: op, from, to: until });
    const response = await fetch(url, { headers });
    assert.equal(response.status, 200);
    rest = (await response.json()).samples.length;
    assert.equal(rest, direct);
  }
  console.log(
    JSON.stringify({
      from,
      until,
      operation: op,
      postgres: direct,
      grafanaSQL: grafana,
      rest,
    }),
  );
}
