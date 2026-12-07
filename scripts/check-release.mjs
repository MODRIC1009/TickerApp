import assert from 'node:assert/strict';
const origin = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
assert.equal(origin.protocol, 'https:');
async function request(path, body) {
  const response = await fetch(new URL(path, origin), { ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(30_000) });
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  return response.json();
}
const health = await request('/api/health');
assert.equal(health.status, 'ready');
assert.equal(health.storage?.mode, 'shared');
assert.equal(health.storage?.required, true);
const backtest = await request('/api/analytics/backtest', {
  symbol: 'AAPL', initialCapital: 100, strategy: 'buy-and-hold',
  prices: [{ timestamp: '2026-01-01', price: 100 }, { timestamp: '2026-01-02', price: 105 }, { timestamp: '2026-01-03', price: 110 }],
});
assert.equal(backtest.success, true);
assert.ok(Math.abs(backtest.result.finalCapital - 110) < 1e-8);
const portfolio = await request('/api/portfolio/analyze', { holdings: [{ symbol: 'AAPL', quantity: 1, averageCost: 200 }], reportingCurrency: 'INR' });
assert.ok(portfolio.holdings[0].marketValue > 0);
assert.ok(portfolio.portfolioRisk[0].result.observations >= 20);
const conversion = portfolio.convertedValuation;
assert.equal(conversion.error, null);
assert.equal(conversion.rates.length, 1);
const rate = conversion.rates[0];
assert.equal(rate.from, 'USD'); assert.ok(rate.rate > 0);
const age = Date.parse(rate.quoteDate) - Date.parse(rate.rateDate);
assert.ok(age >= 0 && age <= 7 * 86_400_000);
assert.ok(Math.abs(conversion.marketValue - portfolio.holdings[0].marketValue * rate.rate) < 1e-6);
console.log(JSON.stringify({ status: 'passed', checkedAt: new Date().toISOString(), checks: ['shared configuration', 'protected backtest', 'portfolio risk', 'dated USD/INR conversion'], marketData: health.marketData, note: 'Synthetic test holdings only. Real reference FX conversion does not turn sample equity prices into live prices.' }));
