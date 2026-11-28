#!/usr/bin/env python3
"""Remove exact duplicate rows from data/sc/uploads-*.jsonl (re-harvesting a date appends again)."""
import glob, json
for f in sorted(glob.glob("data/sc/uploads-*.jsonl")):
    seen, out = set(), []
    for l in open(f, encoding="utf-8"):
        if not l.strip(): continue
        k = json.dumps(json.loads(l), sort_keys=True, ensure_ascii=False)
        if k not in seen: seen.add(k); out.append(l.rstrip("\n"))
    open(f, "w", encoding="utf-8").write("\n".join(out) + "\n")
    print(f, len(out))
