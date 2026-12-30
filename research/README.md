# TickerApp investment lab

Open `/lab` or follow **Compare** from a stock. The watchlist accepts up to eight symbols from Markets. **Use portfolio symbols** reads saved tickers without importing quantities or costs. Choose **Compare stocks** to fetch data. Only the explicit Save action persists a watchlist.

## How to interpret the results

- **Stock comparison** shows net margin, liabilities divided by assets and trailing 20-observation price change. Ratios require a positive denominator, matching issuer periods, filing dates, units and form. Issuers can have different fiscal calendars. Missing facts stay blank. SEC facts require a configured user agent and, in public sample mode, the existing SEC research opt-in.
- **Filing evidence** appears under each supported US issuer. The server verifies its CIK against SEC submissions, selects the latest available requested form, parses the primary HTML, removes tables and scripts, ranks overlapping passages using weighted terms and related finance vocabulary, and links the source. A match is an excerpt for review. Search can miss wording, context, tables, amendments and less common forms. Requests share the existing SEC budget. The in-memory document cache holds at most eight filings for 15 minutes each.
- **Portfolio study** groups by currency and intersects daily dates. A minimum of 82 common closes is required. A move above 45% in magnitude stops the study for corporate-action review. This check cannot detect all splits or missing distributions. The study uses provider closes, with no assumption of dividend reinvestment. Sample and external chart data remain separate.
- **Allocation** is long-only and unleveraged. Equal weight, minimum variance, maximum Sharpe, equal risk contribution and single-link hierarchical risk parity are available. The frontier samples ten mean–variance objectives. Estimates use 60 observations, 20% covariance shrinkage toward the diagonal, a small variance floor and zero cash yield. The solvers are iterative approximations. Extreme concentrations and unstable return estimates are possible.
- **Walk-forward results** start after the first 60 returns. Rebalances use preceding data only. Weights drift between trades. Fees apply to entry and absolute changes in weight on both sides. The first stock is a gross buy-and-hold reference. The equal-weight strategy pays the selected costs. The sensitivity grid compares three frequencies and three costs. Comparisons are conditional on the present stock selection. They do not correct for survivorship bias, overfitting, liquidity, taxes or market impact.
- **Stress scenarios** start at the selected loss and draw 12 blocks of five aligned observations with replacement for each of 10,000 paths. Seed 741 keeps comparisons repeatable. Daily constant weights and zero costs apply here. Recovery means reaching pre-shock wealth at least once. The terminal worst 5% mean includes the shock. Resampling past returns cannot reveal unseen scenarios.
- **Reports** include a derived summary CSV and print-to-PDF through the browser. Expand desired sections before printing. No raw history export is added.

## Regional risk experiment

The separate per-stock experiment runs a ridge logistic regression locally on the selected stock’s own 20-observation volatility, downside deviation, momentum and maximum drawdown. Features are standardized on training observations. It uses a 70/30 temporal split, purges 20 training rows, and requires 241 closes and both classes. A refitted estimate is shown only when the test Brier loss beats the training base rate. This display rule creates selection bias. The short overlapping evaluation is exploratory. Public price inputs remain synthetic.

The reference run used five daily Kenneth R. French Data Library USD market total-return series and 7,000 observations per series through 2026-10-30. The geographic portfolios overlap. These are historical regional estimates, unsuitable for assigning probabilities to a particular stock. The existing descriptive equity score is independent. Each regional observation is treated as known after all regions close.

The feature set includes trailing volatility, momentum, downside deviation, drawdown, normalized RSI and MACD proxies, trend, skew, kurtosis, correlation against the regional average and volatility shifts. Labels use the **next** 20 sessions, including the current close as the initial peak. Targets are a drawdown of at least 5%, annualized realized volatility and annualized downside deviation.

Training uses expanding windows grouped by date with 20 omitted dates between each training set and evaluation set. The first two windows choose between XGBoost depths 2 and 4 by Brier loss. The final window scores the frozen choice and comparators. The displayed snapshot then refits on all mature labels. The two random forest targets share a regressor. The uncalibrated probability bands use descriptive cutoffs of 25% and 50%. Model spread measures disagreement. Overlapping targets and regions make row counts unsuitable for independent-sample inference.

| Final window, 2020-02-18 through 2026-10-02 | Model | Baseline |
| --- | ---: | ---: |
| Brier loss | 0.1829 | 0.1888 |
| Average precision | 0.3553 | 0.2475 |
| F1 at 0.5 | 0.2493 | 0.0000 |
| Annualized volatility MAE | 4.52 pp | 5.34 pp |
| Downside deviation MAE | 4.35 pp | 5.19 pp |

The 8,645 scored rows support modest Brier improvement. Logistic regression had higher average precision and random forest had higher F1. Review calibration bins and feature drift before using a new snapshot. TreeSHAP values sum with the base value to the log odds. Global importance describes the refitted model and is separate from held-out scores.

The hidden Markov model uses forward filtering with parameters estimated before the last test period. Gaussian mixture and k-means provide separate state estimates. State names are ordered by fitted volatility. A volatility shift marks a crossing of the training 97.5th percentile of the 5-day minus 63-day volatility spread. Breaches compare returns with the trailing 252-day 5th percentile using the prior state. Kupiec and Christoffersen tests concern daily loss thresholds, distinct from the 20-session classifier. Small p-values and elevated post-breach frequencies flag model weaknesses.

## Reproduce locally

From the repo root with Python 3.11 on Windows, use the following commands. Unix users can substitute the virtual environment's bin directory. The browser does not require Python.

```powershell
py -3.11 -m venv .vercel/ml
.vercel/ml/Scripts/python.exe -m pip install -r research/requirements.txt
.vercel/ml/Scripts/python.exe research/test_research.py
.vercel/ml/Scripts/python.exe scripts/fetch-research-history.py
.vercel/ml/Scripts/python.exe research/train.py
npm.cmd test
```

Skip the download to reuse a frozen local input. New downloads can revise past values. The input digest, per-archive hashes and observation counts are recorded in [the experiment artifact](../apps/web/lib/experiment.json). The store validates timestamps, nonfinite returns, duplicates, long gaps and mismatched calendars. DuckDB merges revisions and Parquet records the aligned panel. Only the summary JSON is consumed by the website. Review changes before publishing. Raw inputs, database, model objects, archived runs and filing cache stay under ignored `.vercel`. Only load trusted model files.

## Local document retrieval

With the existing identifying `SEC_USER_AGENT` exported into the shell, run the following command for a public issuer CIK.

```powershell
.vercel/ml/Scripts/python.exe research/filings.py 320193 "supply chain risks"
```

The local extractive workflow retrieves recent 10-K and 10-Q narratives, creates overlapping chunks and combines TF-IDF with latent semantic embeddings searched in FAISS. Low-scoring queries abstain. Each excerpt is checked against normalized text and includes an offset, filing date, primary SEC URL and document digest. The question stays local. The website uses a smaller lexical search and keeps this index separate from hosted Groq prompts. Use the structured filing facts for arithmetic. Neither search method establishes the truth of a narrative claim.
