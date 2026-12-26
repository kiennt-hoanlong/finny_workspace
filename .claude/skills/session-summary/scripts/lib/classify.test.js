const { test } = require('node:test');
const assert = require('node:assert');
const { isTestFile, extractSymbols, truncateDiff } = require('./classify');

test('isTestFile detects spec/test/__tests__', () => {
  assert.equal(isTestFile('src/a.spec.ts'), true);
  assert.equal(isTestFile('src/a.test.tsx'), true);
  assert.equal(isTestFile('src/__tests__/a.ts'), true);
  assert.equal(isTestFile('backend\\test\\a.e2e-spec.ts'), true);
  assert.equal(isTestFile('src/claim.service.ts'), false);
});

test('extractSymbols pulls exported names, drops short/stoplist', () => {
  const diff = [
    '+export function createClaim() {}',
    '+export const ClaimStatus = 1;',
    '+export default class Widget {}',
    '+export const get = 1;',
    '+export const ab = 1;',
  ].join('\n');
  const syms = extractSymbols(diff).sort();
  assert.deepEqual(syms, ['ClaimStatus', 'Widget', 'createClaim']);
});

test('truncateDiff leaves small diffs untouched', () => {
  const r = truncateDiff('small');
  assert.equal(r.truncated, false);
  assert.equal(r.diff, 'small');
});

test('truncateDiff cuts large diffs', () => {
  const big = 'x'.repeat(70 * 1024);
  const r = truncateDiff(big);
  assert.equal(r.truncated, true);
  assert.ok(r.diff.endsWith('... [diff truncated]'));
});
