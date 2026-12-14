#!/usr/bin/env python3
"""Pre-deploy checks for the site in docs/. Exits non-zero, with one line per problem, when
something a reader would see is broken: a data file that does not parse, counts on the home page
that disagree with the files behind them, garbled court subjects, or names shown in cases where
they are withheld.

    python3 -I tools/check_site.py            # everything
    python3 -I tools/check_site.py --courts   # only the court layer (used by the harvest workflow)

Only the standard library, so it runs on a bare GitHub runner.
"""
import argparse, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
problems = []

def bad(msg):
    problems.append(msg)

def load(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        bad(f"{path.relative_to(ROOT)}: does not parse ({e})")
        return None

sys.path.insert(0, str(ROOT / "tools"))

def check_courts():
    import build_courts as B
    meta = load(DOCS / "courts" / "meta.json")
    if not meta: return
    total, levels = 0, {}
    for slug, c in meta["courts"].items():
        n = 0
        for ym, cnt in c["months"].items():
            f = DOCS / "courts" / "m" / slug / f"{ym}.json"
            if not f.exists():
                bad(f"courts: {slug} {ym} is listed in meta.json but {f.relative_to(ROOT)} is missing"); continue
            d = load(f)
            if d is None: continue
            if len(d["r"]) != cnt:
                bad(f"courts: {slug} {ym} has {len(d['r'])} rows but meta.json says {cnt}")
            for r in d["r"]:
                if len(r) != 10: bad(f"courts: {slug} {ym} row {r[:1]} has {len(r)} fields, expected 10"); break
                if not re.fullmatch(r"\d{3}-[A-Z]{2}-\d{3,4}", r[0]): bad(f"courts: {slug} {ym} bad case number {r[0]!r}"); break
                if not (len(r[1]) == 8 and r[1].isdigit() and r[1][:4] + "-" + r[1][4:6] == ym):
                    bad(f"courts: {slug} {ym} case {r[0]} has decision date {r[1]!r} outside its month"); break
                if not (0 <= r[6] < len(d["j"])): bad(f"courts: {slug} {ym} case {r[0]} points at a missing bench"); break
                if B.SENSITIVE.search(r[2]):
                    for p in (r[3], r[4]):
                        if p and not p.startswith("नाम गोप्य") and not B.INSTITUTION.search(p):
                            bad(f"courts: {slug} {ym} case {r[0]} ({r[2]}) shows a private name in a case where names are withheld"); break
            n += len(d["r"])
        if n != c["count"]: bad(f"courts: {slug} rows add up to {n} but meta.json says {c['count']}")
        total += n; levels[c["level"]] = levels.get(c["level"], 0) + n
    print(f"courts: checked {total:,} rows in {len(meta['courts'])} courts")
    if total != meta["count"]: bad(f"courts: rows add up to {total} but the home page total (meta.count) is {meta['count']}")
    if levels != {k: v for k, v in meta.get("by_level", {}).items() if v}: bad(f"courts: by_level {meta.get('by_level')} does not match rows {levels}")
    for lv in ("hc", "dc", "special"):
        subj = load(DOCS / "courts" / f"subjects-{lv}.json")
        if subj is None: continue
        for k, v in subj.items():
            if re.search(r"ढ\S[^ढ]{0,120}ण्(?![ऀ-ॿ])", k):
                bad(f"courts: subject {k!r} still has Preeti bracket artefacts"); break
            if "o" in v and (v["o"] > v["n"] or sum(n for _, n in v["out"]) > v["o"]):
                bad(f"courts: subject {k!r} outcome counts exceed its total"); break
    idx_dir = DOCS / "courts" / "idx"
    for f in sorted(idx_dir.glob("*.json"))[:400]:
        d = load(f) or {}
        for no, where in list(d.items())[:50]:
            for slug, ym in where:
                if ym not in meta["courts"].get(slug, {}).get("months", {}):
                    bad(f"courts: case index {f.name} sends {no} to {slug} {ym}, which does not exist"); break

def check_calendar():
    """The BS<->AD table in app.js: shape, known dates, and the courts' own hearing dates (no court
    sits at weekends, so a wrong month length shows up as hearings on Saturdays)."""
    import collections, datetime, glob
    js = (DOCS / "app.js").read_text(encoding="utf-8")
    m = re.search(r"BS_FIRST = (\d{4}), BS_LAST = (\d{4}).*?BS_MONTHS = '([0-3]+)'", js, re.S)
    if not m: bad("calendar: BS_MONTHS table not found in app.js"); return
    first, last, enc = int(m.group(1)), int(m.group(2)), m.group(3)
    if len(enc) != (last - first + 1) * 12: bad(f"calendar: table has {len(enc)} months, expected {(last - first + 1) * 12}"); return
    L = {y: [29 + int(c) for c in enc[(y - first) * 12:(y - first + 1) * 12]] for y in range(first, last + 1)}
    for y, ms in L.items():
        if not 364 <= sum(ms) <= 367: bad(f"calendar: {y} BS has {sum(ms)} days")
    epoch = datetime.date(1943, 4, 14)
    def to_ad(y, mo, d):
        if not (first <= y <= last and 1 <= mo <= 12 and 1 <= d <= L[y][mo - 1]): return None
        return epoch + datetime.timedelta(days=sum(sum(L[k]) for k in range(first, y)) + sum(L[y][:mo - 1]) + d - 1)
    known = {(2000, 1, 1): "1943-04-14", (2072, 6, 3): "2015-09-20", (2075, 5, 1): "2018-08-17",
             (2072, 1, 12): "2015-04-25", (2076, 10, 1): "2020-01-15", (2080, 1, 1): "2023-04-14",
             (2081, 1, 1): "2024-04-13", (2082, 1, 1): "2025-04-14", (2083, 1, 1): "2026-04-14", (2083, 8, 28): "2026-12-14"}
    for bs, ad in known.items():
        got = to_ad(*bs)
        if not got or got.isoformat() != ad: bad(f"calendar: {'/'.join(map(str, bs))} BS gives {got}, expected {ad}")
    dates = collections.Counter()
    for f in glob.glob(str(DOCS / "courts" / "m" / "*" / "*.json")):
        for r in json.loads(pathlib.Path(f).read_text(encoding="utf-8"))["r"]: dates[r[1]] += 1
    sc = DOCS / "sc" / "index.json"
    if sc.exists():
        for it in json.loads(sc.read_text(encoding="utf-8"))["items"]: dates[str(it[3])] += 1
    per = collections.defaultdict(lambda: [0, 0, 0])   # dates, Saturdays, impossible days
    for k, n in dates.items():
        if not re.fullmatch(r"\d{8}", k): continue
        y, mo, d = int(k[:4]), int(k[4:6]), int(k[6:])
        if y < 2078 or y > last: continue
        per[y][0] += n
        ad = to_ad(y, mo, d)
        if ad is None: per[y][2] += n
        elif ad.weekday() == 5: per[y][1] += n
    for y, (n, sat, imp) in sorted(per.items()):
        if n >= 1000 and (sat > n * 0.005 or imp > n * 0.002):
            bad(f"calendar: {y} BS puts {sat} of {n} hearings on a Saturday and {imp} on days the table says don't exist")
    print(f"calendar: {len(L)} years, {sum(v[0] for v in per.values()):,} hearing dates checked")

def check_rest():
    for f in sorted((ROOT / "tools").glob("*.py")):
        try: compile(f.read_text(encoding="utf-8"), str(f), "exec")
        except SyntaxError as e: bad(f"{f.relative_to(ROOT)}: {e}")
    kb = load(DOCS / "kb.json")
    if kb:
        ids = [e.get("id") for e in kb["entries"]]
        if len(ids) != len(set(ids)): bad("kb.json: duplicate entry ids")
        for e in kb["entries"]:
            if not e.get("id") or not e.get("title") or not e.get("summary"): bad(f"kb.json: entry {e.get('id')!r} lacks an id, title or summary"); break
    nkp = load(DOCS / "nkp" / "index.json")
    if nkp and nkp["meta"]["count"] != len(nkp["items"]): bad(f"nkp: meta.count {nkp['meta']['count']} but {len(nkp['items'])} items")
    bul = load(DOCS / "bul" / "index.json"); bm = load(DOCS / "bul" / "meta.json")
    if bul and bm and not (bm["count"] == bul["meta"]["count"] == len(bul["items"])):
        bad(f"bulletin: meta.json says {bm['count']}, index says {bul['meta']['count']}, index has {len(bul['items'])} rows")
    sc = load(DOCS / "sc" / "meta.json")
    if sc is not None and not sc.get("count"): bad("sc/meta.json: no count")
    lib = load(DOCS / "library.json")
    if lib and lib["meta"]["count"] != len(lib["items"]): bad(f"library: meta.count {lib['meta']['count']} but {len(lib['items'])} items")
    load(DOCS / "updates.json"); load(DOCS / "profile.json")
    html = (DOCS / "index.html").read_text(encoding="utf-8")
    for ref in re.findall(r'\s(?:src|href)="((?!https?:|#|mailto:)[^"?]+)', html):
        if not (DOCS / ref).exists(): bad(f"index.html links to {ref}, which does not exist")
    js = (DOCS / "app.js").read_text(encoding="utf-8")
    for el in sorted(set(re.findall(r"\$\('([A-Za-z]+)'\)", js))):
        if f'id="{el}"' not in html and f"id=\"{el}\"" not in js and f"id='{el}'" not in js:
            bad(f"app.js uses #{el}, which index.html does not define")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--courts", action="store_true", help="only check the court layer")
    a = ap.parse_args()
    check_courts()
    if not a.courts: check_calendar(); check_rest()
    for p in problems: print("PROBLEM:", p)
    print(f"{len(problems)} problem(s)")
    sys.exit(1 if problems else 0)

if __name__ == "__main__":
    main()
