# Dataset schema

Every file in `data/` (except this one) is a JSON array of entries. Each entry:

```json
{
  "id": "constitution-2015",
  "title": "Constitution of Nepal 2015 (2072 BS)",
  "category": "constitution",
  "period": "2015–present",
  "year": 2015,
  "summary": "Two or three plain-English sentences.",
  "details": "Markdown. Several paragraphs: what it is, key provisions, why it matters, criticisms and viewpoints, practical notes.",
  "keywords": ["federalism", "fundamental rights", "secularism"],
  "sources": [{"title": "Nepal Law Commission – Constitution of Nepal", "url": "https://..."}],
  "related": ["interim-constitution-2007"]
}
```

Categories: `era`, `constitution`, `code`, `act`, `court`, `institution`, `case`, `procedure`,
`profession`, `concept`, `legaltech`, `person`, `reform`.

Rules: ids are kebab-case and permanent. `year` is the Gregorian year the thing came into force
(or was decided), `null` if it is an era or concept. Never invent a citation: if a source URL is
not known, give the title only. Keep Bikram Sambat (BS) years in the title when they are commonly used.
