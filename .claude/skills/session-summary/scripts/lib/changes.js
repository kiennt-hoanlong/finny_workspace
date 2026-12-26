'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { gitSafe } = require('./git');
const { isTestFile, extractSymbols, truncateDiff } = require('./classify');

function parseNameStatus(out, map) {
  if (!out) return map;
  for (const line of out.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    const status = parts[0][0];
    const file = parts[parts.length - 1];
    map.set(file, status);
  }
  return map;
}

function collectUnpushedCommits(cwd, baseline) {
  if (!baseline) return [];
  const fmt = '%H%x1f%s%x1f%an%x1f%aI';
  const out = gitSafe(cwd, ['log', `${baseline}..HEAD`, `--pretty=format:${fmt}`]);
  if (!out) return [];
  return out.split('\n').filter(Boolean).map((line) => {
    const [hash, subject, author, date] = line.split('\x1f');
    return { hash: hash.slice(0, 7), subject, author, date };
  });
}

function fileNumstat(cwd, base, file) {
  const out = gitSafe(cwd, ['diff', '--numstat', base, '--', file]);
  if (!out) return { additions: 0, deletions: 0, binary: false };
  const parts = out.split('\n')[0].split('\t');
  const a = parts[0];
  const d = parts[1];
  if (a === '-' || d === '-') return { additions: 0, deletions: 0, binary: true };
  return { additions: Number(a) || 0, deletions: Number(d) || 0, binary: false };
}

function untrackedDiff(cwd, file) {
  const abs = path.join(cwd, file);
  let content = '';
  try {
    content = fs.readFileSync(abs, 'utf8');
  } catch {
    return { diff: '', additions: 0, binary: true };
  }
  // Treat as binary if content contains null bytes
  if (content.includes('\0')) {
    return { diff: '', additions: 0, binary: true };
  }
  const lines = content.length ? content.replace(/\n$/, '').split('\n') : [];
  const diff = lines.map((l) => '+' + l).join('\n');
  return { diff, additions: lines.length, binary: false };
}

function buildFileEntry(cwd, baseline, file, status) {
  const base = baseline || 'HEAD';
  let diff = gitSafe(cwd, ['diff', base, '--', file]) || '';
  let additions = 0;
  let deletions = 0;
  let binary = false;

  if (diff) {
    const ns = fileNumstat(cwd, base, file);
    additions = ns.additions;
    deletions = ns.deletions;
    binary = ns.binary;
    if (binary) diff = '';
  } else {
    // Untracked file or new file not yet in index relative to base
    const u = untrackedDiff(cwd, file);
    diff = u.diff;
    additions = u.additions;
    binary = u.binary;
  }

  const t = binary ? { diff: '', truncated: false } : truncateDiff(diff);
  return {
    path: file.replace(/\\/g, '/'),
    status,
    additions,
    deletions,
    isTest: isTestFile(file),
    binary,
    truncated: t.truncated,
    diff: t.diff,
    symbols: binary ? [] : extractSymbols(t.diff),
    references: [],
  };
}

function collectRepoChanges(cwd, baseline) {
  const map = new Map();

  // Changes between baseline and HEAD (only when baseline is set)
  if (baseline) {
    parseNameStatus(gitSafe(cwd, ['diff', '--name-status', `${baseline}...HEAD`]), map);
  }

  // Staged and unstaged changes vs HEAD (working tree vs HEAD)
  parseNameStatus(gitSafe(cwd, ['diff', '--name-status', 'HEAD']), map);

  // Untracked files
  const untracked = gitSafe(cwd, ['ls-files', '--others', '--exclude-standard']);
  if (untracked) {
    for (const f of untracked.split('\n').filter(Boolean)) {
      if (!map.has(f)) map.set(f, 'A');
    }
  }

  const files = [];
  for (const [file, status] of map) {
    files.push(buildFileEntry(cwd, baseline, file, status));
  }
  return files;
}

module.exports = { collectRepoChanges, collectUnpushedCommits };
