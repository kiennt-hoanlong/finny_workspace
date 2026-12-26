const { test } = require('node:test');
const assert = require('node:assert');
const { escapeHtml, renderDiff, riskBadge, statusBadge } = require('./render-helpers');

test('escapeHtml escapes html-significant chars', () => {
  assert.equal(escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
});

test('renderDiff wraps added/removed/context lines with classes', () => {
  const html = renderDiff('+added\n-removed\n context\n@@ hunk @@');
  assert.match(html, /class="d-add"[^>]*>\+added/);
  assert.match(html, /class="d-del"[^>]*>-removed/);
  assert.match(html, /class="d-ctx"/);
  assert.match(html, /class="d-hunk"/);
});

test('renderDiff escapes html inside diff', () => {
  const html = renderDiff('+<script>');
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('riskBadge/statusBadge produce labelled spans', () => {
  assert.match(riskBadge('high'), /badge-risk-high/);
  assert.match(statusBadge('M'), />M</);
});
