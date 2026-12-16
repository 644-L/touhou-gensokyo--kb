/* Automated integrity & logic tests for constellation/ module. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(dir, 'constellation.json'), 'utf8'));
const net = JSON.parse(fs.readFileSync(path.join(dir, '..', 'locations', 'network', 'network.json'), 'utf8'));
const { createGraph } = require('./graph.js');

// 1. Structural integrity
assert.equal(data.schema, 1);
assert.ok(data.nodes.length >= 175, `expected >=175 stars, got ${data.nodes.length}`);
assert.ok(data.edges.length >= 180, `expected >=180 edges, got ${data.edges.length}`);
assert.equal(data.incidents.length, 33, 'expected 33 official incidents');
assert.equal(data.sectors.length, 24, 'expected 24 sectors');

const nodeIds = new Set(data.nodes.map((n) => n.id));
const sectorIds = new Set(data.sectors.map((s) => s.id));
assert.equal(nodeIds.size, data.nodes.length, 'duplicate node IDs found');

for (const n of data.nodes) {
  assert.ok(sectorIds.has(n.sector), `unknown sector ${n.sector} on ${n.id}`);
  for (const loc of n.locs) {
    assert.ok(net.nodes[loc.id], `dangling location ${loc.id} on ${n.id}`);
    assert.ok(net.nodes[loc.id].pins.length > 0, `location ${loc.id} on ${n.id} has no map pin`);
  }
}

for (const e of data.edges) {
  assert.ok(nodeIds.has(e.source), `dangling edge source ${e.source}`);
  assert.ok(nodeIds.has(e.target), `dangling edge target ${e.target}`);
  assert.notEqual(e.source, e.target, `self-loop on ${e.source}`);
  if (e.kind === 'relation') {
    assert.ok(['A', 'B'].includes(e.level), `invalid relation level ${e.level}`);
    assert.ok(e.snippets.length > 0, `relation ${e.source}-${e.target} missing snippets`);
  } else if (e.kind === 'matchup') {
    assert.equal(e.level, 'M');
    assert.ok(e.rationale.length > 0, `matchup ${e.source}-${e.target} missing rationale`);
  } else {
    assert.fail(`unknown edge kind ${e.kind}`);
  }
}

for (const inc of data.incidents) {
  for (const c of inc.chars) {
    assert.ok(nodeIds.has(c), `dangling incident character ${c} in ${inc.id}`);
  }
}

// 2. Graph search, alias resolution & BFS pathfinding
const g = createGraph(data);
assert.equal(g.resolveName('博丽灵梦'), '博丽灵梦');
assert.equal(g.resolveName('辉夜'), '蓬莱山辉夜');
assert.equal(g.resolveName('大小姐'), '蕾米莉亚·斯卡蕾特');

const hits = g.searchCharacters('大小姐');
assert.ok(hits.length > 0 && hits[0].id === '蕾米莉亚·斯卡蕾特', 'alias search for 大小姐 failed');

const jpHits = g.searchCharacters('博麗霊夢');
assert.ok(jpHits.length > 0 && jpHits[0].id === '博丽灵梦', 'JP search failed');

// Known canon connections
const p1 = g.shortestPath('博丽灵梦', '雾雨魔理沙', { onlyCanon: true, showMatchup: true });
assert.ok(p1.ok && p1.nodes.length >= 2, 'expected canon path Reimu -> Marisa');

const p2 = g.shortestPath('大小姐', '蓬莱山辉夜', { onlyCanon: false, showMatchup: true });
assert.ok(p2.ok && p2.nodes[0] === '蕾米莉亚·斯卡蕾特' && p2.nodes.at(-1) === '蓬莱山辉夜', 'alias BFS path failed');
assert.equal(p2.edgeIndices.length, p2.nodes.length - 1);

// A route chip must open the evidence for its own hop in either direction.
assert.equal(g.resolveName('因幡天为'), '因幡帝');
for (const [from, to] of [['琪露诺','八云紫'], ['八云紫','琪露诺'], ['因幡天为','博丽灵梦']]) {
  const trail = g.shortestPath(from, to, { onlyCanon: true, showMatchup: false });
  assert.ok(trail.ok);
  assert.equal(trail.edgeIndices.length, trail.nodes.length - 1);
  trail.edgeIndices.forEach((idx, i) => {
    const e = data.edges[idx];
    assert.equal(e.kind, 'relation');
    assert.equal(e.level, 'A');
    assert.deepEqual([e.source, e.target].sort(), trail.nodes.slice(i, i + 2).sort());
  });
}

const same = g.shortestPath('博丽灵梦', '博丽灵梦');
assert.ok(same.ok && same.nodes.length === 1 && same.edgeIndices.length === 0);

const miss = g.shortestPath('不存在的角色XYZ', '博丽灵梦');
assert.equal(miss.ok, false);
assert.equal(miss.reason, 'not_found');

// 3. Compiled offline standalone single-file HTML sanity check
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
assert.ok(!html.includes('/*DATA*/') && !html.includes('/*CSS*/') && !html.includes('/*GRAPH_JS*/') && !html.includes('/*APP_JS*/'), 'index.html still contains raw template placeholder');
assert.ok(html.includes('window.STAR_DATA='), 'index.html missing embedded STAR_DATA');
assert.ok(!/<link[^>]+constellation\.css|<script[^>]+src="constellation\.js"/i.test(html), 'index.html should be fully self-contained with inlined CSS/JS');
assert.ok(!/D:\\tavern|C:\\Users|SillyTavern|MVU|世界书|角色卡/i.test(html), 'forbidden private string leaked into index.html');

console.log(
  `constellation test OK: ${data.nodes.length} stars, ${data.edges.length} edges, ` +
    `${data.meta.canonRelations} canon relations, ${data.meta.matchups} matchups, ${data.incidents.length} incidents`
);
