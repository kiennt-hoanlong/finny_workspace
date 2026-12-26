'use strict';

function nodeId(repo, p) { return `${repo}::${p}`; }

function buildGraphModel(analysis, opts = {}) {
  const maxNodes = opts.maxNodes || 40;
  const items = (analysis.items || []).filter((it) => it.notable);

  const fileNodes = new Map();
  const repoSet = new Set();
  const edges = [];
  let trimmed = 0;

  function addFileNode(repo, p, extra) {
    const id = nodeId(repo, p);
    repoSet.add(repo);
    const existing = fileNodes.get(id) || { id, parent: `repo:${repo}`, label: p, repo, changed: false, risk: 'low' };
    fileNodes.set(id, Object.assign(existing, extra || {}));
    return id;
  }

  for (const it of items) {
    if (fileNodes.size >= maxNodes) { trimmed++; continue; }
    const srcId = addFileNode(it.repo, it.path, { changed: true, risk: it.risk || 'low' });
    for (const imp of it.impacts || []) {
      if (fileNodes.size >= maxNodes) { trimmed++; break; }
      const dstId = addFileNode(imp.repo, imp.path, {});
      edges.push({ data: { id: `${srcId}->${dstId}`, source: srcId, target: dstId, kind: imp.kind || 'in-repo' } });
    }
  }

  const nodes = [];
  for (const repo of repoSet) nodes.push({ data: { id: `repo:${repo}`, label: repo, isRepo: true } });
  for (const d of fileNodes.values()) nodes.push({ data: d });

  return { nodes, edges, trimmed };
}

module.exports = { buildGraphModel };
