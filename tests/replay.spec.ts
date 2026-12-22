import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

type Run = { id: string; actual: string; predicted: string };
type Results = { knn: { runs: Run[] }; baseline: { runs: Run[] } };
test("Four offline replays match all 56 published model, threshold and label decisions", async ({
  page,
}) => {
  const results: Results & { stress: Results } = JSON.parse(
    readFileSync("research/results.json", "utf8"),
  );
  await page.goto(pathToFileURL("research/replay.html").href);
  await expect(page.getByRole("button")).toHaveCount(4);
  for (const [i, id] of ["1-8", "2-8", "4-0", "5-0"].entries()) {
    await page.getByRole("button").nth(i).click();
    const set = i < 2 ? results : results.stress;
    const model = set.knn.runs.find((r) => r.id === id)!;
    const rule = set.baseline.runs.find((r) => r.id === id)!;
    const output = await page.evaluate(() => {
      const slider = document.querySelector("input")!;
      const read = (id: string) => document.getElementById(id)!.textContent!;
      return Array.from({ length: 14 }, (_, j) => {
        slider.value = String(j);
        slider.dispatchEvent(new Event("input"));
        return [
          Number(read("vote").startsWith("Alarm")),
          Number(read("rule") === "Alarm"),
          Number(read("label") === "Kalıcı"),
        ];
      });
    });
    for (const [index, expected] of [
      model.predicted,
      rule.predicted,
      model.actual,
    ].entries())
      expect(output.map((row) => row[index]).join("")).toBe(expected);
  }
});
