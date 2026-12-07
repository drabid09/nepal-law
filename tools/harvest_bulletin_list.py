#!/usr/bin/env python3
"""Refresh data/nkp/bulletins.json from the Supreme Court Bulletin list on nkp.gov.np."""
import json, pathlib, re, sys, time, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "nkp" / "bulletins.json"
UA = "nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)"


def fetch(url, tries=4):
    """nkp.gov.np often drops the connection; try a few times before giving up."""
    for attempt in range(1, tries + 1):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120).read()
        except Exception as e:
            if attempt == tries:
                raise
            print(f"{url}: {e}; retrying in {30 * attempt}s", file=sys.stderr)
            time.sleep(30 * attempt)


html = fetch("https://nkp.gov.np/bulletin").decode("utf-8", "replace")
items = []
for row in re.findall(r"<tr.*?</tr>", html, re.S):
    url = re.findall(r'href="([^"]+\.pdf)"', row)
    cells = [re.sub(r"&nbsp;|\s+", " ", re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<td.*?</td>", row, re.S)]
    if not url or len(cells) < 6: continue
    _, year, month, volume, issue, serial = cells[:6]
    items.append({"year": year, "month": month, "volume": volume, "issue": issue, "serial": serial, "url": url[0]})
old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else []
if len(items) >= len(old):
    OUT.write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"bulletin list: {len(items)} issues (was {len(old)})")
