#!/usr/bin/env python3
"""Harvest the Nepal Law Commission's document pages (lawcommission.gov.np/content/<id>/).

Each existing page is one document: an act, regulation, ordinance, order, policy, treaty,
historical document or notice. This walks an id range, keeps the title, the published date shown
on the page and the official file links, and writes data/lawcommission.jsonl. Resumable.

    python3 -I tools/harvest_lawcommission.py --start 10500 --end 13800
"""
import argparse, html, json, pathlib, re, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "lawcommission.jsonl"
UA = {"User-Agent": "nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)"}
KIND = [("संविधान", "constitution"), ("अध्यादेश", "ordinance"), ("नियमावली", "regulation"), ("नियमहरु", "regulation"), ("नियमहरू", "regulation"), ("निर्देशिका", "directive"), ("कार्यविधि", "procedure"),
        ("आदेश", "order"), ("नीति", "policy"), ("सन्धि", "treaty"), ("सम्झौता", "treaty"), ("ऐन", "act"), ("संहिता", "code"), ("सूचना", "notice")]

def fetch(i):
    try:
        with urllib.request.urlopen(urllib.request.Request(f"https://lawcommission.gov.np/content/{i}/", headers=UA), timeout=40) as r:
            return r.status, r.read().decode("utf-8", "replace"), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, "", ""
    except Exception:
        return 0, "", ""

def parse(i, h, url):
    t = re.search(r"<title>(.*?)</title>", h, re.S)
    title = html.unescape(re.sub(r"\s+", " ", t.group(1))).replace("| Nepal Law Commission", "").strip() if t else ""
    if not title or title.startswith("Error"): return None
    body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", h, flags=re.S)
    files = sorted(set(re.findall(r'href="(https?://[^"]+\.(?:pdf|PDF|docx?))"', body)))
    date = re.search(r"([०-९\d]{1,2}\s+(?:बैशाख|वैशाख|जेठ|असार|साउन|श्रावण|भदौ|असोज|कात्तिक|कार्तिक|मंसिर|पुस|पौष|माघ|फागुन|चैत|चैत्र),?\s*[०-९\d]{4})", body)
    kind = next((k for w, k in KIND if w in title), "document")
    return {"id": i, "title": title, "kind": kind, "published": date.group(1) if date else None, "files": files[:4], "url": url or f"https://lawcommission.gov.np/content/{i}/"}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--start", type=int, default=10500); ap.add_argument("--end", type=int, default=13800); ap.add_argument("--workers", type=int, default=3)
    a = ap.parse_args()
    done = set()
    if OUT.exists():
        for l in OUT.read_text(encoding="utf-8").splitlines():
            try: done.add(json.loads(l)["id"])
            except Exception: pass
    todo = [i for i in range(a.start, a.end + 1) if i not in done]
    print(f"{len(done)} done; {len(todo)} to fetch", flush=True)
    found = 0
    with ThreadPoolExecutor(max_workers=a.workers) as ex, OUT.open("a", encoding="utf-8") as fh:
        futs = {ex.submit(lambda i: (time.sleep(0.2), i, *fetch(i))[1:], i): i for i in todo}
        for n, f in enumerate(as_completed(futs), 1):
            i, code, h, url = f.result()
            rec = parse(i, h, url) if code == 200 else None
            fh.write(json.dumps(rec if rec else {"id": i, "missing": True, "code": code}, ensure_ascii=False) + "\n")
            found += 1 if rec else 0
            if n % 300 == 0 or n == len(todo): print(f"{n}/{len(todo)} found={found}", flush=True)
    print("done", found)

if __name__ == "__main__":
    main()
