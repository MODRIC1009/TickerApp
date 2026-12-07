import { consumeRequestBudget } from "./request-budget";

export interface SecReportedFact {
  label: string;
  value: number;
  unit: string;
  periodStart?: string;
  periodEnd: string;
  filed: string;
  form: string;
  sourceUrl: string;
}

export interface SecFundamentalsResult {
  companyName?: string;
  cik?: string;
  sourceUrl?: string;
  retrievedAt: string;
  facts: SecReportedFact[];
  limitation?: string;
}

interface SecTickerRecord {
  cik_str: number;
  ticker: string;
  title: string;
}

interface SecFactObservation {
  val: number;
  end?: string;
  start?: string;
  filed: string;
  form: string;
  accn?: string;
  frame?: string;
}

interface SecCompanyFacts {
  cik: number;
  entityName: string;
  facts?: {
    "us-gaap"?: Record<
      string,
      {
        label?: string;
        units?: Record<string, SecFactObservation[]>;
      }
    >;
  };
}

const SEC_TICKERS_URL =
  "https://www.sec.gov/files/company_tickers.json";

const SEC_FACTS_BASE_URL =
  "https://data.sec.gov/api/xbrl/companyfacts/CIK";

const TICKER_CACHE_TTL_MS =
  24 * 60 * 60 * 1000;

const FACTS_CACHE_TTL_MS =
  15 * 60 * 1000;

let tickerCache:
  | {
      loadedAt: number;
      records: SecTickerRecord[];
    }
  | undefined;

const factsCache = new Map<
  string,
  {
    loadedAt: number;
    result: SecFundamentalsResult;
  }
>();

function unavailable(
  limitation: string,
): SecFundamentalsResult {
  return {
    retrievedAt: new Date().toISOString(),
    facts: [],
    limitation,
  };
}

