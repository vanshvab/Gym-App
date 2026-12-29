# Handoff: ai (AI in the app)

## Short answers came back empty (27 Dec 2026)

- Seen on overhuman.app with a working key: `ai/supp-lookup` and `ai/swap` answered `{off, reason:'shape'}`, `ai/explain`
  `{off, reason:'empty'}`. The food label and the supplement label were read. Cause: Haiku 5.5 thinks by default and the
  thinking is paid out of `max_tokens`; the 14 Dec fix covered `import` alone (tech-lead.md, "Open").
- `worker/ai-think.js` `noThink(model)`: Haiku 5.5 `disabled`, Sonnet 5.5 `between_tools` (`disabled` is a 400 there, so
  the backup model refused every import it was asked to save). `AI_NO_THINK` holds every kind asked through `aiAsk`.
- The photo check (`worker/moderation.js`, 60 tokens) has the same switch: without it a photo is held for the owner.
- Test: `test/worker-ai-think.test.js`; it also fails on a new `aiAsk` kind that is not on the list.
- Not seen live, fixed by the same cause: `weekly`, `draft`, the photo check. Check them after the deploy.
- Open: the body-fat estimate (`worker/body-ai.js`, Sonnet and Opus, 1000 tokens) thinks too. It was not changed: there
  the thinking may be worth its price, and it needs a measurement on real photos first.

## Comparing two periods, redrawn (27 Dec 2026)

Ivan: «зручнішою, стильовішою і професійнішою. З детальною кастомізацією та налаштуваннями»; of the pictures: «Виглядає
гарно і професійно… публікуй».

- `ui/screen-periods.js` draws, `ui/screen-periods-set.js` is its settings, `domain/compare-periods.js` counts,
  `domain/compare-sets.js` keeps the sets in `ST.settings.duo` (id → text, `''` as it came, `false` deleted; synced per set).
- Kept: equal length of both sides, silence on thin data, no change coloured, the table (now one of three looks).
- New: a year ago / previous at one tap, weeks, half years and the person's own phases and mesocycles as periods, any figure
  on the chart by week, adding up or as a difference, «changed most» (S384), one's own exercises (up to 8, S386).
- The tile in Statistics (`ui/progress-strip.js`) reads `duoWork`, `duoHas`, `ppPair`, `ppHeads`, `ppChange`: it counts every
  workout, whatever set is chosen on the screen.
- Rebuilt the same evening. Ivan of the published screen: «Якось все криво і не дуже зрозуміло»; of the before-and-after
  picture he chose «Так, публікуй». The first period is always on the left, the second on the right, the name and the change
  between them (`ppHead`); the totals stand right under the two periods; the chart opens on the whole period (`PPNOW.all`),
  a second tap on a week returns there; weeks of an amount are paired bars up to 27 of them (`ppCols`); a zero in records
  says how many strength workouts that side had (`ppRecWhy`). No calculation changed.
- Gone with his yes: the line with two marks under weight, sleep, pulse and pace. Only the numbers stand there.
- Pictures are drawn on sparse data (weeks with nothing, four strength workouts on a side): the rich seed hid the flaws.
- Open: dragging rows was not tried on a real iPhone.

## Comparing two periods: which period is which (29 Dec 2026)

Ivan: «там і там обрав весну», and the second said winter; «я вже не знаю, який тиждень… на першому, на другому».

- `ppB` (`ui/screen-periods.js`): a first period chosen off the calendar stands beside the same one a year earlier, whatever
  it holds; an empty one is named (`periods.blank`). The silent fall to the period before is now only the row
  "Automatically" (`periods.b` = 'auto') and the screen nobody has touched. `duoAuto` itself is as it was.
- The three buttons say which period each would take; a week is said by its days with the year under them, a half year by its
  months; a season over the new year shows both years; the other period's week stays in the list, named.

## The account's month (24 Dec 2026, the sums of 29 Dec)

Ivan, 29 Dec: «$1,5 в місяць на людину. На Pro і 2,5 на Max»; a family $4 on Pro and $5 on Max, built with its places.

- $1.50 a calendar month (UTC), $2.50 on Max, every provider, feature, import and photo check together:
  `aiSeat` / `aiSeatMove` / `aiMonthOver` in `worker/ai-guard.js`, `aiMax` in `worker/billing.js`, `AI_MONTH_USD`,
  `AI_MONTH_MAX_USD`. The daily $2 per account and the daily $1 for its imports are gone; the pace guards, the
  strong allowance, the new accounts' pools and the breaker stay.
