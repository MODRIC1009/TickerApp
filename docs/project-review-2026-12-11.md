# Project review - 11 December 2026

## Remediation follow-up

The findings below record the pre-fix review. The subsequent implementation corrects partial portfolio summaries (priced/total count, partial labels, clearly scoped risk coverage), adds per-client admission and cross-site checks ahead of validated global capacity, and returns distinct 503 storage-outage errors. Invalid AI input does not spend global work capacity. Tests cover independent client limits, untrusted forwarding headers, invalid input and the original portfolio defect.

The research input now discloses Groq processing and links to `/privacy`. All pages enforce a per-request nonce script CSP. The chart loader runs in an opaque-origin sandbox, then only its approved TradingView renderer URL is mounted in a sandbox on TradingView's own origin. Neither can access parent storage. Browser regression verifies inline event-handler blocking, nonce uniqueness, navigation, renderer URL validation and chart isolation. Inline styles remain allowed for React presentation. Dynamic HTML rendering is the deliberate security/performance tradeoff.

Scheduled health checks now include one real AI question per six-hour run, with failure artifacts. The README names the owner responsible for reviewing Actions failures and setting notifications; external notification delivery is not certified. The Windows test runner owns the direct Node server process and now exits successfully after browser tests. README, SEO and visible data-status labels are aligned with sample equity data and optional dated SEC facts.

Fresh implementation verification: 581 tests passed, plus type checking/lint, production build and 18 browser checks including eight accessibility scans. Browser execution completed with exit code 0. Final hosted release evidence is recorded in the completion checklist. The first staged chart sandbox rendered blank; visual inspection caught this before promotion. The corrected external renderer was visually verified and its parent-storage access was confirmed blocked. TradingView emits non-blocking unload-policy warnings; no claim is made to control all provider internals.

The corrected deployment `tickerapp-q0no65inw-nihal9.vercel.app` was promoted. Public probes passed at 20:25 IST on 11 December 2026, and the real production AI canary passed in 2.710 seconds. Suggestions 3-9 are the completed release scope; 1, 2 and 10 remain excluded. The earlier verdict and recommendations below are retained as historical review findings, superseded by this remediation record.

Risk calibration, small AI evaluation sets, local-only holdings, finite free-tier capacity, manual backup and excluded live-data requirements remain explicit product boundaries, not guarantees removed by hardening. No assertion of zero future defects, universal AI accuracy or uninterrupted availability is made.

## Verdict and scope

TickerApp is a functioning educational/demo application with real hosted AI, sample equity calculations, security-identity lookup, historical analytics, browser-local portfolios, shared request protection, and documented validation. It is reasonable to close a release around suggestions 3-9 under their documented free-alternative scope. This is not a fully live global investment platform or an independently certified financial model.

The review found one reproducible portfolio presentation defect and several operational/product weaknesses. Resolve the partial-portfolio presentation before describing the release as polished. No application changes or deployment were made during this review. No provider inquiries were sent; the owner has cancelled outreach and sponsorships.

Reviewed repository HEAD: `77db838`; public site: https://tickerapp-five.vercel.app. The repository already contained edits to the data-requirements notes. Suggestions 1, 2 and 10 are excluded from the proposed seven-suggestion completion scope, not implemented.

## Fresh verification

| Check | Result |
|---|---|
| Unit/component/API suite | 575 passed across 86 files |
| TypeScript | Passed |
| ESLint | Passed |
| Production build | Completed as prerequisite to the Playwright production-server run |
| Browser checks | All 14 assertions passed, including seven axe accessibility scans, keyboard navigation, mobile portfolio, identity ambiguity/outage and AI retry flows |
| Browser-run process exit | Windows teardown hung after all assertions passed; the owned process was interrupted. This was not a clean successful command exit. |
| Public readiness/pages | Passed at 12:47 IST on 11 December |
| Protected analytics and FX | Passed: shared configuration, backtest, portfolio risk and dated USD/INR conversion |
| Risk safeguards | Passed: no numeric leverage recommendation and heuristic disclosures preserved |
| Recorded AI evidence gate | Passed: filing 9/9, behavior 4/4, numerical 7/8. This verifies saved reports, not a fresh live model evaluation. |
| npm production dependency audit | Zero reported vulnerabilities; this does not establish absence of all security defects |
| Targeted production failure scenario | Reproduced misleading portfolio subtotal/coverage with synthetic holdings |
| Security headers | HSTS and frame denial present; Content-Security-Policy absent |

Live tests used synthetic holdings only. No user holdings or private documents were submitted. Initial network-sandbox failures were retried successfully with network permission. Browser tests use the demo AI provider and local request budgets; they do not exercise real Groq or Redis under concurrent load. Current hosted CI outcomes, provider billing settings, full manual screen-reader behavior and exhaustive penetration testing were not independently revalidated.

## Findings, in priority order

### 1. High: incomplete portfolios can show apparently complete summaries

**Confirmed defect.** `apps/web/components/portfolio/private-portfolio-workspace.tsx:74` skips holdings whose market value is null. The summary at line 114 totals the remaining values and computes coverage against only those remaining values.

Reproduction in a temporary browser on the public deployment: add one AAPL share at cost 200 and one `ZZZZNOTREAL` share at cost 200, then analyze. The card displays `USD holdings $232.45`, `Unrealized P&L $32.45`, and `Coverage 100%`. The unknown holding has no price. The detailed correlation-risk panel correctly refuses incomplete coverage, so the panels convey inconsistent completeness. The API also correctly returns the missing holding and its error; the problem is the summary presentation, not invented backend prices.

