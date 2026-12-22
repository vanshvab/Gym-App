# 🌸 Cycle + female physiology — handoff (14 Dec 2026, late evening)

Zone: `public/js/ui/screen-cycle.js`, `public/js/domain/cycle.js`, `public/js/data/cycle-import.js`,
`public/js/data/strings/cycle.js`, `test/cycle*.test.js`.
Specs (project docs): `claude/tasks/cycle-tracking-spec.md`, `claude/tasks/female-physiology-spec.md`,
`claude/tasks/doctor-report-spec.md`.

## 22 Dec — the forecast learns (branch `pr/cycle-learn-1222`, not pushed; the coordinator ships)
Ivan: «цикл повинен ще перевіритись… дуже потужний ресерч… навчився на даних… trustful і якісним».
- `domain/cycle.js`: `CYC_PRIOR` (S320). Length = her recency-weighted mean pulled toward 29 d by
  `k = min(1, variance/2.9²)/n`; range = 80 % Student-t on a ratio scale from a spread that starts typical (SD 2.6, 2 df)
  and is never under her own; learning starts at the FIRST full cycle (`model.half != null`; `personal` still means two).
  Ovulation = cycle day `len − luteal` (was a day late); after a measured sign the period is `luteal + 1` days on.
  Her own luteal phase is learned from past cycles with a positive LH test or a BBT shift (`cycMeasured`, `cycOvOf`).
- `test/cycle.bench.js` measures it (simulated people from published figures, labelled; the real fixture walked forward).
  Write-up with the before/after table, sources and limits: `docs/science/cycle-prediction.md`.
- `screen-cycle.js` line of `cycleMarksSheet`: the sheet's "average length" follows the forecast from the first cycle.
  `strings/cycle.js` (shared file): `fcPersonal` reworded to say what the forecast now does.
- RED ON PURPOSE until Ivan's yes: `test/block-moved.test.js` and `test/block-content.test.js` for `cycleCard`. Their
  fixture is one logged cycle, and the card now reads "3 – 16 Dec" where it read "5 – 19 Dec" (same look, new dates).
  With his yes: `node test/block-moved.test.js --recapture --only=cycleCard`, and the one date line in
  `test/fixtures/blocks/cycleCard/content-en.json` and `content-uk.json` (block-content's `--recapture` takes every block).
- Sources were read in search summaries only (PubMed, PMC, publishers blocked): open the papers before quoting them.
- Open: the six "approximate" days for irregular cycles hold the true ovulation day in about half of simulated cycles
  — widening them is a look change (picture first). Wrist temperature / HRV need a licensed data stream. Age and BMI
  priors and cross-user learning were looked at and not built (reasons in the write-up).

## 21 Dec — PR #222 (the cycle's own consent) brought onto main
Red since 20 Dec: `test/food-entry-edit.test.js` (an «Unsaved entry» sheet over Edit under CI load) — fixed on main by
#238, not by this PR. Main merged in twice (no rebase): the consent kinds are now sync, ai, bodyai, plan, cycle plus
main's `ai.<feature>`; Settings › Private shows copy, cycle, AI, «Read programs with AI». Settings is a screen since #224,
so `test/consent-screen.test.js` reads the cycle switch on `#view .setpage`; `test/worker-ai-feat.test.js` expects
`cycle:null` in a new account's answers. privacy.html dated 21 Dec.
Open: #256 (Settings › Access and privacy, `stRow`, landed be2219c5f) lists sync, AI and the rest but not the cycle's
consent; the cycle wants its row there (Data group, a detail screen like `sync`, off asks first) — a visual change in
`ui/screen-access.js` and `data/strings/access.js`, so pictures and Ivan's yes first; owner of those files with 🌸.

## 15 Dec — the cycle audit (C1–C22) and C10, branch `claude/fix-cycle`
Cut from `wave2/health` (a7dbc113, rewrites the cycle files); rebase onto main once that merges, then ship.
Ivan approved the fixes; Ivan decided C10 («дані цифри ми переносимо між пристроями і все має бути збережено»).
- `21a58b96` — C1–C9, C11–C17, C19–C22. One steadiness rule from the forecast's own cycles (steady: ≥4 kept,
  spread ≤9; irregular: ≥3, spread >9 → no window, no phase names). Window = shortest−18 … longest−11 (WHO calendar
  rhythm), widened by the forecast's range, only when steady; after a positive LH test or a three-over-six BBT rise,
  ov−5 … ov. "Not contraception" line beside every window. LH and morning temperature in the day log. A gap ≥1.75×
  usual is a possible missed entry she can confirm (`real`); a start <15 days after another is the same bleed (asked).
  Bleeding after a gap starts a period (Undo); removing a period clears its flow. Strategy tile: badge, no ring.
  Diet check-in holds the target on a water day (`cycIsWaterDay`, nutrition zone, minimal). `.pc` import screen.
