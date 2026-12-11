"use client";
import { useState } from "react";
import type { ListingVerification } from "@/lib/listing-verification";
import { ChooseListing, SavedListingChoice } from "./listing-choice";

export function ListingVerifier() {
  const [ticker, setTicker] = useState("AAPL"), [mic, setMic] = useState("XNGS"), [currency, setCurrency] = useState("USD");
  const [result, setResult] = useState<ListingVerification | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  return <section className="mt-6 rounded-xl border border-border bg-surface p-5" aria-labelledby="listing-verification-title">
    <h2 id="listing-verification-title" className="text-lg font-semibold">Verify a worldwide listing</h2>
    <p className="mt-2 text-sm text-muted">Resolve a ticker on a specific exchange to its FIGI and share-class identifier. This free OpenFIGI lookup works independently of the sample price catalog.</p>
    <p className="mt-2 text-sm text-muted">For quotes in pence use GBX; for South African cents use ZAC. Provider ticker aliases are applied for Hong Kong numeric codes and Singapore D05 (DBS). Returned provider symbols are shown below; these identity rules do not convert prices.</p>
    <form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError(""); setResult(null);
      try {
        const response = await fetch("/api/market-data/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticker, mic, currency }) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error || "Verification unavailable."); setResult(data);
      } catch (failure) { setError(failure instanceof Error ? failure.message : "Verification failed."); } finally { setBusy(false); }
    }}>
      <label className="text-sm">Ticker<input disabled={busy} required maxLength={32} value={ticker} onChange={e => setTicker(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2" /></label>
      <label className="text-sm">Exchange MIC<input disabled={busy} required maxLength={4} value={mic} onChange={e => setMic(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2" /></label>
      <label className="text-sm">Listing currency<input disabled={busy} required maxLength={3} value={currency} onChange={e => setCurrency(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2" /></label>
      <button disabled={busy} className="self-end rounded-lg border border-accent bg-accent-muted p-2 text-sm text-accent">{busy ? "Verifying…" : "Verify identity"}</button>
    </form>
    {error && <p role="alert" className="mt-3 text-sm text-warning">{error}</p>}
    <SavedListingChoice />
    {result && <div className="mt-4 space-y-3" role="status"><p>{result.status === "matched" ? "One matching listing" : result.status === "ambiguous" ? "Multiple matches — identity remains ambiguous" : "No matching listing returned"}</p>{result.matches.map(match => <div key={match.figi} className="rounded-lg border border-border p-3 text-sm"><p className="font-semibold">{match.name} · {match.ticker}</p><p>FIGI: {match.figi}</p><p>Share class: {match.shareClassFIGI || "Unavailable"}</p><p>Composite: {match.compositeFIGI || "Unavailable"}</p><p>{match.exchangeCode} · {match.securityType}</p><ChooseListing query={result.query} match={match} checkedAt={result.checkedAt} /></div>)}<p className="text-xs text-muted">Source: OpenFIGI · checked {new Date(result.checkedAt).toLocaleString()}. This confirms returned identifiers for the query, not primary-listing status, price coverage, or permission to redistribute prices. Multiple matches are never selected automatically.</p></div>}
    <p className="mt-3 text-xs text-muted">Use the listing segment MIC (for example XNGS for Nasdaq Global Select, XNSE for India, XTKS for Tokyo). An operating MIC such as XNAS may return no match when a segment MIC is required. <a href="https://www.openfigi.com/api/documentation" className="underline" target="_blank" rel="noopener noreferrer">OpenFIGI documentation</a></p>
  </section>;
}
