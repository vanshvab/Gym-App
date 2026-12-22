# Handoff: languages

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
