#!/usr/bin/env python3
"""Harvest published Supreme Court decisions from Nepal Kanoon Patrika (nkp.gov.np).

NKP is the official law report of the Supreme Court of Nepal. Every published decision has a
public page https://nkp.gov.np/full_detail/<id> with the decision number (निर्णय नं.), volume,
bench, judges, parties, headnote(s) (the principle paragraphs ending "(प्रकरण नं.N)"), counsel,
cited precedents, applicable law and the full judgment. This script walks the id range, parses
the metadata and headnotes (not the full judgment, to keep the repo small) and appends one JSON
object per decision to data/nkp/decisions-<block>.jsonl. It is resumable: ids already on disk
are skipped. Standard library only. Be polite: a few workers, short pauses, identify yourself.

    python3 -I tools/harvest_nkp.py --start 1 --end 12000 --workers 4
"""
import argparse, html, json, pathlib, re, sys, time, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "nkp"
UA = {"User-Agent": "Mozilla/5.0 (compatible; nepal-law-harvester/1.0; +https://github.com/drabid09/nepal-law)"}
BLOCK = 1000
DEV = str.maketrans("०१२३४५६७८९", "0123456789")
MONTHS = {"बैशाख": 1, "वैशाख": 1, "जेठ": 2, "जेष्ठ": 2, "असार": 3, "आषाढ": 3, "साउन": 4, "श्रावण": 4, "भदौ": 5, "भाद्र": 5, "असोज": 6, "आश्विन": 6, "कार्तिक": 7, "कात्तिक": 7, "मंसिर": 8, "मार्ग": 8, "पौस": 9, "पुस": 9, "पुष": 9, "माघ": 10, "फागुन": 11, "फाल्गुन": 11, "चैत्र": 12, "चैत": 12}

def fetch(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=45) as r:
                return r.status, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code == 404: return 404, ""
            if i == tries - 1: return e.code, ""
        except Exception:
            if i == tries - 1: return 0, ""
        time.sleep(1.5 * (i + 1))

