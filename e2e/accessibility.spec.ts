import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["/", "/markets", "/stocks/AAPL", "/portfolio", "/research", "/charts", "/methodology", "/privacy", "/lab"]) {
  test(`WCAG A/AA scan of ${path}`, async ({ page }) => {
    await page.route("https://s3.tradingview.com/**", route => route.abort());
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(scan.violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
  });
}

test("keyboard users can skip navigation and reach the holdings form", async ({ page }) => {
  await page.goto("/portfolio");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await skip.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "Holding ticker" })).toBeFocused();
});
