import { chromium } from "@playwright/test";
import { loadEnvFile } from "node:process";
import assert from "node:assert/strict";
loadEnvFile();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1480, height: 900 },
  });
  page.on("pageerror", (e) => console.error(e.message.slice(0, 180)));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
  });
  const base = "http://127.0.0.1:8088";
  await page.goto(base + "/login/");
  await page.locator("#username").fill("admin");
  await page.locator("#password").fill(process.env.SS_PASSWORD);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.includes("/login")),
    page.locator('[type="submit"]').first().click(),
  ]);
  await page.goto(base + "/explore/?slice_id=1");
  const chart = page.getByTestId("kn-superset");
  await chart.waitFor({ timeout: 10000 }).catch(() => {});
  console.log((await page.locator("body").innerText()).slice(-1300));
  await page.screenshot({ path: "docs/evidence/09-explore.png" });
  assert.match(await chart.innerText({ timeout: 1200 }), /Ders kaydı/);
  assert.match(await chart.innerText(), /Ders arama/);
  await page
    .getByText(/View all charts/i)
    .first()
    .click({ timeout: 5000 });
  await page.getByText("Select a visualization type").waitFor();
  const picker = page.locator(".ant-modal-content").last();
  await picker
    .getByText("Arif Mert Şengel", { exact: true })
    .first()
    .waitFor({ timeout: 5000 });
  console.log((await page.locator("body").innerText()).slice(-800));
  // Wait for the dialog transition before capturing evidence of the chart name.
  await picker.getByText("Arif Mert Şengel", { exact: true }).first().hover();
  await picker.evaluate(async (el) => {
    const animations =
      el.closest(".ant-modal")?.getAnimations({ subtree: true }) ?? [];
    await Promise.allSettled(
      animations
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished),
    );
  });
  await page.screenshot({
    path: "docs/evidence/09-picker.png",
    animations: "disabled",
  });
} finally {
  await browser.close();
}
