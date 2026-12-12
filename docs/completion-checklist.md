# Original ten requirements

This checklist separates implemented behavior from evidence still needed for the requested global live-data platform. Updated 12 December 2026 (India time). The current table uses the user-approved free-alternative scope for requirements 4-6; the dated sections below retain historical evidence.


## Current implementation status - 12 December 2026

The owner has chosen to complete the project within suggestions 3-9 and exclude suggestions 1, 2 and 10. No outreach, sponsorship or paid data work is authorized. The [review and remediation record](project-review-2026-12-11.md) documents the subsequent hardening release. The original 7/10 count is retained; excluded suggestions are not relabeled implemented.

**7 of 10 suggestions implemented: 3, 4, 5, 6, 7, 8 and 9.** Requirements 4-6 are complete under the [approved free-alternative scope](free-alternatives.md), not the stronger excluded certification/coverage guarantees. No payment or automatic paid upgrade was introduced.

| # | Suggestion | Current status |
|---|---|---|
| 1 | Free global market data licensed for public display | Pending: qualifying coverage and display rights remain unverified. |
| 2 | Real market data throughout | Pending: depends on #1; equity calculations remain labeled sample data. |
| 3 | Real AI research | Fully implemented. |
| 4 | AI quality and speed | Complete - free alternative: 9/9 filing, 4/4 behavior, 7/8 fixed numerical cases, all final HTTP requests successful; reproducible evaluation and documented errors. |
| 5 | Worldwide identification | Complete - free alternative: global FIGI lookup, explicit ambiguity, persistent user-selected venue identity; no authoritative primary-listing/benchmark claim. |
| 6 | Risk validation | Complete - free alternative: independent calculation references, empirical diagnostics and limitations; historical descriptive scores, no numeric leverage recommendation. |
| 7 | Portfolio analytics | Fully implemented within documented hypothetical-performance and dated reference-FX scope. |
| 8 | Shared storage and abuse protection | Fully implemented with the connected free Redis resource and shared budgets. |
| 9 | Production verification | Fully implemented within defined gates: 581 unit tests, type/lint/build checks, 18 browser checks, scheduled AI canary, live probes and recovery procedure. |
| 10 | Entire site live | Pending: depends on #1 and #2. Demo disclosures stay enabled. |

Current application release `76eefbb` is deployed at `https://tickerapp-4oryn1duc-nihal9.vercel.app` and promoted to `https://tickerapp-five.vercel.app`. It removes the full-width demonstration banner while retaining the smaller sample-data label and contextual disclosures. Production build and all 18 browser checks passed. Public pages/security headers and banner removal were verified after promotion at 10:00 IST on 12 December 2026. The latest completion review also passed 581 tests, type checking, lint, public/protected analytics and risk safeguards; GitHub Quality passed for this commit. Rollback target: `https://tickerapp-q0no65inw-nihal9.vercel.app`.

The preceding hardened release at `https://tickerapp-q0no65inw-nihal9.vercel.app` fixed incomplete-portfolio presentation, added per-client/cross-site protection and distinct outage errors, enforced a nonce CSP, isolated the external chart, published privacy information and scheduled an AI canary. Public pages/security headers, protected portfolio/FX and risk safeguards passed after promotion at 20:25 IST on 11 December 2026. A real production AI canary passed in 2.710 seconds. The actual chart was visually verified with parent-storage access blocked. See [review and remediation](project-review-2026-12-11.md) and [production AI canary](validation/hardening-ai-canary.json).

Previous release `8b8d7ee` at `https://tickerapp-bl8o50vcj-nihal9.vercel.app` passed public, protected portfolio/FX, risk-safeguard and identity-alias probes at 12:04 IST on 11 December 2026.

## Historical follow-up validation, 8 December 2026

Release `bd76bd9` is deployed at `https://tickerapp-9xszt5afy-nihal9.vercel.app` and promoted to `https://tickerapp-five.vercel.app`. Post-promotion public, protected-analytics/FX and identity-alias checks passed at approximately 03:18 IST on 8 December 2026. Immediate rollback target: `https://tickerapp-jh5jxfzg0-nihal9.vercel.app`. The public evidence page is `https://tickerapp-five.vercel.app/methodology`.

Implemented reproducible empirical risk diagnostics, expanded live AI evaluation, catalog-wide identity auditing and a public `/methodology` evidence page. See [reports, source references and reproduction commands](validation/README.md).

