#!/usr/bin/env python3
"""Compile the offline Touhou Gensokyo Constellation (众生星官图) from KB truth sources.

Reads:
  - characters/检索索引.json, characters/别名映射.json, characters/人物语态与仪态.json, characters/人物/*.json
  - factions/正式势力名录_v1.0.md
  - incidents/incidents.json
  - locations/network/network.json
  - power-system/06_战力标定与等级参照/全量角色战力定位表.json
  - power-system/05_角色对抗关系/mat_*.json

Writes:
  - constellation/constellation.json  (structured truth export for tools & tests)
  - constellation/index.html          (self-contained offline viewer, double-click ready)
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
KB = ROOT.parent

# 4 concentric celestial rings for Astrolabe mode (inner -> outer)
# (sector_id, display_name, ring_idx, angle_deg, accent_hex, realm_name)
SECTORS = [
    # Ring 0: 幻想乡腹地
    ("F01", "博丽神社", 0, 270, "#e86a58", "幻想乡腹地"),
    ("F10", "人间之里", 0, 150, "#4ecdc4", "幻想乡腹地"),
    ("M_FOREST", "魔法森林", 0, 30, "#d4a656", "幻想乡腹地"),
    # Ring 1: 山林古社与名邸
    ("F17", "红魔馆", 1, 20, "#df4862", "山林与名邸"),
    ("F18", "永远亭", 1, 75, "#42b883", "山林与名邸"),
    ("F03", "命莲寺", 1, 130, "#e6b85c", "山林与名邸"),
    ("F04", "神灵庙一方", 1, 170, "#b084f5", "山林与名邸"),
    ("F15", "佐渡狸群体", 1, 200, "#7bc96f", "山林与名邸"),
    ("F02", "守矢神社", 1, 240, "#56c6b8", "山林与名邸"),
    ("F11", "天狗社会", 1, 278, "#f0c24b", "山林与名邸"),
    ("F12", "河童社会", 1, 312, "#5fa8e8", "山林与名邸"),
    ("F13", "山童群体", 1, 342, "#d883b7", "山林与名邸"),
    # Ring 2: 幽冥地底与畜生界
    ("F20", "白玉楼", 2, 105, "#ea7d97", "幽冥与地底"),
    ("F05", "是非曲直厅", 2, 150, "#5eb8e6", "幽冥与地底"),
    ("F19", "地灵殿", 2, 205, "#9c7ae8", "幽冥与地底"),
    ("F14", "旧都鬼族社会", 2, 245, "#838cf0", "幽冥与地底"),
    ("F06", "鬼杰组", 2, 285, "#e8707e", "幽冥与地底"),
    ("F07", "劲牙组", 2, 318, "#4ec98c", "幽冥与地底"),
    ("F08", "刚欲同盟", 2, 348, "#eb8b42", "幽冥与地底"),
    ("F09", "袿姬一方", 2, 35, "#c586ec", "幽冥与地底"),
    # Ring 3: 异界与星海
    ("F16", "月之民", 3, 68, "#f0cf7b", "异界与星海"),
    ("M_HEAVEN", "天界与云海", 3, 255, "#78bce8", "异界与星海"),
    ("M_MAKAI", "魔界", 3, 330, "#c278d8", "异界与星海"),
    ("M_OUTER", "散人与奇境", 3, 165, "#94a9b3", "异界与星海"),
]
SECTOR_BY_ID = {s[0]: s for s in SECTORS}

# Manual sector anchors for major characters outside the 20 formal factions table
EXTRA_FACTION_HINTS = {
    "雾雨魔理沙": "M_FOREST",
    "爱丽丝·玛格特洛依德": "M_FOREST",
    "森近霖之助": "M_FOREST",
    "矢田寺成美": "M_FOREST",
    "风见幽香": "M_FOREST",
    "梅蒂欣·梅兰可莉": "M_FOREST",
    "上海人形": "M_FOREST",
    "露米娅": "M_FOREST",
    "琪露诺": "M_FOREST",
    "大妖精": "M_FOREST",
    "若鹭姬": "M_FOREST",
    "莉格露·奈特巴格": "M_FOREST",
    "米斯蒂娅·萝蕾拉": "M_FOREST",
    "比那名居天子": "M_HEAVEN",
    "永江衣玖": "M_HEAVEN",
    "神绮": "M_MAKAI",
    "梦子": "M_MAKAI",
    "萨拉": "M_MAKAI",
    "路易丝": "M_MAKAI",
    "雪": "M_MAKAI",
    "舞": "M_MAKAI",
    "依莉斯": "M_MAKAI",
    "八云紫": "F01",
    "八云蓝": "F01",
    "橙": "F01",
    "高丽野阿吽": "F01",
    "茨木华扇": "F01",
    "少名针妙丸": "F01",
    "鬼人正邪": "F01",
    "藤原妹红": "F18",
    "今泉影狼": "F18",
    "本居小铃": "F10",
    "奥野田美宵": "F10",
    "赤蛮奇": "F10",
    "清兰": "F16",
    "铃瑚": "F16",
    "纯狐": "F16",
    "赫卡提亚·拉碧斯拉祖利": "F16",
    "克劳恩皮丝": "F16",
    "嫦娥": "F16",
    "Reisen": "F16",
    "哆来咪·苏伊特": "F16",
    "水桥帕露西": "F14",
    "黑谷山女": "F14",
    "琪斯美": "F14",
    "多多良小伞": "F03",
    "云山": "F03",
    "秦心": "F04",
    "姬海棠果": "F11",
    "菅牧典": "F11",
    "天弓千亦": "F11",
    "姬虫百百世": "F11",
    "玉造魅须丸": "F11",
    "驹草山如": "F11",
    "键山雏": "F12",
    "秋静叶": "F13",
    "秋穰子": "F13",
    "庭渡久侘歌": "F05",
    "戎璎花": "F05",
    "牛崎润美": "F05",
    "日白残无": "F06",
}

SECTOR_FALLBACK_NOTES = {
    "M_FOREST": "魔法森林及雾之湖、太阳花田等周边自然地带的居民、魔法使与妖精群落。",
    "M_HEAVEN": "悬于妖怪之山顶上方的有顶天与云海天界，天人与龙宫使栖居之所。",
    "M_MAKAI": "由神绮所创造的独立异世界，与幻想乡存在特殊通道往来（含旧作与现代考据线索）。",
    "M_OUTER": "独立隐居者、异界来客、秘封与外界人物、以及暂未归属单一势力的星辰。",
}


def parse_factions_md(md_path: Path) -> dict[str, dict]:
    text = md_path.read_text(encoding="utf-8")
    factions: dict[str, dict] = {}
    for line in text.splitlines():
        m = re.match(
            r"^\|\s*(F\d{2})\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|",
            line,
        )
        if not m:
            continue
        fid, name, core, related, note = [x.strip() for x in m.groups()]
        factions[fid] = {
            "id": fid,
            "name": name,
            "core": core,
            "related": related,
            "note": note.replace("**", ""),
        }
    return factions


def clean_citation(text: str) -> str:
    return re.sub(r"「出典:[^」]+」", "", text or "").strip()


def extract_citations(text: str, extra: list[str] | None = None) -> list[str]:
    found = re.findall(r"「出典:([^」]+)」", text or "")
    out: list[str] = []
    for item in (extra or []) + found:
        item = str(item).strip()
        if item and item not in out:
            out.append(item)
    return out[:6]


def build_data() -> dict:
    search_idx = json.loads((KB / "characters/检索索引.json").read_text(encoding="utf-8"))
    alias_data = json.loads((KB / "characters/别名映射.json").read_text(encoding="utf-8"))
    voice_data = json.loads((KB / "characters/人物语态与仪态.json").read_text(encoding="utf-8"))["角色语态"]
    incidents_data = json.loads((KB / "incidents/incidents.json").read_text(encoding="utf-8"))["incidents"]
    network_data = json.loads((KB / "locations/network/network.json").read_text(encoding="utf-8"))
    power_data = json.loads(
        (KB / "power-system/06_战力标定与等级参照/全量角色战力定位表.json").read_text(encoding="utf-8")
    )
    factions_md = parse_factions_md(KB / "factions/正式势力名录_v1.0.md")

    # Individual characters only; exclude group/aggregate wiki index pages
    skip_types = {"其他角色页", "群体角色", "碎片角色合集", "群落角色合集"}
    idx_by_name: dict[str, dict] = {}
    for row in search_idx["角色"]:
        if row.get("类型") in skip_types:
            continue
        idx_by_name[row["名称"]] = row

    # Name / alias resolver + per-character aliases list
    name_lookup: dict[str, str] = {}
    char_aliases: dict[str, set[str]] = {name: set() for name in idx_by_name}

    for name in idx_by_name:
        name_lookup[name] = name
        if "·" in name:
            short = name.split("·")[0]
            if len(short) >= 2 and short not in name_lookup:
                name_lookup[short] = name
                char_aliases[name].add(short)

    for alias, targets in alias_data.get("映射", {}).items():
        valid_targets = [t for t in targets if t in idx_by_name]
        for t in valid_targets:
            if alias != t:
                char_aliases[t].add(alias)
        if len(valid_targets) == 1:
            name_lookup.setdefault(alias, valid_targets[0])

    for alias, target in power_data.get("aliases", {}).items():
        if target in idx_by_name and len(alias) >= 2:
            name_lookup.setdefault(alias, target)
            if alias != target:
                char_aliases[target].add(alias)

    # Also merge aliases used in locations/network/network.json so travel manual & constellation share shortcuts
    for target, alias_list in network_data.get("aliases", {}).items():
        resolved_t = name_lookup.get(target, target)
        if resolved_t in idx_by_name:
            for alias in alias_list:
                if alias and alias != resolved_t:
                    char_aliases[resolved_t].add(alias)
                    if len(alias) >= 2:
                        name_lookup.setdefault(alias, resolved_t)

    # Canonical spelling normalizations
    spelling_fixes = {
        "爱丽丝·玛格特罗依德": "爱丽丝·玛格特洛依德",
        "四季映姬": "四季映姬·夜摩仙那度",
        "蕾米莉亚": "蕾米莉亚·斯卡蕾特",
        "芙兰朵露": "芙兰朵露·斯卡蕾特",
        "铃仙": "铃仙·优昙华院·因幡",
        "米斯蒂娅": "米斯蒂娅·萝蕾拉",
        "帕秋莉": "帕秋莉·诺蕾姬",
    }
    for k, v in spelling_fixes.items():
        if v in idx_by_name:
            name_lookup[k] = v
            char_aliases[v].add(k)

    # Primary faction sector mapping
    char_faction: dict[str, str] = {}
    for fid, fobj in factions_md.items():
        blob = fobj["core"] + " " + fobj["related"]
        for cname in idx_by_name:
            short = cname.split("·")[0]
            if cname in blob or (len(short) >= 2 and short in blob):
                char_faction.setdefault(cname, fid)
    for cname, fid in EXTRA_FACTION_HINTS.items():
        if cname in idx_by_name:
            char_faction.setdefault(cname, fid)

    # Character -> locations in offline travel manual (locations/network/network.json)
    char_locs: dict[str, list[dict]] = {}
    for loc_id, loc in network_data["nodes"].items():
        if not loc.get("pins"):
            continue
        for person in loc.get("people", []):
            resolved = name_lookup.get(person)
            if not resolved:
                for k, v in name_lookup.items():
                    if k == person or (len(k) >= 2 and person.startswith(k)):
                        resolved = v
                        break
            if resolved:
                entries = char_locs.setdefault(resolved, [])
                if not any(x["id"] == loc_id for x in entries):
                    entries.append({"id": loc_id, "name": loc["name"]})

    # Power modeling reference (strictly marked as fan modeling reference)
    pid_to_name: dict[str, str] = {}
    power_by_name: dict[str, dict] = {}
    for prow in power_data.get("characters", []):
        nz = name_lookup.get(prow.get("name_zh", ""), prow.get("name_zh", ""))
        pid_to_name[prow["character_id"]] = nz
        if nz in idx_by_name:
            power_by_name[nz] = {
                "tier": prow.get("tier_level", ""),
                "danmaku": prow.get("danmaku_tier", ""),
                "physique": prow.get("physique_tier", ""),
                "summary": prow.get("summary", ""),
            }

    # Ambiguous subjects require an explicit, source-anchored editorial decision.
    evidence = json.loads((ROOT / "evidence.json").read_text(encoding="utf-8"))
    extra = {}
    for record in evidence["补录"]:
        a, b = record["人物"], record["对象"]
        if a not in idx_by_name or b not in idx_by_name or a == b or not record["依据"]:
            raise ValueError(record)
        extra.setdefault(a, []).append(dict(record, 来源级别="A原作"))
    overrides = evidence["指定对象"]
    if not overrides.keys() <= idx_by_name.keys():
        raise ValueError("星轨指定对象缺少档案")

    nodes: list[dict] = []
    edge_map: dict[tuple[str, str, str], dict] = {}

    for cname, row in sorted(idx_by_name.items()):
        cpath = KB / "characters" / row["文件"]
        cjson = json.loads(cpath.read_text(encoding="utf-8"))
        info = cjson.get("基本信息") or {}
        voice = voice_data.get(cname) or voice_data.get(cname.split("·")[0]) or {}

        # Representative spellcards (up to 8)
        spells: list[str] = []
        raw_spells = cjson.get("符卡") or {}
        if isinstance(raw_spells, dict):
            for slist in raw_spells.values():
                if isinstance(slist, list):
                    for sp in slist:
                        sname = sp.get("符卡翻译名") or sp.get("符卡名")
                        if sname and sname not in spells:
                            spells.append(sname)
                        if len(spells) >= 8:
                            break
                if len(spells) >= 8:
                    break

        sector_id = char_faction.get(cname, "M_OUTER")
        if sector_id not in SECTOR_BY_ID:
            sector_id = "M_OUTER"
        sec = SECTOR_BY_ID[sector_id]

        # Extract relations & build undirected graph edges with directional evidence snippets
        char_rels: list[dict] = []
        records = cjson.get("人际关系") or []
        targets = overrides.get(cname, {})
        for key, link in targets.items():
            if not key.isdecimal() or not records[int(key)]["陈述"].startswith(link["核对原文"]):
                raise ValueError(f"请重新核对 {cname} 第 {key} 条关系")
        # Put narrowly cited evidence before longer compilations.
        supplements = extra.get(cname, [])
        for i, rel in enumerate(supplements + records, -len(supplements)):
            obj_raw = (rel.get("对象") or "").strip()
            stmt = (rel.get("陈述") or "").strip()
            lvl = (rel.get("来源级别") or "B Wiki汇编").strip()
            cites = extract_citations(stmt, rel.get("依据") or [])
            clean_stmt = clean_citation(stmt)
            is_a = lvl.startswith("A")

            char_rels.append(
                {
                    "target": obj_raw,
                    "text": clean_stmt[:280] + ("…" if len(clean_stmt) > 280 else ""),
                    "level": lvl[0],
                    "levelLabel": lvl,
                    "cites": cites,
                }
            )

            if not lvl.startswith(("A", "B")) or (is_a and not cites):
                continue
            if str(i) in targets:
                targets_found = targets[str(i)]["目标"]
            elif obj_raw in idx_by_name and obj_raw != cname:
                targets_found = [obj_raw]
            else:
                continue
            if any(t not in idx_by_name or t == cname for t in targets_found):
                raise ValueError((cname, targets_found))

            for tgt in sorted(targets_found):
                a, b = sorted([cname, tgt])
                ekey = (a, b, "relation")
                if ekey not in edge_map:
                    edge_map[ekey] = {
                        "source": a,
                        "target": b,
                        "kind": "relation",
                        "level": "A" if is_a else "B",
                        "snippets": [],
                    }
                elif is_a:
                    edge_map[ekey]["level"] = "A"

                snips = edge_map[ekey]["snippets"]
                snippet_text = clean_stmt
                if not any(s["from"] == cname and s["text"] == snippet_text for s in snips):
                    snips.append(
                        {
                            "from": cname,
                            "to": tgt,
                            "level": "A" if is_a else "B",
                            "text": snippet_text,
                            "encounter": bool(rel.get("路线交锋") or targets.get(str(i), {}).get("路线交锋")),
                            "cites": cites,
                        }
                    )

        # Keep alias list compact, prioritizing shorter common names
        aliases_sorted = sorted((a for a in char_aliases[cname] if a and a != cname), key=lambda x: (len(x), x))[:24]

        nodes.append(
            {
                "id": cname,
                "short": cname.split("·")[0],
                "jp": info.get("日文名", ""),
                "en": info.get("英文名", ""),
                "aliases": aliases_sorted,
                "race": row.get("种族") or info.get("种族", "未知"),
                "job": info.get("职业", ""),
                "ability": (info.get("能力") or "").split("（")[0].strip() or "—",
                "abilityFull": info.get("能力", "—"),
                "debut": row.get("初登场作品", ""),
                "worksCount": row.get("登场作品数", 0),
                "old": bool(row.get("旧作")),
                "sector": sector_id,
                "sectorName": sec[1],
                "ring": sec[2],
                "color": sec[4],
                "locs": char_locs.get(cname, [])[:5],
                "spells": spells,
                "voice": {
                    "pronoun": voice.get("第一人称", ""),
                    "tone": voice.get("口癖与语气", ""),
                    "items": voice.get("标志性器物与举止", ""),
                    "style": voice.get("说话与仪态", ""),
                }
                if voice
                else None,
                "power": power_by_name.get(cname),
                "rels": char_rels,
            }
        )

    # Sort snippets inside each relation edge so A-level canon citations appear first
    for e in edge_map.values():
        if e["kind"] == "relation":
            e["encounter"] = all(s["encounter"] for s in e["snippets"])
            e["snippets"].sort(key=lambda s: (s["level"], s["encounter"], len(s["text"]), s["from"]))

    # Add matchup edges from power-system/05_角色对抗关系
    matchup_count = 0
    for mp in sorted((KB / "power-system/05_角色对抗关系").glob("mat_*.json")):
        mj = json.loads(mp.read_text(encoding="utf-8"))
        ca = pid_to_name.get(mj.get("character_a_id", ""), "")
        cb = pid_to_name.get(mj.get("character_b_id", ""), "")
        if ca in idx_by_name and cb in idx_by_name and ca != cb:
            a, b = sorted([ca, cb])
            ekey = (a, b, "matchup")
            edge_map[ekey] = {
                "source": a,
                "target": b,
                "kind": "matchup",
                "level": "M",
                "matchupType": mj.get("matchup_type", ""),
                "advantage": mj.get("advantage_side", ""),
                "rationale": (mj.get("advantage_rationale") or "")[:360],
                "sources": mj.get("sources", [])[:5],
            }
            matchup_count += 1

    # Count undirected links once at each endpoint, independently of snippet count.
    deg: dict[str, int] = {n["id"]: 0 for n in nodes}
    counts = {key: {"A": 0, "B": 0} for key in deg}
    edges = sorted(edge_map.values(), key=lambda e: (e["kind"], e["source"], e["target"]))
    for e in edges:
        if e["kind"] == "relation":
            for endpoint in (e["source"], e["target"]):
                counts[endpoint][e["level"]] += 1
        deg[e["source"]] = deg.get(e["source"], 0) + 1
        deg[e["target"]] = deg.get(e["target"], 0) + 1
    for n in nodes:
        n["degree"] = deg.get(n["id"], 0)
        n["canonRelCount"] = counts[n["id"]]["A"]
        n["wikiRelCount"] = counts[n["id"]]["B"]

    # Map incidents to valid character nodes
    incidents_out = []
    for inc in incidents_data:
        chars: list[str] = []
        for c in inc.get("key_characters", []):
            r = name_lookup.get(c)
            if r and r in idx_by_name and r not in chars:
                chars.append(r)
        incidents_out.append(
            {
                "id": inc["id"],
                "title": inc["title"],
                "work": inc.get("source_work", ""),
                "era": inc.get("era_or_season", ""),
                "phenomenon": inc.get("phenomenon", ""),
                "impact": inc.get("impact", ""),
                "chars": chars,
                "refs": inc.get("references", []),
            }
        )

    sectors_out = [
        {
            "id": sid,
            "name": sname,
            "ring": ring,
            "angle": angle,
            "color": color,
            "realm": realm,
            "note": factions_md[sid]["note"] if sid in factions_md else SECTOR_FALLBACK_NOTES.get(sid, ""),
            "core": factions_md[sid]["core"] if sid in factions_md else "",
        }
        for sid, sname, ring, angle, color, realm in SECTORS
    ]

    return {
        "schema": 1,
        "meta": {
            "characters": len(nodes),
            "relations": sum(1 for e in edges if e["kind"] == "relation"),
            "canonRelations": sum(1 for e in edges if e["kind"] == "relation" and e["level"] == "A"),
            "matchups": matchup_count,
            "incidents": len(incidents_out),
            "sectors": len(sectors_out),
        },
        "sectors": sectors_out,
        "nodes": nodes,
        "edges": edges,
        "incidents": incidents_out,
    }


def main() -> None:
    payload = build_data()
    json_path = ROOT / "constellation.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    template_path = ROOT / "page.template"
    if template_path.exists():
        compact = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
        css_text = (ROOT / "constellation.css").read_text(encoding="utf-8")
        graph_js = (ROOT / "graph.js").read_text(encoding="utf-8").replace("</script>", r"<\/script>")
        app_js = (ROOT / "constellation.js").read_text(encoding="utf-8").replace("</script>", r"<\/script>")
        html = (
            template_path.read_text(encoding="utf-8")
            .replace("/*CSS*/", css_text)
            .replace("/*DATA*/", compact)
            .replace("/*GRAPH_JS*/", graph_js)
            .replace("/*APP_JS*/", app_js)
        )
        (ROOT / "index.html").write_text(html, encoding="utf-8")

    print(
        f"Built constellation: {payload['meta']['characters']} stars, "
        f"{payload['meta']['relations']} relations ({payload['meta']['canonRelations']} canon), "
        f"{payload['meta']['matchups']} matchups, {payload['meta']['incidents']} incidents"
    )


if __name__ == "__main__":
    main()
