import { test, expect } from "@grafana/plugin-e2e";
const dashboard = { uid: "kayit-nabzi" };
const signature = "Developed by Arif Mert Şengel";
test("Live measures, keyboard navigation and pinning", async ({
  gotoDashboardPage,
  page,
}) => {
  await gotoDashboardPage(dashboard);
  const panel = page.getByTestId("kayit-panel");
  await expect(panel).toContainText(signature);
  const chart = panel.getByRole("slider");
  await expect(chart).toBeVisible();
  await expect(panel).toContainText("Eşik 300 ms");
  await chart.hover();
  await expect(panel.locator(".kn-pop")).toBeVisible();
  await chart.click();
  await page.mouse.move(0, 0);
  await expect(panel).toContainText("Seçili");
  await chart.press("Home");
  await expect(chart).toHaveAttribute("aria-valuenow", "1");
  await chart.press("ArrowRight");
  await expect(chart).toHaveAttribute("aria-valuenow", "2");
  await chart.press("Escape");
  await expect(panel).not.toContainText("Seçili");
});
test("Datasource health test", async ({ gotoDataSourceConfigPage, page }) => {
  const config = await gotoDataSourceConfigPage("kayit-api");
  await expect(page.getByText(signature)).toBeVisible();
  await config.saveAndTest({
    path: "/api/datasources/proxy/uid/kayit-api/health",
  });
  await expect(
    page.getByText("Kayıt API ve PostgreSQL bağlantısı başarılı."),
  ).toBeVisible();
  await page.screenshot({ path: "docs/evidence/04-source.png" });
});
test("Both editor parameters affect the result", async ({
  gotoPanelEditPage,
  page,
}) => {
  await gotoPanelEditPage({ dashboard, id: "1" });
  const panel = page.getByTestId("kayit-panel");
  await page.getByLabel("İşlem", { exact: true }).selectOption("search");
  await expect(panel).toContainText("Ders arama");
  await page.getByLabel("Zaman adımı", { exact: true }).selectOption("15");
  await expect(panel).toContainText("15 sn aralık");
  await page.screenshot({ path: "docs/evidence/05-editor.png" });
});
test("Empty range keeps the author visible", async ({
  gotoDashboardPage,
  page,
}) => {
  await gotoDashboardPage({
    ...dashboard,
    timeRange: { from: "now-3h", to: "now-2h" },
  });
  const panel = page.getByTestId("kayit-panel");
  await expect(panel).toContainText("Bu aralıkta ölçüm yok");
  await expect(panel).toContainText(signature);
});
test("Panel options change the warning line and cards", async ({
  gotoPanelEditPage,
  page,
}) => {
  await page.setViewportSize({ width: 1550, height: 1140 });
  const editor = await gotoPanelEditPage({ dashboard, id: "1" });
  const panel = page.getByTestId("kayit-panel");
  await expect(panel).toContainText("Toplam istek");
  const group = editor.getCustomOptions("Kayıt Nabzı");
  const limit = group.getNumberInput("Uyarı eşiği (ms)");
  await limit.fill("220", { timeout: 5000 });
  await limit.press("Tab");
  await expect(panel).toContainText("Eşik 220 ms");
  await group.getRadioGroup("Görünüm").check("Sade");
  await expect(panel).not.toContainText("Toplam istek");
  await expect(panel).toContainText(signature);
});
for (const kind of ["500", "503", "invalid", "timeout"]) {
  test("Recover from " + kind, async ({ gotoDashboardPage, page }) => {
    const endpoint = "**/proxy/uid/kayit-api/samples?*";
    await page.route(endpoint, async (route) => {
      if (kind === "timeout")
        await new Promise((resolve) => setTimeout(resolve, 7200));
      await route
        .fulfill({
          status: kind.startsWith("5") ? Number(kind) : 200,
          json: { unavailable: true },
        })
        .catch(() => {});
    });
    await gotoDashboardPage({
      ...dashboard,
      queryParams: new URLSearchParams({ refresh: "30s" }),
    });
    const panel = page.getByTestId("kayit-panel");
    await expect(panel).toContainText(
      kind.startsWith("5")
        ? "ulaşılamadı"
        : kind === "timeout"
          ? "zaman aşımına"
          : "Beklenmeyen JSON",
    );
    await expect(panel).toContainText(signature);
    await page.unroute(endpoint);
    await page.reload();
    await expect(panel.getByRole("slider")).toBeVisible();
  });
}
for (const [width, theme] of [
  [354, "light"],
  [934, "dark"],
] as const) {
  test(
    "Responsive panel at " + (width - 34) + "px",
    async ({ page, gotoDashboardPage }) => {
      await page.setViewportSize({ width, height: 930 });
      await gotoDashboardPage({
        ...dashboard,
        queryParams: new URLSearchParams({ theme, kiosk: "1" }),
      });
      const panel = page.getByTestId("kayit-panel");
      await expect(panel.getByRole("slider")).toBeVisible();
      await expect(panel).toContainText(signature);
      const size = await panel.evaluate((el) => [
        el.clientWidth,
        el.scrollWidth,
        el.clientHeight,
        el.scrollHeight,
      ]);
      console.log("Panel dimensions", size);
      expect(size[0]).toBe(size[1]);
      expect(size[2]).toBe(size[3]);
      await panel.screenshot({ path: "docs/evidence/panel-" + theme + ".png" });
    },
  );
}

test("Saved panel settings survive dashboard reload", async ({
  page,
  gotoDashboardPage,
}) => {
  // Test on a disposable copy. Do not overwrite the student's dashboard.
  const source = await page.request.get("/api/dashboards/uid/" + dashboard.uid);
  const { dashboard: copy } = await source.json();
  const uid = "kn-check-" + Date.now();
  Object.assign(copy, { uid, id: null, title: uid, version: 0 });
  copy.panels[0].options = { limit: 221, mode: "simple" };
  const save = await page.request.post("/api/dashboards/db", {
    data: { dashboard: copy, overwrite: false },
  });
  expect(save.ok()).toBeTruthy();
  try {
    await gotoDashboardPage({ uid });
    const panel = page.getByTestId("kayit-panel");
    await expect(panel).toContainText("Eşik 221 ms");
    await page.reload();
    await expect(panel).toContainText("Eşik 221 ms");
    await expect(panel).not.toContainText("Toplam istek");
    await expect(panel).toContainText(signature);
  } finally {
    const clean = await page.request.delete("/api/dashboards/uid/" + uid);
    expect(clean.ok()).toBeTruthy();
  }
});
