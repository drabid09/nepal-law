# -*- coding: utf-8 -*-
"""Extract per-decision summaries from Supreme Court Bulletin PDFs.

Each decision in a bulletin is set as: bold bench line (with the decision's
serial number), italic citation line (case number, case type, parties), then a
regular-weight summary ending with the bench officer and date line. The font
style is what separates them. Output: data/bulletins/decisions.jsonl.gz.
Run with the .venv interpreter (needs pypdf):  .venv/bin/python -I tools/extract_bulletins.py
"""
import gzip, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pypdf, logging
logging.getLogger('pypdf').setLevel(logging.ERROR)
from kalimati_fix import fix
from preeti import convert as preeti_convert, looks_preeti
import glyph_recover
TABLE = glyph_recover.load_table()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'data', 'bulletins', 'pdf')
OUT = os.path.join(ROOT, 'data', 'bulletins', 'decisions.jsonl.gz')
DEV = str.maketrans('०१२३४५६७८९', '0123456789')
CASE_RE = re.compile(r'([०-९0-9]{2,3})\s*[-–]\s*([A-Za-z]{2})\s*[-–]\s*([०-९0-9]{3,4})')
OLD_CASE_RE = re.compile(r'([०-९]{4})\s*सालको\s*([^,।]{1,40}?)\s*नं\.?[\s.]*([०-९]+)')
BENCH_HEAD = re.compile(r'^(?:पूर्ण|संयुक्त|एकल|विशेष|वृहत्|बृहत्)\s*इजलास')
RUNNING = re.compile(r'सर्वोच्च\s*अदालत\s*बुलेटिन[^।]{0,40}?[०-९]{4}\s*,\s*\S+\s*-\s*[०-९]+')

def style(font):
    f = (font or '').lower()
    if 'fontasy' in f or 'symbol' in f: return 'X'
    if 'bold' in f: return 'B'
    if 'italic' in f or 'oblique' in f: return 'I'
    return 'R'

def runs_of(page):
    """[(font, style, raw text)] in reading order, consecutive same-font glyphs merged."""
    runs = []
    def v(text, cm, tm, fd, fs):
        if not text: return
        font = str((fd or {}).get('/BaseFont') or '')
        s = style(font)
        if s == 'X': return
        if runs and runs[-1][0] == font: runs[-1][2].append(text)
        elif text.strip(): runs.append([font, s, [text]])
        elif runs: runs[-1][2].append(text)
    try:
        page.extract_text(visitor_text=v)
    except Exception:
        return []
    return [(f, s, ''.join(t)) for f, s, t in runs]

LEGACY_FONT = re.compile(r'preeti|himal|kantipur|sagarmatha|gadha|TTE', re.I)

def decode_runs(all_runs):
    """Decide per font whether it is Preeti-layout legacy text, then convert."""
    agg = {}
    for f, s, t in all_runs: agg[f] = agg.get(f, '') + t
    legacy = {f for f, t in agg.items() if LEGACY_FONT.search(f) and looks_preeti(t.replace('\n', ' '))}
    out = []
    for f, s, t in all_runs:
        if f in legacy:
            u = preeti_convert(re.sub(r'\s*\n\s*', ' ', t))
            if len(u) < 350 and re.search(r'न्या\.\s*(?:डा\.\s*)?श्री', u[:60]): s = 'B'
            out.append((s, u))
        else:
            out.append((s, fix(collapse_spaced(t.replace('\n', '')))))
    return out

def clean(t):
    t = RUNNING.sub(' ', t)
    t = re.sub(r'्\s+', '्', t)
    return re.sub(r'\s+', ' ', t).strip(' ,')

