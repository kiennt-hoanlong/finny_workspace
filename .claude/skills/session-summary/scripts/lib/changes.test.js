'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { collectRepoChanges, collectUnpushedCommits } = require('./changes');

function run(cwd, args) {
  execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
}
function initRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-ch-'));
  run(dir, ['init', '-b', 'main']);
  run(dir, ['config', 'user.email', 't@t.io']);
  run(dir, ['config', 'user.name', 'Test']);
  fs.writeFileSync(path.join(dir, 'base.txt'), 'base\n');
  run(dir, ['add', '.']);
  run(dir, ['commit', '-m', 'init']);
  return dir;
}

test('collects modified, untracked files vs HEAD (no baseline)', () => {
  const dir = initRepo();
  fs.writeFileSync(path.join(dir, 'base.txt'), 'base\nmore\n');
  fs.writeFileSync(path.join(dir, 'new.ts'), 'export const X = 1;\n');
  const files = collectRepoChanges(dir, null);
  const byPath = Object.fromEntries(files.map((f) => [f.path, f]));
  assert.ok(byPath['base.txt']);
  assert.equal(byPath['base.txt'].status, 'M');
  assert.ok(byPath['new.ts']);
  assert.equal(byPath['new.ts'].status, 'A');
  assert.ok(byPath['new.ts'].additions >= 1);
  assert.equal(byPath['new.ts'].isTest, false);
});

test('untracked file with no baseline still gets a +diff', () => {
  const dir = initRepo();
  fs.writeFileSync(path.join(dir, 'new.ts'), 'line1\nline2\n');
  const files = collectRepoChanges(dir, null);
  const f = files.find((x) => x.path === 'new.ts');
  assert.match(f.diff, /\+line1/);
});

test('collectUnpushedCommits returns commits ahead of baseline', () => {
  const dir = initRepo();
  run(dir, ['tag', 'base']);
  fs.writeFileSync(path.join(dir, 'base.txt'), 'changed\n');
  run(dir, ['commit', '-am', 'feat: second']);
  const commits = collectUnpushedCommits(dir, 'base');
  assert.equal(commits.length, 1);
  assert.equal(commits[0].subject, 'feat: second');
  assert.ok(commits[0].hash.length >= 7);
});
