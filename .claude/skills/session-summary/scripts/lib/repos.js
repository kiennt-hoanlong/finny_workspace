'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SKIP_DIRS = new Set(['node_modules']);

function isGitRepo(dir) {
  return fs.existsSync(path.join(dir, '.git'));
}

function discoverRepos(workspaceRoot) {
  const repos = [];
  if (isGitRepo(workspaceRoot)) repos.push({ name: '(root)', path: '.' });

  let entries = [];
  try {
    entries = fs.readdirSync(workspaceRoot, { withFileTypes: true });
  } catch {
    return repos;
  }

  for (const e of entries) {
    if (!e.isDirectory()) continue;
    if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
    const full = path.join(workspaceRoot, e.name);
    if (isGitRepo(full)) repos.push({ name: e.name, path: e.name });
  }
  return repos;
}

module.exports = { isGitRepo, discoverRepos };
