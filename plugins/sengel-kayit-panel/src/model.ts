import type { DataFrame } from "@grafana/data";
export interface Point {
  time: number;
  p95: number;
  median: number;
  requests: number;
  errors: number;
}
const fields = ["time", "p95", "median", "requests", "errors"] as const;
export function read(frame: DataFrame): Point[] {
  const columns = fields.map(
    (key) => frame.fields.find((f) => f.name === key)?.values,
  );
  if (columns.some((c) => !c)) return [];
  const points: Point[] = [];
  for (let i = 0; i < frame.length; i++) {
    const values = columns.map((c) => c![i]);
    if (!values.every(Number.isFinite)) continue;
    const [time, p95, median, requests, errors] = values;
    points.push({ time, p95, median, requests, errors });
  }
  return points;
}
export function summary(points: Point[], limit: number) {
  const requests = points.reduce((n, p) => n + p.requests, 0);
  const errors = points.reduce((n, p) => n + p.errors, 0);
  return {
    requests,
    errors,
    rate: requests ? (100 * errors) / requests : 0,
    peak: Math.max(...points.map((p) => p.p95), 0),
    breaches: points.filter((p) => p.p95 > limit).length,
  };
}
const formatter = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
export const clock = (ms: number) => formatter.format(ms);
export const fmt = (ms: number) => Math.round(ms).toLocaleString("tr-TR");
