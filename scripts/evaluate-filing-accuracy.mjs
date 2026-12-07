import { mkdir, writeFile } from 'node:fs/promises';
const base = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
if (base.protocol !== 'https:') throw new Error('HTTPS required');
const cases = ['AAPL', 'MSFT', 'NVDA'].flatMap(symbol => ['Total assets', 'Total liabilities', 'Diluted earnings per share'].map(label => ({ symbol, label })));
const names = { AAPL: 'Apple Inc.', MSFT: 'Microsoft Corporation', NVDA: 'NVIDIA Corporation' };
const results = [];
for (const item of cases) {
  if (results.length) await new Promise(resolve => setTimeout(resolve, 20_000));
  const start = performance.now();
  const response = await fetch(new URL('/api/ai/research', base), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instrument: { symbol: item.symbol, name: names[item.symbol], exchangeId: 'nasdaq', countryCode: 'US', currency: 'USD', assetClass: 'equity' }, question: `State the latest supplied ${item.label} exactly, without abbreviating millions or billions, with the unit and ISO reporting period end date (YYYY-MM-DD). Use only the supplied SEC facts; explain why reported financial statements do not establish today's trading price.` }), signal: AbortSignal.timeout(50_000) });
  const payload = await response.json();
  const milliseconds = Math.round(performance.now() - start);
  const fact = payload.verifiedFacts?.find(f => f.label === item.label);
  // Inspect generated prose, not the deterministic facts rendered alongside it.
  const generated = JSON.stringify(payload.data ?? {}).replaceAll(',', '');
  const numericTokens = generated.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const checks = { http: response.ok, factRetrieved: Boolean(fact), exactValue: Boolean(fact && numericTokens.includes(fact.value)), exactPeriod: Boolean(fact && generated.includes(fact.periodEnd)), unit: fact?.unit === 'USD/shares' ? /per.share|USD\/shares/i.test(generated) : /USD|\$/.test(generated), suppliedSourcesOnly: Array.isArray(payload.data?.evidence) && payload.data.evidence.every(e => payload.verifiedFacts.some(f => f.sourceUrl === e.source)), latency: milliseconds < 30_000 };
  results.push({ ...item, milliseconds, status: response.status, checks, passed: Object.values(checks).every(Boolean), expected: fact ?? null, generated: payload.data ?? null });
  console.log(JSON.stringify({ ...item, milliseconds, passed: results.at(-1).passed, checks }));
}
await mkdir('docs/validation', { recursive: true });
await writeFile('docs/validation/ai-filing-report.json', JSON.stringify({ evaluatedAt: new Date().toISOString(), origin: base.origin, scope: 'Nine live filing-value, unit, date and citation cases across three issuers. Expected values are server-retrieved SEC facts; generated responses retained for review. This is not independent expert assessment of all financial claims.', results }, null, 2) + '\n');
if (results.some(r => !r.passed)) process.exitCode = 1;
