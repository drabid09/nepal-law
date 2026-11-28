#!/usr/bin/env python3
"""Harvest the Supreme Court of Nepal's public judgment upload report.

https://supremecourt.gov.np/web/faisalaUploadReport lists, for any upload date (Bikram Sambat),
every Supreme Court judgment whose full text was uploaded that day: case number, registration date,
plaintiffs, defendants, decision date, and official links to the Word and PDF text. The report
starts in 2078 BS. This script walks every BS date in a range, parses the rows, and appends one JSON
object per judgment to data/sc/uploads-<BS year>.jsonl. It is resumable (dates already done are
listed in data/sc/done-dates.txt) and polite (a few workers, short pauses, honest User-Agent).

It stores the links but does not fetch the judgment files: the court's firewall rejects automated
requests for those, and the links open normally for a person in a browser.

    python3 -I tools/harvest_sc_uploads.py --from 2078 --to 2083 --workers 3
"""
import argparse, html, json, pathlib, re, threading, time, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "sc"
UA = {"User-Agent": "nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)"}
URL = "https://supremecourt.gov.np/web/index.php/faisalaUploadReport?"

def fetch(date, tries=3):
    url = URL + urllib.parse.urlencode({"upload_date": date, "submit": "Search"})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read().decode("utf-8", "replace")
        except Exception:
            time.sleep(2 * (i + 1))
    return None

def text(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

def parse(h, upload_date):
    m = re.search(r'total-record-count">\s*(\d+)', h)
    total = int(m.group(1)) if m else None
    h = re.sub(r"<script.*?</script>|<!--.*?-->", " ", h, flags=re.S)
    out = []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", h, re.S):
        if 'class="case-number"' not in row: continue
        cells = re.findall(r"<td[^>]*>(.*?)</td>\s*(?=<td|$)", row, re.S)
        flat = [text(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        if len(flat) < 6: continue
        word = re.search(r'href="([^"]*viewWord\.php\?case_id=(\d+)&(?:amp;)?hearing_date=(\d+))"', row)
        pdf = re.search(r'href="([^"]*viewpdf\.php\?case_id=(\d+)&(?:amp;)?hearing_date=(\d+))"', row)
        cid = (word or pdf).group(2) if (word or pdf) else None
        out.append({
            "case_no": flat[1], "case_id": int(cid) if cid else None,
            "reg_date_bs": flat[2], "plaintiff": flat[3], "defendant": flat[4], "decision_date_bs": flat[5],
            "upload_date_bs": upload_date.replace("/", ""),
            "word_url": html.unescape(word.group(1)) if word else None,
            "pdf_url": html.unescape(pdf.group(1)) if pdf else None,
        })
    return total, out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="y0", type=int, default=2078); ap.add_argument("--to", dest="y1", type=int, default=2083)
    ap.add_argument("--until", default=None, help="last BS date to try, e.g. 2083/08/13")
    ap.add_argument("--workers", type=int, default=3); ap.add_argument("--pause", type=float, default=0.25)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    done_file = OUT / "done-dates.txt"
    done = set(done_file.read_text().split()) if done_file.exists() else set()
    dates = [f"{y}/{m:02d}/{d:02d}" for y in range(a.y0, a.y1 + 1) for m in range(1, 13) for d in range(1, 33)]
    if a.until: dates = [d for d in dates if d <= a.until]
    todo = [d for d in dates if d not in done]
    print(f"{len(done)} dates done; {len(todo)} to fetch", flush=True)
    lock = threading.Lock(); stats = {"dates": 0, "rows": 0, "empty": 0, "fail": 0, "mismatch": 0}
    def work(date):
        time.sleep(a.pause)
        h = fetch(date)
        if h is None: return date, None, None
        return (date,) + parse(h, date)
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=a.workers) as ex:
        for n, fut in enumerate(as_completed([ex.submit(work, d) for d in todo]), 1):
            date, total, rows = fut.result()
            with lock:
                if rows is None: stats["fail"] += 1
                else:
                    if rows:
                        with (OUT / f"uploads-{date[:4]}.jsonl").open("a", encoding="utf-8") as fh:
                            for r in rows: fh.write(json.dumps(r, ensure_ascii=False) + "\n")
                    else: stats["empty"] += 1
                    if total is not None and total != len(rows): stats["mismatch"] += 1
                    stats["dates"] += 1; stats["rows"] += len(rows)
                    with done_file.open("a") as fh: fh.write(date + "\n")
            if n % 100 == 0 or n == len(todo):
                print(f"{n}/{len(todo)} {stats} {(time.time() - t0) / 60:.1f} min", flush=True)
    print("done", stats)

if __name__ == "__main__":
    main()
