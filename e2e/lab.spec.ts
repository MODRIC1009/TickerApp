import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("compare sample equities, inspect scenarios, export and restore a watchlist", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/lab");
  await page.getByRole("button", { name: "Save list" }).click();
  await page.getByRole("button", { name: "Compare stocks" }).click();
  await expect(page.getByText("Comparison updated.")).toBeVisible({
    timeout: 25000,
  });
  await expect(
    page.getByText("Target weights", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Allocation" })
    .selectOption("Risk parity");
  await page.getByText(/AAPL · Stock drawdown experiment/).click();
  await expect(
    page
      .locator("details[open]")
      .getByText(/Illustration using synthetic prices/),
  ).toBeVisible();
  await page.getByText("Correlation heatmap & efficient frontier").click();
  await page.getByText("Robustness to trading costs").click();
  await page.getByText("Model card ·", { exact: false }).click();
  await page.getByLabel("Market region").selectOption("Japan");
  await expect(page.getByText("XGBoost d2", { exact: true })).toBeVisible();
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  const download = page.waitForEvent("download");
  await page.getByText("Export study CSV").click();
  expect((await download).suggestedFilename()).toBe("tickerapp-study.csv");
  await page.setViewportSize({ width: 375, height: 780 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.goto("/lab?symbol=NVDA");
  await expect(page.getByLabel("Watchlist")).toHaveValue("NVDA, AAPL, MSFT");
});