- `89892a07` — S18 rewritten (Bull 2019, Fehring 2006, WHO rhythm, Wilcox 2000/1995, FIGO 2018); `@source S18` on
  LUTEAL 12, RHYTHM 18/11, FLAG 9. C18: 9 days for every age (FIGO's limit; no age-specific limit with evidence).
  Figures checked through search summaries only — PubMed itself was not reachable from the session.
- `b47aff70` — C10: the records are `ST.cycle` (stamped `has`/`ask`, stamped `periods`/`days`; tombstones `cyc`,
  `cycday`; SYNC_DECISIONS/GONE/SORTED/HISTORY). `PRIV` is now a view built from ST.cycle; `psave()` writes it back.
  The old key `overhuman.private.v1` moves in once at boot. In the backup and the account like other health data;
  never to AI. Consent wording v2. Tests: `test/private.test.js`, `test/sync.test.js` (two devices), cycle-log (reload).
- Next commit — 5a decided (coordinator under Ivan's delegation, GDPR art. 9): a wording-1 sync consent keeps the
  cycle device-only (`privLocal()`: records in `PLOCAL` under `overhuman.private.v1`; `syncSnapshot` leaves out
  ST.cycle and `cyc:` tombstones) until wording 2 is accepted. `consentAsk` asks once («Зберігати в акаунті» /
  «Не зараз»); "not now" is `PLOCAL.later` (ms), asked again after 30 days; yes → `consentSet('sync',true)` (v 2) →
  `privSettle()` moves everything into ST.cycle. Tests: sync «cycle synced although consent said it never leaves
  the phone», consent-screen (uk/en through the real Worker), private (30-day rule, both directions).
  Picture: scratchpad audit2/pics-cycle/reask-dark-uk.png (iPhone 13, dark, uk, scale 2). Still open: the rule-D expert check of the
  medical wording; the lawyer's view on one consent vs a cycle switch (legal-questions 5a).

## Done
- `346007b4` — forecast (`domain/cycle.js`): `cycModel`, `cycPredict`, `cycCalendar`, `cycFlags`,
  `cycBbtShift`. Test: `test/cycle.test.js` (3000 generated histories vs an independent calendar method; mutation-checked).
- `64c89b6d` — Period Calendar `.pc` import (`data/cycle-import.js`, sql.js 1.17.0 vendored, lazy):
  sniff by bytes, named columns only (sexual-activity columns never queried — tested with markers),
  merge plan where her own entry wins. Test: `test/cycle-import.test.js` on the de-identified fixture.
- PR #12 (this PR) — the cycle in the rest of the app (rule E): `cycPhaseOn`, `cycWaterSpans`/`cycWaterOn`,
  `cycPattern` (her own luteal-vs-follicular difference, paired by cycle, ≥3 cycles), `cycWeekContext`;
  `cycleMarks` (grey water-day marks on the weight chart — Ivan's yes 14 Dec 18:56, references recaptured),
  `cycleTile()` for Today's tile grid, `cycleTapeNote`, `cycleWeekNote`, `cycleIsWaterDay`.
  Sources row S18. Tests: `test/cycle-links.test.js`, `test/cycle-app-links.test.js` (fixture + real weigh-ins + real Garmin).

- Branch `cycle/fix-card-sheet-texts-1214` (not pushed; the coordinator ships it):
  `ab78701f` — six bugs from the audit (Sleep "OK/OK", the window sentence, "Nothing is predicted", years in the
  list, "end not marked" everywhere, the stale card; Settings pointing to Strategy). Test `test/cycle-texts.test.js`.
  Then the build (Ivan 14 Dec: "Виправляй та покращуй позицію і вигляд іконки та поиток циклу", "цикл має повністю
  відкриватись по кліку", "Може є сенс додати в more?", "Дуже непримітно. Криво, все вилазить за шейпи"):
  the Cycle screen `go('cycle')` (`viewCycle`): hero card with the 112 px ring (the day inside, the arc = day/len),
  the state in words (phase, "Irregular cycle", "Period"), "Next period ~range"; monochrome month grid (logged =
  solid circle, expected = hatched dashed band, today = ring; a day up to today opens its log); the lengths as bars;
  "Worth mentioning to a doctor" (`cycleDocSheet`, cycFlags in words with numbers); history (4 rows + "All N");
  "How the app uses your cycle" (`cycleHowSheet`). In Health the Cycle tile of Today (the row `cycleRow()` under it went on 23 Dec, Ivan: «Лише в слайдері»); a More tile
  `cycleMoreTile()` (also for people with tracking off — it opens the turn-on state); Settings `cycleSettingsLink()`;
  the weekly line and the chart note open the screen. The day log `cycleLog(d)` grouped Period / Pain and symptoms /
  How you feel, "Another day", "Clear this day". One colour token `--cy-mark` / `--cy-ink` (index.html).
  Irregular (cycFlags 'irregular') hides the phase and the fertile window on screen only; `cycPredict` unchanged.
  Tests: `test/cycle-screen.test.js` (every entry point by selector + Back, grid day, irregular vs steady,
  doctor numbers, clear day with reload, nothing spills out of its shape on SE uk), lint sweep entries
  `nd-cycle*` and the `cycle day log` sheet in `test/sweep.js`.

- The v9 hybrid redesign of the Cycle screen (Ivan 14 Dec: «Лайно. Вгазалі відрізняється від дизайну апки», «По циклу
  в дизайні - менше кіл. Менше кончених кольорів. Ніжніше. Адаптуйся під теми», «Не використовуємо круги в календарях та
  інших місцях у циклах / місячних», «Зроби сховане пояснення як це працює для дівчат…», «Одобрюю v9 гібрид»). Built
  from the app's own parts: Food's day card (`.dashcard`, `.dbig`, `.dsub`, `.mtiles`, `.btn.primary` in a `.row`),
  Health's `.card` for the months, Analytics' `barChart` for the lengths. `cyHero` (title = the state; big number =
  days to the next period, a range when irregular, days late when late; "day N of M" under the phase line `cyLine`
  from `cySegs`; three tiles), `cyMonths` (rounded-square days: period tint + 1–3 flow bars, first day left edge,
  expected dashed outline, fertile tint, ovulation + diamond, note corner square, today inset edge), the (i)
  `cycleMarksSheet` (marks as real cells + how the forecast works, every number read from `CYC`). No ring, no week
  strip, no round shape on the screen or the sheet. Two hues from the palette (`--cyh` = `--acc-health`, `--cyf` =
  `--acc-train`, Classic = ink), tokens `--cy-*` in index.html. Tests: `test/cycle-no-circles.test.js` (3 states x
  N1/Sport/Classic x dark/light, the screen and the sheet; the sheet's numbers tied to CYC and to cycModel/cycPredict),
  `test/cycle-screen.test.js` and `test/cycle-texts.test.js` moved to the new markup; sweep sheet `cycle marks`.

## Open items
1. **A2 (nutrition):** apply `cycleIsWaterDay(date)` in the diet check-in: a gain on a water day → info flag
   "cycle water", no target change on that check-in. Test: real weigh-ins with a high reading on a fixture water
   day → no change; same reading on another day → unchanged behaviour.
2. **🎨B (Today):** render `cycleTile()` (returns null without tracking); its `go` is now `go('cycle')`.
3. Cycle screen built (above). The ring is gone everywhere (Ivan, 14 Dec: «Не використовуємо круги в календарях та інших
   місцях у циклах / місячних»): the Health row, the Strategy row (old design) and the More tile draw `cyBadge` — the
   day over a short phase line with a square tick; `test/cycle-no-circles.test.js` counts them too. block-moved
   references for `cycleCard` and `bodyWeight` recaptured on Ivan's yes «Нова версія- топ цикл v9». On iPhone SE the calendar's day columns are
   37 px wide (the day buttons are 44 px tall) — the same as before.
   **Three cycle lengths (bug 2, needs Ivan):** 43 = `cycleLens()` plain mean of every 15–90-day gap (still feeds
   the old design's Strategy tile), 41 = `cycModel().len` (the forecast; all new screens), 39 = `lastCycleLen()`
   the last single gap within 21–40 (the expenditure window; skips a longer recent cycle). Proposal: one number,
   `cycModel().len`, everywhere; Ivan decides whether the window follows it.
   **The medical wording** of the doctor sheet and the irregular note needs the expert check (rule D).
   **Privacy:** wellbeing answers go out in research payloads under consent — 🛡 to confirm.
   The cycle store is never synced, so a cleared day is gone on this phone only (no tombstone exists or is needed).
   Range display: cap ±7 days with a "cycles vary a lot" line when the spread is wider (concept); not in
   `domain/cycle.js` yet.
4. **Import screen** (file pick → preview → Import) on `cyiRead` + `cyiPlan`; Apple Health `export.xml`,
   generic CSV/JSON, Flo/Clue when real de-identified samples exist. Photo/text AI reader waits for Ivan.
5. **Privacy/sync:** SECURITY.md keeps cycle data on the device. Ivan 13 Dec: "the person decides" — private by
   default, each sharing (sync, AI explain, partner/Crew, export) her own reversible switch. Needs 🛡 design.
   BBT/tests storage blocked by the same rule.
6. **Female physiology spec** order: 0a cravings, 0b hormonal symptoms, 0c pain (+ doctor report PDF),
   0d pregnancy/postpartum (with A2 + training), then REDs/iron/bone/BF floor, menopause, female muscle maps.
   Every number via `docs/science/sources.md`; S18 citations are "not checked yet".

## Open picks (Ivan)
- **A. Cycle screen concept v4** — phase bands, every day mark, one-tap day log. Pictures: concept sheets sent
  in chat 13 Dec (`cycle-v4-sheet.png`, `cycle-v4-full.png`); concept code is throwaway, not in the repo.
- **B. Teal** as the cycle-only accent for the fertile window (coordinator recommends yes).

Fixture data (the wife's Period Calendar backup) stays de-identified: `test/fixtures/real/period-calendar-deidentified.pc` only.
