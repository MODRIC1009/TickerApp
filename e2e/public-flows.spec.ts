import { expect, test } from "@playwright/test";

test("directory opens a stock and runs the strategy engine", async ({ page }) => {
  await page.goto("/markets");
  await expect(page.getByRole("note")).toContainText("sample data");
  await page.getByRole("textbox", { name: "Search global directory" }).fill("AAPL");
  await page.getByRole("link", { name: "AAPL", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Apple Inc." })).toBeVisible();
  await page.getByRole("button", { name: "Run backtest" }).click();
  await expect(page.getByText("Simulation output", { exact: true })).toBeVisible();
});

test("private holdings survive reload and analyze through the API", async ({ page }) => {
  await page.goto("/portfolio");
  await page.getByRole("textbox", { name: "Holding ticker" }).fill("AAPL");
  await page.getByRole("spinbutton", { name: "Holding quantity" }).fill("2");
  await page.getByRole("spinbutton", { name: "Average cost", exact: true }).fill("200");
  await page.getByRole("button", { name: "Add holding" }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: "AAPL", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Analyze portfolio" }).click();
  await expect(page.getByRole("cell", { name: "$464.90", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Portfolio risk & diversification" })).toBeVisible();
  await expect(page.getByText("Annualized volatility", { exact: true })).toBeVisible();
  await expect(page.getByText("Effective holdings", { exact: true })).toBeVisible();
});

test("blocked external chart has an explicit fallback, not an endless blank panel", async ({ page }) => {
  await page.route("https://s3.tradingview.com/**", route => route.abort());
  await page.goto("/charts");
  await expect(page.getByRole("button", { name: "Retry chart" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View chart on TradingView" })).toHaveAttribute("href", /tradingview.com/);
});
