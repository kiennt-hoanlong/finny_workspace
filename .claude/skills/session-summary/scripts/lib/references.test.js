const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { grepReferences } = require('./references');

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-ref-')); }

test('finds word-boundary matches in source files, skips node_modules', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, 'frontend'));
  fs.writeFileSync(path.join(root, 'frontend', 'api.ts'), 'import { createClaim } from "x";\ncreateClaim();\n');
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'node_modules', 'junk.ts'), 'createClaim();\n');
  const refs = grepReferences(root, ['createClaim']);
  const files = [...new Set(refs.map((r) => r.file))];
  assert.deepEqual(files, ['frontend/api.ts']);
  assert.equal(refs.length, 2);
});

test('returns empty for no symbols', () => {
  const root = tmp();
  assert.deepEqual(grepReferences(root, []), []);
});

test('word boundary prevents partial matches', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'a.ts'), 'createClaimX();\n');
  assert.deepEqual(grepReferences(root, ['createClaim']), []);
});
