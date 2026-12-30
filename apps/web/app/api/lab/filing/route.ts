import { readBoundedJson } from "@/lib/bounded-json";
import { guardClient, guardCapacity } from "@/lib/request-guard";
import { filing, rankPassages } from "@/lib/filing-passages";

export async function POST(request: Request) {
  const denied = await guardClient(request, "filing-search", 6);
  if (denied) return denied;
  const agent = process.env.SEC_USER_AGENT?.trim();
  if (
    !agent ||
    (process.env.PUBLIC_DEMO_MODE === "1" &&
      process.env.SEC_RESEARCH_ENABLED !== "1")
  )
    return Response.json(
      { error: "Filing search is disabled." },
      { status: 503 },
    );
  const raw = await readBoundedJson(request, 2048).catch(() => null);
  const { cik, form, question } = (raw ?? {}) as Record<string, unknown>;
  if (
    typeof cik !== "string" ||
    !/^\d{10}$/.test(cik) ||
    !Number(cik) ||
    (form !== "10-K" && form !== "10-Q") ||
    typeof question !== "string" ||
    question.trim().length < 3 ||
    question.length > 220
  )
    return Response.json(
      { error: "Check the issuer, form and search terms." },
      { status: 400 },
    );
  const busy = await guardCapacity("filing-search", 12);
  if (busy) return busy;
  try {
    const doc = await filing(cik, form, agent);
    if (!doc)
      return Response.json(
        { error: "No recent filing of this type." },
        { status: 404 },
      );
    return Response.json(
      {
        form,
        filed: doc.filed,
        url: doc.url,
        passages: rankPassages(doc.chunks, question),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "SEC filing unavailable or request allowance busy. Retry shortly.",
      },
      { status: 503 },
    );
  }
}
