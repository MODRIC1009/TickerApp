import { NextRequest, NextResponse } from "next/server";
import { getSecurityDirectory } from "@/lib/security-directory";
import { searchPreferredListings } from "@/lib/preferred-listings";
import { marketDataErrorResponse } from "@/lib/market-data-api";

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length > 100) return NextResponse.json({ error: "Search query must be 100 characters or fewer.", code: "invalid_request" }, { status: 400 });
  if (!query) return NextResponse.json({ results: [] });
  try {
    const directory = await getSecurityDirectory();
    const results = searchPreferredListings(directory.instruments, query).slice(0, 20).map(instrument => ({ instrument, score: instrument.symbol.split(":")[0].toLowerCase() === query.toLowerCase() ? 1 : 0.5 }));
    return NextResponse.json({ results, limitation: directory.limitation }, { headers: { "Cache-Control": "public, max-age=30", "X-TickerApp-Search-Source": "preferred-directory" } });
  } catch (error) {
    return marketDataErrorResponse(error, "Market instrument search failed.");
  }
}
