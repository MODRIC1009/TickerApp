"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Instrument } from "@tickerapp/shared";

type DirectoryResponse = { results: Instrument[]; total: number; totalInstruments: number; pageSize: number; exchanges: string[]; source: string; updatedAt: string; limitation?: string };

export function SecurityDirectory() {
  const [query, setQuery] = useState("");
  const [exchange, setExchange] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/market-data/directory?${new URLSearchParams({ q: query, exchange, page: String(page) })}`, { signal: controller.signal });
        if (!response.ok) throw new Error("The security directory could not be loaded.");
        const payload = await response.json();
        if (!controller.signal.aborted) setData(payload);
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Directory unavailable."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, exchange, page]);
  return <section className="glass-panel-elevated overflow-hidden rounded-2xl">
    <div className="space-y-4 border-b border-border p-5 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-accent">Global security directory</p><h2 className="mt-2 text-2xl font-semibold">Find your next research subject</h2><p className="mt-2 text-sm text-muted">{data ? `${data.totalInstruments.toLocaleString()} listings · ${data.exchanges.length} exchanges` : "Loading available listings…"}</p></div><p className="text-xs text-muted">{data?.source}</p></div>
      <div className="flex flex-col gap-3 sm:flex-row"><input aria-label="Search global directory" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Search ticker or company name…" className="min-w-0 flex-1 rounded-xl border border-border bg-background p-3 text-sm" /><select aria-label="Filter exchange" value={exchange} onChange={event => { setExchange(event.target.value); setPage(1); }} className="rounded-xl border border-border bg-background p-3 text-sm"><option value="">All exchanges</option>{data?.exchanges.map(value => <option key={value} value={value}>{value}</option>)}</select></div>
      <p className="text-xs text-muted">One preferred listing per matched company and share class. Known home exchanges take priority; other listings use exchange preferences. Data access depends on your provider plan.</p>
      {(error || data?.limitation) && <p role="status" className="text-sm text-warning">{error || data?.limitation}</p>}
    </div>
    <div className="overflow-x-auto" aria-busy={loading}><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-surface text-xs text-muted"><tr>{["Symbol", "Company", "Exchange", "Country", "Currency"].map(label => <th key={label} className="p-4 font-medium">{label}</th>)}</tr></thead><tbody>{data?.results.map(item => <tr key={`${item.symbol}:${item.exchangeId}`} className="border-t border-border-subtle hover:bg-surface-hover"><td className="p-4"><Link prefetch={false} href={`/stocks/${encodeURIComponent(item.symbol)}`} className="font-mono font-semibold text-accent">{item.symbol.split(":")[0]}</Link></td><td className="p-4">{item.name}</td><td className="p-4 text-muted">{item.exchangeId}</td><td className="p-4 text-muted">{item.countryCode || "—"}</td><td className="p-4 font-mono">{item.currency}</td></tr>)}</tbody></table>{!loading && data?.results.length === 0 && <p className="p-10 text-center text-muted">No listings match your filters.</p>}</div>
    <div className="flex items-center justify-between border-t border-border p-4 text-xs"><span className="text-muted">{loading ? "Loading…" : `${data?.total.toLocaleString() ?? 0} results · Page ${page}`}</span><div className="flex gap-2"><button disabled={page === 1 || loading} onClick={() => setPage(value => value - 1)} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Previous</button><button disabled={loading || !data || page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Next</button></div></div>
  </section>;
}
