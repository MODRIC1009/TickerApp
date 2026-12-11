# Free-only route for requirements 1, 2 and 10

Reviewed 11 December 2026. Requirements 3-9 are implemented under the documented scope. Requirements 1, 2 and 10 remain pending; the public equity calculations continue to identify their sample provenance.

## Finding

The owner explicitly retained automatic global market data after reviewing the widget-plus-import alternative. Imports, widgets alone, a regional subset, crypto-only data and discontinued historical datasets therefore do not satisfy the remaining requirements.

No ordinary free plan reviewed establishes all of the required global coverage, public-display/derived-use permissions, and usable price history. This is a verification result, not proof that no qualifying arrangement exists. Two application-based programs are worth pursuing, subject to eligibility and written rights confirmation.

| Source | Current evidence | Decision |
|---|---|---|
| [Twelve Data business plans](https://twelvedata.com/pricing-business) and [usage rules](https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage) | Basic is for evaluation/internal non-display use. Public business uses and non-US markets can require additional licensing; redistribution needs a separate agreement. | An ordinary free key is insufficient. Do not enable it for public quotes merely because requests work. |
| [Twelve Data nonprofit program](https://support.twelvedata.com/en/articles/11116616-non-profit-organisation-subscription) | Registered nonprofits or academic institutions with a noncommercial, qualifying mission may receive a suitable standard plan free. Application documentation, attribution and annual review are required. | Promising conditional route. TickerApp's operator eligibility is unknown. Confirm the actual exchanges, public display, derived analytics and any exchange charges before adoption. |
| [Alpha Vantage support](https://www.alphavantage.co/support/), [terms](https://www.alphavantage.co/terms_of_service/) and [API documentation](https://www.alphavantage.co/documentation/) | Ordinary free access is 25 requests/day; verified open-source or educational projects may obtain expanded access. General terms limit ordinary use to private/personal purposes. Free daily compact history is 100 points; full daily history and daily-adjusted access have premium restrictions. | Seek project approval covering both endpoints/history and public use at zero cost. More requests alone do not establish those rights. |
| [Finnhub terms](https://finnhub.io/terms-of-service) | Sharing raw data or derived results requires written approval; ordinary plans are personal unless expressly stated otherwise. | No verified free public-app permission. |
| [Marketstack pricing](https://marketstack.com/pricing) | Free plan lists 100 requests/month, one year of end-of-day history and noncommercial use. | Insufficient verified permission/capacity for this global public application. Exchange-directory coverage is not proof of price coverage. |
| [TradingView widget data FAQ](https://www.tradingview.com/widget-docs/faq/data/) | Embeddable market displays are available, but some symbols/exchanges are unavailable and no data-export/API access is provided for application calculations. | Keep the existing widgets as a separate display feature. They cannot feed portfolio risk or backtests. |
| [FMP pricing](https://site.financialmodelingprep.com/developer/docs/pricing) and [terms](https://site.financialmodelingprep.com/terms-of-service) | Display or redistribution requires a specific Data Display and Licensing Agreement. A free API account does not establish that permission. | No verified zero-cost public/global arrangement. |
| [EODHD commercial-use guidance](https://eodhd.com/help/commercial) | Public websites and apps require commercial licensing even before they earn revenue. The provider directs such uses to sales for the applicable arrangement. | Personal/free access is insufficient; complimentary project permission remains unverified. |
| [SimFin data license](https://www.simfin.com/en/commercial-license/) and [coverage](https://www.simfin.com/en/prices/) | Free/Basic data is for personal research and cannot be shared with other parties, subject to a teaching exception. The pricing page describes US stock coverage. | Does not establish either global coverage or permission for anonymous public price displays. |

Stooq's terms page could not be inspected because it required browser verification. No rights conclusion was inferred from the availability of downloads. No unofficial scraped source was installed as a workaround.

## Concrete next step

**Owner decision:** Outreach, inquiries and sponsorships were subsequently cancelled. No inquiry was sent. The owner is reviewing completion within the seven implemented suggestions; requirements 1, 2 and 10 remain unimplemented. The draft and earlier research below are retained as historical context, not active instructions or permission to contact providers.

The owner confirmed that TickerApp is a personal project intended to meet professional standards. No registered nonprofit or academic affiliation is claimed. Discretionary sponsorship was considered and then rejected by the owner; no provider was contacted.

No project LICENSE file was found in the repository file inventory during this review. A public repository alone does not establish an open-source license or program eligibility; no software license was added on the owner's behalf.

Twelve Data lists `support@twelvedata.com` for program applications. Alpha Vantage's [support page](https://www.alphavantage.co/support/) lists its verified-project offer and contact route. The earlier inquiry authorization was revoked before any message was sent. No inquiry delivery is pending.

The following inquiry is prepared for review; it has **not** been sent. No application, subscription, payment, upgrade or legal-status representation has been submitted.

### Provider inquiry draft

Subject: Zero-cost data access and public-display permission for TickerApp

We operate TickerApp at https://tickerapp-five.vercel.app, with implementation at https://github.com/MODRIC1009/TickerApp. It provides educational security research, historical risk measurements, portfolio analytics and backtests. Public equity calculations currently use clearly labeled sample data.

TickerApp is an independently operated personal project intended to meet professional standards. It is not presented as a registered nonprofit or academic institution. Please assess whether discretionary zero-cost project sponsorship or an educational-project arrangement is available. The repository is public, but we do not claim verified open-source-program eligibility. This is an inquiry only, not an order or acceptance of paid services.

We need written confirmation of:

1. Zero subscription, exchange-add-on, overage and renewal charges, with no automatic paid upgrade.
2. The specific global equity exchanges/securities covered and the actual quote delay or end-of-day freshness.
3. Permission to show quotes and charts to anonymous public website users with the required attribution.
4. Permission to cache the data and calculate/display portfolio valuations, historical risk, backtests and derived indicators.
5. Available daily adjusted OHLCV history, split/dividend adjustments, identifiers, currencies and benchmark data, including all endpoint restrictions.
6. Whether limited supplied market facts may be included in AI research responses without model training.
7. Quotas, retention/deletion conditions, annual review, suspension and termination requirements.

If any required market or use incurs a fee, please identify it rather than enabling a paid entitlement. We will keep unsupported data unavailable and labeled until permission and coverage are verified.

## Implementation after approval

The Twelve Data adapter and shared quota/cache integration already exist. Written approval alone is not a completed live-data migration: verify account entitlements against the listing catalog, then check timestamp/currency/adjustment correctness, history continuity and missing-data behavior. Validate portfolios, risk and backtests against the approved data, stage the site with accurate freshness/provenance labels, and run release probes before promotion. Only then can requirements 1, 2 and 10 be marked complete. A successful API response or a new key is not sufficient evidence.