- The sum is checked inside the INSERT that writes the reservation. `ai_calls.vendor` says whose bill a row is on.
- A reservation nobody settled is closed at its estimate by `aiSweep`, no longer deleted.
- Opus 5.5 was counted at $10 / $50; the published price is $4 / $20 (`AI_PRICE`).
- The phone: `limit:'month'` with `left` and `retry` (`data/ai-limit.js`). Tests: `test/worker-ai-month.test.js`.
- Open: a lower whole-app daily ceiling (proposed to Ivan); where the app shows what is left before it runs out.

## AI routing (21 Dec 2026)

AI requests go only to Anthropic («граємо безпечно, жодних штрафів»).

- `worker/index.js`: `AI_UP` holds Claude alone; `AI_PROVIDERS` defaults to `claude`, and a provider it does not know
  is filtered out. The ledger, reservations and limits are Claude's.
- Explanations, swaps, weekly, column matching: no other Anthropic model is configured for them, so Claude down is
  `{off}` and the feature shows its rule-made answer.
- Import reader (`IMP_PLAN`): Haiku alone for pictures and text. Sonnet as a second step was not chosen: every part of
  a long PDF would then count against the strong allowance (aiAsk reserves at the dearest step), and Sonnet 5.5
  refuses `thinking:{type:'disabled'}`, which the import read needs.
- Food label: one read by Claude Haiku. The Worker still takes `step` 2 from an old cached script and answers it from the same cache entry (the cache key is the picture and the prompt version).
- `test/ai-hosts.test.js` guards it: every host the Worker names (comments included) known, Anthropic the only AI
  provider, AI_UP Anthropic only, no other model API host anywhere in worker/, public/, wrangler.toml; AI_PROVIDERS,
  every model setting and IMP_PLAN Claude only.
- "AI fallback sent the request to a host other than Anthropic" in worker-ai, worker-label, worker-import and
  age-16 boot the Worker with a stray unknown provider in the settings and assert every request goes to
  api.anthropic.com; worker-supp-label the same for supplement labels.

Open: `food.labelStep2` and `food.labelFail_models` ("The reading models…") stay as they were; the second step's
wait line is not shown.

## Body-fat photo brief v3 (15 Dec 2026, branch claude/bodyai-brief on claude/age-16)

Ivan: «AI-аналіз з фото треба зробити… якісні промпти, щоб воно знало, куди дивитися, що дивитися, як дивитися»,
«якщо дуже великий живіт… заміри теж треба враховувати на оцей відсоток».

- `BODYAI_SYSTEM` v3 (`promptV` 3 = `PF_PROMPT` 3): landmarks per sex (men: abs, obliques, lower-back pad, serratus,
  veins as a weak sign, chest, silhouette; women: lower abdomen, hips and thighs, backs of the arms, bra line, breasts
  not read as fat), the side view for belly depth, how to weigh each pose, the tape as a check (re-read, keep the
  visual reading, lower confidence, widen toward the tape), range widths, when "low". Sources: S27.
- `bodyAiAnchors` works out the waist-to-height ratio, relative fat mass and (men) the Navy estimate in code and
  puts them in the request; the model is told never to copy them.
- `test/bodyai-brief.test.js`: a big belly on the tape moves the card (Navy 31.1 % by hand), and deleting photos
  keeps `profile.bfAi`; only "Delete estimate" removes it.

- Women get the Navy anchor too: `bfaiContext` (screen-bfai.js, body zone, a one-field edit agreed with the
  coordinator) sends the newest hips; the Worker accepts 50–220 cm.
- The reserve before the call is `bodyAiEstIn`: images × 1 600 + the brief and the request at 3.5 characters a
  token (about 3 500 text tokens), no longer a flat 600.

Open: none from this ticket. Not verified: a real Claude reply to the v3 brief.

## State (15 Dec 2026)

Statistics audit fixes, zone ai (Ivan: «Перевір всі правила кілька разів. Чи всі данні рахуються вірно. Чи вся
статистика правильна і зрозуміла», «По всіх неточностях і помилках - треба все виправити»).

- U4: the Analysis weight-pace note says which way the weight went. A slow miss that runs the wrong way is its own
  note: `bulkdown` "Weight is falling on a bulk", `cutup` "Weight is rising on a cut" (domain/coach.js). The direction
  is the sign weightPaceText() prints. Flat weights keep `bulkslow` / `cutslow`. The "Why and what to do" templates for
  the two new codes are t() keys (domain/explain.js `key:1`, strings in data/strings/coach.js).
- T5: the weekly AI request sends each lift's verdict (`state`, weeklyLiftState), the Worker requires it, and the
  prompt describes liftTrend's rule (last three sessions against the three before) and tells the AI to follow it.
