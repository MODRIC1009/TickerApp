import { test, expect } from "@playwright/test";

test("a directory listing with no quote can still show evidence", async ({
  page,
}) => {
  await page.route("**/api/lab?*", (route) =>
    route.fulfill({
      json: {
        symbol: "AA:XNYS",
        name: "Alcoa Corporation",
        currency: "USD",
        sample: true,
        bars: [],
        cik: "0000000001",
        facts: ["Total assets", "Total liabilities"].map((label, i) => ({
          label,
          value: i ? 40 : 100,
          form: "10-K",
          periodEnd: "2025-12-31",
          filed: "2026-02-10",
          unit: "USD",
          sourceUrl: "https://data.sec.gov/",
        })),
      },
    }),
  );
  await page.route("**/api/lab/filing", (route) =>
    route.fulfill({
      json: {
        form: "10-K",
        filed: "2026-02-10",
        url: "https://www.sec.gov/",
        passages: [{ passage: 2, text: "Supply chain evidence fixture" }],
      },
    }),
  );
  await page.goto("/lab?symbol=AA%3AXNYS");
  await page.getByText("Compare stocks", { exact: true }).click();
  await expect(page.getByText("40.0%", { exact: true })).toBeVisible();
  await page.getByText(/2 filing facts/).click();
  await page.getByLabel("Topic").fill("supply chain");
  await page.getByText("Find evidence").click();
  await expect(page.getByText(/Supply chain evidence fixture/)).toBeVisible();
  await expect(page.getByText(/Target weights/)).toHaveCount(0);
});
