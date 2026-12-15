const assert=require('node:assert/strict');
const d=require('./network.json'),p=require('./route.js')(d);
const modes=[...new Set(d.edges.map(e=>e.mode))];
const trip=(a,b,m=modes)=>p.route(a,b,m)?.map(e=>e.end)??null;
assert.deepEqual(trip('V01','S02'),['S01','S02']);
assert.deepEqual(trip('V01','B04'),['B01','B03','B04']);
assert.deepEqual(trip('V01','M12'),['S01','S02','S05','M01','M02','M03','M08','M09','M10','M11','M12']);
assert.equal(trip('M12','V01'),null);
assert.equal(trip('M09','M19'),null);
assert.equal(trip('N06','N04'),null);
assert.equal(trip('T07','T09'),null);
assert.equal(trip('V01','H03',['步行','索道']),null);
assert.equal(p.route('V01','H03',modes,true),null);
assert.ok(p.route('V01','Y14',modes,true));
assert.deepEqual(trip('V01','H03').slice(-3),['H01','H02','H03']);
assert.deepEqual(trip('V01','V01'),[]);
const active=Object.keys(d.nodes).filter(k=>d.nodes[k].pins.length);
const sets=new Map(active.map(k=>[k,new Set([k])]));
for(const e of d.edges.filter(e=>e.routable)){
 sets.get(e.start).add(e.end);if(e.both)sets.get(e.end).add(e.start)
}
for(const k of active)for(const set of sets.values())if(set.has(k))for(const v of sets.get(k))set.add(v);
for(const a of active)for(const b of active){
 const path=p.route(a,b,modes);
 assert.equal(path!==null,sets.get(a).has(b));
 if(!path)continue;
 let here=a;
 for(const edge of path){assert.equal(here,edge.start);assert.ok(edge.routable);here=edge.end}
 assert.equal(here,b);
}
console.log(active.length**2,'ordered pairs verified;',sets.get('V01').size,'destinations including origin');
