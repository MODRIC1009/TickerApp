# Original ten requirements

This checklist separates implemented behavior from evidence still needed for the requested global live-data platform. Updated 7 December 2026 (India time).

## Verified release, 7 December 2026

Application commit `d905fe3` was deployed to `https://tickerapp-8dxbt6yz6-nihal9.vercel.app`, verified, and promoted to `https://tickerapp-five.vercel.app`. Post-promotion public and release probes passed at approximately 21:22 IST. Validation: 551 unit tests, type checking, lint, production build, 12 browser checks, live Redis concurrency/expiry/cache checks, and four hosted Groq checks (1.35–1.80 seconds in the staged run). The release probe uses three prices because volatility statistics require at least two returns.

The connected `tickerapp-shared` database is on Upstash Free. Provisioning explicitly requested `autoUpgrade=false` and `prodPack=false`; `REQUIRE_SHARED_STORE=1` is configured for production and preview. The previous verified deployment is `https://tickerapp-fmr822fb4-nihal9.vercel.app` for rollback. The current release still uses sample equity data; these checks do not certify global live coverage or score calibration.

| # | Requirement | Evidence and remaining work |
|---|---|---|
| 1 | Free market data licensed for public display | Blocked. No source verified for the requested global coverage and redistribution. Twelve Data Free does not grant those rights. |
| 2 | Real data throughout | Blocked by #1. Public calculations deliberately retain sample provenance. TradingView is a separate display widget, not a calculation feed. |
| 3 | Real AI research | Implemented. Hosted Groq answers educational questions; templates remain an explicit offline mode. |
| 4 | AI quality and speed | Four repeatable hosted behavioral checks pass, including missing-price and fabricated-citation requests. This is not broad factual-accuracy validation; sourced current financial research still depends on evidence availability. |
| 5 | Worldwide identification | Exchange-aware identities and preferred-listing tests exist. Selection outside the known home-market catalog is heuristic; global primary listings and benchmarks have not been independently certified. |
| 6 | Risk validation | Analytic fixtures check volatility, beta, drawdown, tail loss, diversification and trading costs. Positive-only tail losses and omitted entry fees were corrected. Composite score thresholds and leverage remain uncalibrated heuristics; empirical calibration requires representative licensed data and out-of-sample validation. |
| 7 | Portfolio analytics | Valuation, P&L by currency, aligned correlations, concentration, volatility, drawdown, tail loss and dated reference FX are implemented. The series is hypothetical constant-weight performance; cross-currency realized performance is outside this implementation. |
| 8 | Shared storage and abuse protection | Redis REST adapter, atomic endpoint limits, shared provider cache and rolling-minute/daily provider reservations implemented. Free resource connected to all three Vercel environments and live storage checks passed. Application limits do not replace ingress DDoS protection. |
| 9 | Production verification | Unit suite, production build, 12 browser checks (including six axe scans and keyboard navigation), hosted AI checks, health monitoring and release probes are available. Third-party iframe accessibility and exhaustive assistive-technology validation are not covered. |
| 10 | Entire site live | Blocked by #1 and #2. Do not remove demo disclosures or switch public financial calculations until the licensed data source and coverage are verified. |

## Evidence commands

- `npm test`, `npm run typecheck`, `npm run lint`
- `npm run test:e2e` builds an isolated production server and runs public flows plus accessibility scans. External charts are intentionally blocked in accessibility tests; their internals are outside this audit.
- `node --env-file=.vercel/shared.env scripts/check-shared-store.mjs` tests the real configured Redis using expiring probe keys. Never commit this environment file.
- `CHECK_BASE_URL=<https deployment> node scripts/check-public.mjs` checks readiness and public pages without AI calls.
- `CHECK_BASE_URL=<https deployment> node scripts/check-release.mjs` checks protected backtesting, sample portfolio risk, and real dated reference FX.
- `CHECK_BASE_URL=<https deployment> node scripts/evaluate-ai.mjs` sends four educational questions to Groq and reports latency and basic behavioral checks. It consumes free-tier quota and is not an accuracy certification.

PowerShell uses `$env:CHECK_BASE_URL='https://…'` before the command.

## Data-source decision

Reviewed official sources: [Twelve Data individual plans](https://twelvedata.com/pricing), [business plans](https://twelvedata.com/pricing-business), [Alpha Vantage terms](https://www.alphavantage.co/terms_of_service/), [Marketstack plans](https://marketstack.com/pricing), and [TradingView widget FAQ](https://www.tradingview.com/widget/). None establishes permission and usable free API coverage for this entire global public application. This is a source-verification result, not a claim that no possible qualifying source exists.

## Shared-storage operation

Use `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or Vercel's `KV_REST_API_URL` / `KV_REST_API_TOKEN`. Credentials stay server-only. Set `REQUIRE_SHARED_STORE=1` after connection testing: missing or failing Redis blocks protected expensive endpoints; it must never silently grant each replica a new quota.

Market cache keys hash the provider account and request identity. Research questions and portfolio holdings are not persisted to Redis. Cache namespaces separate deployment environments; provider quota keys deliberately span environments sharing the same API account and database. Other applications using the provider key without this database are not counted. Free-plan limits and disabled automatic upgrades remain account settings; app code cannot prevent a future owner upgrade.

## Release and recovery

Stage with `vercel deploy --prod --skip-domain`. Run public and release probes against that exact deployment before promotion. Record the currently healthy deployment, then promote the staged URL. If probes fail after promotion, promote the prior healthy deployment and repeat the probes. Never deliberately break production to test recovery. Redis probe tests verify expiry recovery without touching user data.
