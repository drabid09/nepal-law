#!/usr/bin/env python3
"""Collect every *decided* case from the public daily cause lists of Nepal's courts.

Each court site (supremecourt.gov.np/court/<slug>/) publishes, for any hearing date, a cause list
(bench_list) with per-bench counts, and per bench a detail table (cause_list_detail) of every case
heard: branch, registration date, subject, case number, parties, remarks and status. Rows whose
status is फैसला (decided) are kept, with the outcome the court recorded (e.g. "शुरु सदर", "रिट खारेज").

Output, per court: data/courts/<slug>/<BS year>-<month>.jsonl.gz (appended; one file per month so
updates only touch the current month), progress in
data/courts/<slug>/done.txt (one hearing date per line). Resumable and polite: one court at a time
per process, a pause between requests, an honest User-Agent, and a time budget so a CI job can stop
cleanly and pick up next run.

    python3 -I tools/harvest_causelists.py --courts patanhc --from 2082/01 --to 2083/08 --max-minutes 300
"""
import argparse, gzip, html, json, pathlib, re, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "courts"
UA = {"User-Agent": "nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)"}
BASE = "https://supremecourt.gov.np/court/%s/"
DEV = str.maketrans("०१२३४५६७८९", "0123456789")
HIGH = "baglunghc biratnagarhc birganjhc butwalhc dhankutahc dipayalhc hetaudahc illamhc janakpurhc jumlahc mahendranagarhc nepalgunjhc okhaldhungahc patanhc pokharahc rajbirajhc surkhethc tulsipurhc".split()
DISTRICT = "achhamdc argakhanchidc baglungdc baitadidc bajhangdc bajuradc bankedc baradc bardiyadc bhaktapurdc bhojpurdc chitwandc dadeldhuradc dailekhdc dangdc darchuladc dhadhingdc dhankutadc dhanusadc dolakhadc dolpadc dotidc gorkhadc gulmidc humladc ilamdc jajarkotdc jhapadc jumladc kailalidc kalikotdc kanchanpurdc kapilbastudc kaskidc kathmandudc kavrepalanchowkdc khotangdc lalitpurdc lamjungdc mahottaridc makwanpurdc manangdc morangdc mugudc mustangdc myagdidc nawalparasidc nawalpurdc nuwakotdc okhaldhungadc palpadc panchthardc parbatdc parsadc pyuthandc ramechapdc rasuwadc rautahatdc rolpadc rukumdc rukumkotdc rupandehidc salyandc sankhuwasabhadc saptaridc sarlahidc sindhulidc sindhupalchowkdc sirahadc solukhumbudc sunsaridc surkhetdc syangjyadc tanahundc taplejungdc therathumdc udayapurdc".split()
PAUSE = 0.8
GIVE_UP = 12   # consecutive hearing days that fail: the court's list is down, stop and try next run

class ServerError(Exception):
    """The court site answered with its own error page (HTTP 500): the list is not available."""

def get(url, data=None, tries=4):
    """Fetch a page. Returns None after repeated network trouble (timeouts, 502/503/504), and raises
    ServerError at once when the site answers HTTP 500, which it does for every District Court
    cause list: retrying that only burns hours."""
    body = urllib.parse.urlencode(data).encode() if data else None
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=UA), timeout=90) as r:
                out = r.read().decode("utf-8", "replace")
            time.sleep(PAUSE)
            return out
        except urllib.error.HTTPError as e:
            if e.code == 500 and i >= 1: raise ServerError(url)
            time.sleep(5 * (i + 1))
        except Exception:
            time.sleep(5 * (i + 1))
    return None

def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()

