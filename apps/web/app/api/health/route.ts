import { getAIConfig } from "@/lib/ai-config";
import { sharedStoreConfig } from "@/lib/shared-store";

export const dynamic = "force-dynamic";

// Cheap readiness only: never spend market-data or AI credits on monitoring.
export function GET() {
  try {
    const ai = getAIConfig();
    const aiConfigured = ai.providerId === "demo-ai" || Boolean(ai.apiKey && ai.baseUrl && ai.model);
    const marketProvider = process.env.PUBLIC_DEMO_MODE === "1" ? "demo" : process.env.MARKET_DATA_PROVIDER || "unconfigured";
    const marketConfigured = marketProvider === "demo" || (marketProvider === "twelve-data" && Boolean(process.env.TWELVE_DATA_API_KEY?.trim()));
    const shared = Boolean(sharedStoreConfig());
    const ready = aiConfigured && marketConfigured && (process.env.REQUIRE_SHARED_STORE !== "1" || shared);
    return Response.json({
      status: ready ? "ready" : "configuration_incomplete",
      checkedAt: new Date().toISOString(),
      marketData: marketProvider === "demo" ? "sample" : "provider-configured",
      ai: { provider: ai.providerId, configured: aiConfigured },
      storage: { mode: shared ? "shared" : "local", required: process.env.REQUIRE_SHARED_STORE === "1", checks: "Configuration only; connectivity is not checked." },
      checks: "Configuration only; external provider availability and data freshness are not checked.",
    }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "configuration_invalid" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
