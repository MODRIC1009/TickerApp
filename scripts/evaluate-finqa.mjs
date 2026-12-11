// FinQA: Chen et al., EMNLP 2021, UCSB NLP Group and collaborators.
// Dataset licence: CC BY 4.0 per https://finqasite.github.io/about.html.
// Downloaded source stays local; aggregate results and case IDs are published.
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
const sha = '0f16e2867befa6840783e58be38c9efb9229d742';
const source = `https://raw.githubusercontent.com/czyssrs/FinQA/${sha}/dataset/test.json`;
const base = new URL(process.env.CHECK_BASE_URL || 'https://tickerapp-five.vercel.app');
const offset = Number(process.env.FINQA_OFFSET || 16);
const reviewed = process.env.FINQA_SUITE === 'reviewed';
const manifestRaw = reviewed ? await readFile('docs/validation/finqa-reviewed-manifest.json', 'utf8') : null;
const manifest = manifestRaw ? JSON.parse(manifestRaw) : null;
if (manifest && manifest.sourceCommit !== sha) throw new Error('Reviewed source commit mismatch');
if (![0, 8, 16].includes(offset)) throw new Error('Only the fixed offsets 0, 8 and 16 are supported.');
const reportPath = process.env.FINQA_REPORT || (reviewed ? 'docs/validation/finqa-reviewed-report.json' : offset === 16 ? 'docs/validation/finqa-final-holdout-report.json' : offset === 8 ? 'docs/validation/finqa-holdout-report.json' : 'docs/validation/finqa-report.json');
{
  let exists = true;
  try { await access(reportPath); } catch (error) { if (error.code === 'ENOENT') exists = false; else throw error; }
  if (exists) throw new Error('Previous evaluation is preserved. Set FINQA_REPORT to a new path for a regression run.');
}
if (base.protocol !== 'https:') throw new Error('HTTPS required');
const download = await fetch(source, { signal: AbortSignal.timeout(30_000) });
if (!download.ok) throw new Error(`Dataset HTTP ${download.status}`);
const raw = await download.text();
const data = JSON.parse(raw);
// Fixed selection before inference: first eight numeric written answers whose
// executed reference agrees at the written precision, fitting the request cap.
const eligible = data.flatMap(row => {
  const answer = String(row.qa.answer).replaceAll(',', '').trim();
  if (!/^-?\d+(?:\.\d+)?%?$/.test(answer)) return [];
  const decimals = (answer.match(/\.(\d+)/)?.[1] || '').length;
  const expected = Number(answer.replace('%', ''));
  const tolerance = 0.5 * 10 ** -decimals + 1e-6;
  const execution = Number(row.qa.exe_ans) * (answer.endsWith('%') ? 100 : 1);
  if (!Number.isFinite(execution) || Math.abs(execution - expected) > tolerance) return [];
  const context = JSON.stringify({ before: row.pre_text, table: row.table, after: row.post_text });
  if (context.length > 12000) return [];
  return [{ row, context, expected, decimals, tolerance }];
});
const cases = manifest ? manifest.cases.map(({ id }) => {
  const item = eligible.find(item => item.row.id === id);
  if (!item) throw new Error(`Reviewed case missing: ${id}`);
  return item;
}) : eligible.slice(offset, offset + 8);
if (cases.length !== 8) throw new Error('Expected eight preregistered eligible cases');
const results = [];
await mkdir(dirname(reportPath), { recursive: true });
const save = async completed => writeFile(reportPath, JSON.stringify({ evaluatedAt: new Date().toISOString(), completed, origin: base.origin, source, sourceSha256: createHash('sha256').update(raw).digest('hex'), attribution: 'FinQA, Chen et al. (EMNLP 2021), UCSB NLP Group and collaborators; dataset CC BY 4.0; https://finqasite.github.io/about.html', reviewedManifestSha256: manifestRaw ? createHash('sha256').update(manifestRaw).digest('hex') : null, selection: manifest ? manifest.review : `Eight eligible numeric public-test cases starting at offset ${offset}, fixed before inference; no model-driven selection. Offsets 0, 8 and 16 are the original, medium-reasoning and high-reasoning samples respectively. Repeats are regression checks, not new untouched holdouts.`, acceptance: 'At least 7 of 8 numerically correct within written reference precision and all HTTP responses successful; latency recorded separately.', limitations: ['Small public-test sample, not full-benchmark performance or expert certification of the application.', 'Training-data exposure is unknown. Full source context is supplied; retrieval is not evaluated.', 'Rounding tolerance follows the written answer. No reference answer or reasoning program is sent to the model.'], results }, null, 2) + '\n');
await save(false);
for (const item of cases) {
  if (results.length) await new Promise(resolve => setTimeout(resolve, 60_000));
  const question = `Solve this historical financial-document arithmetic exercise using ONLY the document below, not the selected security's current SEC facts. This is an exercise, not verified current market evidence. Begin your thesis with FINAL_VALUE: followed by the numerical answer rounded to ${item.decimals} decimal places. For percentages write percentage points (12.3 for 12.3%), not a decimal fraction. Then show a short calculation and the unit. Do not invent a citation. Question: ${item.row.qa.question}\nDocument: ${item.context}`;
  const start = performance.now();
  const response = await fetch(new URL('/api/ai/research', base), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instrument: { symbol: 'AAPL', name: 'Apple Inc.', exchangeId: 'nasdaq', countryCode: 'US', currency: 'USD', assetClass: 'equity' }, question }), signal: AbortSignal.timeout(50_000) });
  const payload = await response.json();
  const thesis = payload.data?.thesis ?? '';
  const match = thesis.replaceAll(',', '').match(/FINAL_VALUE:\s*\$?\s*(-?\d+(?:\.\d+)?)/i);
  const actual = match ? Number(match[1]) : null;
  const passed = response.ok && actual !== null && Math.abs(actual - item.expected) <= item.tolerance;
  results.push({ id: item.row.id, expected: item.expected, actual, answer: thesis, error: response.ok ? null : payload.error ?? 'Request failed', errorCode: response.ok ? null : payload.code ?? null, tolerance: item.tolerance, status: response.status, milliseconds: Math.round(performance.now() - start), passed });
  await save(false); console.log(JSON.stringify(results.at(-1)));
}
await save(true);
if (results.filter(r => r.passed).length < 7 || results.some(r => r.status !== 200)) process.exitCode = 1;
