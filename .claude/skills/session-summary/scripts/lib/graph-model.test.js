const { test } = require('node:test');
const assert = require('node:assert');
const { buildGraphModel } = require('./graph-model');

const analysis = {
  items: [
    {
      repo: 'backend', path: 'src/claim.service.ts', notable: true, risk: 'high',
      impacts: [
        { repo: 'frontend', path: 'frontend/src/api/claim.ts', kind: 'cross-repo-possible' },
        { repo: 'backend', path: 'src/claim.controller.ts', kind: 'in-repo' },
      ],
    },
  ],
};

test('produces repo parent nodes, file nodes, and edges', () => {
  const g = buildGraphModel(analysis, { maxNodes: 40 });
  const ids = g.nodes.map((n) => n.data.id);
  assert.ok(ids.includes('repo:backend'));
  assert.ok(ids.includes('repo:frontend'));
  assert.ok(ids.includes('backend::src/claim.service.ts'));
  assert.equal(g.edges.length, 2);
  const cross = g.edges.find((e) => e.data.kind === 'cross-repo-possible');
  assert.ok(cross);
  assert.equal(g.trimmed, 0);
});

test('marks changed node with risk + changed flag', () => {
  const g = buildGraphModel(analysis, { maxNodes: 40 });
  const node = g.nodes.find((n) => n.data.id === 'backend::src/claim.service.ts');
  assert.equal(node.data.changed, true);
  assert.equal(node.data.risk, 'high');
});

test('trims to maxNodes and reports count', () => {
  const big = { items: [] };
  for (let i = 0; i < 50; i++) {
    big.items.push({ repo: 'backend', path: 'f' + i + '.ts', notable: true, risk: 'low', impacts: [] });
  }
  const g = buildGraphModel(big, { maxNodes: 10 });
  const fileNodes = g.nodes.filter((n) => !n.data.id.startsWith('repo:'));
  assert.ok(fileNodes.length <= 10);
  assert.ok(g.trimmed > 0);
});
