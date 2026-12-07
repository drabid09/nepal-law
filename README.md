# Nepal Law

A personal research desk on the law of Nepal for **Advocate Rochak Dhungel, co-founder of
[Kanooni Astra](https://kanooniastra.com)**, set up for corporate and commercial practice:
companies, restaurants and hospitality, contracts, trademarks and patents, tax, labour and disputes.

## In plain words

**What it is:** A searchable library of Nepal's law (court decisions, acts and legal news) with a chat box you can ask questions in English or Nepali. It runs entirely in the browser, with no AI service behind it.

**What's inside:**
- `data/`: the collected material, such as Supreme Court judgments and bulletins, decisions from the High, Special and District Courts, and Law Commission acts
- `docs/`: the website itself, served free by GitHub Pages
- `tools/`: small programs that collect the material from public government sites and turn it into searchable indexes
- `.github/workflows/`: timers that keep collecting new court decisions and refresh the news and laws every week

**Why it exists:** Nepal's legal information is spread across many government sites that are slow and hard to search. This brings it together in one fast place. It was set up for Advocate Rochak Dhungel (Kanooni Astra) for his corporate and commercial practice.

**What I'm aiming for:** A complete, always-current legal research desk that updates itself, costs nothing to run, and makes finding the right case or law take seconds instead of hours. It is not legal advice; the official texts remain the authority.

**Live site:** https://drabid09.github.io/nepal-law/

It answers in a conversational chat, entirely in the browser, from a knowledge base of about
66,000 items. There is no AI service or API key involved.

| Layer | Items | Source |
|---|---|---|
| Supreme Court judgments | 33,330 | The court's public judgment upload register, 2078 BS onward: case number, parties, dates, official full-text links |
| High Court, Special Court and District Court decisions | growing well past 100,000 | Every case recorded as decided (फैसला) in the public daily cause list of all 96 courts below the Supreme Court, 2078 BS onward: case number, subject, parties, bench, date and outcome. Collected on GitHub's servers by `.github/workflows/harvest-courts.yml` every six hours |
| Supreme Court Bulletin summaries | 22,408 | 385 of the 431 issues of the court's fortnightly Bulletin (सर्वोच्च अदालत बुलेटिन), 2065 BS onward: bench, case number, parties, date and the summary of what was held, extracted from the PDFs |
| Published Supreme Court decisions | 10,487 | Every decision in Nepal Kanoon Patrika (nkp.gov.np), 2015–2082 BS: citation, bench, parties, headnotes, law applied, precedents |
| Curated notes | 788 | Researched English notes on statutes, procedures, corporate and hospitality practice, landmark cases, institutions and history, each with sources |
| Laws and publications | 605 | Law Commission acts and regulations, the court's important decisions, Supreme Court Bulletin issues |
| Legal headlines | ~80 | Nepali press feeds, refreshed weekly |

## Using it

- **Home** is Rochak's profile page with his practice areas and the size of the knowledge base.
- **Chat** answers plain questions in English or Nepali, follows up naturally ("what about the
  fees?", "tell me more", "show me the cases"), looks up a case by number (`079-CI-0473`), a
  decision by number ("decision 9999"), or a party ("cases against नेपाल टेलिकम").
- **Cases** searches the published decisions, the Bulletin summaries, every judgment since 2078 BS,
  and the laws and publications library.
- **Explore**, **Timeline** and **Latest** browse the curated notes, the legal history and the headlines.
- **Customize** edits the profile, practice areas, focus (corporate, litigation or general), accent
  colour and light or dark mode, saved per browser. `docs/profile.json` sets the defaults.

## What's in the repo

| Path | What it is |
|---|---|
| `data/*.json` | Curated notes, one JSON array per topic, following `data/SCHEMA.md` |
| `data/nkp/` | Harvested Nepal Kanoon Patrika decisions and the bulletin list |
| `data/bulletins/` | Decision summaries extracted from the Bulletin PDFs (`decisions.jsonl.gz`), and the glyph table used to repair them (the PDFs themselves are not committed) |
| `data/courts/` | Decided cases from every court's cause lists (`<court>/<BS year>-<month>.jsonl.gz`, with `done.txt` progress) |
| `data/sc/` | Harvested Supreme Court upload register and the important-decisions list |
| `data/lawcommission.jsonl` | Harvested Law Commission instruments |
| `docs/` | The website (static HTML, CSS and JS) and its generated indexes, served by GitHub Pages |
| `tools/` | Harvesters, cleaners and index builders (Python standard library only) |
| `.github/workflows/update.yml` | Weekly refresh of headlines, decisions, judgments and laws |

## Run it locally

```bash
python3 -m http.server 8765 --directory docs
```

## Rebuild after changes

```bash
python3 -I tools/dedupe.py && python3 -I tools/build_kb.py
python3 -I tools/build_nkp.py && python3 -I tools/build_sc.py && python3 -I tools/build_library.py
python3 -I tools/build_bulletins.py && python3 -I tools/build_courts.py
```

Nothing needs to run on a laptop: the weekly workflow and the court-harvest workflow do the
collecting on GitHub's servers and commit the results.

### Re-extracting the Bulletin

The Bulletin PDFs need `pypdf` and `fonttools` (`python3 -m venv .venv && .venv/bin/pip install pypdf fonttools`).

```bash
python3 -I tools/harvest_bulletin_list.py
python3 -I tools/fetch_bulletins.py
.venv/bin/python -I tools/glyph_recover.py build
.venv/bin/python -I tools/extract_bulletins.py
```

The court's PDFs come in three kinds of type:

- **2077 BS onward:** Unicode with a font whose conjuncts map to Latin-1 placeholders, repaired by `tools/kalimati_fix.py`.
- **2072–2076 BS:** the same font exported with those conjuncts unmapped. They are recovered by matching each glyph's outline against the newer issues (`tools/glyph_recover.py`).
- **Before 2072 BS:** mostly legacy Preeti-layout fonts, converted by `tools/preeti.py`.

46 issues are not yet extracted: 19 from 2070–2071 use a Kalimati export that names glyphs only by number, about 14 use Type3 (drawn) fonts that would need OCR, and the rest use one-off font setups.

## How it was collected

Everything comes from public pages, fetched politely with an identified client. Where a court
system protects itself against automated access (the Supreme Court's decided-case register, its
full-text viewer, and the CAPTCHA-protected all-courts portal), the harvesters do not try to get
around it: the register stores the official links, which open normally in a browser.

## Caveats

Not legal advice, not a substitute for the official text, and not an advertisement or
solicitation. Curated notes flag what could not be verified. Statutes change and court practice
varies, so check lawcommission.gov.np and supremecourt.gov.np before relying on anything.

## Licence

Code and curated notes: MIT. Laws and judgments are public documents of Nepal.
