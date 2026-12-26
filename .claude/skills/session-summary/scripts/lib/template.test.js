const { test } = require('node:test');
const assert = require('node:assert');
const { renderHtml } = require('./template');

const data = {
  generatedAt: '2026-06-14T10:00:00Z',
  feature: 'claim-portal',
  repos: [{
    name: 'backend', path: 'backend', branch: 'feature/claim-portal',
    baseline: 'origin/feature/claim-portal', baselineKind: 'origin',
    unpushedCommits: [{ hash: 'f016e27', subject: 'feat: x', author: 'A', date: '2026-06-14' }],
    files: [{
      path: 'src/claim.service.ts', status: 'M', additions: 10, deletions: 2,
      isTest: false, binary: false, truncated: false, diff: '+added\n-removed', symbols: ['createClaim'], references: [],
    }],
  }],
};
const analysis = {
  summary: 'One change in backend.',
  items: [{
    repo: 'backend', path: 'src/claim.service.ts', notable: true, showDiff: true,
    tag: 'feat', risk: 'high', what: 'Changed createClaim', why: 'May break FE',
    testCoverage: { status: 'partial', tests: [], note: 'no error-path test' },
    impacts: [{ repo: 'frontend', path: 'frontend/src/api/claim.ts', kind: 'cross-repo-possible', note: '' }],
  }],
  reviewChecklist: ['Check FE claim.ts'],
};

test('renders a full html document with key sections', () => {
  const html = renderHtml(data, analysis);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /claim-portal/);
  assert.match(html, /One change in backend\./);
  assert.match(html, /createClaim/);
  assert.match(html, /Changed createClaim/);
  assert.match(html, /cytoscape/);
  assert.match(html, /Check FE claim.ts/);
  assert.match(html, /id="impact-map"/);
});

test('uses Vietnamese section labels and the lang attribute', () => {
  const html = renderHtml(data, analysis);
  assert.match(html, /<html lang="vi"/);
  assert.match(html, /<h2>Tổng quan<\/h2>/);
  assert.match(html, /<h2>Sơ đồ tác động<\/h2>/);
  assert.match(html, /<h2>Bản đồ tác động<\/h2>/);
  assert.match(html, /<h2>Danh sách cần review<\/h2>/);
});

test('does not render an All Changes file-list section', () => {
  const html = renderHtml(data, analysis);
  assert.doesNotMatch(html, /All Changes/);
  assert.doesNotMatch(html, /<tr id="file-/);
});

test('embeds graph elements as JSON', () => {
  const html = renderHtml(data, analysis);
  assert.match(html, /window\.__GRAPH__/);
  assert.match(html, /backend::src\/claim.service.ts/);
});

test('escapes malicious content in summary', () => {
  const html = renderHtml(data, { ...analysis, summary: '<img src=x onerror=alert(1)>' });
  assert.doesNotMatch(html, /<img src=x onerror/);
  assert.match(html, /&lt;img/);
});

test('sanitizes </script> in graph data embedded as JSON', () => {
  const evilAnalysis = JSON.parse(JSON.stringify(analysis));
  evilAnalysis.items[0].path = 'src/evil</script><script>alert(1)//.ts';
  const html = renderHtml(data, evilAnalysis);
  // the raw closing-tag sequence must never appear inside the embedded JSON
  assert.doesNotMatch(html, /<\/script><script>alert/i);
  assert.match(html, /<\\\/script>/); // escaped form is present
});

test('omits diff when showDiff is false', () => {
  const a2 = JSON.parse(JSON.stringify(analysis));
  a2.items[0].showDiff = false;
  const html = renderHtml(data, a2);
  assert.doesNotMatch(html, /d-add/);
});
