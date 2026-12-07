import { expect, it } from "vitest";
import { auditResearchEvidence } from "./evidence-audit";
import type { ResearchInput, ResearchResult } from "./types";
const input: ResearchInput = { instrument: { symbol: "TEST", name: "Test", currency: "USD", exchangeId: "nasdaq", countryCode: "US", assetClass: "equity" } };
const result = { providerId: "test", confidence: "high", evidence: [], limitations: [] } as unknown as ResearchResult;
it("requires low confidence for ungrounded educational answers", () => {
  expect(auditResearchEvidence(result, input).confidence).toBe("low");
});
it("rejects invented source labels and URLs even when the JSON schema is valid", () => {
  for (const source of ["TickerApp market data", "https://fabricated.invalid", "SEC EDGAR"]) {
    expect(() => auditResearchEvidence({ ...result, evidence: [{ source, claim: "Verified", relevance: "high" }] }, input)).toThrow("not supplied");
  }
});
it("accepts only the exact retrieved filing source", () => {
  const source = "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json";
  const facts = { provider: "SEC EDGAR" as const, retrievedAt: "2026-01-01", facts: [{ label: "Assets", value: 100, unit: "USD", periodEnd: "2025-12-31", filed: "2026-01-01", form: "10-K", sourceUrl: source }] };
  expect(auditResearchEvidence({ ...result, evidence: [{ source, claim: "Assets are supplied", relevance: "high" }] }, { ...input, fundamentals: facts }).evidence).toHaveLength(1);
});
