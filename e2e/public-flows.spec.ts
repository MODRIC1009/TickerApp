import { expect, test } from "@playwright/test";

test("chart renderer retains its external origin and cannot read portfolio storage", async ({ page }) => {
  await page.route("https://s3.tradingview.com/**", route => route.fulfill({ contentType: "application/javascript", body: "const frame=document.createElement('iframe');frame.src='https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=en';document.querySelector('.tradingview-widget-container').append(frame);" }));
  await page.route("https://www.tradingview-widget.com/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><html><body><h1>External chart renderer</h1></body></html>" }));
  await page.goto("/charts");
  const chart = page.frameLocator('iframe[src^="https://www.tradingview-widget.com/"]');
  await expect(chart.getByRole("heading", { name: "External chart renderer" })).toBeVisible();
  const frame = page.frames().find(frame => frame.url().startsWith("https://www.tradingview-widget.com/"));
  expect(await frame?.evaluate(() => { try { void parent.localStorage; return false; } catch { return true; } })).toBe(true);
});

test("partial portfolio totals never imply full holding coverage", async ({ page }) => {
  await page.goto("/portfolio");
  for (const symbol of ["AAPL", "ZZZZNOTREAL"]) {
    await page.getByRole("textbox", { name: "Holding ticker" }).fill(symbol);
    await page.getByRole("spinbutton", { name: "Holding quantity" }).fill("1");
    await page.getByRole("spinbutton", { name: "Average cost", exact: true }).fill("200");
    await page.getByRole("button", { name: "Add holding" }).click();
  }
  await page.getByRole("button", { name: "Analyze portfolio" }).click();
  await expect(page.getByRole("status")).toContainText("1 of 2 holdings priced");
  await expect(page.getByRole("status")).toContainText("Partial valuation");
  await expect(page.getByText("USD partial subtotal", { exact: true })).toBeVisible();
  await expect(page.getByText("Risk coverage among priced USD holdings", { exact: false })).toBeVisible();
});

test("CSP blocks injected scripts while application controls work", async ({ page }) => {
  const response = await page.goto("/portfolio");
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).not.toContain("'unsafe-eval'");
  await page.evaluate(() => { const image = document.createElement("img"); image.setAttribute("onerror", "window.__injected = true"); image.src = "/missing-csp-test.png"; document.body.append(image); });
  await page.waitForFunction(() => [...document.images].some(image => image.src.endsWith("missing-csp-test.png") && image.complete));
  expect(await page.evaluate(() => "__injected" in window)).toBe(false);
  await expect(page.getByRole("textbox", { name: "Holding ticker" })).toBeEnabled();
  const next = await page.request.get("/privacy");
  expect(next.headers()["content-security-policy"]).not.toBe(policy);
  await page.getByRole("link", { name: "Privacy and data handling", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Privacy and data handling" })).toBeVisible();
});

test("directory opens a stock and runs the strategy engine", async ({ page }) => {
  await page.goto("/markets");
  await expect(page.getByText("Sample equity data", { exact: true })).toBeVisible();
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
  const isolated = page.getByTitle("Isolated TradingView chart for NASDAQ:AAPL");
  await expect(isolated).toHaveAttribute("sandbox", "allow-scripts allow-popups");
  const frame = await isolated.elementHandle().then(handle => handle?.contentFrame());
  expect(await frame?.evaluate(() => { try { void parent.localStorage; return false; } catch { return true; } })).toBe(true);
  await expect(page.getByRole("button", { name: "Retry chart" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View chart on TradingView" })).toHaveAttribute("href", /tradingview.com/);
});

test("AI outage is recoverable without losing the user's question", async ({ page }) => {
  let fail = true;
  await page.route("**/api/ai/research", route => fail
    ? route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Research is busy. Please retry in a minute." }) })
    : route.continue());
  await page.goto("/research");
  await page.getByRole("button", { name: "Research security", exact: true }).click();
  const question = page.getByRole("textbox", { name: "Research question" });
  await question.fill("Explain diversification");
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByText("Research is busy. Please retry in a minute.", { exact: true })).toBeVisible();
  await expect(question).toHaveValue("Explain diversification");
  fail = false;
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByText("Research response", { exact: true })).toBeVisible();
});

test("mobile portfolio remains usable and same-currency reporting needs no external FX", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/portfolio");
  await page.getByRole("textbox", { name: "Holding ticker" }).fill("AAPL");
  await page.getByRole("spinbutton", { name: "Holding quantity" }).fill("1");
  await page.getByRole("spinbutton", { name: "Average cost", exact: true }).fill("200");
  await page.getByRole("button", { name: "Add holding" }).click();
  await page.getByRole("combobox", { name: "Reporting currency" }).selectOption("USD");
  await page.getByRole("button", { name: "Analyze portfolio" }).click();
  const converted = page.getByRole("region", { name: "Converted portfolio valuation" });
  await expect(converted).toContainText("$232.45");
  await expect(converted).toContainText("illustrative totals");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
