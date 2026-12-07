# Validation evidence — 8 December 2026

These reports contain measured results, including failures and unresolved cases. They do not certify full worldwide coverage or calibrated stock-loss probabilities.

## AI quality

`ai-filing-report.json`: nine live Groq answers across AAPL, MSFT and NVDA. Assets, liabilities and diluted EPS were checked for exact values, reporting dates, units, supplied citation sources and response time. All nine passed (1.77–3.46 seconds). Generated responses are retained for review. Expected facts come from the server's SEC retrieval: this tests preservation of retrieved evidence, not an independent audit of SEC ingestion or all generated commentary. The prior four conceptual/adversarial checks remain in `scripts/evaluate-ai.mjs`.

Run `node scripts/evaluate-filing-accuracy.mjs` against `CHECK_BASE_URL`. Nine requests are spaced by 20 seconds; an upstream rate limit or provider failure is recorded as failure, not silently retried into a passing result.

## Identity coverage

`listing-coverage-report.json`: all 21 reference listings queried with venue and currency constraints. Twenty return one provider record; PETR4 returns multiple venue FIGIs sharing a share-class FIGI. The application preserves that ambiguity. This is not a primary-listing determination and does not validate regional benchmark suitability.

Corrections: explicit Hong Kong numeric ticker alias; Singapore D05 → provider DBS; GBX → provider GBp and ZAC → provider ZAr for identity requests; obsolete AMXL reference replaced with AMXB. Currency mappings do not convert monetary amounts. Primary evidence for the Mexican share conversion is the [issuer's SEC filing](https://www.sec.gov/Archives/edgar/data/1129137/000129281423000954/amx20230316_6k.htm). Lookup semantics are documented by [OpenFIGI](https://www.openfigi.com/api/documentation); primary-market mapping fields are discussed in its [allocation rules](https://www.openfigi.com/assets/local/figi-allocation-rules.pdf).

Run `node scripts/audit-listing-coverage.mjs`. The report is dated evidence, not a perpetually valid security master.

## Empirical risk diagnostics

`risk-history-report.json`: five regional [Kenneth R. French research-market series](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html), 7,000 observations each after 2000-01-01, with 252 observations used for each trailing estimate and 6,748 subsequent observations evaluated per region. These series overlap economically and are not five independent samples. USD market returns are reconstructed as `(Mkt-RF + RF) / 100`, not the excess-return column alone.

One-day historical 95% VaR exceedance rates ranged from 5.26% to 5.59%. Europe's nominal 5% rate lies outside its 95% Wilson interval. Annual counts and exception transition counts reveal variation/clustering; Wilson intervals do not account for that dependence. The sample ends 2026-10-30. Source histories can be revised, so chronological exclusion of future observations is not the same as a historical data-vintage simulation.

The score-bucket summaries omit issuer-level market capitalization, liquidity and separate benchmark inputs. They cannot validate the complete stock score or the leverage rule. No threshold was tuned on the evaluation sample, and no production calibration coefficients were installed. A failed diagnostic must not be repaired by fitting to that same test period.

Reproduce locally with Python 3.10+ and Node 24:

1. `python scripts/fetch-research-history.py`
2. `node scripts/validate-risk-history.mjs .vercel/research-history.json`

Raw research observations stay in ignored `.vercel/` storage and are excluded from deployment. Aggregate diagnostics are committed. These research downloads are not the application's live equity feed and establish no redistribution rights for a global quote service.

## Remaining acceptance work

- Independently reviewed financial-answer evaluation, including unsupported interpretation and period-comparison errors.
- Authoritative worldwide primary-listing and benchmark coverage, including unresolved venue identities.
- Representative issuer-level histories and a prespecified calibration study with a separate untouched evaluation period, appropriate dependence-aware uncertainty, and external review before claiming calibrated scores or leverage.
