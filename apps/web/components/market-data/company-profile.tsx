"use client";
import { useState } from "react";

export function CompanyProfile({ symbol }: { symbol: string }) {
  const [profile, setProfile] = useState<{ description: string; sector?: string; industry?: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  return <section className="mt-6 rounded-xl border border-border bg-surface p-5"><h2 className="text-sm font-semibold">About this company</h2>{profile ? <><p className="mt-2 text-xs text-accent">{[profile.sector, profile.industry].filter(Boolean).join(" · ")}</p><p className="mt-3 text-sm leading-7 text-muted-strong">{profile.description}</p><p className="mt-3 text-xs text-muted">Source: Twelve Data company profile</p></> : <><p className="mt-2 text-xs leading-5 text-muted">Load the provider’s company description, sector, and industry. Availability depends on the listing and data plan.</p><button disabled={loading} onClick={async () => {
    setLoading(true); setError("");
    try { const response = await fetch(`/api/market-data/profile?symbol=${encodeURIComponent(symbol)}`); const payload = await response.json(); if (!response.ok) throw new Error(payload.error ?? "Profile unavailable."); setProfile(payload.profile); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Profile unavailable."); }
    finally { setLoading(false); }
  }} className="mt-3 rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-50">{loading ? "Loading description…" : "Load company description"}</button>{error && <p role="status" className="mt-3 text-xs text-warning">{error}</p>}</>}</section>;
}
