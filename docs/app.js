/* Nepal Law Assistant – vanilla JS, no build step.
   Two answer modes: local retrieval over kb.json, or Claude synthesis with the user's own key. */
(() => {
  'use strict';

  // ---------- tiny markdown renderer ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    return s;
  }
  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let out = '', i = 0;
    const para = [];
    const flush = () => { if (para.length) { out += '<p>' + inline(para.join(' ')) + '</p>'; para.length = 0; } };
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) { flush(); let code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); i++; out += '<pre><code>' + esc(code.join('\n')) + '</code></pre>'; continue; }
      let m;
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flush(); const n = m[1].length + 1; out += `<h${n}>${inline(m[2])}</h${n}>`; i++; continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out += '<hr>'; i++; continue; }
      if (/^\s*>/.test(l)) { flush(); let q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); out += '<blockquote>' + md(q.join('\n')) + '</blockquote>'; continue; }
      if (/^\s*[-*+]\s+/.test(l)) { flush(); out += '<ul>'; while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { let item = lines[i++].replace(/^\s*[-*+]\s+/, ''); while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i])) item += ' ' + lines[i++].trim(); out += '<li>' + inline(item) + '</li>'; } out += '</ul>'; continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { flush(); out += '<ol>'; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { let item = lines[i++].replace(/^\s*\d+[.)]\s+/, ''); while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i])) item += ' ' + lines[i++].trim(); out += '<li>' + inline(item) + '</li>'; } out += '</ol>'; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        flush(); const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
        out += '<table><thead><tr>' + cells(l).map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>'; i += 2;
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) out += '<tr>' + cells(lines[i++]).map(c => `<td>${c}</td>`).join('') + '</tr>';
        out += '</tbody></table>'; continue;
      }
      if (!l.trim()) { flush(); i++; continue; }
      para.push(l.trim()); i++;
    }
    flush();
    return out;
  }

  // ---------- retrieval engine ----------
  const STOP = new Set('a an the of in on at to for and or is are was were be been by with from as that this it its into about what which who whom how why when where does do did can could would should will shall me my i you your we our they their them there here has have had not no than then so such if but also any some more most very just like over under between per via tell explain give show list describe law laws nepal nepali nepal\'s'.split(' '));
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
  const stem = w => w.length > 4 ? w.replace(/(ations?|ings?|ies|es|s|ed|ly)$/, m => m === 'ies' ? 'y' : '') : w;
  const tokenize = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9ऀ-ॿ\s-]/g, ' ').split(/[\s-]+/).filter(w => w && !STOP.has(w)).map(stem);

  const KB = { entries: [], byId: new Map(), idf: new Map(), docs: [], avgLen: 1, meta: {} };
  function buildIndex() {
    const df = new Map();
    KB.docs = KB.entries.map(e => {
      const tf = new Map();
      const add = (text, w) => { for (const t of tokenize(text)) tf.set(t, (tf.get(t) || 0) + w); };
      add(e.title, 6); add((e.keywords || []).join(' '), 5); add(e.summary, 2.5); add(e.details, 1); add(e.category, 2); add(e.period, 1);
      let len = 0; for (const v of tf.values()) len += v;
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      return { tf, len };
    });
    const N = KB.docs.length;
    KB.avgLen = KB.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, N);
    for (const [t, n] of df) KB.idf.set(t, Math.log(1 + (N - n + 0.5) / (n + 0.5)));
  }
  function expand(query) {
    const q = query.toLowerCase();
    const terms = new Map();
    for (const t of tokenize(query)) terms.set(t, Math.max(terms.get(t) || 0, 1));
    for (const [k, vs] of Object.entries(SYN)) {
      if (k.includes(' ') ? q.includes(k) : tokenize(k).some(t => terms.has(t))) for (const v of vs) { const s = stem(v); if (!terms.has(s)) terms.set(s, 0.45); }
    }
    return terms;
  }
  function search(query, k = 8) {
    const terms = expand(query);
    const years = (query.match(/\b(1[89]\d\d|20\d\d)\b/g) || []).map(Number);
    const k1 = 1.4, b = 0.6;
    const scored = KB.entries.map((e, i) => {
      const d = KB.docs[i]; let s = 0;
      for (const [t, w] of terms) {
        const f = d.tf.get(t); if (!f) continue;
        const idf = KB.idf.get(t) || 0;
        s += w * idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / KB.avgLen));
      }
      for (const y of years) { if (e.year === y) s *= 1.5; else if ((e.period || '').includes(String(y))) s *= 1.25; }
      if (s > 0 && P.focus !== 'general') s *= focusBoost(e);
      return { e, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    return scored.slice(0, k);
  }

  // ---------- state & DOM ----------
  const $ = id => document.getElementById(id);
  const messagesEl = $('messages'), input = $('input'), form = $('chatForm'), sendBtn = $('sendBtn');
  const history = []; // {role, content} plain text, for AI mode
  const STARTERS_FALLBACK = [
    'Give me a timeline of Nepal\'s constitutions from 1948 to 2015.',
    'How does a writ petition work at the Supreme Court, and what are the five writs?',
    'What are the steps to register a company in Nepal?',
    'Explain the 2017 Civil Code\'s rules on partition (ansha) and inheritance.',
    'Which landmark cases shaped women\'s rights in Nepal?',
    'How are Supreme Court cases cited (NKP) and where can I find them online?'
  ];

  // ---------- profile & preferences: docs/profile.json defaults, overridden per browser ----------
  const PROFILE_FALLBACK = { honorific: 'Advocate', name: 'Rochak Dhungel', role: 'Co-Founder, Kanooni Astra', firm: 'Kanooni Astra', firmTagline: '', firmUrl: 'https://kanooniastra.com', profileUrl: '', photo: '', location: 'Kathmandu, Nepal', email: '', bio: '', education: [], experience: [], practice: [], starters: [], focus: 'corporate', accent: '#D10000', theme: 'auto' };
  const PROFILE_KEYS = Object.keys(PROFILE_FALLBACK);
  let PROFILE_DEFAULTS = { ...PROFILE_FALLBACK };
  const PREF_KEY = 'nl.profile';
  function loadOverrides() { try { const o = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
  function saveOverrides(o) { try { localStorage.setItem(PREF_KEY, JSON.stringify(o)); return true; } catch { return false; } }
  function currentProfile() { const o = loadOverrides(), p = { ...PROFILE_DEFAULTS }; for (const k of PROFILE_KEYS) if (k in o) p[k] = o[k]; return p; }
  let P = currentProfile();
  const starters = () => (P.starters && P.starters.length ? P.starters : STARTERS_FALLBACK);
  const initials = n => String(n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const firstName = n => String(n || '').split(/\s+/)[0] || '';

  // Focus: what to rank first. Corporate = companies, commerce, hospitality, IP, tax, labour.
  const CORP_RE = /corporate|compan|commercial|restaurant|hospitality|hotel|tourism|trademark|patent|intellectual|copyright|compliance|contract|tax|vat|fdi|foreign investment|labou?r|employment|bank|securit|insolven|arbitration|consumer|franchise|licen[cs]|business|startup|share|director|insurance|cooperative|procurement|cheque|debt|fintech|e-commerce/i;
  const LIT_RE = /court|writ|procedure|appeal|evidence|bail|criminal|judgment|precedent|limitation|habeas|remedy/i;
  const NKP_CORP_RE = /लेनदेन|कम्पनी|करार|बैंक|बैङ्क|वित्तीय|आयकर|मूल्य अभिवृद्धि|अन्तःशुल्क|राजस्व|भन्सार|बीमा|ट्रेडमार्क|ट्रेड मार्क|व्यापारिक चिह्न|पेटेन्ट|प्रतिलिपि|श्रम|कामदार|बोलपत्र|ठेक्का|चेक|सेयर|शेयर|मध्यस्थ|उपभोक्ता|होटल|रेष्टुरेन्ट|रेस्टुरेन्ट|सहकारी|ऋण|कर्जा|असुल|बिगो|घरबहाल|लगानी|धितो|तमसुक|दामासाही|विदेशी विनिमय|कारोबार/;
  function focusBoost(e) {
    if (P.focus === 'corporate' && (/^(corp|com|lab|how)-/.test(e.id) || CORP_RE.test(e.id + ' ' + e.title + ' ' + (e.keywords || []).join(' ')))) return 1.35;
    if (P.focus === 'litigation' && (e.category === 'case' || e.category === 'court' || LIT_RE.test(e.title + ' ' + (e.keywords || []).join(' ')))) return 1.3;
    return 1;
  }

  const settings = {
    get mode() { try { return localStorage.getItem('nl.mode') || 'local'; } catch { return 'local'; } },
    set mode(v) { try { localStorage.setItem('nl.mode', v); } catch {} },
    get key() { try { return localStorage.getItem('nl.key') || ''; } catch { return ''; } },
    set key(v) { try { v ? localStorage.setItem('nl.key', v) : localStorage.removeItem('nl.key'); } catch {} },
    get web() { try { return localStorage.getItem('nl.web') !== 'off'; } catch { return true; } },
    set web(v) { try { localStorage.setItem('nl.web', v ? 'on' : 'off'); } catch {} },
    get model() { try { return localStorage.getItem('nl.model') || 'claude-opus-5-5'; } catch { return 'claude-opus-5-5'; } },
    set model(v) { try { localStorage.setItem('nl.model', v); } catch {} }
  };

  function addMsg(role, html) {
    const div = document.createElement('div');
    div.className = 'msg ' + role;
    div.innerHTML = `<div class="who">${role === 'user' ? esc(initials(P.name)) : 'NL'}</div><div class="bubble">${html}</div>`;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div.querySelector('.bubble');
  }
  const catChip = c => `<span class="chip c-${esc(c)}">${esc(c)}</span>`;
  const yearChip = e => e.period ? `<span class="chip blue">${esc(e.period)}</span>` : '';

  function entryHtml(e, full) {
    const sources = (e.sources || []).filter(s => s && s.title).map(s => s.url ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>` : `<li>${esc(s.title)}</li>`).join('');
    const related = (e.related || []).map(id => KB.byId.get(id)).filter(Boolean).map(r => `<button data-open="${esc(r.id)}">${esc(r.title)}</button>`).join('');
    return `<div class="entry-head"><h3>${esc(e.title)}</h3>${catChip(e.category)}${yearChip(e)}</div>
      <p><strong>${inline(e.summary)}</strong></p>
      ${full ? md(e.details) : `<details class="more"><summary>Read the full entry</summary>${md(e.details)}</details>`}
      ${sources ? `<div class="meta sources"><b>Sources</b><ul>${sources}</ul></div>` : ''}
      ${related ? `<div class="meta"><b>Related</b><div class="related">${related}</div></div>` : ''}`;
  }

  // ---------- local answer ----------
  function localAnswer(q) {
    const ql = q.trim().toLowerCase();
    if (/^(hi|hello|hey|namaste|namaskar)\b/.test(ql) && ql.length < 25) {
      return `<p>Namaste. Ask me anything about Nepal's law: its constitutional history, the Muluki Ain and the 2017 codes, how courts and writs work, landmark cases, current reforms, or where legal-tech could help. Try one of the starter questions on the left.</p>`;
    }
    if (/timeline|chronolog|history of nepal|constitutional history|all (the )?constitutions/.test(ql)) {
      const cats = /constitution/.test(ql) ? ['constitution', 'era'] : ['era', 'constitution', 'code', 'reform', 'case'];
      const items = KB.entries.filter(e => e.year && cats.includes(e.category)).sort((a, b) => a.year - b.year);
      return `<h3>Timeline</h3><ol>${items.map(e => `<li><b>${e.year}</b> – <button class="linklike" data-open="${esc(e.id)}">${esc(e.title)}</button>: ${inline(e.summary)}</li>`).join('')}</ol><p class="meta">Open the Timeline tab for the full chronology, or switch to AI synthesis for a narrative.</p>`;
    }
    const hits = search(q, 6);
    if (!hits.length || hits[0].s < 1.5) {
      return `<p>I could not find a close match in the knowledge base for that. Try rephrasing with a statute, court, case or topic name, or browse the Explore tab. Categories covered: ${[...new Set(KB.entries.map(e => e.category))].map(catChip).join(' ')}</p>`;
    }
    const [best, ...rest] = hits;
    const others = rest.filter(h => h.s > best.s * 0.25).slice(0, 4);
    let html = `<p class="meta" style="border:0;padding:0;margin:0 0 8px">${best.e.category === 'news' ? 'Most relevant recent headline (press feed, unverified):' : 'Best match in the knowledge base:'}</p>` + entryHtml(best.e, false);
    if (others.length) html += `<div class="meta"><b>Also relevant</b><ul>${others.map(h => `<li><button class="linklike" data-open="${esc(h.e.id)}">${esc(h.e.title)}</button> – ${inline(h.e.summary.split(/(?<=\.)\s/)[0])}</li>`).join('')}</ul></div>`;
    html += `<p class="meta">Want viewpoints, comparisons and ideas rather than the raw entries? Switch to <b>AI synthesis</b> in the sidebar.</p>`;
    return html;
  }

  // ---------- AI answer (Claude, user's own key) ----------
  function systemPrompt() {
    const who = `${P.honorific ? P.honorific + ' ' : ''}${P.name}${P.role ? ', ' + P.role : ''}`;
    const focus = P.focus === 'corporate'
      ? `${P.name} is a corporate and commercial lawyer${(P.practice || []).length ? ' whose practice covers ' + P.practice.join(', ') : ''}. Unless the question is plainly about something else, frame answers for business clients such as companies, restaurants and hospitality businesses, and investors: the governing law, the steps, the documents and authorities involved, deadlines and fees where the sources give them, risks, and a short practice tip.`
      : P.focus === 'litigation'
        ? `Frame answers for litigation: jurisdiction, procedure, remedies, evidence, limitation, and the leading Supreme Court decisions.`
        : '';
    return `You are "Nepal Law", a personal research desk on the law of Nepal. You are working with ${who}. ${focus} Today's date is ${new Date().toISOString().slice(0, 10)}.

You answer from a curated knowledge base of entries on Nepal's constitutional history, codes and statutes, courts and institutions, landmark cases, current affairs and legal-tech. Relevant entries are supplied inside <retrieved_entries> tags with each user turn.

How to answer:
- Ground every factual claim in the retrieved entries. Name the entry you rely on in square brackets, e.g. [Constitution of Nepal 2015]. If the entries do not cover something, say so plainly and, if you add general knowledge, mark it as "from general knowledge, verify".
- Give viewpoints, not just facts: critiques, competing readings, reform debates, practical implications, and ideas a practising lawyer can use with clients when the question invites it.
- Use Nepali terms in parentheses where lawyers use them (ansha, jaheri, thunchhek, Muluki Ain, NKP). Give years in AD, with Bikram Sambat (BS) where the entry does.
- Prefer a short opening answer, then structured detail with headings or bullets. Keep it under about 500 words unless the question needs more.
- Entries flag what could not be verified; carry those flags through rather than smoothing them over.
- Answer in the language of the question: English for English, Nepali (Devanagari) for Nepali. Keep statute and case names in both scripts the first time.
- <published_decisions> are real Supreme Court decisions from Nepal Kanoon Patrika with their headnotes in Nepali. Cite them by decision number and citation (e.g. "निर्णय नं. ११५२०, ने.का.प. २०८२"), translate or paraphrase the headnote faithfully, and never invent a holding that the headnote does not state.
- Entries of category "news" are recent headlines from the press feed, not verified research: treat them as leads and say so.
- If a web search tool is available, use it when the question concerns something after the knowledge base's build date, when the entries flag a fact as unverified, or when the user asks what is current. Say what you found and the date of the source. Prefer lawcommission.gov.np, supremecourt.gov.np, parliament.gov.np and reputable Nepali press.
- This is reference and ideas, not legal advice. Only when giving procedural or case-specific guidance, end with one short line advising confirmation with a licensed Nepali advocate and the official text.`;
  }
  function contextBlock(hits) {
    return hits.map(h => `<entry id="${h.e.id}" category="${h.e.category}" period="${h.e.period || ''}">\n<title>${h.e.title}</title>\n<summary>${h.e.summary}</summary>\n<details>\n${h.e.details}\n</details>\n<sources>${(h.e.sources || []).map(s => s.title + (s.url ? ' – ' + s.url : '')).join('; ')}</sources>\n</entry>`).join('\n\n');
  }
  async function aiAnswer(q, bubble, rq = q) {
    const key = settings.key.trim();
    if (!key) { bubble.innerHTML = '<p class="err">Add your Anthropic API key in the sidebar to use AI synthesis, or switch back to Knowledge base mode.</p>'; return; }
    const hits = search(rq, 8);
    await nkpLoad();
    const nkpHits = nkpSearch(rq, 6).filter(h => h.s >= 2);
    const nkpRecs = (await Promise.all(nkpHits.map(h => nkpRecord(h.it[0])))).filter(Boolean);
    const model = settings.model;
    const nkpBlock = nkpRecs.map(r => `<decision no="${r.no}" citation="${nkpCite(r)}" date_bs="${r.date_bs || ''}" type="${r.type}" url="${r.url}">\n<subject>${r.subject}</subject>\n<bench>${r.bench || ''}; ${(r.judges || []).join(', ')}</bench>\n<parties>${(r.parties || []).join(' | ')}</parties>\n<headnotes>\n${(r.headnotes || []).join('\n\n')}\n</headnotes>\n<laws>${(r.laws || []).join('; ')}</laws>\n<precedents>${(r.precedents || []).join('; ')}</precedents>\n</decision>`).join('\n\n');
    const userContent = `<retrieved_entries>\n${contextBlock(hits)}\n</retrieved_entries>\n\n<published_decisions source="Nepal Kanoon Patrika, nkp.gov.np">\n${nkpBlock || '(none matched)'}\n</published_decisions>\n\nQuestion: ${q}`;
    const messages = [...history.slice(-10), { role: 'user', content: userContent }];
    const body = { model, max_tokens: 16000, stream: true, system: systemPrompt(), messages, output_config: { effort: 'medium' } };
    if (settings.web) body.tools = [{ type: 'web_search_20260209', name: 'web_search', max_uses: 4 }];
    const headers = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' };
    if (model !== 'claude-haiku-5-5') { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
    bubble.innerHTML = `<p class="typing">Reading ${hits.length} entries and thinking…</p>`;
    let text = '', stopReason = null, refusal = null; const cites = new Map(); let searching = false;
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
      if (!res.ok) { let msg = res.status + ' ' + res.statusText; try { const j = await res.json(); msg = j.error?.message || msg; } catch {} throw new Error(msg); }
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n'); buf = parts.pop();
        for (const part of parts) {
          const line = part.split('\n').find(l => l.startsWith('data:')); if (!line) continue;
          let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
          if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') { text += ev.delta.text; bubble.innerHTML = md(text); messagesEl.scrollTop = messagesEl.scrollHeight; }
          else if (ev.type === 'content_block_delta' && ev.delta?.type === 'citations_delta' && ev.delta.citation?.url) { cites.set(ev.delta.citation.url, ev.delta.citation.title || ev.delta.citation.url); }
          else if (ev.type === 'content_block_start' && ev.content_block?.type === 'server_tool_use') { searching = true; bubble.innerHTML = md(text) + '<p class="typing">Searching the web…</p>'; }
          else if (ev.type === 'message_delta') { stopReason = ev.delta?.stop_reason || stopReason; if (ev.delta?.stop_details?.type === 'refusal') refusal = ev.delta.stop_details; }
          else if (ev.type === 'error') throw new Error(ev.error?.message || 'stream error');
        }
      }
      if (stopReason === 'refusal') text += `\n\n> The model declined to continue this answer${refusal?.explanation ? ': ' + refusal.explanation : ''}. Try rephrasing.`;
      if (stopReason === 'max_tokens') text += '\n\n> (Answer cut off at the length limit.)';
      if (stopReason === 'pause_turn') text += '\n\n> (The web search ran out of time before the answer finished. Ask again to continue.)';
      if (cites.size) text += '\n\n**Web sources**\n' + [...cites].map(([u, t]) => `- [${t.replace(/[\[\]]/g, '')}](${u})`).join('\n');
      bubble.innerHTML = md(text) + `<div class="meta">Grounded in: ${hits.map(h => `<button class="linklike" data-open="${esc(h.e.id)}">${esc(h.e.title)}</button>`).join(' · ')}${nkpRecs.length ? '<br>Decisions: ' + nkpRecs.map(r => `<button class="linklike" data-nkp="${r.no}">निर्णय नं. ${r.no} ${esc(r.subject)}</button>`).join(' · ') : ''}<br>Model: ${esc(model)}</div>`;
      history.push({ role: 'user', content: q }, { role: 'assistant', content: text || '(no answer)' });
    } catch (err) {
      bubble.innerHTML = `<p class="err">Request failed: ${esc(err.message)}</p><p>Check the key, your credit balance, and that the browser can reach api.anthropic.com. Falling back to the knowledge base:</p>` + localAnswer(q);
    }
  }

  // ---------- chat flow ----------
  async function ask(q, opts = {}) {
    q = q.trim(); if (!q) return;
    const rq = opts.retrieve || q, shown = opts.label || q;
    addMsg('user', `<p>${esc(shown)}</p>`);
    input.value = ''; autosize();
    sendBtn.disabled = true;
    const bubble = addMsg('bot', '<p class="typing">…</p>');
    try {
      if (settings.mode === 'ai') await aiAnswer(q, bubble, rq);
      else { if (!NKP.items.length) { bubble.innerHTML = '<p class="typing">Loading the archive of Supreme Court decisions (first time only)…</p>'; await nkpLoad(); } bubble.innerHTML = localAnswer(rq) + nkpSection(rq); }
    } finally { sendBtn.disabled = false; messagesEl.scrollTop = messagesEl.scrollHeight; input.focus(); }
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; }
  input.addEventListener('input', autosize);
  $('clearBtn').addEventListener('click', () => { messagesEl.innerHTML = ''; history.length = 0; welcome(); });

  // open entry buttons anywhere
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    const entry = KB.byId.get(b.dataset.open); if (entry) openDetail(entry);
  });
  function openDetail(e) { $('detailBody').innerHTML = `<div class="bubble">${entryHtml(e, true)}</div>`; $('detail').classList.remove('hidden'); $('detailClose').focus(); }
  $('detailClose').addEventListener('click', () => $('detail').classList.add('hidden'));
  $('detail').addEventListener('click', e => { if (e.target === $('detail')) $('detail').classList.add('hidden'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('detail').classList.add('hidden'); });

  // ---------- views ----------
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + t.dataset.view));
    $('viewTitle').textContent = t.textContent;
    $('sidebar').classList.remove('open');
    if (t.dataset.view === 'explore') renderExplore();
    if (t.dataset.view === 'timeline') renderTimeline();
    if (t.dataset.view === 'latest') renderLatest();
    if (t.dataset.view === 'cases') renderCases(true);
    if (t.dataset.view === 'home') renderHome();
    if (t.dataset.view === 'customize') fillCustomize();
  }));
  const go = v => { const t = document.querySelector(`.tab[data-view="${v}"]`); if (t) t.click(); };
  $('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));

  function renderExplore() {
    const q = $('exploreSearch').value.trim(), cat = $('exploreCat').value;
    let list = KB.entries;
    if (cat) list = list.filter(e => e.category === cat);
    if (q) { const ids = new Set(search(q, 60).map(h => h.e.id)); list = list.filter(e => ids.has(e.id)); }
    else list = [...list].sort((a, b) => (a.year || 9999) - (b.year || 9999) || a.title.localeCompare(b.title));
    $('exploreList').innerHTML = list.map(e => `<div class="card" data-open="${esc(e.id)}"><div class="row">${catChip(e.category)}${yearChip(e)}</div><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p></div>`).join('') || '<p style="padding:16px">No entries match.</p>';
  }
  $('exploreSearch').addEventListener('input', renderExplore);
  $('exploreCat').addEventListener('change', renderExplore);
  function renderTimeline() {
    const items = KB.entries.filter(e => e.year && e.category !== 'news').sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
    $('timeline').innerHTML = items.map(e => `<div class="tl-item"><div class="year">${e.year}</div><div class="body" data-open="${esc(e.id)}"><div class="row">${catChip(e.category)}</div><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p></div></div>`).join('');
  }

  function renderLatest() {
    const items = KB.news || [];
    const gen = KB.newsMeta?.generated ? new Date(KB.newsMeta.generated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    $('latest').innerHTML = `<p class="lede">Headlines from Nepali press feeds mentioning courts, statutes, bills and legal institutions. Refreshed automatically every week${gen ? ' (last: ' + esc(gen) + ')' : ''}. These are leads, not verified entries.</p>` +
      (items.length ? items.map(n => `<a class="news" href="${esc(n.url)}" target="_blank" rel="noopener"><div class="news-meta">${esc(n.published || '')} · ${esc(n.source)}</div><h3>${esc(n.title)}</h3>${n.summary ? `<p>${esc(n.summary)}</p>` : ''}</a>`).join('') : '<p>No headlines loaded yet.</p>');
  }

  // ---------- settings UI ----------
  function syncModeUI() {
    const m = settings.mode;
    document.querySelectorAll('input[name=mode]').forEach(r => r.checked = r.value === m);
    $('aiSettings').classList.toggle('hidden', m !== 'ai');
  }
  document.querySelectorAll('input[name=mode]').forEach(r => r.addEventListener('change', () => { settings.mode = r.value; syncModeUI(); }));
  $('apiKey').value = settings.key; $('apiKey').addEventListener('change', () => settings.key = $('apiKey').value.trim());
  $('model').value = settings.model; $('model').addEventListener('change', () => settings.model = $('model').value);
  $('webSearch').checked = settings.web; $('webSearch').addEventListener('change', () => settings.web = $('webSearch').checked);
  syncModeUI();
  function renderStarters() { $('starters').innerHTML = starters().map(s => `<button type="button">${esc(s)}</button>`).join(''); }
  $('starters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelector('.tab[data-view=chat]').click(); ask(b.textContent); });

  function welcome() {
    const focusText = P.focus === 'corporate' ? 'corporate and commercial work: companies, restaurants and hospitality, contracts, trademarks and patents, tax, labour and disputes' : P.focus === 'litigation' ? 'litigation: procedure, remedies and the leading Supreme Court decisions' : 'every area of Nepal law';
    addMsg('bot', `<p><b>Namaste${P.name ? ', ' + esc(firstName(P.name)) : ''}.</b> This desk is set up for ${focusText}. Behind it sit the curated knowledge base and ${NKP.meta ? NKP.meta.count.toLocaleString() : 'over ten thousand'} published Supreme Court decisions from Nepal Kanoon Patrika.</p><p>Ask a question or pick a quick question on the left. <b>Knowledge base</b> mode shows matching entries and decisions instantly; <b>AI synthesis</b> mode has Claude read them and write a reasoned answer.</p>`);
  }


  // ---------- NKP archive: every published Supreme Court decision (nkp.gov.np) ----------
  const NKP = { items: [], docs: [], idf: new Map(), avgLen: 1, meta: null, shards: new Map(), ready: null, byNo: new Map() };
  // English query words -> Nepali terms used in NKP subjects and headnotes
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
  const NSTOP = new Set(['समेत', 'को', 'का', 'की', 'ले', 'लाई', 'मा', 'बाट', 'र', 'छ', 'हो', 'भन्ने', 'गरी', 'गरेको', 'भएको', 'हुने', 'नै', 'पनि', 'यो', 'त्यो', 'सो', 'उक्त', 'भनी', 'गर्ने', 'गरिएको', 'तथा', 'वा', 'मुद्दा', 'श्री', 'निज', 'हुन', 'गर्न', 'भई', 'गरे', 'अन्य', 'जो', 'चाहिने', 'गरिपाऊँ', 'गरिपाउँ', 'लगायत', 'सहित']);
  const ntok = s => String(s || '').toLowerCase().replace(/[।,;:()\[\]"'“”‘’\-–\/.?!#]/g, ' ').split(/\s+/).filter(Boolean)
    .map(w => (w.length > 4 && /[ऀ-ॿ]/.test(w)) ? w.replace(/(हरूको|हरूका|हरूले|हरूलाई|हरूमा|हरू|हरु|समेत|सम्म|देखि|बाट|लाई|ले|को|का|की)$/, '') : w)
    .filter(w => w.length > 1 && !NSTOP.has(w) && !STOP.has(w)).map(w => /^[a-z0-9]+$/.test(w) ? stem(w) : w);
  function nkpBuild() {
    const df = new Map();
    NKP.docs = NKP.items.map(it => {
      const tf = new Map();
      const add = (t, w) => { for (const x of ntok(t)) tf.set(x, (tf.get(x) || 0) + w); };
      add(it[2], 5); add(it[8], 1); add(it[6], 1.5); add(it[7], 0.5);
      let len = 0; for (const v of tf.values()) len += v;
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      return { tf, len, subj: new Set(ntok(it[2])) };
    });
    const N = NKP.docs.length; NKP.avgLen = NKP.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, N);
    NKP.idf = new Map(); for (const [t, n] of df) NKP.idf.set(t, Math.log(1 + (N - n + 0.5) / (n + 0.5)));
  }
  function nkpTerms(query) {
    const terms = new Map();
    for (const t of ntok(query)) terms.set(t, 1);
    for (const w of query.toLowerCase().split(/[^a-z]+/)) { const k = w.replace(/s$/, ''); for (const key of [w, k]) if (NEP[key]) for (const v of NEP[key]) terms.set(v, Math.max(terms.get(v) || 0, 0.9)); }
    return terms;
  }
  function nkpSearch(query, k = 8, filter) {
    if (!NKP.items.length) return [];
    const terms = nkpTerms(query); const years = (query.match(/\b(20[0-8]\d)\b/g) || []).map(Number);
    const k1 = 1.4, b = 0.5, out = [];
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
    out.sort((a, b) => b.s - a.s); return out.slice(0, k);
  }
  async function nkpLoad() {
    if (NKP.ready) return NKP.ready;
    NKP.ready = fetch('nkp/index.json').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return; NKP.meta = d.meta; NKP.items = d.items; for (const it of NKP.items) NKP.byNo.set(it[0], it); nkpBuild();
      const el = $('stats'); if (el && NKP.meta) el.innerHTML += `<br><b>${NKP.meta.count.toLocaleString()}</b> published Supreme Court decisions (NKP)`;
      const ys = $('casesYear'); if (ys) ys.innerHTML = '<option value="">All years (BS)</option>' + [...NKP.meta.years].reverse().map(y => `<option value="${y}">${y} BS</option>`).join('');
      renderHome();
    }).catch(() => {});
    return NKP.ready;
  }
  async function nkpRecord(no) {
    const it = NKP.byNo.get(no); if (!it) return null;
    const y = it[3] || 0;
    if (!NKP.shards.has(y)) NKP.shards.set(y, fetch(`nkp/y${y}.json`).then(r => r.json()).catch(() => ({})));
    const shard = await NKP.shards.get(y); return shard[String(no)] || null;
  }
  const nkpCite = r => `ने.का.प. ${r.bs_year || ''}${r.vol ? ', भाग ' + r.vol : ''}${r.issue ? ', अंक ' + r.issue : ''}${r.month ? ' (' + r.month + ')' : ''}, निर्णय नं. ${r.no}`;
  function nkpRowHtml(it) {
    return `<button class="case" data-nkp="${it[0]}"><div class="case-meta"><span class="chip c-${esc(it[6])}">${esc(it[6])}</span> निर्णय नं. ${it[0]} · ${esc(it[5] || '')} BS${it[7] ? ' · ' + esc(it[7]) : ''}</div><h3>${esc(it[2])}</h3>${it[8] ? `<p>${esc(it[8])}…</p>` : ''}</button>`;
  }
  function nkpHtml(r) {
    const list = arr => arr && arr.length ? `<ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    return `<div class="entry-head"><h3>निर्णय नं. ${r.no} – ${esc(r.subject)}</h3><span class="chip c-${esc(r.type)}">${esc(r.type)}</span>${r.ad_year ? `<span class="chip blue">${r.ad_year} AD</span>` : ''}</div>
      <p class="meta" style="border:0;padding:0;margin:0 0 10px"><b>${esc(nkpCite(r))}</b><br>फैसला मिति ${esc(r.date_bs || '')} · ${esc(r.bench || '')}${r.case_nos && r.case_nos.length ? ' · ' + r.case_nos.map(esc).join(', ') : ''}</p>
      ${r.judges && r.judges.length ? `<p><b>इजलास:</b> ${r.judges.map(esc).join(', ')}</p>` : ''}
      ${r.parties && r.parties.length ? `<div class="parties">${r.parties.map(p => `<div>${esc(p)}</div>`).join('')}</div>` : ''}
      ${r.headnotes && r.headnotes.length ? `<h4>नजिर / सिद्धान्त</h4>${r.headnotes.map((h, i) => `<blockquote>${esc(h)}${r.headnote_refs && r.headnote_refs[i] ? ` <small>(${esc(r.headnote_refs[i])})</small>` : ''}</blockquote>`).join('')}` : '<p class="meta">No headnote was published for this decision.</p>'}
      ${r.laws && r.laws.length ? `<h4>सम्बद्ध कानून</h4>${list(r.laws)}` : ''}
      ${r.precedents && r.precedents.length ? `<h4>अवलम्बित नजिर</h4>${list(r.precedents)}` : ''}
      ${r.counsel && r.counsel.length ? `<h4>कानून व्यवसायी</h4>${list(r.counsel)}` : ''}
      ${r.lower_courts && r.lower_courts.length ? `<p><b>तल्लो तह:</b> ${r.lower_courts.map(esc).join('; ')}</p>` : ''}
      ${r.excerpt ? `<details class="more"><summary>फैसलाको सुरुका अंश (${(r.judgment_chars || 0).toLocaleString()} characters in full)</summary><p>${esc(r.excerpt)}…</p></details>` : ''}
      <div class="meta sources"><b>Source</b><ul><li><a href="${esc(r.url)}" target="_blank" rel="noopener">Full judgment on nkp.gov.np (Nepal Kanoon Patrika, Supreme Court of Nepal)</a></li></ul></div>`;
  }
  async function openNkp(no) {
    $('detailBody').innerHTML = '<div class="bubble"><p class="typing">Loading decision…</p></div>'; $('detail').classList.remove('hidden');
    const r = await nkpRecord(no);
    $('detailBody').innerHTML = `<div class="bubble">${r ? nkpHtml(r) : '<p class="err">Could not load this decision.</p>'}</div>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-nkp]'); if (b) openNkp(Number(b.dataset.nkp)); });
  function nkpSection(q) {
    const hits = nkpSearch(q, 6); if (!hits.length || hits[0].s < 2) return '';
    return `<div class="meta"><b>Published Supreme Court decisions (Nepal Kanoon Patrika)</b><div class="cases-inline">${hits.map(h => nkpRowHtml(h.it)).join('')}</div><span>Open the Cases tab to search all ${NKP.meta ? NKP.meta.count.toLocaleString() : ''} decisions by year and type.</span></div>`;
  }
  // Cases tab
  let casesShown = 0, casesList = [];
  function renderCases(reset = true) {
    if (!NKP.items.length) { $('casesList').innerHTML = '<p class="meta">Loading the decision archive…</p>'; nkpLoad().then(() => renderCases()); return; }
    const q = $('casesSearch').value.trim(), y = $('casesYear').value, t = $('casesType').value;
    const filter = it => (!y || String(it[3]) === y) && (!t || (t === 'corp' ? NKP_CORP_RE.test(it[2]) : it[6] === t));
    if (reset) { casesShown = 0; casesList = q ? nkpSearch(q, 400, filter).map(h => h.it) : NKP.items.filter(filter).slice().sort((a, b) => b[0] - a[0]); }
    const next = casesList.slice(casesShown, casesShown + 60); casesShown += next.length;
    const html = next.map(it => nkpRowHtml(it)).join('');
    if (reset) $('casesList').innerHTML = `<p class="meta" style="border:0;padding:0">${casesList.length.toLocaleString()} decision${casesList.length === 1 ? '' : 's'}${q ? ' matching “' + esc(q) + '”' : ''}</p>` + html; else $('casesList').insertAdjacentHTML('beforeend', html);
    $('casesMore').classList.toggle('hidden', casesShown >= casesList.length);
  }
  $('casesSearch').addEventListener('input', () => renderCases(true));
  $('casesYear').addEventListener('change', () => renderCases(true));
  $('casesType').addEventListener('change', () => renderCases(true));
  $('casesMore').addEventListener('click', () => renderCases(false));


  // ---------- Home: the profile page ----------
  function renderHome() {
    const el = $('home'); if (!el) return;
    const list = (arr, empty) => arr && arr.length ? `<ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="empty">${empty}</p>`;
    const core = KB.entries.filter(e => e.category !== 'news').length;
    const decisions = NKP.meta ? NKP.meta.count : 0;
    const corpCases = NKP.items.length ? NKP.items.filter(it => NKP_CORP_RE.test(it[2])).sort((a, b) => b[0] - a[0]).slice(0, 5) : [];
    el.innerHTML = `
      <section class="hero">
        ${P.photo ? `<img class="photo" id="heroPhoto" src="${esc(P.photo)}" alt="${esc(P.name)}">` : `<div class="photo placeholder">${esc(initials(P.name))}</div>`}
        <div>
          <p class="eyebrow">${esc(P.honorific || '')}${P.firm ? ' · ' + esc(P.firm) : ''}</p>
          <h2>${esc(P.name)}</h2>
          ${P.role ? `<p class="role">${esc(P.role)}${P.location ? ' · ' + esc(P.location) : ''}</p>` : ''}
          ${P.firmTagline ? `<p class="tagline">“${esc(P.firmTagline)}”</p>` : ''}
          <div class="actions">
            <button class="btn primary" data-go="chat">Ask a question</button>
            <button class="btn" data-go="cases" data-corp="1">Commercial decisions</button>
            ${P.firmUrl ? `<a class="btn" href="${esc(P.firmUrl)}" target="_blank" rel="noopener">${esc(P.firm || 'Firm website')} ↗</a>` : ''}
            ${P.profileUrl ? `<a class="btn" href="${esc(P.profileUrl)}" target="_blank" rel="noopener">Profile ↗</a>` : ''}
            ${P.email ? `<a class="btn" href="mailto:${esc(P.email)}">Email</a>` : ''}
          </div>
        </div>
      </section>
      <div class="home-grid">
        <div style="display:flex;flex-direction:column;gap:22px">
          <section class="home-card"><h3>About</h3>${P.bio ? `<p>${esc(P.bio)}</p>` : '<p class="empty">Add a short bio in Customize.</p>'}</section>
          <section class="home-card"><h3>Practice areas</h3>${(P.practice || []).length ? `<div class="practice">${P.practice.map(a => `<button data-area="${esc(a)}">${esc(a)}</button>`).join('')}</div>` : '<p class="empty">Add practice areas in Customize.</p>'}</section>
        </div>
        <div style="display:flex;flex-direction:column;gap:22px">
          <section class="home-card"><h3>Education</h3>${list(P.education, 'Add education in Customize.')}</section>
          <section class="home-card"><h3>Experience</h3>${list(P.experience, 'Add experience in Customize.')}</section>
          <section class="home-card"><h3>Research desk</h3><div class="desk-stats">
            <div><b>${decisions ? decisions.toLocaleString() : '…'}</b><span>Supreme Court decisions</span></div>
            <div><b>${core || '…'}</b><span>curated entries</span></div>
            <div><b>${(KB.news || []).length || '…'}</b><span>legal headlines</span></div>
          </div></section>
        </div>
      </div>
      ${corpCases.length ? `<section class="home-card"><h3>Latest commercial decisions</h3><div class="cases-inline">${corpCases.map(it => nkpRowHtml(it)).join('')}</div></section>` : ''}
      <p class="home-note">A personal research desk. Not an advertisement or solicitation, and not legal advice.</p>`;
    const img = $('heroPhoto'); if (img) img.addEventListener('error', () => { img.outerHTML = `<div class="photo placeholder">${esc(initials(P.name))}</div>`; });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-area]');
    if (a) { go('chat'); const area = a.dataset.area; ask(`Give me a practice overview of ${area} in Nepal: governing law, procedure and authorities, documents, deadlines, key Supreme Court decisions, common pitfalls and practice tips.`, { retrieve: area, label: `Practice overview: ${area}` }); return; }
    const g = e.target.closest('[data-go]');
    if (g) { if (g.dataset.corp) { $('casesType').value = 'corp'; $('casesSearch').value = ''; } go(g.dataset.go); }
  });
  $('focusPill').addEventListener('click', () => go('customize'));

  // ---------- Customize ----------
  const ARRAY_KEYS = ['education', 'experience', 'practice', 'starters'];
  const SWATCHES = ['#D10000', '#111827', '#1d4ed8', '#047857', '#7c3aed', '#b45309'];
  function fillCustomize() {
    const f = $('customizeForm');
    for (const k of PROFILE_KEYS) { const el = f.elements[k]; if (!el) continue; el.value = ARRAY_KEYS.includes(k) ? (P[k] || []).join('\n') : (P[k] || ''); }
    $('swatches').innerHTML = SWATCHES.map(c => `<button type="button" data-sw="${c}" style="background:${c}" class="${c.toLowerCase() === String(P.accent).toLowerCase() ? 'on' : ''}" aria-label="Accent ${c}"></button>`).join('');
    $('saveNote').textContent = '';
  }
  $('swatches').addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (!b) return; const f = $('customizeForm'); f.elements.accent.value = b.dataset.sw; document.querySelectorAll('#swatches button').forEach(x => x.classList.toggle('on', x === b)); document.documentElement.style.setProperty('--accent', b.dataset.sw); });
  $('customizeForm').elements.accent.addEventListener('input', e => document.documentElement.style.setProperty('--accent', e.target.value));
  $('customizeForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, o = {};
    for (const k of PROFILE_KEYS) {
      const el = f.elements[k]; if (!el) continue;
      const v = ARRAY_KEYS.includes(k) ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.value.trim();
      if (JSON.stringify(v) !== JSON.stringify(PROFILE_DEFAULTS[k] ?? (ARRAY_KEYS.includes(k) ? [] : ''))) o[k] = v;
    }
    const ok = saveOverrides(o);
    applyPrefs();
    $('saveNote').textContent = ok ? 'Saved in this browser.' : 'Could not save: this browser blocks local storage.';
  });
  $('photoUpload').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { const img = new Image(); img.onload = () => {
      const size = 320, c = document.createElement('canvas'); c.width = c.height = size;
      const s = Math.min(img.width, img.height), ctx = c.getContext('2d');
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      $('customizeForm').elements.photo.value = c.toDataURL('image/jpeg', 0.85);
      $('saveNote').textContent = 'Photo ready. Press Save.';
    }; img.src = reader.result; };
    reader.readAsDataURL(file);
  });
  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'nepal-law', version: 1, profile: { ...loadOverrides() } }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nepal-law-settings.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('importFile').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    file.text().then(t => {
      const d = JSON.parse(t), src = d.profile || d, o = {};
      for (const k of PROFILE_KEYS) if (k in src) o[k] = src[k];
      saveOverrides(o); applyPrefs(); fillCustomize(); $('saveNote').textContent = 'Imported and saved.';
    }).catch(() => { $('saveNote').textContent = 'That file is not a valid settings export.'; });
    e.target.value = '';
  });
  $('resetBtn').addEventListener('click', () => {
    if (!confirm('Reset the profile and preferences in this browser to the defaults?')) return;
    try { localStorage.removeItem(PREF_KEY); } catch {}
    applyPrefs(); fillCustomize(); $('saveNote').textContent = 'Reset to defaults.';
  });

  function applyPrefs() {
    P = currentProfile();
    const root = document.documentElement;
    if (P.accent) root.style.setProperty('--accent', P.accent); else root.style.removeProperty('--accent');
    if (P.theme === 'light' || P.theme === 'dark') root.setAttribute('data-theme', P.theme); else root.removeAttribute('data-theme');
    $('brandTag').textContent = `Research desk${P.firm ? ' · ' + P.firm : ''}`;
    $('focusPill').textContent = P.focus === 'corporate' ? 'Corporate focus' : P.focus === 'litigation' ? 'Litigation focus' : 'General';
    document.title = `Nepal Law · ${P.name || 'Research desk'}`;
    renderStarters();
    renderHome();
  }
  applyPrefs();
  fetch('profile.json?t=' + Date.now()).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => {
    const clean = {}; for (const k of PROFILE_KEYS) if (d && k in d) clean[k] = d[k];
    PROFILE_DEFAULTS = { ...PROFILE_FALLBACK, ...clean }; applyPrefs();
  });

  // ---------- boot ----------
  const loadNews = fetch('updates.json?t=' + Date.now()).then(r => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] }));
  Promise.all([fetch('kb.json').then(r => r.json()), loadNews]).then(([data, news]) => {
    KB.entries = data.entries; KB.meta = data.meta || {};
    KB.news = news.items || []; KB.newsMeta = news;
    // Headlines become lightweight 'news' entries so retrieval and AI mode can see recent developments.
    for (const [i, n] of KB.news.entries()) KB.entries.push({ id: 'news-' + i, title: n.title, category: 'news', period: n.published || '', year: n.published ? Number(n.published.slice(0, 4)) : null, summary: n.summary || n.title, details: `${n.summary || n.title}\n\nSource: ${n.source}${n.published ? ', ' + n.published : ''}. Read the report: ${n.url}\n\n*Press headline from the weekly feed; not a verified knowledge-base entry.*`, keywords: ['news', 'recent', 'latest', n.source], sources: [{ title: n.source, url: n.url }], related: [] });
    for (const e of KB.entries) KB.byId.set(e.id, e);
    buildIndex();
    const cats = [...new Set(KB.entries.map(e => e.category))].sort();
    $('exploreCat').innerHTML += cats.map(c => `<option value="${esc(c)}">${esc(c)} (${KB.entries.filter(e => e.category === c).length})</option>`).join('');
    const core = KB.entries.filter(e => e.category !== 'news').length;
    $('stats').innerHTML = `<b>${core}</b> entries · <b>${cats.length - (KB.news.length ? 1 : 0)}</b> categories · <b>${KB.news.length}</b> headlines<br>Built ${esc(KB.meta.built || '')}`;
    welcome();
    renderHome();
    setTimeout(nkpLoad, 400);
  }).catch(err => addMsg('bot', `<p class="err">Could not load kb.json (${esc(err.message)}). If you opened index.html directly from disk, serve the folder over HTTP instead, e.g. <code>python3 -m http.server</code>.</p>`));
})();
