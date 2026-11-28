# Nepal Law

A chat-style research companion on the law of Nepal, built for **Rochak Dhungel, CEO of Kanooni Astra**.
It covers the arc from the Muluki Ain of 1854 to the Constitution of 2015 and the 2017 codes, the
court system and the legal profession, landmark Supreme Court decisions, current affairs, and the
legal-tech landscape. It gives facts, sources, viewpoints and ideas. It is not legal advice.

**Live site:** https://drabid09.github.io/nepal-law/

## What is in the repo

| Path | What it is |
|---|---|
| `data/*.json` | The dataset. One JSON array per topic, every entry following `data/SCHEMA.md`. |
| `docs/` | The website (static HTML, CSS and JS, no build step). Served by GitHub Pages. |
| `docs/kb.json` | The merged, validated knowledge base the site loads. Generated, do not hand-edit. |
| `tools/build_kb.py` | Validates `data/` and writes `docs/kb.json`. |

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

Explore and Timeline tabs let you browse every entry by category or chronologically.

## Run it locally

```bash
python3 -m http.server 8765 --directory docs
```

Then open http://localhost:8765. (Opening `index.html` straight from disk will not work because
the page fetches `kb.json`.)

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
