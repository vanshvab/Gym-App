# Onboarding: hand-off, 29 Dec (first launch by sport + history)

## State
A fresh install now opens on `fspSports()` (`ui/screen-onboard-sports.js`, step 'sports'): every sport as a card in a
sideways strip (`.fsp-strip`, in the lint's HSCROLL), one or several picked, the gym first. Next writes `ST.profile.sports`
(gym = 'strength'), turns on the sport modes that were not shown (`smoAdd`) and, without the gym, opens Sport on the first
pick (`sport.scope`). Then step 'from', `fspFrom()`: «Where are you coming from?» with Hevy, Strong, Strava, Garmin, another
watch, MacroFactor, another app; each row's sheet says how to get the file, then the one picker (`importPick`). What came over
is counted by `fspHad()` from the import ledger (sessions with `imp`/`hevy`, activities whose batch is live, merged rides in
`claim.acts`). «I'm new here» / «Next» goes to the gym's programme cards ('welcome') when the gym was picked, otherwise ends
the first run on Sport. Later: Settings > Import and export (`importFilesSheet`). With gym + an endurance sport the sports
screen carries one light Max line. Max page: `proOnePlan()` in `ui/screen-pro.js` (example week, three facts checked in
code: start-plan.js, cardio-rest.js, fuel.js).
The first pick is the main sport (a tap on another pick under the strip makes it main); Next writes the order with `smoOrder`: the main sport first in Sport, the gym in its place, marked by a 'gym' token in `ST.settings.sportModes` (none = gym first, so today's users keep their order); `smoMain()` reads it. The Sport thread reads it for the default tab.
Tests that are about the gym screen boot at `ST.onboard.at='welcome'`; `test/first-launch-sports.test.js` walks the path.
Built on Ivan's yes of 29 Dec 09:48-09:56 UTC; PR opened WITHOUT auto-merge, to be shown before it goes out.
No Garmin connection is promised: files only.

# Onboarding: hand-off, 22 Dec

## State
The first run is `ui/screen-onboard-start.js` (Ivan's A2). The first screen shows programs as cards on the chosen
mannequin, with days a week and minutes on the card. Step 1: mesocycle, myo-reps, regular training. Step 2: food goal, or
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
The figures are the body zone's: `fsFig` draws them with `bplBody` (`ui/body-figure.js`), 'lite' on the first screen and
the plan step, 'small' on "First workout done". One set with the rest of the app: the older drawing and its files are gone.

## Technique of an imported program (own PR)
`draftSlot` (`data/program-import.js`) carries the author's technique into the plan (`slot.tech`). Myo-reps written on a
multi-joint lift are not run (`finisherFits`, S214); the words stay in the slot's note. `test/import-technique.test.js` goes
from a PDF written for it to the logger; no recorded program with a technique exists here yet.

## Goal names (own PR)
One source, `food.kind_bulk / kind_cut / kind_maintain`; every screen reads them through `DIET_KIND_N`
(`domain/diet.js`). `test/goal-names.test.js` compares the first run with Strategy and taps each goal.

## Training days (own PR)
- Full body on 4 and 5 days is full body each day (`fullBodyDays`, `domain/rebuild.js`, S216): two kinds of day
  alternate, so heavy work on a muscle is never on two days in a row. Only the gym program (`fb3`): home and yard still
  become upper / lower, because at 45 minutes they lost sets.
- A week cut to the minutes pairs two small movements a day and gives the time to the muscles under maintenance
  (`pairShort`, `domain/session-time.js`, S217). It only adds sets.
- Accepted cost: full body on 4 and 5 days gives the quads, hamstrings and calves fewer sets than the split it replaced,
  never under maintenance. The numbers are in the PR; the claims are in `test/training-days.test.js`.
- Plans already running are stored and are not rebuilt.

## Three cards on step 1 (own PR)
Ivan, 22 Dec, wanted the choice of three: «Як тренуємось?» with mesocycle, myo-reps and regular training. Two stored answers as before
(`start.meso`, `start.myo`); the regular training is neither of them (`fsFlip` in `ui/screen-onboard-start.js`), so one of
the three always stands chosen. Without a mesocycle the sets still move with recovery, so its text does not say "same sets".
With no sex chosen the two mannequins stand right of the program's name.
The figure is the shared `bplBody` since 23 Dec, without the filter this screen had. While the pictures load a silhouette
stands in the same place (the `.fs-pair` rules); `test/first-run.test.js` holds both.

## Limits of myo-reps (own PR)
The app holds them (S214): `slotFinisher(m, week, slot)` in `domain/session.js` is the one place a finisher is read from,
none in the light week or a muscle's recovery session; `finisherSwapped` drops myo-reps when a slot is swapped onto a multi-joint lift. By hand is free.
Tested in `test/finisher-limits.test.js`.

## Checking the first run
The fr- places in `test/sweep.js` hold a first run's state for every draw of the place, a redraw and Back too. CSS that
reads the page with `:has()` must name the live page (`:where(#view)`): the page sliding out is still in the document.

## Merged 22 Dec
#387 training days `7f99587d3`; #394 limits of myo-reps `925cbbd4d`; #400 three cards `eae53e357`; #401 imported technique
`d30d3fdc9`; #377 the first run `b54016c6c`; #386 goal names (this file came with it).

## Closed
- Push/pull/legs on 4 days as a rolling order: worse than upper / lower at 45, 60 and 90 minutes; left out (22 Dec).

## Open
- Delete the older mannequin's four files (body zone; see "Borrowed").
- No recorded program file with a technique exists here; `test/import-technique.test.js` uses a page written for it.
- Proposal to write: a mixed program (some days split, some full body). No build.

## Plan screens in the first run's look, 23 Dec (local, not pushed: waits for Ivan's yes)
Ivan: «Так є ж оновлений онбординг», «Тобто нічого зайвого бути не має. Дублікатів також».
- Branch `pr/first-run-old-two-1223`, the short path: "I have a program" opens the import, "All programs" the library, the
  goal is asked once. Test: `test/first-run.test.js`.
- Branch `pr/first-run-newlook-1223`, on top of it: import, history, all programs, a program, own plan and "How do you
  train?" in `ui/screen-plan-look.js` + `data/strings/look.js`. Test: `test/plan-look.test.js`.
- One of each: "Build me a plan" (`planAsk`, then `mesoDraft` as its last step) replaced the separate form; `histImport` is
  a screen instead of a screen and a sheet; `lkRun` asks how every plan is run, with the first run's own cards (`fsWays`).
- Outside the first run "Build me a plan" does not ask the place: it opens the profile's equipment instead of writing over it.
- Open: `test/ui-inventory.test.js` is red on purpose. Its gone controls are renames or parts of the replaced screens, and
  only Ivan's typed yes puts them in `ui-inventory.renames.json`.
- "From scratch" opens the editor itself (`mbQuick`), three empty days as the four-question sheet gave. The one question only
  the sheet asked, the eating goal, is a row of an own plan's editor (`mbGoalSheet`, confirmed by `goalConfirm`). A plan
  half built is not written over by that tap. The same answers give the same plan: `test/plan-look.test.js`.
- An earlier local commit had stripped `white-space:nowrap` from 84 lines of `index.html`; put back in the merge with main.
