'use strict';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderDiff(diff) {
  const rows = String(diff).split('\n').map((line) => {
    let cls = 'd-ctx';
    if (line.startsWith('@@')) cls = 'd-hunk';
    else if (line.startsWith('+')) cls = 'd-add';
    else if (line.startsWith('-')) cls = 'd-del';
    return `<div class="${cls}">${escapeHtml(line) || '&nbsp;'}</div>`;
  });
  return rows.join('');
}

const RISK_LABEL = { high: 'CAO', medium: 'T.BÌNH', low: 'THẤP' };

function riskBadge(risk) {
  const r = (risk || 'low').toLowerCase();
  const label = RISK_LABEL[r] || r.toUpperCase();
  return `<span class="badge badge-risk-${r}">${escapeHtml(label)}</span>`;
}

function statusBadge(status) {
  return `<span class="badge badge-status badge-st-${escapeHtml(status)}">${escapeHtml(status)}</span>`;
}

module.exports = { escapeHtml, renderDiff, riskBadge, statusBadge };
