"""Generate separate offline HTML viewers beside their PNGs."""
import json
import struct
from pathlib import Path

root = Path(__file__).resolve().parent
def read(name):
    return (root/name).read_text(encoding="utf-8")

places = json.loads(read("atlas.json"))["places"]
known = {p["name"] for p in places}
scrolls = json.loads(read("scrolls.json"))
mapped = {name for *_, points in scrolls for name in points}
core = {p["name"] for p in places if p["sources"]}
assert known == mapped
assert len(set(row[1] for row in scrolls)) == len(scrolls)
aliases = {p["name"]: list(p["sources"].values()) for p in places}
aliases["有顶天"] += ["云顶天","比那名居天子","桃林","要石"]
aliases["玄云海"] += ["永江衣玖"]
aliases["梦世界"] += ["第四槐安通道","梦境世界"]
aliases["沉愁地狱"] += ["旧血池地狱"]
aliases["山麓圣域"] += ["圣域森林"]
aliases["浅间净秽山"] += ["地底金字塔"]
for title, stem, width, height, points in scrolls:
    assert points.keys() <= known, points.keys()-known
    with (root/(stem+".png")).open("rb") as f:
        assert struct.unpack(">II",f.read(24)[16:]) == (width,height)
    for x,y in points.values():
        assert 0<x<width and 0<y<height
    html = read("scroll.template").replace("@title@",title).replace("@image@",stem+".png")
    html = html.replace("@points@", json.dumps(points,ensure_ascii=False))
    html = html.replace("@core@", json.dumps(sorted(core.intersection(points)), ensure_ascii=False))
    (root/(stem+".html")).write_text(html, encoding="utf-8")
    print(stem,len(points))

from html import escape

cards = []
makai_cards = []
for title, stem, width, height, points in scrolls:
    collection = makai_cards if stem.startswith("makai-") else cards
    terms = {key: aliases[key] for key in points}
    lookup = escape(json.dumps(terms, ensure_ascii=False))
    collection.append(f"""<article data-index="{lookup}"><a href="{stem}.html">
    <img loading="lazy" alt="{escape(title)}" src="{stem}.png">
    <h2>{escape(title)}</h2></a>
    <div>{len(points)} 处标记　·　{width} × {height}<a href="{stem}.png">看原画 ↗</a></div></article>""")
gallery = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>幻想乡行旅图 · 藏卷</title>
<style>
body{background:#102622;color:#f6e6be;max-width:1380px;margin:auto;padding:3vw;font:16px/1.6 system-ui}
a{color:inherit;text-decoration:none}a:hover{color:#fff}h1,h2{font-family:serif;letter-spacing:.1em}
h1{margin:0}p,div{color:#d5be91;font-size:14px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:26px 20px}
article{border-bottom:1px solid #ad975377;padding-bottom:12px}img{width:100%;aspect-ratio:1.65;object-fit:cover;border-radius:6px}
h2{font-size:21px;margin:5px 0}div a{float:right;color:#ffe8b8}
input{box-sizing:border-box;width:min(100%,32em);padding:12px;background:#203d36;color:inherit;border:1px solid #a78853;border-radius:6px;font:inherit}input::placeholder{color:#decba5}
output{display:block;margin:10px 0;color:#eac68e}article span a{display:inline-block;margin:4px;padding:2px 7px;border:1px solid #967a4f;border-radius:4px}
</style><h1>幻想乡行旅图</h1><p>同人构图 · 点击地名可辨主库与补景　／　点「看原画」欣赏无字全卷　／　<a href="../network/index.html">规划路线 ↗</a>　／　<a href="index.html">初稿与地名索引 ↗</a></p>
<input type="search" aria-label="检索绘卷" placeholder="搜地点、别称或卷名"><output aria-live="polite"></output>
<script>
addEventListener('DOMContentLoaded',()=>{
 const input=document.querySelector('input'),cards=document.querySelectorAll('article');
 function filter(){
  const q=input.value.trim().normalize('NFKC').toLowerCase();
  let count=0;
  for(const card of cards){
   const link=card.querySelector('a');
   const hits=Object.entries(JSON.parse(card.dataset.index)).filter(([n,other])=>q&&[n,...other].some(v=>v.normalize('NFKC').toLowerCase().includes(q)));
   card.hidden=!hits.length&&!link.textContent.toLowerCase().includes(q);
   card.querySelector('span')?.remove();
   if(card.hidden)continue;
   count++;
   const list=document.createElement('span');
   for(const [name] of hits){
    const a=document.createElement('a');a.textContent='定位 · '+name;
    a.href=link.pathname.split('/').pop()+'?place='+encodeURIComponent(name);list.append(a)
   }
   card.append(list)
  }
  document.querySelector('output').textContent=count?count+' 卷'+(q?' · 点定位查看朱点':''):'没有匹配的绘卷，试试更短的地名';
 }
 input.oninput=filter;filter()
})
</script><main>"""
for filename, heading, link, collection in [
    ("gallery.html", "幻想乡行旅图", '<a href="makai.html">魔界七卷 ↗</a>', cards+makai_cards),
    ("makai.html", "魔界七卷", '<a href="gallery.html">全部绘卷 ↗</a>', makai_cards),
]:
    page = gallery.replace("幻想乡行旅图",heading).replace("<p>", "<p>"+link+"　／　")
    (root/filename).write_text(page+"\n".join(collection)+"</main></html>\n",encoding="utf8")
