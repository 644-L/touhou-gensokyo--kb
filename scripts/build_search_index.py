#!/usr/bin/env python3
"""Generate a flattened search index for characters/人物/*.json.

Outputs (all derived, source JSON files are never modified):
  characters/检索索引.json      flat list, one row per character
  characters/别名映射.json      alias -> [character names], with ambiguity flags

Design constraints:
  * Read-only on characters/人物/*.json (verified by a checksum guard).
  * Every row carries its provenance, so a lookup never silently loses data.
  * Ambiguous aliases are marked, never silently resolved to one character.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "characters" / "人物"
OUT_INDEX = ROOT / "characters" / "检索索引.json"
OUT_ALIAS = ROOT / "characters" / "别名映射.json"

# Fields that carry name variants in 基本信息, in the order the existing
# characters/索引.json already uses.
NAME_FIELDS = ["英文名", "日文名", "其他译名", "别名"]
# 检索补充，不写回抓取档案。译名与同名月兔的出处见 characters/README.md。
SEARCH_NAMES = {
    "因幡帝": ("因幡天為", "因幡てゐ"),
    "铃仙·优昙华院·因幡": ("铃仙", "レイセン", "Reisen"),
}

# Splitters for the packed string fields (其他译名 / 英文名 use several).
SPLIT_RE = re.compile(r"[、，,／/｜|]+")


def split_variants(value: object) -> list[str]:
    """Split a packed name field into individual variants.

    Order matters: annotations are stripped BEFORE splitting. A field such as
    ``Maribel Hearn（官方资料未给出拼写，仅作参考）`` contains a comma inside
    the annotation, so splitting first would cut it into
    ``Maribel Hearn（官方资料未给出拼写`` and ``仅作参考）`` and lose the real
    name. Stripping first leaves ``Maribel Hearn``, which then splits cleanly.
    """
    if value is None:
        return []
    items = [str(v) for v in value] if isinstance(value, list) else [str(value)]
    out: list[str] = []
    for item in items:
        # Drop annotations in both half-width and full-width parentheses:
        # 霧雨 魔理沙（きりさめ まりさ） / Maribel Hearn（官方资料未给出拼写，仅作参考）
        stripped = re.sub(r"\s*[（(][^）)]*[）)]\s*", " ", item)
        for part in SPLIT_RE.split(stripped):
            cleaned = re.sub(r"\s+", " ", part).strip()
            # Guard: a fragment that still holds a stray bracket is annotation
            # debris, not a name. Drop it rather than index garbage.
            if re.search(r"[（()）]", cleaned):
                continue
            if cleaned and cleaned not in out:
                out.append(cleaned)
    return out


def norm_species(value: object) -> str:
    """Strip the source annotations from a species field."""
    if not value:
        return ""
    return re.sub(r"[（(][^）)]*[）)]", "", str(value)).strip()


def first_appearance(appearances: list, name: str = "", debut_map: dict | None = None) -> tuple[str, str, str]:
    """Return (work, position, type) of the earliest listed appearance.

    优先采用 power-system/01_角色基础索引.json 的 first_appearance（权威值，
    已按官方发售时间修复）；本地未收录的角色再回退到原始列表第一条。
    """
    if not appearances:
        return "", "", ""
    canonical = (debut_map or {}).get(name)
    if canonical:
        for a in appearances:
            if not isinstance(a, dict):
                continue
            work = str(a.get("作品") or "").strip()
            pos = str(a.get("位置") or "")
            if work == canonical or (
                work == "东方香霖堂" and canonical == "东方香霖堂（第二期）" and "外来韦编" in pos
            ):
                return canonical, pos.strip(), str(a.get("类型") or "").strip()
        return canonical, "", ""
    first = appearances[0]
    if not isinstance(first, dict):
        return "", "", ""
    return (
        str(first.get("作品") or "").strip(),
        str(first.get("位置") or "").strip(),
        str(first.get("类型") or "").strip(),
    )


def source_checksum() -> str:
    """Digest of every source file, so the index can be tied to its inputs."""
    digest = hashlib.sha256()
    for path in sorted(SRC_DIR.glob("*.json")):
        digest.update(path.name.encode("utf-8"))
        digest.update(path.read_bytes())
    return digest.hexdigest()


def build() -> tuple[list[dict], dict[str, list[str]]]:
    rows: list[dict] = []
    alias_to_names: dict[str, set[str]] = {}

    # 权威初登场：01_角色基础索引.json（经官方发售时间修复）
    debut_map: dict[str, str] = {}
    base_index = ROOT / "power-system" / "01_角色基础索引.json"
    if base_index.exists():
        for entry in json.loads(base_index.read_text(encoding="utf-8")):
            if isinstance(entry, dict) and entry.get("name_zh") and entry.get("first_appearance"):
                debut_map[str(entry["name_zh"]).strip()] = str(entry["first_appearance"]).strip()

    for path in sorted(SRC_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        name = str(data.get("名称") or "").strip()
        if not name:
            continue

        info = data.get("基本信息") or {}
        appearances = data.get("登场") or []
        work, position, kind = first_appearance(appearances, name, debut_map)

        # Collect every name variant, keeping the canonical name out of aliases.
        variants: list[str] = []
        for field in NAME_FIELDS:
            for variant in split_variants(info.get(field)):
                if variant != name and variant not in variants:
                    variants.append(variant)

        # 原档「人物名」可能另有译名，也可能只差空格、或省略了旧作消歧后缀。
        for variant in split_variants(info.get("人物名")) + list(SEARCH_NAMES.get(name, ())):
            if variant.replace(" ", "") != name.split("（")[0].replace(" ", "") and variant not in variants:
                variants.append(variant)
        for variant in variants:
            alias_to_names.setdefault(variant, set()).add(name)

        relationships = data.get("人际关系") or []
        canon_rel = sum(
            1 for r in relationships
            if isinstance(r, dict) and r.get("来源级别") == "A原作"
        )
        wiki_rel = sum(
            1 for r in relationships
            if isinstance(r, dict) and r.get("来源级别") != "A原作"
        )

        cards = data.get("符卡") or {}
        card_count = 0
        if isinstance(cards, dict):
            for entry in cards.values():
                if isinstance(entry, list):
                    card_count += len(entry)

        rows.append({
            "名称": name,
            "别名": variants,
            "种族": norm_species(info.get("种族")),
            "种族原文": str(info.get("种族") or "").strip(),
            "类型": str(data.get("类型") or "").strip(),
            "旧作": bool(data.get("旧作")),
            "初登场作品": work,
            "初登场位置": position,
            "初登场类型": kind,
            "登场作品数": len(appearances),
            "登场作品": [
                str(a.get("作品") or "").strip()
                for a in appearances if isinstance(a, dict)
            ],
            "符卡数": card_count,
            "人际关系_原作级": canon_rel,
            "人际关系_汇编级": wiki_rel,
            "有待核实": bool(data.get("待核实")),
            "来源": str(data.get("来源") or "").strip(),
            "抓取时间": str(data.get("抓取时间") or "").strip(),
            "文件": f"人物/{path.name}",
        })

    rows.sort(key=lambda r: r["名称"])
    # 异名也可能恰好是另一人的档案名，例如 Reisen，须同时返回两人。
    for row in rows:
        if row["名称"] in alias_to_names:
            alias_to_names[row["名称"]].add(row["名称"])
    alias_out = {k: sorted(v) for k, v in sorted(alias_to_names.items())}
    return rows, alias_out


def main() -> int:
    if not SRC_DIR.is_dir():
        print(f"[ERROR] 找不到源目录：{SRC_DIR}", file=sys.stderr)
        return 1

    before = source_checksum()
    rows, aliases = build()
    after = source_checksum()

    if before != after:
        print("[ERROR] 源文件在生成过程中被改动，已中止写出。", file=sys.stderr)
        return 1

    ambiguous = {k: v for k, v in aliases.items() if len(v) > 1}
    stats = {
        "角色总数": len(rows),
        "有别名": sum(1 for r in rows if r["别名"]),
        "别名总数": sum(len(v) for v in aliases.values()),
        "歧义别名数": len(ambiguous),
        "有种族": sum(1 for r in rows if r["种族"]),
        "有初登场": sum(1 for r in rows if r["初登场作品"]),
        "有待核实": sum(1 for r in rows if r["有待核实"]),
        "按类型": {},
    }
    for row in rows:
        key = row["类型"] or "未知"
        stats["按类型"][key] = stats["按类型"].get(key, 0) + 1

    index_doc = {
        "说明": (
            "扁平化检索索引 · 由 scripts/build_search_index.py 自动生成 · "
            "源数据为 characters/人物/*.json（只读，未改动）。"
            "每行一个角色，可按 名称/别名/种族/初登场作品/类型 直接筛选，无需解析嵌套结构。"
            "「别名」含人物异译、英文名、日文名和补充检索词，已去除假名注音。"
            "「种族」已去除出处注记，原文保留在「种族原文」。"
            "「人际关系_原作级」为标注 A原作 的条目数，"
            "「人际关系_汇编级」为 Wiki 汇编条目数，"
            "后者无原作出典，不得当作原作事实引用。"
        ),
        "源数据校验和": before,
        "统计": stats,
        "角色": rows,
    }
    alias_doc = {
        "说明": (
            "别名映射 · 由 scripts/build_search_index.py 自动生成。"
            "键为别名或补充检索词（含人物异译，已去除假名注音），"
            "值为指向的角色名称列表。"
            "长度为 1 的为无歧义别名；长度大于 1 的为歧义别名"
            "（同一别名指向多个角色，如新旧作同名角色），"
            "检索时必须人工判定，不可静默取第一个。"
        ),
        "源数据校验和": before,
        "统计": {
            "别名总数": len(aliases),
            "无歧义": len(aliases) - len(ambiguous),
            "歧义": len(ambiguous),
        },
        "歧义别名": ambiguous,
        "映射": aliases,
    }

    OUT_INDEX.write_text(
        json.dumps(index_doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    OUT_ALIAS.write_text(
        json.dumps(alias_doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )

    print("=== 检索索引生成完成 ===")
    print(f"  {OUT_INDEX.relative_to(ROOT)}: {len(rows)} 个角色")
    print(f"  {OUT_ALIAS.relative_to(ROOT)}: {len(aliases)} 个别名")
    print(f"  源数据校验和: {before[:16]}…（生成前后一致，源文件未被改动）")
    for key, value in stats.items():
        if key != "按类型":
            print(f"  {key}: {value}")
    print(f"  按类型: {stats['按类型']}")
    if ambiguous:
        print(f"  歧义别名 {len(ambiguous)} 个：")
        for alias, names in ambiguous.items():
            print(f"    {alias!r} → {names}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
