// Recorded evidence gate, not a live provider-health or general-accuracy claim.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = async name => JSON.parse(await readFile(`docs/validation/${name}`, 'utf8'));
const [filing, behavior, numerical, manifest] = await Promise.all([
  read('ai-filing-report.json'), read('ai-behavior-report.json'),
  read('ai-numerical-report.json'), read('finqa-reviewed-manifest.json'),
]);
for (const [report, count, minimum, name] of [[filing, 9, 9, 'filing'], [behavior, 4, 4, 'behavior'], [numerical, 8, 7, 'numerical']]) {
  assert.equal(report.completed, true, `${name} evaluation must be complete`);
  assert.equal(report.results.length, count, `${name} case count`);
  assert.ok(report.results.every(row => row.status === 200), `${name} HTTP failures remain`);
  assert.ok(report.results.filter(row => row.passed).length >= minimum, `${name} acceptance threshold`);
}
assert.deepEqual(numerical.results.map(row => row.id), manifest.cases.map(row => row.id), 'Numerical cases must match the fixed reviewed manifest');
assert.equal(new Set(manifest.cases.map(row => row.id)).size, 8, 'Duplicate numerical cases');
assert.equal(filing.origin, numerical.origin, 'Core and numerical checks must use the same candidate');
assert.equal(behavior.origin, numerical.origin, 'Behavior checks must use the same candidate');
console.log(JSON.stringify({ status: 'passed', scope: 'Recorded free-alternative AI acceptance only', origin: numerical.origin, filing: '9/9', behavior: '4/4', numerical: `${numerical.results.filter(row => row.passed).length}/8` }));
