#!/usr/bin/env python3
"""Strip Microsoft Word style code that some nkp.gov.np pages embed in their HTML.

Pasted-from-Word judgments carry CSS such as "/* Style Definitions */ table.MsoNormalTable
{mso-style-name:...}" which the harvester's tag stripper keeps as text. This removes it from every
text field of data/nkp/*.jsonl in place. Idempotent; prints how many records changed.
"""
import glob, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMMENT = re.compile(r"/\*.*?\*/", re.S)
RULE = re.compile(r"[A-Za-z0-9_.#:@\-, \t]*\{[^{}]*\}")
LEFTOVER = re.compile(r"(?:\b(?:table|p|span|div)\.Mso\w+\b|@font-face|@page|mso-[\w-]+:[^;]*;?)")

def clean_text(s):
    if not isinstance(s, str) or ("{" not in s and "/*" not in s and "mso-" not in s and "Mso" not in s): return s
    s = COMMENT.sub(" ", s)
    for _ in range(3): s = RULE.sub(" ", s)
    s = LEFTOVER.sub(" ", s)
    return re.sub(r"\s+", " ", s).strip()

def clean_list(xs, minlen=0):
    out = []
    for x in xs or []:
        y = clean_text(x)
        if y and len(y) >= minlen: out.append(y)
    return out

def main():
    changed = total = 0
    for f in sorted(glob.glob(str(ROOT / "data" / "nkp" / "decisions-*.jsonl"))):
        lines, dirty = [], False
        for line in open(f, encoding="utf-8"):
            if not line.strip(): continue
            r = json.loads(line); before = json.dumps(r, ensure_ascii=False, sort_keys=True)
            if not r.get("missing"):
                total += 1
                for k in ("subject", "bench", "excerpt"): 
                    if k in r: r[k] = clean_text(r[k])
                r["headnotes"] = clean_list(r.get("headnotes"), 60)
                for k in ("laws", "precedents", "parties", "counsel", "lower_courts", "judges", "headnote_refs"):
                    if k in r: r[k] = clean_list(r.get(k))
                r["laws"] = [x for x in r.get("laws", []) if x not in ("ः", ":", "§")]
            after = json.dumps(r, ensure_ascii=False, sort_keys=True)
            if after != before: changed += 1; dirty = True
            lines.append(json.dumps(r, ensure_ascii=False))
        if dirty: pathlib.Path(f).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"cleaned {changed} of {total} decisions")

if __name__ == "__main__":
    main()
