#!/usr/bin/env python3
"""Draft new knowledge-base entries for recent Nepali legal developments with Claude.

Reads docs/updates.json (the news feed) and the existing entry ids, asks Claude Opus 5.5 — with
live web search — to write up to N new entries that follow data/SCHEMA.md, validates them, and
writes data/auto-<date>.json. Run by .github/workflows/update.yml when the ANTHROPIC_API_KEY
secret is set; the workflow opens a pull request so a human reviews before the entries go live.

    pip install anthropic
    ANTHROPIC_API_KEY=... python3 tools/draft_entries.py --max 6
"""
import argparse, datetime, json, pathlib, re, sys
import anthropic

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA, UPDATES = ROOT / "data", ROOT / "docs" / "updates.json"
CATS = ["era", "constitution", "code", "act", "court", "institution", "case", "procedure", "profession", "concept", "legaltech", "person", "reform"]

ENTRY_SCHEMA = {
    "type": "object",
    "properties": {
        "entries": {"type": "array", "items": {
            "type": "object",
            "properties": {
                "id": {"type": "string"}, "title": {"type": "string"},
                "category": {"type": "string", "enum": CATS},
                "period": {"type": "string"}, "year": {"type": ["integer", "null"]},
                "summary": {"type": "string"}, "details": {"type": "string"},
                "keywords": {"type": "array", "items": {"type": "string"}},
                "sources": {"type": "array", "items": {"type": "object", "properties": {"title": {"type": "string"}, "url": {"type": "string"}}, "required": ["title", "url"], "additionalProperties": False}},
                "related": {"type": "array", "items": {"type": "string"}},
                "updates_existing": {"type": ["string", "null"]}
            },
            "required": ["id", "title", "category", "period", "year", "summary", "details", "keywords", "sources", "related", "updates_existing"],
            "additionalProperties": False
        }},
        "skipped": {"type": "array", "items": {"type": "string"}}
    },
    "required": ["entries", "skipped"], "additionalProperties": False
}

def existing():
    out = {}
    for f in sorted(DATA.glob("*.json")):
        for e in json.loads(f.read_text(encoding="utf-8")):
            out[e["id"]] = {"title": e["title"], "category": e["category"], "summary": e["summary"]}
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--max", type=int, default=6); ap.add_argument("--days", type=int, default=35)
    args = ap.parse_args()
    ids = existing()
    news = json.loads(UPDATES.read_text(encoding="utf-8"))["items"] if UPDATES.exists() else []
    cutoff = (datetime.date.today() - datetime.timedelta(days=args.days)).isoformat()
    news = [n for n in news if (n.get("published") or "9999") >= cutoff][:60]
    today = datetime.date.today().isoformat()
    schema_text = (DATA / "SCHEMA.md").read_text(encoding="utf-8")
    index = "\n".join(f"- {k} [{v['category']}]: {v['title']}" for k, v in ids.items())
    headlines = "\n".join(f"- {n.get('published')} | {n['source']} | {n['title']} | {n['url']}" for n in news) or "(no recent headlines)"

    system = f"""You maintain the dataset of "Nepal Law", a reference knowledge base on the law of Nepal. Today is {today}.
Your job: find legal developments in Nepal from the last {args.days} days that deserve a new entry (a new act, ordinance or amendment; a significant Supreme Court or Constitutional Bench decision; a major reform, commission or legal controversy) and write them up as entries that follow the schema. Use web search to confirm facts and get primary sources (lawcommission.gov.np, supremecourt.gov.np, parliament.gov.np, reputable Nepali press). Write at most {args.max} entries. Skip anything already covered by an existing id unless the development materially changes it; in that case write a fresh entry describing the change and set updates_existing to the old id.

Rules: ids are kebab-case and must not collide with existing ids; details are 200–500 words of markdown with facts, significance, critiques and open questions; never invent a URL, section number or NKP citation — if a fact is unconfirmed say "could not verify"; years are AD; keep Bikram Sambat in titles where commonly used; every entry needs at least one real source URL you actually saw. If nothing merits an entry, return an empty entries list and explain in skipped."""
    user = f"""<schema>\n{schema_text}\n</schema>\n\n<existing_ids>\n{index}\n</existing_ids>\n\n<recent_headlines>\n{headlines}\n</recent_headlines>\n\nResearch and draft the entries now."""

    client = anthropic.Anthropic()
    with client.beta.messages.stream(
        model="claude-opus-5-5", max_tokens=64000,
        betas=["server-side-fallback-2026-07-01"], fallbacks="default",
        output_config={"effort": "high", "format": {"type": "json_schema", "schema": ENTRY_SCHEMA}},
        tools=[{"type": "web_search_20260209", "name": "web_search", "max_uses": 20}],
        system=system, messages=[{"role": "user", "content": user}],
    ) as stream:
        msg = stream.get_final_message()
    if msg.stop_reason == "refusal":
        print("model declined:", getattr(msg, "stop_details", None)); sys.exit(0)
    if msg.stop_reason == "pause_turn":
        print("turn paused before completion; try again"); sys.exit(0)
    text = next((b.text for b in msg.content if b.type == "text"), None)
    if not text:
        print("no text block in response"); sys.exit(0)
    data = json.loads(text)
    good, bad = [], []
    for e in data["entries"]:
        upd = e.pop("updates_existing", None)
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", e["id"]) or e["id"] in ids: bad.append(f"{e['id']}: bad or duplicate id"); continue
        if len(e["details"]) < 200 or not e["sources"]: bad.append(f"{e['id']}: too thin or no sources"); continue
        e["related"] = [r for r in e["related"] if r in ids]
        if upd and upd in ids and upd not in e["related"]: e["related"].insert(0, upd)
        good.append(e)
    print(f"drafted {len(good)} entr{'y' if len(good)==1 else 'ies'}; rejected {len(bad)}; skipped notes: {len(data.get('skipped', []))}")
    for b in bad: print("  !", b)
    for s in data.get("skipped", []): print("  -", s)
    if good:
        out = DATA / f"auto-{today}.json"
        out.write_text(json.dumps(good, ensure_ascii=False, indent=2), encoding="utf-8")
        print("wrote", out.relative_to(ROOT))
        for e in good: print("  +", e["id"], "—", e["title"])

if __name__ == "__main__":
    main()
