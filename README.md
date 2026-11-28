# Nepal Law

A chat-style research companion on the law of Nepal, built for **Rochak Dhungel, CEO of Kanooni Astra**. It holds 281 curated entries and all 10,487 Supreme Court decisions published in Nepal Kanoon Patrika (1958 to 2026).
It covers the arc from the Muluki Ain of 1854 to the Constitution of 2015 and the 2017 codes, the
court system and the legal profession, landmark Supreme Court decisions, current affairs, and the
legal-tech landscape. It gives facts, sources, viewpoints and ideas. It is not legal advice.

**Live site:** https://drabid09.github.io/nepal-law/

## What is in the repo

| Path | What it is |
|---|---|
| `data/*.json` | The curated dataset. One JSON array per topic, every entry following `data/SCHEMA.md`. |
| `data/nkp/*.jsonl` | Every Supreme Court decision published in Nepal Kanoon Patrika, harvested from nkp.gov.np: number, citation, bench, judges, parties, headnotes, cited law, precedents, counsel, an excerpt and the link. |
| `docs/nkp/` | Generated: a compact search index of all decisions plus one shard per Bikram Sambat year. |
| `docs/` | The website (static HTML, CSS and JS, no build step). Served by GitHub Pages. |
| `docs/profile.json` | Default profile, practice areas, quick questions, focus and accent colour. |
| `docs/kb.json` | The merged, validated knowledge base the site loads. Generated, do not hand-edit. |
| `tools/build_kb.py` | Validates `data/` and writes `docs/kb.json`. |
| `tools/harvest_nkp.py` | Resumable harvester for nkp.gov.np decision pages. |
| `tools/build_nkp.py` | Builds `docs/nkp/` from the harvested decisions. |
| `tools/dedupe.py` | Renames duplicate ids across data files. |
| `tools/clean_nkp.py` | Strips Word style code that some NKP pages embed. |
| `tools/nkp_query.py` | Command-line search over the harvested decisions. |

## Personal desk for Rochak Dhungel

The site opens on a **Home** page for Advocate Rochak Dhungel, co-founder of Kanooni Astra, with a
link to [kanooniastra.com](https://kanooniastra.com). It uses the firm's colours and type (Astra
red, deep slate, Barlow Condensed) and is set up for corporate and commercial practice: companies,
restaurants and hospitality, contracts, trademarks and patents, tax, labour and disputes.

Everything on Home is editable:

- **Customize tab**: profile, photo, bio, education, experience, practice areas, quick questions,
  focus (corporate, litigation or general), accent colour and light or dark mode. Saved in the
  browser, with export and import to move settings between devices.
- **`docs/profile.json`**: the defaults every visitor sees. Edit it on GitHub to change them.

In corporate focus, search ranks company, commercial, hospitality, IP, tax and labour material and
commercial Supreme Court decisions first, and AI answers are framed for business clients.

## How the assistant works

Two answer modes, switchable in the sidebar:

1. **Knowledge base** (default). Runs entirely in the browser. A BM25-style index over the entries,
   with a Nepali-English synonym layer (ansha, jaheri, thunchhek, samvidhan...), ranks the entries
   against the question and shows the best matches with their sources and related entries.
   Nothing leaves the device and no key is needed.
2. **AI synthesis**. The same retrieval picks the top entries, then Claude reads them and writes a
   reasoned answer with viewpoints, critiques and ideas, naming the entries it relied on. You paste
   your own Anthropic API key; it is kept in the browser's localStorage only and sent directly to
   `api.anthropic.com`. Default model is Claude Opus 5.5; Sonnet 5.5 and Haiku 5.5 are selectable.

The **Cases** tab searches every published Supreme Court decision in English or Nepali (an
English-to-Nepali term map turns "rape" into जबरजस्ती करणी, "partition" into अंश, and so on), filtered
by year and type. The chat shows matching decisions under every answer, and AI synthesis mode
passes their headnotes to Claude so it can cite them by decision number.

Explore and Timeline tabs let you browse every curated entry by category or chronologically.

## Run it locally

```bash
python3 -m http.server 8765 --directory docs
```

Then open http://localhost:8765. (Opening `index.html` straight from disk will not work because
the page fetches `kb.json`.)

## Refresh the decision archive

```bash
python3 -I tools/harvest_nkp.py --start 1 --end 12000 --workers 4
python3 -I tools/build_nkp.py
```

The harvester skips ids already on disk, so re-running only fetches new pages. The weekly
GitHub Action does this automatically for the newest page ids.

## Add or fix an entry

1. Edit the right file in `data/` (or add a new `data/<topic>.json`). Follow `data/SCHEMA.md`:
   permanent kebab-case `id`, one of the listed categories, real sources only.
2. Rebuild and validate:

```bash
python3 tools/build_kb.py
```

3. Commit `data/` and the regenerated `docs/kb.json` together.

## Caveats

- Entries were researched from public sources in November 2026. Where a fact could not be verified
  the entry says so. Statutes get amended and court practice varies: check the official text at
  lawcommission.gov.np and the decisions portal at supremecourt.gov.np before relying on anything.
- Nepal Kanoon Patrika (NKP) citations appear only where they were verified.
- The dataset is a starting corpus, not the whole of Nepali law. Pull requests welcome.

## Licence

Dataset and code: MIT. The underlying laws and judgments are public documents of Nepal.
