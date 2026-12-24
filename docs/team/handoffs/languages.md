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

# The supplements screen (22 Dec)

Earlier history (10–11 Dec) lives in `claude/handoff/languages*.md`; this file carries on from 22 Dec.

## State
- 22 Dec: `ui/screen-supps.js` (the supplements card, choosing, about, detail, patterns, the research pool) is on
  `t('supp.*')` keys, whole: no Cyrillic string literal left in it except two `cyr-ok` comparisons with the unit value
  `domain/supplements.js` returns. 53 keys added to `data/strings/supp.js` (English and Ukrainian exactly as the screen
  showed them), 31 DICT lines removed — only phrases no other file in `public/` contains, even as part of a longer
  string, since `trWalk` replaces phrases inside longer text. Baselines shrunk with `cyr-scan.js --shrink`.
- Proof of no visible change: a throwaway probe (`test/probe.js`, seed `lifter`, en and uk) read the innerText of the
  card, the empty card, the training-days-only card, the pick sheet with its aria-labels, about, detail (time moved and
  not), patterns with and without the research pool, the drop confirmation, the own-supplement screen and the form
  title, on main and on the branch: 38 of 38 identical.

## Open
- The patterns sheet says "…once there are 3 weeks of marks.." with a double full stop (both languages): the old code
  added a "." after a sentence that already ended in one. Kept as it was (`supp.pat.weeksWait`, commented) so the move
  changes no text; fixing it is a one-character edit.
- The English drop confirmation reads `Delete «Vitamin K2”?`: the page-wide dictionary turns `»` into `”` but leaves
  `«`. Same before and after; it goes when the sheet stops passing through `tr()`.
- Not reached by the probe: the patterns grid of the person's own metrics ("Since / Before" headers) and the pool's
  loading line; both are the same keys and the same code paths, not compared on screen.
- Phrases kept in DICT because other files still print them (Добавки, Додати, Прибрати, Видалити, Сон, Енергія,
  Тренування, Крепатура, Вага, Коли, Щодня, Повернути…) leave with those screens.
