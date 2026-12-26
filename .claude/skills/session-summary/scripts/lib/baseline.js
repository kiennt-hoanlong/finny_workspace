'use strict';

const { gitSafe } = require('./git');

function exists(cwd, ref) {
  return gitSafe(cwd, ['rev-parse', '--verify', '--quiet', ref]) != null;
}

function resolveBaseline(cwd, branch) {
  if (exists(cwd, '@{push}')) {
    const ref = gitSafe(cwd, ['rev-parse', '--abbrev-ref', '@{push}']);
    return { baseline: ref || '@{push}', baselineKind: 'push' };
  }
  if (exists(cwd, '@{upstream}')) {
    const ref = gitSafe(cwd, ['rev-parse', '--abbrev-ref', '@{upstream}']);
    return { baseline: ref || '@{upstream}', baselineKind: 'upstream' };
  }
  if (branch && exists(cwd, `origin/${branch}`)) {
    return { baseline: `origin/${branch}`, baselineKind: 'origin' };
  }
  return { baseline: null, baselineKind: 'none' };
}

// Default/integration branch of a repo — detected dynamically, never hardcoded.
function defaultBranchRef(cwd) {
  const head = gitSafe(cwd, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
  if (head) return head.replace('refs/remotes/', ''); // e.g. origin/main
  for (const cand of ['origin/main', 'origin/master', 'origin/develop', 'main', 'master', 'develop']) {
    if (exists(cwd, cand)) return cand;
  }
  return null;
}

// Baseline = where the current branch forked from the default branch.
// Captures every commit made in this branch (pushed + unpushed) + working changes.
function resolveBranchBase(cwd) {
  const def = defaultBranchRef(cwd);
  if (!def) return { baseline: null, baselineKind: 'none' };
  const mergeBase = gitSafe(cwd, ['merge-base', 'HEAD', def]);
  if (!mergeBase) return { baseline: null, baselineKind: 'none' };
  return { baseline: mergeBase, baselineKind: 'branch-base', baseRef: def };
}

module.exports = { resolveBaseline, defaultBranchRef, resolveBranchBase };
