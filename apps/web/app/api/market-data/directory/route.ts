import { getSecurityDirectory } from "@/lib/security-directory";
import { searchPreferredListings } from "@/lib/preferred-listings";

export const maxDuration = 120;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const exchange = params.get("exchange") ?? "";
  const page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  const directory = await getSecurityDirectory();
  const matches = searchPreferredListings(directory.instruments, query).filter(item => !exchange || item.exchangeId === exchange);
  return Response.json({ results: matches.slice((page - 1) * 50, page * 50), total: matches.length, totalInstruments: directory.instruments.length, page, pageSize: 50, exchanges: [...new Set(directory.instruments.map(item => item.exchangeId))].sort(), source: directory.source, updatedAt: directory.updatedAt, limitation: directory.limitation }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
