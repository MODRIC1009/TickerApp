# Global listing audit — 12 December 2026

[Machine-readable results](global-listing-audit.json) cover every record in the downloaded Twelve Data stock directory, not just Costco or the built-in example companies. The source SHA-256 identifies the audited snapshot; coverage changes as the provider and exchange registers change.

| Measure | Result |
| --- | ---: |
| Provider records processed | 217,106 |
| Exchanges in the provider feed | 70 |
| Incomplete records excluded | 105 |
| Records excluded by security type | 27,015 |
| Selected listings after all filters | 113,790 |
| Selected listings matched to exchange references | 8,614 |
| Secondary symbols redirected to selected listings | 28,334 |
| Selected listings without a matched exchange reference | 105,176 |
| Remaining groups with matching normalized names | 13,334 |

These are listing counts, not unique companies or stocks with available live quotes. All five structural checks passed: venue-qualified symbols, allowed security types, visible redirect targets, no redirect chains, and retained country codes.

## Selection and safeguards

The existing explicit issuer references are supplemented by the [SEC exchange register](https://www.sec.gov/files/company_tickers_exchange.json), [NSE equity register](https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv), and [ASX company register](https://www.asx.com.au/asx/research/ASXListedCompanies.csv). NSE and ASX matches require ticker, exchange, and normalized company name to agree. SEC matches require the registered ticker and exchange and exclude identified receipts, preferred shares, and ambiguous classes. Independent register failures do not discard successful references.

Cross-market reference conflicts remain unresolved unless an explicit issuer reference establishes the preferred listing. Different preferred-share series and explicitly named share classes remain separate. Warrants, rights, structured products, notes, and other non-stock provider types are excluded; recognizable debt names are also excluded when the provider mislabels their type. Country normalization now covers the named countries present in this snapshot.

## Remaining limits

The feed supplies no usable ISINs in this snapshot: all ISIN values are paid-access placeholders. A venue FIGI and a matching company name do not establish a worldwide primary listing. Exchange membership also does not prove which market is primary for a dual-listed company. Consequently, **this audit does not certify a primary exchange for every stock**. Unresolved names and provider misclassifications remain visible in the JSON report; they are not guessed away or counted as verified coverage.

Directory availability does not grant access to quotes/history for every exchange on the free plan. This audit makes no quote requests and changes no subscription or public-display permissions.

## Application verification

The final implementation passed 594 automated tests, the production build, and all 18 browser checks, including accessibility and public user flows. Type checking, lint, and the existing recorded AI-acceptance gate also passed. These checks validate application behavior, not independent financial-model certification or worldwide quote availability.

After a fresh local server start, real-directory searches returned Costco, Apple, NVIDIA, and Tesla on Nasdaq; Hindustan Unilever and Infosys on NSE; and National Australia Bank on ASX. Searching `CBA` also returned unrelated companies that share those letters on other markets. Those matches are intentionally preserved: ticker equality alone must not merge different issuers.

## Reproduction

Save the `data` array from `https://api.twelvedata.com/stocks` to an ignored local JSON file. With Node 24 and the project's existing local environment, run:

```powershell
node --env-file=apps/web/.env.local --experimental-transform-types --import ./scripts/register-typescript.mjs scripts/audit-global-directory.mjs .vercel/listing-audit/provider-catalog.json .vercel/listing-audit/report.json
```

Use `PUBLIC_DEMO_MODE=0`; SEC references require a configured contact `SEC_USER_AGENT`. No provider API key is needed for this directory audit. The report records the input hash and reference URLs; live register changes can change the result even for the same input snapshot. The checked-in report is historical evidence, not a runtime stock catalog.
