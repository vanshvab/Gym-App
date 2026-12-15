# One rule for every comparison — guide for the zone agents

Ivan approved the rule on 15 Dec 2026 («ок»), then «По всіх неточностях і помилках - треба все виправити»:

- Compare inside the period the person chose, against the average of several finished weeks or months, not one neighbouring one.
- An unfinished week or month is compared only with the same days, or marked "so far".
- When the data is too thin, there is no line.
- Green and red only where there is a target. Sets, volume, time and steps are always without colour.

The rule lives in one place: `public/js/domain/compare.js` (no DOM), its words in `public/js/data/strings/cmp.js`, its
thresholds in `docs/science/sources.md` row S23. No screen computes its own "previous" any more. The audit that found the
twelve places breaking it is summarised in the table at the end.

## The API

```js
cmpPeriod({series, period, unit, today, agg, since, noise, target, rule}) → null | {
  by, unit, agg, from, to,
  avg, n,                          // mean of the finished columns with data, and how many
  last: {from, to, value},         // the latest finished column with data
  baseAvg, baseN, base: {from, to},// mean of the finished columns with data before `last`, inside the period
  delta, pct, dir,                 // last − baseAvg; dir 'up' | 'down' | 'same'
  soFar: {from, days, of, value, sameDaysBefore, sameN, delta, pct, dir} | null,
  tone                             // 'neutral' | 'ok' | 'warn' | 'bad' — of `last` only
}
cmpSay(c, fmt) → {avg, vs, soFar, label}   // the sentences; each null when it may not be said
```

