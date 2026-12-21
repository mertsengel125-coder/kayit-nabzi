import { defineConfig } from "@playwright/test";
import type { PluginOptions } from "@grafana/plugin-e2e";
import { dirname } from "node:path";
import { loadEnvFile } from "node:process";
loadEnvFile();
process.env.GRAFANA_ADMIN_PASSWORD = process.env.GF_PASSWORD;
export default defineConfig<PluginOptions>({
  testDir: "tests",
  workers: 1,
  reporter: "list",
  timeout: 40000,
  expect: { timeout: 12000 },
  use: {
    baseURL: "http://127.0.0.1:" + (process.env.GRAFANA_PORT || 3233),
    viewport: { width: 1420, height: 900 },
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "auth",
      testDir: dirname(require.resolve("@grafana/plugin-e2e")) + "/auth",
      testMatch: [/.*\.js/],
    },
    {
      name: "chromium",
      testMatch: /.*\.spec\.ts$/,
      dependencies: ["auth"],
      use: { storageState: "playwright/.auth/admin.json" },
    },
  ],
});
