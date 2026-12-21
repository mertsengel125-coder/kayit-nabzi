import { readFileSync } from "node:fs";
import { aggregate } from "../plugins/sengel-kayit-datasource/src/aggregate.ts";
import { summary } from "../plugins/sengel-kayit-panel/src/model.ts";
const snapshot = JSON.parse(readFileSync("docs/sample.json", "utf8"));
const rows = aggregate(snapshot, "register", snapshot.from, snapshot.to, 5);
console.log("OFFLINE REPLAY · recorded local round trips, 5 s intervals");
console.table(
  rows.map((r) => ({
    ...r,
    time: new Date(r.time).toISOString(),
    median: Math.round(r.median),
    p95: Math.round(r.p95),
    errorRate: r.errorRate.toFixed(2),
  })),
);
console.log(summary(rows, 300));
