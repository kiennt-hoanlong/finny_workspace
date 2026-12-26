'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SRC_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.liquid']);
const SKIP_DIR = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.session-summary']);

function* walk(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) continue;
      yield* walk(path.join(dir, e.name));
    } else if (SRC_EXT.has(path.extname(e.name))) {
      yield path.join(dir, e.name);
    }
  }
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function grepReferences(workspaceRoot, symbols) {
  if (!symbols || !symbols.length) return [];
  const patterns = symbols.map((s) => ({ s, re: new RegExp(`\\b${escapeRe(s)}\\b`) }));
  const results = [];
  for (const file of walk(workspaceRoot)) {
    let content;
    try { content = fs.readFileSync(file, 'utf8'); } catch { continue; }
    if (!patterns.some((p) => p.re.test(content))) continue;
    const rel = path.relative(workspaceRoot, file).replace(/\\/g, '/');
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      for (const p of patterns) {
        if (p.re.test(lines[i])) results.push({ file: rel, line: i + 1, match: p.s });
      }
    }
  }
  return results;
}

module.exports = { grepReferences };
