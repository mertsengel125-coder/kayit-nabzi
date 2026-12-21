import test from "node:test";
import assert from "node:assert/strict";
import { aggregate } from "../plugins/sengel-kayit-datasource/src/aggregate.ts";
import { summary } from "../plugins/sengel-kayit-panel/src/model.ts";
function row(i, time, ms, status = 200) {
  return { id: String(i), operation: "register", time, ms, status };
}
const run = (samples) => aggregate({ samples }, "register", 0, 15000, 5);
test("Ignores duplicates, the upper boundary and unrelated operations, sorts by time", () => {
  const a = row(1, 7000, 201);
  const rows = run([
    a,
    a,
    row(2, 0, 81),
    row(3, 15000, 400),
    { ...row(4, 0, 55), operation: "search" },
  ]);
  assert.deepEqual(
    rows.map((b) => [b.time, b.requests, b.p95]),
    [
      [0, 1, 81],
      [5000, 1, 201],
    ],
  );
});
test("Nearest-rank p95 and even sample median are distinct", () => {
  const [b] = run(
    Array.from({ length: 20 }, (_, i) => row(i, i, i + 1, i === 2 ? 503 : 200)),
  );
  assert.equal(b.p95, 19);
  assert.equal(b.median, 10.5);
  assert.equal(b.errorRate, 5);
});
test("Empty data and time gaps are never zero-filled", () => {
  assert.deepEqual(run([]), []);
  assert.deepEqual(
    run([row(1, 0, 1), row(2, 10000, 2)]).map((b) => b.time),
    [0, 10000],
  );
});
test("Rejects malformed payload, invalid rows and unsupported step", () => {
  assert.throws(() => run([row(1, 0, NaN)]));
  assert.throws(() => run([null]));
  assert.throws(() => aggregate({}, "register", 0, 100, 5), /JSON/);
  assert.throws(() => aggregate({ samples: [] }, "search", 0, 100, 0));
});
test("Whole-window error rate is weighted by actual request count", () => {
  const points = run([
    row(1, 0, 120, 503),
    row(2, 5000, 240),
    row(3, 5001, 420),
    row(4, 5010, 350),
  ]);
  assert.deepEqual(summary(points, 120), {
    requests: 4,
    errors: 1,
    rate: 25,
    peak: 420,
    breaches: 1,
  });
});
