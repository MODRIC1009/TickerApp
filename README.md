# TickerApp

**Equity research, portfolio analysis and explainable machine learning**

[![Quality](https://github.com/MODRIC1009/TickerApp/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/MODRIC1009/TickerApp/actions/workflows/quality.yml)
[![Public website health](https://github.com/MODRIC1009/TickerApp/actions/workflows/public-health.yml/badge.svg?branch=main)](https://github.com/MODRIC1009/TickerApp/actions/workflows/public-health.yml)

[Open TickerApp](https://tickerapp-five.vercel.app) · [Try the Investment Lab](https://tickerapp-five.vercel.app/lab) · [Explore markets](https://tickerapp-five.vercel.app/markets) · [Read the methodology](https://tickerapp-five.vercel.app/methodology)

TickerApp lets you follow a stock from its exchange listing and financial filings through to a portfolio decision. Compare companies, trace a ratio to its reporting period, then test how allocation choices, trading costs and market shocks affect a portfolio.

> [!IMPORTANT]
> The public site uses **sample prices** for AAPL, MSFT, NVDA and RELIANCE. It also provides worldwide listing discovery, dated SEC disclosures, Groq research and separate TradingView charts. The regional models use historical market returns.

[Walkthrough](#try-a-stock-comparison) · [Portfolio analysis](#portfolio-analysis) · [Machine learning](#machine-learning) · [Architecture](#architecture) · [Quick start](#quick-start) · [Validation](#validation) · [Operations](#operations)

## Try a stock comparison

1. Open the [Investment Lab](https://tickerapp-five.vercel.app/lab), enter `AAPL, MSFT, NVDA` and select **Compare stocks**. Screen by profitability, liabilities relative to assets or positive 20-session returns.
2. Expand Apple’s filing facts. Check the dates behind net margin, then search the latest 10-K for `supply chain risks`. Follow the SEC link to read the surrounding text.
3. In **Allocation & stress tests**, choose **Risk parity**, set the cost to **10 bps** per side and rebalance every **20 sessions**. Compare the result with equal weighting and holding the first stock.
4. Change the initial shock and inspect the worst 5% of simulated outcomes. Use **Export study CSV** for a summary or **Print / Save PDF** for the report.

![Comparison of Apple, Microsoft and NVIDIA with illustrative returns and separate SEC financial ratios](docs/images/comparison.png)

The lab matches units, reporting periods, forms and filing dates before dividing two facts for the same company. Fiscal periods can still differ across companies. Missing inputs leave the ratio blank and exclude it from filters that require it.

### What each source supports

| Source | What you can do | Coverage boundary |
| --- | --- | --- |
| [Markets](https://tickerapp-five.vercel.app/markets) | Search by ticker or company and inspect the exchange, country and currency. | The [December 2026 audit](docs/validation/global-listing-audit.md) processed 217,106 records across 70 exchanges and retained 113,790 listings. Only 8,614 matched an exchange reference. Primary status and price coverage remain separate questions. |
| [Stock pages](https://tickerapp-five.vercel.app/stocks/AAPL) | Inspect price history, risk components and single-stock strategies. | Public calculations use four sample series. Additional listings can have charts and research without a TickerApp quote. |
| [TradingView charts](https://tickerapp-five.vercel.app/charts) | Explore provider-supplied market charts. | Exchange coverage and delays vary. The isolated chart never supplies prices to the analytics engine. |
| SEC EDGAR | Inspect dated US issuer facts and search 10-K or 10-Q passages. | Availability depends on the issuer match, filing and accounting tags. Narrative search omits tables. |
| [AI research](https://tickerapp-five.vercel.app/research) | Ask company questions and inspect supporting facts, sources and limitations. | The server verifies the instrument and withholds sample prices and risk scores from Groq. Answers can contain errors. |
| Kenneth R. French Data Library | Examine regional drawdown, volatility and downside estimates. | The historical research snapshot ends on 30 October 2026. It represents regional portfolios. |

**A listing without prices can still have evidence.** For example, [Alcoa on the NYSE](https://tickerapp-five.vercel.app/stocks/AA%3AXNYS) can be verified through the directory independently of the sample quote provider. A release check retrieved seven SEC facts and a Groq response for `AA:XNYS` with zero price bars.

The [listing resolver](apps/web/lib/preferred-listings.ts) combines issuer mappings with SEC, NSE and ASX references. It preserves distinct share classes and ambiguous matches. OpenFIGI provides an additional identity lookup. A personal market-data subscription alone does not establish [public redistribution rights](docs/remaining-data-requirements.md).

## Portfolio analysis

The [Portfolio workspace](https://tickerapp-five.vercel.app/portfolio) answers **“What risk do my current holdings carry?”** The [Investment Lab](https://tickerapp-five.vercel.app/lab#portfolio) answers **“How would another allocation have behaved?”** Importing portfolio symbols into the lab leaves quantities and cost bases behind.

| Analysis | Calculation and assumptions |
| --- | --- |
| Current holdings | Value positions by currency. Estimate volatility, drawdown, empirical 95% value at risk, average tail loss, concentration and correlations using constant current market-value weights. Correlated risk requires at least 20 aligned return periods. |
| Currency conversion | Use dated Frankfurter/ECB reference rates up to seven days before each quote. Incomplete conversions withhold the total. Risk calculations remain grouped by currency. |
| Allocation | Compare equal weight, minimum variance, maximum Sharpe, risk parity and hierarchical risk parity. Inspect the correlation heatmap and sampled efficient frontier. The long-only estimates use 60 returns and 20% covariance shrinkage toward the diagonal. |
| Walk-forward backtest | Start with at least 82 common closes. Estimate weights from earlier returns, allow them to drift between rebalances and charge for entry and turnover. Compare net return, drawdown duration, Sharpe and Sortino across costs and frequencies. |
| Stress test | Simulate 10,000 paths over 60 observations. Draw five consecutive observations together across assets to retain joint movements. Measure terminal losses and recovery after an initial shock. The simulation assumes constant weights and zero fees. |

<details>
<summary><strong>View the allocation, backtest and stress-test report</strong></summary>

![Sample risk-parity study with target weights, walk-forward performance, trading costs and a 10 percent initial shock](docs/images/portfolio.png)

The public sample series can move together. Similar allocations or overlapping performance curves in this example tell you little about diversification in real markets.

</details>

The [single-stock backtester](packages/analytics/src/backtest.ts) executes indicator signals at the following observation’s close and models fees and slippage. A signal at the end of the series receives no fill. Selecting today’s stocks introduces survivorship bias, and close prices may omit dividends or corporate-action adjustments.

## Machine learning

**Can recent volatility, momentum and drawdowns improve on a simple estimate of the chance of a 5% decline over the next 20 sessions?** TickerApp tests this question at two scales and keeps the results separate from its descriptive risk score.

| Output | Inputs and method | Interpretation |
| --- | --- | --- |
| [Historical risk score](packages/analytics/src/risk-engine.ts) | Systematic risk, volatility, drawdown, liquidity, tail risk and momentum | A weighted description of historical exposure. It has no calibrated mapping to a loss probability or leverage recommendation. |
| [Individual stock experiment](apps/web/lib/equity-model.ts) | Browser-side regularized logistic regression on the selected listing’s own history | Requires 241 valid closes, sufficient examples of both outcomes and a 20-observation gap in a chronological 70/30 split. The app withholds the estimate unless it beats the training base rate on test Brier loss. This display rule introduces selection bias. |
| [Regional experiment](research/train.py) | Six classifier configurations and a random forest regressor trained on five regional return series | The final evaluation measures drawdown probabilities, realized volatility and downside deviation. The dashboard shows a model refitted on all mature labels after evaluation. |

### Results on unseen dates

The [data pipeline](research/pipeline.py) processed **35,000 daily observations** across five USD regional portfolios. Three expanding windows split all regions by date. Each window omits 20 observations between training and evaluation to prevent training labels from extending into the test period. The first two windows selected XGBoost tree depth. The final window covered **8,645 region-date observations from 18 February 2020 to 2 October 2026**.

| Final-window metric | Model | Baseline | Preferred direction |
| --- | ---: | ---: | --- |
| Drawdown probability · Brier loss | **0.1829** | 0.1888 | Lower |
| Drawdown classification · average precision | **0.3553** | 0.2475 | Higher |
| Drawdown classification · F1 at 50% | **0.2493** | 0.0000 | Higher |
| Annualized volatility · mean absolute error | **4.52 pp** | 5.34 pp | Lower |
| Annualized downside deviation · mean absolute error | **4.35 pp** | 5.19 pp | Lower |

The classification baseline uses the training event rate. The regression baselines use trailing 20-session measurements. Errors marked **pp** are percentage points.

**XGBoost improved probability estimates modestly.** Logistic regression ranked events slightly better by average precision (0.3589), and random forest had higher F1 (0.2773). Overlapping regional exposures and prediction windows reduce the effective sample size. These results offer limited support for using a 50% threshold as a trading signal.

### When risk clusters

A separate test asks how often daily returns fell below the previous 252 observations’ fifth percentile. In the developed-markets series, the next day breached that threshold **14.6%** of the time after a breach, versus **5.0%** otherwise. A single average breach rate can hide periods of repeated losses.

The [regional dashboard](https://tickerapp-five.vercel.app/lab#models) compares filtered hidden Markov states with k-means and Gaussian mixtures. TreeSHAP displays contributions in log odds. The model range shows classifier disagreement. Expand the model card for calibration, feature drift and coverage tests.

![Regional model dashboard showing a dated developed-markets estimate, TreeSHAP contributions and daily loss-limit breach rates](docs/images/models.png)

[Reproduce the experiments](research/README.md) · [Inspect the versioned results](apps/web/lib/experiment.json) · [Review validation evidence](docs/validation/README.md)

## Architecture

The web application runs on **Next.js 16, React 19 and TypeScript**. Python prepares the regional research artifact offline. Serving the dashboard requires neither a Python server nor access to raw training data.

```mermaid
flowchart LR
    User["Browser"] --> Web["Next.js pages and APIs"]
    Web --> Directory["Directory and exchange references"]
    Web --> Prices["Sample or configured prices"]
    Web --> SEC["SEC facts and passages"]
    Web --> AI["Groq research"]
    Web --> Redis["Redis budgets and caches"]
    User --> Lab["Stock model and simulations"]
    User --> Charts["Isolated TradingView frame"]
    History["Regional returns"] --> Store["DuckDB and Parquet"]
    Store --> Training["Python training and validation"]
    Training --> Report["Versioned JSON report"]
    Report --> Dashboard["Regional dashboard"]
    User --> Dashboard
```

| Code | Responsibility |
| --- | --- |
| [Web routes](apps/web/app) · [Components](apps/web/components) · [Application services](apps/web/lib) | Pages, APIs, Tailwind CSS, Recharts, provider orchestration, caching and request limits |
| [Market data](packages/market-data) · [Shared contracts](packages/shared) | Provider adapters, security identity, trading sessions and common types |
| [Analytics](packages/analytics) · [Portfolio](packages/portfolio) · [Lab calculations](apps/web/lib/investment-lab.ts) | Indicators, risk, positions, valuation, allocation and simulation |
| [AI](packages/ai) · [SEC fundamentals](apps/web/lib/sec-fundamentals.ts) · [Passage search](apps/web/lib/filing-passages.ts) | Research prompts, response validation, issuer checks and ranked filing excerpts |
| [Research](research) · [Scripts](scripts) · [Browser tests](e2e) | Model training, local document retrieval, release probes and regression tests |

The website ranks filing passages using weighted terms and related financial vocabulary. The optional [Python retrieval tool](research/filings.py) combines TF-IDF with latent semantic embeddings and FAISS. It checks excerpts against normalized filing text and records the source URL, document digest and offset. Low-scoring queries return insufficient evidence.

## Quick start

Use **Node.js 24** and npm. The sample application runs without API keys. Python 3.11 is optional for reproducing research.

```sh
git clone https://github.com/MODRIC1009/TickerApp.git
cd TickerApp
npm ci
```

Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` if you do not already have a local configuration. Use `Copy-Item apps/web/.env.example apps/web/.env.local` in PowerShell or `cp apps/web/.env.example apps/web/.env.local` on macOS and Linux.

```sh
npm --workspace apps/web run dev -- --port 3100
```

Open [localhost:3100/lab](http://localhost:3100/lab). If PowerShell blocks npm scripts, use `npm.cmd` and `npx.cmd`.

The template selects the sample provider and template research. Add `PUBLIC_DEMO_MODE=1` to use the public sample configuration. External charts, identity lookup and reference FX require network access.

<details>
<summary><strong>Configure optional providers and shared storage</strong></summary>

Edit `apps/web/.env.local` and restart the server. Keep credentials server-side and outside version control. Never prefix secret keys with `NEXT_PUBLIC_`.

| Feature | Settings |
| --- | --- |
| Worldwide directory | Set `SECURITY_DIRECTORY_PROVIDER=twelve-data` independently of price coverage. A cold directory download can take up to 90 seconds. Successful responses are cached in process for three hours. |
| Local provider prices | Disable public sample mode, set `MARKET_DATA_PROVIDER=twelve-data` and supply `TWELVE_DATA_API_KEY`. Coverage depends on account entitlements. |
| Groq research | Set `AI_PROVIDER=groq` and `GROQ_API_KEY`. The configured model is `openai/gpt-oss-120b`. Provider failures produce an explicit error. |
| SEC evidence | Supply an identifying application name and contact address in `SEC_USER_AGENT`. Set `SEC_RESEARCH_ENABLED=1` to allow filing evidence in public sample mode. |
| Shared request budgets | Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or the Vercel KV equivalents. Set `REQUIRE_SHARED_STORE=1` after verifying connectivity. `SHARED_STORE_NAMESPACE` optionally isolates environments. |

Free-tier quotas apply. Live evaluation scripts consume provider capacity.

</details>

## Validation

The [Investment Lab release](https://github.com/MODRIC1009/TickerApp/pull/14) passed **635 Vitest tests across 95 files**, **21 Playwright checks** and **4 Python tests** in local verification on 31 December 2026. The browser suite includes axe accessibility scans, keyboard navigation, mobile layout, filing search and report export.

```sh
npm run typecheck
npm run lint
npm test
node scripts/check-ai-acceptance.mjs
npx playwright install chromium
npm run test:e2e
```

Stop the development server before the end-to-end run. It shares the `.next` build directory. The runner builds the app, starts an isolated sample server on port 3102 and shuts it down afterward. The [Quality workflow](.github/workflows/quality.yml) runs the web checks. Run the [Python tests and training pipeline](research/README.md#reproduce-locally) separately.

The AI acceptance script checks recorded evidence without calling Groq. The [evaluation reports](docs/validation/README.md) preserve 9/9 filing checks, 4/4 behavioral checks and 7/8 numerical cases. In the missed case the model returned yearly figures when asked for a combined total. Verify important claims against the filing.

## Operations

**Privacy.** Holdings and saved watchlists persist in browser storage. Portfolio analysis sends holdings to the server for calculation. Lab comparisons send symbols. Groq receives the question and available research context. Redis stores request counters and supported caches. See [data handling](https://tickerapp-five.vercel.app/privacy) for retention and third-party services.

**Protection.** The application uses script nonces, a Content Security Policy, isolated chart rendering, bounded request bodies and shared request budgets. Exhausted budgets return HTTP 429. Required shared storage failures return HTTP 503.

**Deployment.** The GitHub integration deploys `main` to Vercel. Use `apps/web` as the project root with access to the parent workspaces. [Vercel configuration](apps/web/vercel.json) enables worldwide discovery and sample equity calculations at build time and runtime. The [public health workflow](.github/workflows/public-health.yml) runs every six hours and supplements configuration readiness checks with functional probes.

<details>
<summary><strong>Verify a release or recover a deployment</strong></summary>

For a manual production candidate, run `vercel deploy --prod --skip-domain` from the linked repository root. Set `CHECK_BASE_URL` to its HTTPS URL before running the probes. Without that variable the scripts target the public site.

```sh
node scripts/check-public.mjs
node scripts/check-release.mjs
node scripts/check-free-alternatives.mjs
```

Check the lab, portfolio, charts and research before promotion. If a release regresses, promote the last verified Ready deployment, repeat the checks and revert the offending source change. The [release checklist](docs/completion-checklist.md) records historical decisions and recovery exercises.

</details>

**Contributing.** Read the [web project instructions](apps/web/AGENTS.md) before changing application code. Keep calculations in the domain packages where practical, add regression tests and open a pull request against `main`. Keep local credentials, provider caches, raw research inputs and model binaries out of commits.

---

Built by [Nihal](https://github.com/MODRIC1009) for educational research. Historical simulations and experimental estimates cannot guarantee future performance. TickerApp does not execute trades or provide financial advice.
