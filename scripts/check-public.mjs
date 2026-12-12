import assert from 'node:assert/strict';

const origin = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
assert.equal(origin.protocol, 'https:');
const get = async path => {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  return response;
};
const health = await (await get('/api/health')).json();
assert.equal(health.status, 'ready');
assert.equal(health.ai.configured, true);
for (const path of ['/markets', '/portfolio', '/research', '/charts', '/methodology', '/privacy']) {
  const response = await get(path);
  const policy = response.headers.get('content-security-policy') || '';
  assert.ok(policy.includes("'strict-dynamic'") && policy.includes("'nonce-"), `${path}: strict script policy missing`);
  assert.ok(!policy.includes("'unsafe-eval'"), `${path}: production script policy allows eval`);
  const html = await response.text();
  assert.ok(html.includes('TickerApp'), `${path}: application HTML missing`);
  if (health.marketData === 'sample') assert.ok(html.includes('Sample equity data'), `${path}: sample disclosure missing`);
}
console.log(JSON.stringify({ status: 'passed', checkedAt: new Date().toISOString(), marketData: health.marketData, aiProvider: health.ai.provider, note: 'HTTP/readiness checks only; no billable provider calls or user holdings transmitted.' }));
