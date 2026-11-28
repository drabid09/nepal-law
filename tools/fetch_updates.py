#!/usr/bin/env python3
"""Pull recent Nepal legal news from public RSS feeds into docs/updates.json.

Standard library only, so it runs anywhere (GitHub Actions, a laptop). Items are kept when the
title or description mentions a legal keyword. The site merges them into retrieval as 'news'.
"""
import json, re, sys, html, datetime, pathlib, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "updates.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; nepal-law-updater/1.0; +https://github.com/drabid09/nepal-law)"}

FEEDS = [
    ("The Kathmandu Post", "https://kathmandupost.com/rss"),
    ("Onlinekhabar English", "https://english.onlinekhabar.com/feed"),
    ("Nepali Times", "https://www.nepalitimes.com/feed"),
    ("Nepalnews", "https://nepalnews.com/rss"),
    ("Khabarhub", "https://english.khabarhub.com/feed"),
]
GOOGLE_QUERIES = [
    "Nepal Supreme Court verdict", "Nepal Supreme Court writ", "Nepal parliament bill passed",
    "Nepal ordinance law", "Nepal law amendment act", "Nepal constitution amendment",
    "Nepal Law Commission", "Nepal Bar Association", "Nepal High Court ruling", "Nepal cybercrime law",
    "Nepal citizenship act", "Nepal transitional justice commission", "Nepal CIAA corruption case",
]
for q in GOOGLE_QUERIES:
    FEEDS.append(("Google News: " + q, "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q, "hl": "en-NP", "gl": "NP", "ceid": "NP:en"})))

LEGAL = re.compile(r"\b(supreme court|high court|district court|court|verdict|ruling|writ|habeas|mandamus|petition|judge|justice|chief justice|judiciary|bench|lawyer|advocate|bar association|bar council|attorney general|law commission|ordinance|bill|act\b|amendment|constitution|constitutional|legislation|legal|law|laws|statute|penal|civil code|criminal code|muluki|regulation|rules|tribunal|ciaa|commission for the investigation|corruption case|charge sheet|chargesheet|arrested|bail|custody|sentenced|convicted|acquitted|impeach|parliament|house of representatives|national assembly|provincial assembly|citizenship|transitional justice|trc|human rights commission|arbitration|land act|labour act|labor act|tax act|cyber bureau|cybercrime|social media bill|privacy)\b", re.I)
NOISE = re.compile(r"\b(cricket|football|premier league|nba|ipl|film|movie|box office|recipe|horoscope)\b", re.I)

def fetch(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()

def text(el, *names):
    for n in names:
        x = el.find(n)
        if x is not None and (x.text or "").strip():
            return html.unescape(re.sub(r"<[^>]+>", " ", x.text)).strip()
    return ""

def parse_date(s):
    if not s: return None
    try: return parsedate_to_datetime(s).astimezone(datetime.timezone.utc)
    except Exception: pass
    try: return datetime.datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(datetime.timezone.utc)
    except Exception: return None

def items_from(xml_bytes):
    # Some feeds append junk after </rss>; cut there so the parser does not choke.
    end = xml_bytes.rfind(b"</rss>")
    if end != -1: xml_bytes = xml_bytes[:end + 6]
    root = ET.fromstring(xml_bytes)
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    for it in root.iter("item"):
        yield text(it, "title"), text(it, "link"), text(it, "description"), text(it, "pubDate", "{http://purl.org/dc/elements/1.1/}date"), text(it, "source")
    for it in root.findall(".//atom:entry", ns):
        link = it.find("atom:link", ns)
        yield text(it, "atom:title"), (link.get("href") if link is not None else ""), text(it, "atom:summary", "atom:content"), text(it, "atom:updated", "atom:published"), ""

def main():
    seen, out, errors = set(), [], []
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=60)
    for name, url in FEEDS:
        try:
            raw = fetch(url)
        except Exception as e:
            errors.append(f"{name}: {e}"); continue
        try:
            rows = list(items_from(raw))
        except ET.ParseError as e:
            errors.append(f"{name}: parse error {e}"); continue
        for title, link, desc, date, src in rows:
            if not title or not link: continue
            blob = f"{title} {desc}"
            if not LEGAL.search(blob) or NOISE.search(blob): continue
            if name.startswith("Google News") and " - " in title:
                title, src = title.rsplit(" - ", 1)
            key = re.sub(r"\W+", " ", title.lower()).strip()
            if key in seen: continue
            seen.add(key)
            dt = parse_date(date)
            if dt and dt < cutoff: continue
            out.append({"title": title.strip(), "url": link.strip(), "source": (src or name).strip(),
                        "published": dt.date().isoformat() if dt else None, "summary": desc[:400].strip()})
    out.sort(key=lambda x: x["published"] or "0000-00-00", reverse=True)
    out = out[:80]
    payload = {"generated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "count": len(out), "feeds": len(FEEDS), "errors": errors, "items": out}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(out)} items from {len(FEEDS)} feeds; {len(errors)} feed error(s)")
    for e in errors: print("  !", e)

if __name__ == "__main__":
    main()
