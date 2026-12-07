import assert from 'node:assert/strict';
const base = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
assert.equal(base.protocol, 'https:');
for (const [ticker, mic, currency, figi] of [
  ['SHEL', 'XLON', 'GBX', 'BBG0149N4YC8'], ['0700', 'XHKG', 'HKD', 'BBG000BJ35N5'],
  ['D05', 'XSES', 'SGD', 'BBG000BFDGY6'], ['NPN', 'XJSE', 'ZAC', 'BBG000CTYB91'],
  ['AMXB', 'XMEX', 'MXN', 'BBG000CYYZ88'], ['PETR4', 'BVMF', 'BRL', null],
]) {
  const response = await fetch(new URL('/api/market-data/verify', base), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticker, mic, currency }), signal: AbortSignal.timeout(20_000) });
  const result = await response.json();
  assert.equal(response.status, 200, `${ticker}: ${result.error || response.status}`);
  assert.equal(result.status, figi ? 'matched' : 'ambiguous', ticker);
  if (figi) assert.equal(result.matches[0].figi, figi, ticker);
  assert.equal(result.primaryListing, 'not-established');
}
const page = await fetch(new URL('/methodology', base), { signal: AbortSignal.timeout(20_000) });
assert.equal(page.status, 200);
assert.ok((await page.text()).includes('Europe exceeded the nominal range'));
console.log(JSON.stringify({ status: 'passed', checkedAt: new Date().toISOString(), checks: ['five corrected international identities', 'preserved Petrobras ambiguity', 'published adverse risk evidence'] }));
