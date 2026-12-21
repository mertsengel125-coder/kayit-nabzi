import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";
import { WebSocketServer, WebSocket } from "ws";
const live = new WebSocketServer({
  noServer: true,
  maxPayload: 1024,
  perMessageDeflate: false,
});
function publish(row) {
  for (const client of live.clients)
    if (
      client.readyState === WebSocket.OPEN &&
      client.operation === row.operation
    ) {
      if (client.bufferedAmount > 65536) client.terminate();
      else client.send(JSON.stringify(row));
    }
}

const pool = new pg.Pool({
  max: 4,
  connectionTimeoutMillis: 2500,
  statement_timeout: 3500,
});
pool.on("error", (e) => console.error("Database connection:", e.message));
const operations = ["register", "search"];
function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

// A small loopback-only application. These are controlled response delays,
// not measurements of the university's live registration system.
const courses = ["MIS 233", "MIS 301", "MIS 431"];
createServer(async (req, res) => {
  const register = req.url === "/register" && req.method === "POST";
  if (!register && req.url !== "/search")
    return send(res, 404, { error: "Unknown course operation" });
  const t = Date.now() / 1000;
  const congestion = Math.max(0, Math.cos((t * 2 * Math.PI) / 72)) ** 5;
  const delay =
    (register ? 89 : 39) +
    Math.sin(t / 5) * 20 +
    Math.random() * 46 +
    (register ? 340 : 130) * congestion +
    (Math.random() < 0.012 ? 225 : 0);
  await wait(delay);
  if (register && Math.random() < 0.025)
    return send(res, 503, { error: "Simulated busy period" });
  send(
    res,
    200,
    register ? { course: courses[0], result: "enrolled" } : { courses },
  );
}).listen(8101, "127.0.0.1");

// Start a request for each operation every 600 ms. The HTTP status is
// measured alongside the full round trip, including reading the body.
async function probe(operation) {
  const start = performance.now();
  let status = 599;
  try {
    const response = await fetch("http://127.0.0.1:8101/" + operation, {
      method: operation === "register" ? "POST" : "GET",
      signal: AbortSignal.timeout(1800),
    });
    await response.arrayBuffer();
    status = response.status;
  } catch (e) {
    console.warn("Probe failed:", e.message);
  }
  const ms = performance.now() - start;
  const inserted = await pool.query(
    "INSERT INTO samples(operation,duration_ms,status) VALUES ($1,$2,$3) RETURNING id, floor(extract(epoch from ts)*1000)::float8 AS time, operation, duration_ms AS ms,status",
    [operation, ms, status],
  );
  publish(inserted.rows[0]);
}
setInterval(() => {
  for (const op of operations)
    probe(op).catch((e) => console.error("Write:", e.message));
}, 600);
setInterval(
  () =>
    pool
      .query("DELETE FROM samples WHERE ts < now()-interval '90 minutes'")
      .catch((e) => console.error("Cleanup:", e.message)),
  60000,
);

const api = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://api");
    if (req.method !== "GET") return send(res, 405, { error: "Read only" });
    if (url.pathname === "/health") {
      await pool.query("SELECT 1 FROM samples LIMIT 1");
      return send(res, 200, { status: "ok" });
    }
    if (url.pathname !== "/samples")
      return send(res, 404, { error: "Unknown route" });
    const q = url.searchParams;
    const op = q.get("operation"),
      from = Number(q.get("from")),
      to = Number(q.get("to"));
    if (
      !operations.includes(op) ||
      !q.has("from") ||
      !q.has("to") ||
      !Number.isSafeInteger(from) ||
      !Number.isSafeInteger(to) ||
      from < 0 ||
      to <= from ||
      to > 8640000000000000 ||
      to - from > 3600000
    )
      return send(res, 400, {
        error: "Choose search/register and an interval of at most 60 minutes",
      });
    const { rows } = await pool.query(
      `SELECT id, floor(extract(epoch from ts)*1000)::float8 AS time,
       operation, duration_ms AS ms,status FROM samples WHERE operation=$1 AND
       ts >= $2::timestamptz AND ts < $3::timestamptz ORDER BY ts,id`,
      [op, new Date(from), new Date(to)],
    );
    send(res, 200, { samples: rows });
  } catch (e) {
    console.error("Read:", e.message);
    send(res, 503, { error: "Metrics database unavailable" });
  }
}).listen(8100, "0.0.0.0");

api.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://api");
  const op = url.searchParams.get("operation");
  if (url.pathname !== "/stream" || !operations.includes(op))
    return socket.destroy();
  live.handleUpgrade(req, socket, head, (client) => {
    client.operation = op;
    client.on("error", () => client.terminate());
  });
});
