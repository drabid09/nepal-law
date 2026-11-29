#!/usr/bin/env python3
"""Turn data/bulletins/decisions.jsonl.gz into what the site loads:

  docs/bul/index.json     compact rows for client-side search
  docs/bul/s<serial>.json full summaries per bulletin issue, fetched on demand

Row: [id, case_no, subject, parties, decided_bs, decided_year, type, serial, snippet]; issue labels in meta.labels
"""
import gzip, json, pathlib, re, datetime, collections, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_nkp import TYPE, case_type

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "data" / "bulletins" / "decisions.jsonl.gz", ROOT / "docs" / "bul"
DEV = str.maketrans("०१२३४५६७८९", "0123456789")

def tidy(t):
    """Small repairs left by legacy-font conversion."""
    t = re.sub(r"त्त([\u093E-\u094C]?)ः", r"क्त\1", t)
    t = re.sub(r"त्र([\u093E-\u094C]?)ः", r"क्र\1", t)
    t = re.sub(r"त्रि([\u093E-\u094C]?)ः", r"क्रि\1", t).replace("त्रःि", "क्रि")
    t = re.sub(r"([\u0915-\u0939])\u093F\u094D([\u0915-\u0939])", "\\1\u094D\\2\u093F", t)
    t = t.replace("ंं", "ं").replace("\ufffd", "")
    # drop smeared running headers (bold overlay) such as "सस सससस ससवव वववव"
    toks, out, run = t.split(" "), [], []
    for w in toks:
        if w and ((len(w) >= 2 and len(set(w)) <= 2) or re.search(r"(.)\1\1|(..)\2\2", w) or re.fullmatch(r"(.{1,4})\1+", w)): run.append(w); continue
        if len(run) < 2: out.extend(run)
        run = []; out.append(w)
    if len(run) < 2: out.extend(run)
    t = " ".join(out)
    t = re.sub(r"\s+([,।])", r"\1", t)
    return re.sub(r"\s+", " ", t).strip()

def main():
    recs, seen = [], set()
    for line in gzip.open(SRC, "rt", encoding="utf-8"):
        r = json.loads(line)
        for k in ("summary", "case_type", "parties", "bench", "decided_bs"): r[k] = tidy(r.get(k) or "")
        key = (r["bulletin"]["serial"], r["case_no"], r["summary"][:80])
        if key in seen or len(r["summary"]) < 60: continue
        seen.add(key); recs.append(r)
    ids = collections.Counter()
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("s*.json"): old.unlink()
    labels = {}
    index, shards, by_year, by_type = [], collections.defaultdict(dict), collections.Counter(), collections.Counter()
    for r in recs:
        ids[r["id"]] += 1
        rid = r["id"] if ids[r["id"]] == 1 else "%s~%d" % (r["id"], ids[r["id"]])
        b = r["bulletin"]; serial = b["serial"].translate(DEV)
        t = case_type({"case_nos": [r["case_no"]], "subject": r["case_type"]})
        dy = r["decided_bs"].translate(DEV)[:4]
        year = int(dy) if dy.isdigit() else int(b["year"].translate(DEV))
        label = "%s %s, अंक %s" % (b["year"], b["month"], b["issue"])
        snippet = r["summary"][:170]
        labels[int(serial)] = label
        index.append([rid, r["case_no"], r["case_type"][:90], r["parties"][:170], r["decided_bs"], year, t, int(serial), snippet[:170]])
        shards[serial][rid] = {k: r[k] for k in ("case_no", "case_type", "parties", "bench", "bench_kind", "decided_bs", "summary", "pdf")} | {"bulletin": b, "type": t}
        by_year[year] += 1; by_type[t] += 1
    for s, d in shards.items():
        (OUT / f"s{s}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    index.sort(key=lambda x: (-x[7], x[0]))
    meta = {"built": datetime.date.today().isoformat(), "count": len(index), "issues": len(shards),
            "fields": ["id", "case_no", "subject", "parties", "decided_bs", "year", "type", "serial", "snippet"], "labels": labels,
            "by_type": dict(by_type), "years": sorted(by_year), "source": "https://supremecourt.gov.np/ (सर्वोच्च अदालत बुलेटिन)"}
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    (OUT / "index.json").write_text(json.dumps({"meta": meta, "items": index}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"bulletin index: {len(index)} decisions from {len(shards)} issues, {(OUT/'index.json').stat().st_size/1e6:.1f} MB; {dict(by_type)}")

if __name__ == "__main__":
    main()
