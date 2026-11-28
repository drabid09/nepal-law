#!/usr/bin/env python3
"""Find ids that appear in more than one data/*.json file and rename the later copies.

Files are processed in alphabetical order; the first file keeps the id. A later copy gets
'<id>-<category>' (or '<id>-2', '<id>-3'... if that collides), its related list gains the original
id, and references inside the same file are updated. Prints what changed. Idempotent.
"""
import json, pathlib, sys

DATA = pathlib.Path(__file__).resolve().parent.parent / "data"

def main():
    files = sorted(DATA.glob("*.json"))
    data = {f: json.loads(f.read_text(encoding="utf-8")) for f in files}
    taken = {}
    changes = []
    for f in files:
        renames = {}
        for e in data[f]:
            old = e["id"]
            if old not in taken:
                taken[old] = f.name; continue
            new = f"{old}-{e['category']}"
            n = 2
            while new in taken: new = f"{old}-{n}"; n += 1
            e["id"] = new; taken[new] = f.name; renames[old] = new
            if old not in e["related"]: e["related"].insert(0, old)
            changes.append(f"{f.name}: {old} -> {new} (original in {taken[old]})")
        if renames:
            for e in data[f]:
                e["related"] = [renames.get(r, r) if e["id"] != renames.get(r) else r for r in e["related"]]
            f.write_text(json.dumps(data[f], ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n".join(changes) if changes else "no duplicate ids")

if __name__ == "__main__":
    main()