| argument | meaning |
|---|---|
| `series` | `[{date:'YYYY-MM-DD', v}]` — one point per event (a session's sets) or per day (a reading). Any order; points after `today` are ignored. |
| `period` | `'4w'`, `'12w'`, `'6m'`, `'1y'` (the trend's own choices, `CMP_PERIODS`) or `{by:'w'\|'m', cols:N}`. The columns the person sees, the open one holding today included. |
| `unit` | `'sets'`, `'volume'`, `'time'`, `'steps'` are never coloured. Anything else (`'kcal'`, `'bpm'`, `'e1rm'` …) only by `target` or `rule`. |
| `agg` | `'sum'` (default: sets, minutes, kg in a week) or `'mean'` (a daily reading: pulse, HRV, sleep, weight). |
| `since` | the first day the history covers; default the first point. A column that starts before it is never a baseline. Pass the real start of the record when you know it (the first import), so a first workout on a Thursday does not throw away its week. |
| `noise` | `{abs}` or `{pct}`: a change inside it is "about the same". Your number, with its own `@source`. |
| `target` | `{lo, hi}` (either may be missing): `last.value` inside → `ok`, outside → `warn`. |
| `rule` | `{src:'Snn', judge(c) → 'ok'\|'warn'\|'bad'\|null}` — a registered rule's verdict (liftTrend S13, night proof S17). Without `src` it colours nothing. |

What it decides (S23, level D, our judgement — said so in the register):

- the baseline is the mean of **at least 3** finished columns with data (`CMP_MIN_BASE`), else `delta` is null;
- "on average" needs **2** finished columns with data (`CMP_MIN_AVG`);
- columns with no data are **left out** (a break is not a week of 0); a part column (holding today) is never `last`;
- the open column is compared through today with the **same first days** of the finished columns (Mon–Tue against
  Mon–Tue; the 1st–3rd against the 1st–3rd). For a sum, a finished week trained later in its days counts 0 there; for a
  mean, it is left out. Under 3 such windows, `soFar.sameDaysBefore` is null: say "{v} so far" and nothing else;
- a column of a daily reading counts only with a reading on **half its days** (`CMP_MEAN_COVER`: 4 of 7, 15 of 30);
- `cmpPeriod` returns `null` when there is nothing at all to say. Draw nothing then — no dash, no "no data" line.

## Moving a screen onto it

1. Build the series from the shared selectors you already read (never a copy of state):
   `SS.filter(sessionCounted).map(s => ({date: s.date, v: countSets([s])}))`, `ST.daily` → `{date, v: day.rhr}`, …
2. Call `cmpPeriod` with the period the person chose (`viewOf(...)`), the unit, and a target or rule only if the
   decision has one. Do not pass a colour you worked out yourself.
3. Say it with `cmpSay(c, fmt)` where `fmt(x)` writes a non-negative amount in your unit, e.g.
   `v => t('trend.sets', {n: Math.round(v)})`. The sign (`+` / `−`) and the baseline's name are written by `cmpSay`.
   Each piece you draw comes from `cmpSay`; a piece that is null is not drawn. `label` is "so far" for a heading.
4. Colour from `c.tone` only: `neutral` → the plain text colour; `ok` / `warn` / `bad` → those tokens.
   No arrows ▲ ▼ ↑ ↓ — the sign is in the number.
5. Delete the screen's own "previous" arithmetic and its old strings (e.g. `trend.upW`, `stats.up`). Removing a
   string the screen no longer uses is not removing a function; the comparison is still there. A change to a designed
   card's look still goes to Ivan first (picture before code, CLAUDE.md).
6. Take your line out of the guard baseline (below), and add your screen's cases to `test/compare-real.test.js` if it
   reads a series the file does not hold yet (Garmin activities, food, tape).

## The guard and its baseline

`test/compare-rule.test.js` scans `public/js/ui`, `public/js/domain` and `public/js/data/strings` for comparisons built
outside `compare.js`: an arrow ▲ ▼ ↑ ↓ in code, or a judging class (`'ok' 'warn' 'bad' 'good' 'up' 'down'`) picked by
a sign or threshold test (`d>0?'ok':'warn'`). Comments do not count.

`test/compare-rule.baseline.json` lists today's lines, matched by file and the whole code line (whitespace collapsed),
never by line number:

- `offenders` — the audit's findings (code C1–C12) and two the scan found beside them, each with its `fix`;
- `allowed` — lines checked and judged against a target, or not a comparison (a move-up button's arrow), each with `why`.

A new line in neither list is red. To take your line out: move the screen onto `cmpPeriod`, run

```
node test/compare-rule.test.js --report    # which lines are still listed, with line numbers today
node test/compare-rule.test.js --shrink    # drops listed lines that are gone; refuses if anything is new
```

and commit the baseline with your PR. The baseline may only get shorter (a ceiling in the test). Rewording a listed
line counts as new. A line that legitimately judges against a target goes to `allowed` only with the coordinator's
agreement and a `why` naming the target or the `Snn` rule.

What the scan cannot see — a comparison with no arrow and no sign test, or colour set in CSS — is listed here so it is
not lost:

| audit | where | not caught because |
|---|---|---|
| C5 | `ui/charts.js` dzCard via musVolProg, `ui/radar.js` radarTone, `ui/volchart.js` chips: below MEV in warn for the current week | the verdict comes from a zone lookup, not a sign test |
| C6 | `ui/screen-sport.js` endurWeek: "−8.3 h vs last week" on a Tuesday | the minus comes from `fmtSigned`, no arrow |
| C8 | `data/strings/coach.js` strdownS / strdownP: "down 5% or more" while the rule uses 2.5 % | wording only |
| C10 | `ui/screen-health.js` weight caption: today against the previous weigh-in | `fmtSigned`, neutral colour |
| C12 | `domain/month.js` monthSummary: this month so far against the whole month before | not drawn yet; reaches `stats.up` when it is |
| C3 CSS | `index.html` `.exdelta.up` ok / `.down` bad | CSS |
| C9 CSS | `index.html` `.pgdd.up` ok | CSS |

## The audit's findings, by zone

| code | screen | zone | what changes |
|---|---|---|---|
| C1, C2 | Analytics › Trend headline (`ui/screen-progress.js`) | interface | last finished week/month against the finished ones of the chosen period; the open one as soFar; no colour |
| C3 | Exercise hero (`ui/screen-exercise.js`) | training | latest finished bucket against the window's mean; colour only e1RM through `rule:{src:'S13'}` |
| C4 | Statistics summary (`domain/stats.js`, `data/strings/stats.js`) | interface | `since` = first record; neutral words |
| C5 | volume zones, radar, chips | design, interface, sport | current week "so far", below MEV neutral |
| C6 | Sport › This week time (`ui/screen-sport.js`) | sport | `cmpPeriod({unit:'time'})`, soFar against the same days |
| C7 | Recovery rows (`ui/screen-activities.js`, `domain/recovery.js`) | sport, brains | steps and stress neutral; HRV / RHR / sleep coloured only through a sourced rule |
| C8 | coach "strength is falling" (`data/strings/coach.js`) | ai | "down 2.5 % or more" |
| C9 | Food › Strategy (`ui/screen-strategy.js`) | nutrition | neutral class |
| C10 | Health weight caption (`ui/screen-health.js`) | health | the trend's weekly change (weightPace), or nothing |
| C11 | Body tape tone (`ui/screen-body.js`) | foodui | tone only past a sourced threshold |
| C12 | month report (`domain/month.js`) | interface | through `cmpPeriod` before any screen uses it |