async function fetchJson<T>(
  url: string,
  userAgent: string,
): Promise<T> {
  if (!await consumeRequestBudget("sec-http", 2, 1000)) throw new Error("SEC fair-access request budget is busy. Retry shortly.");
  const response = await fetch(url, {
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) {
    throw new Error(
      `SEC request failed with HTTP ${response.status}.`,
    );
  }

  return (await response.json()) as T;
}

async function getTickerRecords(
  userAgent: string,
): Promise<SecTickerRecord[]> {
  if (
    tickerCache &&
    Date.now() - tickerCache.loadedAt <
      TICKER_CACHE_TTL_MS
  ) {
    return tickerCache.records;
  }

  const payload = await fetchJson<
    Record<string, SecTickerRecord>
  >(SEC_TICKERS_URL, userAgent);

  const records = Object.values(payload);

  tickerCache = {
    loadedAt: Date.now(),
    records,
  };

  return records;
}

function normalizeTicker(value: string): string {
  return value.trim().toUpperCase();
}

function observationDurationDays(
  observation: SecFactObservation,
): number | null {
  if (!observation.start || !observation.end) {
    return null;
  }

  const start = Date.parse(
    `${observation.start}T00:00:00Z`,
  );
  const end = Date.parse(
    `${observation.end}T00:00:00Z`,
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start
  ) {
    return null;
  }

  return Math.round(
    (end - start) / 86_400_000,
  );
}

function selectLatestFact(
  observations: SecFactObservation[],
  instant: boolean,
): SecFactObservation | undefined {
  const validDate = (value: string | undefined) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
  const valid = observations.filter(
    (observation) =>
      Number.isFinite(observation.val) &&
      Boolean(observation.end) &&
      Boolean(observation.filed) &&
      validDate(observation.end) && validDate(observation.filed) &&
      observation.end! <= observation.filed && Date.parse(observation.filed) <= Date.now() &&
      (!observation.start || (validDate(observation.start) && observation.start <= observation.end!)) &&
      ["10-K", "10-Q", "20-F", "40-F"].includes(
        observation.form,
      ) &&
      (instant
        ? !observation.start
        : Boolean(observation.start)),
  );

  if (valid.length === 0) {
    return undefined;
  }

  // Select the latest reporting period before preferring a duration. A later
  // filing can restate older facts; it must not replace the current period.
  const latestEnd = valid.reduce((latest, item) => (item.end ?? "") > latest ? item.end! : latest, "");
  let candidates = valid.filter(item => item.end === latestEnd);

  if (!instant) {
    const quarterly = candidates.filter((observation) => {
      const days = observationDurationDays(observation);
      return days !== null && days >= 60 && days <= 120;
    });

    if (quarterly.length > 0) {
      candidates = quarterly;
    } else {
      const annual = candidates.filter((observation) => {
        const days = observationDurationDays(observation);
        return days !== null && days >= 300 && days <= 400;
      });

      if (annual.length > 0) {
        candidates = annual;
      }
    }
  }

  return candidates.sort((a, b) => {
    const filedComparison =
      b.filed.localeCompare(a.filed);

    if (filedComparison !== 0) {
      return filedComparison;
    }

    return (b.end ?? "").localeCompare(a.end ?? "");
  })[0];
}

function findFact(
  companyFacts: SecCompanyFacts,
  tags: string[],
  unitCandidates: string[],
  label: string,
  sourceUrl: string,
  instant = false,
): SecReportedFact | undefined {
  const usGaap = companyFacts.facts?.["us-gaap"];

  if (!usGaap) {
    return undefined;
  }

  const candidates: SecReportedFact[] = [];
  for (const tag of tags) {
    const definition = usGaap[tag];

    if (!definition?.units) {
      continue;
    }

    for (const unit of unitCandidates) {
      const observations = definition.units[unit];

      if (!observations) {
        continue;
      }

      const observation = selectLatestFact(
        observations,
        instant,
      );

      if (!observation || !observation.end) {
        continue;
      }

      candidates.push({
        label,
        value: observation.val,
        unit,
        ...(observation.start
          ? { periodStart: observation.start }
          : {}),
        periodEnd: observation.end,
        filed: observation.filed,
        form: observation.form,
        sourceUrl,
      });
    }
  }

  return candidates.sort((a, b) => b.periodEnd.localeCompare(a.periodEnd) || b.filed.localeCompare(a.filed))[0];
}

async function fetchSecFundamentals(
  symbol: string,
  userAgent: string | undefined,
): Promise<SecFundamentalsResult> {
  if (!userAgent?.trim()) {
    return unavailable(
      "SEC fundamentals were not retrieved because SEC_USER_AGENT is not configured. Configure an identifying application name and contact email locally.",
    );
  }

  const normalizedSymbol = normalizeTicker(symbol);

  if (!normalizedSymbol) {
    return unavailable(
      "SEC fundamentals were not retrieved because the ticker symbol is empty.",
    );
  }

  try {
    const records = await getTickerRecords(
      userAgent.trim(),
    );

    const matching = records.filter(
      (record) =>
        typeof record?.ticker === "string" && Number.isSafeInteger(record.cik_str) && record.cik_str > 0 && normalizeTicker(record.ticker) ===
        normalizedSymbol,
    );
    if (new Set(matching.map(record => record.cik_str)).size > 1) return unavailable("SEC ticker identity is ambiguous; no issuer was selected.");
    const ticker = matching[0];

    if (!ticker) {
      return unavailable(
        `No matching ticker was found in the SEC ticker mapping for ${normalizedSymbol}. This lookup does not establish that the security has no financial filings.`,
      );
    }

    const cik = String(ticker.cik_str).padStart(
      10,
      "0",
    );

    const sourceUrl =
      `${SEC_FACTS_BASE_URL}${cik}.json`;

    const cached = factsCache.get(cik);

    if (
      cached &&
      Date.now() - cached.loadedAt <
        FACTS_CACHE_TTL_MS
    ) {
      return cached.result;
    }

    const companyFacts = await fetchJson<
      SecCompanyFacts
    >(sourceUrl, userAgent.trim());
    if (companyFacts.cik !== ticker.cik_str) return unavailable("SEC response issuer identity did not match the requested CIK.");

    const factDefinitions = [
      findFact(
        companyFacts,
        [
          "RevenueFromContractWithCustomerExcludingAssessedTax",
          "RevenueFromContractWithCustomerIncludingAssessedTax",
          "Revenues",
          "SalesRevenueNet",
        ],
        ["USD"],
        "Revenue",
        sourceUrl,
      ),
      findFact(
        companyFacts,
        ["NetIncomeLoss"],
        ["USD"],
        "Net income",
        sourceUrl,
      ),
      findFact(
        companyFacts,
        ["EarningsPerShareDiluted"],
        ["USD/shares"],
        "Diluted earnings per share",
        sourceUrl,
      ),
      findFact(
        companyFacts,
        ["Assets"],
        ["USD"],
        "Total assets",
        sourceUrl,
        true,
      ),
      findFact(
        companyFacts,
        ["Liabilities"],
        ["USD"],
        "Total liabilities",
        sourceUrl,
        true,
      ),
      findFact(
        companyFacts,
        [
          "NetCashProvidedByUsedInOperatingActivities",
        ],
        ["USD"],
        "Net cash provided by operating activities",
        sourceUrl,
      ),
      findFact(
        companyFacts,
        [
          "PaymentsToAcquirePropertyPlantAndEquipment",
        ],
        ["USD"],
        "Payments to acquire property, plant and equipment",
        sourceUrl,
      ),
    ];

    const facts = factDefinitions.filter(
      (fact): fact is SecReportedFact =>
        fact !== undefined,
    );

    const limitation =
      facts.length === 0
        ? `The SEC company-facts response contained no supported facts for ${normalizedSymbol} among the requested standard US-GAAP tags. This does not prove the company has no financial data.`
        : facts.length < factDefinitions.length
          ? "Some requested financial facts were unavailable in the selected standard US-GAAP tags. Missing values have not been estimated."
          : undefined;

    const result: SecFundamentalsResult = {
      companyName:
        companyFacts.entityName || ticker.title,
      cik,
      sourceUrl,
      retrievedAt: new Date().toISOString(),
      facts,
      ...(limitation ? { limitation } : {}),
    };

    if (factsCache.size >= 256) factsCache.delete(factsCache.keys().next().value!);
    factsCache.set(cik, {
      loadedAt: Date.now(),
      result,
    });

    return result;
  } catch (error) {
    return unavailable(
      `SEC fundamentals could not be retrieved: ${
        error instanceof Error
          ? error.message
          : "Unknown retrieval error."
      }`,
    );
  }
}

const inFlight = new Map<string, Promise<SecFundamentalsResult>>();
export function getSecFundamentals(symbol: string, userAgent: string | undefined): Promise<SecFundamentalsResult> {
  const key = symbol.trim().toUpperCase();
  // Missing identification must not reuse a request made with a configured identity.
  if (!userAgent?.trim()) return fetchSecFundamentals(symbol, userAgent);
  const existing = inFlight.get(key);
  if (existing) return existing;
  const pending = fetchSecFundamentals(symbol, userAgent).finally(() => inFlight.delete(key));
  inFlight.set(key, pending);
  return pending;
}
