# Handoff: languages

Earlier history (10–11 Dec) lives in `claude/handoff/languages*.md`. The 22 Dec supplements-screen entry comes with #340.

## State
- 22 Dec: `domain/explain.js` (the "Why, and what do I do?" template under a verdict, and the brief sent to the model)
  is on `t('coach.*')` keys, whole. Every `EXPLAIN_RULES` entry is `key:1`; 51 sentences moved into
  `data/strings/coach.js` (English from DICT, exactly as shown), with shared lines as one key each (`paceLowerDo`,
  `paceHigherDo`, and the existing `paceNextDo`). 51 DICT lines removed; `сетів` / `тижнів` stay, other files print them.
  Visible text unchanged: a probe rendered every rule's template the way `coachWhyRule` draws it plus the live sheet's
  signed-out answer, en and uk, on main and on the branch: 46 of 46 identical.
- Fixed while there: the English brief carried Ukrainian unit words (`"u":"сетів"` beside "More sets than MRV").
  They are `coach.briefSets` / `coach.briefWeeks` now; `test/i18n-explain-brief.test.js` (red with the old literal).
  The brief's hash changes in English, so the Worker's cache asks the model once more per verdict.

## Open
- `test/explain.test.js` had one line comparing the template with the raw rule text; it now compares with the key's
  English (`tEn(...)`), the same check.