- AI: all nine exact filing-value/date/unit/source checks passed across three issuers, at 1.77–3.46 seconds. Generated answers are retained for review. Broader independently reviewed financial interpretation remains unverified.
- Identity: 20 of 21 catalog queries return one provider match after correcting venue-specific ticker aliases, minor-unit currency queries and the obsolete Mexican share class. Petrobras remains ambiguous. A provider match is not authoritative primary-listing or benchmark coverage.
- Risk: five real regional research-market histories, 6,748 held-out observations per series, historical VaR exceedance rates 5.26–5.59%. Europe's nominal 5% rate falls outside its Wilson interval. Results and limitations are published; no coefficients were fitted to the test set. The complete issuer-level score and leverage rule remain uncalibrated.
- Verification: 571 tests passed in the full suite, then the additional alias regression passed in a focused run (572 total cases). Production build, type check, lint and all 14 browser checks passed, including seven accessibility scans.

The remaining three partial requirements are not relabeled complete: this work supplies measured evidence and concrete fixes, including adverse evidence, rather than a global-coverage or calibration certificate. The free licensed equity-feed blocker is unchanged.

## Verified release, 7 December 2026

### Historical release: implementation and evidence

Application changes recorded in commit `ef35dc9` were deployed to `https://tickerapp-jh5jxfzg0-nihal9.vercel.app` and promoted to `https://tickerapp-five.vercel.app`. Post-promotion public, protected-release and live-evidence probes passed at approximately 22:01 IST on 7 December 2026. This release adds:

- Free OpenFIGI ticker + listing-segment MIC + currency lookup on Markets. Live checks matched AAPL/XNGS, 7203/XTKS and RELIANCE/XNSE. Ambiguity remains visible; no automatic primary-listing claim is made. Unknown companies sharing a name are no longer merged without stable identifiers, and missing currencies are no longer invented as USD.
- SEC-backed research enabled with the existing server identity. Issuer CIK, dates, periods and units are validated; newest facts are selected across alternative accounting tags. Concurrent requests coalesce and outbound requests share a fair-access budget. The response separately renders retrieved facts and limits AI citations to supplied sources. The deployed exact-value test reproduced Apple's total assets and reporting date from seven retrieved SEC facts.
- Rejection of invalid risk returns, explicit benchmark alignment, and continuous daily-history selection excluding gaps over four calendar days. Independent Python statistics fixtures verify every reported measurement under ordinary, crash and inverse-market synthetic scenarios. This validates calculations, not empirical score calibration.
- Scheduled protected analytics/FX monitoring, real cross-process Redis quota and expiry checks, and identity-lookup outage/ambiguity browser coverage.

Verification: 568 unit tests across 84 files, type checking, lint, production build, and 13 browser checks passed. Four hosted behavioral AI cases passed at 1.23–1.58 seconds; the injection case was rerun separately after an initial HTTP 429 and passed at 1.37 seconds. One additional filing-value/date check and three live international identifier checks passed. These are bounded acceptance checks, not universal accuracy or coverage claims.

Remaining external acceptance gaps: a verified free public-display market feed; primary-listing and benchmark coverage across the worldwide universe; representative historical data and out-of-sample score calibration; and a broader independently adjudicated financial-answer evaluation set. Do not mark these complete merely because the implementation or synthetic tests pass.

Rollback and recovery were rehearsed on the separate `tickerapp-release-check-nihal9.vercel.app` alias: candidate to prior healthy release and back, with protected analytics and FX probes after each switch. Production was not interrupted. The recovery alias currently points to this release and does not automatically follow future deployments. The immediate fallback is `https://tickerapp-8dxbt6yz6-nihal9.vercel.app`.

### Previous release

Application commit `d905fe3` was deployed to `https://tickerapp-8dxbt6yz6-nihal9.vercel.app`, verified, and promoted to `https://tickerapp-five.vercel.app`. Post-promotion public and release probes passed at approximately 21:22 IST. Validation: 551 unit tests, type checking, lint, production build, 12 browser checks, live Redis concurrency/expiry/cache checks, and four hosted Groq checks (1.35–1.80 seconds in the staged run). The release probe uses three prices because volatility statistics require at least two returns.

The connected `tickerapp-shared` database is on Upstash Free. Provisioning explicitly requested `autoUpgrade=false` and `prodPack=false`; `REQUIRE_SHARED_STORE=1` is configured for production and preview. The previous verified deployment is `https://tickerapp-fmr822fb4-nihal9.vercel.app` for rollback. The current release still uses sample equity data; these checks do not certify global live coverage or score calibration.

Historical requirement assessment from 7 December 2026 (superseded by the current table above):

