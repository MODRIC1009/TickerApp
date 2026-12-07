import { AIError } from "./errors";
import type { ResearchInput, ResearchResult } from "./types";

/** A citation must refer to evidence actually supplied by the server. This is
 * a source-integrity gate, not a claim that generated prose is fact-checked. */
export function auditResearchEvidence(result: ResearchResult, input: ResearchInput): ResearchResult {
  const allowed = new Set<string>();
  if (input.quote || input.metrics) {
    allowed.add("TickerApp supplied market data"); allowed.add("TickerApp market data");
  }
  if (input.riskEvidence) allowed.add("TickerApp calculated risk");
  for (const fact of input.fundamentals?.facts ?? []) allowed.add(fact.sourceUrl);
  if (result.evidence.some(item => !allowed.has(item.source))) {
    throw new AIError("provider_error", "AI research evidence cites a source that was not supplied. Use only the supplied source labels or an empty evidence array.", { providerId: result.providerId });
  }
  return { ...result, confidence: allowed.size ? result.confidence : "low", limitations: [...new Set([...result.limitations, ...(allowed.size ? [] : ["No verified financial evidence was supplied. This answer explains concepts and cannot establish current company conditions."])])] };
}
