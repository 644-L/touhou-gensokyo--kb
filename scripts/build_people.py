"""Build a file:// compatible character catalogue from public KB data only."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def build():
    art = read("people/portraits.json")
    stars = {x["id"]: x for x in read("constellation/constellation.json")["nodes"]}
    reviews = read("characters/待核实复核.json")
    records = []
    for x in read("characters/检索索引.json")["角色"]:
        name = x["名称"]
        d = read("characters/" + x["文件"])
        assert name == d["名称"]
        star = stars.get(name, {})
        members = d.get("成员") or []
        info = d.get("基本信息") or {}
        records.append(dict(
            name=name, kind="人物" if star else "组合与合集", old=x["旧作"],
            aliases=list(dict.fromkeys(x["别名"] + star.get("aliases", []))),
            race=x["种族"], job=info.get("职业"), ability=info.get("能力"),
            debut=x["初登场作品"], works=x["登场作品"], sector=star.get("sectorName"),
            locs=star.get("locs", []), voice=star.get("voice", {}).get("style"),
            roles=d.get("登场") or [], relations=d.get("人际关系") or [],
            spells=d.get("符卡") or {}, url=d["url"], file=x["文件"],
            members=members, notes=list(dict.fromkeys(d.get("待核实") or [])), review=reviews.get(name), subtype=x["类型"],
            sections=d.get("原页小节目录") if not star and not members else []))
    for x in read("characters/人物与符卡考据补录.json")["人物"]:
        records.append(dict(name=x["名称"], kind="考据补录", subtype=x["类别"],
                            voice=x["摘要"], source=x["原作"], url=x["资料页"],
                            aliases=[], works=[], file="人物与符卡考据补录.json"))
    names = {x["name"] for x in records}
    assert len(names) == len(records) and set(art) <= names
    assert len({a["id"] for a in art.values()}) == len(art)
    for x in records:
        if x["url"]:
            assert x["url"].startswith("https://thwiki.cc/")
        a = art.get(x["name"])
        if not a:
            continue
        x["pic"] = a["id"]
        if a["alias"] and a["alias"] not in x["aliases"]:
            x["aliases"].append(a["alias"])
        for folder in ("art", "thumb"):
            data = (ROOT / "people" / folder / (a["id"] + ".webp")).read_bytes()
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
            assert int.from_bytes(data[4:8], "little") + 8 == len(data)
            pos = 12
            while pos < len(data):
                assert data[pos:pos+4] in (b"VP8 ", b"VP8X", b"ALPH", b"VP8L")
                size = int.from_bytes(data[pos+4:pos+8], "little")
                pos += 8 + size + size % 2
            assert pos == len(data)
    order = list(art)
    records.sort(key=lambda x: (x["kind"] == "考据补录", order.index(x["name"]) if x["name"] in art else len(order)))
    return "const records=" + json.dumps(records, ensure_ascii=False, separators=(",", ":")) + ";\n"


if __name__ == "__main__":
    (ROOT / "people/data.js").write_text(build(), encoding="utf-8", newline="\n")
