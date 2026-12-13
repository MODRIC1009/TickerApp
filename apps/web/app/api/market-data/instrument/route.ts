import { NextRequest, NextResponse } from "next/server";

import {
  marketDataErrorResponse,
} from "@/lib/market-data-api";
import { getMarketDataService } from "@/lib/market-data";
import { getSecurityDirectory } from "@/lib/security-directory";

export const maxDuration = 120;

export async function GET(
  request: NextRequest,
) {
  try {
    const symbol =
      request.nextUrl.searchParams
        .get("symbol")
        ?.trim()
        .toUpperCase();

    if (!symbol) {
      return NextResponse.json(
        {
          error:
            "A ticker symbol is required.",
          code: "invalid_request",
        },
        { status: 400 },
      );
    }

    const marketDataService =
      getMarketDataService();

    // Reference metadata can be available even when this listing has no quote.
    const directoryInstrument = process.env.SECURITY_DIRECTORY_PROVIDER === "twelve-data"
      ? (await getSecurityDirectory()).instruments.find(item => item.symbol.toUpperCase() === symbol)
      : undefined;
    const instrument = directoryInstrument ?? await marketDataService.getInstrument(symbol);

    if (!instrument) {
      return NextResponse.json(
        {
          error: `Instrument "${symbol}" was not found.`,
          code: "not_found",
        },
        { status: 404 },
      );
    }

    const identity =
      marketDataService.getInstrumentIdentity(
        instrument,
      );

    return NextResponse.json(
      {
        instrument,
        identity,
      },
      {
        headers: {
          "Cache-Control":
            "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    return marketDataErrorResponse(
      error,
      "Market instrument lookup failed.",
    );
  }
}
