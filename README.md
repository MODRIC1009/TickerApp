# TickerApp

A full-stack **global equity intelligence and quantitative analytics platform** built as a TypeScript monorepo. TickerApp combines market-data ingestion, reusable analytics, portfolio intelligence, strategy/backtesting tools, quantitative risk scoring, and a Next.js product experience.

> **Status:** Working local release with global directory discovery, provider-backed company profiles, quantitative risk, private browser portfolios, and grounded AI research. Public launch still requires hosting, suitable market-data entitlements, and a reachable AI provider. See the release notes below before deploying.

## Release operation

### Public demonstration deployment

The Vercel configuration in `apps/web/vercel.json` enables `PUBLIC_DEMO_MODE=1` at build time and runtime. This forces offline sample market data and template research, ignores live provider credentials, disables SEC enrichment, and displays a site-wide demonstration notice. The public directory includes the four supported sample securities. The local `.env.local` remains unchanged and is excluded from deployment, together with caches and legacy artifacts.

This mode needs no market-data, AI, or database subscription. It is intended for a personal noncommercial Vercel Hobby project within its free limits; exceeding those limits can interrupt availability. It is not the completed live global-market service. Real hosted AI and public-display market data require separately verified free entitlements. Portfolio holdings remain browser-local; no shared database is needed for the demo.

In Vercel project settings, use root directory `apps/web`, Next.js framework, Node.js 24, and include workspace files outside the root directory. Deploy the complete repository so the sibling packages and root lockfile are available. Never upload local environment files or cached provider data.

Use Node.js 24 and run `npm ci`, `npm test`, `npm run lint`, `npm run typecheck`, then `npm run build`. Start the production server with `npm start` (default port 3000). For local development use `npm run dev`.

Copy [the environment template](apps/web/.env.example) to `apps/web/.env.local`. Set `MARKET_DATA_PROVIDER=twelve-data` and the server-only `TWELVE_DATA_API_KEY` for real data. Directory coverage is not a guarantee that your plan includes quotes, historical prices, or profiles for every listing. Never expose API keys through `NEXT_PUBLIC_` variables.

- **Discovery:** `/markets` and both search APIs share one preferred-listing directory while retaining exchange-qualified links. Matching issuer names and receipt variants collapse to one listing; catalogued home exchanges take priority, then deterministic venue/currency preferences. Exact ticker matches take precedence over substring matches. Explicit share classes and unrelated companies sharing a ticker remain separate. The feed lacks universal issuer IDs and primary-listing flags, so this is a preferred-listing policy, not verified primary-market coverage for every company. Fallback coverage is labeled when the directory is unavailable. Company profiles load on demand to save credits.
- **Risk:** risk scores are model outputs, not official ratings. Benchmark returns are paired by observation period. Missing USD liquidity conversions remain unknown. Backtests report return percentages and percentage drawdowns separately from monetary losses; closed-trade counts exclude open positions.
- **Portfolios:** the current `/portfolio` saves holdings privately in that browser, with JSON backup/import and on-demand analysis. Values remain grouped by currency; no invented FX conversion or covariance-adjusted portfolio risk is presented. There are no accounts or cross-device sync. The legacy shared-memory portfolio service is disabled in production.
- **AI:** configure `AI_PROVIDER`, `AI_BASE_URL` (OpenAI-compatible endpoint), `AI_API_KEY`, and `AI_MODEL`. `demo-ai` is illustrative. A localhost Ollama endpoint is suitable only when reachable from the application server; it does not move to a cloud host with your code. Research uses server-verified instrument/quote data, calculated risk, and available SEC facts. Repeated identical requests share a five-minute process cache. Generated text still needs evaluation; schema validation is not factual verification. SEC enrichment currently covers verified US listings only.
- **Free-plan operation:** no paid services are provisioned. A shared single-server budget reserves at most eight requests per rolling minute and 800 per UTC day. Dashboard quote panels load only when requested, and status checks do not call the provider. Quotes are reused for 15 minutes. Server-side `.ticker-cache` files preserve market data and the local request counter across restarts; no keys or portfolio data are saved there. Storage failures fall back to memory. Cache files are pruned periodically, retaining at most 2,000 data files after cleanup and removing files older than 48 hours. Normal expired entries are eligible for outage fallback for up to 24 hours after expiry. Historical fallback can reuse the last overlapping window, with actual observation dates displayed. AAPL, NVDA, and MSFT primary aliases share requests. Historical risk can still be calculated without a quote, with missing-input limitations. Free-only company-profile requests are blocked before consuming credits.

