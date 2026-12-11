import { expect, test } from "@playwright/test";

test("identity lookup recovers from an outage and preserves ambiguous matches", async ({ page }) => {
  let available = false;
  await page.route("**/api/market-data/verify", async route => {
    expect(route.request().postDataJSON()).toEqual({ ticker: "AAPL", mic: "XNGS", currency: "USD" });
    await route.fulfill({ status: available ? 200 : 503, contentType: "application/json", body: JSON.stringify(available ? {
      query: { ticker: "AAPL", mic: "XNGS", currency: "USD" }, status: "ambiguous", checkedAt: "2026-12-07T00:00:00Z", matches: [
        { figi: "BBG000B9Y5X2", name: "APPLE INC", ticker: "AAPL", exchangeCode: "UW", securityType: "Common Stock" },
        { figi: "BBG000B9XRY4", name: "APPLE INC", ticker: "AAPL", exchangeCode: "US", securityType: "Common Stock" },
      ],
    } : { error: "Identity verification is busy. Retry in one minute." }) });
  });
  await page.goto("/markets");
  const verifier = page.getByRole("region", { name: "Verify a worldwide listing" });
  await page.getByRole("button", { name: "Verify identity" }).click();
  await expect(verifier.getByRole("alert")).toContainText("Identity verification is busy");
  await expect(page.getByLabel("Exchange MIC")).toHaveValue("XNGS");
  available = true;
  await page.getByRole("button", { name: "Verify identity" }).click();
  await expect(verifier.getByRole("status")).toContainText("identity remains ambiguous");
  await expect(verifier.getByRole("status")).toContainText("BBG000B9Y5X2");
  await expect(verifier.getByRole("status")).toContainText("BBG000B9XRY4");
  await page.getByRole("button", { name: "Choose FIGI BBG000B9XRY4" }).click();
  await expect(page.getByRole("region", { name: "Saved listing choice" })).toContainText("BBG000B9XRY4");
  await page.reload();
  await expect(page.getByRole("region", { name: "Saved listing choice" })).toContainText("does not establish the primary listing");
  await page.getByRole("button", { name: "Clear listing choice" }).click();
  await expect(page.getByRole("region", { name: "Saved listing choice" })).toHaveCount(0);
});
