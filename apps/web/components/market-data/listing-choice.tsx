"use client";
import { useState, useSyncExternalStore } from "react";
import type { ListingMatch, ListingQuery } from "@/lib/listing-verification";
const key = "tickerapp.chosen-listing.v1";
const changeEvent = "tickerapp-listing-choice";
type Choice = { figi: string; ticker: string; name: string; exchangeCode: string; mic: string; currency: string; checkedAt: string };
function snapshot() { try { return localStorage.getItem(key); } catch { return null; } }
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback); window.addEventListener(changeEvent, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(changeEvent, callback); };
}
function parse(raw: string | null): Choice | null {
  try {
    if (!raw || raw.length > 5000) return null;
    const value = JSON.parse(raw);
    if (!value || !/^BBG[A-Z0-9]{9}$/.test(value.figi) || !["ticker", "name", "exchangeCode", "mic", "currency", "checkedAt"].every(field => typeof value[field] === "string" && value[field].length > 0 && value[field].length < 300) || !Number.isFinite(Date.parse(value.checkedAt))) return null;
    return value;
  } catch { return null; }
}
export function SavedListingChoice() {
  const choice = parse(useSyncExternalStore(subscribe, snapshot, () => null));
  const [error, setError] = useState("");
  if (!choice) return null;
  return <section aria-label="Saved listing choice" className="mt-4 rounded-lg border border-border p-3 text-sm">
    <p className="font-semibold">Your chosen listing: {choice.name} · {choice.ticker}</p>
    <p>FIGI {choice.figi} · provider venue {choice.exchangeCode} · MIC query {choice.mic} · {choice.currency}</p>
    <p className="mt-2 text-xs text-muted">Chosen on this browser only. Provider lookup dated {choice.checkedAt.slice(0, 10)}. This preference does not establish the primary listing, select a benchmark, or change portfolio prices. Verify it again before relying on an old lookup.</p>
    <button className="mt-2 text-accent underline" onClick={() => {
      try { localStorage.removeItem(key); window.dispatchEvent(new Event(changeEvent)); }
      catch { setError("Browser storage is unavailable; the choice could not be cleared."); }
    }}>Clear listing choice</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
export function ChooseListing({ query, match, checkedAt }: { query: ListingQuery; match: ListingMatch; checkedAt: string }) {
  const chosen = parse(useSyncExternalStore(subscribe, snapshot, () => null));
  const [error, setError] = useState("");
  return <div><button disabled={chosen?.figi === match.figi} className="mt-2 rounded border border-border px-3 py-2 text-accent disabled:opacity-60" onClick={() => {
    try {
      const choice: Choice = { figi: match.figi, ticker: match.ticker, name: match.name, exchangeCode: match.exchangeCode, mic: query.mic, currency: query.currency, checkedAt };
      localStorage.setItem(key, JSON.stringify(choice)); window.dispatchEvent(new Event(changeEvent)); setError("");
    } catch { setError("Browser storage is unavailable; the choice was not saved."); }
  }}>{chosen?.figi === match.figi ? "Chosen" : `Choose FIGI ${match.figi}`}</button>{error && <p role="alert">{error}</p>}</div>;
}