- U5/N23 (the percent of the pace line carries its sign) is a separate branch, waiting for Ivan's yes because the
  Body weight block's references have to be recaptured.

## Decisions

- The new notes give the direction of the intake change, not "200–300 kcal": that figure was worked out for a flat
  trend, and a falling 1.4 kg a week is far from flat. A figure would need a rule (Ivan's yes).
- The Worker still takes a lift with no `state` (an old cached client keeps its AI summary) but refuses an unknown
  value; the prompt tells the AI not to call the direction of a lift that has no state.

## Open

- A bulk that gains but too slowly (for example +0.05 kg a week) still reads "Weight is not rising … the trend is
  flat"; a cut that loses too slowly reads "barely moving … flat". Both are near-true; not in U4's finding.
- explain.js still holds Ukrainian literal templates for every other code (brains' zone).

## Wave 2 (15 Dec, branch wave2/coach)

Ivan: «Всі неточності чи помилки теж виправити по всіх аналізах»; N2 «Так»; N1 «ТАК».

- U5/N23: the pace percent carries its sign; bodyWeight block references recaptured (that block only).
- N2/U11: the weekly report covers seven whole days ending the day BEFORE the due day (default Fri 18:00 → Fri–Thu),
  so it reads the same at Friday 19:00 and Saturday morning; the header names the weekdays ("пт, 4 груд. – чт, 10 груд.").
  The Worker's push key moved with it (first day = due day − 7). A stored AI summary keyed by the old Saturday start is
  not reused for the week of the change (one new AI call).
- N1 (weekly side): food is judged against `dayTargets(d)`, which on wave2/food reads the targets in force on the day
  (`dayTargetOn`, nutrition's; older than the journal → today's targets).
- N10: "Protein on target" uses the food engine's one bar (`weeklyProtLow`: reached from `PROT_NEAR` = 90 % of the
  target in the simple mode, S60; ±`FOOD_PRO_EXACT` in the strict one), the same as the day card.
- U10: no sets decision for a week with no workout; the before → after figure reads "Plan 9 → 11"; MEV/MRV get (i).
- U26/U27: pace row "↓ 0.17 kg/week" (arrow, no second sign); "What didn’t go well" / "Що не вдалося".
- T4: "No progress" lists only lifts whose best moved under one rep in ten (LIFT_STEP); flat-but-disagreeing lifts
  (+7.6 %, −19 %) are not called anything.
- T16: no session of the 28 days in a block → "Reserve on target: RIR 2" and no-plan texts; counts say "sets with RIR".
- U4 rest: `bulkunder` / `cutunder` notes for a slow gain / slow loss (keyed explain templates).

Open: U20 (two labels for one zero state) is radar.js/dist strings (design); the target line is nutrition.js
nutritionCoach (nutrition); the failtoomuch/rirlow "Why" templates in explain.js still mention the plan with no
program; the slow-growth note colour waits for Ivan.

## Claude key failures named, reservations released (15 Dec, late)

Production: no Claude call settled after 9 Dec 11:22 UTC; every swap / draft / weekly / label sat in ai_calls as
`provider='reserved'`; Ivan's body-fat estimate said «The estimate service did not answer». Root cause (confirmed by
Ivan's Console): the org's monthly spend limit ($99) was hit on 8-9 Dec, so Anthropic refused every call with a 400.
Ivan raised the limit; AI_IMPORT_KEY was not touched.

- `worker/ai-fault.js` (new, zone ai): reads Anthropic's documented error reply; three account causes —
  «spend limit reached» (400 "You have reached your specified API usage limits"), «no credits» (400 credit balance /
  402 billing_error), «key revoked or invalid» (401 / 403). One letter a UTC day to the owner (ownerAlert) with the
  cause, type, status, since when and what to do; a one-line `ai.key.<cause>` / `ai.busy` / `ai.refused` log for
  wrangler tail. 429 / 529 never write. Never the key, never the prompt.
- The cause is the owner's only (Ivan: «лише мені, не користувачам, бо не професійно»): the phone gets `provider` /
  `bodyai.provider` with no status and no provider text, and shows the existing "did not answer" strings.
- Why rows stayed reserved: aiAsk returned `refused` on any 4xx without releasing; aiAskImage kept refused calls on
  purpose. A 4xx is not billed, so both now release; the hourly cron (`aiSweep`) releases any reservation still
  'reserved' after an hour.
- Tests: `test/worker-ai-key.test.js` (fixtures `test/fixtures/anthropic-errors.json`), each defect put back.

