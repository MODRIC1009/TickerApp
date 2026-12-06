import { getAIConfig } from "@/lib/ai-config";

export const dynamic = "force-dynamic";

// Cheap readiness only: never spend market-data or AI credits on monitoring.
export function GET() {
  try {
    const ai = getAIConfig();
    const aiConfigured = ai.providerId === "demo-ai" || Boolean(ai.apiKey && ai.baseUrl && ai.model);
    const marketProvider = process.env.PUBLIC_DEMO_MODE === "1" ? "demo" : process.env.MARKET_DATA_PROVIDER || "unconfigured";
    const marketConfigured = marketProvider === "demo" || (marketProvider === "twelve-data" && Boolean(process.env.TWELVE_DATA_API_KEY?.trim()));
    const ready = aiConfigured && marketConfigured;
    return Response.json({
      status: ready ? "ready" : "configuration_incomplete",
      checkedAt: new Date().toISOString(),
      marketData: marketProvider === "demo" ? "sample" : "provider-configured",
      ai: { provider: ai.providerId, configured: aiConfigured },
      checks: "Configuration only; external provider availability and data freshness are not checked.",
    }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "configuration_invalid" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
