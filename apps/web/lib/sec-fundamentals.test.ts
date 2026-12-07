import { afterEach, expect, it, vi } from "vitest";
vi.mock("./request-budget", () => ({ consumeRequestBudget: async () => true }));
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
const observation = { val: 100, start: "2025-10-01", end: "2025-12-31", filed: "2026-02-01", form: "10-K" };
function mockFacts(facts: unknown, cik = 320193) {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ "0": { cik_str: 320193, ticker: "AAPL", title: "Apple" } })).mockResolvedValueOnce(Response.json({ cik, entityName: "Apple", facts: { "us-gaap": facts } }));
  vi.stubGlobal("fetch", fetcher); return fetcher;
}
it("selects the latest period across alternative accounting tags and carries exact units/dates", async () => {
  mockFacts({ RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [{ ...observation, end: "2024-12-31", start: "2024-10-01" }] } }, Revenues: { units: { USD: [observation] } } });
  const { getSecFundamentals } = await import("./sec-fundamentals");
  const result = await getSecFundamentals("AAPL", "test test@example.com");
  expect(result.facts[0]).toMatchObject({ value: 100, unit: "USD", periodEnd: "2025-12-31", filed: "2026-02-01" });
  expect(result.sourceUrl).toContain("CIK0000320193.json");
});
it("rejects mismatched issuer identity rather than grounding the wrong company", async () => {
  mockFacts({ Revenues: { units: { USD: [observation] } } }, 999);
  const { getSecFundamentals } = await import("./sec-fundamentals");
  const result = await getSecFundamentals("AAPL", "test test@example.com");
  expect(result.facts).toEqual([]); expect(result.limitation).toContain("identity");
});
it("rejects future, malformed and backwards periods", async () => {
  mockFacts({ Revenues: { units: { USD: [{ ...observation, filed: "2099-01-01" }, { ...observation, end: "2025-02-30" }, { ...observation, start: "2026-01-01" }] } } });
  const { getSecFundamentals } = await import("./sec-fundamentals");
  expect((await getSecFundamentals("AAPL", "test test@example.com")).facts).toEqual([]);
});
it("coalesces concurrent requests and never fetches without an identifying user agent", async () => {
  const fetcher = mockFacts({ Revenues: { units: { USD: [observation] } } });
  const { getSecFundamentals } = await import("./sec-fundamentals");
  expect((await getSecFundamentals("AAPL", undefined)).facts).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
  await Promise.all([getSecFundamentals("AAPL", "test test@example.com"), getSecFundamentals("AAPL", "test test@example.com")]);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
