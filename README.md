# TickerApp

**Equity discovery, explainable risk, portfolio analytics, and AI-assisted research.**

[![Quality](https://github.com/MODRIC1009/TickerApp/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/MODRIC1009/TickerApp/actions/workflows/quality.yml)
[![Public website health](https://github.com/MODRIC1009/TickerApp/actions/workflows/public-health.yml/badge.svg?branch=main)](https://github.com/MODRIC1009/TickerApp/actions/workflows/public-health.yml)

[Explore the application](https://tickerapp-five.vercel.app) · [Market charts](https://tickerapp-five.vercel.app/charts) · [Methodology](https://tickerapp-five.vercel.app/methodology) · [Validation evidence](docs/validation/README.md)

TickerApp is a personal finance-technology project built as a TypeScript monorepo. It brings security discovery, historical risk analysis, strategy backtesting, browser-local portfolios, and structured educational research into one interface. Reusable domain packages separate financial calculations from the web application and its provider integrations.

> **Public deployment:** equity quotes, risk calculations, portfolios, and backtests use labeled sample data. The deployed application uses Groq for real AI responses, dated SEC filing evidence, and separate TradingView market charts. Local Twelve Data mode supports the worldwide security directory and provider-backed quotes/history where the configured plan permits. Chart data is never used as an input to TickerApp calculations.

## Investment lab

Open `/lab` to compare stocks, search issuer filings and test portfolio allocations. The [research guide](research/README.md) explains the separate stock and regional models, their limitations and how to reproduce the Python experiments.

On 8,645 held-out regional observations, XGBoost reduced Brier loss from 0.1888 to 0.1829 for a 5% drawdown over 20 sessions. F1 was 0.249 at a 50% threshold. Overlapping windows reduce the effective sample size. The snapshot ends on 30 October 2026 and provides historical research context only.

## Contents

- [Capabilities](#capabilities)
- [Project status](#project-status)
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Analytical methodology](#analytical-methodology)
- [Quality and validation](#quality-and-validation)
- [Security and privacy](#security-and-privacy)
- [Deployment and operations](#deployment-and-operations)
- [Development workflow](#development-workflow)
- [Documentation](#documentation)

## Capabilities

| Area | What is implemented |
| --- | --- |
| Security discovery | Worldwide directory in Twelve Data mode, preferred-listing selection using SEC/NSE/ASX references and explicit issuer mappings, secondary-symbol redirects, security-type filtering, live OpenFIGI identity lookup, and explicit handling of ambiguity. |
| Equity analysis | Historical charts, explainable risk components, observation dates, input coverage, and explicit unavailable states. |
| Stock comparison | Local watchlists, filing ratios, momentum filters, SEC passages and an individual drawdown experiment that withholds unsupported estimates. |
| Portfolio experiments | Five allocation methods, a sampled efficient frontier, correlation heatmap, 10,000 block-bootstrap scenarios, walk-forward comparisons, sensitivity analysis and report exports. |
| Regional research | DuckDB and Parquet pipeline, six classifier configurations, volatility and downside models, regime analysis, calibration, drift and TreeSHAP explanations. |
| Strategy backtesting | Indicator strategies, next-observation execution, transaction costs, returns, drawdowns, and trade outcomes. |
| Portfolio workspace | Browser-local holdings, JSON import/export, valuation by currency, concentration, correlations, volatility, drawdown, and tail-loss estimates. |
| Reference FX | Optional reporting-currency valuation using dated Frankfurter/ECB reference rates, with incomplete conversions withheld. |
| AI research | Groq-powered educational answers, validated structured output, optional SEC filing facts, and citations restricted to supplied evidence. |
| Market charts | Separate TradingView charts with provider branding, provider-controlled coverage and delays, retry handling, and an external-link fallback. |
| Operational safeguards | Shared Redis request budgets, input validation, security headers, automated quality gates, scheduled functional checks, and documented recovery. |

The public equity samples are **AAPL, MSFT, NVDA, and RELIANCE**. Vercel enables the worldwide reference directory independently, so discovery is not restricted to those four samples. Additional listings show their company and exchange metadata; finding a listing does not grant quote/history access or enable live TickerApp equity calculations.

## Project status

**All seven requirements in the agreed project scope are implemented.** This is **7 of the original 10 suggestions**, with AI evaluation, global identity lookup, and risk validation completed under the documented [free-alternative acceptance scope](docs/free-alternatives.md).

The three excluded requirements are a verified free global equity feed licensed for public display, real equity data throughout the application, and an entirely live-data website. These remain unimplemented. A qualifying data source and its permissions must be verified before that scope can change.

The latest completion review also explicitly excludes authoritative primary-exchange assignment for every worldwide stock. The project is complete within this agreed scope; universal primary-listing verification and licensed global live-data coverage are not claimed. Passing the defined checks is not a guarantee of zero future defects.

The project uses free service tiers; capacity, availability, and quotas still apply. The [completion checklist](docs/completion-checklist.md) records the current release, evidence, exclusions, and historical decisions.

## Architecture

The application uses **Next.js 16, React 19, TypeScript, Tailwind CSS, and Recharts**. The repository uses **npm workspaces** and **Node.js 24**, with Vitest for automated tests and Playwright plus axe for browser and accessibility checks.

| Location | Responsibility |
| --- | --- |
| [`apps/web/app`](apps/web/app) | Pages and server-side API routes |
| [`apps/web/lib`](apps/web/lib) | Application orchestration, provider configuration, caching, and request protection |
| [`apps/web/components`](apps/web/components) | Interface components and interactive workspaces |
| [`packages/shared`](packages/shared) | Shared types and domain contracts |
| [`packages/market-data`](packages/market-data) | Provider adapters, instrument identity, exchanges, and trading sessions |
| [`packages/analytics`](packages/analytics) | Risk, returns, indicators, strategies, and backtesting |
| [`packages/portfolio`](packages/portfolio) | Positions, transactions, valuation, and currency abstractions |
| [`packages/ai`](packages/ai) | Research prompts, provider adapters, and response validation |
| [`scripts`](scripts) | Release probes, evaluation tools, and reproducible validation |
| [`.github/workflows`](.github/workflows) | Continuous integration and scheduled checks |

Provider credentials remain on the server. Portfolio holdings persist in the browser and are sent to calculation endpoints when analysis is requested. Redis coordinates request budgets and supported provider caches; it is not a user-portfolio database. The external chart runs in an isolated frame, separate from the analytical data pipeline.

## Quick start

### 1. Install dependencies

Install Node.js 24, then run:

```sh
git clone https://github.com/MODRIC1009/TickerApp.git
cd TickerApp
npm ci
```

### 2. Configure the environment

Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local`:

```powershell
# PowerShell
Copy-Item apps/web/.env.example apps/web/.env.local
```

On macOS or Linux, use `cp apps/web/.env.example apps/web/.env.local` instead. For the sample-data setup, add or confirm:

```dotenv
PUBLIC_DEMO_MODE=1
MARKET_DATA_PROVIDER=demo
AI_PROVIDER=demo-ai
REQUIRE_SHARED_STORE=0
```

This setup needs no API keys for sample equity analytics or template research. External charts, identity lookup, and reference FX require network access. Enable Groq separately for real AI responses.

### 3. Start the application

Run from the repository root:

```sh
npm --workspace apps/web run dev -- --port 3100
```

Open **http://localhost:3100** and keep the terminal running. If PowerShell blocks npm scripts, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`.

For a local production build, run `npm run build` followed by `npm start`; the production server defaults to port **3000**.

## Configuration

Use `apps/web/.env.local` locally and server-side environment variables on the hosting platform. Restart the development server after changing configuration. Never commit credentials or put provider keys in `NEXT_PUBLIC_` variables.

| Setting | Purpose |
| --- | --- |
| `PUBLIC_DEMO_MODE=1` | Forces sample equity data and retains contextual disclosures. Use for the current public scope at build time and runtime. |
| `MARKET_DATA_PROVIDER=demo` | Selects the sample market-data adapter for local development. |
| `SECURITY_DIRECTORY_PROVIDER=twelve-data` | Enables worldwide reference listings independently of the financial-data provider. Enabled on Vercel while `PUBLIC_DEMO_MODE=1` remains in force. Leave unset for offline sample discovery. |
| `AI_PROVIDER=demo-ai` | Explicit template research for local development; does not call an AI model. |
| `AI_PROVIDER=groq` + `GROQ_API_KEY` | Enables hosted educational AI using `openai/gpt-oss-120b`, including in public-demo mode. |
| `SEC_RESEARCH_ENABLED=1` + `SEC_USER_AGENT` | Enables dated US filing evidence. Supply an application identity and a real contact address for SEC requests. |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Connects shared request protection and supported provider caches. Vercel `KV_REST_API_URL` / `KV_REST_API_TOKEN` aliases are also supported. |
| `REQUIRE_SHARED_STORE=1` | Fails closed when shared storage is missing or unavailable. Enable for public production after verifying the connection. |
| `SHARED_STORE_NAMESPACE` | Optional storage namespace; defaults separate production, preview, and development. |

Configured Groq failures return explicit errors rather than template answers. Sample equity prices and risk scores are withheld from AI prompts. SEC facts are dated financial disclosures, not live market prices.

Keep services on their Free plans and automatic paid upgrades disabled. Live evaluation scripts consume provider quota, so run them deliberately. The [environment template](apps/web/.env.example) includes additional adapter settings.

### Other provider adapters

The Twelve Data adapter supports local/provider development through `MARKET_DATA_PROVIDER=twelve-data` and `TWELVE_DATA_API_KEY`, with public-demo mode disabled. It includes caching, request coalescing, dated fallback observations, and quota safeguards. It is **not enabled as the public equity feed**; a personal API key does not establish public redistribution rights or worldwide coverage.

#### Worldwide directory and preferred listings

With `SECURITY_DIRECTORY_PROVIDER=twelve-data`, discovery loads the provider's worldwide stock directory even when financial calculations use sample data. Local live-provider mode also enables this directory by default. Concurrent cold searches share one request, with a 90-second download timeout and a three-hour process cache. Directory routes allow 120 seconds for the initial download and exchange-reference matching on Vercel. A failed refresh retains the previous directory; an unavailable initial download returns the built-in catalog with an explicit limitation.

Listing selection combines explicit issuer mappings with the SEC ticker/exchange register and official NSE and ASX registers. SEC reference requests require `SEC_USER_AGENT`; this is separate from enabling SEC research. NSE and ASX matches require the exchange, ticker, and normalized company name to agree. Independent register failures preserve successful references. Known secondary links redirect to the selected stock, including Costco's former London link to `COST:XNGS` on Nasdaq.

The directory excludes incomplete records, provider-classified non-stock instruments, and recognizable debt names. It retains country codes, separate preferred-share series, explicitly named share classes, and unrelated companies sharing a ticker. Conflicting references and unresolved identities remain distinct rather than being assigned an unsupported primary market.

The [12 December 2026 directory audit](docs/validation/global-listing-audit.md) processed **217,106 records across 70 exchanges**. Its snapshot selected **113,790 listings**, matched **8,614** selected listings to exchange references, and produced **28,334 secondary-symbol redirects**. These are dated listing counts, not unique companies or guaranteed live-price coverage. **105,176 selected listings lacked a matched exchange reference**; exchange membership alone does not certify a worldwide primary listing. Live counts can change with provider and register updates.

Outside public-demo mode, the AI package also supports an OpenAI-compatible endpoint through `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`. These adapters do not establish that every external service is free or ready for public deployment. Review the [remaining data requirements](docs/remaining-data-requirements.md) before changing the public operating mode.

## Analytical methodology

### Historical risk and backtests

Risk scores describe historical observations using documented components and weights. Input coverage and missing data remain visible. Scores are not calibrated loss probabilities or official ratings; numeric leverage recommendations are disabled.

Indicator strategies execute at the **following observation's close**. A final-observation signal is not filled; predetermined buy-and-hold enters at the first observation. Fees and slippage are modeled, including entry and exit fees in closed-trade P&L. This is a close-price simulation, not an intraday execution model. The public endpoint accepts at most 5,000 observations and a 512 KiB request body.

### Portfolio analysis

Portfolio analytics operate within currency groups using current market-value weights held constant in a hypothetical rebalanced series. Correlated risk requires complete quote/history coverage and at least 20 aligned consecutive return periods; annualization assumes 252 periods per year. Gaps over four calendar days are excluded, which can also exclude genuine extended exchange holidays.

Results include volatility, maximum drawdown, empirical 95% VaR and tail loss, HHI concentration, effective holdings, and pairwise correlations. They do not represent realized account performance or cross-currency risk. A weighted average of individual security scores is separate from the correlated portfolio model.

Optional FX conversion uses ECB reference rates on or before each holding's quote date, with a maximum seven-day gap. Missing or unsupported conversions withhold the converted total. These are indicative reference values, not executable rates, synchronized valuations, or FX-adjusted profit/loss. Converting sample equity prices does not make the resulting valuation live.

The public [methodology page](https://tickerapp-five.vercel.app/methodology) and [validation reports](docs/validation/README.md) document assumptions, empirical diagnostics, and adverse results.

## Quality and validation

Local verification on **31 December 2026** passed **635 Vitest tests across 95 files**, **4 Python tests** and **21 Playwright checks**, including accessibility scans. Type checking, lint and the production build passed. A local production-mode check of `AA:XNYS` returned seven SEC facts and a Groq response without sample price history. Workflow badges reflect the remote branch separately.

| Evidence | Recorded result and interpretation |
| --- | --- |
| AI evaluation | 9/9 filing checks, 4/4 behavioral checks, and 7/8 reviewed numerical cases. The numerical miss and earlier failed runs are retained; this is a bounded evaluation, not general accuracy certification. |
| Instrument identity | 20/21 reference listings returned a unique provider match; ambiguity stays explicit. A FIGI match does not certify a primary listing or benchmark. |
| Worldwide directory | All 217,106 snapshot records processed; five structural checks passed for venue-qualified symbols, allowed security types, visible redirect targets, no redirect chains, and country-code retention. Fresh local searches verified US, Indian, and Australian examples and the Costco redirect. |
| Risk validation | Independent arithmetic references and empirical diagnostics across five regional research histories. These do not establish calibrated issuer-level scores. |
| Production checks | Public pages, security headers, protected analytics, reference FX, historical-risk safeguards, shared storage, and real AI responses. |

Run the local quality checks from the repository root:

```sh
npm run typecheck
npm run lint
npm test
node scripts/check-ai-acceptance.mjs
npx playwright install chromium
npm run test:e2e
```

`check-ai-acceptance.mjs` validates committed evidence without live AI calls. The end-to-end runner builds the application, starts a dedicated sample-mode production server on port **3102**, runs browser checks, and stops its server. Stop the development server before this run because both use the application's `.next` directory. Third-party chart internals are outside the accessibility audit.

The [Quality workflow](.github/workflows/quality.yml) installs dependencies and runs type checks, lint, tests, evidence validation, a production build, and browser checks. Live evaluation and research-diagnostic commands are documented in the [validation guide](docs/validation/README.md).

## Security and privacy

- **Local portfolio storage:** holdings stay in the browser between sessions, with JSON backups for portability. There are no accounts or cross-device synchronization; the development-only shared-memory portfolio API is disabled in production.
- **Shared request protection:** client limits apply before body parsing, and shared capacity limits apply after input validation. Redis outages return `503`; exhausted allowances return `429`.
- **Trusted ingress:** Vercel client addresses are validated and hashed for rate-limit keys. Other deployments use one unidentified-client bucket until a trusted ingress is implemented. Shared networks share an allowance.
- **Browser protections:** per-request script nonces, an enforced Content Security Policy, security headers, and dynamically rendered non-cached HTML. Inline styles remain permitted for UI/chart styling.
- **Chart isolation:** sandboxed loading and an allowlisted cross-origin renderer separate the external chart from the parent page and its portfolio storage.
- **Data handling:** research questions and holdings are not persisted to Redis. External providers have their own data practices; see the [privacy page](https://tickerapp-five.vercel.app/privacy).

Application limits complement platform ingress protection. They do not provide unlimited availability or eliminate distributed abuse.

## Deployment and operations

The public application runs on **Vercel Hobby**, with **Upstash Free** for shared storage and **Groq Free** for hosted AI.

For the existing Vercel monorepo setup:

1. Select `apps/web` as the root directory, Next.js as the framework, and Node.js 24 as the runtime.
2. Enable workspace files outside the root directory. [`apps/web/vercel.json`](apps/web/vercel.json) installs dependencies from the monorepo root and enables public-demo mode at build time and runtime.
3. Configure server-side credentials for each intended environment, verify shared storage, and enable `REQUIRE_SHARED_STORE=1` for the hosted public service.
4. Stage the deployment, verify it, then promote the tested URL.

Using an authenticated Vercel CLI, stage a release from the repository root:

```sh
vercel deploy --prod --skip-domain
```

Set `CHECK_BASE_URL` to the staged deployment's HTTPS URL, then run:

```sh
node scripts/check-public.mjs
node scripts/check-release.mjs
node scripts/check-free-alternatives.mjs
```

Verify portfolio, research, and chart interactions before running `vercel promote <tested-url>`. If a release regresses, promote the last verified Ready deployment, repeat the checks, and revert the offending source change before the next release. The current release and rollback target are in the [completion checklist](docs/completion-checklist.md). Keep deployment credentials and ignored environment files out of commits and reports.

### Monitoring and recovery

`/api/health` reports configuration readiness; it does not probe provider connectivity. The [public health workflow](.github/workflows/public-health.yml) supplements it every six hours with page/header checks, protected analytics and FX probes, risk safeguards, and one real AI question. Failed AI checks retain an artifact.

The owner reviews failed Actions runs and configures notifications. Notification delivery has not been verified, and GitHub schedules can be delayed or disabled. This is periodic functional verification, not continuous monitoring or an uptime guarantee. Alias-based rollback has been exercised; a deliberate production-failure drill has not.

## Development workflow

Keep reusable calculations in `packages/*` and application orchestration in `apps/web/lib`. Preserve instrument identity, data provenance, dated observations, and explicit unavailable states. Add regression coverage when changing calculations, provider behavior, or request handling.

Create a focused branch, run the relevant checks, and open a pull request against `main`. The protected branch requires the **`quality`** check, an up-to-date branch, and resolved review conversations. Protection applies to administrators; force pushes and branch deletion are disabled. This is a solo-maintained project, so a second approving reviewer is not required.

Read [`apps/web/AGENTS.md`](apps/web/AGENTS.md) before changing application code. Keep secrets, `.next`, `.vercel`, local caches, and generated test artifacts out of source control.

## Documentation

| Document | Purpose |
| --- | --- |
| [Completion checklist](docs/completion-checklist.md) | Current scope, release evidence, historical decisions, and rollback target |
| [Free-alternative acceptance scope](docs/free-alternatives.md) | Accepted implementation boundaries and research sources |
| [Validation guide and reports](docs/validation/README.md) | Reproducible AI, identity, and risk evaluations, including failures |
| [Global listing audit](docs/validation/global-listing-audit.md) | Full-directory counts, exchange references, selection safeguards, unresolved identities, and reproduction instructions |
| [Project review and remediation](docs/project-review-2026-12-11.md) | Findings, hardening changes, and verification |
| [Remaining data requirements](docs/remaining-data-requirements.md) | Requirements for a future live global equity-data deployment |
| [Environment template](apps/web/.env.example) | Server-side configuration reference |

---

Built and maintained by **Nihal** ([MODRIC1009](https://github.com/MODRIC1009)).

TickerApp is an educational analytical tool, not financial advice. Historical simulations and model outputs do not guarantee future performance.
