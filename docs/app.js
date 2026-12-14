/* Nepal Law · personal research desk. Vanilla JS, no build step, no API: every answer comes from
   the knowledge base in this folder (curated notes, Nepal Kanoon Patrika decisions, Supreme Court
   upload register, legal headlines). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEV = s => String(s ?? '').replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

  // ---------- markdown ----------
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    return s;
  }
  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let out = '', i = 0; const para = [];
    const flush = () => { if (para.length) { out += '<p>' + inline(para.join(' ')) + '</p>'; para.length = 0; } };
    while (i < lines.length) {
      const l = lines[i]; let m;
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flush(); const n = Math.min(4, m[1].length + 2); out += `<h${n}>${inline(m[2])}</h${n}>`; i++; continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); i++; continue; }
      if (/^\s*>/.test(l)) { flush(); const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); out += '<blockquote>' + md(q.join('\n')) + '</blockquote>'; continue; }
      if (/^\s*[-*+]\s+/.test(l)) { flush(); out += '<ul>'; while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { let it = lines[i++].replace(/^\s*[-*+]\s+/, ''); while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i])) it += ' ' + lines[i++].trim(); out += '<li>' + inline(it) + '</li>'; } out += '</ul>'; continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { flush(); out += '<ol>'; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { let it = lines[i++].replace(/^\s*\d+[.)]\s+/, ''); while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i])) it += ' ' + lines[i++].trim(); out += '<li>' + inline(it) + '</li>'; } out += '</ol>'; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        flush(); const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
        out += '<table><thead><tr>' + cells(l).map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>'; i += 2;
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) out += '<tr>' + cells(lines[i++]).map(c => `<td>${c}</td>`).join('') + '</tr>';
        out += '</tbody></table>'; continue;
      }
      if (!l.trim()) { flush(); i++; continue; }
      para.push(l.trim()); i++;
    }
    flush(); return out;
  }
  // ---------- Bikram Sambat <-> AD ----------
  // Month lengths for BS 2000-2090, one digit per month (days - 29), from the nepali-datetime calendar
  // table. It was checked against every hearing date in the court data (no court sits at weekends:
  // zero Saturday hearings in any year, where the other published table put 2,375 in 2082), against
  // known dates (Constitution 2072/06/03 = 2015-09-20, Muluki Codes in force 2075/05/01 =
  // 2018-08-17) and against the court site's own date. tools/check_site.py re-tests all of this.
  const BS_FIRST = 2000, BS_LAST = 2090, BS_EPOCH = Date.UTC(1943, 3, 14);   // BS 2000/01/01
  const BS_MONTHS = '132321110102223222101011223321101011232321110012132321110102223222101011223321101011232321110012222322011002223222101011223321101011232321110012222322011011223222101011223321101011232321110012222322011011223222101011232321101011232321110102222322101011223222101011232321110011232321110102222322101011223222101011232321110012132321110102223222101011223231101011232321110012132321110102223222101011223321101011232321110012132322011002223222101011223321101011232321110012222322011011223222101011223321101011232321110012222322011011223222101011232321101011232321110012222322101011223222101011232321110011232321110102222322101011223222101011232321110011232321110102223222101011223231101011232321110012132321110102223222101011223321101011232321110012222322010102223222101011223321101011232321110012222322011002223222101011223321101011232321110012222322011011223222101011232321101011232321110012222322101011223222101011232321110011232321110102222322101011223222101011232321110011232321110102223222101011223222101011223221110111232312110111132321110111223222101111123312110111132321110111132321110111';
  const bsLen = (y, m) => (y < BS_FIRST || y > BS_LAST || m < 1 || m > 12) ? 0 : 29 + Number(BS_MONTHS[(y - BS_FIRST) * 12 + m - 1]);
  const BS_YEAR_START = (() => { const a = [0]; for (let y = BS_FIRST; y <= BS_LAST; y++) { let n = 0; for (let m = 1; m <= 12; m++) n += bsLen(y, m); a.push(a[a.length - 1] + n); } return a; })();
  function bsToAd(y, m, d) {
    if (!(d >= 1 && d <= bsLen(y, m))) return null;
    let n = BS_YEAR_START[y - BS_FIRST]; for (let k = 1; k < m; k++) n += bsLen(y, k);
    return new Date(BS_EPOCH + (n + d - 1) * 864e5);
  }
  function adToBs(date) {
    let n = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - BS_EPOCH) / 864e5);
    if (n < 0 || n >= BS_YEAR_START[BS_YEAR_START.length - 1]) return null;
    let y = BS_FIRST; while (n >= BS_YEAR_START[y - BS_FIRST + 1]) y++;
    n -= BS_YEAR_START[y - BS_FIRST]; let m = 1; while (n >= bsLen(y, m)) { n -= bsLen(y, m); m++; }
    return [y, m, n + 1];
  }
  const BS_MONTH_RE = [/^(बै|वै|बे|वे)(शा|सा)ख/, /^(ज्येष्ठ|जेष्ठ|जेठ)/, /^(आषाढ|असार|अषाढ|आसाढ|आसार|असाल)/, /^(श्रावण|श्रावन|साउन)/, /^(भाद्र|भदौ)/, /^(आश्विन|अश्विन|असोज|आसोज)/, /^(कार्त्तिक|कार्तिक|कात्तिक)/, /^(मार्ग|मं?ङ्?सि?ी?र|मंसि?ी?र)/, /^(पौष|पौस|पुु?स|पुष|षौष)/, /^माघ/, /^(फाल्गु[नण]|फागु[नण]|फागनु)/, /^चैत/];
  const BS_MONTH_EN = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadau', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chait'];
  // any BS date the data holds: "20830821", "2083/08/21", "2083-8-21", Nepali digits, "२०७८ भाद्र २५"
  function parseBs(v) {
    const t = DEV(v).trim(); let m;
    if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/)) || (m = t.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})/)) || (m = t.match(/^(\d{4})\s+(\d{1,2})\s+(\d{1,2})$/))) return [+m[1], +m[2], +m[3]];
    if ((m = t.match(/^(\d{4})\s+(\S+?)\s*(\d{1,2})\b/))) { const k = BS_MONTH_RE.findIndex(r => r.test(m[2])); if (k >= 0) return [+m[1], k + 1, +m[3]]; }
    return null;
  }
  const AD_FMT = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  const adText = dt => dt.toLocaleDateString('en-GB', AD_FMT);
  // " (7 Dec 2026)" after a BS date, or nothing when it can't be converted
  const adOf = v => { const p = parseBs(v); const dt = p && bsToAd(...p); return dt ? ` (${adText(dt)})` : ''; };
  const AD_LONG = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' };
  const bsText = ([y, m, d]) => `${d} ${BS_MONTH_EN[m - 1]} ${y} BS (${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')})`;
  // chat: "2080/05/10 in AD", "convert 2024-05-10 to BS", "today in BS"
  function dateAnswer(t) {
    const tl = t.toLowerCase(), dq = DEV(t);
    const todayAsk = /\btoday\b.*\b(bs|b\.s\.|nepali|date|miti)\b|\b(bs|nepali) date\b.*\btoday\b|आजको मिति|आज कति गते|what('s| is) (the )?date today|today'?s date/.test(tl);
    const dm = dq.match(/\b(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/);
    if (!todayAsk && !(dm && (/\b(convert|conversion|bs|ad|b\.s|a\.d|english|nepali|date)\b|मिति|गते/i.test(tl) || dq.trim().length <= 12))) return null;
    const note = '<p class="muted">From the Nepali calendar table this site uses for every date (2000 to 2090 BS), checked against the courts’ own hearing dates. Check an official calendar before relying on a date for a deadline.</p>';
    if (!dm) {
      const now = new Date(), np = new Date(now.getTime() + (5 * 60 + 45) * 6e4);   // Nepal time, UTC+5:45
      const bs = adToBs(np); if (!bs) return null;
      return { blocks: [`<p>Today in Nepal is <b>${esc(bsText(bs))}</b>, ${esc(np.toLocaleDateString('en-GB', AD_LONG))}.</p>`, note] };
    }
    const [y, m, d] = [+dm[1], +dm[2], +dm[3]];
    const after = tl.slice(tl.indexOf(dm[0].toLowerCase()) + dm[0].length);
    const saysBs = /^\s*(bs|b\.s\.?|वि\.?\s*सं)/.test(after) || /\b(to|in|into) (ad|english|a\.d)\b/.test(tl) || /\bbs\b.*\bto\b/.test(tl);
    const saysAd = /^\s*(ad|a\.d\.?|ई\.?\s*सं)/.test(after) || /\b(to|in|into) (bs|b\.s|nepali)\b/.test(tl);
    const fromBs = () => { const dt = bsToAd(y, m, d); if (dt) return `<p><b>${esc(bsText([y, m, d]))}</b> is <b>${esc(dt.toLocaleDateString('en-GB', AD_LONG))}</b>.</p>`; return y < BS_FIRST || y > BS_LAST ? `<p>${y} BS is outside the calendar table (${BS_FIRST} to ${BS_LAST} BS).</p>` : `<p>${y}/${m}/${d} BS doesn’t exist${m >= 1 && m <= 12 ? `: ${BS_MONTH_EN[m - 1]} ${y} has ${bsLen(y, m)} days` : ''}.</p>`; };
    const fromAd = () => { const dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return `<p>${y}-${m}-${d} AD isn’t a valid date.</p>`; const bs = adToBs(dt); return bs ? `<p><b>${esc(dt.toLocaleDateString('en-GB', AD_LONG))}</b> is <b>${esc(bsText(bs))}</b>.</p>` : `<p>That date is outside the calendar table (${BS_FIRST} to ${BS_LAST} BS).</p>`; };
    let blocks;
    if (saysBs && !saysAd) blocks = [fromBs()];
    else if (saysAd && !saysBs) blocks = [fromAd()];
    else if (y < 2000) blocks = [fromAd()];
    else if (y > 2034) blocks = [fromBs()];
    else blocks = ['<p>That year could be either calendar, so here are both:</p>', fromBs().replace('<p>', '<p>As BS: '), fromAd().replace('<p>', '<p>As AD: ')];
    return { blocks: [...blocks, note] };
  }
  const adYears = y => `${y - 57}/${String(y - 56).slice(-2)}`;   // BS 2083 runs mid-April 2026 to mid-April 2027
  const plain = s => String(s || '').replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^#+\s*/gm, '').trim();

  // ---------- profile & preferences ----------
  const PROFILE_FALLBACK = { honorific: 'Advocate', name: 'Rochak Dhungel', role: 'Co-Founder, Kanooni Astra', firm: 'Kanooni Astra', firmTagline: '', firmUrl: 'https://kanooniastra.com', profileUrl: '', photo: '', location: 'Kathmandu, Nepal', email: '', bio: '', education: [], experience: [], practice: [], focus: 'corporate', accent: '#D10000', theme: 'auto' };
  const PROFILE_KEYS = Object.keys(PROFILE_FALLBACK);
  const ARRAY_KEYS = ['education', 'experience', 'practice'];
  let DEFAULTS = { ...PROFILE_FALLBACK };
  const PREF_KEY = 'nl.profile';
  const loadOverrides = () => { try { const o = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
  const saveOverrides = o => { try { localStorage.setItem(PREF_KEY, JSON.stringify(o)); return true; } catch { return false; } };
  const currentProfile = () => { const o = loadOverrides(), p = { ...DEFAULTS }; for (const k of PROFILE_KEYS) if (k in o) p[k] = o[k]; return p; };
  let P = currentProfile();
  const initials = n => String(n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const firstName = n => String(n || '').split(/\s+/)[0] || '';

  // ---------- curated knowledge base ----------
  const STOP = new Set('a an the of in on at to for and or is are was were be been by with from as that this it its into about what which who whom how why when where does do did can could would should will shall me my i you your we our they their them there here has have had not no than then so such if but also any some more most very just like over under between per via tell explain give show list describe law laws nepal nepali please need want know get let us much many'.split(' '));
  const SYN = {
    constitution: ['samvidhan', 'constitutional'], samvidhan: ['constitution'],
    inheritance: ['ansha', 'partition', 'succession', 'property'], ansha: ['partition', 'inheritance'], partition: ['ansha', 'inheritance'],
    writ: ['habeas', 'mandamus', 'certiorari', 'prohibition', 'quo', 'warranto', 'extraordinary'],
    pil: ['public', 'interest', 'litigation'], 'public interest': ['pil'],
    company: ['companies', 'business', 'registrar', 'ocr'], companies: ['company'], startup: ['company', 'business', 'enterprise'],
    divorce: ['marriage', 'family', 'sambandha', 'vichhed'], marriage: ['family', 'divorce'],
    lawyer: ['advocate', 'bar', 'council', 'profession'], advocate: ['lawyer', 'bar'], attorney: ['lawyer', 'advocate'],
    court: ['adalat', 'judiciary', 'supreme', 'district', 'high'], adalat: ['court'], judge: ['justice', 'judicial', 'court'],
    kanoon: ['law', 'act', 'ain'], ain: ['act', 'code', 'muluki'], act: ['ain'], code: ['samhita', 'muluki', 'ain'], samhita: ['code'],
    cyber: ['electronic', 'transactions', 'online', 'internet', 'social', 'media', 'digital'], hacking: ['cyber', 'electronic'],
    genz: ['gen', 'z', 'protest', '2025'], 'gen z': ['genz', 'protest', '2025'], protest: ['andolan', 'movement'],
    king: ['monarchy', 'royal', 'shah'], monarchy: ['king', 'royal'], rana: ['prime', 'minister', 'hereditary'],
    maoist: ['conflict', 'insurgency', 'peace', 'transitional'], transitional: ['trc', 'truth', 'reconciliation', 'disappearance'],
    women: ['gender', 'daughter', 'female', 'wife'], gender: ['women', 'lgbt', 'third'], lgbt: ['lgbtq', 'third', 'gender', 'sunil', 'pant', 'queer'], lgbtq: ['lgbt'],
    dalit: ['caste', 'untouchability', 'discrimination'], caste: ['dalit', 'untouchability'],
    citizenship: ['nagarikta', 'naturalisation', 'naturalization', 'descent'],
    land: ['property', 'malpot', 'lalpurja', 'registration'], property: ['land', 'ansha'],
    labour: ['labor', 'worker', 'employment', 'social', 'security'], labor: ['labour'], employee: ['labour', 'worker'],
    tax: ['income', 'vat', 'revenue'], contract: ['agreement', 'civil', 'code', 'arbitration'],
    bail: ['thunchhek', 'custody', 'detention'], fir: ['jaheri', 'police', 'complaint'], crime: ['criminal', 'penal', 'offence'],
    criminal: ['penal', 'crime'], murder: ['homicide', 'penal'], rape: ['sexual', 'penal', 'marital'],
    privacy: ['data', 'protection', 'individual'], data: ['privacy', 'protection'],
    ai: ['artificial', 'intelligence', 'legaltech', 'technology', 'legal-tech'], legaltech: ['legal-tech', 'technology', 'ai', 'startup'], 'legal tech': ['legaltech'], technology: ['legaltech', 'digital'],
    kanooni: ['astra', 'rochak', 'dhungel'], astra: ['kanooni'], rochak: ['dhungel', 'kanooni'],
    cite: ['citation', 'nkp', 'kanoon', 'patrika', 'precedent'], citation: ['nkp', 'cite'], nkp: ['patrika', 'citation', 'precedent'],
    federal: ['federalism', 'province', 'provincial', 'local'], province: ['federal', 'provincial'],
    election: ['electoral', 'commission', 'vote'], parliament: ['legislature', 'house', 'sansad', 'bill'],
    amendment: ['amend', 'amended'], timeline: ['history', 'era', 'chronology'], history: ['era', 'timeline'],
    environment: ['environmental', 'forest', 'pollution', 'godavari'], corruption: ['ciaa', 'abuse', 'authority', 'bribery'],
    foreign: ['fitta', 'investment', 'fdi'], investment: ['fitta', 'foreign'], bank: ['banking', 'financial', 'bafia', 'rastra'],
    arbitration: ['adr', 'mediation', 'dispute'], mediation: ['arbitration', 'adr', 'melmilap'],
    trafficking: ['human', 'transportation'], child: ['children', 'juvenile', 'minor'], children: ['child'],
    secular: ['secularism', 'religion', 'hindu'], hindu: ['religion', 'secular', 'dharma'],
    abortion: ['reproductive', 'lakshmi', 'dhikta'], chhaupadi: ['menstruation', 'women', 'penal'],
    sentencing: ['punishment', 'sentence', 'penal'], death: ['capital', 'punishment', 'abolition']
  };
  Object.assign(SYN, {
    restaurant: ['hotel', 'hospitality', 'food', 'liquor', 'tourism', 'cafe'], restaurants: ['restaurant'], cafe: ['restaurant'], hotel: ['hospitality', 'tourism', 'restaurant'], hospitality: ['hotel', 'restaurant', 'tourism'],
    trademark: ['intellectual', 'brand', 'patent', 'mark'], brand: ['trademark'], ip: ['intellectual', 'trademark', 'patent', 'copyright'], patent: ['intellectual', 'trademark', 'design'], copyright: ['intellectual'],
    compliance: ['annual', 'return', 'agm', 'audit', 'ocr', 'filing'], licence: ['license', 'permit', 'registration'], license: ['licence', 'permit'], permit: ['licence', 'license'],
    franchise: ['brand', 'licensing', 'royalty'], shareholder: ['share', 'company'], director: ['company', 'board'], liquidation: ['winding', 'closure', 'company'], 'wind up': ['liquidation'],
    cheque: ['dishonour', 'bounce', 'negotiable'], bounce: ['cheque', 'dishonour'], loan: ['bank', 'debt', 'recovery'], debt: ['recovery', 'loan'], salary: ['wage', 'labour'], wage: ['labour', 'minimum'],
    fdi: ['foreign', 'investment', 'fitta'], investor: ['investment', 'foreign'], vat: ['tax', 'value'], gst: ['vat'],
    close: ['liquidation', 'winding', 'deregistration', 'closure', 'dissolution'], closing: ['close'], shut: ['close'], dissolve: ['liquidation', 'dissolution']
  });
  const stem = w => w.length > 4 ? w.replace(/(ations?|ings?|ies|es|s|ed|ly)$/, m => m === 'ies' ? 'y' : '') : w;
  const tokenize = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9ऀ-ॿ\s-]/g, ' ').split(/[\s-]+/).filter(w => w && !STOP.has(w)).map(stem);
  const KB = { entries: [], byId: new Map(), idf: new Map(), docs: [], avgLen: 1, meta: {}, news: [], newsMeta: {} };
  function buildIndex() {
    const df = new Map();
    KB.docs = KB.entries.map(e => {
      const tf = new Map(); const add = (t, w) => { for (const x of tokenize(t)) tf.set(x, (tf.get(x) || 0) + w); };
      add(e.title, 6); add((e.keywords || []).join(' '), 5); add(e.summary, 2.5); add(e.details, 1); add(e.category, 2);
      let len = 0; for (const v of tf.values()) len += v;
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      return { tf, len, title: new Set(tokenize(e.title)) };
    });
    const N = KB.docs.length; KB.avgLen = KB.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, N);
    for (const [t, n] of df) KB.idf.set(t, Math.log(1 + (N - n + 0.5) / (n + 0.5)));
  }
  function expand(query) {
    const q = query.toLowerCase(), terms = new Map();
    for (const t of tokenize(query)) terms.set(t, 1);
    for (const [k, vs] of Object.entries(SYN)) if (k.includes(' ') ? q.includes(k) : tokenize(k).some(t => terms.has(t))) for (const v of vs) { const s = stem(v); if (!terms.has(s)) terms.set(s, 0.45); }
    return terms;
  }
  const CORP_RE = /corporate|compan|commercial|restaurant|hospitality|hotel|tourism|trademark|patent|intellectual|copyright|compliance|contract|tax|vat|fdi|foreign investment|labou?r|employment|bank|securit|insolven|arbitration|consumer|franchise|licen[cs]|business|startup|share|director|insurance|cooperative|procurement|cheque|debt|fintech|e-commerce/i;
  const LIT_RE = /court|writ|procedure|appeal|evidence|bail|criminal|judgment|precedent|limitation|habeas|remedy/i;
  function focusBoost(e) {
    if (P.focus === 'corporate' && (/^(corp|com|lab|how)-/.test(e.id) || CORP_RE.test(e.id + ' ' + e.title + ' ' + (e.keywords || []).join(' ')))) return 1.35;
    if (P.focus === 'litigation' && (e.category === 'case' || e.category === 'court' || LIT_RE.test(e.title))) return 1.3;
    return 1;
  }
  function search(query, k = 8, opts = {}) {
    const terms = expand(query), years = (query.match(/\b(1[89]\d\d|20\d\d)\b/g) || []).map(Number), k1 = 1.4, b = 0.6;
    return KB.entries.map((e, i) => {
      if (opts.noNews && e.category === 'news') return { e, s: 0 };
      const d = KB.docs[i]; let s = 0;
      for (const [t, w] of terms) { const f = d.tf.get(t); if (!f) continue; s += w * (KB.idf.get(t) || 0) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / KB.avgLen)); }
      for (const y of years) { if (e.year === y) s *= 1.5; else if ((e.period || '').includes(String(y))) s *= 1.25; }
      if (s > 0) {
        let tb = 0, hit = 0; for (const [t, w] of terms) if (d.title.has(t)) { if (w === 1) tb += Math.min(2, KB.idf.get(t) || 0); hit++; }
        s *= 1 + 0.18 * tb;
        if (d.title.size) s *= 1 + 0.45 * Math.min(1, hit / d.title.size);
        if (e.category === 'case' && !opts.wantsCases) s *= 0.8;
      }
      if (s > 0 && P.focus !== 'general') s *= focusBoost(e);
      if (s > 0 && opts.howTo && (e.category === 'procedure' || /^(corp|how)-/.test(e.id))) s *= 1.35;
      if (e.category === 'news') s *= 0.7;
      return { e, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k);
  }

  // ---------- Nepal Kanoon Patrika: every published Supreme Court decision ----------
  const NKP = { items: [], docs: [], idf: new Map(), avgLen: 1, meta: null, shards: new Map(), ready: null, byNo: new Map() };
  const NEP = {
    rape: ['जबरजस्ती', 'करणी'], sexual: ['करणी', 'यौन'], murder: ['कर्तव्य', 'ज्यान'], homicide: ['कर्तव्य', 'ज्यान'], kill: ['ज्यान'], attempt: ['उद्योग'],
    writ: ['उत्प्रेषण', 'परमादेश', 'रिट'], habeas: ['बन्दीप्रत्यक्षीकरण'], mandamus: ['परमादेश'], certiorari: ['उत्प्रेषण'], prohibition: ['प्रतिषेध'], warranto: ['अधिकारपृच्छा'],
    partition: ['अंश'], ansha: ['अंश'], inheritance: ['अंश', 'अपुताली'], succession: ['अपुताली'], divorce: ['सम्बन्ध', 'विच्छेद'], marriage: ['विवाह'], polygamy: ['बहुविवाह'], maintenance: ['मानाचामल'], alimony: ['मानाचामल'], custody: ['थुना'], adoption: ['धर्मपुत्र'], dowry: ['दाइजो'],
    trafficking: ['मानव', 'बेचबिखन'], narcotic: ['लागु', 'औषध'], drug: ['लागु', 'औषध'], corruption: ['भ्रष्टाचार'], bribe: ['घुस', 'रिसवत'], bribery: ['घुस', 'रिसवत'], theft: ['चोरी'], robbery: ['डाँका'], fraud: ['ठगी'], cheating: ['ठगी'], forgery: ['कीर्ते', 'किर्ते', 'जालसाजी'], kidnapping: ['अपहरण'], acid: ['तेजाब'], arms: ['हातहतियार'], weapon: ['हातहतियार'], smuggling: ['तस्करी'], gold: ['सुन'], laundering: ['सम्पत्ति', 'शुद्धीकरण'], cybercrime: ['विद्युतीय', 'कारोबार'], electronic: ['विद्युतीय'], torture: ['यातना'], assault: ['कुटपिट'], arson: ['आगो'], abortion: ['गर्भपतन'], witchcraft: ['बोक्सी'], caste: ['जातीय', 'छुवाछुत'], untouchability: ['छुवाछुत'], domestic: ['घरेलु', 'हिंसा'], violence: ['हिंसा'], child: ['बालक', 'बालबालिका', 'नाबालक'], juvenile: ['बालबालिका'],
    land: ['जग्गा'], property: ['सम्पत्ति', 'जग्गा'], tenancy: ['मोही'], tenant: ['मोही'], registration: ['दर्ता'], deed: ['लिखत'], gift: ['बकसपत्र'], will: ['शेषपछिको', 'बकसपत्र'], mortgage: ['दृष्टिबन्धक', 'बन्धकी'], encroachment: ['खिचोला', 'अतिक्रमण'], boundary: ['साँध', 'सिमाना'], rent: ['भाडा', 'बहाल'], house: ['घर'], guthi: ['गुठी'], forest: ['वन'], possession: ['हक', 'भोग'], ownership: ['हक', 'स्वामित्व'],
    restaurant: ['होटल', 'रेष्टुरेन्ट', 'रेस्टुरेन्ट', 'खाद्य'], restaurants: ['होटल', 'रेष्टुरेन्ट', 'रेस्टुरेन्ट'], hotel: ['होटल'], hospitality: ['होटल', 'पर्यटन'], tourism: ['पर्यटन'], liquor: ['मदिरा', 'रक्सी', 'अन्तःशुल्क'], alcohol: ['मदिरा', 'रक्सी'], food: ['खाद्य'], licence: ['इजाजत', 'अनुमतिपत्र'], license: ['इजाजत', 'अनुमतिपत्र'], permit: ['अनुमति', 'इजाजत'], patent: ['पेटेन्ट'], design: ['डिजाइन'], director: ['सञ्चालक'], shareholder: ['सेयरधनी', 'शेयरधनी'], investment: ['लगानी'], fdi: ['विदेशी', 'लगानी'], investor: ['लगानी'], lease: ['बहाल', 'भाडा'], wage: ['पारिश्रमिक', 'तलब'], salary: ['तलब'], gratuity: ['उपदान'], franchise: ['फ्रेन्चाइज'], brand: ['ट्रेडमार्क'], commercial: ['व्यापार', 'कारोबार'], business: ['व्यापार', 'व्यवसाय', 'कारोबार'], partnership: ['साझेदारी'], firm: ['फर्म'], excise: ['अन्तःशुल्क'],
    tax: ['कर'], income: ['आयकर'], vat: ['मूल्य', 'अभिवृद्धि'], customs: ['भन्सार'], revenue: ['राजस्व'], company: ['कम्पनी'], bank: ['बैंक', 'बैङ्क', 'वित्तीय'], loan: ['ऋण', 'कर्जा', 'लेनदेन', 'असुली'], debt: ['ऋण', 'लेनदेन', 'असुली'], recovery: ['असुली', 'असुल', 'भराई'], repayment: ['असुली', 'भराई'], money: ['रकम', 'लेनदेन', 'बिगो'], promissory: ['तमसुक'], financial: ['वित्तीय'], finance: ['वित्तीय'], cheque: ['चेक'], contract: ['करार'], arbitration: ['मध्यस्थता'], insurance: ['बीमा'], cooperative: ['सहकारी'], tender: ['बोलपत्र', 'ठेक्का'], procurement: ['खरिद', 'बोलपत्र'], share: ['सेयर'], trademark: ['ट्रेडमार्क', 'व्यापार', 'चिह्न'], copyright: ['प्रतिलिपि'], consumer: ['उपभोक्ता'], compensation: ['क्षतिपूर्ति'], damages: ['क्षतिपूर्ति'], negligence: ['लापरवाही'],
    labour: ['श्रम', 'कर्मचारी'], labor: ['श्रम'], employee: ['कर्मचारी'], employment: ['रोजगार', 'सेवा'], dismissal: ['बर्खास्त', 'अवकाश'], retirement: ['अवकाश'], promotion: ['बढुवा'], pension: ['निवृत्तिभरण'], civil: ['निजामती'], service: ['सेवा'], teacher: ['शिक्षक'], university: ['विश्वविद्यालय'], school: ['विद्यालय'], education: ['शिक्षा'], foreign: ['वैदेशिक'], passport: ['राहदानी'], citizenship: ['नागरिकता'],
    election: ['निर्वाचन'], constitution: ['संविधान'], parliament: ['संसद'], ordinance: ['अध्यादेश'], government: ['सरकार'], minister: ['मन्त्री'], police: ['प्रहरी'], army: ['सेना'], judge: ['न्यायाधीश'], lawyer: ['अधिवक्ता'], court: ['अदालत'], contempt: ['अवहेलना'], defamation: ['बेइज्जती'], privacy: ['गोपनीयता'], information: ['सूचना'], expression: ['अभिव्यक्ति'], press: ['पत्रकार', 'प्रेस'], environment: ['वातावरण'], pollution: ['प्रदूषण'], health: ['स्वास्थ्य'], hospital: ['अस्पताल'], medical: ['चिकित्सा', 'उपचार'], disability: ['अपाङ्ग'], women: ['महिला'], woman: ['महिला'], daughter: ['छोरी'], widow: ['विधवा'], public: ['सार्वजनिक'], interest: ['सरोकार'],
    bail: ['धरौटी', 'थुनछेक'], detention: ['थुना', 'नजरबन्द'], evidence: ['प्रमाण'], confession: ['साबिती', 'बयान'], witness: ['साक्षी'], appeal: ['पुनरावेदन'], review: ['पुनरावलोकन', 'दोहोर्‍याई'], limitation: ['हदम्याद'], jurisdiction: ['क्षेत्राधिकार'], sentence: ['सजाय'], punishment: ['सजाय'], fine: ['जरिवाना'], prison: ['कैद'], acquittal: ['सफाइ'], conviction: ['कसुर'], offence: ['कसुर', 'अपराध'], crime: ['अपराध', 'कसुर'], precedent: ['नजिर'], interim: ['अन्तरिम'], order: ['आदेश'], execution: ['कार्यान्वयन']
  };
  Object.assign(NEP, {
    restaurant: ['होटल', 'रेष्टुरेन्ट', 'रेस्टुरेन्ट', 'खाद्य'], hotel: ['होटल'], hospitality: ['होटल', 'पर्यटन'], tourism: ['पर्यटन'], liquor: ['मदिरा', 'रक्सी', 'अन्तःशुल्क'], food: ['खाद्य'],
    licence: ['इजाजत', 'अनुमतिपत्र'], license: ['इजाजत', 'अनुमतिपत्र'], permit: ['अनुमति', 'इजाजत'], patent: ['पेटेन्ट'], design: ['डिजाइन'], director: ['सञ्चालक'], shareholder: ['सेयरधनी', 'शेयरधनी'],
    investment: ['लगानी'], fdi: ['विदेशी', 'लगानी'], lease: ['बहाल', 'भाडा'], wage: ['पारिश्रमिक', 'तलब'], salary: ['तलब'], gratuity: ['उपदान'], brand: ['ट्रेडमार्क'], business: ['व्यापार', 'व्यवसाय', 'कारोबार'], partnership: ['साझेदारी'], excise: ['अन्तःशुल्क']
  });
  const NSTOP = new Set(['समेत', 'को', 'का', 'की', 'ले', 'लाई', 'मा', 'बाट', 'र', 'छ', 'हो', 'भन्ने', 'गरी', 'गरेको', 'भएको', 'हुने', 'नै', 'पनि', 'यो', 'त्यो', 'सो', 'उक्त', 'भनी', 'गर्ने', 'गरिएको', 'तथा', 'वा', 'मुद्दा', 'श्री', 'निज', 'हुन', 'गर्न', 'भई', 'गरे', 'अन्य', 'जो', 'चाहिने', 'गरिपाऊँ', 'गरिपाउँ', 'लगायत', 'सहित']);
  const ntok = s => String(s || '').toLowerCase().replace(/[।,;:()\[\]"'“”‘’\-–\/.?!#]/g, ' ').split(/\s+/).filter(Boolean)
    .map(w => (w.length > 4 && /[ऀ-ॿ]/.test(w)) ? w.replace(/(हरूको|हरूका|हरूले|हरूलाई|हरूमा|हरू|हरु|समेत|सम्म|देखि|बाट|लाई|ले|को|का|की)$/, '') : w)
    .filter(w => w.length > 1 && !NSTOP.has(w) && !STOP.has(w)).map(w => /^[a-z0-9]+$/.test(w) ? stem(w) : w);
  const NKP_CORP_RE = /लेनदेन|कम्पनी|करार|बैंक|बैङ्क|वित्तीय|आयकर|मूल्य अभिवृद्धि|अन्तःशुल्क|राजस्व|भन्सार|बीमा|ट्रेडमार्क|ट्रेड मार्क|व्यापारिक चिह्न|पेटेन्ट|प्रतिलिपि|श्रम|कामदार|बोलपत्र|ठेक्का|चेक|सेयर|शेयर|मध्यस्थ|उपभोक्ता|होटल|रेष्टुरेन्ट|रेस्टुरेन्ट|सहकारी|ऋण|कर्जा|असुल|बिगो|घरबहाल|लगानी|धितो|तमसुक|दामासाही|विदेशी विनिमय|कारोबार/;
  function nkpBuild() {
    const df = new Map();
    NKP.docs = NKP.items.map(it => {
      const tf = new Map(); const add = (t, w) => { for (const x of ntok(t)) tf.set(x, (tf.get(x) || 0) + w); };
      add(it[2], 5); add(it[8], 1); add(it[6], 1.5); add(it[7], 0.5);
      let len = 0; for (const v of tf.values()) len += v;
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      return { tf, len, subj: new Set(ntok(it[2])) };
    });
    const N = NKP.docs.length; NKP.avgLen = NKP.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, N);
    for (const [t, n] of df) NKP.idf.set(t, Math.log(1 + (N - n + 0.5) / (n + 0.5)));
  }
  function nkpTerms(query) {
    const terms = new Map();
    for (const t of ntok(query)) if (/[ऀ-ॿ]/.test(t)) terms.set(t, 1);
    for (const w of query.toLowerCase().split(/[^a-z]+/)) { const k = w.replace(/s$/, ''); for (const key of [w, k]) if (NEP[key]) for (const v of NEP[key]) terms.set(v, Math.max(terms.get(v) || 0, 0.9)); }
    return terms;
  }
  function nkpSearch(query, k = 8, filter) {
    if (!NKP.items.length) return [];
    const terms = nkpTerms(query), years = (query.match(/\b(20[0-8]\d)\b/g) || []).map(Number), k1 = 1.4, b = 0.5, out = [];
    for (let i = 0; i < NKP.items.length; i++) {
      const it = NKP.items[i]; if (filter && !filter(it)) continue;
      const d = NKP.docs[i]; let s = 0;
      for (const [t, w] of terms) { const f = d.tf.get(t); if (!f) continue; s += w * (NKP.idf.get(t) || 0) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / NKP.avgLen)); }
      if (s <= 0) continue;
      let inSubj = 0; for (const [t, w] of terms) if (d.subj.has(t)) inSubj += w * (NKP.idf.get(t) || 0);
      s += 1.2 * inSubj;
      for (const y of years) if (it[3] === y || it[4] === y) s *= 1.5;
      if (P.focus === 'corporate' && NKP_CORP_RE.test(it[2])) s *= 1.3;
      out.push({ it, s });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, k);
  }
  function nkpLoad() {
    if (NKP.ready) return NKP.ready;
    NKP.ready = fetch('nkp/index.json').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return; NKP.meta = d.meta; NKP.items = d.items; for (const it of NKP.items) NKP.byNo.set(it[0], it); nkpBuild();
      updateCounts(); if (activeView() === 'home') renderHome(); if (activeView() === 'cases') renderCases(true);
    }).catch(() => {});
    return NKP.ready;
  }
  async function nkpRecord(no) {
    const it = NKP.byNo.get(no); if (!it) return null;
    const y = it[3] || 0;
    if (!NKP.shards.has(y)) NKP.shards.set(y, fetch(`nkp/y${y}.json`).then(r => r.json()).catch(() => ({})));
    return (await NKP.shards.get(y))[String(no)] || null;
  }
  const nkpCite = r => `ने.का.प. ${r.bs_year || ''}${r.vol ? ', भाग ' + r.vol : ''}${r.issue ? ', अंक ' + r.issue : ''}, निर्णय नं. ${r.no}`;
  const nkpRow = it => `<button class="row" data-nkp="${it[0]}"><div class="meta"><span class="chip c-${esc(it[6])}">${esc(it[6])}</span>Decision ${it[0]} · ${esc(it[5] || '')} BS${esc(adOf(it[5]))}${it[7] ? ' · ' + esc(it[7]) : ''}</div><h3>${esc(it[2])}</h3>${it[8] ? `<p>${esc(it[8])}…</p>` : ''}</button>`;
  function nkpDoc(r) {
    const list = a => a && a.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    return `<div class="doc"><div class="tags"><span class="chip c-${esc(r.type)}">${esc(r.type)}</span>${r.ad_year ? `<span class="chip year">${r.ad_year}</span>` : ''}<span class="chip">Supreme Court · NKP</span></div>
      <h2>Decision ${r.no}: ${esc(r.subject)}</h2>
      <p class="cite">${esc(nkpCite(r))} · decided ${esc(r.date_bs || '')} BS${esc(adOf(r.date_bs))}${r.bench ? ' · ' + esc(r.bench) : ''}${r.case_nos && r.case_nos.length ? ' · ' + r.case_nos.map(esc).join(', ') : ''}</p>
      ${r.judges && r.judges.length ? `<p><b>Bench:</b> ${r.judges.map(esc).join(', ')}</p>` : ''}
      ${r.parties && r.parties.length ? `<div class="parties">${r.parties.map(p => `<div>${esc(p)}</div>`).join('')}</div>` : ''}
      ${r.headnotes && r.headnotes.length ? `<h3>Principle (नजिर)</h3>${r.headnotes.map((h, i) => `<blockquote>${esc(h)}${r.headnote_refs && r.headnote_refs[i] ? ` <small>(${esc(r.headnote_refs[i])})</small>` : ''}</blockquote>`).join('')}` : '<p class="cite">No headnote was published for this decision.</p>'}
      ${r.laws && r.laws.length ? `<h3>Law applied</h3>${list(r.laws)}` : ''}
      ${r.precedents && r.precedents.length ? `<h3>Precedents relied on</h3>${list(r.precedents)}` : ''}
      ${r.counsel && r.counsel.length ? `<h3>Counsel</h3>${list(r.counsel)}` : ''}
      ${r.excerpt ? `<h3>Opening of the judgment</h3><p>${esc(r.excerpt)}…</p>` : ''}
      <div class="sources"><a href="${esc(r.url)}" target="_blank" rel="noopener">Read the full judgment on nkp.gov.np ↗</a></div></div>`;
  }
  async function openNkp(no) {
    showDetail('<p class="cite">Loading…</p>');
    const r = await nkpRecord(no);
    showDetail(r ? nkpDoc(r) : '<p>Could not load this decision.</p>');
  }

  // ---------- Supreme Court Bulletin: per-decision summaries from 431 fortnightly issues ----------
  const BUL = { items: [], docs: [], idf: new Map(), avgLen: 1, meta: null, shards: new Map(), ready: null, metaReady: null, byId: new Map() };
  function bulMeta() { if (!BUL.metaReady) BUL.metaReady = fetch('bul/meta.json').then(r => r.ok ? r.json() : null).then(m => { if (m && !BUL.meta) BUL.meta = m; updateCounts(); if (activeView() === 'home') renderHome(); }).catch(() => {}); return BUL.metaReady; }
  function bulLoad() {
    if (BUL.ready) return BUL.ready;
    BUL.ready = fetch('bul/index.json').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return; BUL.meta = d.meta; BUL.items = d.items; for (const it of BUL.items) BUL.byId.set(it[0], it);
      const df = new Map();
      BUL.docs = BUL.items.map(it => {
        const tf = new Map(); const add = (t, w) => { for (const x of ntok(t)) tf.set(x, (tf.get(x) || 0) + w); };
        add(it[2], 4); add(it[3], 1.2); add(it[8], 1);
        let len = 0; for (const v of tf.values()) len += v;
        for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
        return { tf, len, subj: new Set(ntok(it[2])) };
      });
      const N = BUL.docs.length; BUL.avgLen = BUL.docs.reduce((a, x) => a + x.len, 0) / Math.max(1, N);
      for (const [t, n] of df) BUL.idf.set(t, Math.log(1 + (N - n + 0.5) / (n + 0.5)));
      updateCounts(); if (activeView() === 'cases' && casesSrc === 'bul') renderCases(true);
    }).catch(() => {});
    return BUL.ready;
  }
  function bulSearch(query, k = 8, filter) {
    if (!BUL.items.length) return [];
    const terms = nkpTerms(query), k1 = 1.3, b = 0.55, out = [];
    if (!terms.size) return [];
    for (let i = 0; i < BUL.items.length; i++) {
      const it = BUL.items[i]; if (filter && !filter(it)) continue;
      const d = BUL.docs[i]; let s = 0;
      for (const [t, w] of terms) { const f = d.tf.get(t); if (!f) continue; s += w * (BUL.idf.get(t) || 0) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / BUL.avgLen)); }
      if (s <= 0) continue;
      let inSubj = 0; for (const [t, w] of terms) if (d.subj.has(t)) inSubj += w * (BUL.idf.get(t) || 0);
      s += inSubj;
      if (P.focus === 'corporate' && NKP_CORP_RE.test(it[2] + ' ' + it[3] + ' ' + it[8])) s *= 1.25;
      out.push({ it, s });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, k);
  }
  async function bulRecord(id) {
    const it = BUL.byId.get(id); if (!it) return null;
    const sr = it[7];
    if (!BUL.shards.has(sr)) BUL.shards.set(sr, fetch(`bul/s${sr}.json`).then(r => r.json()).catch(() => ({})));
    return (await BUL.shards.get(sr))[id] || null;
  }
  const bulRow = it => `<button class="row" data-bul="${esc(it[0])}"><div class="meta"><span class="chip c-${esc(it[6])}">${esc(it[6])}</span>${esc(it[1])}${it[4] ? ' · decided ' + esc(it[4]) + esc(adOf(it[4])) : ''} · Bulletin ${esc((BUL.meta && BUL.meta.labels && BUL.meta.labels[it[7]]) || '')}</div><h3>${esc(it[2])}${it[3] ? ` <span style="color:var(--faint);font-weight:400">·</span> ${esc(it[3])}` : ''}</h3>${it[8] ? `<p>${esc(it[8].slice(0, 220))}…</p>` : ''}</button>`;
  function bulDoc(r) {
    const b = r.bulletin || {};
    const paras = String(r.summary || '').split(/(?<=।)\s+/).reduce((acc, x) => { const last = acc[acc.length - 1]; if (last && last.length < 500) acc[acc.length - 1] = last + ' ' + x; else acc.push(x); return acc; }, []);
    return `<div class="doc"><div class="tags"><span class="chip c-${esc(r.type)}">${esc(r.type)}</span><span class="chip">Supreme Court Bulletin</span>${r.bench_kind ? `<span class="chip">${esc(r.bench_kind)}</span>` : ''}</div>
      <h2>${esc(r.case_type || 'Decision')}</h2>
      ${r.parties ? `<p class="lede">${esc(r.parties)}</p>` : ''}
      <p class="cite">${esc(r.case_no)}${r.decided_bs ? ' · decided ' + esc(r.decided_bs) + ' BS' + esc(adOf(r.decided_bs)) : ''} · सर्वोच्च अदालत बुलेटिन ${esc(b.year || '')} ${esc(b.month || '')}, वर्ष ${esc(b.volume || '')}, अंक ${esc(b.issue || '')} (पूर्णाङ्क ${esc(b.serial || '')})</p>
      ${r.bench ? `<p><b>Bench:</b> ${esc(r.bench)}</p>` : ''}
      <h3>Summary of the decision</h3>${paras.map(x => `<p>${esc(x)}</p>`).join('')}
      <div class="sources"><a href="${esc(r.pdf)}" target="_blank" rel="noopener">Open the bulletin issue (PDF) ↗</a> · Text extracted from the court’s PDF; check the original before citing.</div></div>`;
  }
  async function openBul(id) {
    showDetail('<p class="cite">Loading…</p>');
    await bulLoad(); const r = await bulRecord(id);
    showDetail(r ? bulDoc(r) : '<p>Could not load this summary.</p>');
  }

  // ---------- High Court (and Special Court) decisions from public cause lists ----------
  const HC = { meta: null, metaReady: null, shards: new Map(), idx: null, idxReady: null, subj: null, subjReady: null };
  const OUTCOME_EN = { 'शुरु सदर': 'lower court upheld', 'शुरू सदर': 'lower court upheld', 'सदर': 'upheld', 'केही उल्टी': 'partly reversed', 'केही उल्टि': 'partly reversed', 'उल्टी': 'reversed', 'शुरु उल्टी': 'lower court reversed', 'रिट खारेज': 'writ dismissed', 'रिट जारी': 'writ issued', 'आंशिक रिट जारी': 'writ partly issued', 'दाबी नपुग्ने': 'claim fails', 'दाबी पुग्ने': 'claim succeeds', 'पुनरावेदन फिर्ता': 'appeal withdrawn', 'पुनरावेदन जिकिर नपुग्ने': 'appeal fails', 'पुनः इन्साफको लागि पठाउने': 'sent back for retrial', 'खारेज': 'dismissed', 'तामेली': 'shelved', 'मिलापत्र': 'settled', 'निवेदन खारेज': 'petition dismissed' };
  const outEn = o => OUTCOME_EN[o] || OUTCOME_EN[String(o).replace(/‍|‌/g, '')] || '';
  function hcMeta() { if (!HC.metaReady) HC.metaReady = fetch('courts/meta.json').then(r => r.ok ? r.json() : null).then(m => { HC.meta = m; updateCounts(); const b = document.querySelector('#casesSource [data-src="hc"]'); if (b && m) b.textContent = m.by_level && m.by_level.dc ? 'High & District Courts' : 'High Courts'; if (activeView() === 'home') renderHome(); }).catch(() => {}); return HC.metaReady; }
  function hcMonth(slug, ym) { const k = `${slug}/${ym}`; if (!HC.shards.has(k)) HC.shards.set(k, fetch(`courts/m/${k}.json`).then(r => r.ok ? r.json() : { j: [], r: [] }).then(d => d.r.map(x => { const y = x.slice(); y[6] = d.j[x[6]] || ''; return y; })).catch(() => [])); return HC.shards.get(k); }
  async function hcShard(slug, y) { await hcMeta(); const c = HC.meta && HC.meta.courts[slug]; if (!c) return []; const ms = Object.keys(c.months).filter(m => m.startsWith(String(y))).sort().reverse(); return (await Promise.all(ms.map(m => hcMonth(slug, m)))).flat(); }
  const hcYears = slug => { const c = HC.meta && HC.meta.courts[slug]; return c ? [...new Set(Object.keys(c.months).map(m => m.slice(0, 4)))].sort().reverse() : []; };
  async function hcLookup(no) { const pre = no.slice(0, 6); if (!HC.idx) HC.idx = new Map(); if (!HC.idx.has(pre)) HC.idx.set(pre, fetch(`courts/idx/${pre}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}))); return (await HC.idx.get(pre))[no] || []; }
  const HC_SUBJ = new Map();
  function hcSubjects(lv) { if (!HC_SUBJ.has(lv)) HC_SUBJ.set(lv, fetch(`courts/subjects-${lv}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}))); return HC_SUBJ.get(lv); }
  const hcName = slug => (HC.meta && HC.meta.courts[slug]) ? HC.meta.courts[slug].en : slug;
  // which court levels actually have data, in words ("High Courts and the Special Court")
  const hcLevels = () => { const b = (HC.meta && HC.meta.by_level) || {}; const w = [b.hc && 'High Courts', b.special && 'the Special Court', b.dc && 'District Courts'].filter(Boolean); return w.length ? w.join(w.length > 2 ? ', ' : ' and ').replace(/, (?=[^,]*$)/, ' and ') : 'High Courts'; };
  const DC_NOTE = 'The Special Court’s and District Courts’ cause lists are not available online at present (the court site returns an error for them), so their decisions are not included yet. They are added automatically once the lists return.';
  const hcRow = (r, slug) => `<div class="row"><div class="meta">${r[5] ? `<span class="chip c-case">${esc(r[5])}</span>` : ''}${esc(r[0])} · decided ${esc(fmtBs(r[1]))} BS${esc(adOf(r[1]))} · ${esc(hcName(slug))} · <a href="https://supremecourt.gov.np/court/${esc(slug)}/" target="_blank" rel="noopener" title="Decision record from the court's public cause list, not the judgment">cause list ↗</a></div><h3>${esc(r[2])} <span style="color:var(--faint);font-weight:400">·</span> ${esc(r[3])} <span style="color:var(--faint);font-weight:400">v.</span> ${esc(r[4])}</h3><p>${outEn(r[5]) ? esc(outEn(r[5])) + ' · ' : ''}${esc(r[6] || '')}${r[9] ? ' · ' + esc(r[9]) : ''}</p></div>`;
  // match a question to High Court subjects ("लेनदेन", "चेक अनादर" ...) for outcome statistics
  async function hcStats(query, lv = 'hc') {
    await hcMeta(); const subjects = await hcSubjects(lv); if (!subjects) return null;
    const terms = [...nkpTerms(query).keys()].filter(t => t.length > 1); if (!terms.length) return null;
    let best = null;
    for (const [s, v] of Object.entries(subjects)) {
      const toks = ntok(s); let hit = 0; for (const t of terms) if (toks.includes(t) || s.includes(t)) hit++;
      if (!hit || v.n < 20) continue;   // tiny subjects are usually misspellings; never let them win
      const score = hit / Math.max(1, toks.length) + Math.log10(v.n) / 4;
      if (!best || score > best.score) best = { s, v, score };
    }
    return best && (best.v.o ?? best.v.n) >= 5 ? best : null;
  }

  // ---------- Supreme Court upload register (every judgment uploaded since 2078 BS) ----------
  const SC = { items: [], meta: null, ready: null, metaReady: null };
  const SC_TYPE = { CR: 'criminal', CI: 'civil', WO: 'writ', WH: 'writ', WS: 'writ', WF: 'writ', WC: 'writ', RB: 'review', RC: 'review', RE: 'review', RV: 'review', NF: 'review', FN: 'review', RI: 'writ' };
  const SC_CORP_RE = /बैंक|बैङ्क|फाइनान्स|फाईनान्स|कम्पनी|प्रा\.?\s*लि|प्रा\. ?लि|लिमिटेड|लि\.|इन्स्योरेन्स|इन्सुरेन्स|बीमा|सहकारी|होटल|उद्योग|ट्रेडर्स|ट्रेडिङ|इन्टरनेशनल|इन्टरनेसनल|ग्रुप|कर्पोरेशन|राजस्व|कर कार्यालय|करदाता|भन्सार|टेलिकम|एयरलाइन्स|सेन्टर|मार्केटिङ/;
  const scType = no => SC_TYPE[(String(no).match(/-([A-Z]{2})-/) || [])[1]] || 'other';
  const fmtBs = d => { d = String(d || ''); return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d; };
  function scMeta() { if (!SC.metaReady) SC.metaReady = fetch('sc/meta.json').then(r => r.ok ? r.json() : null).then(m => { SC.meta = m; updateCounts(); if (activeView() === 'home') renderHome(); }).catch(() => {}); return SC.metaReady; }
  function scLoad() {
    if (SC.ready) return SC.ready;
    SC.ready = fetch('sc/index.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; SC.items = d.items; SC.meta = d.meta; }).catch(() => {});
    return SC.ready;
  }
  const normNo = s => DEV(s).toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-');
  function scSearch(q, filter, k = 400) {
    const nq = normNo(q), out = [];
    const isNo = /^\d{2,4}-[A-Z]{2}(-\d{0,5})?$/.test(nq) || /^\d{3,4}-[A-Z]{0,2}$/.test(nq);
    const words = q.trim().split(/\s+/).filter(w => w.length > 1);
    for (const it of SC.items) {
      if (filter && !filter(it)) continue;
      if (!q.trim()) { out.push(it); continue; }
      if (isNo ? it[0].startsWith(nq) || it[0] === nq : words.every(w => (it[4] + ' ' + it[5] + ' ' + it[0]).includes(w))) out.push(it);
      if (out.length >= k && q.trim()) break;
    }
    return out;
  }
  const scWord = it => `https://supremecourt.gov.np/lic/viewWord.php?case_id=${it[1]}&hearing_date=${it[3]}`;
  const scPdf = it => `https://supremecourt.gov.np/lic/viewpdf.php?case_id=${it[1]}&hearing_date=${it[3]}`;
  const scRow = it => `<div class="row"><div class="meta"><span class="chip c-${scType(it[0])}">${scType(it[0])}</span>${esc(it[0])} · decided ${esc(fmtBs(it[3]))} BS${esc(adOf(it[3]))} · registered ${esc(fmtBs(it[2]))}${esc(adOf(it[2]))}</div><h3>${esc(it[4])} <span style="color:var(--faint);font-weight:400">v.</span> ${esc(it[5])}</h3><p>${it[6] ? `<a href="${scWord(it)}" target="_blank" rel="noopener">Full judgment ↗</a>` : ''}${it[6] && it[7] ? ' · ' : ''}${it[7] ? `<a href="${scPdf(it)}" target="_blank" rel="noopener">PDF ↗</a>` : ''}</p></div>`;

  // ---------- library: acts, regulations, important decisions, bulletins ----------
  const LIB = { items: [], meta: null, ready: null };
  const LIB_LABEL = { act: 'Act', regulation: 'Regulation', ordinance: 'Ordinance', order: 'Order', policy: 'Policy', treaty: 'Treaty', directive: 'Directive', procedure: 'Procedure', code: 'Code', constitution: 'Constitution', document: 'Document', 'important decision': 'Important decision', bulletin: 'Bulletin' };
  function libLoad() { if (!LIB.ready) LIB.ready = fetch('library.json').then(r => r.ok ? r.json() : null).then(d => { if (d) { LIB.items = d.items; LIB.meta = d.meta; updateCounts(); } }).catch(() => {}); return LIB.ready; }
  function libSearch(q, k = 6) {
    const terms = [...nkpTerms(q).keys()].filter(t => t.length > 1), raw = q.toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/).filter(w => w.length > 2 && !STOP.has(w));
    if (!terms.length && !raw.length) return [];
    const out = [];
    for (const it of LIB.items) {
      const hay = (it[1] + ' ' + it[5] + ' ' + it[2]).toLowerCase(); let s = 0;
      for (const t of terms) if (hay.includes(t)) s += /[ऀ-ॿ]/.test(t) ? 2 : 1;
      for (const w of raw) if (hay.includes(w)) s += 1;
      if (/ऐन|नियमावली|संहिता/.test(it[1]) && /\b(act|rule|regulation|code|law)s?\b/i.test(q)) s += 0.5;
      if (s >= 2) out.push({ it, s });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, k);
  }
  const libRow = it => `<div class="row"><div class="meta"><span class="chip c-${it[0] === 'bulletin' || it[0] === 'important decision' ? 'case' : 'act'}">${esc(LIB_LABEL[it[0]] || it[0])}</span>${esc(it[2] || '')}</div><h3>${esc(it[1])}</h3><p>${it[4] ? `<a href="${esc(it[4])}" target="_blank" rel="noopener">Official text ↗</a> · ` : ''}<a href="${esc(it[3])}" target="_blank" rel="noopener">Source page ↗</a>${it[5] && it[0] === 'important decision' ? ' · ' + esc(it[5]) : ''}</p></div>`;

  // ---------- counts ----------
  function totals() {
    const notes = KB.entries.filter(e => e.category !== 'news').length, hc = HC.meta ? HC.meta.count : 0, bul = BUL.meta ? BUL.meta.count : 0, nkp = NKP.meta ? NKP.meta.count : 0, sc = SC.meta ? SC.meta.count : 0, news = KB.news.length, lib = LIB.meta ? LIB.meta.count : 0;
    return { notes, nkp, sc, bul, hc, news, lib, all: notes + nkp + sc + bul + hc + news + lib };
  }
  function updateCounts() {
    const t = totals();
    $('kbCount').textContent = t.all ? `Knowledge base · ${t.all.toLocaleString()} items` : 'Knowledge base';
  }

  // ---------- views ----------
  const activeView = () => (document.querySelector('.tab.active') || {}).dataset?.view || 'home';
  function go(v) {
    document.querySelectorAll('.tab').forEach(t => { t.classList.toggle('active', t.dataset.view === v); t.setAttribute('aria-selected', t.dataset.view === v ? 'true' : 'false'); });
    document.querySelectorAll('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
    const r = { home: renderHome, explore: renderExplore, timeline: renderTimeline, latest: renderLatest, cases: () => renderCases(true), customize: fillCustomize }[v];
    if (r) r();
    if (v === 'chat') setTimeout(() => $('input').focus(), 50);
    try { history.replaceState(null, '', v === 'home' ? location.pathname : '#' + v); } catch {}
  }
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.view)));
  document.querySelector('[data-goto="home"]').addEventListener('click', e => { e.preventDefault(); go('home'); });

  // detail sheet
  let detailReturn = null;
  function showDetail(html) { const open = !$('detail').classList.contains('hidden'); if (!open) detailReturn = document.activeElement; $('detailBody').innerHTML = html; $('detail').classList.remove('hidden'); $('detailClose').focus(); }
  const hideDetail = () => { if ($('detail').classList.contains('hidden')) return; $('detail').classList.add('hidden'); if (detailReturn && detailReturn.focus) detailReturn.focus(); detailReturn = null; };
  $('detailClose').addEventListener('click', hideDetail);
  $('detail').addEventListener('click', e => { if (e.target === $('detail')) hideDetail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideDetail(); });
  function entryDoc(e) {
    const sources = (e.sources || []).filter(s => s && s.title).map(s => s.url ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>` : `<li>${esc(s.title)}</li>`).join('');
    const related = (e.related || []).map(id => KB.byId.get(id)).filter(Boolean).map(r => `<button data-open="${esc(r.id)}">${esc(r.title)}</button>`).join('');
    return `<div class="doc"><div class="tags"><span class="chip c-${esc(e.category)}">${esc(e.category)}</span>${e.period ? `<span class="chip year">${esc(e.period)}</span>` : ''}</div>
      <h2>${esc(e.title)}</h2><p class="lede">${inline(e.summary)}</p>${md(e.details)}
      ${sources ? `<div class="sources"><b>Sources</b><ul>${sources}</ul></div>` : ''}
      ${related ? `<div class="sources"><b>Related</b><div class="related">${related}</div></div>` : ''}</div>`;
  }
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) { const en = KB.byId.get(o.dataset.open); if (en) showDetail(entryDoc(en)); return; }
    const n = e.target.closest('[data-nkp]'); if (n) { openNkp(Number(n.dataset.nkp)); return; }
    const bl = e.target.closest('[data-bul]'); if (bl) { openBul(bl.dataset.bul); return; }
  });

  // ---------- conversation ----------
  const messagesEl = $('messages'), input = $('input'), form = $('chatForm'), sendBtn = $('sendBtn'), scrollEl = $('chatScroll');
  const convo = { topic: '', label: '', best: null, hits: [], nkp: [], offered: null };
  const ASPECTS = [
    { re: /\b(fees?|cost|costs|charges?|price|how much|amount|rs\.?|npr|tax rate)\b|शुल्क|दस्तुर/i, label: 'fees and costs', find: /\b(fee|fees|cost|rs\.?|npr|rupees?|charge|lakh|crore|per cent|%|stamp duty|levy|rate)\b|रु\.?|शुल्क|दस्तुर/i },
    { re: /\b(time|timeline|how long|deadline|days?|months?|when|duration|limitation)\b|म्याद|हदम्याद/i, label: 'timing and deadlines', find: /\b(\d+\s*(days?|months?|years?|weeks?)|within|deadline|by the end|before|annual|renew|expir|limitation|period)\b|म्याद/i },
    { re: /\b(documents?|papers?|paperwork|forms?|what do i need|requirements?|checklist)\b|कागजात/i, label: 'documents', find: /\b(document|certificate|copy|copies|form|application|attach|submit|citizenship|pan|moa|aoa|registration certificate|lease|letter)\b|कागजात/i },
    { re: /\b(penalt|fine|punish|sanction|consequence|offen[cs]e|liabilit)/i, label: 'penalties and liability', find: /\b(penalt|fine|imprison|punish|liab|sanction|offen[cs]e|seal|cancel|revok)/i },
    { re: /\b(who|which office|where|authority|department|regulator|apply)\b/i, label: 'the authority', find: /\b(department|office|ministry|board|authority|registrar|municipality|ward|court|commission|bank|council)\b/i },
    { re: /\b(case|cases|precedent|court said|ruling|decisions?)\b/i, label: 'cases', find: null }
  ];
  function aspectAnswer(aspect, entries) {
    const found = [];
    for (const e of entries) {
      const sents = plain(String(e.details || '').replace(/\n+/g, ' ')).split(/(?<=[.!?])\s+(?=[A-Z"(])/);
      for (const x of sents) if (aspect.find.test(x) && x.length > 30 && x.length < 420 && !found.some(f => f.s === x)) found.push({ s: x, e });
      if (found.length >= 6) break;
    }
    return found.slice(0, 5);
  }
  const isNe = s => /[ऀ-ॿ]/.test(s);
  const scrollDown = () => { scrollEl.scrollTop = scrollEl.scrollHeight; };
  function addUser(text) { $('chatEmpty').classList.add('hidden'); const d = document.createElement('div'); d.className = 'msg user'; d.innerHTML = `<div class="bubble">${esc(text)}</div>`; messagesEl.appendChild(d); scrollDown(); }
  function addBot() { const d = document.createElement('div'); d.className = 'msg bot'; d.innerHTML = '<div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div>'; messagesEl.appendChild(d); scrollDown(); return d.querySelector('.bubble'); }
  async function reveal(bubble, blocks, followups) {
    await sleep(380 + Math.min(700, blocks.join('').length / 12));
    bubble.innerHTML = '';
    for (const b of blocks) { if (!b) continue; bubble.insertAdjacentHTML('beforeend', b); scrollDown(); await sleep(110); }
    if (followups && followups.length) { bubble.insertAdjacentHTML('beforeend', `<div class="followups">${followups.map(f => `<button data-say="${esc(f.say)}"${f.rq ? ` data-rq="${esc(f.rq)}"` : ''}>${esc(f.label)}</button>`).join('')}</div>`); scrollDown(); }
  }
  messagesEl.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) ask(b.dataset.say, b.dataset.rq ? { retrieve: b.dataset.rq } : {}); });

  function keyPoints(details, summary) {
    const lines = String(details || '').split('\n');
    let pts = lines.filter(l => /^\s*([-*+]|\d+[.)])\s+/.test(l)).map(l => l.replace(/^\s*([-*+]|\d+[.)])\s+/, '').trim()).filter(l => l.length > 25);
    if (pts.length >= 2) return pts.slice(0, 4);
    const sents = plain(lines.filter(l => !/^\s*[#|>]/.test(l)).join(' ')).split(/(?<=[.!?])\s+(?=[A-Z"(])/).map(s => s.trim()).filter(s => s.length > 50 && s.length < 320);
    const sumStart = plain(summary).slice(0, 40);
    const scored = sents.filter(s => !s.startsWith(sumStart)).map((s, i) => ({ s, w: (/\d/.test(s) ? 2 : 0) + (/\b(must|required|within|days|fee|section|registr|apply|court|held|ruled|deadline|penalt|licen[cs]e|permit|approval|file|submit)\w*/i.test(s) ? 2 : 0) - i * 0.15 }));
    return scored.sort((a, b) => b.w - a.w).slice(0, 3).map(x => x.s);
  }
  function practiceTip(details) {
    const m = String(details || '').match(/(?:\*\*)?(?:practice tip|in practice|practical note|tip)(?:\*\*)?\s*[:.—-]\s*(?:\*\*)?\s*([^\n]{40,400})/i);
    return m ? plain(m[1]) : '';
  }
  const opener = q => {
    if (isNe(q)) return 'यसबारे छोटकरीमा:';
    const t = q.trim().toLowerCase();
    if (/^how\b/.test(t)) return pick(t, ['Here’s how it works.', 'Here’s the process, in short.']);
    if (/^(what|which)\b/.test(t)) return pick(t, ['Here’s the short version.', 'In short:']);
    if (/^(can|is|are|does|do|should|must|may|will)\b/.test(t)) return pick(t, ['Let me walk you through it.', 'Short answer first, then the detail.']);
    if (/^(why)\b/.test(t)) return 'Here’s the reasoning.';
    return pick(t, ['Here’s what I found.', 'Here’s what the knowledge base says.']);
  };
  const pick = (seed, arr) => arr[hash(seed) % arr.length];

  async function respond(q, rq) {
    const t = q.trim(), tl = t.toLowerCase(), name = firstName(P.name);
    // small talk
    if (/^(hi|hello|hey|namaste|namaskar|good (morning|afternoon|evening))\b/.test(tl) && t.length < 40)
      return { blocks: [`<p>Namaste${name ? ', ' + esc(name) : ''}! What are you working on today? I can explain a law or a procedure, look up a Supreme Court case by number or party, or pull the decisions on a topic.</p>`] };
    if (/^(thanks|thank you|thank u|dhanyabad|dhanyavad|धन्यवाद|great|perfect|nice|cool)\b/.test(tl) && t.length < 40)
      return { blocks: ['<p>Happy to help. Anything else on this, or something new?</p>'] };
    if (/(who are you|what can you do|what do you know|how do you work|^help$)/.test(tl)) {
      const x = totals();
      return { blocks: [`<p>I’m your research desk for Nepal law. I answer from a knowledge base of <b>${x.all.toLocaleString()}</b> items: ${x.notes.toLocaleString()} written notes on laws, procedures and practice, ${x.nkp.toLocaleString()} published Supreme Court decisions from Nepal Kanoon Patrika, ${x.sc.toLocaleString()} Supreme Court judgments uploaded since 2078 BS, ${x.bul.toLocaleString()} decision summaries from the Supreme Court Bulletin, ${x.hc.toLocaleString()} decisions of the ${hcLevels()} with their outcomes, ${x.lib.toLocaleString()} laws and official court publications, and the week’s legal headlines.</p>`, `<p>Ask in plain English or Nepali. You can follow up with “tell me more” or “show me the cases”, or type a case number like <code>079-CI-0473</code>.</p>`] };
    }
    // follow-ups that act on the last topic
    if (convo.offered && /^(yes|yeah|yep|sure|ok|okay|please|go ahead|हो|हुन्छ)\b/.test(tl) && t.length < 30) return respond(convo.offered.say, convo.offered.rq);
    if (/^(tell me more|more|more detail|go deeper|details?|full note|explain more|elaborate|थप)\b/.test(tl) && convo.best) {
      const e = convo.best; convo.offered = { say: 'show me the cases', rq: convo.topic };
      return { blocks: [`<p>Here’s the full note on <b>${esc(e.title)}</b>.</p>`, md(e.details), sourcesLine([e])], followups: [{ label: 'Show the Supreme Court cases', say: 'show me the cases' }] };
    }
    if ((/^(show|list|give|see|pull)?\s*(me\s+)?(the\s+)?(relevant\s+|related\s+|more\s+)?(cases|judgments|decisions|precedents|rulings)(\s+on this)?\s*(please)?[?.!]*$/.test(tl) || /what (did|does|has) the (supreme )?court sa(y|id)/.test(tl)) && convo.topic) {
      await Promise.all([nkpLoad(), bulLoad()]); const hits = nkpSearch(convo.topic, 6), bh = bulSearch(convo.topic, 4);
      if (!hits.length && !bh.length) return { blocks: ['<p>I couldn’t find published decisions that match this topic closely. Try the Cases tab with a Nepali keyword.</p>'] };
      convo.offered = null;
      return { blocks: [`<p>Here are the published Supreme Court decisions closest to <b>${esc(convo.label || convo.topic)}</b>. Tap one to read its principle and open the full judgment.</p>`, hits.length ? `<div class="rows">${hits.map(h => nkpRow(h.it)).join('')}</div>` : '', bh.length ? `<p>And recent decision summaries from the Supreme Court Bulletin:</p><div class="rows">${bh.map(h => bulRow(h.it)).join('')}</div>` : ''], followups: [{ label: 'Search all cases', say: 'open cases' }] };
    }
    const oh = t.match(/^open high court cases (.+)$/i);
    if (oh) { casesSrc = 'hc'; document.querySelectorAll('#casesSource button').forEach(x => x.classList.toggle('on', x.dataset.src === 'hc')); $('casesSearch').value = oh[1]; go('cases'); return { blocks: ['<p>Opened the court decisions in Cases. Pick a court and year to browse.</p>'] }; }
    if (tl === 'open cases') { $('casesSearch').value = convo.topic || ''; go('cases'); return { blocks: ['<p>Opened the Cases tab with this topic.</p>'] }; }
    // date conversion between BS and AD
    const da = dateAnswer(t); if (da) return da;
    // case number
    const cn = normNo(t).match(/\b(\d{2,4})-([A-Z]{2})-(\d{3,5})\b/);
    if (cn) {
      const no = `${cn[1].padStart(3, '0').slice(-3)}-${cn[2]}-${cn[3].padStart(4, '0')}`;
      await Promise.all([scLoad(), nkpLoad(), bulLoad()]);
      const sc = SC.items.filter(it => it[0] === no);
      const bu = BUL.items.filter(it => it[1] === no);
      const blocks = [];
      if (bu.length) { const r = await bulRecord(bu[0][0]); convo.topic = bu[0][2]; convo.label = `${bu[0][2]} (${no})`; convo.best = null; convo.offered = { say: 'show me the cases' }; blocks.push(`<p>The Supreme Court Bulletin summarised <b>${esc(no)}</b>${bu[0][4] ? ', decided ' + esc(bu[0][4]) + ' BS' + esc(adOf(bu[0][4])) : ''}:</p>`, r ? `<blockquote>${esc(r.summary.slice(0, 700))}${r.summary.length > 700 ? '…' : ''}</blockquote>` : '', `<div class="rows">${bu.map(bulRow).join('')}</div>`); }
      if (sc.length) blocks.push(`<p>Found <b>${esc(no)}</b> in the Supreme Court’s judgment register.</p>`, `<div class="rows">${sc.map(scRow).join('')}</div>`);
      const nkHits = nkpSearch(no, 3).filter(h => h.s > 8);
      if (nkHits.length) blocks.push('<p>It may also be reported in Nepal Kanoon Patrika:</p>', `<div class="rows">${nkHits.map(h => nkpRow(h.it)).join('')}</div>`);
      await hcMeta();
      const where = await hcLookup(no);
      for (const [slug, ym] of where.slice(0, 4)) { const rows = (await hcMonth(slug, ym)).filter(r => r[0] === no); if (rows.length) blocks.push(`<p>${esc(hcName(slug))} decided <b>${esc(no)}</b>${rows[0][5] ? ': ' + esc(rows[0][5]) + (outEn(rows[0][5]) ? ' (' + esc(outEn(rows[0][5])) + ')' : '') : ''}.</p>`, `<div class="rows">${rows.map(r => hcRow(r, slug)).join('')}</div>`); }
      if (!blocks.length) blocks.push(`<p>I couldn’t find <b>${esc(no)}</b>. The register covers judgments uploaded since 2078 BS, the Bulletin covers summaries since 2065 BS, and Nepal Kanoon Patrika covers published decisions. Older unpublished judgments are only on the court’s own portal, which needs a CAPTCHA.</p>`);
      return { blocks };
    }
    // NKP decision number
    const dn = DEV(t).match(/(?:decision|nirnay|निर्णय|nkp)\s*(?:no\.?|number|नं\.?|#)?\s*(\d{2,5})\b/i);
    if (dn) {
      await nkpLoad(); const it = NKP.byNo.get(Number(dn[1]));
      if (it) { const r = await nkpRecord(it[0]); convo.topic = it[2];
        return { blocks: [`<p>Decision ${it[0]} is <b>${esc(it[2])}</b>, decided ${esc(it[5] || '')} BS${esc(adOf(it[5]))}.</p>`, r && r.headnotes && r.headnotes.length ? `<blockquote>${esc(r.headnotes[0])}</blockquote>` : '', `<div class="rows">${nkpRow(it)}</div>`], followups: [{ label: 'Similar decisions', say: 'show me the cases' }] }; }
      return { blocks: [`<p>I don’t have decision ${esc(dn[1])} in the Nepal Kanoon Patrika archive.</p>`] };
    }
    // party search
    const pm = t.match(/(?:cases?|judgments?|decisions?|मुद्दा)\s+(?:involving|against|by|of|with|filed by|for|between)\s+(.+)/i) || t.match(/^(.+?)\s+(?:v\.?|vs\.?|versus|विरुद्ध)\s+(.+)$/i);
    if (pm) {
      const who = (pm[2] ? pm[1] + ' ' + pm[2] : pm[1]).replace(/[?.!]+$/, '').trim();
      await scLoad(); const sc = scSearch(who, null, 12);
      await nkpLoad(); const nk = nkpSearch(who, 5).filter(h => h.s > 3);
      await bulLoad(); const bw = who.split(/\s+/).filter(w => w.length > 1); const bu = bw.length && /[ऀ-ॿ]/.test(who) ? BUL.items.filter(it => bw.every(w => it[3].includes(w))).slice(0, 6) : [];
      const blocks = [];
      if (bu.length) blocks.push(`<p>Bulletin summaries naming <b>${esc(who)}</b>:</p>`, `<div class="rows">${bu.map(bulRow).join('')}</div>`);
      if (sc.length) blocks.push(`<p>Here are judgments in the Supreme Court register naming <b>${esc(who)}</b>${sc.length >= 12 ? ' (first 12)' : ''}.</p>`, `<div class="rows">${sc.map(scRow).join('')}</div>`);
      if (nk.length) blocks.push('<p>And the closest published decisions:</p>', `<div class="rows">${nk.map(h => nkpRow(h.it)).join('')}</div>`);
      if (!blocks.length) blocks.push(`<p>I couldn’t find judgments naming <b>${esc(who)}</b>. Party names in the court register are written in Nepali, so try the name in Devanagari, for example <code>नेपाल टेलिकम</code>.</p>`);
      return { blocks };
    }
    // timeline
    if (/timeline|chronolog|constitutional history|all (the )?constitutions/.test(tl)) {
      const items = KB.entries.filter(e => e.year && ['constitution', 'era'].includes(e.category)).sort((a, b) => a.year - b.year);
      return { blocks: ['<p>Here’s Nepal’s constitutional story at a glance.</p>', `<ul>${items.map(e => `<li><b>${e.year}</b> · <button class="linklike" data-open="${esc(e.id)}">${esc(e.title)}</button></li>`).join('')}</ul>`, '<p class="muted">The Timeline tab has the full chronology.</p>'] };
    }
    // general question
    let query = rq || t;
    const short = t.split(/\s+/).length <= 7 && /^(and|what about|how about|also|fees?|cost|costs|how much|time|timeline|how long|deadline|documents?|penalt|who|where|when|which office|tax|in nepali)\b/.test(tl);
    if (short && convo.topic && !rq) {
      const aspect = ASPECTS.find(a => a.re.test(tl));
      if (aspect && aspect.find && convo.best) {
        const pool = [convo.best, ...convo.hits.filter(e => e !== convo.best)];
        const found = aspectAnswer(aspect, pool);
        if (found.length) {
          const from = [...new Set(found.map(f => f.e))];
          return { blocks: [`<p class="lead">On ${esc(aspect.label)} for <b>${esc(convo.label)}</b>, here’s what the notes say.</p>`, `<ul>${found.map(f => `<li>${inline(f.s)}</li>`).join('')}</ul>`, `<p class="muted">Figures change, so confirm current amounts with the office concerned. ${sourcesLine(from).replace(/^<p class="muted">|<\/p>$/g, '')}</p>`], followups: [{ label: 'Tell me more', say: 'tell me more' }, { label: 'Show the cases', say: 'show me the cases' }] };
        }
        query = convo.topic + ' ' + t;
        const extra = search(query, 6, { noNews: true }).filter(h => h.e !== convo.best && h.s > 1.5);
        const more = aspectAnswer(aspect, extra.map(h => h.e));
        if (more.length) return { blocks: [`<p class="lead">The main note on <b>${esc(convo.label)}</b> doesn’t spell out ${esc(aspect.label)}, but related notes do:</p>`, `<ul>${more.map(f => `<li>${inline(f.s)}</li>`).join('')}</ul>`, sourcesLine([...new Set(more.map(f => f.e))])] };
        return { blocks: [`<p>The notes on <b>${esc(convo.label)}</b> don’t give ${esc(aspect.label)}. The responsible office or a current practitioner guide is the best place to confirm that.</p>`], followups: [{ label: 'Tell me more', say: 'tell me more' }] };
      }
      query = convo.topic + ' ' + t;
    }
    const hits = search(query, 6, { wantsCases: /\b(case|cases|decision|ruling|court|held|precedent|judgment)\b/i.test(t), howTo: /^(how|steps?|process|procedure|register|open|start|set up|get|apply|file)\b|\bhow (do|can|to)\b/.test(tl) });
    await nkpLoad(); const nk = nkpSearch(query, 4).filter(h => h.s >= 2.5);
    await Promise.race([bulLoad(), sleep(3000)]);   // don't hold the first answer for the 16 MB Bulletin index on a slow line
    const bu = bulSearch(query, 3).filter(h => h.s >= 4);
    const best = hits[0] && hits[0].s >= 1.5 ? hits[0] : null;
    if (!best && !nk.length && !bu.length) {
      return { blocks: [`<p>I don’t have a good answer to that yet${name ? ', ' + esc(name) : ''}. Could you put it another way? Naming the law, the authority or the transaction usually helps, for example “restaurant liquor licence”, “trademark renewal” or “cheque bounce remedy”.</p>`] };
    }
    convo.topic = short && convo.topic ? convo.topic : (rq || t);
    convo.nkp = nk.map(h => h.it);
    const blocks = [], followups = [];
    if (best) {
      const e = best.e; convo.best = e; convo.label = e.title; convo.hits = hits.map(h => h.e).filter(x => x.category !== 'news');
      blocks.push(`<p class="lead">${esc(opener(t))} ${inline(e.summary)}</p>`);
      const pts = keyPoints(e.details, e.summary);
      if (pts.length) blocks.push(`<p class="section-title" style="margin-top:6px">What matters</p><ul>${pts.map(p => `<li>${inline(p)}</li>`).join('')}</ul>`);
      const tip = practiceTip(e.details);
      if (tip) blocks.push(`<p><b>In practice:</b> ${inline(tip)}</p>`);
      const second = hits.slice(1).find(h => h.s > best.s * 0.5 && h.e.category !== 'news');
      if (second) blocks.push(`<p>Also worth reading: <button class="linklike" data-open="${esc(second.e.id)}">${esc(second.e.title)}</button>. ${inline(plain(second.e.summary).split(/(?<=\.)\s/)[0])}</p>`);
      const news = hits.find(h => h.e.category === 'news' && h.s > best.s * 0.4);
      if (news) blocks.push(`<p class="muted">In the news: <a href="${esc(news.e.sources[0].url)}" target="_blank" rel="noopener">${esc(news.e.title)}</a> (${esc(news.e.period)})</p>`);
      followups.push({ label: 'Tell me more', say: 'tell me more' });
    } else {
      convo.best = null; convo.label = t; convo.hits = [];
      blocks.push(`<p class="lead">I don’t have a written note on that yet, but the Supreme Court has dealt with it. These published decisions are the closest:</p>`);
    }
    await libLoad(); const lib = libSearch(query, 3);
    if (lib.length && best) blocks.push(`<div class="section"><p class="section-title">Official texts</p><div class="rows">${lib.map(h => libRow(h.it)).join('')}</div></div>`);
    if (nk.length || bu.length) {
      const rows = nk.slice(0, best ? 3 : 4).map(h => nkpRow(h.it)).concat(bu.slice(0, nk.length ? 2 : 3).map(h => bulRow(h.it)));
      blocks.push(`<div class="section"><p class="section-title">What the Supreme Court has said</p><div class="rows">${rows.join('')}</div></div>`);
      followups.push({ label: 'More cases', say: 'show me the cases' });
    }
    const [sth, std] = await Promise.all([hcStats(query, 'hc'), hcStats(query, 'dc')]);
    const statLine = (st, who) => {
      const v = st.v, base = v.o ?? v.out.reduce((a, [, n]) => a + n, 0), ym = m => m ? m.replace('-', '/') : '';
      const outs = v.out.slice(0, 3).map(([o, n]) => `${esc(o)}${outEn(o) ? ' (' + esc(outEn(o)) + ')' : ''} ${Math.round(100 * n / base)}%`).join(', ');
      const span = v.first ? ` between ${esc(ym(v.first))} and ${esc(ym(v.last))} BS` : ' since 2078 BS';
      const small = base < 30 ? ' <i>Few cases, so treat these shares as rough.</i>' : '';
      return `<p><b>${who}:</b> ${v.n.toLocaleString()} <b>${esc(st.s)}</b> cases decided${span}. Of the ${base.toLocaleString()} with a recorded outcome: ${outs}.${small} Busiest: ${esc(hcName(v.courts[0][0]))}.</p>`;
    };
    if (sth || std) {
      blocks.push(`<div class="section"><p class="section-title">How the courts decide this</p>${sth ? statLine(sth, 'High Courts') : ''}${std ? statLine(std, 'District Courts') : ''}<p class="muted">Counted from the courts’ daily cause lists. An outcome share describes past decisions, not the chance of winning a particular case.</p></div>`);
      followups.push({ label: 'Browse these decisions', say: 'open high court cases ' + (sth || std).s });
    }
    if (best) {
      blocks.push(sourcesLine(hits.filter(h => h.e.category !== 'news').slice(0, 3).map(h => h.e)));
      for (const id of (best.e.related || []).slice(0, 2)) { const r = KB.byId.get(id); if (r) followups.push({ label: r.title.length > 48 ? r.title.slice(0, 46) + '…' : r.title, say: r.title }); }
      convo.offered = { say: 'tell me more' };
      blocks.push(`<p class="muted">${pick(t, ['Want the full note, or the cases behind it?', 'Shall I go deeper, or pull the decisions?', 'Ask a follow-up any time, for example the fees, the timeline or the documents.'])}</p>`);
    }
    return { blocks, followups };
  }
  const sourcesLine = es => es.length ? `<p class="muted">From ${es.map(e => `<button class="linklike" data-open="${esc(e.id)}">${esc(e.title)}</button>`).join(' · ')}</p>` : '';

  let busy = false;
  async function ask(q, opts = {}) {
    q = String(q || '').trim(); if (!q || busy) return;
    if (activeView() !== 'chat') go('chat');
    busy = true; sendBtn.disabled = true;
    addUser(opts.label || q); input.value = ''; autosize();
    const bubble = addBot();
    try {
      if (!KB.entries.length) await KB.ready;
      const r = await respond(q, opts.retrieve);
      await reveal(bubble, r.blocks, r.followups);
    } catch (err) { bubble.innerHTML = `<p>Something went wrong reading the knowledge base (${esc(err.message)}). Please try again.</p>`; }
    finally { busy = false; sendBtn.disabled = false; input.focus(); }
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; }
  input.addEventListener('input', autosize);
  $('clearBtn').addEventListener('click', () => { messagesEl.innerHTML = ''; $('chatEmpty').classList.remove('hidden'); Object.assign(convo, { topic: '', label: '', best: null, hits: [], nkp: [], offered: null }); input.focus(); });
  function greet() {
    const h = new Date().getHours(), part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', n = firstName(P.name);
    $('greeting').textContent = `${part}${n ? ', ' + n : ''}.`;
    const area = P.focus === 'corporate' ? 'companies, restaurants, contracts, trademarks, tax, labour' : P.focus === 'litigation' ? 'procedure, remedies and the leading decisions' : 'any area of Nepal law';
    $('greetingSub').textContent = `What can I help you with? Ask about ${area}, or type a case number.`;
  }

  // ---------- home ----------
  function renderHome() {
    const el = $('home'); if (!el) return;
    const x = totals();
    const list = (a, empty) => a && a.length ? `<ul>${a.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p class="empty">${empty}</p>`;
    const corp = NKP.items.length ? NKP.items.filter(it => NKP_CORP_RE.test(it[2])).sort((a, b) => b[0] - a[0]).slice(0, 4) : [];
    el.innerHTML = `
      <section class="hero">
        ${P.photo ? `<img class="photo" id="heroPhoto" src="${esc(P.photo)}" alt="${esc(P.name)}">` : `<div class="photo placeholder">${esc(initials(P.name))}</div>`}
        <div>
          <p class="eyebrow">${esc([P.honorific, P.firm].filter(Boolean).join(' · '))}</p>
          <h2>${esc(P.name)}</h2>
          ${P.role ? `<p class="role">${esc(P.role)}</p>` : ''}
          <p class="tagline">${esc([P.location, P.firmTagline ? '“' + P.firmTagline + '”' : ''].filter(Boolean).join(' · '))}</p>
          <div class="actions">
            ${P.firmUrl ? `<a class="btn primary" href="${esc(P.firmUrl)}" target="_blank" rel="noopener">${esc(P.firm || 'Website')} ↗</a>` : ''}
            ${P.profileUrl ? `<a class="btn" href="${esc(P.profileUrl)}" target="_blank" rel="noopener">Profile ↗</a>` : ''}
            ${P.email ? `<a class="btn" href="mailto:${esc(P.email)}">Email</a>` : ''}
          </div>
        </div>
      </section>
      <form class="home-ask" id="homeAsk"><input id="homeAskInput" placeholder="Ask the desk anything…" autocomplete="off"><button class="btn primary" type="submit">Ask</button></form>
      <div class="home-grid">
        <div class="col">
          <section class="card-s"><h3>About</h3>${P.bio ? `<p>${esc(P.bio)}</p>` : '<p class="empty">Add a short bio in Customize.</p>'}</section>
          <section class="card-s"><h3>Practice areas</h3>${(P.practice || []).length ? `<div class="practice">${P.practice.map(a => `<button data-area="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : '<p class="empty">Add practice areas in Customize.</p>'}</section>
          ${corp.length ? `<section class="card-s"><h3>Recent commercial decisions</h3><div class="list">${corp.map(nkpRow).join('')}</div></section>` : ''}
        </div>
        <div class="col">
          <section class="card-s"><h3>Knowledge base</h3><div class="stats">
            <div class="total"><b>${x.all ? x.all.toLocaleString() : '…'}</b><span>items the desk can answer from</span></div>
            <div><b>${x.sc ? x.sc.toLocaleString() : '…'}</b><span>Supreme Court judgments since 2078 BS</span></div>
            <div><b>${x.nkp ? x.nkp.toLocaleString() : '…'}</b><span>published decisions (NKP)</span></div>
            <div><b>${x.bul ? x.bul.toLocaleString() : '…'}</b><span>Bulletin decision summaries</span></div>
            <div><b>${x.hc ? x.hc.toLocaleString() : '…'}</b><span>decisions of the ${esc(hcLevels())}</span></div>
            <div><b>${x.notes ? x.notes.toLocaleString() : '…'}</b><span>written notes</span></div>
            <div><b>${x.lib ? x.lib.toLocaleString() : '…'}</b><span>laws &amp; official publications</span></div>
            <div><b>${x.news ? x.news.toLocaleString() : '…'}</b><span>legal headlines</span></div>
          </div></section>
          <section class="card-s"><h3>Education</h3>${list(P.education, 'Add education in Customize.')}</section>
          <section class="card-s"><h3>Experience</h3>${list(P.experience, 'Add experience in Customize.')}</section>
        </div>
      </div>
      <p class="home-note">A personal research desk. Not legal advice, and not an advertisement or solicitation.</p>`;
    const img = $('heroPhoto'); if (img) img.addEventListener('error', () => { img.outerHTML = `<div class="photo placeholder">${esc(initials(P.name))}</div>`; });
    $('homeAsk').addEventListener('submit', e => { e.preventDefault(); const v = $('homeAskInput').value; if (v.trim()) ask(v); });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-area]');
    if (a) ask(`Give me an overview of ${a.dataset.area} in Nepal`, { retrieve: a.dataset.area, label: a.dataset.area });
  });

  // ---------- cases ----------
  let casesSrc = 'nkp', casesShown = 0, casesList = [];
  $('casesSource').addEventListener('click', e => { const b = e.target.closest('[data-src]'); if (!b) return; casesSrc = b.dataset.src; document.querySelectorAll('#casesSource button').forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('.for-cases').forEach(x => x.classList.toggle('hidden', casesSrc === 'lib')); $('casesType').classList.toggle('hidden', casesSrc === 'lib' || casesSrc === 'hc'); $('casesCourt').classList.toggle('hidden', casesSrc !== 'hc'); if (casesSrc === 'bul') bulLoad(); fillYears(); renderCases(true); });
  function fillYears() {
    const sel = $('casesYear'), cur = sel.value;
    let years = [];
    if (casesSrc === 'nkp' && NKP.meta) years = [...NKP.meta.years].reverse();
    if (casesSrc === 'sc' && SC.meta) years = [...(SC.meta.years || [])].reverse();
    if (casesSrc === 'bul' && BUL.meta) years = [...BUL.meta.years].reverse();
    if (casesSrc === 'hc' && HC.meta) years = hcYears($('casesCourt').value);
    sel.innerHTML = '<option value="">All years</option>' + years.map(y => `<option value="${y}">${y} BS (${adYears(+y)})</option>`).join('');
    if (years.map(String).includes(cur)) sel.value = cur;
  }
  async function renderCases(reset = true) {
    const q = $('casesSearch').value.trim(), y = $('casesYear').value, t = $('casesType').value;
    if (casesSrc === 'nkp') {
      if (!NKP.items.length) { $('casesList').innerHTML = '<p class="count">Loading published decisions…</p>'; await nkpLoad(); fillYears(); }
      $('casesSub').textContent = `${(NKP.meta ? NKP.meta.count : 0).toLocaleString()} decisions published in Nepal Kanoon Patrika, the Supreme Court’s official law report. Search in English or Nepali.`;
      const filter = it => (!y || String(it[3]) === y) && (!t || (t === 'corp' ? NKP_CORP_RE.test(it[2]) : it[6] === t));
      if (reset) { casesShown = 0; casesList = q ? nkpSearch(q, 400, filter).map(h => h.it) : NKP.items.filter(filter).slice().sort((a, b) => b[0] - a[0]); }
      paint(nkpRow);
    } else if (casesSrc === 'hc') {
      $('casesCourt').classList.remove('hidden'); $('casesType').classList.add('hidden');
      await hcMeta();
      const courts = HC.meta ? Object.entries(HC.meta.courts).sort((a, b) => b[1].count - a[1].count) : [];
      if (!courts.length) { $('casesList').innerHTML = '<p class="count">Court decisions are still being collected. Check back soon.</p>'; return; }
      const sel = $('casesCourt');
      if (!sel.options.length) { const grp = (lv, label) => { const cs = courts.filter(([, c]) => c.level === lv); return cs.length ? `<optgroup label="${label}">${cs.map(([slug, c]) => `<option value="${slug}">${esc(c.en)} (${c.count.toLocaleString()})</option>`).join('')}</optgroup>` : ''; }; sel.innerHTML = grp('hc', 'High Courts') + grp('special', 'Special Court') + grp('dc', 'District Courts'); fillYears(); }
      const slug = sel.value, c = HC.meta.courts[slug];
      const yy = y || hcYears(slug)[0];
      $('casesSub').textContent = `${HC.meta.count.toLocaleString()} decided cases from the public cause lists of ${courts.length} courts (${hcLevels()}), 2078 BS onward. These are decision records, not judgments. Showing ${c.en}, ${yy} BS${c.harvested ? ', collected up to ' + c.harvested + ' BS' : ''}. Search by subject, party or case number in Nepali. In sexual-offence, child, trafficking, domestic-violence and family cases, names of private individuals are withheld.${HC.meta.by_level && HC.meta.by_level.dc ? '' : ' ' + DC_NOTE}`;
      if (reset) {
        $('casesList').innerHTML = '<p class="count">Loading…</p>';
        const rows = await hcShard(slug, yy), nq = normNo(q), words = q.split(/\s+/).filter(w => w.length > 1);
        casesShown = 0; casesList = !q ? rows : rows.filter(r => /^\d{2,3}-[A-Z]{2}/.test(nq) ? r[0].startsWith(nq) : words.every(w => (r[2] + ' ' + r[3] + ' ' + r[4] + ' ' + r[5]).includes(w)));
      }
      paint(r => hcRow(r, slug));
    } else if (casesSrc === 'bul') {
      if (!BUL.items.length) { $('casesList').innerHTML = '<p class="count">Loading Bulletin summaries…</p>'; await bulLoad(); fillYears(); }
      $('casesSub').textContent = `${(BUL.meta ? BUL.meta.count : 0).toLocaleString()} decision summaries from ${(BUL.meta ? BUL.meta.issues : 0).toLocaleString()} issues of the Supreme Court Bulletin, 2065 BS onward. Search in English or Nepali, or by case number.`;
      const filter = it => (!y || String(it[5]) === y) && (!t || (t === 'corp' ? NKP_CORP_RE.test(it[2] + ' ' + it[3] + ' ' + it[8]) : it[6] === t));
      const nq = normNo(q);
      if (reset) { casesShown = 0; casesList = !q ? BUL.items.filter(filter) : /^\d{2,3}-[A-Z]{2}/.test(nq) ? BUL.items.filter(it => filter(it) && it[1].startsWith(nq)) : bulSearch(q, 400, filter).map(h => h.it); }
      paint(bulRow);
    } else if (casesSrc === 'lib') {
      if (!LIB.items.length) { $('casesList').innerHTML = '<p class="count">Loading the library…</p>'; await libLoad(); }
      $('casesSub').textContent = `${(LIB.meta ? LIB.meta.count : 0).toLocaleString()} laws and official publications: acts, regulations and ordinances from the Law Commission, the Supreme Court’s important decisions, and Supreme Court Bulletin issues.`;
      if (reset) { casesShown = 0; casesList = q ? libSearch(q, 500).map(h => h.it) : LIB.items.slice(); }
      paint(libRow);
    } else {
      if (!SC.items.length) { $('casesList').innerHTML = '<p class="count">Loading the judgment register…</p>'; await scLoad(); fillYears(); }
      $('casesSub').textContent = `${(SC.meta ? SC.meta.count : 0).toLocaleString()} Supreme Court judgments uploaded since 2078 BS. Search by case number or by party name in Nepali.`;
      const filter = it => (!y || String(it[3]).startsWith(y)) && (!t || (t === 'corp' ? SC_CORP_RE.test(it[4] + ' ' + it[5]) : scType(it[0]) === t));
      if (reset) { casesShown = 0; casesList = scSearch(q, filter, 5000); if (!q) casesList = casesList.slice().sort((a, b) => b[3].localeCompare(a[3])); }
      paint(scRow);
    }
    function paint(row) {
      const next = casesList.slice(casesShown, casesShown + 50); casesShown += next.length;
      const html = next.map(row).join('');
      if (reset) $('casesList').innerHTML = `<p class="count">${casesList.length.toLocaleString()}${casesList.length >= 5000 && casesSrc === 'sc' ? '+' : ''} result${casesList.length === 1 ? '' : 's'}${q ? ' for “' + esc(q) + '”' : ''}</p>` + html;
      else $('casesList').insertAdjacentHTML('beforeend', html);
      $('casesMore').classList.toggle('hidden', casesShown >= casesList.length);
    }
  }
  $('casesCourt').addEventListener('change', () => { fillYears(); $('casesYear').value = ''; renderCases(true); });
  let casesTimer; $('casesSearch').addEventListener('input', () => { clearTimeout(casesTimer); casesTimer = setTimeout(() => renderCases(true), 180); });
  $('casesYear').addEventListener('change', () => renderCases(true));
  $('casesType').addEventListener('change', () => renderCases(true));
  $('casesMore').addEventListener('click', () => renderCases(false));

  // ---------- explore, timeline, latest ----------
  const tagRow = e => `<div class="tags"><span class="chip c-${esc(e.category)}">${esc(e.category)}</span>${e.period ? `<span class="chip year">${esc(e.period)}</span>` : ''}</div>`;
  function renderExplore() {
    const q = $('exploreSearch').value.trim(), cat = $('exploreCat').value;
    let list = KB.entries.filter(e => e.category !== 'news');
    if (cat) list = list.filter(e => e.category === cat);
    if (q) { const ids = new Set(search(q, 120, { noNews: true }).map(h => h.e.id)); list = list.filter(e => ids.has(e.id)); }
    else list = [...list].sort((a, b) => (P.focus === 'corporate' ? focusBoost(b) - focusBoost(a) : 0) || a.title.localeCompare(b.title));
    $('exploreList').innerHTML = list.slice(0, 400).map(e => `<div class="card" data-open="${esc(e.id)}">${tagRow(e)}<h3>${esc(e.title)}</h3><p>${esc(plain(e.summary))}</p></div>`).join('') || '<p class="sub">No notes match.</p>';
  }
  let exploreTimer; $('exploreSearch').addEventListener('input', () => { clearTimeout(exploreTimer); exploreTimer = setTimeout(renderExplore, 150); });
  $('exploreCat').addEventListener('change', renderExplore);
  function renderTimeline() {
    const items = KB.entries.filter(e => e.year && e.category !== 'news' && ['era', 'constitution', 'code', 'reform', 'act'].includes(e.category)).sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
    $('timeline').innerHTML = items.map(e => `<div class="tl-item"><div class="year">${e.year}</div><div class="card" data-open="${esc(e.id)}">${tagRow(e)}<h3>${esc(e.title)}</h3><p>${esc(plain(e.summary))}</p></div></div>`).join('');
  }
  function renderLatest() {
    const gen = KB.newsMeta && KB.newsMeta.generated ? new Date(KB.newsMeta.generated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('latestSub').textContent = `Legal headlines from the Nepali press, refreshed every week${gen ? '. Last updated ' + gen : ''}. These are leads, not verified notes.`;
    $('latest').innerHTML = KB.news.map(n => `<a class="row" href="${esc(n.url)}" target="_blank" rel="noopener"><div class="meta">${esc(n.published || '')} · ${esc(n.source)}</div><h3>${esc(n.title)}</h3>${n.summary ? `<p>${esc(n.summary)}</p>` : ''}</a>`).join('') || '<p class="sub">No headlines yet.</p>';
  }

  // ---------- customize ----------
  const SWATCHES = ['#D10000', '#1d1d1f', '#0071e3', '#1d7a46', '#6e4bd8', '#b26b00'];
  function fillCustomize() {
    const f = $('customizeForm');
    for (const k of PROFILE_KEYS) { const el = f.elements[k]; if (el) el.value = ARRAY_KEYS.includes(k) ? (P[k] || []).join('\n') : (P[k] || ''); }
    $('swatches').innerHTML = SWATCHES.map(c => `<button type="button" data-sw="${c}" style="background:${c}" class="${c.toLowerCase() === String(P.accent).toLowerCase() ? 'on' : ''}" aria-label="Accent ${c}"></button>`).join('');
    $('saveNote').textContent = '';
  }
  $('swatches').addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (!b) return; $('customizeForm').elements.accent.value = b.dataset.sw; document.querySelectorAll('#swatches button').forEach(x => x.classList.toggle('on', x === b)); document.documentElement.style.setProperty('--accent', b.dataset.sw); });
  $('customizeForm').elements.accent.addEventListener('input', e => document.documentElement.style.setProperty('--accent', e.target.value));
  $('customizeForm').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, o = {};
    for (const k of PROFILE_KEYS) { const el = f.elements[k]; if (!el) continue; const v = ARRAY_KEYS.includes(k) ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.value.trim(); if (JSON.stringify(v) !== JSON.stringify(DEFAULTS[k] ?? (ARRAY_KEYS.includes(k) ? [] : ''))) o[k] = v; }
    const ok = saveOverrides(o); applyPrefs();
    $('saveNote').textContent = ok ? 'Saved.' : 'Could not save: this browser blocks storage.';
  });
  $('photoUpload').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const rd = new FileReader(); rd.onload = () => { const img = new Image(); img.onload = () => { const S = 360, c = document.createElement('canvas'); c.width = c.height = S; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S); $('customizeForm').elements.photo.value = c.toDataURL('image/jpeg', 0.86); $('saveNote').textContent = 'Photo ready. Press Save.'; }; img.src = rd.result; }; rd.readAsDataURL(file);
  });
  $('exportBtn').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'nepal-law', version: 2, profile: loadOverrides() }, null, 2)], { type: 'application/json' })); a.download = 'nepal-law-settings.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  $('importFile').addEventListener('change', e => { const file = e.target.files && e.target.files[0]; if (!file) return; file.text().then(t => { const d = JSON.parse(t), src = d.profile || d, o = {}; for (const k of PROFILE_KEYS) if (k in src) o[k] = src[k]; saveOverrides(o); applyPrefs(); fillCustomize(); $('saveNote').textContent = 'Imported.'; }).catch(() => { $('saveNote').textContent = 'That file is not a valid export.'; }); e.target.value = ''; });
  $('resetBtn').addEventListener('click', () => { if (!confirm('Reset your profile and settings in this browser?')) return; try { localStorage.removeItem(PREF_KEY); } catch {} applyPrefs(); fillCustomize(); $('saveNote').textContent = 'Reset to defaults.'; });
  function applyPrefs() {
    P = currentProfile();
    const root = document.documentElement;
    if (P.accent) root.style.setProperty('--accent', P.accent); else root.style.removeProperty('--accent');
    if (P.theme === 'light' || P.theme === 'dark') root.setAttribute('data-theme', P.theme); else root.removeAttribute('data-theme');
    document.title = `Nepal Law · ${P.name || 'Research desk'}`;
    greet(); if (activeView() === 'home') renderHome();
  }

  // ---------- boot ----------
  applyPrefs();
  fetch('profile.json?t=' + Date.now()).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => { const c = {}; for (const k of PROFILE_KEYS) if (d && k in d) c[k] = d[k]; DEFAULTS = { ...PROFILE_FALLBACK, ...c }; applyPrefs(); });
  const loadNews = fetch('updates.json?t=' + Date.now()).then(r => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] }));
  KB.ready = Promise.all([fetch('kb.json').then(r => r.json()), loadNews]).then(([data, news]) => {
    KB.entries = data.entries; KB.meta = data.meta || {};
    KB.news = news.items || []; KB.newsMeta = news;
    for (const [i, n] of KB.news.entries()) KB.entries.push({ id: 'news-' + i, title: n.title, category: 'news', period: n.published || '', year: null, summary: n.summary || n.title, details: `${n.summary || n.title}\n\nSource: ${n.source}${n.published ? ', ' + n.published : ''}. ${n.url}`, keywords: ['news', 'recent', 'latest'], sources: [{ title: n.source, url: n.url }], related: [] });
    for (const e of KB.entries) KB.byId.set(e.id, e);
    buildIndex();
    const cats = [...new Set(KB.entries.filter(e => e.category !== 'news').map(e => e.category))].sort();
    $('exploreCat').innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)} (${KB.entries.filter(e => e.category === c).length})</option>`).join('');
    updateCounts();
    const start = (location.hash || '').slice(1);
    go(['chat', 'cases', 'explore', 'timeline', 'latest', 'about', 'customize'].includes(start) ? start : activeView());
    setTimeout(nkpLoad, 300); setTimeout(scMeta, 600); setTimeout(bulMeta, 700); setTimeout(hcMeta, 800); setTimeout(libLoad, 900);
    // the Bulletin index is 16 MB: preload it only on a fast connection without data saver; otherwise it loads when first needed
    const cn = navigator.connection; if (!cn || (!cn.saveData && (!cn.effectiveType || cn.effectiveType === '4g'))) setTimeout(bulLoad, 1500);
  }).catch(err => { $('home').innerHTML = `<p>Could not load the knowledge base (${esc(err.message)}). If you opened this file from disk, serve the folder over HTTP instead.</p>`; });
})();
