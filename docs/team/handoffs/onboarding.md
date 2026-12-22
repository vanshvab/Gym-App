# Onboarding: hand-off, 22 Dec

## State
The first run is `ui/screen-onboard-start.js` (Ivan's A2). The first screen shows programs as cards on the chosen
mannequin, with days a week and minutes on the card. Step 1: mesocycle and myo-reps, two ticks. Step 2: food goal, or
later. Then the workout opens. The account is offered after the first saved workout, never before it.
`ui/screen-onboard-new.js` (flag `obNew`, off) stays as it was.

## Where each old question lives now
| Old step | Now |
|---|---|
| Account | "Sign in" on the first screen; the offer after the first saved workout |
| Sex | the two figures on the first screen |
| Birthday, height, weight | the food step, only when a goal is chosen; otherwise Food asks |
| Import of a history | "I have a program", then the import row |
| What to train, how to run it | the cards and step 1; the full list under "I have a program" |
| Goal, days, place | "Build me a plan" on the first screen |
| Skip | "Look around", or the empty workout |

## Decisions (Ivan, 22 Dec)
- Goals by their professional names, explained in brackets: Масонабір, Сушка, Рекомпозиція / Підтримка.
- Recomposition and maintenance are one tile and start the recomposition. The separate "keep" goal stays elsewhere.
- One mannequin per sex, in different states; hers for bulk does a barbell squat. Pictures: `public/img/goal/`.
- No deficit under 18, no phase without an age (`obPlan`); sync only after the consent.

## Borrowed
`data/body-plate.js`, `ui/body-plate.js`, `img/body/*` belong to the body zone. `BODY_PLATE_ON` is off, so only the
first run draws them; the rest of the app is unchanged.

## Open
- Training days: a true full body on 4 and 5 days, and time cuts that do not leave the same muscle short every week. Own PR.
- One name for the bulk phase in the whole app (Food says «Маса»). Own PR.
- Push/pull/legs on 4 days as a rolling order: proposal first, no build.
