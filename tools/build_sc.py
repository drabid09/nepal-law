#!/usr/bin/env python3
"""Build docs/sc/ from the harvested Supreme Court upload register (data/sc/uploads-*.jsonl).

  docs/sc/index.json  compact rows for search: [case_no, case_id, reg_date, decision_date,
                      plaintiff, defendant, has_word, has_pdf]
  docs/sc/meta.json   counts only, so the home page can show totals without the big file

One row per (case_no, decision date). Re-uploads keep the record with the most links.
"""
import datetime, glob, json, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "sc"

def main():
    best = {}
    for f in sorted(glob.glob(str(ROOT / "data" / "sc" / "uploads-*.jsonl"))):
        for line in open(f, encoding="utf-8"):
            if not line.strip(): continue
            r = json.loads(line)
            if not r.get("case_no") or not r.get("case_id"): continue
            key = (r["case_no"], r["decision_date_bs"])
            score = (1 if r.get("word_url") else 0) + (1 if r.get("pdf_url") else 0)
            if key not in best or score > best[key][0]: best[key] = (score, r)
    rows = []
    for (no, dec), (_, r) in best.items():
        rows.append([no, r["case_id"], r["reg_date_bs"], dec, r.get("plaintiff", ""), r.get("defendant", ""), 1 if r.get("word_url") else 0, 1 if r.get("pdf_url") else 0])
    rows.sort(key=lambda x: (x[3], x[0]), reverse=True)
    years = sorted({x[3][:4] for x in rows if len(x[3]) == 8})
    types = collections.Counter(x[0].split("-")[1] if x[0].count("-") == 2 else "?" for x in rows)
    meta = {"built": datetime.date.today().isoformat(), "count": len(rows), "years": years, "type_codes": dict(types.most_common()), "source": "https://supremecourt.gov.np/web/faisalaUploadReport"}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "index.json").write_text(json.dumps({"meta": meta, "items": rows}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    print(f"sc index: {len(rows)} judgments, decision years {years[0] if years else '-'}..{years[-1] if years else '-'}, {(OUT / 'index.json').stat().st_size / 1e6:.1f} MB; types {dict(types.most_common(8))}")

if __name__ == "__main__":
    main()
