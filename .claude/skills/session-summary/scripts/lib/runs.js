'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Filename-safe form of a timestamp (or any string).
function sanitizeStamp(s) {
  return String(s).replace(/[:.]/g, '-').replace(/[^\w-]/g, '_');
}

// Directory name for one run: <feature>-<sanitized-stamp>.
// The stamp is sanitized but feature is left as-is (it is already a slug).
function runDirName(feature, stamp) {
  return `${feature}-${sanitizeStamp(stamp)}`;
}

// Newest run directory under runsRoot (by mtime), or null if none.
function latestRunDir(runsRoot) {
  let entries;
  try { entries = fs.readdirSync(runsRoot, { withFileTypes: true }); } catch { return null; }
  let best = null, bestM = -Infinity;
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const full = path.join(runsRoot, e.name);
    let m;
    try { m = fs.statSync(full).mtimeMs; } catch { continue; }
    if (m > bestM) { bestM = m; best = full; }
  }
  return best;
}

module.exports = { sanitizeStamp, runDirName, latestRunDir };