**Recommended fix:** label all such summaries as partial, show priced/total holding counts, and distinguish risk coverage among priced holdings from overall portfolio coverage. Do not imply a complete total when an unpriced holding's currency is unknown. Add a browser regression for this exact case.

### 2. Medium: one visitor can exhaust everyone else's request allowance

`apps/web/app/api/ai/research/route.ts:60` uses the shared name `ai-research` with ten requests per minute; portfolio analysis similarly allows ten and backtesting twenty. These budgets protect provider capacity but have no per-user/client fairness layer. AI budgeting occurs before body validation, so malformed requests also consume the common allowance. Repeated requests can make legitimate visitors receive 429 responses. No deliberate quota-exhaustion attack was run against production.

**Recommended fix:** retain the global ceiling and add a trustworthy per-client/session allowance and ingress controls. Treat Redis outages as availability failures where possible rather than displaying only a generic busy message. Public unauthenticated service on a free tier will still have limited capacity.

### 3. Medium: AI data-handling disclosure is missing at the input

The research form in `apps/web/components/research/stock-research-panel.tsx:298` invites free-text questions but does not explain that hosted questions/context are sent to Groq or advise against entering confidential information. No dedicated privacy page was found in the app routes reviewed. Developer README references are not an adequate substitute for an in-product notice.

**Recommended fix:** add a concise provider/data-flow notice beside the form and a privacy page describing browser storage, server processing, external AI, chart providers and applicable retention settings. Verify provider settings before making retention or training promises. This is a transparency finding, not a legal-compliance determination.

### 4. Medium: security hardening can be improved

`apps/web/next.config.ts` sets several useful headers but no Content Security Policy; the public response confirms its absence. The TradingView embed loads third-party JavaScript, and personal holdings reside in localStorage on the same origin. Consequently, any future same-origin script compromise could expose those locally stored holdings. No exploitable XSS was demonstrated in this review.

**Recommended fix:** introduce a tested CSP in report-only mode first, then enforce a policy compatible with Next.js and the chart widget. Consider stronger widget isolation. Avoid promising that browser-local storage alone makes information inaccessible to scripts running on the site.

### 5. Medium: monitoring does not continuously verify live AI

`.github/workflows/public-health.yml` runs every six hours. `/api/health` intentionally checks configuration only; protected release probes add real functional checks for other services, but do not call the AI model. `.github/workflows/ai-evaluation.yml` is manual. Groq credential expiry, model changes or exhausted quotas can therefore break research while routine health remains green.

**Recommended fix:** document alert ownership and add a modest, quota-aware AI canary if free limits permit. Separate configuration readiness, dependency availability and model-quality checks. Also fix the reproducible Windows Playwright teardown hang so local release commands finish cleanly. This review did not verify delivery of GitHub failure notifications.

### 6. Accepted limitation: financial/AI validation is useful but narrow

Saved AI results are 9/9 filing checks, 4/4 behavior checks and 7/8 numerical cases; one aggregation error remains. These small public datasets do not establish general accuracy. Filing expectations share the app's SEC retrieval source, so they test preservation rather than independently certifying ingestion. Risk arithmetic has independent reference fixtures, but score thresholds remain heuristic, not calibrated stock-loss probabilities. Regional diagnostics include adverse European VaR evidence. These limitations are already published and should remain prominent.

**Recommendation:** retain the descriptive educational framing, dated evidence and visible caveats. Expand independently checked cases over time. Do not market the seven-suggestion release as investment advice, predictive certification or guaranteed AI accuracy.

### 7. Accepted limitation: portfolio storage and analytics are deliberately bounded

Holdings are saved only in this browser, with manual JSON export/import. They can be lost when browser data is cleared; there is no account sync or managed backup. Portfolio history uses constant current-value weights, excludes fees and is grouped by currency. Reference FX provides indicative valuation, not synchronized live valuation, FX-adjusted realized P&L or cross-currency risk. The implementation discloses these boundaries.

**Recommendation:** preserve these statements in the completion description. Manual backup is adequate for the personal/demo scope; do not describe this as a brokerage ledger or full account-performance system.

### 8. Low: documentation and some product wording lag behind the implementation

README sections still state that public-demo mode disables SEC enrichment and that hosted AI retrieves no financial evidence, while the deployed implementation supports the explicit `SEC_RESEARCH_ENABLED` override. `research-workspace.tsx:380` refers to live provider-backed context despite the sample-data scope. Data-provider notes also retained now-cancelled outreach instructions until this review recorded the cancellation.

**Recommended fix:** align the README, completion checklist and product wording around the final seven-suggestion scope. Clearly separate historical release records from current instructions. Remove obsolete operational instructions instead of relying on readers to infer which paragraph supersedes which.

## Strengths worth retaining

- Demo provenance remains visible; real AI does not receive sample market figures as verified evidence.
- Server-side secrets, bounded request bodies, input validation, response-schema checks and restricted citation URLs provide useful safeguards.
- Shared Redis budgets are atomic and fail closed. Missing data is rejected in correlated risk and converted valuation rather than silently filled.
- Independent arithmetic references, retained failed evaluations and documented assumptions make the analytical work reviewable.
- Accessibility, mobile flows, outage handling and release/rollback procedures have explicit verification coverage.

## Completion recommendation

Call the release a **completed educational/demo equity research application within the seven implemented suggestions**, after addressing the portfolio-summary defect and preferably the medium-priority hardening items. Keep automatic licensed global prices, real equity data throughout and a fully live site explicitly out of scope. Seven of the original ten suggestions are implemented under the agreed definitions; that count is not a claim that 70% of every possible production requirement has been satisfied.
