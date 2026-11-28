#!/usr/bin/env python3
"""Build docs/library.json: laws and official publications, searchable by title.

Sources (all public listings, titles and official links only; files are not downloaded):
  data/lawcommission.jsonl           acts, regulations, ordinances, orders, treaties (lawcommission.gov.np)
  data/sc/important-decisions.json   the Supreme Court's "important decisions" list
  data/nkp/bulletins.json            Supreme Court Bulletin issues listed on nkp.gov.np

Rows: [kind, title, meta, page_url, file_url, note]
"""
import json, pathlib, re, datetime, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
rows = []
lc = ROOT / "data" / "lawcommission.jsonl"
if lc.exists():
    seen = set()
    for l in lc.read_text(encoding="utf-8").splitlines():
        try: r = json.loads(l)
        except Exception: continue
        if r.get("missing") or r["title"] in seen: continue
        seen.add(r["title"])
        if r["kind"] == "notice" or re.search(r"सूचना|बोलपत्र|दरभाउ|शिलबन्दी|माग फाराम|नतिजा|अन्तर्वार्ता", r["title"]): continue
        slug = re.sub(r"[-_/]+", " ", r["url"].rstrip("/").split("/")[-1])
        rows.append([r["kind"], r["title"], r.get("published") or "", r["url"], (r.get("files") or [""])[0], slug])
imp = ROOT / "data" / "sc" / "important-decisions.json"
if imp.exists():
    for r in json.loads(imp.read_text(encoding="utf-8")):
        if not re.search(r"फैसला|मुद्दा|आदेश", r["title"]) or len(r["title"]) > 400: continue
        rows.append(["important decision", r["title"], "Supreme Court", "https://supremecourt.gov.np/web/supimpdecisions", r["url"], r.get("note", "")])
bul = ROOT / "data" / "nkp" / "bulletins.json"
if bul.exists():
    for r in json.loads(bul.read_text(encoding="utf-8")):
        rows.append(["bulletin", f"सर्वोच्च अदालत बुलेटिन, वर्ष {r['volume']}, अंक {r['issue']} (पूर्णांक {r['serial']})", f"{r['month']} {r['year']}", "https://nkp.gov.np/bulletin", r["url"], "Supreme Court Bulletin"])
out = ROOT / "docs" / "library.json"
meta = {"built": datetime.date.today().isoformat(), "count": len(rows), "kinds": dict(collections.Counter(r[0] for r in rows).most_common())}
out.write_text(json.dumps({"meta": meta, "items": rows}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"library: {len(rows)} items {meta['kinds']}")
