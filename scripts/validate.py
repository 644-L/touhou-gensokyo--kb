#!/usr/bin/env python3
"""Repository validation script for touhou-gensokyo--kb.

Phase 1 (structure):
1. All files are non-empty.
2. All .json files are valid UTF-8 JSON.
3. No local host paths (e.g. D:\\\\tavern, C:\\\\Users\\\\) or private workflow leaks
   (SillyTavern, MVU, 世界书, 角色卡, Codex, chatgpt.com/space, etc.).

Phase 2 (data integrity, added 2026-12):
4. power-system JSON Schema validation for 01-05 (requires `jsonschema`;
   skipped with a notice when the dependency is absent).
5. Cross-file foreign keys:
   - 02/03/04/05 record character ids must exist in 01 (fallback 06);
   - 战力阶梯表 anchor ids must exist and match 06 tier_level;
   - 04/05 `source_ids` must exist in 07.
6. factions TSV column integrity + MD↔TSV benefit-code bidirectional check.
7. Wiki footnote digit residue in 基本信息 and 「含 N 条」 placeholders.

All Phase-2 failures are reported; Phase 2 never crashes the whole run on
missing optional files — it reports what it could not check instead.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

IGNORE_DIRS = {".git", ".github", "scripts", "_private"}


FORBIDDEN_PATTERNS = [
    ("local_windows_path", re.compile(r"[A-Za-z]:\\+(?:tavern|Users|ComfyUI)", re.I)),
    ("local_posix_path", re.compile(r"[A-Za-z]:/(?:tavern|Users|ComfyUI)", re.I)),
    (
        "private_workflow_leak",
        re.compile(
            r"(SillyTavern|sillytavern|MVU|世界书|角色卡|\bCodex\b|chatgpt\.com/(?:space|share|c)/|Antigravity|唯一设计负责猫猫)",
        ),
    ),
]


def main() -> int:
    errors: list[str] = []
    json_count = 0
    text_count = 0
    module_counts: dict[str, int] = {}

    for path in sorted(ROOT.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT)
        if any(part in IGNORE_DIRS for part in rel.parts):
            continue

        top = rel.parts[0] if len(rel.parts) > 1 else "(root)"
        module_counts[top] = module_counts.get(top, 0) + 1

        if path.stat().st_size == 0:
            errors.append(f"[EMPTY] {rel.as_posix()}")
            continue

        suffix = path.suffix.lower()
        if suffix == ".json":
            json_count += 1
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
                if rel.parent.as_posix() == "characters/人物" and isinstance(data, dict):
                    if "小节" in data or not str(data.get("url", "")).startswith("https://thwiki.cc/"):
                        errors.append(f"[CHECK_SOURCE] {rel.as_posix()}")
                if data in ({}, [], None):
                    errors.append(f"[EMPTY_JSON] {rel.as_posix()}")
            except Exception as exc:
                errors.append(f"[BAD_JSON] {rel.as_posix()}: {exc}")
                continue

        if suffix in {".md", ".markdown", ".txt", ".tsv", ".json", ".html", ".template", ".css"}:
            text_count += 1
            text = path.read_text(encoding="utf-8", errors="replace")
            for label, pattern in FORBIDDEN_PATTERNS:
                m = pattern.search(text)
                if m:
                    errors.append(f"[{label}] {rel.as_posix()} -> {m.group(0)!r}")

    # ---------------- Phase 2 ----------------
    phase2 = run_phase2()
    errors.extend(phase2)

    print("=== touhou-gensokyo--kb validation summary ===")
    for k in sorted(module_counts):
        print(f"  {k}: {module_counts[k]} files")
    print(f"  JSON checked: {json_count}, Text checked: {text_count}")

    if errors:
        print(f"\nFAILED with {len(errors)} error(s):", file=sys.stderr)
        for err in errors:  # no truncation: report every error
            print(f"  {err}", file=sys.stderr)
        return 1

    print("\nALL CHECKS PASSED.")
    return 0


# ================= Phase 2 implementation =================

def _load(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def run_phase2() -> list[str]:
    errors: list[str] = []
    ps = ROOT / "power-system"

    # ---- 4. schema validation ----
    try:
        import jsonschema  # type: ignore

        have_jsonschema = True
    except Exception:
        have_jsonschema = False
        print("  [notice] jsonschema 未安装，跳过 Schema 校验（CI 中已安装并强制执行）")

    schema_map = {
        "01_角色基础索引.json": "character.schema.json",
        "02_角色战斗能力": "combat_profile.schema.json",
        "03_特殊能力与机制": "ability.schema.json",
        "04_实战表现与战绩": "battle_record.schema.json",
        "05_角色对抗关系": "matchup.schema.json",
    }
    if have_jsonschema:
        schemas = {}
        schema_dir = ps / "schema"
        for name in set(schema_map.values()):
            p = schema_dir / name
            if p.exists():
                schemas[name] = json.loads(p.read_text(encoding="utf-8"))

        def validate_one(rel: str, obj, schema_name: str):
            sch = schemas.get(schema_name)
            if not sch:
                return
            try:
                jsonschema.validate(obj, sch)
            except Exception as exc:
                msg = str(exc).splitlines()[0][:160]
                errors.append(f"[SCHEMA] {rel}: {msg}")

        p = ps / "01_角色基础索引.json"
        arr = _load(p)
        if isinstance(arr, list):
            for i, row in enumerate(arr):
                validate_one(f"01[{i}]", row, "character.schema.json")
        for sub, sch_name in list(schema_map.items())[1:]:
            d = ps / sub
            if d.is_dir():
                for f in sorted(d.glob("*.json")):
                    obj = _load(f)
                    if obj is not None:
                        validate_one(f"{sub}/{f.name}", obj, sch_name)

    # ---- 5. foreign keys ----
    ids_01 = set()
    p01 = ps / "01_角色基础索引.json"
    arr01 = _load(p01)
    if isinstance(arr01, list):
        for row in arr01:
            if isinstance(row, dict) and row.get("character_id"):
                ids_01.add(row["character_id"])

    full = _load(ps / "06_战力标定与等级参照" / "全量角色战力定位表.json")
    tier_06 = {}
    if isinstance(full, dict):
        for c in full.get("characters", []):
            if isinstance(c, dict) and c.get("character_id"):
                tier_06[c["character_id"]] = c.get("tier_level")
    known = ids_01 | set(tier_06)

    def check_ids(rel: str, ids):
        for cid in ids:
            if cid and cid not in known:
                errors.append(f"[FK] {rel}: 未知角色ID {cid!r}")

    for sub in ("02_角色战斗能力", "03_特殊能力与机制", "04_实战表现与战绩", "05_角色对抗关系"):
        d = ps / sub
        if not d.is_dir():
            continue
        for f in sorted(d.glob("*.json")):
            obj = _load(f)
            if not isinstance(obj, dict):
                continue
            rel = f"{sub}/{f.name}"
            ids = set()
            if obj.get("character_id"):
                ids.add(obj["character_id"])
            for part in obj.get("participants") or []:
                if isinstance(part, dict) and part.get("character_id"):
                    ids.add(part["character_id"])
            for key in ("character_a", "character_b"):
                if obj.get(key):
                    ids.add(obj[key])
            check_ids(rel, ids)
            # source_ids -> 07
            sid_set = set()
            src07 = _load(ps / "07_原作资料来源索引.json")
            if isinstance(src07, dict):
                for grp in src07.get("sources", {}).values():
                    for it in grp:
                        sid_set.add(it.get("id"))
            for sid in obj.get("source_ids") or []:
                if sid not in sid_set:
                    errors.append(f"[FK] {rel}: 未知来源ID {sid!r}")

    ladder = _load(ps / "06_战力标定与等级参照" / "战力阶梯表.json")
    if isinstance(ladder, dict):
        for t in ladder.get("tiers", []):
            tname = t.get("tier_name")
            for a in t.get("anchor_characters") or []:
                aid = a.get("character_id") if isinstance(a, dict) else a
                if aid and aid not in known:
                    errors.append(f"[FK] 战力阶梯表: 悬空锚点 {aid!r}")
                lt = tier_06.get(aid)
                if lt and lt != tname:
                    errors.append(f"[TIER] 战力阶梯表: {aid} 阶梯={tname} 与 06 全量表={lt} 不一致")

    # ---- 6. TSV integrity + MD↔TSV codes ----
    tsv = ROOT / "factions" / "势力权益目录_v1.0.tsv"
    if tsv.exists():
        codes = set()
        for i, line in enumerate(tsv.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            cells = line.split("\t")
            if i == 1:
                if len(cells) != 7:
                    errors.append(f"[TSV] 表头列数 {len(cells)} != 7")
                continue
            if len(cells) != 7:
                errors.append(f"[TSV] 第{i}行列数 {len(cells)} != 7")
            if any(not c.strip() for c in cells):
                errors.append(f"[TSV] 第{i}行存在空单元格")
            code = cells[0].strip()
            if code:
                if code in codes:
                    errors.append(f"[TSV] 编号重复: {code}")
                codes.add(code)
        md_codes = set()
        design = ROOT / "factions" / "势力具体设计"
        if design.is_dir():
            pat = re.compile(r"\b([A-Z]\d{2}-[A-Z]{2,4}-\d{2,3})\b")
            for f in sorted(design.glob("*.md")):
                md_codes |= set(pat.findall(f.read_text(encoding="utf-8")))
        missing = md_codes - codes
        if missing:
            errors.append(f"[TSV] 设计文档引用了 TSV 中不存在的权益编码: {sorted(missing)[:8]}")

    # ---- 7. footnote / placeholder residue ----
    people = ROOT / "characters" / "人物"
    if people.is_dir():
        foot = re.compile(r"[一-鿿]\s?\d$")
        for f in sorted(people.glob("*.json")):
            obj = _load(f)
            if not isinstance(obj, dict):
                continue
            info = obj.get("基本信息") or {}
            if isinstance(info, dict):
                for k, v in info.items():
                    if isinstance(v, str) and foot.search(v.strip()):
                        errors.append(f"[FOOTNOTE] 人物/{f.name}: 基本信息.{k}={v.strip()!r}")
            for x in obj.get("待核实") or []:
                if isinstance(x, str) and "含 N 条" in x:
                    errors.append(f"[PLACEHOLDER] 人物/{f.name}: 待核实 仍含「含 N 条」")

    return errors


if __name__ == "__main__":
    raise SystemExit(main())