def parse(pdf_path, meta):
    try:
        reader = pypdf.PdfReader(pdf_path)
        glyph_recover.patch(reader, TABLE)
    except Exception as e:
        return [], 'unreadable'
    stream, raw = [], []
    for p in reader.pages: raw.extend(runs_of(p))
    if True:
        for s, t in decode_runs(raw):
            t = clean(t)
            if not t: continue
            if stream and stream[-1][0] == s: stream[-1][1] += ' ' + t
            else: stream.append([s, t])
    out, bench_kind = [], ''
    BENCH_MARK = re.compile(r'न्या\.\s*(?:डा\.\s*)?श्री')
    i = 0
    while i < len(stream):
        s, t = stream[i]
        if s != 'B' or not BENCH_MARK.search(t):
            i += 1; continue
        # citation: italic run, or a regular run with the case number followed by an italic parties run
        j, cit = i + 1, ''
        if j < len(stream) and stream[j][0] == 'I':
            cit = stream[j][1]; j += 1
        elif j < len(stream) and stream[j][0] == 'R' and CASE_RE.search(stream[j][1][:80]) and len(stream[j][1]) < 400:
            cit = stream[j][1]; j += 1
            if j < len(stream) and stream[j][0] == 'I':
                cit += ' ' + stream[j][1]; j += 1
        body = None
        if not cit and j < len(stream) and stream[j][0] == 'R':
            # legacy layout: citation and summary share one run; split after the parties
            txt = stream[j][1]
            cm0 = CASE_RE.search(txt[:160]) or OLD_CASE_RE.search(txt[:160])
            if cm0:
                vi = txt.find(' वि.', cm0.end(), cm0.end() + 300)
                end = -1
                if vi > 0:
                    sm = txt.find('समेत', vi, vi + 140)
                    end = sm + 4 if sm > 0 else txt.find(' ', vi + 45)
                if end > 0:
                    cit, body = txt[:end], txt[end:].strip(); j += 1
        cm = (CASE_RE.search(cit[:120]) or OLD_CASE_RE.search(cit[:120])) if cit else None
        if not cm:
            i += 1; continue
        if body is None:
            body = stream[j][1] if j < len(stream) and stream[j][0] == 'R' else ''
        bold = t
        m = re.search(r'((?:पूर्ण|संयुक्त|एकल|विशेष|वृहत्|बृहत्)\s*इजलास)', bold)
        if m: bench_kind = m.group(1)
        bench = bold[m.end():] if m else bold
        bench = re.sub(r'^.*?इजलास\s*नं\.?\s*[०-९0-9]+\s*', '', bench)
        mn = re.match(r'\s*([०-९0-9]{1,3})\s*', bench)
        serial = mn.group(1).translate(DEV) if mn else ''
        bench = bench[mn.end():] if mn else bench
        if cm.re is CASE_RE:
            case_no = '%s-%s-%s' % (cm.group(1).translate(DEV).zfill(3), cm.group(2).upper(), cm.group(3).translate(DEV).zfill(4))
        else:
            case_no = '%s %s %s' % (cm.group(1).translate(DEV), cm.group(2).strip(), cm.group(3).translate(DEV))
        rest = cit[cm.end():].strip(' ,')
        rest = re.sub(r'^\([^)]*\)\s*,?\s*', '', rest)
        while CASE_RE.match(rest):
            rest = rest[CASE_RE.match(rest).end():].strip(' ,')
        ctype, _, parties = rest.partition(',')
        date = ''
        dm = re.search(r'इति\s*संवत्\s*([०-९]{4})\s*साल\s*(\S+)\s*([०-९]{1,2})\s*गते', body)
        if dm: date = '%s %s %s' % (dm.group(1), dm.group(2), dm.group(3))
        summary = re.split(r'इजलास\s*अधिकृत|इति\s*संवत्', body)[0].strip()
        if len(summary) < 40:
            i = j; continue
        out.append({
            'id': '%s-%s' % (meta['serial'].translate(DEV), serial or len(out) + 1),
            'bulletin': {k: meta[k] for k in ('year', 'month', 'volume', 'issue', 'serial')},
            'pdf': meta['url'].replace('http://', 'https://'),
            'bench_kind': bench_kind, 'bench': bench.strip(' ,')[:300],
            'case_no': case_no, 'case_type': ctype.strip()[:120], 'parties': parties.strip()[:400],
            'decided_bs': date, 'summary': summary[:6000],
        })
        i = j
    if len(out) < 8:
        alt = parse_text(' '.join(t for _, t in stream), meta)
        if len(alt) > len(out): return alt, 'text' if alt else 'none'
    return out, 'ok' if out else 'none'


# ---------- text fallback: for issues whose fonts don't separate bench / citation / summary ----------
BENCH_ANY = re.compile(r'(?:(?:सम्माननीय|माननीय)\s*)?(?:(?:स\.\s*)?(?:का\.\s*मु\.\s*)?प्र\.\s*न्या\.|मा\.\s*न्या\.?|(?:प्रधान\s*)?न्यायाधीश)\s*(?:डा\.\s*)?श्री')
SECTION = re.compile(r'(पूर्ण|संयुक्त|एकल|विशेष|वृहत्|बृहत्)\s*इजलास')
PARTY_SPLIT = re.compile(r'\s(?:वि\.|विरुद्ध|बिरुद्ध)\s')

