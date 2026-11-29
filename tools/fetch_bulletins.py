"""Download Supreme Court Bulletin PDFs listed in data/nkp/bulletins.json into
data/bulletins/pdf/ (gitignored). Resumable, polite, identified client."""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
UA = "nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "bulletins", "pdf")
os.makedirs(OUT, exist_ok=True)
items = json.load(open(os.path.join(ROOT, "data", "nkp", "bulletins.json"), encoding="utf-8"))
def get(b):
    url = b["url"].replace("http://", "https://")
    name = url.rsplit("/", 1)[1]
    path = os.path.join(OUT, name)
    if os.path.exists(path) and os.path.getsize(path) > 10000:
        return "skip"
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            data = urllib.request.urlopen(req, timeout=180).read()
            if not data.startswith(b"%PDF"):
                return "notpdf " + name
            open(path + ".part", "wb").write(data)
            os.replace(path + ".part", path)
            time.sleep(1)
            return "ok"
        except Exception as e:
            err = str(e); time.sleep(5 * (attempt + 1))
    return "fail " + name + " " + err
with ThreadPoolExecutor(3) as ex:
    res = list(ex.map(get, items))
from collections import Counter
print(Counter(r.split()[0] for r in res))
for r in res:
    if not r.startswith(("ok", "skip")): print(r)
