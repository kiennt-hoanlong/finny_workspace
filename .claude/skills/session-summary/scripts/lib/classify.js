'use strict';

const TEST_PATTERNS = [
  /\.spec\.[jt]sx?$/,
  /\.test\.[jt]sx?$/,
  /\.e2e-spec\.[jt]sx?$/,
  /(^|\/)__tests__\//,
  /(^|\/)tests?\//,
];

function isTestFile(p) {
  const norm = String(p).replace(/\\/g, '/');
  return TEST_PATTERNS.some((re) => re.test(norm));
}

const SYMBOL_STOPLIST = new Set([
  'index', 'data', 'value', 'type', 'props', 'state', 'item', 'list', 'name',
]);

function extractSymbols(diff) {
  const symbols = new Set();
  const re = /^\+.*\bexport\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;
  for (const line of String(diff).split('\n')) {
    const m = line.match(re);
    if (!m) continue;
    const sym = m[1];
    if (sym.length >= 4 && !SYMBOL_STOPLIST.has(sym.toLowerCase())) symbols.add(sym);
  }
  return [...symbols];
}

const MAX_DIFF_BYTES = 60 * 1024;

function truncateDiff(diff, max = MAX_DIFF_BYTES) {
  const text = String(diff);
  if (Buffer.byteLength(text, 'utf8') <= max) return { diff: text, truncated: false };
  const sliced = Buffer.from(text, 'utf8').slice(0, max).toString('utf8');
  return { diff: sliced + '\n... [diff truncated]', truncated: true };
}

module.exports = { isTestFile, extractSymbols, truncateDiff };
