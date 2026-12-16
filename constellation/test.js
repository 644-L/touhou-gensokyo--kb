/* Automated integrity & logic tests for constellation/ module. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(dir, 'constellation.json'), 'utf8'));
const net = JSON.parse(fs.readFileSync(path.join(dir, '..', 'locations', 'network', 'network.json'), 'utf8'));
const { createGraph } = require('./graph.js');

// 1. Structural integrity
assert.equal(data.schema, 2);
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
const p1 = g.shortestPath('博丽灵梦', '雾雨魔理沙', { onlyCanon: true });
assert.ok(p1.ok && p1.nodes.length >= 2, 'expected canon path Reimu -> Marisa');

const p2 = g.shortestPath('大小姐', '蓬莱山辉夜', { onlyCanon: false });
assert.ok(p2.ok && p2.nodes[0] === '蕾米莉亚·斯卡蕾特' && p2.nodes.at(-1) === '蓬莱山辉夜', 'alias BFS path failed');
assert.equal(p2.edgeIndices.length, p2.nodes.length - 1);

// A route chip must open the evidence for its own hop in either direction.
assert.equal(g.resolveName('因幡天为'), '因幡帝');
for (const [from, to] of [['琪露诺','八云紫'], ['八云紫','琪露诺'], ['因幡天为','博丽灵梦']]) {
  const trail = g.shortestPath(from, to, { onlyCanon: true });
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
    `${data.meta.canonRelations} canon relations, ${data.incidents.length} incidents`
);

// Route encounters, editorial exclusions and archive review coverage.
const links = data.edges.filter(e => e.kind === 'relation');
const between = (a,b) => links.find(e => [e.source,e.target].includes(a) && [e.source,e.target].includes(b));
for (const e of links) {
  assert.equal(e.encounter, e.snippets.every(s => s.encounter));
  assert.equal(e.level, e.snippets[0].level);
  for (const s of e.snippets) {
    assert.deepEqual([s.from,s.to].sort(),[e.source,e.target].sort());
    assert.ok(['A','B'].includes(s.level));
    if (s.level === 'A') assert.ok(s.cites.length && s.cites.every(Boolean));
  }
}
for (const n of data.nodes) {
  const near = links.filter(e => e.source === n.id || e.target === n.id);
  assert.equal(n.degree, near.length);
  assert.ok(!Object.hasOwn(n, 'power'));
  assert.equal(near.length, n.canonRelCount + n.wikiRelCount);
  assert.equal(n.canonRelCount, near.filter(e => e.level === 'A').length);
}
for (const [a,b] of [['神绮','爱丽丝（旧作角色）'],['神绮','爱丽丝·玛格特洛依德'],
  ['八云紫','玛艾露贝莉·赫恩'],['梦子','幻月'],['宇佐见堇子','宇佐见莲子'],
  ['博丽灵梦','幽幻魔眼'],['冴月麟','博丽灵梦']]) assert.ok(!between(a,b),a+b);
assert.ok(between('博丽灵梦（旧作角色）','幽幻魔眼').encounter);
assert.equal(between('博丽灵梦','露米娅').level,'A');
assert.ok(!g.isEdgeAllowed(between('博丽灵梦','露米娅'),{hideEncounters:true}));
assert.ok(g.isEdgeAllowed(between('八云紫','八云蓝'),{hideEncounters:true}));
const strict = {onlyCanon:true,hideEncounters:true};
const filtered = g.shortestPath('琪露诺','八云紫',strict);
assert.ok(filtered.ok && filtered.edgeIndices.every(i => g.isEdgeAllowed(data.edges[i], strict)));
const chars = path.join(dir,'..','characters');
const read = p => JSON.parse(fs.readFileSync(path.join(chars,p),'utf8'));
const flags = read('检索索引.json').角色.filter(r => read(r.文件).待核实?.length).map(r => r.名称);
const notes = read('待核实复核.json');
assert.deepEqual(Object.keys(notes).sort(),flags.sort());
assert.ok(Object.values(notes).every(x => x.trim().length));

// Thematic layout cannot establish membership. Speech examples need a specific scene.
const themes = require('./sectors.json');
const cues = read('言行线索.json');
for (const n of data.nodes) {
  assert.equal(n.sectorName, themes[n.sector].主题);
  assert.deepEqual(n.voice, cues[n.id]);
  if (n.voice.自称) assert.ok(n.voice.出处 && n.voice.链接);
  assert.ok(!('style' in n.voice));
}
assert.equal(cues['冴月麟'].自称, undefined);
assert.ok(cues['博丽灵梦'].出处.includes('二面'));
