#!/usr/bin/env python3
"""Repository validation script for touhou-gensokyo--kb.

Phase 1 (structure):
1. All files are non-empty.
2. All .json files are valid UTF-8 JSON.
3. No local host paths (e.g. D:\\\\tavern, C:\\\\Users\\\\) or private workflow leaks
   (SillyTavern, MVU, 世界书, 角色卡, Codex, chatgpt.com/space, etc.).

Phase 2 (data integrity, added 2026-12):
4. Faction TSV structure and documented benefit codes.
5. Wiki footnotes, placeholders and character reference integrity.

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
    # ---- 4. TSV integrity + MD↔TSV codes ----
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

    # ---- 5. footnote / placeholder residue ----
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

    index = _load(ROOT / "characters/检索索引.json") or {}
    names = {row["名称"] for row in index.get("角色", [])}
    for path in ("characters/初登场作品.json", "characters/能力出处.json", "constellation/aliases.json"):
        data = _load(ROOT / path)
        if not isinstance(data, dict) or not data:
            errors.append(f"[INDEX] Missing or invalid {path}")
            continue
        for key, value in data.items():
            target = value if path.endswith("aliases.json") else key
            if not isinstance(target, str) or target not in names or not value:
                errors.append(f"[INDEX] {path}: invalid reference {key}")
            if path.endswith("能力出处.json") and not (
                isinstance(value, dict) and value.get("能力") and value.get("资料摘记")
                and value.get("出处线索") and all(
                    isinstance(s, dict) and s.get("作品") and s.get("位置") for s in value["出处线索"]
                )
            ):
                errors.append(f"[SOURCE] {path}: incomplete entry {key}")

    return errors


if __name__ == "__main__":
    raise SystemExit(main())
