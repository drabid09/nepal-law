#!/usr/bin/env python3
"""Build the site layer for decided cases harvested from court cause lists (data/courts/).

  docs/courts/meta.json          counts per court and year, court names
  docs/courts/<slug>-<year>.json compact rows, fetched on demand by the Cases tab
  docs/courts/caseidx.json       case number -> [[slug, year], ...] for chat look-ups
  docs/courts/subjects.json      per subject: total, outcomes, courts (for chat answers)

Row: [case_no, decided (YYYYMMDD), subject, plaintiff, defendant, outcome, judges, reg_date, branch, remarks]
"""
import collections, datetime, gzip, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "data" / "courts", ROOT / "docs" / "courts"
NAMES = {
    "baglunghc": "उच्च अदालत बागलुङ", "biratnagarhc": "उच्च अदालत विराटनगर", "birganjhc": "उच्च अदालत वीरगञ्ज",
    "butwalhc": "उच्च अदालत बुटवल", "dhankutahc": "उच्च अदालत धनकुटा", "dipayalhc": "उच्च अदालत दिपायल",
    "hetaudahc": "उच्च अदालत हेटौंडा", "illamhc": "उच्च अदालत इलाम", "janakpurhc": "उच्च अदालत जनकपुर",
    "jumlahc": "उच्च अदालत जुम्ला", "mahendranagarhc": "उच्च अदालत महेन्द्रनगर", "nepalgunjhc": "उच्च अदालत नेपालगञ्ज",
    "okhaldhungahc": "उच्च अदालत ओखलढुङ्गा", "patanhc": "उच्च अदालत पाटन", "pokharahc": "उच्च अदालत पोखरा",
    "rajbirajhc": "उच्च अदालत राजविराज", "surkhethc": "उच्च अदालत सुर्खेत", "tulsipurhc": "उच्च अदालत तुलसीपुर",
    "specialcourt": "विशेष अदालत",
}
EN = {k: (k[:-2].capitalize() + " High Court") if k.endswith("hc") else (k[:-2].capitalize() + " District Court") if k.endswith("dc") else "Special Court" for k in NAMES}

def name(slug):
    if slug in NAMES: return NAMES[slug], EN[slug]
    base = slug[:-2].capitalize()
    return "जिल्ला अदालत " + base, base + " District Court"

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"): old.unlink()
    meta = {"built": datetime.date.today().isoformat(), "count": 0, "courts": {},
            "fields": ["case_no", "decided", "subject", "plaintiff", "defendant", "outcome", "judges", "reg_date", "branch", "remarks"],
            "source": "Public daily cause lists of each court on supremecourt.gov.np/court/<court>/"}
    caseidx = collections.defaultdict(list)
    subj = collections.defaultdict(lambda: {"n": 0, "out": collections.Counter(), "courts": collections.Counter()})
    if not SRC.exists():
        (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False)); return
    for folder in sorted(p for p in SRC.iterdir() if p.is_dir()):
        slug = folder.name; ne, en = name(slug); years = {}
        for f in sorted(folder.glob("*.jsonl.gz")):
            seen, rows = set(), []
            for line in gzip.open(f, "rt", encoding="utf-8"):
                try: r = json.loads(line)
                except Exception: continue
                key = (r["case_no"], r["hearing_date"])
                if key in seen: continue
                seen.add(key)
                rows.append([r["case_no"], r["hearing_date"], r["subject"], r["plaintiff"], r["defendant"], r["outcome"],
                             r["judges"], r.get("reg_date", ""), r.get("branch", ""), r.get("remarks", "")])
            rows.sort(key=lambda x: x[1], reverse=True)
            y = f.name[:4]
            (OUT / f"{slug}-{y}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            years[y] = len(rows); meta["count"] += len(rows)
            for r in rows:
                if [slug, y] not in caseidx[r[0]]: caseidx[r[0]].append([slug, y])
                s = subj[r[2]]; s["n"] += 1; s["courts"][slug] += 1
                if r[5]: s["out"][r[5]] += 1
        if years: meta["courts"][slug] = {"name": ne, "en": en, "count": sum(years.values()), "years": years}
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    (OUT / "caseidx.json").write_text(json.dumps(caseidx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    top = {k: {"n": v["n"], "out": v["out"].most_common(6), "courts": v["courts"].most_common(4)} for k, v in subj.items() if v["n"] >= 3}
    (OUT / "subjects.json").write_text(json.dumps(top, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"courts layer: {meta['count']} decided cases from {len(meta['courts'])} courts; {len(top)} subjects")

if __name__ == "__main__":
    main()
