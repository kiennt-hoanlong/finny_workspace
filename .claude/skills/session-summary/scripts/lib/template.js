'use strict';

const { escapeHtml, renderDiff, riskBadge } = require('./render-helpers');
const { buildGraphModel } = require('./graph-model');

const CYTO_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/cytoscape/3.30.2/cytoscape.min.js';

const COV_LABEL = { covered: 'đủ test', partial: 'một phần', none: 'chưa có' };

// Safe-embed a JS object inside an inline <script>: prevent `</script>` and
// HTML-comment sequences from breaking out of the script element.
function safeJson(obj) {
  return JSON.stringify(obj)
    .replace(/<\//g, '<\\/')
    .replace(/<!--/g, '<\\!--');
}

function totals(data) {
  let files = 0, add = 0, del = 0;
  for (const r of data.repos) for (const f of r.files) { files++; add += f.additions; del += f.deletions; }
  return { repos: data.repos.length, files, add, del };
}

function coverageCount(analysis) {
  const notable = (analysis.items || []).filter((i) => i.notable);
  const covered = notable.filter((i) => i.testCoverage && i.testCoverage.status === 'covered').length;
  return { covered, total: notable.length };
}

function renderImpactCard(it) {
  const cov = it.testCoverage || { status: 'none', tests: [], note: '' };
  const covLabel = COV_LABEL[cov.status] || cov.status;
  const impacts = (it.impacts || []).map((imp) => {
    const cross = imp.kind === 'cross-repo-possible' ? ' <em>(khác repo?)</em>' : '';
    return `<li><code>${escapeHtml(imp.repo)}/${escapeHtml(imp.path)}</code>${cross} ${escapeHtml(imp.note || '')}</li>`;
  }).join('');
  const diff = it.showDiff && it._diff
    ? `<details class="diff"><summary>Xem diff</summary><pre class="diffbox">${renderDiff(it._diff)}</pre></details>`
    : '';
  return `
  <div class="card" data-repo="${escapeHtml(it.repo)}" data-risk="${escapeHtml(it.risk || 'low')}" data-path="${escapeHtml(it.path)}" id="impact-${escapeHtml(it.repo)}-${escapeHtml(it.path)}">
    <div class="card-head">${riskBadge(it.risk)} <span class="badge badge-tag">${escapeHtml(it.tag || '?')}</span>
      <span class="badge badge-cov badge-cov-${escapeHtml(cov.status)}">test: ${escapeHtml(covLabel)}</span>
      <code>${escapeHtml(it.repo)}/${escapeHtml(it.path)}</code></div>
    <p><strong>Thay đổi:</strong> ${escapeHtml(it.what || '')}</p>
    <p><strong>Lý do:</strong> ${escapeHtml(it.why || '')}</p>
    ${cov.note ? `<p class="muted"><strong>Test:</strong> ${escapeHtml(cov.note)}</p>` : ''}
    ${impacts ? `<div><strong>Tác động tới:</strong><ul>${impacts}</ul></div>` : '<p class="muted">Không phát hiện tác động.</p>'}
    ${diff}
  </div>`;
}

function rank(r) { return r === 'high' ? 3 : r === 'medium' ? 2 : 1; }

function renderHtml(data, analysis) {
  const t = totals(data);
  const cov = coverageCount(analysis);
  const items = (analysis.items || []).filter((i) => i.notable)
    .sort((a, b) => rank(b.risk) - rank(a.risk));
  const hasDiff = items.some((i) => i.showDiff);

  const diffIndex = {};
  for (const r of data.repos) for (const f of r.files) diffIndex[`${r.name}::${f.path}`] = f.diff;
  for (const it of items) it._diff = diffIndex[`${it.repo}::${it.path}`];

  const repoNames = data.repos.map((r) => r.name);
  const graph = buildGraphModel(analysis, { maxNodes: 40 });

  const repoChips = repoNames.map((n) => `<button class="chip" data-filter-repo="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join('');
  const riskChips = [['high', 'CAO'], ['medium', 'T.BÌNH'], ['low', 'THẤP']].map(([rk, lb]) => `<button class="chip" data-filter-risk="${rk}">${lb}</button>`).join('');
  const checklist = (analysis.reviewChecklist || []).map((c) => `<li><label><input type="checkbox"> ${escapeHtml(c)}</label></li>`).join('');

  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tổng hợp Session · ${escapeHtml(data.feature)}</title>
<style>
:root{--hi:#d92d20;--med:#dc6803;--lo:#667085}
*{box-sizing:border-box}body{font:14px/1.5 system-ui,sans-serif;margin:0;color:#1d2939;background:#f9fafb}
header{padding:16px 24px;background:#101828;color:#fff}
header .stats{margin-top:6px;font-size:13px;color:#d0d5dd}
main{max-width:1100px;margin:0 auto;padding:24px}
section.block{background:#fff;border:1px solid #eaecf0;border-radius:8px;padding:16px;margin-bottom:20px}
.filterbar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #eaecf0;padding:10px 24px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.chip{border:1px solid #d0d5dd;background:#fff;border-radius:16px;padding:3px 12px;cursor:pointer;font-size:12px}
.chip.active{background:#101828;color:#fff;border-color:#101828}
.badge{display:inline-block;border-radius:4px;padding:1px 7px;font-size:11px;font-weight:600;color:#fff}
.badge-risk-high{background:var(--hi)}.badge-risk-medium{background:var(--med)}.badge-risk-low{background:var(--lo)}
.badge-tag{background:#475467}.badge-test{background:#7a5af8}.badge-status{background:#475467}
.badge-cov-covered{background:#067647}.badge-cov-partial{background:#dc6803}.badge-cov-none{background:#b42318}
.card{border:1px solid #eaecf0;border-radius:8px;padding:14px;margin-bottom:14px;background:#fff}
.card-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.muted{color:#667085}.num{text-align:right;white-space:nowrap}
code{background:#f2f4f7;padding:1px 5px;border-radius:4px;font-size:12.5px}
${hasDiff ? `.diffbox{background:#0d1117;color:#c9d1d9;padding:10px;border-radius:6px;overflow:auto;font:12px/1.45 ui-monospace,monospace}
.diffbox .d-add{color:#7ee787}.diffbox .d-del{color:#ff7b72}.diffbox .d-hunk{color:#79c0ff}.diffbox .d-ctx{color:#8b949e}` : ''}
#cy{height:420px;border:1px solid #eaecf0;border-radius:8px;background:#fff}
#cy-fallback{display:none;padding:12px;color:#b42318}
.hidden{display:none!important}.dim{opacity:.25}
</style></head>
<body>
<header>
  <div><strong>Tổng hợp thay đổi</strong> · ${escapeHtml(data.feature)} <span class="muted">${escapeHtml(data.generatedAt || '')}</span></div>
  <div class="stats">${t.repos} repo · ${t.files} file · +${t.add} / -${t.del} · ${items.length} đáng chú ý · test ${cov.covered}/${cov.total}</div>
</header>
<div class="filterbar">
  <strong>Lọc:</strong> ${repoChips} <span class="muted">|</span> ${riskChips}
  <input id="search" placeholder="tìm file..." style="margin-left:auto;padding:4px 8px;border:1px solid #d0d5dd;border-radius:6px">
  <button class="chip" id="reset">đặt lại</button>
</div>
<main>
  <section class="block"><h2>Tổng quan</h2><p>${escapeHtml(analysis.summary || '')}</p></section>

  <section class="block"><h2>Sơ đồ tác động</h2>
    <div id="cy"></div>
    <div id="cy-fallback">Sơ đồ cần internet (Cytoscape CDN). Bản đồ tác động bên dưới có đầy đủ thông tin.</div>
  </section>

  <section class="block"><h2>Bản đồ tác động</h2><div id="impact-map">
    ${items.map(renderImpactCard).join('') || '<p class="muted">Không có thay đổi đáng chú ý.</p>'}
    ${graph.trimmed ? `<p class="muted">Sơ đồ đã ẩn ${graph.trimmed} node ít liên quan.</p>` : ''}
  </div></section>

  <section class="block"><h2>Danh sách cần review</h2><ul>${checklist || '<li class="muted">không có</li>'}</ul></section>
</main>

<script>window.__GRAPH__ = ${safeJson(graph)};</script>
<script src="${CYTO_CDN}" onerror="document.getElementById('cy').style.display='none';document.getElementById('cy-fallback').style.display='block';"></script>
<script>
(function(){
  if (window.cytoscape) {
    var g = window.__GRAPH__;
    var cy = cytoscape({
      container: document.getElementById('cy'),
      elements: { nodes: g.nodes, edges: g.edges },
      style: [
        { selector: 'node[isRepo]', style: { 'background-opacity':0,'border-width':1,'border-color':'#d0d5dd','label':'data(label)','text-valign':'top','font-weight':'bold','shape':'roundrectangle','padding':'12px'} },
        { selector: 'node', style: { 'label':'data(label)','font-size':9,'background-color':'#98a2b3','text-wrap':'wrap','text-max-width':120 } },
        { selector: 'node[?changed]', style: { 'background-color':'#475467','border-width':2 } },
        { selector: 'node[risk = "high"]', style: { 'border-color':'#d92d20' } },
        { selector: 'node[risk = "medium"]', style: { 'border-color':'#dc6803' } },
        { selector: 'edge', style: { 'width':1.5,'line-color':'#98a2b3','target-arrow-color':'#98a2b3','target-arrow-shape':'triangle','curve-style':'bezier' } },
        { selector: 'edge[kind = "cross-repo-possible"]', style: { 'line-style':'dashed','line-color':'#dc6803','target-arrow-color':'#dc6803' } },
      ],
      layout: { name: 'breadthfirst', directed: true, padding: 20, spacingFactor: 1.1 },
    });
    cy.on('tap', 'node', function(evt){
      var d = evt.target.data();
      if (d.isRepo) return;
      var el = document.getElementById('impact-' + d.repo + '-' + d.label);
      if (el) el.scrollIntoView({behavior:'smooth', block:'center'});
    });
  }

  var activeRepos = new Set(), activeRisks = new Set();
  function apply(){
    var q = (document.getElementById('search').value || '').toLowerCase();
    document.querySelectorAll('.card').forEach(function(c){
      var okRepo = !activeRepos.size || activeRepos.has(c.dataset.repo);
      var okRisk = !activeRisks.size || activeRisks.has(c.dataset.risk);
      var okQ = !q || c.dataset.path.toLowerCase().indexOf(q) >= 0;
      c.classList.toggle('hidden', !(okRepo && okRisk && okQ));
    });
  }
  document.querySelectorAll('[data-filter-repo]').forEach(function(b){
    b.onclick=function(){ b.classList.toggle('active'); var v=b.dataset.filterRepo; activeRepos.has(v)?activeRepos.delete(v):activeRepos.add(v); apply(); };
  });
  document.querySelectorAll('[data-filter-risk]').forEach(function(b){
    b.onclick=function(){ b.classList.toggle('active'); var v=b.dataset.filterRisk; activeRisks.has(v)?activeRisks.delete(v):activeRisks.add(v); apply(); };
  });
  document.getElementById('search').oninput = apply;
  document.getElementById('reset').onclick = function(){
    activeRepos.clear(); activeRisks.clear(); document.getElementById('search').value='';
    document.querySelectorAll('.chip').forEach(function(c){c.classList.remove('active');}); apply();
  };
})();
</script>
</body></html>`;
}

module.exports = { renderHtml };
