import { expect, it, vi } from "vitest";
import type { ResearchInput, ResearchResult } from "@tickerapp/ai";
import { cachedResearch } from "./research-cache";

const input: ResearchInput = { instrument: { symbol: "TEST", name: "Test", exchangeId: "test", countryCode: "US", currency: "USD", assetClass: "equity" }, question: "Explain risk" };
it("coalesces identical requests but separates different questions and evidence", async () => {
  const generate = vi.fn().mockResolvedValue({ thesis: "Test" } as ResearchResult);
  await Promise.all([cachedResearch("test", input, generate), cachedResearch("test", input, generate)]);
  expect(generate).toHaveBeenCalledTimes(1);
  await cachedResearch("test", { ...input, question: "Explain volatility" }, generate);
  await cachedResearch("test", { ...input, riskEvidence: { result: { score: 50 }, provenance: {} } }, generate);
  expect(generate).toHaveBeenCalledTimes(3);
});
it("does not cache failed generations", async () => {
  const generate = vi.fn().mockRejectedValueOnce(new Error("unavailable")).mockResolvedValue({ thesis: "Recovered" });
  await expect(cachedResearch("recovery", input, generate)).rejects.toThrow("unavailable");
  await expect(cachedResearch("recovery", input, generate)).resolves.toMatchObject({ thesis: "Recovered" });
});
