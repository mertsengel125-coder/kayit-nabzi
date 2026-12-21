import { aggregate } from "../plugins/sengel-kayit-datasource/src/aggregate.ts";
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
  let rest, buckets;
  assert.ok(sources.some((s) => s.uid === "kayit-api"));
  {
    const url =
      base +
      "/api/datasources/proxy/uid/kayit-api/samples?" +
      new URLSearchParams({ operation: op, from, to: until });
    const response = await fetch(url, { headers });
    assert.equal(response.status, 200);
    const payload = await response.json();
    rest = payload.samples.length;
    const api = aggregate(payload, op, from, until, 5).map((b) => [
      b.time,
      b.p95,
      b.requests,
      b.errors,
    ]);
    const grouped =
      sql.replace(
        "count(*)::int AS samples",
        "extract(epoch FROM date_bin('5 seconds', ts, TIMESTAMPTZ '1970-01-01'))*1000, percentile_disc(0.95) WITHIN GROUP(ORDER BY duration_ms), count(*),count(*) FILTER(WHERE status>=400)",
      ) + " GROUP BY 1 ORDER BY 1";
    const actual = execFileSync(
      "./scripts/compose",
      [
        "exec",
        "-T",
        "db",
        "psql",
        "-U",
        "monitor",
        "-d",
        "kayit",
        "-Atc",
        grouped,
      ],
      { encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .map((row) => row.split("|").map(Number));
    assert.deepEqual(api, actual);
    buckets = api.length;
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
      matchedBuckets: buckets,
      checked: ["time", "p95", "requests", "errors"],
    }),
  );
}
