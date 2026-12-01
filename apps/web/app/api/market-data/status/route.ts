import { NextResponse } from "next/server";

import {
  marketDataErrorResponse,
} from "@/lib/market-data-api";
import { getMarketDataService } from "@/lib/market-data";

export async function GET() {
  try {
    const marketDataService =
      getMarketDataService();

    // Status polling must not spend a quote credit every few minutes.
    const health = { status: "on-demand", checkedAt: new Date().toISOString(), message: "Free-plan mode: data is fetched on demand; this status check does not contact the provider." };

    return NextResponse.json(
      { ...health, ...marketDataService.getProviderStatus() },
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
      "Market-data status request failed.",
    );
  }
}
