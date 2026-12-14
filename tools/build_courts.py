#!/usr/bin/env python3
"""Build the site layer for decided cases harvested from court cause lists (data/courts/).

  docs/courts/meta.json                     courts (level, names), counts per month
  docs/courts/m/<slug>/<YYYY-MM>.json       {"j": [judges...], "r": rows} fetched on demand
  docs/courts/idx/<yyy>-<TT>.json           case number -> [[slug, "YYYY-MM"], ...] split by prefix
  docs/courts/subjects-hc.json / -dc.json   per subject: total, outcomes, busiest courts

Row: [case_no, decided (YYYYMMDD), subject, plaintiff, defendant, outcome, judges index, reg_date, branch, remarks]
Monthly files keep each update small: past months are rewritten byte-identically, so git stores nothing new.
"""
import collections, datetime, gzip, json, pathlib, re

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

# The court sites type some subjects in the legacy Preeti layout, so brackets arrive as ढ ... ण्
# ("जबरजस्ती करणी गरेको ढदफा २१९ण्"), and spellings vary. Clean them so one kind of case is
# counted once in the outcome statistics.
BRACKETS = re.compile(r"ढ(?=\S)([^ढ]{1,120}?)ण्(?=\s|$|[,।)\]])")
SPELL = [(re.compile(a), b) for a, b in [
    (r"जवर्?जस्ती|जबर्जस्ती", "जबरजस्ती"), (r"उधोग", "उद्योग"), (r"सम्वन्ध", "सम्बन्ध"),
    (r"बेचबिखनर\s*ओसार", "बेचबिखन/ओसार"), (r"दुरूपयोग", "दुरुपयोग"),
    (r"चेकअनादर", "चेक अनादर"), (r"(^|\s)बैक(?=\s)", r"\1बैंक"),
]]

def clean_subject(s):
    s = re.sub(r"[\u200c\u200d]", "", s or "")
    for _ in range(3): s = re.sub(r"ढ([^ढ\s](?:[^ढण]|ण(?!्(?![\u0900-\u097f])))*?)ण्(?![\u0900-\u097f])", lambda m: "(" + m.group(1).strip() + ")", s)   # innermost first
    s = BRACKETS.sub(lambda m: "(" + m.group(1).strip() + ")", s)
    s = re.sub(r"(^|\s|[०-९])ढ(?=दफा|धारा|नियम|खण्ड|आफ्नो|[०-९])", r"\1(", s)   # an opening bracket whose close was lost
    s = re.sub(r"(?<=\S)ढ([^ढ\s][^ढ]{0,80}?)ण्$", lambda m: " (" + m.group(1).strip() + ")", s)   # glued: "पसारढवेश्यावृतिण्"
    for a, b in SPELL: s = a.sub(b, s)
    s = re.sub(r"\s+", " ", s).strip(" ।|.-")
    return s + ")" * max(0, s.count("(") - s.count(")"))

def subject_key(s):
    """The kind of case, without section references: "जबरजस्ती करणी गरेको (दफा २१९)" -> "जबरजस्ती करणी"."""
    k = s
    for _ in range(4): k = re.sub(r"\([^()]*\)", " ", k)
    k = re.sub(r"\(.*$|\)", " ", k)
    k = re.sub(r"\s+(गरेको|गरेकोमा|सम्बन्धी|सम्बन्धमा|कसुर|कसूर)$", "", re.sub(r"\s+", " ", k).strip(" ।|.-"))
    return k.strip() or s

# Sexual offences, offences against children, trafficking, domestic violence and family cases:
# the site shows "नाम गोप्य" (name withheld) for private individuals, keeping the case number,
# subject, outcome and any government or institutional party. Victims are already coded by the
# courts; this also keeps the accused and family members out of a name search
# (Privacy Act 2075, Children's Act 2075, Crime Victim Protection Act 2075).
SENSITIVE = re.compile(r"करणी|यौन|हाडनाता|बेचबिखन|घरेलु\s*हिंसा|सम्बन्ध\s*विच्छेद|बहुविवाह|बालविवाह|बाल\s*विवाह|गर्भपतन|अपहरण|शरीर बन्धक|बालबालिका|नाबालक|लैङ्गिक|अश्लील")
INSTITUTION = re.compile(r"सरकार|कार्यालय|अदालत|प्रहरी|आयोग|मन्त्रालय|परिषद्?|पालिका|समिति|बैंक|बैङ्क|लिमिटेड|लि\.|कम्पनी|संस्था|विभाग|प्राधिकरण|बोर्ड|निगम|जाहेरी")

