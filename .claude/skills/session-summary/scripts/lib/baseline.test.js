const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { resolveBaseline, defaultBranchRef, resolveBranchBase } = require('./baseline');

function run(cwd, args) {
  execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
}
function initRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-bl-'));
  run(dir, ['init', '-b', 'main']);
  run(dir, ['config', 'user.email', 't@t.io']);
  run(dir, ['config', 'user.name', 'Test']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'hello\n');
  run(dir, ['add', '.']);
  run(dir, ['commit', '-m', 'init']);
  return dir;
}

test('baselineKind none when no remote/upstream', () => {
  const dir = initRepo();
  const r = resolveBaseline(dir, 'main');
  assert.equal(r.baselineKind, 'none');
  assert.equal(r.baseline, null);
});

test('baselineKind origin/upstream/push when origin/<branch> exists', () => {
  const remote = initRepo();
  const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-cl-'));
  run(path.dirname(clone), ['clone', remote, clone]);
  const r = resolveBaseline(clone, 'main');
  assert.ok(['push', 'upstream', 'origin'].includes(r.baselineKind));
  assert.ok(r.baseline && r.baseline.includes('main'));
});

test('defaultBranchRef finds local main when no remote', () => {
  const dir = initRepo();
  assert.equal(defaultBranchRef(dir), 'main');
});

test('resolveBranchBase returns merge-base with default branch (all branch commits)', () => {
  const dir = initRepo();
  // fork point = current HEAD on main
  const forkSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
  // create feature branch and add a (would-be pushed) commit
  run(dir, ['checkout', '-b', 'feature/x']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'hello\nmore\n');
  run(dir, ['commit', '-am', 'feat: work on branch']);

  const r = resolveBranchBase(dir);
  assert.equal(r.baselineKind, 'branch-base');
  assert.equal(r.baseRef, 'main');
  assert.equal(r.baseline, forkSha); // baseline = fork point, so diff covers the whole branch
});

test('resolveBranchBase is none when no default branch detectable', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssum-nb-'));
  run(dir, ['init', '-b', 'solo']);
  run(dir, ['config', 'user.email', 't@t.io']);
  run(dir, ['config', 'user.name', 'Test']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'x\n');
  run(dir, ['add', '.']);
  run(dir, ['commit', '-m', 'init']);
  const r = resolveBranchBase(dir);
  assert.equal(r.baselineKind, 'none');
});
