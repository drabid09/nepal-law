# -*- coding: utf-8 -*-
"""Repair Devanagari extracted from Supreme Court Bulletin PDFs.

The bulletins are typeset with a font whose ligature glyphs map to Latin-1 and
Latin Extended code points, and whose i-matra and reph come out in visual
order. This turns that text back into ordinary Unicode Nepali."""
import re

# glyph -> logical Unicode (ि and reph markers are reordered afterwards)
GLYPHS = {
    'ÿ': 'प्र', '®': 'श्र', 'Æ': 'न्', 'Ö': 'स्', '±': 'क्ष', 'Å': 'ध्', '¸': 'च्',
    '´': 'ख्', 'ů': 'ट्र', 'ĉ': 'क्त', 'ķ': 'ष्ठ', 'Ķ': 'ष्ट', '°': 'त्त', 'Ł': 'रु',
    'ł': 'रू', '²': 'ज्ञ', 'ĵ': 'श्व', 'ī': 'द्य', 'Ĳ': 'श्च', 'ĥ': 'द्द', 'Ħ': 'द्ध',
    'Ă': 'भ्र', 'Õ': 'ष्', 'Ì': 'म्', 'Ð': 'ल्', 'Á': 'ण्', 'º': 'ज्', 'Ó': 'व्',
    '³': 'क्', 'µ': 'ग्', '¼': 'ञ्', 'Ê': 'ब्', 'É': 'फ्', 'È': 'प्', 'Â': 'त्',
    'ø': 'क्र', 'þ': 'द्र', 'ą': 'स्र', 'ò': 'ु', 'ì': 'ी', 'Ã': 'थ्', 'Ô': 'श्',
    'Ā': 'फ्र', 'Ŏ': 'ौं', 'ŏ': 'ौं', 'Į': 'प्त', '§': 'ैं', 'à': 'क्ष्', 'ý': 'त्र', 'å': 'ि', 'Ń': 'ह्र', 'Ď': 'ह्म', 'Ř': 'ह्य',
    'Ğ': 'ग्र', 'Ġ': 'घ्', 'Ç': 'च्', 'Ò': 'य्', 'Ù': 'ह्', 'ß': 'द्व', 'Ţ': 'ट्ट',
    'Ĭ': 'ङ्', 'Ľ': 'ड्ड', 'Č': 'त्', 'ō': 'ोª', 'ê': 'ीª', '¥': 'ेª', 'Ê': 'ब्',
    'Ŋ': 'ठ्', 'Ŀ': 'झ्', 'Ś': 'ग्न', 'ă': 'ब्र', 'ĕ': 'ङ्क', 'Ė': 'ञ्च',
}
CONS = 'क-हक़-य़'
CLUSTER = '(?:[%s]़?्)*[%s]़?' % (CONS, CONS)
MATRA = '[ा-ौॢॣ]*[ँं]?'
I_RE = re.compile('ि(%s)' % CLUSTER)
REPH_RE = re.compile('(%s%s)ª' % (CLUSTER, MATRA))
GLYPH_RE = re.compile('|'.join(map(re.escape, sorted(GLYPHS, key=len, reverse=True))))

def join_glyphs(raw):
    """pypdf returns one glyph per line; spaces arrive as their own glyph."""
    return re.sub(r'\n', '', raw)

def fix(text):
    t = GLYPH_RE.sub(lambda m: GLYPHS[m.group(0)], text)
    t = I_RE.sub(lambda m: m.group(1) + 'ि', t)
    t = REPH_RE.sub(lambda m: 'र्' + m.group(1), t)
    t = t.replace('ª', '')
    # matras pushed apart by layout, doubled halants, stray spaces before marks
    t = re.sub(r'\s+([ा-्ँं])', r'\1', t)
    t = re.sub(r'[ \t ]+', ' ', t)
    return t.strip()

def unmapped(text):
    return sorted({c for c in text if ' ' <= c <= '˿' and c not in GLYPHS})
