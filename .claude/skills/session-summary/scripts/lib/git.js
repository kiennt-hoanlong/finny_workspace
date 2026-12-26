'use strict';

const { execFileSync } = require('node:child_process');

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  }).replace(/\s+$/, '');
}

function gitSafe(cwd, args) {
  try {
    return git(cwd, args);
  } catch {
    return null;
  }
}

function currentBranch(cwd) {
  const b = gitSafe(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);
  return b || null;
}

module.exports = { git, gitSafe, currentBranch };
