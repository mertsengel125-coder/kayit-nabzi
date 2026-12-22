import { readFileSync, writeFileSync } from "node:fs";
import { aggregate } from "../plugins/sengel-kayit-datasource/src/aggregate.ts";
import {
  classify,
  fit,
  features,
} from "../plugins/sengel-kayit-panel/src/classifier.ts";
const raw = JSON.parse(readFileSync("research/measurements.json"));
const convert = (raw) =>
  raw.map((r) => {
    const samples = r.groups.flatMap((batch, b) =>
      batch.map(([ms, status], i) => ({
        id: b + "-" + i,
        time: b * 5000 + i,
        ms,
        status,
        operation: "register",
      })),
    );
    const points = aggregate(
      { samples },
      "register",
      0,
      r.groups.length * 5000,
      5,
    );
    const windows = points.slice(5).map((p, i) => ({
      id: r.id + "-" + (i + 5),
      features: features(points.slice(i, i + 6)),
      slow: r.start !== null && i + 5 >= r.start && i + 5 < r.end,
      median: p.median,
      p95: p.p95,
    }));
    return { id: r.id, index: r.index, kind: r.kind, windows };
  });
const extra = JSON.parse(readFileSync("research/stress.json"));
const labels = [
  "run,scenario,split,slow_start_inclusive,slow_end_exclusive,requests",
];
for (const r of [...raw, ...extra]) {
  const partition = extra.includes(r)
    ? "stress"
    : r.index < 6
      ? "training"
      : r.index < 8
        ? "validation"
        : "test";
  labels.push(
    [r.id, r.kind, partition, r.start, r.end, r.groups.flat().length].join(","),
  );
}
writeFileSync("research/labels.csv", labels.join("\n") + "\n");
const runs = convert(raw);
const train = runs.filter((r) => r.index < 6),
  val = runs.filter((r) => r.index >= 6 && r.index < 8),
  test = runs.filter((r) => r.index >= 8);
const prototype = fit(
  train.flatMap((r) => r.windows),
  1,
);
const round = (x) => Math.round(x * 1000) / 1000;
function measure(set, predict) {
  const m = {
    tp: 0,
    tn: 0,
    fp: 0,
    fn: 0,
    events: 0,
    caught: 0,
    falseEpisodes: 0,
    delays: [],
    mistakes: [],
    runs: [],
  };
  for (const run of set) {
    const onset = run.windows.findIndex((w) => w.slow);
    if (onset !== -1) m.events++;
    let detected = false,
      prevFalse = false;
    const labels = [],
      pred = [];
    run.windows.forEach((w, i) => {
      const positive = predict(w);
      labels.push(Number(w.slow));
      pred.push(Number(positive));
      const key = positive ? (w.slow ? "tp" : "fp") : w.slow ? "fn" : "tn";
      m[key]++;
      if (key === "fp" && !prevFalse) m.falseEpisodes++;
      prevFalse = key === "fp";
      if (positive && w.slow && !detected) {
        m.caught++;
        detected = true;
        m.delays.push(5 * (i - onset + 1));
      }
      if (w.slow !== positive)
        m.mistakes.push({
          id: w.id,
          kind: run.kind,
          p95: w.p95,
          median: w.median,
          key,
        });
    });
    m.runs.push({
      id: run.id,
      kind: run.kind,
      actual: labels.join(""),
      predicted: pred.join(""),
    });
  }
  m.balanced = round(0.5 * (m.tp / (m.tp + m.fn) + m.tn / (m.tn + m.fp)));
  m.missed = m.events - m.caught;
  const d = [...m.delays].sort((a, b) => a - b);
  m.medianDelay = d.length
    ? (d[Math.floor((d.length - 1) / 2)] + d[Math.floor(d.length / 2)]) / 2
    : null;
  return m;
}
function choose(grid, fn) {
  const candidates = grid.map((value) => {
    const { balanced, falseEpisodes } = measure(val, (w) => fn(w, value));
    return { value, balanced, falseEpisodes };
  });
  return candidates.sort(
    (a, b) =>
      b.balanced - a.balanced ||
      a.falseEpisodes - b.falseEpisodes ||
      a.value - b.value,
  );
}
const thresholdGrid = choose(
  [180, 210, 240, 270, 300, 330, 360, 390, 420],
  (w, t) => w.p95 > t,
);
const neighborGrid = choose(
  [3, 5, 7, 9, 11],
  (w, k) => classify(w.features, { ...prototype, k }).slow,
);
const model = { ...prototype, k: neighborGrid[0].value };
const threshold = thresholdGrid[0].value;
const results = {
  requests: raw.reduce((n, r) => n + r.groups.flat().length, 0),
  splits: [train, val, test].map((s) => s.map((r) => r.id)),
  neighborGrid,
  thresholdGrid,
  threshold,
  k: model.k,
  baseline: measure(test, (w) => w.p95 > threshold),
  knn: measure(test, (w) => classify(w.features, model).slow),
};
const stress = convert(extra);
results.stress = {
  baseline: measure(stress, (w) => w.p95 > threshold),
  knn: measure(stress, (w) => classify(w.features, model).slow),
};
writeFileSync("research/results.json", JSON.stringify(results, null, 2) + "\n");
writeFileSync(
  "plugins/sengel-kayit-panel/src/knn-model.json",
  JSON.stringify(model) + "\n",
);
console.log(
  JSON.stringify(
    {
      ...results,
      splits: undefined,
      thresholdGrid: undefined,
      neighborGrid: undefined,
    },
    (key, value) => (key === "runs" ? undefined : value),
    2,
  ),
);

// Keep the offline demonstration in sync with the recorded runs and panel classifier.
const cases = [...test, ...stress]
  .filter((r) => ["1-8", "2-8", "4-0", "5-0"].includes(r.id))
  .map((r) => ({
    id: r.id,
    windows: r.windows.map((w) => {
      const vote = classify(w.features, model);
      return {
        id: w.id,
        p95: w.p95,
        median: w.median,
        actual: w.slow,
        votes: vote.votes,
        closest: vote.neighbor.id,
      };
    }),
  }));
writeFileSync(
  "research/cases.js",
  "// Generated by npm run research. Recorded local experiment.\nconst replayData = " +
    JSON.stringify({ k: model.k, threshold, cases }) +
    ";\n",
);
