import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { requestBudgetStatus } from "./request-budget";

// Only Vercel's platform-supplied address is trusted. Arbitrary forwarding
// headers on self-hosted/local requests cannot manufacture new client budgets.
export function clientBudgetIdentity(request: Request): string {
  const address = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.trim() : undefined;
  const identity = address && isIP(address) ? address : "unidentified";
  return createHash("sha256").update(identity).digest("hex");
}

function denied(status: "limited" | "unavailable") {
  const code = status === "limited" ? "rate_limited" : "service_unavailable";
  const message = status === "limited" ? "Request allowance reached. Please retry in a minute." : "Request protection is temporarily unavailable. Please retry shortly.";
  // String error supports research/portfolio clients; code/message support analytics.
  return Response.json({ success: false, error: message, message, code }, { status: status === "limited" ? 429 : 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
}

/** Before parsing: bounded client ingress and cross-site browser rejection. */
export async function guardClient(request: Request, name: string, limit: number): Promise<Response | null> {
  const origin = request.headers.get("origin");
  const destination = new URL(request.url);
  // Next's internal URL may use localhost while the browser uses 127.0.0.1.
  // Host is browser-controlled (not a user-settable fetch header).
  const expectedOrigin = `${destination.protocol}//${request.headers.get("host") ?? destination.host}`;
  if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== expectedOrigin)) {
    return Response.json({ error: "Cross-site requests are not accepted.", code: "forbidden" }, { status: 403 });
  }
  const result = await requestBudgetStatus(`client:${name}:${clientBudgetIdentity(request)}`, limit);
  return result === "allowed" ? null : denied(result);
}

/** After validation: invalid input must not consume the shared work budget. */
export async function guardCapacity(name: string, limit: number): Promise<Response | null> {
  const result = await requestBudgetStatus(name, limit);
  return result === "allowed" ? null : denied(result);
}
