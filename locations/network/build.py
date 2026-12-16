"""Compile the offline travel graph. No coordinates or containment imply roads."""
from pathlib import Path
import json, re

root = Path(__file__).resolve().parent
def load(file):
    return json.loads((root/file).read_text(encoding="utf8"))

def lines(file):
    for line in (root/file).read_text(encoding="utf-8-sig").splitlines():
        if line.strip() and not line.startswith("#"):
            yield line.split()

refs = {x["name"]:x for x in load("../atlas/atlas.json")["places"]}
kb = {x["id"]:x for x in load("../locations.json")["locations"]}
people = {x["名称"]:x for x in load("../../characters/索引.json")["人物"]}
extra = {"有顶天":["云顶天","桃林"],"梦世界":["第四槐安通道","梦境世界"],"红魔馆大图书馆":["大图书馆"],"山麓圣域":["圣域森林"],"浅间净秽山":["地底金字塔"],"人间之里":["人里"],"鲵吞亭":["鯢吞亭"],"博丽神社":["博麗神社"]}
persons = {"爱丽丝·玛格特洛依德":["爱丽丝·玛格特罗依德"],"红美铃":["美铃"],"蕾米莉亚·斯卡蕾特":["大小姐"],"芙兰朵露·斯卡蕾特":["二小姐"],"小野塚小町":["小野冢小町"],"娜兹玲":["纳兹琳"],"射命丸文":["文文"]}
nodes = {}
names = {}
for code,name,parent,kind,*members in lines("sites.txt"):
    assert code not in nodes and name not in names
    src=refs[name]["sources"]
    loc=[k for k in src if k in kb]
    if not members and len(loc)==1 and loc[0] not in ("LOC-02","LOC-28","LOC-31","LOC-34","LOC-35","LOC-39"):
        for who in kb[loc[0]]["residents_or_factions"]:
            who=who.split("（")[0]
            if who in people and who not in members:
                members.append(who)
    for who in members:
        assert who in people,who
    aliases=sorted(set(list(src.values())+extra.get(name,[]))-{name})
    names[name]=code
    records=[kb[k].get("sites",{}).get(name,kb[k]) for k in loc]
    nodes[code]=dict(name=name,parent=None if parent=="-" else ("R01" if parent=="魔界" else parent),
                     risk=[record["danger_level"] for record in records],kind=kind,people=members,aliases=aliases,loc=loc,pins=[])
    nodes[code]["scope"]=refs[name]["scope"]
    if loc:
        nodes[code]["books"]=list(dict.fromkeys(ref for key in loc for ref in kb[key]["references"]))
    if len(loc)==1:
        entry=kb[loc[0]]
        notes=entry.get("sites",{}).get(name,entry)
        if entry.get("reading") and (notes is not entry or name in entry["name"]):
            nodes[code]["reading"]={"text":notes["description"],"sources":entry["references"]}
nodes["R01"]=dict(name="魔界",parent=None,kind="分区",people=[],aliases=[],loc=[],pins=[])
volumes={}
for title,stem,w,h,places in load("../atlas/scrolls.json"):
    volumes[stem]=dict(title=title,width=w,height=h)
    for name,xy in places.items():
        nodes[names[name]]["pins"].append([stem,*xy])
for code,p in nodes.items():
    assert p["pins"] or code=="R01",code
    chain=set()
    while p["parent"]:
        assert p["parent"] not in chain
        chain.add(p["parent"])
        p=nodes[p["parent"]]
used={who for p in nodes.values() for who in p["people"]}
index=load("../../characters/别名映射.json")
for alias,targets in index["映射"].items():
    for who in targets:
        if who in used:
            persons.setdefault(who,[]).append(alias)

# Source IDs refer to the evidence for a connection, never automatic travel rights.
sources={
 "设想":"../atlas/SOURCES.md","魔界":"../../makai/02_魔界地理与地图关系.md",
 "神社":"东方求闻史纪/博丽神社","林口":"东方求闻史纪/森近霖之助","湖畔":"东方求闻史纪/红魔馆",
 "竹林":"东方求闻史纪/永远亭","林间":"游戏对话:东方妖妖梦/博丽灵梦",
 "天界":"玄云海","圣域":"游戏对话:东方锦上京/博丽灵梦（绿）","山间":"茨华仙邸",
 "月虹":"游戏对话:东方虹龙洞/博丽灵梦","无缘":"东方求闻史纪/无缘塚","渡河":"东方求闻史纪/三途河",
 "中有":"东方求闻史纪/中有之道","冥界":"东方求闻史纪/白玉楼","地底":"间歇泉","兽界":"畜生界",
 "后户":"后户之国","梦境":"第四槐安通道","逆城":"东方辉针城","神庙":"神灵庙（场景）"}
edges=[]
seen=set()
for mode,source,note,*paths in lines("paths.txt"):
    assert source in sources
    for path in paths:
        both="-" in path
        ids=path.split("-" if both else ">")
        assert len(ids)>1
        for u,v in zip(ids,ids[1:]):
            assert u!=v and u in nodes and v in nodes,(u,v)
            assert (u,v,mode) not in seen
            seen.add((u,v,mode))
            if both:
                seen.add((v,u,mode))
            edges.append(dict(start=u,end=v,both=both,mode=mode,source=source,note=note,
                              evidence="同人推演" if source=="设想" else "背景资料",
                              routable=mode not in ("史迹","线索")))
for edge in edges:
    edge["constraints"]=[]
    if edge["mode"]=="拜访":
        edge["constraints"].append("许可")
    if edge["mode"] in ("飞行","渡船","索道"):
        edge["constraints"].append("天气")
    if edge["mode"]=="跨界":
        edge["constraints"].append("入口")
    if "V01" in [edge["start"],edge["end"]] and "S01" in [edge["start"],edge["end"]]:
        edge["constraints"].append("夜间")
assert {x for e in edges for x in (e["start"],e["end"])}==set(names.values())
sources={k:v if v.startswith(".") else "https://thwiki.cc/"+v for k,v in sources.items()}
data=dict(schema=2,nodes=nodes,edges=edges,volumes=volumes,sources=sources,
          ambiguous=index["歧义别名"],
          aliases={k:sorted(set(v)) for k,v in sorted(persons.items()) if k in used})
(root/"network.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf8",newline="\n")
print(len(names),"sites",len(used),"people",len(edges),"connections",sum(e["routable"] for e in edges),"routable")
template=root/"page.template"
if template.exists():
    (root/"index.html").write_text(template.read_text(encoding="utf8").replace("/*DATA*/",json.dumps(data,ensure_ascii=False).replace("<",r"\u003c")),encoding="utf8",newline="\n")
