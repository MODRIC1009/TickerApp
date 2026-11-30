
import { describe, expect, it } from "vitest";

import type { ResearchInput } from "../types";

import {
  RESEARCH_PROMPT_VERSION,
  buildResearchPrompt,
} from "./research-prompt";

const instrument = {
  symbol: "AAPL",
  name: "Apple Inc.",
  exchangeId: "nasdaq",
  countryCode: "US",
  currency: "USD",
  assetClass: "equity" as const,
};

describe("buildResearchPrompt", () => {
  it("includes the research prompt version", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      `Research prompt version: ${RESEARCH_PROMPT_VERSION}`,
    );
  });

  it("includes instrument identity", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain('"symbol": "AAPL"');
    expect(prompt).toContain('"name": "Apple Inc."');
    expect(prompt).toContain('"exchange": "nasdaq"');
    expect(prompt).toContain('"country": "US"');
    expect(prompt).toContain('"currency": "USD"');
    expect(prompt).toContain('"assetClass": "equity"');
  });

  it("includes quote data when available", () => {
    const input: ResearchInput = {
      instrument,
      quote: {
        symbol: "AAPL",
        price: 200,
        change: 2,
        changePercent: 1,
        volume: 1_000_000,
        marketCap: 3_000_000_000_000,
        timestamp: "2026-09-06T00:00:00.000Z",
      },
    };

    const prompt = buildResearchPrompt(input);

    expect(prompt).toContain('"price": 200');
    expect(prompt).toContain('"change": 2');
    expect(prompt).toContain('"changePercent": 1');
    expect(prompt).toContain('"volume": 1000000');
    expect(prompt).toContain('"marketCap": 3000000000000');
    expect(prompt).toContain('"timestamp": "2026-09-06T00:00:00.000Z"');
  });

  it("explicitly identifies missing quote data", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain("No quote was supplied.");
    expect(prompt).toContain(
      "Never invent financial figures",
    );
  });

  it("includes financial metrics when available", () => {
    const prompt = buildResearchPrompt({
      instrument,
      metrics: {
        valuation: {
          priceToEarnings: 30,
        },
        profitability: {
          returnOnEquity: 1.5,
        },
        growth: {
          revenueGrowth: 0.12,
        },
        balanceSheet: {
          totalDebt: 10_000,
        },
        cashFlow: {
          freeCashFlow: 20_000,
        },
        technical: {
          rsi14: 55,
        },
        risk: {
          beta: 1.1,
        },
        ownership: {
          institutionalOwnership: 0.6,
        },
        earnings: {
          eps: 7,
        },
        relative: {
          sectorPercentile: 80,
        },
        factors: {
          quality: 85,
        },
      },
    });

    expect(prompt).toContain("FINANCIAL METRICS");
    expect(prompt).toContain('"priceToEarnings": 30');
    expect(prompt).toContain('"returnOnEquity": 1.5');
    expect(prompt).toContain('"revenueGrowth": 0.12');
    expect(prompt).toContain('"freeCashFlow": 20000');
  });

  it("explicitly identifies missing financial metrics", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "No structured financial-metrics object was supplied.",
    );
    expect(prompt).toContain(
      "Do not invent valuation or technical ratios.",
    );
  });

  it("includes a user research question", () => {
    const prompt = buildResearchPrompt({
      instrument,
      question: "Is the current valuation justified by growth?",
    });

    expect(prompt).toContain("USER QUESTION");
    expect(prompt).toContain(
      "Is the current valuation justified by growth?",
    );
  });

  it("uses a default research question when none is supplied", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "Provide a balanced research overview.",
    );
  });

  it("trims whitespace from the user question", () => {
    const prompt = buildResearchPrompt({
      instrument,
      question: "  Analyze the downside risks.  ",
    });

    expect(prompt).toContain("Analyze the downside risks.");
    expect(prompt).not.toContain(
      "  Analyze the downside risks.  ",
    );
  });

  it("includes all required analysis sections", () => {
    const prompt = buildResearchPrompt({ instrument });

    const requiredSections = [
      "ANALYSIS REQUIREMENTS",
      "bullCase",
      "bearCase",
      "catalysts",
      "risks",
      "Financial quality",
      "Valuation",
      "Risks and catalysts",
      "Data quality and limitations",
      "OUTPUT CONTRACT",
    ];

    for (const section of requiredSections) {
      expect(prompt).toContain(section);
    }
  });

  it("states the risk-aware research constraints", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "You are an evidence-based financial research analyst.",
    );
    expect(prompt).toContain(
      "Never invent financial figures",
    );
    expect(prompt).toContain(
      "A missing fact is unknown, not zero.",
    );
    expect(prompt).toContain(
      "Do not give guaranteed outcomes",
    );
    expect(prompt).toContain(
      "If the evidence does not support a company-specific claim",
    );
  });

  it("includes retrieved SEC fundamentals with source and reporting metadata", () => {
    const input: ResearchInput = {
      instrument,
      fundamentals: {
        provider: "SEC EDGAR",
        companyName: "Apple Inc.",
        cik: "0000320193",
        sourceUrl:
          "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json",
        retrievedAt: "2026-10-27T12:00:00.000Z",
        facts: [
          {
            label: "Revenue",
            value: 100_000_000_000,
            unit: "USD",
            periodStart: "2026-04-01",
            periodEnd: "2026-06-30",
            filed: "2026-07-30",
            form: "10-Q",
            sourceUrl:
              "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json",
          },
        ],
      },
    };

    const prompt = buildResearchPrompt(input);

    expect(prompt).toContain("RETRIEVED FINANCIAL FUNDAMENTALS");
    expect(prompt).toContain('"provider": "SEC EDGAR"');
    expect(prompt).toContain('"label": "Revenue"');
    expect(prompt).toContain('"value": 100000000000');
    expect(prompt).toContain('"unit": "USD"');
    expect(prompt).toContain('"periodStart": "2026-04-01"');
    expect(prompt).toContain('"periodEnd": "2026-06-30"');
    expect(prompt).toContain('"filed": "2026-07-30"');
    expect(prompt).toContain('"form": "10-Q"');
    expect(prompt).toContain(
      "https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json",
    );
  });

  it("explicitly identifies when SEC fundamentals were not supplied", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "No retrieved SEC fundamentals were supplied.",
    );
  });

  it("preserves SEC retrieval limitations", () => {
    const prompt = buildResearchPrompt({
      instrument,
      fundamentals: {
        provider: "SEC EDGAR",
        retrievedAt: "2026-10-27T12:00:00.000Z",
        facts: [],
        limitation: "No matching SEC ticker mapping was found.",
      },
    });

    expect(prompt).toContain("No matching SEC ticker mapping was found.");
    expect(prompt).toContain("SEC retrieval limitation:");
  });

  it("instructs the model not to invent evidence or source URLs", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "Never invent financial figures, reporting periods, valuation ratios, peer data, news, or citations.",
    );
    expect(prompt).toContain(
      "Do not invent a URL.",
    );
    expect(prompt).toContain(
      "The evidence array must contain only claims supported by the supplied quote, metrics, or retrieved fundamentals.",
    );
  });

  it("requires reporting periods and units for financial figures", () => {
    const prompt = buildResearchPrompt({ instrument });

    expect(prompt).toContain(
      "For every reported financial figure, state its unit and reporting period.",
    );
    expect(prompt).toContain(
      "Do not compare quarterly figures with annual figures as if they cover the same duration.",
    );
  });
});
