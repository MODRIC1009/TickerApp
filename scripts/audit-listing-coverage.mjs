import './register-typescript.mjs';
import { writeFile, mkdir } from 'node:fs/promises';
import { GLOBAL_INSTRUMENTS } from '../packages/market-data/src/instrument-catalog.ts';
import { openFigiQuery } from '../packages/market-data/src/listing-query.ts';
const mics = { nasdaq: 'XNGS', nyse: 'XNYS', tsx: 'XTSE', lse: 'XLON', xetra: 'XETR', 'euronext-paris': 'XPAR', 'euronext-amsterdam': 'XAMS', six: 'XSWX', nse: 'XNSE', jpx: 'XTKS', hkex: 'XHKG', sse: 'XSHG', szse: 'XSHE', krx: 'XKRX', twse: 'XTAI', sgx: 'XSES', asx: 'XASX', b3: 'BVMF', bmv: 'XMEX', jse: 'XJSE' };
const results = [];
for (let start = 0; start < GLOBAL_INSTRUMENTS.length; start += 10) {
  const batch = GLOBAL_INSTRUMENTS.slice(start, start + 10);
  const jobs = batch.map(i => openFigiQuery({ ticker: i.symbol, mic: mics[i.exchangeId], currency: i.symbol === 'SHEL' ? 'GBX' : i.symbol === 'NPN' ? 'ZAC' : i.currency }));
  const response = await fetch('https://api.openfigi.com/v3/mapping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(jobs), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`OpenFIGI HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== batch.length) throw new Error('Invalid result count');
  batch.forEach((i, index) => results.push({ symbol: i.symbol, exchangeId: i.exchangeId, query: jobs[index], status: data[index].data?.length === 1 ? 'one-provider-match' : data[index].data?.length ? 'ambiguous' : 'unresolved', matches: data[index].data ?? [], warning: data[index].warning ?? data[index].error ?? null, primaryListing: 'not-established', benchmarkCoverage: 'not-established' }));
}
await mkdir('docs/validation', { recursive: true });
await writeFile('docs/validation/listing-coverage-report.json', JSON.stringify({ checkedAt: new Date().toISOString(), source: 'https://www.openfigi.com/api/documentation', scope: 'Current reference catalog only; not the worldwide security universe or issuer-primary-listing certification.', results }, null, 2) + '\n');
console.log(JSON.stringify(results.map(r => ({ symbol: r.symbol, status: r.status, warning: r.warning })), null, 2));
