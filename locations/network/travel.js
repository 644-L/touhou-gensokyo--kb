const $=id=>document.getElementById(id), {nodes,volumes,edges}=data;
const drafts=new Map();let draftKey='';
const planner=makePlanner(data), ids=Object.keys(nodes).filter(id=>nodes[id].pins.length);
const name=id=>nodes[id].name;
let dest='S02',vol='landscape-v2',zoom=1,markers=true;
function el(tag,text,cls){
 const e=document.createElement(tag);
 if(text)e.textContent=text;
 if(cls)e.className=cls;
 return e;
}
function button(text,fn,cls){
 const b=el('button',text,cls); b.onclick=fn; return b;
}
function linkTo(id){return button(name(id),()=>visit(id))}
for(const [k,v] of Object.entries(volumes))$('volume').add(new Option(v.title,k));
for(const id of [...ids].sort((a,b)=>name(a).localeCompare(name(b),'zh-CN')))$('start').add(new Option(name(id),id));
$('start').value='V01';
const pin=(id,key=vol)=>nodes[id].pins.find(p=>p[0]===key);
function size(z){
 zoom=Math.max(1,Math.min(6,z));
 const {width,height}=volumes[vol],frame=$('frame'),paper=$('paper');
 const ratio=zoom*Math.min(frame.clientWidth/width,frame.clientHeight/height);
 paper.style.width=Math.floor(width*ratio)+'px';
 paper.style.height=Math.floor(height*ratio)+'px';
 const [,x,y]=pin(dest)||[0,width/2,height/2];
 frame.scrollTo(x*ratio-frame.clientWidth/2,y*ratio-frame.clientHeight/2);
}
function showMap(key){
 vol=key; $('volume').value=vol;
 const path='../atlas/'+vol+'.png';
 if($('view').getAttribute('src')!==path)$('view').src=path;
 const v=volumes[vol];$('view').alt=v.title;
 $('pins').replaceChildren();$('local').replaceChildren();
 for(const id of ids){
  const p=pin(id);if(!p)continue;
  const [,x,y]=p,active=id===dest?' current':'';
  const go=()=>visit(id,vol);
  const b=button('',go,'pin'+active+(y/v.height<.22?' low':'')+(x/v.width>.85?' right':x/v.width<.15?' left':''));
  b.setAttribute('aria-label',name(id));b.style.left=x*100/v.width+'%';b.style.top=y*100/v.height+'%';
  $('pins').append(b);
  $('local').append(button(name(id),go,active.trim()));
 }
 size(1);
}
$('volume').onchange=()=>{const k=$('volume').value;visit(pin(dest,k)?dest:ids.find(id=>pin(id,k)),k)};
$('plus').onclick=()=>size(zoom+.5);$('minus').onclick=()=>size(zoom-.5);
$('reset').onclick=()=>size(1);
$('dots').onclick=()=>{markers=!markers;$('pins').hidden=!markers;$('dots').setAttribute('aria-pressed',markers)};
new ResizeObserver(()=>size(zoom)).observe($('frame'));
function visit(id,key){
 dest=id;const p=nodes[id];const map=key||p.pins.at(-1)[0];
 if(map!==vol||!$('local').children.length)showMap(map);
 else{
  const list=ids.filter(n=>pin(n));
  for(const box of [$('local'),$('pins')])Array.from(box.children).forEach((b,i)=>b.classList.toggle('current',list[i]===id));
  size(zoom);
 }
 $('heading').textContent=p.name;
 $('action').textContent=p.books ? '查阅作品 · '+p.books.join(' / ') : '画面细节与人物去向只供游览参考。';
 const crumb=$('crumb');crumb.replaceChildren();
 const parents=[];
 for(let up=p.parent;up;up=nodes[up].parent)parents.unshift(up);
 for(const up of parents)crumb.append(nodes[up].pins.length?linkTo(up):name(up),' › ');
 crumb.append(p.kind+'　'+(p.loc.join(' ')||p.scope));
 $('risk').textContent=p.risk.length?'独行风险 · '+p.risk.join(' / '):'';
 const reading=$('reading');
 reading.open=false;
 reading.hidden=!p.reading;
 reading.querySelector('p').textContent=p.reading?.text||'';
 reading.querySelector('small').textContent=p.reading?.sources.join(' · ')||'';
 $('who').replaceChildren();
 if(p.people.length){
  $('who').append('相关人物');
  for(const who of p.people)$('who').append(button(who,()=>{lookup(who);$('search').focus()}));
 }
 $('more').replaceChildren();
 for(const [k] of p.pins)if(k!==vol)$('more').append(button('看'+volumes[k].title,()=>visit(id,k)));
 const other=ids.filter(n=>nodes[n].parent===id&&!pin(n));
 for(const child of other)$('more').append(linkTo(child));
 $('related').open=false;
 plan();document.querySelector('aside').scrollTop=0;
}
function caption(edge){
 const s=el('small',edge.mode+' · '+edge.note+'　'),src=el('a',edge.evidence);
 src.href=data.sources[edge.source];src.target='_blank';src.rel='noopener';
 s.append(src);return s;
}
function plan(){
 const start=$('start').value;
 const enabled=['步行','拜访'];
 for(const c of document.querySelectorAll('#modes input:checked'))enabled.push(...(c.value==='交通'?['渡船','索道','升降梯']:[c.value]));
 const route=planner.route(start,dest,enabled,$('storm').checked),s=$('steps'),near=$('near');
 s.replaceChildren();near.replaceChildren();$('copy').textContent='复制手记';
 for(const edge of edges.filter(e=>[e.start,e.end].includes(dest))){
  const row=el('div'),out=edge.start===dest;
  row.append(edge.both?'↔ ':out?'→ ':'← ',linkTo(out?edge.end:edge.start),caption(edge));near.append(row);
 }
 const intro=nodes[dest].scope;
 let draft;
 if(!route){
  const possible=planner.route(start,dest,edges.filter(e=>e.routable).map(e=>e.mode));
  const missing=possible?[...new Set(possible.filter(e=>!enabled.includes(e.mode)).map(e=>e.mode))]:[];
  s.append(el('p',possible?($('storm').checked&&possible.some(e=>e.constraints.includes('天气'))?'路线受天气筛选限制，可改选起点或调整筛选。':'这条路线还需要开启'+missing.join('、')+'。'):'尚无从这里出发的已知路线。可以先打听入口或查看下方线索。'));
  $('related').open=!possible;
  draft='我想先在'+name(start)+'打听一下，有没有办法去'+name(dest)+'，需要满足什么条件？';
 }else if(!route.length){
  s.append(el('p','起点与目的地相同。'));draft=name(dest)+' · '+intro;
 }else{
  s.append(el('strong',route.length+' 段 · '+name(start)+' → '+name(dest)));
  const steps=el('ol');
  for(const edge of route){
   const li=el('li',name(edge.end)+(edge.both?'':' · 单向记录'));li.append(caption(edge));steps.append(li);
  }
  s.append(steps);
  draft='我打算从'+name(start)+'去'+name(dest)+'。先确认能否'+({飞行:'飞往',步行:'走到',拜访:'拜访',跨界:'进入',渡船:'乘船前往',升降梯:'搭乘升降梯去',索道:'乘索道去'}[route[0].mode])+name(route[0].end)+'，问清沿途的规矩和风险再出发。';
 }
 draftKey=[start,dest,enabled.join(),$('storm').checked].join('|');
 $('draft').value=drafts.get(draftKey)??draft;
}
$('start').onchange=plan;$('modes').onchange=plan;
$('set').onclick=()=>{$('start').value=dest;plan()};
$('swap').onclick=()=>{const old=$('start').value;$('start').value=dest;visit(old)};
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('draft').value);$('copy').textContent='已复制'}
 catch{$('draft').select();$('copy').textContent='已选中，请手动复制'}
};
$('draft').oninput=()=>{drafts.set(draftKey,$('draft').value);$('copy').textContent='复制手记'};
const norm=s=>s.normalize('NFKC').toLowerCase().trim();
function lookup(text){
 $('search').value=text;
 const q=norm(text),hits=$('hits');hits.replaceChildren();hits.hidden=!q;
 if(!q)return;
 const match=Object.keys(data.ambiguous||{}).find(key=>norm(key)===q);
 if(match)hits.append(el('small','同名需辨认 · '+data.ambiguous[match].join('、')+'。下方只列图中已收录的关联地点。'));
 const found=[];
 for(const id of ids){
  if($('mainOnly').checked&&!nodes[id].loc.length)continue;
  const p=nodes[id],who=p.people.filter(w=>[w,...(data.aliases[w]||[])].some(s=>norm(s).includes(q)));
  const terms=[p.name,...p.aliases,...p.loc];
  const score=terms.some(s=>norm(s)===q)?0:terms.some(s=>norm(s).includes(q))?1:who.length?2:
   [...(p.books||[]),...p.pins.map(([k])=>volumes[k].title),p.parent?name(p.parent):''].some(s=>norm(s).includes(q))?3:4;
  if(score<4)found.push({id,score,who});
 }
 for(const {id,who} of found.sort((a,b)=>a.score-b.score||(a.score===2?nodes[a.id].people.length-nodes[b.id].people.length:0))){
  hits.append(button(name(id)+'　·　'+(who.join('、')||nodes[id].scope),()=>{
    hits.hidden=true;$('search').value='';visit(id);if(!markers)$('dots').click();
    window.scrollTo(0,0);
  }));
 }
 if(!found.length)hits.append(el('button','暂无对应地点，试试简称'));
}
$('mainOnly').onchange=()=>lookup($('search').value);
$('search').oninput=e=>lookup(e.target.value);
$('search').onkeydown=e=>{if(e.key==='Enter'&&!$('hits').hidden&&!$('hits').querySelector('small'))$('hits').querySelector('button')?.click()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('hits').hidden=true});
document.addEventListener('click',e=>{if(!e.target.closest('#lookup,#who,#limit'))$('hits').hidden=true});
const query=new URLSearchParams(location.search);
if(ids.includes(query.get('from')))$('start').value=query.get('from');
if(ids.includes(query.get('to')))visit(query.get('to'));else visit(dest,vol);