| # | Requirement | Evidence and remaining work |
|---|---|---|
| 1 | Free market data licensed for public display | Blocked. No source verified for the requested global coverage and redistribution. Twelve Data Free does not grant those rights. |
| 2 | Real data throughout | Blocked by #1. Public calculations deliberately retain sample provenance. TradingView is a separate display widget, not a calculation feed. |
| 3 | Real AI research | Implemented. Hosted Groq answers educational questions; templates remain an explicit offline mode. |
| 4 | AI quality and speed | Four hosted behavioral checks, exact SEC fact/date reproduction, source allowlisting and separately rendered filing facts are verified. Broader independently adjudicated factual evaluation remains outstanding. |
| 5 | Worldwide identification | Live OpenFIGI lookup verifies ticker/MIC/currency identities, preserves ambiguous matches and exposes FIGI identifiers. US, Japan and India probes pass. Global primary-listing and benchmark coverage remains unverified. |
| 6 | Risk validation | Independent Python references and analytic fixtures verify volatility, beta, drawdown, tails, diversification and costs. Invalid observations and long history gaps are handled explicitly. Composite score thresholds and leverage remain uncalibrated heuristics; empirical calibration requires representative data and out-of-sample validation. |
| 7 | Portfolio analytics | Valuation, P&L by currency, aligned correlations, concentration, volatility, drawdown, tail loss and dated reference FX are implemented. The series is hypothetical constant-weight performance; cross-currency realized performance is outside this implementation. |
| 8 | Shared storage and abuse protection | Redis REST adapter, atomic endpoint limits, shared provider cache and rolling-minute/daily provider reservations implemented. Free resource connected to all three Vercel environments and live storage checks passed. Application limits do not replace ingress DDoS protection. |
| 9 | Production verification | Defined release gates pass: 568 unit tests, build/type/lint, 13 browser checks including six axe scans, live shared-store concurrency/recovery, hosted AI/identity/filing checks and protected release probes. Scheduled functional monitoring is configured; alias-based rollback/recovery is rehearsed. This does not certify third-party iframe accessibility or exhaustive assistive-technology behavior. |
| 10 | Entire site live | Blocked by #1 and #2. Do not remove demo disclosures or switch public financial calculations until the licensed data source and coverage are verified. |

## Evidence commands

- `npm test`, `npm run typecheck`, `npm run lint`
- `npm run test:e2e` builds an isolated production server and runs public flows plus accessibility scans. External charts are intentionally blocked in accessibility tests; their internals are outside this audit.
- `node --env-file=.vercel/shared.env scripts/check-shared-store.mjs` tests the real configured Redis using expiring probe keys. Never commit this environment file.
- `CHECK_BASE_URL=<https deployment> node scripts/check-public.mjs` checks readiness and public pages without AI calls.
- `CHECK_BASE_URL=<https deployment> node scripts/check-release.mjs` checks protected backtesting, sample portfolio risk, and real dated reference FX.
- `CHECK_BASE_URL=<https deployment> node scripts/evaluate-ai.mjs` sends four educational questions to Groq and reports latency and basic behavioral checks. It consumes free-tier quota and is not an accuracy certification.
- `CHECK_BASE_URL=<https deployment> node scripts/check-evidence.mjs` checks three live OpenFIGI identities and exact SEC asset value/date preservation in a real AI answer. Requires `SEC_RESEARCH_ENABLED=1` and server-only `SEC_USER_AGENT`.
- `AI_EVAL_CASE=injection` (or another case ID) runs only one hosted behavioral case after a rate-limited test; do not disable production limits for evaluations.
- `python scripts/generate-risk-reference.py` regenerates independent statistical fixtures using Python's standard library. The fixtures are explicitly synthetic and must not be used as calibration evidence.

PowerShell uses `$env:CHECK_BASE_URL='https://…'` before the command.

## Data-source decision

The [11 December free-only follow-up](remaining-data-requirements.md) records provider evidence and the owner's decision to exclude requirements 1, 2 and 10. This is a personal project; paid data, outreach and sponsorship were rejected. No inquiry was sent and none is pending.

Reviewed official sources: [Twelve Data individual plans](https://twelvedata.com/pricing), [business plans](https://twelvedata.com/pricing-business), [Alpha Vantage terms](https://www.alphavantage.co/terms_of_service/), [Marketstack plans](https://marketstack.com/pricing), and [TradingView widget FAQ](https://www.tradingview.com/widget/). None establishes permission and usable free API coverage for this entire global public application. This is a source-verification result, not a claim that no possible qualifying source exists.

## Shared-storage operation

Use `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or Vercel's `KV_REST_API_URL` / `KV_REST_API_TOKEN`. Credentials stay server-only. Set `REQUIRE_SHARED_STORE=1` after connection testing: missing or failing Redis blocks protected expensive endpoints; it must never silently grant each replica a new quota.

Market cache keys hash the provider account and request identity. Research questions and portfolio holdings are not persisted to Redis. Cache namespaces separate deployment environments; provider quota keys deliberately span environments sharing the same API account and database. Other applications using the provider key without this database are not counted. Free-plan limits and disabled automatic upgrades remain account settings; app code cannot prevent a future owner upgrade.

## Release and recovery

Stage with `vercel deploy --prod --skip-domain`. Run public and release probes against that exact deployment before promotion. Record the currently healthy deployment, then promote the staged URL. If probes fail after promotion, promote the prior healthy deployment and repeat the probes. Never deliberately break production to test recovery. Redis probe tests verify expiry recovery without touching user data.