def benches(court, date):
    h = get(BASE % court + "bench_list?" + urllib.parse.urlencode({"pesi_date": date}))
    if h is None: return None
    h = re.sub(r"<!--.*?-->", "", h, flags=re.S)
    out = []
    for attrs, row in re.findall(r"<tr([^>]*)>(.*?)</tr>", h, re.S):
        row = attrs + row
        m = re.search(r"send_data\('(\d+)',\s*'([^']*)',\s*'(\d+)'\)", row)
        if not m: continue
        cells = [text(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        cells = [c for c in cells if c != ""]
        nums = [c.translate(DEV) for c in cells if re.fullmatch(r"[०-९0-9]+", c)]
        judges = " | ".join(c for c in cells if "न्या" in c)
        decided = int(nums[2]) if len(nums) >= 3 else 1   # columns: bench no, पेसी, फैसला, ...
        out.append({"bench_id": m.group(1), "bench_no": m.group(2), "hdate": m.group(3), "judges": judges, "decided": decided})
    return out

def decided_rows(court, b):
    h = get(BASE % court + "cause_list_detail", {"bench_id": b["bench_id"], "bench_no": b["bench_no"], "hearing_date": b["hdate"]})
    if h is None: return None
    h = re.sub(r"<script.*?</script>|<!--.*?-->", "", h, flags=re.S)
    out, last = [], {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", h, re.S):
        cells = [text(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        if len(cells) < 8 or not re.search(r"\d{3}-[A-Z]{2}-\d{3,4}", " ".join(cells)): continue
        i = next(k for k, c in enumerate(cells) if re.search(r"\d{3}-[A-Z]{2}-\d{3,4}", c))
        status = " ".join(cells[i + 3:])
        if "फैसला" not in status: continue
        outcome = re.findall(r"\(([^)]+)\)", status)
        sn = cells[0] if re.fullmatch(r"[०-९0-9]*", cells[0]) else ""
        parties = cells[i + 1].split("||")
        out.append({
            "court": court, "hearing_date": b["hdate"], "bench_no": b["bench_no"].translate(DEV), "judges": b["judges"],
            "branch": cells[i - 3] if i >= 3 else "", "reg_date": cells[i - 2] if i >= 2 else "",
            "subject": cells[i - 1], "case_no": re.search(r"\d{3}-[A-Z]{2}-\d{3,4}", cells[i]).group(0),
            "track": (re.search(r"\(([^)]+)\)", cells[i]) or [None, ""])[1].strip(),
            "plaintiff": parties[0].strip(), "defendant": parties[1].strip() if len(parties) > 1 else "",
            "remarks": cells[i + 3] if len(cells) > i + 3 and "फैसला" not in cells[i + 3] else "",
            "outcome": outcome[-1].strip() if outcome else "",
        })
    return out

def migrate(folder):
    """Older runs wrote one file per year; split those into month files."""
    for f in sorted(folder.glob("[0-9][0-9][0-9][0-9].jsonl.gz")):
        by = {}
        for line in gzip.open(f, "rt", encoding="utf-8"):
            try: r = json.loads(line)
            except Exception: continue
            by.setdefault(r["hearing_date"][:4] + "-" + r["hearing_date"][4:6], []).append(line)
        for ym, lines in by.items():
            with gzip.open(folder / ("%s.jsonl.gz" % ym), "at", encoding="utf-8") as g: g.writelines(lines)
        f.unlink()

def month_file(folder, d):
    return folder / ("%s-%s.jsonl.gz" % (d[:4], d[5:7]))

_recent = {}
def recent_seen(folder, d):
    key = (folder, d[:7])
    if key not in _recent:
        seen = set(); f = month_file(folder, d)
        if f.exists():
            for line in gzip.open(f, "rt", encoding="utf-8"):
                try: r = json.loads(line); seen.add((r["case_no"], r["hearing_date"]))
                except Exception: pass
        _recent[key] = seen
    return _recent[key]

def dates(frm, to):
    y, m = map(int, frm.split("/")); y2, m2 = map(int, to.split("/"))
    while (y, m) <= (y2, m2):
        for d in range(1, 33): yield "%04d/%02d/%02d" % (y, m, d)
        m += 1
        if m > 12: y, m = y + 1, 1

def today_bs(court):
    """The court site pre-fills its cause-list form with today's BS date."""
    h = get(BASE % court) or ""
    m = re.search(r"name=\"pesi_date\"[^>]*placeholder='(\d{4}/\d{2}/\d{2})'", h) or re.search(r"value='(\d{4}/\d{2}/\d{2})'", h)
    return m.group(1) if m else None

def ordinal(d):
    y, m, dd = map(int, d.split("/")); return y * 400 + m * 32 + dd

def run(court, frm, to, deadline, newest_first):
    folder = OUT / court; folder.mkdir(parents=True, exist_ok=True)
    migrate(folder)
    done_f = folder / "done.txt"
    done = set(done_f.read_text().split()) if done_f.exists() else set()
    today = today_bs(court)
    if not today: return 0, True
    t_ord = ordinal(today)
    ds = [d for d in dates(frm, to) if d not in done and ordinal(d) <= t_ord]
    if newest_first: ds.reverse()
    n_rows, failed = 0, 0
    for d in ds:
        if time.time() > deadline: return n_rows, False
        if failed >= GIVE_UP:
            print(f"{court}: cause list unavailable ({failed} days in a row failed); will retry next run", flush=True)
            break
        try:
            bl = benches(court, d)
            if bl is None: failed += 1; continue            # network trouble: leave undone, retry next run
            rows, ok = [], True
            for b in bl:
                if b["decided"] <= 0: continue
                r = decided_rows(court, b)
                if r is None: ok = False; break
                rows.extend(r)
        except ServerError:
            failed += 1; continue
        if not ok: failed += 1; continue
        failed = 0
        if rows:
            if ordinal(d) >= t_ord - 10:   # avoid duplicates when a recent day is revisited
                rows = [r for r in rows if (r["case_no"], r["hearing_date"]) not in recent_seen(folder, d)]
            with gzip.open(month_file(folder, d), "at", encoding="utf-8") as f:
                for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
        if ordinal(d) < t_ord - 10:   # recent days: results are still being entered, revisit later
            with open(done_f, "a") as f: f.write(d + "\n")
        n_rows += len(rows)
    return n_rows, True

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--courts", default="hc", help="comma list of slugs, or 'hc' for all High Courts")
    ap.add_argument("--from", dest="frm", default="2078/01")
    ap.add_argument("--to", default="2083/12")
    ap.add_argument("--max-minutes", type=float, default=330)
    ap.add_argument("--pause", type=float, default=0.8)
    ap.add_argument("--oldest-first", action="store_true")
    a = ap.parse_args()
    global PAUSE; PAUSE = a.pause
    courts = HIGH + ["specialcourt"] + DISTRICT if a.courts == "all" else HIGH + ["specialcourt"] if a.courts == "hc" else DISTRICT if a.courts == "dc" else a.courts.split(",")
    deadline = time.time() + a.max_minutes * 60
    for c in courts:
        n, finished = run(c, a.frm, a.to, deadline, not a.oldest_first)
        print(f"{c}: +{n} decided cases{'' if finished else ' (time budget reached)'}", flush=True)
        if not finished: break

if __name__ == "__main__":
    main()
