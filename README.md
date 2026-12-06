# TickerApp

A TypeScript platform for security discovery, explainable quantitative risk, portfolio analysis, strategy backtesting, and research.

**[Open the public demonstration](https://tickerapp-five.vercel.app)**

The public website runs on Vercel Hobby with four sample securities, simulated market data, and optional Groq-powered educational AI research. It is not a live global-market data service. Your browser stores portfolio holdings locally. Upstash Free supplies shared request protection; no paid market-data provider is enabled.

[Market chart explorer](https://tickerapp-five.vercel.app/charts) embeds TradingView's official free chart with its branding. Visitors can search supported securities within the widget; exchange coverage and delays are controlled by TradingView. Public stock pages use this separate market chart instead of the synthetic demo graph. Its data is not scraped, stored, or used by TickerApp risk/portfolio calculations, which remain explicitly sample-based. A direct chart link is provided if the embed cannot load. Native historical charts sort and validate observations and apply ranges relative to the latest available session without inventing missing prices.

## Project structure

| Directory | Responsibility |
| --- | --- |
| [apps/web](apps/web) | Next.js application, UI, API routes, and service orchestration |
| [packages/shared](packages/shared) | Shared types and domain contracts |
| [packages/market-data](packages/market-data) | Providers, instrument identity, exchanges, and trading sessions |
| [packages/analytics](packages/analytics) | Risk, returns, indicators, strategies, and backtesting |
| [packages/portfolio](packages/portfolio) | Portfolio calculations, transactions, and currency abstractions |
| [packages/ai](packages/ai) | Research prompts, validation, and provider adapters |
| [.github/workflows](.github/workflows) | Automated quality checks |

## Run locally

Use Node.js 24. Run these commands from the repository root:

```sh
npm ci
npm --workspace apps/web run dev -- --port 3100
```

Open <http://localhost:3100>. Keep the server running while using localhost.

Copy [apps/web/.env.example](apps/web/.env.example) to `apps/web/.env.local` and configure the providers you intend to use. Never commit secrets or expose provider keys through `NEXT_PUBLIC_` variables.

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm start
```

The production server defaults to port 3000. GitHub Actions runs type checking, lint, tests, and the build.

Browser regression tests run a separate public-demo production server on port 3102 and verify discovery, backtesting, portfolio persistence/analysis, and external-chart failure handling. Install the test browser once with `npx playwright install chromium`. These tests do not establish live exchange coverage or third-party widget availability.

## Operating modes

### Public demonstration

Set `PUBLIC_DEMO_MODE=1` in Vercel for both production and preview, at build time and runtime. This setting forces offline sample market data, disables SEC enrichment, and displays a demonstration notice. Research defaults to templates; hosted AI requires the explicit Groq opt-in below. Supported samples are AAPL, NVDA, MSFT, and RELIANCE.

Optional hosted educational AI: set `AI_PROVIDER=groq` and store `GROQ_API_KEY` as a server-only Vercel Secret (or in ignored `apps/web/.env.local` locally). Keep the Groq organization on its Free plan. The adapter uses `openai/gpt-oss-120b` at Groq's fixed API origin with JSON output, a completion cap, and request timeouts. In sample-data mode it withholds synthetic quotes and risk scores from the model. It does not retrieve live financial evidence. Missing credentials and exhausted quotas return errors rather than template answers. Free-tier capacity is limited; the application cannot prevent charges if the account owner later upgrades the provider account. Test a preview before enabling production and redeploy after changing environment variables. Never use a `NEXT_PUBLIC_` prefix for keys.

Vercel project settings: root directory `apps/web`, Next.js, Node.js 24, and workspace files outside the root enabled. [apps/web/vercel.json](apps/web/vercel.json) installs the complete monorepo dependencies. [.vercelignore](.vercelignore) excludes environment files, local caches, and generated output from CLI uploads.

TickerApp equity calculations use sample inputs in public mode. Request protection uses the configured shared Redis database, optional FX valuation uses Frankfurter, hosted AI uses Groq when explicitly configured, and the separate chart widget uses TradingView. Free-tier limits still apply; free hosting does not provide unlimited capacity or guaranteed uptime.

### Local provider mode

Use `MARKET_DATA_PROVIDER=twelve-data` and `TWELVE_DATA_API_KEY` for supported real market data. Public redistribution requires appropriate provider and exchange permission; a personal API key is not a public-display license.

Free-plan safeguards include:

- A shared single-server request budget of eight requests per rolling minute and 800 per UTC day.
- On-demand dashboard quotes and status checks that spend no provider credits.
- Fifteen-minute quote caching, request coalescing, and persisted local market data in ignored `.ticker-cache` directories.
- Dated fallback observations during provider outages and historical risk calculations when fresh quotes are unavailable.
- Periodic cache cleanup and graceful fallback to memory when disk writes fail.

Without Redis, the local counter is limited to one server. With Redis, provider quotas and observations are shared across app instances using the same database. Neither counter can see other applications using the same provider key outside this system. A new stock without saved history may remain unavailable until credits reset. Public live-data deployment still requires verified provider and exchange permissions.

## Features and limits

**Discovery:** search and the directory select one preferred listing per matched company/share class. Known catalogued home exchanges take priority. The provider lacks universal issuer IDs and primary-listing flags, so other selections use documented venue/currency preferences. Unrelated companies sharing a ticker and explicit share classes remain separate.

**Risk and strategies:** deterministic calculations expose component weights, confidence, drivers, and observation dates. Missing inputs remain identified. Backtests distinguish percentage returns, percentage drawdowns, monetary losses, and closed trades.

Indicator-based backtests execute signals at the following observation's price; a signal on the final observation is not filled. Predetermined buy-and-hold enters at the first observation. This is a next-observation close-price model, not an intraday execution simulator. Closed-trade P&L includes entry and exit fees. Input timestamps must be strictly increasing and unique. The public backtest endpoint limits requests to 512 KiB, 5,000 observations, and a shared Redis budget when configured. Application budgets do not replace ingress DDoS protection.

**Portfolios:** add holdings, calculate valuation and risk, and export/import JSON backups. Values are grouped by currency without invented FX conversions. Weighted security-risk averages do not model portfolio correlations. There are no accounts or cross-device synchronization. The development-only shared-memory portfolio API is disabled in production.

The separate portfolio-risk panel models correlated returns for each currency group: annualized volatility, maximum drawdown, empirical 95% VaR/tail loss, concentration (HHI), effective holdings, and a pairwise correlation matrix. It uses the longest consecutive shared daily-return segment (at least 20 periods), matches both endpoints, and excludes gaps longer than four calendar days. This conservative rule can omit genuine extended exchange holidays. Complete quote/history coverage is required for every holding. Current market-value weights are held constant in a hypothetical rebalanced series; this is not the user's realized account return. Annualization assumes 252 periods per year. Public-demo inputs still produce illustrative results, not live investment risk.

Optional reporting-currency valuation uses free [Frankfurter](https://frankfurter.dev/) ECB reference rates dated on or before each holding's quote date, with a maximum seven-day gap. Unsupported currencies, missing prices, invalid FX responses, and outages withhold the total; original-currency results remain available. Reference conversion is indicative, not an executable FX quote. Different quote dates do not constitute a synchronized valuation. This does not calculate FX-adjusted profit/loss or cross-currency portfolio risk. Sample equity prices still produce sample valuations even when converted with real FX rates.

## Operations and recovery

The [original ten-item completion checklist](docs/completion-checklist.md) records implementation evidence and remaining blockers. Shared Upstash Redis support is available for cross-instance request budgets, provider quota reservations, and market-data caching. Configure the server-only REST URL/token (or Vercel KV aliases), verify with `scripts/check-shared-store.mjs`, then set `REQUIRE_SHARED_STORE=1` to fail closed when storage is missing or unavailable. Research questions and holdings are not persisted to Redis. Keep the database on Free with automatic upgrades disabled.

`/api/health` reports configuration readiness and sample-data mode without calling providers or exposing credentials. It does not establish provider availability or data freshness. [Public health workflow](.github/workflows/public-health.yml) runs every six hours and can be dispatched manually in GitHub Actions. It checks readiness and the four public workspace pages without spending AI credits. GitHub may delay scheduled runs; this is not continuous monitoring or an uptime guarantee. Run `node scripts/check-public.mjs` for an immediate check.

For a release, stage with `vercel deploy --prod --skip-domain`, run the health script with `CHECK_BASE_URL` set to that deployment's HTTPS URL, verify portfolio and research interactions, then use `vercel promote <tested-url>`. If a release regresses, promote the last verified Ready deployment and rerun the checks. Review runtime errors and revert the offending Git commit before the next release. Never copy secrets into a rollback command or report. The promotion workflow has been exercised; a deliberate production-failure recovery drill has not.

**Research:** local provider mode supports an OpenAI-compatible endpoint through `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`. Available server-side quotes, risk measurements, and US SEC facts ground the prompt. Identical requests share a short process cache. Schema validation does not guarantee factual correctness. Local Ollama requires a reachable running server and has not met the desired public-service latency. The public demo defaults to templates; explicitly configured Groq provides generated educational answers without sample figures or live financial evidence.

## Development

Keep reusable financial calculations in the packages, and application orchestration in `apps/web/lib`. Preserve instrument identity, data provenance, and explicit unavailable states. Add regression coverage for calculation and provider behavior changes. Run the quality checks before publishing changes.

TickerApp is an educational analytical tool, not financial advice. Model scores and historical simulations are not official ratings or guarantees of future performance.

Created by **Nihal** — [GitHub repository](https://github.com/MODRIC1009/TickerApp).
