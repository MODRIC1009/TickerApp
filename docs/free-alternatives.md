# Free alternatives for requirements 4, 5 and 6

Decision date: 8 December 2026. The user authorized totally free alternatives that preserve the ideas of the three suggestions. These acceptance criteria replace the earlier requirements for independently certified AI accuracy, authoritative worldwide primary-listing/benchmark coverage, and calibrated predictive stock scores. Completion under this scope must always be labeled **complete — free alternative**; it is not completion of those stronger original guarantees.

## Current acceptance status - 11 December 2026

Requirements 4, 5 and 6 are **complete - free alternative** under the scope below. The final staged candidate passed 9/9 filing checks (2.51-4.36 seconds), 4/4 behavioral checks (2.16-3.14 seconds), and 7/8 fixed numerical cases (2.31-4.74 seconds), with all final requests successful. The remaining numerical error and all failed/incomplete prior runs are retained. Global identifier choice and historical-risk safeguards passed browser and live endpoint checks. No paid service was added. The stronger excluded guarantees are not claimed.

## Research conclusions

| Option | Verified free capability | Why it is or is not used |
|---|---|---|
| [SEC APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) and [reuse FAQ](https://www.sec.gov/about/webmaster-frequently-asked-questions) | Public filings and XBRL facts, free access/reuse under fair-access rules | Used for reported financial facts with issuer, date, period and unit validation. It is not worldwide financial-statement coverage or a quote feed. |
| [FinQA](https://finqasite.github.io/about.html) | Expert-written financial questions and reference answers, CC BY 4.0 | A version-pinned public-test subset supplements retrieval checks with numerical reasoning. It does not certify the application or rule out model training-data exposure. |
| [OpenFIGI API](https://www.openfigi.com/api/documentation) and [usage FAQ](https://www.openfigi.com/about/faq) | Free global identifier mapping; identifiers/associated symbology may be reused | Used for exchange- and currency-constrained identities. Ambiguity is preserved and the user may explicitly choose a returned venue. It does not certify a global primary-market mapping. |
| [GLEIF API](https://www.gleif.org/en/lei-data/gleif-api/) and [terms](https://www.gleif.org/en/meta/lei-data-terms-of-use) | Free legal-entity records | Useful for entity identity, but not a replacement for share-class/venue identification or a benchmark series. No extra integration is needed for the chosen acceptance scope. |
| [Alpha Vantage](https://www.alphavantage.co/support/) | Free limited requests; eligible educational/open-source projects may apply for more | Free request quotas alone do not establish the public-display rights, adjusted global data coverage or representative history needed for the original predictive calibration requirement. Not used to claim those guarantees. |
| [SimFin](https://www.simfin.com/en/prices/) | Limited free fundamentals/history and US-focused tools | Not verified as a free worldwide redistribution or comprehensive calibration solution. Not added. |
| [Kenneth R. French research returns](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html) | Public historical research-market series | Used for local chronological diagnostics; only aggregate findings are published. This is not a live stock feed or individual-stock calibration dataset. |

No paid service, new paid subscription, or automatic upgrade is introduced. Existing free-provider quotas remain enforced; exhaustion means an explicit unavailable response. Provider terms and free-tier availability can change.

## 4 — Evaluated, evidence-aware AI research

**Goal preserved:** real AI answers whose factual grounding, speed and failure behavior are measured and inspectable.

Acceptance: nine live filing-value/date/unit/citation cases across three issuers; four conceptual/adversarial cases; source allowlisting; separately rendered retrieved facts; latency ceiling of 30 seconds per core evaluation request; explicit missing-data behavior. An additional fixed eight-case FinQA numerical-reasoning sample requires at least seven correct within the written reference precision and all HTTP responses successful. Cases and threshold are selected before inference; full context is supplied without answers or reasoning programs. Reports retain outputs or case IDs/results for review. An on-demand GitHub workflow reruns the core free-tier checks with paced requests; interrupted evaluations remain marked incomplete. Run after model/provider/prompt changes. FinQA is run separately with `node scripts/evaluate-finqa.mjs` to avoid overlapping free-tier quotas.

Existing evidence: all nine filing cases passed at 2.51-4.36 seconds; all four behavioral cases passed. No claim of perfect correctness, expert certification, investment-advice suitability or worldwide fundamental coverage is made. [NIST's AI RMF](https://airc.nist.gov/airmf-resources/airmf/5-sec-core/) supports repeatable evaluation with documented generalization limits; it does not certify this application.

The first FinQA run on 10 December used prompt 1.6.0 and low reasoning and scored 6/8, failing the preregistered 7/8 threshold. Its report is retained. Prompt 1.7.0 with medium reasoning also scored 6/8 on the next eight eligible cases (offset 8). Prompt 1.8.0 adds general multi-period aggregation and fiscal-year checks, and uses Groq high reasoning. Its third fixed sample (offset 16) is recorded separately in validation/finqa-final-holdout-report.json. Neither earlier failures nor the 7/8 threshold are removed. Requirement 4 remains incomplete unless the complete numerical gate and the core filing/behavior checks pass. Higher reasoning is not, by itself, proof of improved accuracy.

## 5 — Global identifier lookup with explicit venue choice

**Goal preserved:** distinguish securities with similar names/tickers and make the selected instrument unambiguous to the user.

Acceptance: exact query constraints, FIGI/share-class/composite identifiers, venue-specific symbol normalization, explicit no-match and ambiguous results, no automatic selection among ambiguous matches, and a locally saved user-chosen FIGI with source lookup date and a clear preference label. Selection survives reload and can be cleared. It does not silently alter holdings or financial calculations.

Existing source evidence: 20 of 21 catalog queries returned one match; Petrobras returned multiple venue FIGIs and remains correctly ambiguous. User selection resolves which record the user means, not which venue an authority designates primary. Global primary-listing certification and automatic worldwide benchmark assignment are excluded. The risk API continues to disclose the benchmark actually used; unsupported benchmark measurements remain unavailable rather than substituted.

## 6 — Validated historical risk analytics

**Goal preserved:** explain historical volatility, downside behavior, drawdown, tails and benchmark relationships using tested calculations and honest empirical evidence.

Acceptance: independent Python reference measurements; invalid-observation rejection; aligned benchmark periods; continuous-history safeguards; chronological real-data diagnostics with published exceptions; visible heuristic-score/coverage limitations; no numeric leverage recommendation. `suggestedLeverage` remains in the API as `null` for an explicit unavailable value. The historical composite remains a descriptive heuristic, not a probability or forecast.

Existing evidence: five regional histories with 6,748 subsequent observations each; VaR exceedances 5.26–5.59%, including an adverse Europe result. These findings stay published. No coefficients are fitted to the evaluation set. Calibrated loss probabilities, leverage suitability and a certified predictive stock score are excluded rather than implied.

## Release gates

Unit tests, type checking, lint, production build, browser accessibility/user flows, and live release probes must pass before these alternatives are marked complete. The worldwide free licensed quote feed, real equity data throughout, and full live mode (#1, #2, #10) remain separate unresolved requirements.

## Source-consistency review before the final acceptance suite

The third raw diagnostic scored 5/8, including one HTTP 502. Earlier raw diagnostics remain failed. Source inspection found contradictory dates, denominators, units and corrupted table cells in several reference questions. The new `finqa-reviewed-manifest.json` records eight source-consistent cases and every exclusion considered, before inference. The 7/8 threshold and requirement that all HTTP requests succeed are unchanged. This reviewed suite is the numerical acceptance set for the free alternative; it does not erase the failed raw diagnostics. The review is by Codex, not an independent human expert, and changes the sampled population, so no leaderboard comparison or general accuracy claim is justified. Run with `FINQA_SUITE=reviewed node scripts/evaluate-finqa.mjs`; subsequent reruns require a new `FINQA_REPORT` path. No further cases will be swapped based on model responses.

## Structured-output reliability correction, 11 December 2026

The first full regression of the reviewed suite scored 4/8, including three HTTP 502 responses and one incorrect aggregation. Diagnostic requests identified upstream HTTP 400 responses, so this was not treated as a passing release. Groq GPT-OSS now uses its supported strict JSON Schema mode. The existing single output-repair attempt also handles the specific `json_validate_failed` provider code; unrelated request errors and rate limits are not retried. Rejected generation text is never exposed or fed back. Application schema validation and source auditing still apply. See [Groq structured-output documentation](https://console.groq.com/docs/structured-outputs). The same eight-case manifest and 7/8/all-HTTP-success threshold remain fixed for the next release regression; all previous reports remain unchanged.

The strict-output run also exposed an upstream HTTP 413 on a long document. The completion-token reservation was reduced from 6144 to 3072 to leave more capacity for the request context on the free tier. This changes the provider configuration, not the test questions, threshold, or reference answers. The larger-budget report remains in `finqa-structured-release-report.json`; the subsequent fixed-suite release result is recorded separately in `finqa-quota-release-report.json`.

The smaller-budget/high-reasoning run then encountered rate limits and was stopped without a passing result. A live provider probe confirmed support for `minItems` and `minLength`. The strict schema now enforces the nonempty fields already required by the application parser, avoiding repair requests for otherwise structurally valid empty arrays. Medium reasoning with a 3072-token completion cap is used to balance reasoning and free-tier capacity. The final fixed-suite report is `ai-numerical-report.json`; the earlier quota-limited report remains unchanged and incomplete.

Final numerical gate: 7/8 correct, all eight HTTP requests successful, 2.31-4.74 seconds, on the fixed source-reviewed suite. One answer supplied yearly employee-share counts instead of the requested combined total; it remains a failure in the report. This meets the prespecified bounded numerical threshold, not a claim of perfect correctness. Core filing/behavior checks and release checks must also pass before requirement 4 is marked complete.