The local budget cannot see requests made by other programs using the same key, and it is not a distributed limiter. Provider-enforced cooldowns still apply. A never-loaded stock may remain unavailable when the quota is exhausted; saved data is not guaranteed fresh. The free-plan design needs no paid upgrade, but cannot provide unlimited worldwide live data. Directory refresh failures back off and expose stale/fallback status.

### Public launch requirements

The application needs a Node.js host; static-only hosting cannot run these API routes. Configure runtime secrets on the host, build from the monorepo root, and use `npm start`. Put HTTPS and a reverse proxy or managed ingress in front of a self-hosted server. Configure ingress request/body limits and per-client abuse protection before opening paid AI endpoints to the public. The built-in request budgets and caches are process-local; multiple instances require a shared quota/cache service to enforce an account-wide provider budget.

Choose a hosted AI model and evaluate latency and answer quality against representative questions before promising fast responses. The local model tested during this release took roughly 86 seconds for a research answer. Confirm Twelve Data plan coverage and permission to display/redistribute market data to public visitors. Provision persistent authenticated storage if adding account-based portfolios; the current browser-local design intentionally does not provide that feature.

GitHub Actions runs type checking, lint, tests, and the production build. Keep the previous Git commit available for rollback. A successful local build is not evidence that a deployment or its live credentials work; verify directory → listing → quote/history/risk → portfolio analysis → AI on the deployed URL.

## Product vision

TickerApp is designed to evolve from a ticker lookup tool into a research and decision-support terminal:

- **Discover** instruments across supported exchanges and providers.
- **Understand** price, volume, volatility, risk, and market context.
- **Analyze** portfolios, strategies, drawdowns, returns, and risk-adjusted performance.
- **Research** securities with a dedicated AI/research layer.
- **Explain** quantitative risk through transparent components and drivers.
- **Operate** through a modern web application backed by provider-aware APIs.

This is an analytical decision-support product, **not financial advice**.

---

## Architecture

```text
TickerApp
├── apps/web
│   ├── Next.js application
│   ├── Product UI
│   ├── API routes
│   └── Market-data / risk orchestration
│
├── packages/shared
│   └── Canonical shared types and domain contracts
│
├── packages/market-data
│   ├── Provider abstraction
│   ├── Demo provider
│   ├── Twelve Data provider
│   ├── Instrument normalization / identity
│   ├── Exchange catalog and resolution
│   ├── Historical data validation
│   └── Market-session / trading-calendar utilities
│
├── packages/analytics
│   ├── Returns
│   ├── Statistics
│   ├── Technical indicators
│   ├── Performance metrics
│   ├── Drawdown / Sharpe / Sortino / volatility
│   ├── Strategy signals
│   ├── Backtesting
│   ├── Portfolio analytics
│   └── Quantitative risk engine
│
├── packages/portfolio
│   └── Portfolio-domain functionality
│
└── packages/ai
    └── AI/research integration layer
```

### Data flow

```text
External market-data provider
          │
          ▼
   Market Data Provider
          │
          ▼
 MarketDataService / Registry
          │
          ├───────────────┐
          ▼               ▼
   Next.js API       Analytics Engine
          │               │
          │               ├── returns
          │               ├── indicators
          │               ├── performance
          │               ├── backtests
          │               └── risk
          │
          ▼
      Web Product
```

The application keeps provider-specific behavior behind the market-data abstraction so analytics and UI code do not depend directly on a vendor API.

---

## Current capabilities

### Market data