def collapse_spaced(t):
    """'स व ō ¸ च  अ द ा ल त' -> 'सवō¸च अदालत' when a run is set glyph by glyph."""
    toks = t.split(' ')
    if len(toks) > 20 and sum(1 for x in toks if len(x) == 1) > 0.6 * len(toks):
        return re.sub(r'(?<! ) (?! )', '', t).replace('  ', ' ')
    return t

def parse_text(txt, meta):
    txt = re.sub(r'\s+', ' ', txt)
    cases = [m for m in re.finditer('%s|%s' % (CASE_RE.pattern, OLD_CASE_RE.pattern), txt)]
    starts = []
    last_end = 0
    for m in cases:
        window = txt[max(last_end, m.start() - 450):m.start()]
        bm = list(BENCH_ANY.finditer(window))
        if not bm:
            continue
        off = max(last_end, m.start() - 450)
        # bench block: walk back to the first bench mark in the contiguous run
        first = bm[0]
        bstart = off + first.start()
        sec = SECTION.search(txt, max(0, bstart - 40), bstart + 5)
        num = re.search(r'([०-९0-9]{1,3})\s*\.?\s*$', txt[max(0, bstart - 40):bstart])
        starts.append((bstart, m))
        last_end = m.end()
    out, kind = [], ''
    for i, (bstart, m) in enumerate(starts):
        end = starts[i + 1][0] if i + 1 < len(starts) else len(txt)
        sec = SECTION.search(txt, max(0, bstart - 60), bstart + 5)
        if sec: kind = sec.group(0)
        bench = txt[bstart:m.start()]
        bench = re.split(r'सम्वत्|सम्बत्|संवत्', bench)[0].strip(' ,')
        rest = txt[m.end():end]
        serial = re.search(r'([०-९0-9]{1,3})\s*\.?\s*(?:(?:पूर्ण|संयुक्त|एकल|विशेष|वृहत्|बृहत्)\s*इजलास\s*)?$', txt[max(0, bstart - 60):bstart])
        if m.group(1):
            case_no = '%s-%s-%s' % (m.group(1).translate(DEV).zfill(3), m.group(2).upper(), m.group(3).translate(DEV).zfill(4))
        else:
            case_no = '%s %s %s' % (m.group(4).translate(DEV), m.group(5).strip(), m.group(6).translate(DEV))
        rest = rest.strip(' ,')
        while CASE_RE.match(rest): rest = rest[CASE_RE.match(rest).end():].strip(' ,')
        rest = re.sub(r'^\([^)]{0,40}\)\s*,?\s*', '', rest)
        date = ''
        dm = re.search(r'(?:आदेश|फैसला|फैसला)\s*मिति\s*[ः:]?\s*([०-९]{4})\s*[।/.-]\s*([०-९]{1,2})\s*[।/.-]\s*([०-९]{1,2})', rest[:250])
        if dm: date = '%s-%s-%s' % dm.groups()
        dm2 = re.search(r'इति\s*संवत्\s*([०-९]{4})\s*साल\s*(\S+)\s*([०-९]{1,2})\s*गते', rest)
        if dm2: date = '%s %s %s' % dm2.groups()
        head = rest[:450]
        sub = re.search(r'(?:बिषय|विषय|मुद्दा)\s*[ःः:]?\s*[–-]?\s*([^।]{3,160})', head)
        pm = PARTY_SPLIT.search(head)
        ctype, parties, body_from = '', '', 0
        if pm:
            pre = head[:pm.start()]
            parts = [x.strip() for x in pre.split(',')]
            if sub and sub.start() < pm.start():
                ctype = sub.group(1).split(',')[0].strip()
                left = re.sub(r'^.*?(?:निवेदक|पुनरावेदक|वादी|प्रतिवादी)[^ःः:]{0,30}[ःः:]\s*', '', pre[sub.end():] if sub.end() < pm.start() else pre)
            else:
                ctype = parts[0] if len(parts) > 1 else ''
                left = ', '.join(parts[1:]) if len(parts) > 1 else parts[0]
            after = head[pm.end():]
            after = re.sub(r'^(?:बिपक्षी|विपक्षी|प्रत्यर्थी|प्रतिवादी)[^ःः:]{0,20}[ःः:]\s*', '', after)
            sm = after.find('समेत')
            cut = sm + 4 if 0 <= sm < 150 else (after.find(' ', 45) if len(after) > 45 else len(after))
            parties = (left.strip()[-160:] + ' वि. ' + after[:cut].strip()).strip()
            body_from = pm.end() + (len(head[pm.end():]) - len(after)) + cut
        elif sub:
            ctype = sub.group(1).strip(); body_from = sub.end()
        summary = rest[body_from:]
        summary = re.split(r'इजलास\s*अधिकृत|इति\s*संवत्', summary)[0].strip(' ।,')
        summary = re.sub(r'^(?:आदेश|फैसला)\s*मिति\s*[ःः:]?\s*[०-९।/.\s-]+', '', summary).strip()
        if len(summary) < 60: continue
        out.append({
            'id': '%s-%s' % (meta['serial'].translate(DEV), (serial.group(1).translate(DEV) if serial else str(len(out) + 1))),
            'bulletin': {k: meta[k] for k in ('year', 'month', 'volume', 'issue', 'serial')},
            'pdf': meta['url'].replace('http://', 'https://'),
            'bench_kind': kind, 'bench': bench[:300], 'case_no': case_no,
            'case_type': ctype[:120], 'parties': parties[:400], 'decided_bs': date, 'summary': summary[:6000],
        })
    return out

