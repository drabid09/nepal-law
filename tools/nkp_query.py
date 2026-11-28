#!/usr/bin/env python3
"""Query the harvested Nepal Kanoon Patrika archive (data/nkp/*.jsonl) from the command line.

Matches Nepali or English substrings against the subject, headnotes and laws; ranks by how
often the decision has been viewed on nkp.gov.np (a rough proxy for importance) unless --sort no.

    python3 -I tools/nkp_query.py --any "अंश" "छोरी" --top 15
    python3 -I tools/nkp_query.py --all "जबरजस्ती करणी" "मालाकार" --full
    python3 -I tools/nkp_query.py --no 7817 --full
"""
import argparse, glob, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

def load():
    best = {}
    for f in sorted(glob.glob(str(ROOT / "data" / "nkp" / "*.jsonl"))):
        for line in open(f, encoding="utf-8"):
            if not line.strip(): continue
            r = json.loads(line)
            if r.get("missing") or not r.get("no"): continue
            if r["no"] not in best or r["id"] < best[r["no"]]["id"]: best[r["no"]] = r
    return list(best.values())

def cite(r):
    return f"NKP {r.get('bs_year','?')}, Vol. {r.get('vol','?')}, No. {r.get('issue','?')}, Decision No. {r['no']}"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--any", nargs="*", default=[], help="match if ANY term appears")
    ap.add_argument("--all", nargs="*", default=[], help="match only if ALL terms appear")
    ap.add_argument("--no", type=int, help="one decision by NKP decision number")
    ap.add_argument("--year", type=int, help="BS year of publication")
    ap.add_argument("--top", type=int, default=20)
    ap.add_argument("--sort", choices=["views", "no"], default="views")
    ap.add_argument("--full", action="store_true", help="print headnotes, laws, precedents and excerpt")
    a = ap.parse_args()
    recs = load()
    if a.no: recs = [r for r in recs if r["no"] == a.no]
    def blob(r): return " ".join([r.get("subject", "")] + (r.get("headnotes") or []) + (r.get("laws") or []) + (r.get("parties") or []))
    if a.any: recs = [r for r in recs if any(t in blob(r) for t in a.any)]
    if a.all: recs = [r for r in recs if all(t in blob(r) for t in a.all)]
    if a.year: recs = [r for r in recs if r.get("bs_year") == a.year]
    recs.sort(key=(lambda r: -(r.get("views") or 0)) if a.sort == "views" else (lambda r: -r["no"]))
    print(f"# {len(recs)} matching decisions; showing {min(a.top, len(recs))}")
    for r in recs[:a.top]:
        print(f"\n## निर्णय नं. {r['no']} – {r.get('subject','')}  [{cite(r)}; decided {r.get('date_bs','?')} BS; views {r.get('views','?')}]")
        print(f"URL: {r['url']}")
        print(f"Bench: {r.get('bench','')}; Judges: {', '.join(r.get('judges') or [])}")
        if r.get("parties"): print("Parties: " + " / ".join(r["parties"][:4]))
        heads = r.get("headnotes") or []
        if a.full:
            for i, h in enumerate(heads, 1): print(f"Headnote {i}: {h}")
            if r.get("laws"): print("Laws: " + "; ".join(r["laws"]))
            if r.get("precedents"): print("Precedents relied on: " + "; ".join(r["precedents"]))
            if r.get("excerpt"): print("Judgment opening: " + r["excerpt"][:900])
        elif heads:
            print("Headnote: " + heads[0][:400])

if __name__ == "__main__":
    main()