- Provider abstraction and registry.
- Demo market-data provider for development.
- Twelve Data provider for live/external data when configured.
- Instrument search and canonical instrument identity.
- Quotes and historical OHLCV data.
- Exchange catalog and exchange resolution.
- Market-session status and trading calendars.
- Provider health/status reporting.
- Historical interval and date-range validation.
- Fast local catalog search before consuming provider search quota.
- Search-result normalization and deduplication.
- Short-lived request caching and in-flight request coalescing.
- Stale quote recovery when the external provider is temporarily rate limited.

### Quantitative analytics

Reusable analytics modules cover:

- Simple and cumulative returns.
- Annualized returns.
- Sample variance and standard deviation.
- Covariance and correlation.
- Annualized volatility.
- Sharpe and Sortino ratios.
- Drawdown and maximum drawdown.
- SMA and EMA.
- Momentum and ROC.
- RSI.
- ATR.

### Strategy and backtesting

The analytics package includes a strategy/backtesting layer capable of producing:

- Equity curves.
- Trade records.
- Position sizing.
- Transaction fees.
- Slippage.
- Realized P&L.
- Win rate.
- Profit factor.
- Annualized return.
- Volatility.
- Sharpe / Sortino ratios.
- Maximum drawdown.

Performance statistics are calculated from the **strategy equity curve**, rather than incorrectly treating the underlying asset price as the strategy's performance series.

### Quantitative risk engine

The risk engine combines six weighted components:

| Component | Weight |
|---|---:|
| Systematic risk | 20% |
| Volatility | 22% |
| Drawdown | 20% |
| Liquidity | 13% |
| Tail risk | 15% |
| Price behavior / momentum | 10% |

The engine exposes:

- Risk score from 0–100.
- Five risk groups: Very Stable, Stable, Moderate, Risky, Very Risky.
- Indicative leverage output.
- Confidence score.
- Beta and benchmark correlation.
- 30D / 60D / 90D annualized volatility.
- Downside deviation.
- Maximum and current drawdown.
- Historical 95% VaR and CVaR.
- 30-session momentum.
- Top risk drivers with explanations.
- Component scores, weights, and contributions.

The risk service currently uses approximately one year of daily history and, for supported US instruments, uses **SPY** as the benchmark when benchmark history is available.

Risk outputs are deliberately explainable and include provenance such as provider, quote timestamp, history range, bar count, and benchmark information.

---

## Production hardening

The current `main` branch includes the Phase 6 product implementation plus follow-up hardening based on real runtime behavior:

- Global search prefers the canonical local catalog for known instruments, avoiding unnecessary provider latency and quota consumption.
- Provider search results are normalized and deduplicated before reaching the UI.
- Common exchange identifiers and provider exchange names are mapped to canonical exchange IDs.
- Search requests are cached briefly and concurrent identical requests are coalesced.
- Market-data requests use bounded cache windows and can return stale cached quotes during provider rate limiting when a usable quote already exists.
- Known catalog instruments can be resolved without spending a provider request.
- The default portfolio is initialized for the product workspace instead of producing an avoidable missing-portfolio state.
- Regression tests cover search normalization, provider caching/rate-limit behavior, and core product flows.
- GitHub Actions runs typecheck, lint, tests, and production build on `main`, development branches, and pull requests.

External-provider availability remains an external dependency. If a provider quota is exhausted and no cached data exists, the UI intentionally reports the unavailable-data state rather than fabricating a quote or historical series.

---

## Monorepo commands

Prerequisites:

- Node.js 24+
- npm 11+

Install dependencies:

```bash
npm ci
```

Run the web application:

```bash
npm run dev
```

Run type checking:

```bash
npm run typecheck
```

Run linting:

```bash
npm run lint
```

Run the test suite:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

The repository also runs these checks through GitHub Actions for pushes to `main` and development branches and for pull requests.

---

## Market-data configuration

Development defaults to the demo provider when no provider is configured.

For Twelve Data:

```env
MARKET_DATA_PROVIDER=twelve-data
TWELVE_DATA_API_KEY=your_api_key
```

See `apps/web/.env.example` for the supported application environment variables.

Production intentionally requires an explicit `MARKET_DATA_PROVIDER` configuration rather than silently falling back to demo data.

If Twelve Data is rate limited, TickerApp will use eligible cached data when available. It will not manufacture missing market data; a provider-unavailable state is shown when neither live nor cached data is usable.

