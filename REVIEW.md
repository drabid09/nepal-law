# Site review, 14 December 2026

A review of the live site and its data pipeline across six areas: provenance, bugs, research UX,
comparisons, legal compliance and law-change lag. Findings are ranked by harm: wrong legal
information first, then privacy, then broken features, then polish. Each says what was wrong, what
changed and how it is now tested. The open items at the end need a decision or more work.

`tools/check_site.py` now runs before every deploy: on each push (`check.yml`), in the
court harvest before it commits, and in the weekly update before it commits. It fails the run
instead of publishing a broken count, a garbled subject or a withheld name.

## Fixed

### 1. Outcome percentages were overstated (wrong information)
The chat's "How the courts decide this" line divided each outcome by the total of only the six
most common outcomes, not by every case with a recorded outcome. Variant spellings also split one
kind of case into several, so the line often described a fraction of the cases.
Example: cheque dishonour showed the lower court upheld in **97%** of cases. The correct figure,
counted over all 6,187 cases, is **88%**.

- `build_courts.py` now stores `o`, the number of cases with a recorded outcome, and every
  percentage uses it.
- The line now gives the months covered, the number of cases behind the percentages, a warning
  when there are fewer than 30, and a note that an outcome share describes past decisions, not
  the chance of winning a case.
- Test: `check_site.py` fails if any subject's outcome counts exceed its total.

### 2. Court subjects garbled by legacy-font brackets (wrong information)
The court sites type some subjects in the old Preeti layout, so `(दफा २१९)` arrives as
`ढदफा २१९ण्`. About 6% of rows were affected (11,758 in the build at the time). With spelling variants (जवरजस्ती / जबरजस्ती,
उधोग / उद्योग, चेकअनादर), this split the statistics: rape cases were counted under five
headings, and the main one held 6,736 of 10,124 cases.

- `clean_subject()` restores the brackets, including nested and unclosed ones, and fixes the
  common misspellings.
- `subject_key()` groups by the kind of case without its section reference.
- The number of distinct subjects fell from 3,863 to 3,424, with no artefacts left.
- The chat now ignores subjects with fewer than 20 cases when choosing a match. Before this
  fix, a four-case misspelling hid the cheque statistics completely.
- Test: `check_site.py` fails on any remaining artefact.

### 3. Names in sexual-offence, child and family cases (privacy)
The court layer published parties' names for 26,404 decisions involving rape, child sexual abuse,
incest, trafficking, domestic violence, divorce and polygamy, all searchable by name. Victims are
already coded by the courts (for example "बनेपा ३३ ख को जाहेरीले"), but the accused, appellants
and family members were not.

- The site now shows **नाम गोप्य** (name withheld) for private individuals in those cases. It
  keeps the case number, subject, outcome, bench, and any government or institutional party.
- This follows the Privacy Act 2075, the Children's Act 2075 and the Crime Victim Protection
  Act 2075.
- Test: `check_site.py` fails if a private name appears in such a case.
- **Rochak should confirm the scope**: see open item A.

### 4. District Court harvest ran for a week and collected nothing (broken feature)
The court site's daily cause list fails with HTTP 500 for every District Court, and for the
Special Court, on every date tested, today included. The alternative weekly/daily pages return nothing either. The harvester
treated each failure as a network blip, retried, and spent the full 5 h 20 min on each of the 78
District Court and Special Court jobs. That is about 17 runner-days in one run, holding up every
scheduled run behind it.

- The harvester now gives up on a court after 12 failed hearing days in a row. Each job then
  takes under two minutes (tested on Chitwan) and tries again every run.
- District Courts fill in automatically once the court site serves their lists again.
- The High Court backlog is complete back to 2078/01: 214,973 decisions from all 18 High Courts.

### 5. Site claimed coverage it did not have (provenance)
The home page, Guide, Cases tab and chat all said "High & District Court decisions", but there
were none from District Courts or the Special Court. The Guide also said 348 Bulletin issues;
the real figure is 385 of 431.

