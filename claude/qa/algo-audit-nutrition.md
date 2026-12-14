# 🧪 A2 — Nutrition, food & strategy: independent algorithm audit

**Status (13 Dec, evening).** The 8 fix commits (N1–N5, N9, N10, N12, N14) were rebased on main and are in the merge queue as ticket #39, waiting. Backup branch: `a2-nutrition-fixes` (tip `73c794c`). The adaptive-expenditure work (brief `claude/qa/bug-2026-12-13-adaptive-expenditure.md`, which includes N7) is done in 4 local commits on top of them. Backup branch: `a2-adaptive` (tip `bc8d934`). It ships once #39 lands.

## ⏭ Handoff

- **Checkouts:**
  - `/home/claude/gym-app` holds main plus the 8 fixes. `ship.sh` runs from it; the log is `/tmp/ship-a2e.log`.
  - `/home/claude/gym-wt` is a worktree that holds the 8 fixes plus the 4 adaptive commits.
- **Pre-rebase hashes on main's base** (the queue may change them):
  - N1 `16b1f74` · N2 `5588725` · N3 `1c55c66` · N9 `a8b35b1`
  - N4+N10 `4d67b22` · N12 `2753d13` · N14 `b23a858` · N5 `73c794c`
- **Adaptive commits:**

  | Commit | What it does |
  |---|---|
  | `c8643ba` | Engine: the blended figure, one readiness rule, N7 |
  | `adfea09` | Removes the old DICT lines |
  | `e5ba0d6` | The incomplete-day rule, explained on the day |
  | `bc8d934` | Auto check-in with a why-card and Undo, the Diary insight, the "propose only" switch |

- **Next step:**
  1. When #39 has landed, run `cd /home/claude/gym-wt && scripts/ship.sh "Adaptive expenditure (A2)"` in the background.
  2. Then verify the change on the live overhuman.app with Ivan's account.
  3. Replace the synthetic part of the real-data test with a de-identified export of Ivan's live diary day totals, weigh-ins and `food.days`. It has been requested from the coordinator.

## Adaptive expenditure (13 Dec): what changed

- **Figure.**
  - The figure blends two numbers by inverse variance:
    - the starting estimate: Mifflin × 1.55, with an sd of 15 %;
    - the measurement: mean counted intake − the least-squares slope of the weigh-ins × 7 700. Its variance is var(intake)/n + 7 700²·σ²/Sxx, where σ² is the residual variance shrunk toward 0.5 % of bodyweight with 2 pseudo-points.
  - It starts from **3 counted days and 2 weigh-ins** on different days. There is no hard gate.
  - It moves **at most 2 % a day**. The walk starts two windows back, so consecutive days agree.
  - The window is 4 weeks, or the length of the cycle when one is kept. It never crosses a life event.
  - The endpoint-trend difference is gone, which fixes N7.
- **Check-in.**
  - It follows the figure whole (gain 1), bounded at **10 % a week**.
  - Holds (water, log vs scale) are judged on the raw measurement, so a water week is still held.
  - It applies itself once a week at boot. It does not apply when the style is manual or when "Apply check-ins automatically" is off (`settings.ciPropose`).
  - Each applied check-in gets a card with what changed and why, and Undo, which restores the goals and the plan exactly.
- **Diary.** A daily numbers-only card:
  - "you eat X and lose Y kg/week → you burn about Z (± sd)";
  - where the next check-in takes the targets (or what it will propose);
  - macros of the last 7 finished days against the targets;
  - what % of the figure is your own data.
- **One readiness rule.** `measureNeeds` / `modelReadiness` / `measureNeedsText` are now read the same on Diary, Strategy, the check-in and the wizard. Strategy's "Model ready %" is now the data share. All the old "a week of food and four weigh-ins" sentences are keys of the one rule.
- **Incomplete day.** The day says the rule with its own numbers: it counts from 60 % of a usual full day around it, or 85 % when entered at once, and one tap counts it anyway.
- **Side fix (reads-dont-write).** `measureFrom` and the readers of the limb/event lists no longer attach empty lists while drawing.
- **Tests.**
  - `test/adaptive-expenditure.test.js`, 10 tests:
    - Ivan's real weigh-ins with his stated 2 800 kcal, with the blend by hand;
    - 200 generated worlds: the blend lies between its inputs and +100 eaten gives +100 measured;
    - 2 %/day on consecutive days;
    - the readiness rule;
    - auto check-in, Undo, propose-only and manual, reload, insight numbers.
  - Mutation-checked: no clamp, no blend, gate 7, no plan restore, propose ignored.
  - `domain.test.js` cases were rewritten with hand blends. Old expectations of a hard gate and of slow 1/n following changed by design.
- **Screens checked.** Diary cards and the Strategy switch on SE/13/Pro Max, dark and light, en and uk. No page errors.

## (b) Defects

| # | Sev | Defect | Status |
|---|---|---|---|
| N1 | P0 | Target held to the allowance floor, days to the measured floor (2 300 < 2 428) | fixed, queue #39 |
| N2 | P1 | `dayFloor()` read `profile.goal` | fixed, #39 |
| N3 | P1 | Stored `plan.floor` never refreshed | fixed, #39 |
| N4 | P1 | Floor texts print a literal 30 kcal/kg | fixed, #39 |
| N5 | P1 | Coach pace cards on fixed bands | fixed, #39 |
| N6 | P1 | Four protein thresholds disagree | → A5 + Ivan |
| N7 | P1 | Expenditure biased by weigh-in rhythm | fixed in the adaptive model (`c8643ba`) |
| N8 | P1 | Sync hands back older values | → A5 (recheck after today's sync commits); new: `food.ciAuto` / `food.plan` follow the ordinary merge |
| N9 | P1 | Supplement adherence 0 % for multi-dose | fixed, #39 |
| N10 | P1 | "Two weeks" texts with a 28-day window | fixed, #39 |
| N11 | P1 | `oats-c` USDA description | → 🍽2 |
| N12 | P2 | Check-in due on day 8 | fixed, #39 |
| N13 | P2 | Caffeine note around midnight | remaining |
| N14 | P2 | Water from the oldest weigh-in | weight part fixed, #39; fl oz remaining |
| N15–N23 | P2 | various (see the earlier version of this doc) | remaining |

## (d) Regression risks

- **Targets move faster and on their own.** Anyone with data gets a figure from day 3, and the weekly check-in now moves targets by up to 10 % instead of 4 %, with Undo.
- **Readiness reads lower.** Strategy's "Model ready" now shows the data share. It reads 0 % until 3 days and 2 weigh-ins exist.
- **Other screens.** `trainingLimits` (🏋) reads the same expenditure, so its numbers follow the blend.