def _alarm(*_): raise TimeoutError('timeout')

def job(meta):
    import signal
    signal.signal(signal.SIGALRM, _alarm); signal.alarm(400)
    try:
        return _job(meta)
    except Exception as e:
        return meta['url'], [], 'error ' + str(e)[:60]
    finally:
        signal.alarm(0)

def _job(meta):
    path = os.path.join(PDF, meta['url'].rsplit('/', 1)[1])
    if not os.path.exists(path): return meta['url'], [], 'missing'
    recs, st = parse(path, meta)
    return meta['url'], recs, st

DONE = os.path.join(ROOT, 'data', 'bulletins', 'done.txt')

def update_new():
    """Weekly mode: download and extract only issues not yet processed, append to decisions.jsonl."""
    import urllib.request, time
    items = json.load(open(os.path.join(ROOT, 'data', 'nkp', 'bulletins.json'), encoding='utf-8'))
    done = set(open(DONE).read().split()) if os.path.exists(DONE) else set()
    todo = [b for b in items if b['serial'].translate(DEV) not in done]
    os.makedirs(PDF, exist_ok=True)
    added = 0
    for b in todo:
        url = b['url'].replace('http://', 'https://')
        path = os.path.join(PDF, url.rsplit('/', 1)[1])
        if not os.path.exists(path):
            try:
                data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'nepal-law-harvester/1.0 (+https://github.com/drabid09/nepal-law)'}), timeout=180).read()
                if not data.startswith(b'%PDF'): continue
                open(path, 'wb').write(data); time.sleep(1)
            except Exception as e:
                print('fetch failed', url, e); continue
        _, recs, st = job(b)
        with gzip.open(OUT, 'at', encoding='utf-8') as f:
            for r in recs: f.write(json.dumps(r, ensure_ascii=False) + '\n')
        with open(DONE, 'a') as f: f.write(b['serial'].translate(DEV) + '\n')
        added += len(recs); print(b['year'], b['month'], b['issue'], st, len(recs))
    print('new issues', len(todo), 'decisions added', added)

if __name__ == '__main__':
    items = json.load(open(os.path.join(ROOT, 'data', 'nkp', 'bulletins.json'), encoding='utf-8'))
    args = sys.argv[1:]
    if args == ['--new']:
        update_new(); sys.exit(0)
    if args and args[0].startswith('since='):
        items = [b for b in items if b['year'] >= args[0][6:]]; args = args[1:]
    if args: items = [b for b in items if any(a in b['url'] for a in args)]
    full = not args
    total, status = [], {}
    import multiprocessing as mp
    with mp.Pool(6, maxtasksperchild=4) as pool:
        for url, recs, st in pool.imap(job, items):
            status[st] = status.get(st, 0) + 1
            total.extend(recs)
            if st != 'ok': print(st, url)
    if full:
        with gzip.open(OUT, 'wt', encoding='utf-8') as f:
            for r in total: f.write(json.dumps(r, ensure_ascii=False) + '\n')
        with open(DONE, 'w') as f:
            f.write('\n'.join(b['serial'].translate(DEV) for b in items) + '\n')
    else:
        for r in total[:3] + total[-2:]: print(json.dumps(r, ensure_ascii=False)[:700])
    print(status, len(total), 'decisions')