def mask(party):
    if not party or INSTITUTION.search(party): return party
    more = re.search(r"समेत\s*[०-९0-9]*\s*$", party)
    return "नाम गोप्य" + (" " + more.group(0).strip() if more else "")

def name(slug):
    if slug in NAMES: return NAMES[slug], EN[slug]
    base = slug[:-2].capitalize()
    return "जिल्ला अदालत " + base, base + " District Court"

def level(slug):
    return "hc" if slug.endswith("hc") else "dc" if slug.endswith("dc") else "special"

def write(path, obj, written):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    if not path.exists() or path.read_text(encoding="utf-8") != data:
        path.write_text(data, encoding="utf-8")
    written.add(path)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    written = set()
    meta = {"built": datetime.date.today().isoformat(), "count": 0, "courts": {}, "by_level": collections.Counter(),
            "fields": ["case_no", "decided", "subject", "plaintiff", "defendant", "outcome", "judges", "reg_date", "branch", "remarks"],
            "source": "Public daily cause lists of each court on supremecourt.gov.np/court/<court>/",
            "masked": "Names of private individuals withheld in sexual-offence, child, trafficking, domestic-violence and family cases"}
    idx = collections.defaultdict(lambda: collections.defaultdict(list))
    subj = {lv: collections.defaultdict(lambda: {"n": 0, "o": 0, "first": "", "last": "", "out": collections.Counter(), "courts": collections.Counter()}) for lv in ("hc", "dc", "special")}
    folders = sorted(p for p in SRC.iterdir() if p.is_dir()) if SRC.exists() else []
    for folder in folders:
        slug = folder.name; ne, en = name(slug); lv = level(slug)
        months = collections.defaultdict(dict)
        for f in sorted(folder.glob("*.jsonl.gz")):
            for line in gzip.open(f, "rt", encoding="utf-8"):
                try: r = json.loads(line)
                except Exception: continue
                ym = r["hearing_date"][:4] + "-" + r["hearing_date"][4:6]
                months[ym][(r["case_no"], r["hearing_date"])] = r
        counts = {}
        for ym in sorted(months):
            judges, jix, rows = [], {}, []
            for (_, _), r in sorted(months[ym].items(), key=lambda kv: (kv[0][1], kv[0][0]), reverse=True):
                j = r.get("judges", "")
                if j not in jix: jix[j] = len(judges); judges.append(j)
                sub = clean_subject(r["subject"]); key = subject_key(sub)
                pl, df = r["plaintiff"], r["defendant"]
                if SENSITIVE.search(sub): pl, df = mask(pl), mask(df)
                rows.append([r["case_no"], r["hearing_date"], sub, pl, df, r["outcome"],
                             jix[j], r.get("reg_date", ""), r.get("branch", ""), r.get("remarks", "")])
                idx[r["case_no"][:6]][r["case_no"]].append([slug, ym])
                sv = subj[lv][key]; sv["n"] += 1; sv["courts"][slug] += 1
                sv["first"] = min(sv["first"] or ym, ym); sv["last"] = max(sv["last"] or ym, ym)
                if r["outcome"]: sv["out"][r["outcome"]] += 1; sv["o"] += 1
            write(OUT / "m" / slug / f"{ym}.json", {"j": judges, "r": rows}, written)
            counts[ym] = len(rows)
        if counts:
            n = sum(counts.values())
            meta["courts"][slug] = {"name": ne, "en": en, "level": lv, "count": n, "months": counts,
                                    "harvested": max((l for l in (folder / "done.txt").read_text().split()), default="") if (folder / "done.txt").exists() else ""}
            meta["count"] += n; meta["by_level"][lv] += n
    for pre, d in idx.items():
        write(OUT / "idx" / f"{pre}.json", {k: v for k, v in sorted(d.items())}, written)
    for lv, sd in subj.items():
        # n: cases; o: cases with a recorded outcome (the base for every percentage); first/last: months covered
        top = {k: {"n": v["n"], "o": v["o"], "first": v["first"], "last": v["last"], "out": v["out"].most_common(6), "courts": v["courts"].most_common(4)} for k, v in sorted(sd.items()) if v["n"] >= 3}
        write(OUT / f"subjects-{lv}.json", top, written)
    write(OUT / "meta.json", meta, written)
    for p in list(OUT.rglob("*.json")):
        if p not in written: p.unlink()
    print(f"courts layer: {meta['count']} decided cases from {len(meta['courts'])} courts {dict(meta['by_level'])}")

if __name__ == "__main__":
    main()
