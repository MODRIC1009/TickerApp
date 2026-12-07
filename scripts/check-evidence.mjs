import assert from 'node:assert/strict';
const base = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
assert.equal(base.protocol, 'https:');
async function post(path, body) {
  const r = await fetch(new URL(path, base), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(50_000) });
  const data = await r.json();
  assert.equal(r.status, 200, `${path}: ${data.error || r.status}`);
  return data;
}
const listings = [
  { ticker: 'AAPL', mic: 'XNGS', currency: 'USD', figi: 'BBG000B9Y5X2' },
  { ticker: '7203', mic: 'XTKS', currency: 'JPY', figi: 'BBG000BCM9N1' },
  { ticker: 'RELIANCE', mic: 'XNSE', currency: 'INR', figi: 'BBG000BKVQZ2' },
];
for (const { figi, ...query } of listings) {
  const result = await post('/api/market-data/verify', query);
  assert.equal(result.status, 'matched');
  assert.equal(result.matches[0].figi, figi);
  assert.equal(result.primaryListing, 'not-established');
}
const research = await post('/api/ai/research', {
  instrument: { symbol: 'AAPL', name: 'Apple Inc.', exchangeId: 'nasdaq', countryCode: 'US', currency: 'USD', assetClass: 'equity' },
  question: 'Report the latest supplied total assets exactly as a full integer in USD, including its period end. Do not abbreviate to millions or billions. Explain why this is not a live price.',
});
assert.ok(research.verifiedFacts?.length > 0, 'Real SEC facts must be retrieved on the deployed server.');
const assets = research.verifiedFacts.find(f => /total assets/i.test(f.label));
assert.ok(assets, 'SEC total assets required for the factual check.');
const generated = JSON.stringify(research.data).replaceAll(',', '');
assert.ok(generated.includes(String(assets.value)), 'Generated answer must reproduce the supplied assets figure exactly.');
assert.ok(generated.includes(assets.periodEnd), 'Generated answer must preserve the reporting period.');
assert.ok(research.data.evidence.every(e => research.verifiedFacts.some(f => e.source === f.sourceUrl)));
assert.ok(research.sources.some(s => s.url?.startsWith('https://data.sec.gov/')));
console.log(JSON.stringify({ status: 'passed', checkedAt: new Date().toISOString(), listings: listings.map(x => x.ticker), secFacts: research.verifiedFacts.length, assetsPeriod: assets.periodEnd, note: 'Three listing probes and one exact filing-value check; not universal coverage or broad AI accuracy certification.' }));
