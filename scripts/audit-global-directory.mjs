// Run with Node 24 --experimental-transform-types --import ./scripts/register-typescript.mjs.
// Input is a saved public /stocks response array, never a credentials file.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalizeProviderInstrument } from '@tickerapp/market-data';
import { getListingReferences, LISTING_REFERENCE_SOURCES } from '../apps/web/lib/listing-references.ts';
import { issuerKey, isStockListing, listingReferenceCatalog, preferredListingAliases, selectPreferredListings } from '../apps/web/lib/preferred-listings.ts';

const input = process.argv[2] || '.vercel/listing-audit/provider-catalog.json';
const output = process.argv[3] || '.vercel/listing-audit/report.json';
const content = await readFile(input, 'utf8');
const raw = JSON.parse(content);
if (!Array.isArray(raw) || !raw.length) throw new Error('Expected a nonempty provider catalog array.');
const invalid = raw.filter(row => !row || !['symbol', 'name', 'exchange', 'currency'].every(key => typeof row[key] === 'string' && row[key].trim()));
const invalidSet = new Set(invalid);
const usable = raw.filter(row => !invalidSet.has(row));
const instruments = usable.map(row => {
  const item = normalizeProviderInstrument('twelve-data', { symbol: row.symbol, name: row.name, exchange: row.exchange, micCode: row.mic_code, countryCode: row.country, currency: row.currency, instrumentType: row.type });
  return { ...item, exchangeId: item.exchangeId === 'unknown' ? row.exchange : item.exchangeId, symbol: `${row.symbol}:${row.mic_code || row.exchange}` };
});
const references = await getListingReferences(instruments);
const catalog = listingReferenceCatalog(references);
const selected = selectPreferredListings(instruments, references);
const aliases = preferredListingAliases(instruments, selected);
const targets = new Set(selected.map(item => item.symbol));
const groups = new Map();
for (const item of selected) {
  const key = issuerKey(item.name);
  groups.set(key, [...(groups.get(key) || []), item]);
}
const ambiguous = [...groups].filter(([, rows]) => rows.length > 1);
const referenceMatches = selected.filter(item => {
  const home = catalog.get(issuerKey(item.name));
  return home && item.exchangeId === home.exchangeId && item.symbol.split(':')[0] === home.symbol.split(':')[0];
});
const checks = {
  allSelectedSymbolsHaveVenue: selected.every(item => item.symbol.includes(':')),
  noExcludedSecurityTypesSelected: selected.every(isStockListing),
  aliasesOnlyTargetVisibleListings: Object.values(aliases).every(symbol => targets.has(symbol)),
  noRedirectChains: Object.values(aliases).every(symbol => !aliases[symbol.toUpperCase()]),
  knownProviderCountriesRetained: instruments.every((item, index) => !usable[index].country || /^[A-Z]{2}$/.test(item.countryCode)),
};
const report = {
  generatedAt: new Date().toISOString(), source: 'https://api.twelvedata.com/stocks', sourceSha256: createHash('sha256').update(content).digest('hex'),
  referenceSources: LISTING_REFERENCE_SOURCES,
  rawRecords: raw.length, exchanges: new Set(raw.map(row => row.exchange)).size,
  invalidRecordsExcluded: invalid.length,
  excludedBySecurityType: instruments.filter(item => !isStockListing(item)).length,
  referenceCandidates: references.length, selectedListings: selected.length,
  referenceMatchedSelectedListings: referenceMatches.length,
  withoutMatchedExchangeReference: selected.length - referenceMatches.length,
  secondaryListingRedirects: Object.keys(aliases).length,
  unresolvedNameGroups: ambiguous.length,
  validIsinsInProviderFeed: raw.filter(row => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(row.isin || '')).length,
  checks,
  unresolvedExamples: ambiguous.sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([name, rows]) => ({ name, listings: rows.length, examples: rows.slice(0, 5).map(item => item.symbol) })),
  limitations: [
    'Every supplied record was processed; the audit does not verify a primary exchange or live quote for every record.',
    'SEC, NSE and ASX registers establish listing membership. They do not establish one worldwide primary exchange for dual-listed companies.',
    'Provider country denotes listing location, not issuer domicile. Venue FIGIs are not worldwide share-class identifiers.',
    'Unresolved same-name listings are retained to avoid merging unrelated issuers or different share classes.',
    'No provider plan was upgraded and no quote/history requests are made by this audit.',
  ],
};
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, unresolvedExamples: report.unresolvedExamples.slice(0, 3) }));
if (Object.values(checks).some(value => !value)) process.exitCode = 1;
