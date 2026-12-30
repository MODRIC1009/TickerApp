import { NextRequest } from "next/server";

import {
  validateResearchRequest,
  type ResearchResult,
} from "@tickerapp/ai";

import { aiContainer } from "../../../../lib/ai-container";
import { aiErrorResponse } from "../../../../lib/ai-api";
import { getMarketDataService } from "../../../../lib/market-data";
import { getSecurityDirectory } from "@/lib/security-directory";

import { getSecFundamentals } from "../../../../lib/sec-fundamentals";
import { guardClient, guardCapacity } from "../../../../lib/request-guard";
import { getRiskAnalysis } from "../../../../lib/risk-service";
import { cachedResearch } from "../../../../lib/research-cache";
import { BodyLimitError, readBoundedJson } from "@/lib/bounded-json";

export const maxDuration = 120;

function buildResearchAnswer(
  result: ResearchResult,
): string {
  const sections = [
    `## Research Thesis\n${result.thesis}`,
    `## Bull Case\n${result.bullCase.map((point) => `- ${point}`).join("\n")}`,
    `## Bear Case\n${result.bearCase.map((point) => `- ${point}`).join("\n")}`,
    `## Catalysts\n${result.catalysts.map((point) => `- ${point}`).join("\n")}`,
    `## Key Risks\n${result.risks.map((point) => `- ${point}`).join("\n")}`,
    ...result.sections.map(
      (section) =>
        `## ${section.title}\n${section.summary}\n${section.keyPoints
          .map((point) => `- ${point}`)
          .join("\n")}`,
    ),
    `## Confidence\n${result.confidence}`,
  ];

  if (result.limitations.length > 0) {
    sections.push(
      `## Limitations\n${result.limitations
        .map((item) => `- ${item}`)
        .join("\n")}`,
    );
  }

  return sections.join("\n\n");
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const ingress = await guardClient(request, "ai-research", 4);
    if (ingress) return ingress;
    let body: unknown;
    try { body = await readBoundedJson(request, 32_768); } catch (error) {
      return Response.json({ error: error instanceof BodyLimitError ? "Research request is too large." : "Invalid JSON request." }, { status: error instanceof BodyLimitError ? 413 : 400 });
    }
    const researchInput = validateResearchRequest(body);
    const capacity = await guardCapacity("ai-research", 10);
    if (capacity) return capacity;

    const isDemo = aiContainer.researchEngine.getDefaultProvider().id === "demo-ai";
    if (!isDemo) {
      // Never promote browser-supplied figures into verified market evidence.
      researchInput.quote = undefined;
      researchInput.metrics = undefined;
      const symbol = researchInput.instrument.symbol.trim().toUpperCase();
      const canonical = process.env.SECURITY_DIRECTORY_PROVIDER === "twelve-data" && symbol.includes(":")
        ? (await getSecurityDirectory()).instruments.find(item => item.symbol.toUpperCase() === symbol)
        : await getMarketDataService().getInstrument(symbol);
      if (!canonical) return Response.json({ error: "Research security could not be verified." }, { status: 404 });
      researchInput.instrument = canonical;
    }

    // Start independent retrieval before waiting for quote enrichment.
    const fundamentalsPromise = (process.env.PUBLIC_DEMO_MODE !== "1" || process.env.SEC_RESEARCH_ENABLED === "1") && researchInput.instrument.countryCode.toUpperCase() === "US"
      ? getSecFundamentals(researchInput.instrument.symbol.split(":")[0], process.env.SEC_USER_AGENT)
      : Promise.resolve({ facts: [], retrievedAt: new Date().toISOString(), limitation: process.env.PUBLIC_DEMO_MODE === "1" ? (isDemo ? "Public demo: research is a template demonstration, not a live AI answer. No external financial sources were retrieved." : "Sample-data mode: no live market data or external financial sources were retrieved. Explain concepts only; do not treat sample figures as evidence about the real company.") : "SEC enrichment is not enabled for this non-US listing; no issuer identity match has been verified." });

    let quoteLimitation: string | undefined;
    const skipMarket = !isDemo && process.env.PUBLIC_DEMO_MODE === "1";
    const riskPromise = skipMarket ? undefined : getRiskAnalysis(researchInput.instrument.symbol).catch(() => undefined);

    if (!skipMarket && !researchInput.quote) {
      try {
        const marketDataService =
          getMarketDataService();

        const quote = await marketDataService.getQuote(
          researchInput.instrument.symbol,
        );

        if (quote) {
          researchInput.quote = quote;

          if (
            marketDataService.getDefaultProvider().id ===
            "demo"
          ) {
            quoteLimitation =
              "The market quote comes from the demo provider and is illustrative, not a live market price.";
          }
        } else {
          quoteLimitation =
            "A market quote was unavailable. Current price and price-change information could not be verified.";
        }
      } catch {
        quoteLimitation =
          "The market-data service could not retrieve a quote. Current price and price-change information could not be verified.";
      }
    }

    const secResult: Awaited<ReturnType<typeof getSecFundamentals>> = await fundamentalsPromise;
    researchInput.riskEvidence = await riskPromise;
    if (!isDemo && process.env.PUBLIC_DEMO_MODE === "1") {
      // Do not send synthetic prices or risk scores as evidence to a real model.
      researchInput.quote = undefined;
      researchInput.metrics = undefined;
      researchInput.riskEvidence = undefined;
      quoteLimitation = "Live quotes and calculated market risk are unavailable in sample-data mode. Any supplied SEC facts refer to their stated reporting periods; this answer does not evaluate current trading conditions.";
    }

    researchInput.fundamentals = {
      provider: "SEC EDGAR",
      ...secResult,
    };

    const provider = aiContainer.researchEngine.getDefaultProvider();
    const result: ResearchResult = await cachedResearch(`${provider.id}:${provider.model}`, researchInput,
      () => aiContainer.researchEngine.research(researchInput));

    const additionalLimitations = [
      quoteLimitation,
      secResult.limitation,
      ...(!researchInput.riskEvidence ? ["Calculated market risk was unavailable; numerical risk claims could not be verified."] : []),
    ].filter(
      (item): item is string =>
        Boolean(item?.trim()),
    );

    const finalResult: ResearchResult = {
      ...result,
      limitations: [
        ...new Set([
          ...result.limitations,
          ...additionalLimitations,
        ]),
      ],
    };

    const verifiedFacts = secResult.facts.map(fact => `${fact.label}: ${fact.value.toLocaleString("en-US")} ${fact.unit}; period ${fact.periodStart ? `${fact.periodStart} to ` : "ending "}${fact.periodEnd}; filed ${fact.filed} (${fact.form}).`);

    const sources = finalResult.evidence.map(
      (item) => ({
        title: item.claim,
        ...(isHttpUrl(item.source) && item.source === secResult.sourceUrl
          ? { url: item.source }
          : {}),
      }),
    );

    if (
      secResult.sourceUrl &&
      secResult.facts.length > 0 &&
      !sources.some(
        (source) =>
          source.url === secResult.sourceUrl,
      )
    ) {
      sources.push({
        title: "SEC EDGAR company facts",
        url: secResult.sourceUrl,
      });
    }

    return Response.json({
      data: finalResult,
      answer: [...(verifiedFacts.length ? ["## Retrieved filing facts (server-verified)", ...verifiedFacts.map(fact => `- ${fact}`)] : []), buildResearchAnswer(finalResult)].join("\n\n"),
      verifiedFacts: secResult.facts,
      summary: finalResult.thesis,
      sources,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return aiErrorResponse(
      error,
      "AI research failed.",
    );
  }
}
