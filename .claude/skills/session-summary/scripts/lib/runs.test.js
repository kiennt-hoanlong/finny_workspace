const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sanitizeStamp, runDirName, latestRunDir } = require('./runs');

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-runs-')); }

test('sanitizeStamp makes a filename-safe string', () => {
  assert.equal(sanitizeStamp('2026-06-14T10:30:00.000Z'), '2026-06-14T10-30-00-000Z');
  assert.equal(sanitizeStamp('a b/c'), 'a_b_c');
});

test('runDirName combines feature and sanitized stamp', () => {
  assert.equal(runDirName('claim-portal', '2026-06-14T10:30:00Z'), 'claim-portal-2026-06-14T10-30-00Z');
});

test('latestRunDir returns null when root missing or empty', () => {
  assert.equal(latestRunDir(path.join(tmp(), 'nope')), null);
  assert.equal(latestRunDir(tmp()), null);
});

test('latestRunDir returns the most recently modified run dir', () => {
  const root = tmp();
  const a = path.join(root, 'feat-a-1'); fs.mkdirSync(a);
  const b = path.join(root, 'feat-b-2'); fs.mkdirSync(b);
  // Force deterministic mtimes: b newer than a.
  fs.utimesSync(a, new Date(1000), new Date(1000));
  fs.utimesSync(b, new Date(2000), new Date(2000));
  assert.equal(latestRunDir(root), b);
  // Make a newer; it should now win.
  fs.utimesSync(a, new Date(3000), new Date(3000));
  assert.equal(latestRunDir(root), a);
});

test('latestRunDir ignores files, only considers directories', () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, 'stray.json'), '{}');
  assert.equal(latestRunDir(root), null);
});