- These labels are now built from the data (`by_level`).
- The Cases tab explains why District Courts are missing, says each court's records are
  "decision records, not judgments", and shows each court's collection date.
- Every court row links to the court's cause-list page.

### 6. No legal notice in the chat (compliance)
- The chat composer now says it is a research aid, not legal advice, and to check the original
  before citing.
- The Guide now explains that dates are BS and that outcome shares are not predictions.

### 7. Text contrast below WCAG AA (accessibility)
Secondary text (`--faint`, #86868b) was 3.3:1 on the page background; AA needs 4.5:1. It is now
#6e6e73 (4.7:1). The dark theme already passed.

### 8. Keyboard and screen-reader gaps (accessibility)
- Opening a case now moves focus to the close button, and Escape returns focus to the row you
  came from.
- Tabs now report which one is selected (`aria-selected`).

### 9. 16 MB download on every visit (slow networks)
The site preloaded the Bulletin index on every visit. It now preloads it only on a fast
connection with data saver off. Otherwise it loads when someone first needs it. The first chat answer also no longer waits more than
three seconds for it: on a slow line it had taken 56 seconds to appear.

## Open: needs a decision or more work

A. **Scope of name withholding.**
- The site layer now withholds names in sensitive cases.
- The raw harvest in `data/courts/` still has the court's text as published. It is public on the
  court site, but sits in a public repository.
- Decide whether to mask at source too, and whether more categories (defamation, mental health,
  juvenile cases) should be covered.

B. **Nepal Bar Council rules on advertising.** The home page is a profile of a practising
advocate, with a button to the firm's website. It already says "not an advertisement or
solicitation". Rochak should confirm the page meets the Bar Council's professional conduct
rules.

C. **AD dates.** *Done on 14 December 2026.*
- Every BS date on the site now shows its AD date, the Cases year filter shows the AD years each BS
  year spans, and the chat converts dates both ways ("2080/05/10 in AD", "today in BS").
- Two published calendar tables disagree for 2082 and 2083 BS. The courts settle it: no court sits
  at weekends, and one table puts 2,375 of 2082's hearings on Saturdays and moves 2083's
  Monday-to-Friday pattern onto Sunday-to-Thursday. The table used gives zero weekend hearings in
  every year. It also matches known dates (Constitution day, the Codes' commencement) and the
  court's daily-list page for today.
- `check_site.py` re-tests the table on every deploy: known dates, year lengths, and the weekend
  test over all 247,238 hearing dates.

D. **Law-change markers (area 6).**
- Nothing yet marks when a law was enacted, came into force, or first produced decided
  cases. Examples: the Muluki Civil and Criminal Codes (in force 2075 Bhadra 1), the 2025 (2081/82 BS)
  Banking Offence amendment on cheques.
- This needs a small curated table, for example `docs/law-dates.json`, that the statistics
  can annotate.

E. **Overruled or changed precedents.** NKP decisions are not marked when a later bench
overrules them. This needs a curated list. It cannot be inferred safely.

F. **Google Fonts.** The page loads Inter and Noto Sans Devanagari from Google, which sends every
visitor's IP address to Google. That matters under GDPR for visitors from the EU. The fix is to
self-host the two fonts or use the system font stack.

G. **Grey "cancelled" Pages builds.** Each court's harvest commit triggers a GitHub Pages build,
and overlapping builds cancel each other. They are harmless but noisy. The fix is to deploy Pages
from a workflow that runs only when `docs/` changes. That is a repository settings change.

H. **46 Bulletin issues unread.** Kalimati glyph-name fonts (19), drawn Type3 fonts that need
OCR (about 14), and the rest Utsaah or Kokila simple fonts.

I. **Stale data after an update.** Data files are not versioned, so a visitor may see the
previous build for up to 10 minutes (GitHub Pages cache). Acceptable for now.
