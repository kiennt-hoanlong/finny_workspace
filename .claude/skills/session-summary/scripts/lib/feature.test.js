const { test } = require('node:test');
const assert = require('node:assert');
const { deriveFeatureName } = require('./feature');

test('strips feature/ prefix', () => {
  assert.equal(deriveFeatureName('feature/claim-portal'), 'claim-portal');
});
test('strips fix/ prefix', () => {
  assert.equal(deriveFeatureName('fix/abc-123'), 'abc-123');
});
test('keeps plain branch name', () => {
  assert.equal(deriveFeatureName('main'), 'main');
});
test('returns null for detached HEAD', () => {
  assert.equal(deriveFeatureName('HEAD'), null);
});
test('returns null for empty/undefined', () => {
  assert.equal(deriveFeatureName(''), null);
  assert.equal(deriveFeatureName(null), null);
});
