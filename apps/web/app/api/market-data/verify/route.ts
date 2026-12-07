import { BodyLimitError, readBoundedJson } from "@/lib/bounded-json";
import { validateListingQuery, verifyListing } from "@/lib/listing-verification";
export async function POST(request: Request) {
  let query;
  try { query = validateListingQuery(await readBoundedJson(request, 2048)); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Invalid identity request." }, { status: error instanceof BodyLimitError ? 413 : 400 }); }
  try { return Response.json(await verifyListing(query), { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Identity service unavailable." }, { status: 503 }); }
}
