import { test, expect } from "@grafana/plugin-e2e";
import { writeFileSync } from "node:fs";
import type { WebSocketRoute } from "@playwright/test";

const dashboard = { uid: "kayit-nabzi" };
test("SQL comparison, two panel identities and local model output", async ({
  page,
  gotoDashboardPage,
}) => {
  const plugins = await (await page.request.get("/api/plugins")).json();
  for (const id of ["sengel-window-panel", "sengel-kayit-panel"]) {
    expect(plugins).toContainEqual(
      expect.objectContaining({ id, type: "panel", enabled: true }),
    );
  }
  await page.setViewportSize({ width: 1430, height: 1210 });
  await gotoDashboardPage(dashboard);
  const sql = page.getByTestId("sql-panel");
  await expect(sql).toContainText("Ders arama");
  await expect(sql).toContainText("Ders kaydı");
  await expect(sql).toContainText("Developed by Arif Mert Şengel");
  const cell = sql
    .locator(
      'button[data-kind="ok"], button[data-kind="slow"],button[data-kind="mid"]',
    )
    .first();
  await expect(cell).toHaveAttribute("title", /hata \(%/);
  await cell.click();
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("kn-ai")).toContainText("yavaşlama oyu");
  await expect(page.getByTestId("live-state")).toHaveAttribute(
    "data-id",
    /\d+/,
  );
  await page.screenshot({ path: "docs/evidence/06-comparison.png" });
});
test("Real WebSocket with refresh disabled, forced disconnect and REST catch-up", async ({
  gotoDashboardPage,
  page,
}) => {
  let socket: WebSocketRoute | undefined;
  let upstream: WebSocketRoute | undefined;
  let opens = 0,
    snapshots = 0;
  const messages: string[] = [];
  const sessions: string[][] = [];
  let clientClosed = false;
  page.on("response", (r) => {
    if (r.url().includes("/kayit-api/samples?") && r.status() === 200)
      snapshots++;
  });
  await page.routeWebSocket(/\/kayit-api\/stream\?/, (route) => {
    const server = route.connectToServer();
    opens++;
    const incoming: string[] = [];
    sessions.push(incoming);
    route.onClose(async () => {
      if (incoming === sessions[1]) clientClosed = true;
      await server.close();
    });
    socket = route;
    upstream = server;
    server.onMessage((msg) => {
      const id = JSON.parse(String(msg)).id;
      incoming.push(id);
      messages.push(id);
      route.send(msg);
      route.send(msg); // deliberately duplicate every frame to exercise idempotence
    });
  });
  const source = await page.request.get("/api/dashboards/uid/" + dashboard.uid);
  const { dashboard: copy } = await source.json();
  const uid = "kn-stream-" + Date.now();
  Object.assign(copy, { uid, id: null, title: uid, version: 0, refresh: "" });
  const save = await page.request.post("/api/dashboards/db", {
    data: { dashboard: copy, overwrite: false },
  });
  expect(save.ok()).toBeTruthy();
  try {
    await gotoDashboardPage({ uid });
    const state = page.getByTestId("live-state");
    await expect.poll(() => messages.length).toBeGreaterThanOrEqual(3);
    await expect(state).toContainText("WebSocket");
    const first = await state.getAttribute("data-id");
    const count = snapshots;
    await expect.poll(() => state.getAttribute("data-id")).not.toBe(first);
    expect(snapshots).toBe(count);
    // Playwright exposes each half of the intercepted socket independently.
    await Promise.all([
      socket!.close({ code: 1001, reason: "test" }),
      upstream!.close({ code: 1001, reason: "test" }),
    ]);
    await expect(state).toContainText("Koptu");
    await expect.poll(() => opens).toBeGreaterThan(1);
    await expect.poll(() => snapshots).toBeGreaterThan(count);
    await expect(state).toContainText("WebSocket");
    await expect
      .poll(() => new Set(sessions[1]).size)
      .toBeGreaterThanOrEqual(2);
    expect(opens).toBe(2);
    // Compare the actual displayed buffer to the database for that precise timestamp.
    const window = await state.evaluate((el) => ({ ...el.dataset }));
    const exact = await page.request.get(
      "/api/datasources/proxy/uid/kayit-api/samples?operation=register&from=" +
        window.from +
        "&to=" +
        window.to,
    );
    const { samples } = await exact.json();
    expect(samples.length).toBe(Number(window.count));
    await expect(state).not.toHaveAttribute("data-id", first!);
    await page.goto("/dashboards");
    await expect.poll(() => clientClosed).toBe(true);
    writeFileSync(
      "docs/evidence/07-stream.json",
      JSON.stringify(
        {
          dashboardRefresh: false,
          opens,
          snapshots,
          sessions,
          clientClosed,
          copiesPerFrame: 2,
          from: window.from,
          to: window.to,
          buffer: Number(window.count),
          database: samples.length,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await page.request.delete("/api/dashboards/uid/" + uid);
  }
});
test("Model votes react to a change in Grafana input without a prediction API", async ({
  page,
  gotoDashboardPage,
}) => {
  let slow = false;
  await page.route("**/proxy/uid/kayit-api/samples?*", (route) => {
    const url = new URL(route.request().url());
    const end = Math.floor(Number(url.searchParams.get("to")) / 5000) * 5000;
    const samples = Array.from({ length: 10 * 8 }, (_, i) => {
      const index = Math.floor(i / 8);
      return {
        id: "test-" + i,
        time: end - 5000 * (10 - index) + i,
        ms: slow && index >= 7 ? 400 + (i % 8) * 6 : 95 + (i % 8) * 4,
        status: 200,
        operation: "register",
      };
    });
    return route.fulfill({ json: { samples } });
  });
  const timeRange = { from: "now-45m", to: "now-42m" };
  await gotoDashboardPage({ ...dashboard, timeRange });
  const widget = page.getByTestId("kn-ai");
  await expect(widget).toContainText("sinyali yok");
  slow = true;
  await page.reload();
  await expect(widget).toContainText("yavaşlama olası");
});
