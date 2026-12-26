const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { discoverRepos, isGitRepo } = require('./repos');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-'));
}

test('isGitRepo true when .git dir present', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.git'));
  assert.equal(isGitRepo(root), true);
});

test('discoverRepos finds root + subproject repos, skips node_modules/dotdirs', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.git'));
  fs.mkdirSync(path.join(root, 'backend'));
  fs.mkdirSync(path.join(root, 'backend', '.git'));
  fs.mkdirSync(path.join(root, 'frontend'));
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.mkdirSync(path.join(root, 'node_modules', '.git'));
  const repos = discoverRepos(root).map((r) => r.name).sort();
  assert.deepEqual(repos, ['(root)', 'backend']);
});

test('discoverRepos treats .git file (submodule) as a repo', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, 'storefront'));
  fs.writeFileSync(path.join(root, 'storefront', '.git'), 'gitdir: ../.git/modules/storefront');
  const repos = discoverRepos(root).map((r) => r.name);
  assert.deepEqual(repos, ['storefront']);
});
