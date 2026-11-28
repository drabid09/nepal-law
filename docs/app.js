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
      return { e, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    return scored.slice(0, k);
  }

  // ---------- state & DOM ----------
  const $ = id => document.getElementById(id);
  const messagesEl = $('messages'), input = $('input'), form = $('chatForm'), sendBtn = $('sendBtn');
  const history = []; // {role, content} plain text, for AI mode
  const STARTERS = [
    'Give me a timeline of Nepal\'s constitutions from 1948 to 2015.',
    'How does a writ petition work at the Supreme Court, and what are the five writs?',
    'What did the Muluki Ain of 1854 do, and why does it still matter?',
    'Explain the 2017 Civil Code\'s rules on partition (ansha) and inheritance.',
    'What are the steps to register a company in Nepal?',
    'Which landmark cases shaped women\'s rights in Nepal?',
    'What gaps in Nepal\'s legal information system could a legal-tech product fill?',
    'What legal and ethical limits apply to an AI legal assistant under Nepal\'s Bar Council rules?',
    'What happened legally after the September 2025 Gen Z protests?',
    'How are Supreme Court cases cited (NKP) and where can I find them online?'
  ];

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
    div.innerHTML = `<div class="who">${role === 'user' ? 'You' : 'NL'}</div><div class="bubble">${html}</div>`;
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
    return `You are "Nepal Law", a research companion on the law of Nepal. You are talking with Rochak Dhungel, CEO of Kanooni Astra, a Nepali legal-tech company, and with lawyers and founders he shares this tool with. Today's date is ${new Date().toISOString().slice(0, 10)}.

You answer from a curated knowledge base of entries on Nepal's constitutional history, codes and statutes, courts and institutions, landmark cases, current affairs and legal-tech. Relevant entries are supplied inside <retrieved_entries> tags with each user turn.

How to answer:
- Ground every factual claim in the retrieved entries. Name the entry you rely on in square brackets, e.g. [Constitution of Nepal 2015]. If the entries do not cover something, say so plainly and, if you add general knowledge, mark it as "from general knowledge, verify".
- Give viewpoints, not just facts: critiques, competing readings, reform debates, practical implications, and ideas for a legal-tech founder when the question invites it.
- Use Nepali terms in parentheses where lawyers use them (ansha, jaheri, thunchhek, Muluki Ain, NKP). Give years in AD, with Bikram Sambat (BS) where the entry does.
- Prefer a short opening answer, then structured detail with headings or bullets. Keep it under about 500 words unless the question needs more.
- Entries flag what could not be verified; carry those flags through rather than smoothing them over.
- Answer in the language of the question: English for English, Nepali (Devanagari) for Nepali. Keep statute and case names in both scripts the first time.
- Entries of category "news" are recent headlines from the press feed, not verified research: treat them as leads and say so.
- If a web search tool is available, use it when the question concerns something after the knowledge base's build date, when the entries flag a fact as unverified, or when the user asks what is current. Say what you found and the date of the source. Prefer lawcommission.gov.np, supremecourt.gov.np, parliament.gov.np and reputable Nepali press.
- This is reference and ideas, not legal advice. Only when giving procedural or case-specific guidance, end with one short line advising confirmation with a licensed Nepali advocate and the official text.`;
  }
  function contextBlock(hits) {
    return hits.map(h => `<entry id="${h.e.id}" category="${h.e.category}" period="${h.e.period || ''}">\n<title>${h.e.title}</title>\n<summary>${h.e.summary}</summary>\n<details>\n${h.e.details}\n</details>\n<sources>${(h.e.sources || []).map(s => s.title + (s.url ? ' – ' + s.url : '')).join('; ')}</sources>\n</entry>`).join('\n\n');
  }
  async function aiAnswer(q, bubble) {
    const key = settings.key.trim();
    if (!key) { bubble.innerHTML = '<p class="err">Add your Anthropic API key in the sidebar to use AI synthesis, or switch back to Knowledge base mode.</p>'; return; }
    const hits = search(q, 8);
    const model = settings.model;
    const userContent = `<retrieved_entries>\n${contextBlock(hits)}\n</retrieved_entries>\n\nQuestion: ${q}`;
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
      bubble.innerHTML = md(text) + `<div class="meta">Grounded in: ${hits.map(h => `<button class="linklike" data-open="${esc(h.e.id)}">${esc(h.e.title)}</button>`).join(' · ')}<br>Model: ${esc(model)}</div>`;
      history.push({ role: 'user', content: q }, { role: 'assistant', content: text || '(no answer)' });
    } catch (err) {
      bubble.innerHTML = `<p class="err">Request failed: ${esc(err.message)}</p><p>Check the key, your credit balance, and that the browser can reach api.anthropic.com. Falling back to the knowledge base:</p>` + localAnswer(q);
    }
  }

  // ---------- chat flow ----------
  async function ask(q) {
    q = q.trim(); if (!q) return;
    addMsg('user', `<p>${esc(q)}</p>`);
    input.value = ''; autosize();
    sendBtn.disabled = true;
    const bubble = addMsg('bot', '<p class="typing">…</p>');
    try {
      if (settings.mode === 'ai') await aiAnswer(q, bubble);
      else { await new Promise(r => setTimeout(r, 60)); bubble.innerHTML = localAnswer(q); }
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
  }));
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
  $('starters').innerHTML = STARTERS.map(s => `<button type="button">${esc(s)}</button>`).join('');
  $('starters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; document.querySelector('.tab[data-view=chat]').click(); ask(b.textContent); });

  function welcome() {
    addMsg('bot', `<p><b>Namaste, and welcome to Nepal Law.</b> I cover Nepal's legal history from the 1854 Muluki Ain to the 2015 Constitution and the 2017 codes, the courts and the profession, landmark Supreme Court cases, current affairs and the legal-tech landscape.</p><p>Ask a question, pick a starter on the left, or browse Explore and Timeline. In <b>Knowledge base</b> mode I show you the matching entries instantly; in <b>AI synthesis</b> mode Claude reads them and writes a reasoned answer with viewpoints and ideas.</p>`);
  }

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
  }).catch(err => addMsg('bot', `<p class="err">Could not load kb.json (${esc(err.message)}). If you opened index.html directly from disk, serve the folder over HTTP instead, e.g. <code>python3 -m http.server</code>.</p>`));
})();
