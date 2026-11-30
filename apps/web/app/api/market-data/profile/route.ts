import { getMarketDataService } from "@/lib/market-data";
import { marketDataErrorResponse } from "@/lib/market-data-api";
export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get("symbol")?.trim();
  if (!symbol || symbol.length > 64) return Response.json({ error: "A valid ticker is required." }, { status: 400 });
  try {
    const provider = getMarketDataService().getDefaultProvider();
    if (!provider.getCompanyProfile) return Response.json({ error: "Company descriptions are not available from this provider." }, { status: 501 });
    const profile = await provider.getCompanyProfile(symbol);
    return Response.json({ profile, provider: provider.name }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) { return marketDataErrorResponse(error, "Company profile unavailable."); }
}
