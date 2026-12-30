import { getSecurityDirectory } from "@/lib/security-directory";
import { getMarketDataService } from "@/lib/market-data";
import { getSecFundamentals } from "@/lib/sec-fundamentals";
import { guardCapacity, guardClient } from "@/lib/request-guard";

export const maxDuration = 120;

export async function GET(request: Request) {
  const denied = await guardClient(request, "lab", 24);
  if (denied) return denied;
  const symbol = new URL(request.url).searchParams
    .get("symbol")
    ?.trim()
    .toUpperCase();
  if (!symbol || symbol.length > 80)
    return Response.json({ error: "Select a valid listing." }, { status: 400 });
  const busy = await guardCapacity("lab", 60);
  if (busy) return busy;
  const service = getMarketDataService();
  const sample = service.getDefaultProvider().id === "demo";
  const instrument = symbol.includes(":")
    ? (await getSecurityDirectory()).instruments.find(
        (i) => i.symbol.toUpperCase() === symbol,
      )
    : await service.getInstrument(symbol).catch(() => null);
  if (
    !instrument ||
    instrument.symbol.split(":")[0].toUpperCase() !== symbol.split(":")[0]
  )
    return Response.json(
      {
        error:
          "Listing could not be verified. Open the stock from Markets and use its comparison link.",
      },
      { status: 404 },
    );
  const sec =
    instrument.countryCode.toUpperCase() === "US" &&
    (process.env.PUBLIC_DEMO_MODE !== "1" ||
      process.env.SEC_RESEARCH_ENABLED === "1");
  const now = Date.now();
  const [filing, bars] = await Promise.all([
    sec
      ? getSecFundamentals(symbol.split(":")[0], process.env.SEC_USER_AGENT)
      : undefined,
    sample && !["AAPL", "NVDA", "MSFT", "RELIANCE"].includes(symbol)
      ? []
      : service
          .getHistoricalPrices({
            symbol,
            interval: "1d",
            startDate: new Date(now - 365 * 86400000)
              .toISOString()
              .slice(0, 10),
            endDate: new Date(now).toISOString().slice(0, 10),
          })
          .catch(() => []),
  ]);
  return Response.json(
    {
      symbol,
      name: instrument.name,
      currency: instrument.currency,
      sample,
      bars: bars.map(({ timestamp, close }) => ({ timestamp, close })),
      facts: filing?.facts ?? [],
      cik: filing?.cik,
      note:
        filing?.limitation ??
        (!sec
          ? "SEC coverage unavailable for this listing or configuration."
          : undefined),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