def clean(s):
    s = re.sub(r"<style.*?</style>|<!--.*?-->|<script.*?</script>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s).replace("‌", "").replace("\xa0", " ")
    return re.sub(r"[ \t\r\f\v]+", " ", s).strip()

def paragraphs(block):
    return [clean(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", block, flags=re.S)]

def parse(pid, h):
    m = re.search(r'<h1 class="post-title"><a href="#">(.*?)</a></h1>', h, re.S)
    if not m: return None
    title = clean(m.group(1))
    tm = re.match(r"निर्णय नं\.?\s*([०-९0-9]+)\s*-\s*(.*)", title)
    rec = {"id": pid, "url": f"https://nkp.gov.np/full_detail/{pid}", "no": int(tm.group(1).translate(DEV)) if tm else None, "subject": (tm.group(2).strip() if tm else title)}
    ed = re.search(r'<div id="edition-info">(.*?)</div>', h, re.S)
    if ed:
        for k, key in (("भाग", "vol"), ("साल", "bs_year"), ("महिना", "month"), ("अंक", "issue")):
            mm = re.search(k + r":\s*<strong>(.*?)</strong>", ed.group(1))
            if mm:
                v = clean(mm.group(1)); rec[key] = int(v.translate(DEV)) if key != "month" and v.translate(DEV).isdigit() else v
    if isinstance(rec.get("month"), str): rec["month_no"] = MONTHS.get(rec["month"].strip())
    dm = re.search(r"फैसला मिति\s*:\s*([०-९0-9/।.\-]+)", h)
    if dm: rec["date_bs"] = dm.group(1).translate(DEV).replace("।", "/").replace(".", "/").strip("/")
    vm = re.search(r'glyphicon-eye-open"[^>]*></i>\s*([०-९0-9]+)', h)
    if vm: rec["views"] = int(vm.group(1).translate(DEV))
    body = re.search(r'<div id="faisala_detail\s*"\s*>(.*?)(?:<!-- start of sidebar -->|<div class="col-md-4|</body>)', h, re.S)
    ps = [p for p in paragraphs(body.group(1) if body else "") if p]
    rec["bench"] = next((p for p in ps[:3] if "इजलास" in p or "अदालत" in p), None)
    rec["judges"] = [re.sub(r"^(माननीय|मा\.)\s*(न्यायाधीश|प्रधान न्यायाधीश)\s*(श्री|श्रीमती|डा\.)?\s*", "", p).strip() for p in ps[:12] if p.startswith(("माननीय", "मा."))]
    rec["case_nos"] = sorted(set(re.findall(r"[०-९0-9]{3,4}[-–][A-Za-z]{2}[-–][०-९0-9]{3,5}", " ".join(ps[:40]))))
    # headnotes: long paragraphs before the counsel block, excluding party lines
    end = next((i for i, p in enumerate(ps) if "तर्फबाट" in p[:60] and ("अधिवक्ता" in p or "न्यायाधिवक्ता" in p)), None)
    if end is None: end = next((i for i, p in enumerate(ps) if p.startswith("अवलम्बित नजिर")), min(len(ps), 60))
    head, refs, parties = [], [], []
    for p in ps[:end]:
        if re.match(r"^\(?प्रकरण नं", p): refs.append(p.strip("()")); continue
        if re.search(r"^(पुनरावेदक|प्रत्यर्थी|निवेदक|विपक्षी|वादी|प्रतिवादी|रिट निवेदक|प्रार्थी)", p) or p == "विरूद्ध" or p == "विरुद्ध":
            parties.append(p); continue
        if len(p) > 140 and not p.startswith(("माननीय", "मा.", "फैसला मिति", "मुद्दा", "सर्वोच्च")): head.append(p)
    rec["parties"] = parties[:12]
    rec["headnotes"] = head[:8]
    rec["headnote_refs"] = refs[:8]
    def section(start_pat, stop_pats):
        out, on = [], False
        for p in ps[:120]:
            if re.match(start_pat, p): on = True; rest = re.sub(start_pat, "", p).strip(" :"); out += [rest] if rest else []; continue
            if on and any(re.match(sp, p) for sp in stop_pats): break
            if on: out.append(p)
        return [x for x in out if x]
    rec["counsel"] = [p for p in ps[:80] if "तर्फबाट" in p[:60] and ("अधिवक्ता" in p or "न्यायाधिवक्ता" in p)][:6]
    rec["precedents"] = section(r"^अवलम्बित नजिर", [r"^सम्बद्ध कानून", r"^सुरू", r"^फैसला$", r"^आदेश$"])[:12]
    rec["laws"] = section(r"^सम्बद्ध कानून", [r"^सुरू", r"^पुनरावेदन तहमा", r"^फैसला$", r"^आदेश$", r"^न्या\."])[:12]
    rec["lower_courts"] = [p for p in ps[:120] if re.search(r"(जिल्ला अदालत|उच्च अदालत|पुनरावेदन अदालत|अञ्चल अदालत)$", p)][:4]
    jstart = next((i for i, p in enumerate(ps) if p in ("फैसला", "आदेश") or p.startswith(("न्या.", "प्र.न्या."))), None)
    if jstart is not None:
        text = " ".join(ps[jstart:])
        rec["judgment_chars"] = len(text)
        rec["excerpt"] = text[:1200]
    return rec

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", type=int, default=1); ap.add_argument("--end", type=int, default=12000)
    ap.add_argument("--workers", type=int, default=4); ap.add_argument("--pause", type=float, default=0.15)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    done = set()
    for f in OUT.glob("decisions-*.jsonl"):
        for line in f.read_text(encoding="utf-8").splitlines():
            try: done.add(json.loads(line)["id"])
            except Exception: pass
    todo = [i for i in range(a.start, a.end + 1) if i not in done]
    print(f"{len(done)} already harvested; {len(todo)} to fetch", flush=True)
    lock = threading.Lock(); stats = {"ok": 0, "missing": 0, "err": 0, "unparsed": 0}
    def work(pid):
        time.sleep(a.pause)
        code, h = fetch(f"https://nkp.gov.np/full_detail/{pid}")
        if code == 404: return pid, "missing", {"id": pid, "missing": True}
        if code != 200: return pid, "err", None
        rec = parse(pid, h)
        if rec is None or rec.get("no") is None: return pid, "unparsed", {"id": pid, "missing": True, "unparsed": code == 200}
        return pid, "ok", rec
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=a.workers) as ex:
        futs = [ex.submit(work, pid) for pid in todo]
        for n, fut in enumerate(as_completed(futs), 1):
            pid, status, rec = fut.result()
            stats[status] += 1
            if rec is not None:
                block = (pid - 1) // BLOCK
                path = OUT / f"decisions-{block*BLOCK+1:05d}-{(block+1)*BLOCK:05d}.jsonl"
                with lock, path.open("a", encoding="utf-8") as fh: fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
            if n % 100 == 0 or n == len(todo):
                el = time.time() - t0
                print(f"{n}/{len(todo)} ok={stats['ok']} missing={stats['missing']} unparsed={stats['unparsed']} err={stats['err']} {el/60:.1f} min, {n/el:.1f}/s", flush=True)
    print("done", stats)

if __name__ == "__main__":
    main()
