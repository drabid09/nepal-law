#!/usr/bin/env python3
"""Turn the harvested NKP decisions (data/nkp/*.jsonl) into what the site loads:

  docs/nkp/index.json   compact array of every decision for client-side search
  docs/nkp/y<BS>.json   full records per Bikram Sambat year, fetched on demand

Decision numbers are the stable key (nkp-<no>). Duplicate numbers keep the lowest page id.
"""
import json, pathlib, re, datetime, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "data" / "nkp", ROOT / "docs" / "nkp"
TYPE = {"CR": "criminal", "CI": "civil", "WO": "writ", "WS": "writ", "WF": "writ", "WH": "writ", "WC": "writ", "WA": "writ", "RB": "review", "RC": "review", "RE": "review", "NF": "review", "FN": "review", "DP": "review", "RI": "writ", "MS": "other", "RV": "review"}

def ad_year(bs, month_no):
    if not bs: return None
    return bs - 56 if (month_no or 0) >= 9 else bs - 57

def case_type(rec):
    for c in rec.get("case_nos") or []:
        m = re.search(r"[-–]([A-Za-z]{2})[-–]", c)
        if m and m.group(1).upper() in TYPE: return TYPE[m.group(1).upper()]
    s = rec.get("subject", "")
    if re.search(r"उत्प्रेषण|परमादेश|प्रतिषेध|बन्दीप्रत्यक्षीकरण|अधिकारपृच्छा|रिट", s): return "writ"
    if re.search(r"ज्यान|करणी|चोरी|ठगी|कीर्ते|किर्ते|लागु|औषध|भ्रष्टाचार|बेचबिखन|डाँका|हातहतियार|अपहरण|घुस|सुन|तस्करी|शुद्धीकरण|यातना|जालसाजी|कुटपिट|बहुविवाह|आगो|वन", s): return "criminal"
    if re.search(r"अंश|जग्गा|लिखत|बकस|मोही|दर्ता|हक|मानाचामल|सम्बन्ध|विच्छेद|लेनदेन|करार|बन्धकी|घर|खिचोला|भाडा|नाता", s): return "civil"
    return "other"

def main():
    recs = {}
    for f in sorted(SRC.glob("decisions-*.jsonl")):
        for line in f.read_text(encoding="utf-8").splitlines():
            try: r = json.loads(line)
            except Exception: continue
            if r.get("missing") or not r.get("no"): continue
            if r["no"] not in recs or r["id"] < recs[r["no"]]["id"]: recs[r["no"]] = r
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("y*.json"): old.unlink()
    index, shards = [], collections.defaultdict(dict)
    by_year, by_type = collections.Counter(), collections.Counter()
    for no in sorted(recs):
        r = recs[no]
        bs = r.get("bs_year"); t = case_type(r)
        head = " ".join(r.get("headnotes") or [])
        snippet = re.sub(r"\s+", " ", head)[:150]
        ad = ad_year(bs, r.get("month_no"))
        index.append([no, r["id"], r.get("subject", ""), bs, ad, r.get("date_bs"), t, (r.get("bench") or "").replace("सर्वोच्च अदालत", "").strip(" ,"), snippet])
        shards[bs or 0][str(no)] = {k: v for k, v in r.items() if k not in ("views",)}
        shards[bs or 0][str(no)]["type"] = t; shards[bs or 0][str(no)]["ad_year"] = ad
        by_year[bs] += 1; by_type[t] += 1
    for bs, d in shards.items():
        (OUT / f"y{bs}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    meta = {"built": datetime.date.today().isoformat(), "count": len(index), "fields": ["no", "page_id", "subject", "bs_year", "ad_year", "date_bs", "type", "bench", "snippet"], "by_type": dict(by_type), "years": sorted(k for k in by_year if k), "source": "https://nkp.gov.np/"}
    (OUT / "index.json").write_text(json.dumps({"meta": meta, "items": index}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size = (OUT / "index.json").stat().st_size
    print(f"nkp index: {len(index)} decisions, {len(shards)} year shards, index {size/1e6:.1f} MB; types {dict(by_type)}")

if __name__ == "__main__":
    main()
