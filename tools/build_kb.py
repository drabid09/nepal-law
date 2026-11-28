#!/usr/bin/env python3
"""Merge data/*.json into docs/kb.json after validating every entry against SCHEMA.md."""
import json, sys, re, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "data", ROOT / "docs" / "kb.json"
REQ = ["id", "title", "category", "period", "year", "summary", "details", "keywords", "sources", "related"]
CATS = {"era", "constitution", "code", "act", "court", "institution", "case", "procedure", "profession", "concept", "legaltech", "person", "reform"}

def main():
    entries, errors, seen = [], [], {}
    for f in sorted(DATA.glob("*.json")):
        try:
            arr = json.loads(f.read_text(encoding="utf-8"))
        except Exception as e:
            errors.append(f"{f.name}: invalid JSON: {e}"); continue
        if not isinstance(arr, list):
            errors.append(f"{f.name}: top level must be a list"); continue
        for i, e in enumerate(arr):
            where = f"{f.name}[{i}]"
            for k in REQ:
                if k not in e: errors.append(f"{where}: missing '{k}'")
            if errors and errors[-1].startswith(where): continue
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", e["id"]): errors.append(f"{where}: bad id '{e['id']}'")
            if e["id"] in seen: errors.append(f"{where}: duplicate id '{e['id']}' (also in {seen[e['id']]})")
            seen[e["id"]] = f.name
            if e["category"] not in CATS: errors.append(f"{where}: unknown category '{e['category']}'")
            if e["year"] is not None and not isinstance(e["year"], int): errors.append(f"{where}: year must be int or null")
            if not isinstance(e["keywords"], list) or not isinstance(e["sources"], list) or not isinstance(e["related"], list): errors.append(f"{where}: keywords/sources/related must be lists")
            if len(e["details"]) < 200: errors.append(f"{where}: details too short ({len(e['details'])} chars)")
            e["_file"] = f.name
            entries.append(e)
    ids = set(seen)
    dangling = 0
    for e in entries:
        bad = [r for r in e["related"] if r not in ids]
        if bad:
            dangling += len(bad)
            e["related"] = [r for r in e["related"] if r in ids]
    for e in entries: e.pop("_file", None)
    if errors:
        print("\n".join(errors)); print(f"{len(errors)} error(s)"); sys.exit(1)
    counts = {}
    for e in entries: counts[e["category"]] = counts.get(e["category"], 0) + 1
    out = {"meta": {"built": datetime.date.today().isoformat(), "count": len(entries), "categories": counts}, "entries": sorted(entries, key=lambda e: (e["year"] or 9999, e["title"]))}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(entries)} entries, {len(counts)} categories; dropped {dangling} dangling related id(s)")
    for c, n in sorted(counts.items()): print(f"  {c:12} {n}")

if __name__ == "__main__":
    main()