---

## API surface

The Next.js application exposes provider-aware market-data endpoints for functionality such as:

- instrument search
- instrument details
- quotes
- historical prices
- exchange listing
- provider status
- market session status
- quantitative risk analysis

API responses use explicit success/error envelopes where appropriate and validate request input before calling external providers.

---

## Testing philosophy

Tests focus on deterministic quantitative behavior and important edge cases, including:

- insufficient observations
- invalid prices
- invalid OHLC relationships
- constant-return Sharpe behavior
- drawdown calculations
- indicator windows
- benchmark correlation and beta
- risk confidence degradation with limited history
- VaR/CVaR availability
- explainable risk-component contributions
- weighted risk-score consistency
- provider response normalization
- exchange resolution
- market-data cache expiry and stale-cache recovery
- search-result deduplication
- portfolio initialization and valuation flows

The goal is to keep the financial calculations deterministic, testable, and independent from the web UI.

---

## Repository history

TickerApp began as a Python/Streamlit ticker analytics project based on a static 1,591-ticker dataset. The project has since been rebuilt into a modular TypeScript monorepo with provider abstraction, reusable quantitative analytics, strategy/backtesting infrastructure, portfolio intelligence, AI/research foundations, and a Next.js product layer.

The old Python application, static dataset, documentation, and early portfolio module are preserved in [legacy/streamlit](legacy/streamlit/README.md). They are an archive, not the active website. The repository root runs the single TypeScript application through `npm run dev`, `npm run build`, and `npm start`.

### Phase branch consolidation

All phase branches are consolidated into `main`; they are retained as historical milestones. Continue new development from `main` instead of treating each phase as a separate project.

| Branch group | Integration decision |
| --- | --- |
| `codex/ticker-phase-01-foundation-v2` through `codex/ticker-phase-06-product-experience` | Phase 6 contains phases 1–5. Its final tree (`8ebfc12`) exactly matches the existing main squash (`53c76d0`). Retain the newer main implementation and join the original history. |
| `fix/phase6-production-hardening` | Its final tree (`8294ea4`) exactly matches main's squash (`aac5ca0`). Retain later caching, discovery, and portfolio improvements. |
| `fix/phase6-runtime-issues`, `fix/phase6-search-quality` | Earlier search, exchange, dependency, and portfolio fixes are superseded by the subsequent hardening and current global directory/private portfolio implementation. Preserve their history without restoring obsolete versions. |
| `fix/global-search-catalog-fallback`, `fix/production-hardening`, `fix/runtime-errors-search-portfolio` | Already ancestors of main. |
| `fix/ai-research-timeout-body` | Response-body timeout and deferred risk effect already present; incorporate the additional aborted-signal check and cover non-AbortError transport failures. |
| `codex/ticker-flagship`, `codex/ticker-phase-01-foundation` | These share the early Python portfolio work. Preserve the module, tests, and retired workflow in the legacy archive; the current application uses the TypeScript analytics and portfolio packages. |

The merge intentionally preserves current main on overlapping files: replaying old phase snapshots would undo subsequent fixes. The original commits remain reachable through main's consolidated ancestry.

---

## Development principles

1. **Provider independence** — analytics must not be coupled to one data vendor.
2. **Deterministic quantitative logic** — financial calculations belong in reusable, testable packages.
3. **Explicit data quality** — insufficient or invalid data should be represented rather than silently fabricated.
4. **Explainability** — risk outputs should expose their drivers and provenance.
5. **Production-safe defaults** — production must not silently use demo data.
6. **API/UI separation** — product components consume domain APIs rather than implementing financial calculations themselves.
7. **Regression protection** — every significant analytics capability should have automated tests.

---

## Disclaimer

TickerApp provides quantitative analytics and decision-support tooling. Risk scores, leverage figures, backtests, forecasts, and other outputs are model-derived estimates and should not be interpreted as guaranteed outcomes, personalized investment advice, or a recommendation to buy or sell a security.

---

## Author

**Nihal** — B.Tech IT Student

GitHub: `MODRIC1009/TickerApp`
