'use strict';
const $=id=>document.getElementById(id);
const byName=new Map(records.map(x=>[x.name,x]));
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s·・]/g,'');
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const hash=n=>'#'+encodeURIComponent(n);
const join=items=>items.filter(Boolean).map(esc).join(' · ');
const ref=name=>byName.has(name)?'<a href="'+hash(name)+'">'+esc(name)+'</a>':esc(name);
const source='https://github.com/644-L/touhou-gensokyo--kb/blob/main/characters/';
const gallery=$('grid'),panel=$('record'),zoom=$('zoom');
let subset=records,group='全部',current=null,returnTo=null;
function options(key,values){
 for(const v of [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')))
  $(key).add(new Option(v,v));
}
for(const x of records){
 x.races=(x.race||'').split(/\s{2,}|[、，/]/);
 x.search=norm([x.name,...x.aliases,x.race,x.job,x.ability,x.sector,...x.works,
  ...Object.values(x.spells||{}).flat().map(y=>[y.符卡名,y.符卡翻译名].join('|')),
  ...(x.members||[]).map(m=>m.名称||m)].join('|'));
}
options('work',records.flatMap(x=>x.works));
options('race',records.flatMap(x=>x.races));
options('sector',records.map(x=>x.sector));
const count=k=>records.filter(x=>x.kind===k).length;
$('summary').textContent=count('人物')+' 份人物档案　'+count('组合与合集')+' 份组合与合集　'+count('考据补录')+' 条补录';
function art(x){
 return x.pic?'<img loading="lazy" decoding="async" src="thumb/'+x.pic+'.webp" alt="">':
  '<span class="monogram">'+esc(x.name[0])+'</span>';
}
function render(){
 const q=norm($('q').value),w=$('work').value,r=$('race').value,s=$('sector').value,e=$('era').value;
 subset=records.filter(x=>(group==='全部'||group===x.kind||group==='有立绘'&&x.pic)
  &&(!w||x.works.includes(w))&&(!r||x.races.includes(r))&&(!s||x.sector===s)
  &&(!e||x.kind==='人物'&&x.old===(e==='旧作人物'))&&(!q||x.search.includes(q)));
 if(q){
  const rank=x=>norm(x.name)===q?0:x.aliases.some(a=>norm(a)===q)?1:norm(x.name).includes(q)?2:3;
  subset.sort((a,b)=>rank(a)-rank(b));
 }
 $('count').textContent=subset.length+' 条 · '+subset.filter(x=>x.pic).length+' 张立绘';
 gallery.innerHTML=subset.map(x=>{
  const tag=x.kind==='人物'?(x.old?'旧作':x.pic?'':'文档'):x.subtype;
  return '<a class="card" href="'+hash(x.name)+'"><div class="art">'+art(x)+(tag?'<span class="tag">'+esc(tag)+'</span>':'')+'</div>'+
    '<div class="info"><b>'+esc(x.name)+'</b><small>'+esc(x.sector||x.kind)+'</small></div></a>';
 }).join('')||'<p>没有匹配的条目。试试清空筛选，或改用别名。</p>';
}
function choose(k){
 group=k;
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.textContent===k));
 render();
}
$('tabs').onclick=e=>{if(e.target.tagName==='BUTTON')choose(e.target.textContent)};
$('q').oninput=render;
for(const id of ['work','sector','era','race'])$(id).onchange=render;
$('reset').onclick=()=>{
 for(const id of ['work','sector','era','race','q'])$(id).value='';
 choose('全部');$('q').focus();
};
function entry(body,info=''){return '<div class="entry">'+body+(info?'<small>'+info+'</small>':'')+'</div>'}
const block=(title,body)=>body?'<h3>'+title+'</h3><p>'+body+'</p>':'';
const fold=(label,rows)=>rows.length?'<details><summary>'+label+'　'+rows.length+'</summary>'+rows.join('')+'</details>':'';
function speechBlock(s){
 if(!s)return '';
 if(s.出处)return block('言行 · 场景例证','此处自称「'+esc(s.自称)+'」　<a target="_blank" rel="noopener noreferrer" href="'+esc(s.链接)+'">'+esc(s.出处)+' ↗</a>');
 if(!s.查阅作品.length)return '';
 const cue=s.检索词?'待核检索词「'+esc(s.检索词)+'」 · 尚未定位到具体台词':'尚未收录可定位的自称例句';
 return block('言行 · 查阅书目',s.查阅作品.map(title=>'《'+esc(title)+'》').join(' ')+'<br><small>'+cue+'</small>');
}
function openRecord(x){
 current=x;
 const links=[];
 if(x.name==='帕秋莉·诺蕾姬')links.push('<a href="../workshop/index.html?photo=1">试试她的本领 · 残页之谜</a>');
 if(x.name==='琪露诺')links.push('<a href="../world/index.html?visit=ice">掌中世界 · 正午浮冰</a>');
 if(x.name==='十六夜咲夜')links.push('<a href="../world/index.html?visit=watch">掌中世界 · 雨夜钟楼</a>');
 if(x.kind==='人物')links.push('<a href="../constellation/index.html?char='+encodeURIComponent(x.name)+'">在星图中定位</a>');
 for(const loc of x.locs||[])links.push('<a href="../locations/network/index.html?to='+encodeURIComponent(loc.id)+'">前往'+esc(loc.name)+'</a>');
 const photo=x.pic?'<button id="enlarge" aria-label="放大立绘"><img src="art/'+x.pic+'.webp" alt="'+esc(x.name)+'"></button><small>浮生 · AI 同人立绘　点击放大</small>':'<div class="art">'+art(x)+'</div>';
 const spells=Object.entries(x.spells||{}).flatMap(([work,rows])=>rows.map(row=>
  entry(esc(row.符卡翻译名||row.符卡名),join([work,row.符卡翻译名?row.符卡名:'',row.难度,row.备注]))));
 const roles=(x.roles||[]).map(row=>entry(join([row.作品,row.位置]),join([row.类型,row.称号,row.主题曲==='-'?'':row.主题曲])));
 const rels=(x.relations||[]).map(row=>entry('<b>'+ref(row.对象)+'</b>　'+esc(row.来源级别)+'<p>'+esc(row.陈述)+'</p>',join([].concat(row.依据||[]))));
 const members=(x.members||[]).map(m=>typeof m==='string'?ref(m):entry(ref(m.名称)+'　'+esc(m.简介),join([m.日英文名,m.登场作品])));
 const info=x.kind==='人物'?join([x.old?'旧作':'',x.race,x.job,x.sector?'星域 · '+x.sector:'']):join([x.kind,x.subtype]);
 $('sheet').innerHTML='<aside>'+photo+'</aside><section><small>'+info+'</small><h2>'+esc(x.name)+'</h2>'+
  '<small>'+join(x.aliases)+'</small><div class="links">'+links.join('')+'</div>'+
  block('初登场',esc(x.debut))+block('能力',esc(x.ability))+
  (x.kind==='考据补录' ? block('考据摘要',esc(x.voice)) : speechBlock(x.speech))+
  block('成员',members.join('　'))+block('原页目录',join(x.sections||[]))+
  fold('人物关系与依据',rels)+fold('登场记录',roles)+fold('符卡',spells)+
  block('档案复核',esc(x.review))+block('原档提示（采集时）',join(x.notes||[]))+block('原作线索',esc(x.source))+
  block('出处',(x.url?'<a href="'+esc(x.url)+'">THBWiki 原页</a>　':'')+
    '<a href="'+source+encodeURI(x.file)+'">查看资料原文</a>')+'</section>';
 if(x.pic)$('enlarge').onclick=()=>{$('big').src='art/'+x.pic+'.webp';zoom.showModal()};
 for(const key of ['next','prev'])$(key).disabled=subset.length<2||!subset.includes(x);
 if(!panel.open){returnTo=document.activeElement;panel.showModal()}
 panel.scrollTop=0;
 $('close').focus({preventScroll:true});
 document.title=x.name+' · 幻想乡人物图鉴';
}
function sync(){
 let name;
 try{name=decodeURIComponent(location.hash.slice(1))}catch{}
 if(zoom.open)zoom.close();
 if(byName.has(name))openRecord(byName.get(name));
 else if(panel.open)panel.close();
}
function move(step){
 if(!$('next').disabled)location.hash=hash(subset[(subset.indexOf(current)+step+subset.length)%subset.length].name);
}
$('prev').onclick=()=>move(-1);
$('next').onclick=()=>move(1);
$('hide').onclick=()=>zoom.close();
$('close').onclick=()=>panel.close();
panel.onclose=()=>{
 if(panel.open)return;
 if(location.hash)history.replaceState(null,'',location.href.split('#')[0]);
 document.title='人物图鉴 · 幻想乡万象录';
 returnTo?.focus({preventScroll:true});
};
document.addEventListener('keydown',e=>{
 if(e.isComposing||zoom.open)return;
 if(panel.open){
  if(e.key==='ArrowLeft')move(-1);
  if(e.key==='ArrowRight')move(1);
 }else if(e.key==='/'&&e.target.tagName!=='INPUT'){e.preventDefault();$('q').focus()}
});
window.addEventListener('hashchange',sync);
choose('全部');
sync();
