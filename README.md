# Nepal Law

A personal research desk on the law of Nepal for **Advocate Rochak Dhungel, co-founder of
[Kanooni Astra](https://kanooniastra.com)**, set up for corporate and commercial practice:
companies, restaurants and hospitality, contracts, trademarks and patents, tax, labour and disputes.

**Live site:** https://drabid09.github.io/nepal-law/

It answers in a conversational chat, entirely in the browser, from a knowledge base of about
45,000 items. There is no AI service or API key involved.

| Layer | Items | Source |
|---|---|---|
| Supreme Court judgments | 33,330 | The court's public judgment upload register, 2078 BS onward: case number, parties, dates, official full-text links |
| Published Supreme Court decisions | 10,487 | Every decision in Nepal Kanoon Patrika (nkp.gov.np), 2015–2082 BS: citation, bench, parties, headnotes, law applied, precedents |
| Curated notes | 788 | Researched English notes on statutes, procedures, corporate and hospitality practice, landmark cases, institutions and history, each with sources |
| Laws and publications | 605 | Law Commission acts and regulations, the court's important decisions, Supreme Court Bulletin issues |
| Legal headlines | ~80 | Nepali press feeds, refreshed weekly |

## Using it

- **Home** is Rochak's profile page with his practice areas and the size of the knowledge base.
- **Chat** answers plain questions in English or Nepali, follows up naturally ("what about the
  fees?", "tell me more", "show me the cases"), looks up a case by number (`079-CI-0473`), a
  decision by number ("decision 9999"), or a party ("cases against नेपाल टेलिकम").
- **Cases** searches the published decisions, every judgment since 2078 BS, and the laws and
  publications library.
- **Explore**, **Timeline** and **Latest** browse the curated notes, the legal history and the headlines.
- **Customize** edits the profile, practice areas, focus (corporate, litigation or general), accent
  colour and light or dark mode, saved per browser. `docs/profile.json` sets the defaults.

## What's in the repo

| Path | What it is |
|---|---|
| `data/*.json` | Curated notes, one JSON array per topic, following `data/SCHEMA.md` |
| `data/nkp/` | Harvested Nepal Kanoon Patrika decisions and the bulletin list |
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
```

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
