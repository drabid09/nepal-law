# -*- coding: utf-8 -*-
"""Recover ligature glyphs that some bulletin PDFs (about 2072-2076 BS) export
with no Unicode mapping.

The newer bulletins embed the same Utsaah/Kalimati fonts *with* a mapping (to
the Latin-1 placeholders that kalimati_fix.py repairs). A glyph's outline is
the same in every PDF that embeds that font, so hashing outlines in the good
PDFs gives an outline -> character table, which is then patched into the
broken PDFs' /ToUnicode maps before text extraction.

  .venv/bin/python -I tools/glyph_recover.py build   # writes data/bulletins/glyph_table.json
"""
import hashlib, io, json, logging, os, re, sys
import pypdf
from pypdf.generic import NameObject, DecodedStreamObject
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
logging.getLogger('pypdf').setLevel(logging.ERROR)
logging.getLogger('fontTools').setLevel(logging.ERROR)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = os.path.join(ROOT, 'data', 'bulletins', 'pdf')
TABLE = os.path.join(ROOT, 'data', 'bulletins', 'glyph_table.json')
_font_cache = {}

def _parse_tounicode(f):
    m = {}
    if '/ToUnicode' not in f: return m
    data = f['/ToUnicode'].get_object().get_data().decode('latin-1')
    for blk in re.findall(r'beginbfchar(.*?)endbfchar', data, re.S):
        for a, b in re.findall(r'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>', blk):
            s = ''.join(chr(int(b[i:i + 4], 16)) for i in range(0, len(b), 4))
            m[int(a, 16)] = s
    for blk in re.findall(r'beginbfrange(.*?)endbfrange', data, re.S):
        for a, z, b in re.findall(r'<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>', blk):
            for k in range(int(a, 16), int(z, 16) + 1):
                m[k] = chr(int(b, 16) + k - int(a, 16))
    return m

def _hashes(f):
    """CID -> outline hash for a Type0/CIDFontType2 font with Identity CIDToGIDMap."""
    try:
        d = f['/DescendantFonts'][0].get_object()
        ff = d['/FontDescriptor'].get_object().get('/FontFile2')
        if ff is None: return {}
        key = id(ff.get_object())
        if key in _font_cache: return _font_cache[key]
        tt = TTFont(io.BytesIO(ff.get_object().get_data()), lazy=True)
        order, gs, out = tt.getGlyphOrder(), tt.getGlyphSet(), {}
        for gid, name in enumerate(order):
            pen = DecomposingRecordingPen(gs)
            try: gs[name].draw(pen)
            except Exception: continue
            if not pen.value: continue
            out[gid] = hashlib.sha1(repr(pen.value).encode()).hexdigest()[:16]
        _font_cache[key] = out
        return out
    except Exception:
        return {}

def fonts_of(reader):
    seen = {}
    for p in reader.pages:
        try: res = p['/Resources'].get_object().get('/Font')
        except Exception: continue
        if not res: continue
        for k, f in res.get_object().items():
            f = f.get_object()
            if f.get('/Subtype') == '/Type0' and id(f) not in seen: seen[id(f)] = f
    return list(seen.values())

def build(paths):
    table, votes = {}, {}
    for path in paths:
        try: r = pypdf.PdfReader(path)
        except Exception: continue
        for f in fonts_of(r):
            tu = _parse_tounicode(f)
            if not tu: continue
            for cid, h in _hashes(f).items():
                s = tu.get(cid, '')
                if not s or s == '\x00' or s.strip() == '': continue
                votes.setdefault(h, {}).setdefault(s, 0)
                votes[h][s] += 1
    for h, c in votes.items(): table[h] = max(c, key=c.get)
    return table

def patch(reader, table):
    """Rewrite each broken font's /ToUnicode using the outline table. Returns glyphs recovered."""
    _font_cache.clear()
    fixed = 0
    for f in fonts_of(reader):
        tu = _parse_tounicode(f)
        if not tu or not any(v in ('', '\x00') for v in tu.values()): continue
        hs = _hashes(f)
        for cid, v in list(tu.items()):
            if v in ('', '\x00') and hs.get(cid) in table:
                tu[cid] = table[hs[cid]]; fixed += 1
        lines = ['/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
                 '/CMapName /Recovered def /CMapType 2 def',
                 '1 begincodespacerange <0000> <FFFF> endcodespacerange']
        items = sorted(tu.items())
        for i in range(0, len(items), 100):
            chunk = items[i:i + 100]
            lines.append('%d beginbfchar' % len(chunk))
            for cid, s in chunk:
                s = s if s not in ('', '\x00') else '�'
                lines.append('<%04X> <%s>' % (cid, ''.join('%04X' % ord(c) for c in s)))
            lines.append('endbfchar')
        lines.append('endcmap CMapName currentdict /CMap defineresource pop end end')
        st = DecodedStreamObject(); st.set_data('\n'.join(lines).encode('latin-1'))
        f[NameObject('/ToUnicode')] = st
    return fixed

def load_table():
    return json.load(open(TABLE)) if os.path.exists(TABLE) else {}

if __name__ == '__main__' and sys.argv[1:2] == ['build']:
    items = json.load(open(os.path.join(ROOT, 'data', 'nkp', 'bulletins.json'), encoding='utf-8'))
    good = [os.path.join(PDF, b['url'].rsplit('/', 1)[1]) for b in items
            if b['year'] >= '२०७७' and os.path.exists(os.path.join(PDF, b['url'].rsplit('/', 1)[1]))]
    t = build(good)
    json.dump(t, open(TABLE, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
    print(len(good), 'pdfs ->', len(t), 'outlines')
