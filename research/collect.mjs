// Independent local HTTP experiments. One batch represents one logical 5 s window.
// Batches run faster than wall time, but every latency is a measured round trip.
import { createServer } from "node:http";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
const server = createServer(async (req, res) => {
  const [delay, code] = req.url.slice(1).split("/");
  await wait(Math.min(1000, Number(delay)));
  res.writeHead(Number(code)).end("course");
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
async function run(kind, index) {
  let state = 1937 + kind * 104729 + index * 991;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const baseline = 75 + rand() * 75,
    severity = 145 + rand() * 220;
  const begin = 7 + Math.floor(rand() * 3),
    end = begin + 4 + Math.floor(rand() * 4);
  const groups = [];
  for (let b = 0; b < 19; b++) {
    const ongoing = b >= begin && b < end;
    const slow =
      (kind === 2 && ongoing) ||
      (kind === 4 && b === begin) ||
      (kind === 5 && ongoing);
    const spike = kind === 1 && b === begin;
    const n = 7 + Math.floor(rand() * 4);
    const plans = Array.from({ length: n }, (_, j) => {
      const jitter = rand() * 48;
      const fault = rand() < (kind === 3 && ongoing ? 0.42 : 0.018);
      const extra = slow
        ? kind === 5
          ? (130 * (b - begin + 1)) / (end - begin)
          : severity * (0.65 + rand() * 0.55)
        : spike && j === 0
          ? severity + 80
          : rand() < 0.013
            ? 190
            : 0;
      return [Math.round(baseline + jitter + extra), fault ? 503 : 200];
    });
    const batch = await Promise.all(
      plans.map(async ([delay, code]) => {
        const t = performance.now();
        const r = await fetch(base + "/" + delay + "/" + code);
        await r.arrayBuffer();
        return [Math.round((performance.now() - t) * 10) / 10, r.status];
      }),
    );
    groups.push(batch);
  }
  return {
    id: kind + "-" + index,
    kind: ["normal", "spike", "persistent", "errors", "batchSpike", "gradual"][
      kind
    ],
    index,
    start: [2, 5].includes(kind) ? begin : null,
    end: [2, 5].includes(kind) ? end : null,
    groups,
  };
}
try {
  const data = [];
  if (process.argv.includes("--stress")) {
    for (const i of [0, 4])
      data.push(
        ...(await Promise.all(
          Array.from({ length: 8 }, (_, j) =>
            run(4 + (j % 2), i + Math.floor(j / 2)),
          ),
        )),
      );
    writeFileSync("research/stress.json", JSON.stringify(data) + "\n");
    console.log(data.length, "stress runs");
  } else {
    for (let i = 0; i < 10; i += 2) {
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, j) => run(j % 4, i + Math.floor(j / 4))),
      );
      data.push(...results);
      console.log(data.length, "runs complete");
    }
    writeFileSync("research/measurements.json", JSON.stringify(data) + "\n");
  }
} finally {
  server.close();
}
