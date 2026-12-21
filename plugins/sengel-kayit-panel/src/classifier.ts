import type { Point } from "./model";
export interface Example {
  id: string;
  features: number[];
  slow: boolean;
  median: number;
  p95: number;
}
export interface Model {
  version: number;
  k: number;
  mean: number[];
  sd: number[];
  training: Example[];
}
function average(values: number[]) {
  return values.reduce((s, v) => s + v, 0) / values.length;
}
function deviation(values: number[]) {
  const mean = average(values);
  return Math.sqrt(average(values.map((v) => (v - mean) ** 2)));
}
// Strictly causal. The latest input must be a complete five-second window.
export function features(rows: Point[]) {
  if (
    rows.length !== 6 ||
    rows.some(
      (p, i) =>
        p.requests < 3 ||
        (i && p.time - rows[i - 1].time !== 5000) ||
        ![p.time, p.median, p.p95, p.requests, p.errors].every(Number.isFinite),
    )
  )
    return;
  const tail = rows.map((r) => r.p95),
    medians = rows.map((r) => r.median);
  return [
    medians[5],
    average(medians.slice(-3)),
    tail[5],
    (tail[5] - tail[0]) / 5,
    deviation(tail),
    average(rows.map((r) => r.errors / r.requests)),
    average(rows.map((r) => r.requests)),
  ];
}
export function fit(training: Example[], k: number): Model {
  const cols = training[0].features.map((_, j) =>
    training.map((r) => r.features[j]),
  );
  return {
    version: 1,
    k,
    mean: cols.map(average),
    sd: cols.map((c) => deviation(c) || 1),
    training,
  };
}
export function classify(x: number[], model: Model) {
  const nearest = model.training
    .map((sample) => {
      const d2 = sample.features.reduce(
        (s, v, i) => s + ((x[i] - v) / model.sd[i]) ** 2,
        0,
      );
      return { sample, d2 };
    })
    .sort((a, b) => a.d2 - b.d2)
    .slice(0, model.k);
  const votes = nearest.filter((n) => n.sample.slow).length;
  return {
    slow: votes > model.k / 2,
    votes,
    neighbor: nearest[0].sample,
    distance: Math.sqrt(nearest[0].d2),
  };
}
