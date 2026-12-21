import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import {
  classify,
  features,
} from "../plugins/sengel-kayit-panel/src/classifier.ts";
const load = (p) => JSON.parse(fs.readFileSync(p));
const model = load("plugins/sengel-kayit-panel/src/knn-model.json");
const result = load("research/results.json");
test("Separated runs and training-only normalization", () => {
  const [train, validation, held] = result.splits;
  assert.equal(new Set([...train, ...validation, ...held]).size, 40);
  assert.equal(model.training.length, 24 * 14);
  for (const row of model.training)
    assert.ok(train.includes(row.id.split("-").slice(0, 2).join("-")));
  for (let j = 0; j < 7; j++)
    assert.ok(
      Math.abs(
        model.mean[j] -
          model.training.reduce((s, w) => s + w.features[j], 0) /
            model.training.length,
      ) < 1e-7,
    );
});
test("Refuse partial, gapped and missing intervals", () => {
  const batch = Array.from({ length: 6 }, (_, i) => ({
    time: i * 5000,
    median: 110,
    p95: 126,
    requests: 8,
    errors: 0,
  }));
  assert.equal(features(batch).length, 7);
  assert.equal(features(batch.slice(1)), undefined);
  for (const invalid of [{ time: 100000 }, { p95: NaN }, { requests: 0 }]) {
    const copy = structuredClone(batch);
    Object.assign(copy[2], invalid);
    assert.equal(features(copy), undefined);
  }
});
test("A single late request and sustained latency produce different predictions", () => {
  const make = (spike) =>
    Array.from({ length: 6 }, (_, i) => ({
      time: i * 5000,
      median: !spike && i >= 3 ? 394 : 122,
      p95: i === 5 || (!spike && i >= 3) ? 452 : 149,
      requests: 8,
      errors: 0,
    }));
  assert.equal(classify(features(make(true)), model).slow, false);
  assert.equal(classify(features(make(false)), model).slow, true);
});
test("Every held-out time step and event is accounted for", () => {
  for (const [set, n] of [
    [result, 8],
    [result.stress, 16],
  ])
    for (const m of [set.knn, set.baseline]) {
      assert.equal(m.tp + m.tn + m.fp + m.fn, n * 14);
      assert.equal(m.missed + m.caught, m.events);
      assert.equal(m.delays.length, m.caught);
      assert.equal(m.mistakes.length, m.fp + m.fn);
    }
});
