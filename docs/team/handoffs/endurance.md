# Endurance — handoff (30 Dec 2026, swimming programs)
Ivan, 30 Dec, of the eight pictures: «Так, будуй усе». Built: `domain/swim-sets.js` (the key swim of a week, the 400 + 200 m test; S1130, S1131),
`domain/swim-free.js` (five programs with no start: faster, technique, open water, keep the form, little time; S1132–S1134), `domain/swim-day.js`
(steps, why, the shorter one, the advice after a test); `ui/swim-free.js`, `ui/swim-day.js` (route `swimThr`); strings `swfree`, `swday`.
- The key swim climbs repeats first, never the pace: 100 m at the critical swim speed, then 200 and 400 m a little slower. The rest is
  shown as a send-off time, rounded up to 5 s.
- The advice after a test is applied only on a tap; "keep mine" is kept too. A shorter swim is undone with one tap.
- Little time and technique keep their own choices in the plan (`amt`, `tech`, `sty`, `where`); a recount reads them back (`stpAgain`).
- A swim plan made before keeps its swims until it is recounted.
- Not done: the live clock through the steps of a plan. Not tried on a real iPhone: the sliders.
- Tests: `swim-sets`, `swim-free`, `swim-free-screen`.

# Endurance — handoff (30 Dec 2026, cycling: what the hard rides are made of)
Asked by Ivan 30 Dec (voice): cycling programs of professional quality; the numbers by research and coaches' practice, he judges
the look. Built: `domain/bike-plan.js` (S801–S805), called by `stpBuild` for the bike only; `ui/bike-plan.js`, strings `bkplan`.
- Slots keep their shape; `f` is ss, thr, ou, vo2, micro, force, open or test. `ou` and `micro` nest a repeat inside a repeat, a step's
  `x[5]={cad}` is its cadence. Base: sweet spot; build: threshold and over it by turns, each kind a ladder; week 8 (16 …), lighter, has a
  20-minute test when there is a power meter; every second build week the long ride has firm blocks late in it.
- Beginners and a year with pain: under the threshold only. The person's own `kinds` win over all of it. The 20 % share and "no two
  hard days running" are start-plan.js's and did not move.
- Fixed: the week of the start had ordinary rides longer than any other of the plan (101 min against 77); now at most 3/4 of the longest.
- A plan made before keeps its rides until it is recounted; the recount goes on up the ladders from the weeks held.
- Not done: programs without a start (threshold, climbs, keep the form, little time), a start with climbing, weeks by hours, a reason
  beside each ride, a suggestion with "apply / keep mine": the picture goes to Ivan first. Zwift later, his word.
- Tests: `bike-plan`, `bike-plan-screen`.

# Endurance — handoff (29 Dec 2026, swim drills and the pool kit)

Built, in every swim plan: `domain/swim-drills.js` (S595), `ui/swim-drills.js`, strings `swdrill`. A race plan's easy swim is
warm-up → drill set (50 m, half drill, half swim) → kick or pull set (one easy swim a week each) → main → cool-down; a hard
swim gets 2–4 drill pieces out of its warm-up; long swims stay continuous; sighting in every second hard swim of the last
six weeks. The swim from nothing starts each session with 2–4 × 25 m of a drill. The kit (`profile.swim.eq`, a SYNC_PICKS
list: kickboard, pull buoy, fins, paddles) is read when a step is shown or sent, never written into the plan. Paddles only
in the pull set, never in a plan of level `new` or after pain. FIT/Garmin: stroke target 11 (drill 4, freestyle 0) and
`equipment` (field 9), S596; the worker passes `equipment` on.
Checked with Fable (search snippets; swimsmooth.com and support.trainerroad.com are closed to this machine). Not done: a
YouTube clip per drill (none verified yet: add only real links, exercise-media rules), snorkel, 50 m pool pieces for the
beginner plan, drills in the builder. Tests: `swim-drills`, `swim-drills-screen`, `start-swim`, `start-adapt`.
# Endurance — handoff (29 Dec 2026, ultra and multi-day starts)
Asked by Ivan 29 Dec (voice): prepare for 18 h rides, 100 km runs, 3-day events: build-up, the event, recovery; an ultra is a
temporary theme on top of the base goal, never a second system. Rules and the Fable check: project files
`ultra-2026-12-29/rules-draft.md`, `fable-check.md`. Sources S960-S973 (`docs/science/sources.md`), rows of S404/S405.
- Calendar: a race may carry `stages:[{date,t,dur,dist}]`; `calStages(x)`, `calRaceEnd(x)` (t null = 08:00, `CAL_T0`).
- `domain/ultra.js`: `ultraOf` (tier 0/1/2), `ultraGate` (stepping stone: 100 km needs 50 km or 6 h, 161 km needs 80 km or
  12 h), `ultraWeeks`, `ultraLongH` (long capped by hours; multi-day up to one stage), `ultraDay` (stops, sleep, night,
  drive home), `ultraTail` (rest/calm/back days; new +50 %, 50+ +25 %, +1 per extra stage), `ultraHold(date)`, `ultraMarks`.
- `stpBuild`: back-to-back long days (S967) in build/peak only, never for a beginner or a light/firm week; night longs
  (2, within 10 weeks); the `cut` flag fix lets the long grow past 2/3 of the goal. `stpShut` code `ultra` and `near`+ultra.
- Screen `ultraDay` (`ui/screen-ultra.js`), row «Race day and recovery» on the plan page; days and hours asked on the date step.
- Agreed, not here: race food reads `calStages`/`ultraDay` (PR 769 thread); season's `seaRest` hands over to `ultraTail`
  beyond marathon / 8 h (its PR); the gym reads `ultraHold` in `one-week.js` (load-rules thread, after this is on main).
- Not built: a 3-day block only for 3+ stages; heat, altitude and pack are text only; climbing per km is not planned.

---

My map (23 Dec, `pr/explored-map-1223`): spec section 11. Off until the map storage exists: `EXPLORED_ON`, `ROUTES_ON`.
Ivan, 23 Dec: clouds with a lantern; tracks on the phone only; off until the person switches it on. Open for Ivan: which places come next, whether a trail may count past the park's border.
With tracks on, `account.askBody` and `account.done` ("Data on this phone stays") have to say that the tracks go. `explore/*.json` has to go to the bucket.

# Endurance — handoff (22 Dec 2026, the real map of Routes)

Plan and state: `docs/team/specs/run-hike-routes.md`, sections 10 and 12. Built behind `ROUTES_ON=false`
(`ui/screen-routes.js`): map and list by sport, near me, filters, search, a route's page, own GPX, photos of one's own,
offline, following. Tests: `trails`, `map-file`, `trails-ui`.

Decisions waiting for Ivan: the pictures; the bucket (section 10); the privacy text; whether hearts and done marks travel
with the account; the hike's orange `--route-line`, used on route screens only (the sport's own hue elsewhere is unchanged).
Next: the whole of Norway as map tiles (the scripts take any bbox), weather, then section 11.
Unconfirmed: Kartverket's importance codes; walking a route with a real phone.

---

# Endurance — handoff (22 Dec 2026, run, hikes and routes)

Plan: `docs/team/specs/run-hike-routes.md`. In code, on no screen: `domain/summits.js` (mountains from a track),
`domain/routes.js` (one route record, GPX), `ui/route-map.js` (drawn map and height profile), `data/summits-no.json`
(GeoNames, CC BY 4.0, rebuilt by `docs/redesign/summits-data.py`). Tests: `summits.test.js`, `routes.test.js`.

Next, in order: Ivan's answer on the four pictures; privacy text and consent; `lat`/`lon` in the readers of PR 415;
then "My peaks" with storage (record kinds in the spec, section 4). Before a source is used, open its licence page:
Kartverket, OSM and Garmin pages were closed to the machine this was written on.
Not done: a GPX file opened on a real watch; hills and cliffs in the mountain list.

---

# Endurance — handoff (15 Dec 2026, wave 2 / health)

Branch `wave2/health`, cut from `fix/garmin-stats` (b1ca64ff, PR #98). Ivan, 15 Dec: «Перевір всі правила
кілька разів. Чи всі данні рахуються вірно. Чи вся статистика правильна і зрозуміла», «Всі неточності чи
помилки теж виправити по всіх аналізах», «Виправлення їжі в гармін теж виправляй».

## 28 Dec: the plan day by day (branch `pr/plan-adapts-1228`; Ivan's yes to the picture `adapt-3.jpg`, 28 Dec: a hard one may share a day with upper-body strength only when no freer day is left, never a leg day)
- Ivan: «Це окей, це треба зробити.» `domain/start-adapt.js`: a missed workout (`staMissed`), a tired day (`staTired`), more than planned (`staMore`), asked through
  `stpAsk` in this order: body, tired, missed, over, less, more; drawn by `splDayAsk` (`ui/screen-start.js`). No new number: every limit is an existing one.
- An answer changes the plan itself (`prepRebuild`), so calendar, plan and watch are one; a slot keeps its number `s` and changes its day `d`; `mv` marks the one move
  a week may have. An entry changed by hand is changed in the calendar only. `prep.since` keeps the date of the last real decision, or "last week was lighter" would go quiet.
- A day with strength is not a free day (`staGym`, `staAt`: done, on the calendar or forecast, by exact date): a day without any first, then one with strength and the card says so,
  then the day after legs; a hard or long one never on a leg day. The card draws the week (`staStrip` → `splMoveWeek`) in place of "It was / Will be".
- `stpLed(p)` is the one place for "a coach leads this sport" (coach-accounts 2.6): it reads `p.lead.k==='coach'`, which nothing sets yet.
- `prepLay` now takes a missed entry to a day ahead when the plan has it there; a recount no longer gives a coming workout the number of a done one.
- Swims are included: metres and the swim's own names (`spdKmOf`, `splName`), the easy one at the critical swim speed, sore back and shoulders instead of legs as the sign (`CARDIO_REST.UPPER`),
  and ten metres of rounding instead of fifty (`staSlack`). Making a fast swim softer no longer counts the 20 s at the wall as metres at the running pace (`stpSofterSlot`).
- Open: from nothing to 5 km, or to 1 km in the water, is not included (it has "Do the week again"); a workout that comes from the watch after it was moved is not taken off its new day.
## 28 Dec: the step player, tiles, GPS, laps, swimming (branch `pr/play-tiles-1228`, local, the coordinator ships)
- A planned workout runs step by step on every machine: `domain/step-play.js` (the step is worked out from the clock and the kept taps, S488), `ui/step-play.js`, strings `play`.
  `test/kind-walk.test.js` goes from the plan's card to the saved result for all eight kinds; `test/step-play-walk.test.js` walks every template.
- Tiles: `domain/play-fields.js` (S491: the list, the values, the pages, `plfScreen`) and `ui/play-tiles.js` (pages, edit `ptiles`, all figures, settings `pset`, lock, dark cover).
  Look: play-3a to play-5, passed on by the coordinator as Ivan's yes, 28 Dec. Kept in `settings.tiles`, one value per sport and page, synced.
- GPS has one switch, `GPS_OPEN` in `data/gps.js`, on since `pr/all-approved-1228` together with its sentence on the privacy page (`test/play-tiles.test.js` holds the two together).
- GPS, laps, pause at a stop: `domain/gps-live.js` (S492). No position is stored or sent; after a reload the recorder of `domain/trainer.js` carries the metres on.
- Swimming (play-6): `domain/swim-play.js` (S540) and `ui/swim-play.js`, strings `swplay`. A planned swim keeps its taps in `r.c.laps` as `[ms, step it led to]`, so a tap is undone by
  dropping the last one. The big button is muted in the rest and for the first `PLR.BACK` seconds of a repeat. Metres, time and pool (25 or 50 m) are corrected at the end.
- The place for one more page, outdoor rides only, off until switched on: set `PLT_EXTRA = {name(), sub?(), html(r,o,s), draw?(r,o,s), can?()}` (`ui/play-tiles.js`). The switch
  is in `pset`, the choice is `viewOf('ride.extra')`. Meant for the map.
- Sensors, their states and the recorder are the trainer zone's. One place joins GPS in: `trnNowLive()` and `trnBeat`.
- OPEN, zone `import`: a session timed with no sensor (`source:'manual'`, `mach`) is doubled when Garmin sends the same ride afterwards. `garminApply` and `garminPlan` compare with
  `source:'file'` only. Whose record stays is a decision. With sensors it is one ride (`test/ride-ecosystem.test.js`).
- Not tried on a real phone: sound, vibration, the screen kept on, GPS, wet touch. Strokes and drills are not in a plan's data, so a swim shows effort in words.

## 28 Dec: a smart trainer and the sensors (Ivan: «ми коли вийдемо на застосунок, щоб все було вже готово»; the look is play-5)
- Merged into `pr/play-tiles-1228`; not shipped by itself. `domain/trainer.js` decides (watts, limits, seconds), `data/trainer.js` holds the devices,
  `ui/trainer.js` draws, `native/phone-ble.js` speaks to the phone. The website shows nothing of it, except after `/?trainer` in a browser with Web Bluetooth.
- One list for every screen: `trnStatus()`, for one figure `trnStatusOf('hr')`. Green ("on") is a reading younger than 3 s, never a link alone.
- The person's choice of a source: `viewOf('trn.src.w')` and so on. Known devices are kept on the phone only (`overhuman.sensors`).
- The seconds: `TRNREC.s = [[sec, w, rpm, hr, kmh, step, m, alt, up]]`, −1 or null for no reading, never a position. They are saved as a file's ride is, `ext: 'file:<start>'`.
- Tests: `trainer.test.js` (arithmetic), `trainer-walk.test.js` and `trainer-rides.test.js` (through the app, with `test/fake-trainer.js` under the real `phone-ble.js`).
- Open: a real trainer (checklist in `docs/native.md`), the Bluetooth SIG's answer, a GPS source for the seconds, a gym set keeps no watts, treadmills only read.

## 29 Dec: pedals and a trainer together (power match)
- `TRN_MATCH` (S601), `trnMatchNew/Add/Of`, `trnMatched` in `domain/trainer.js`; joined in `trnBeat` (`TRNM.M`, one per pair of
  trainer and meter). Nothing on screen changed. What waits for the native app: `docs/team/handoffs/store-app.md` § Sensors.
- Tests: four in `trainer.test.js` (by hand: 220/200 → 1.1; 1 + 0.1 × (29/30)^30) and one ride in `trainer-walk.test.js`, where
  `__fake.pmK = 1.1` makes the stand-in pedals read the trainer's watts / 1.1: 165 asked of the trainer, 150 on the pedals.

## 28 Dec: swimming in the plan (Ivan's yes, 05:13 UTC, to the picture swim-2026-12-28: «Все виглядає топ, публікуй»)
- `STP_SPORTS` holds `'swim'`. Goals are `STP_SWIM` in km (750 m, 1.5, 1.9, 3.8; S473). A plan led by pace aims at the critical swim speed: `stpThr(sp)` gives the run's
  threshold pace or the swim's CSS, `stpAims(sp, by)` gives `STP_AIM.css`, and `prepEntry` writes the target as `css`. Fast work is `stpSwimSlot`, which makes 4–10 pieces of 100 m with 20 s rest (S474).
- From zero to 1 km: `free:'c25k'` with `sports:['swim']`, the ten weeks of `STF_SWIM0` (S475), and slots `{f:'learn', km, top}`. `viewStfC25k` hands it to `viewStfSwim0`.
- The Today card (`SPD_PL`): Pool 25 m (the default) or Open water, which start the cardio kinds `pool` and `openwater`. The swim's own words are in `SPD_W.swim`.
  Its distances are in metres (`spdKmOf`), and `splKm` gives metres under 1 km.
- Tests: `test/start-swim.test.js` (domain) and the swim part of `test/start-free-screen.test.js`. The seed is `SWIMF`/`SWIM`/`SWIMDAY` in `test/start-plan-seed.js`.

## 28 Dec: the bike's programs and Today card (Ivan's yes, 05:13 UTC, to the picture bike-2026-12-28)
- `SPD_ON` holds `'bike'`, and its place is Outside or Indoor trainer (`bike.place`, separate from `run.place`). Programs are tiles with the To a race / No start / Mine tabs.
  With no start: your own 50/100 km ride, ride regularly, your own goal. There is no "from zero" for the bike.

## 28 Dec: running with no start, and a trail (Ivan's yes to the picture nostart-trail-2026-12-28: «Так, напевно, роби професійно»)
- `domain/start-free.js` holds the counting; `ui/screen-free.js` holds the screens; and there are small hooks in `domain/start-plan.js` (`stpMake` `up`/`solo`, `stpSizes` trail, `stpAgain`,
  `stpAsk`, `stpOk`) and in `ui/screen-start*.js` / `sport-day-card.js`. `prep.free` is `'c25k' | 'base' | 'solo' | ''`, and a trail is `goal.up > 0`.
- From zero to 5 km: the NHS Couch to 5K schedule, minute for minute (S470). Each slot is `{k:'easy', f:'walk', km:0, min, run, top}`. "Do the week again" (`stfC25kAgain`)
  inserts a copy of the week and moves the rest by 7 days. There is no race, and `stpAsk` never asks. The plan is offered to people with too few runs for any other plan (`stfFew`).
- Trail: km-effort = km + metres up / 100 (ITRA, S471). The plan is built on the effort, and its long runs get `km` and `up` back from it (`stfTrail`). Its fast work is hills.
- Run regularly: 8 weeks at a time (S472), `far` = the 16-week date the weeks are drawn from, and "Eight more weeks" (`stfBaseMore`) counts again from what was done.
- Your own 5/10 km run or your own goal: a normal plan with `free:'solo'`. The date is the person's own, put in the calendar as their race.
- Tests: `test/start-free.test.js` (domain, NHS totals by hand) and `test/start-free-screen.test.js` (walked through the app). The seed entries are in `test/start-plan-seed.js`.
- Next: the same card and programs for the bike (`SPD_ON`), then swimming. Picture first.

## 27 Dec: cardio is started in the app (Ivan's yes to the look of 27 Dec)
- One way in for every screen: `cardioOpen({mode})` from a sport, `cardioOpen({k, plan})` for a planned entry (`plan` = the calendar entry's id, tied to the
  result by `calFact`), `cardioOpen({k, draft, ex})` for a set of the open workout. `domain/cardio.js` has the machines (`CARDIO`), `ui/cardio.js` the screens.
- One session at a time, in `settings.sportRun`. Calories: power, watch, pulse (S421), then time and weight. A machine's calories are shown, never counted.
- The photo of a display: `kind:"display"` in `worker/import-ai.js`, checked by `domain/cardio-display.js`. Never yet tried on a real display.
- Next: own machines with names; live pulse, Bluetooth and motion in the native app.

## 27 Dec: a plan set up, and the list of running programs (the look of 27 Dec, screens 5 and 6)
- `splanTune` (`ui/screen-start.js`): choices are a draft (`splTuneId`), Save shows the coming weeks, its button applies them. New fields of a plan: `longOn`
  (weekday or null), `fast` (0 to 2 or null); null is the plan's own choice, so older plans count as before.
- `stpFastMax`: two fast ones need four days, no pain and not a beginner; they share the minutes of one. A changed long day keeps 5 days from the last long
  one (`STP_DAY.APART`, S414); no hard work the morning after hard work already done.
- The next part, a start from nothing: NHS Couch to 5K (9 weeks, 3 runs a week) and PMC1821023 (GRONORUN, minutes a week) were opened and can be cited.

## 27 Dec: today of the plan on Sport > Run (Ivan's yes to the look of 27 Dec)
- `ui/sport-day-card.js`: `sportDay(sc)` draws today's card, the days ahead and six weeks; `SPD_ON` lists the sports with his yes (run only). An entry
  changed by hand is shown as left (`spdSlot` is null then). `formToday(sc, day)` leaves out what the card already says.
- Where the person runs is `viewOf('run.place')`; on the treadmill a pace is shown as km/h, one to one (no incline is assumed).
- The main button is Start: `cardioOpen({k, plan})`, k from `run.place`, plan the calendar entry, so the saved run is that workout done. The goal box
  opens the workout itself. On such a day the page's own "Start a run" (`cardioEntry`) stands back: one Start on the page. The clock does not yet
  lead through the steps.
- A recount starts from the last full week held (`stpHeld`), and the biggest week stays what the plan's own start said (`peak`). Swaps: `stpSwaps`, `stpSwap`.
- Not yet: the list of programs, trail, programs with no start, the same card for the bike, all of swimming.

## 25 Dec: the plan to a start, run and bike (branch `pr/start-plan-1225`; Ivan's yes to the look of 25 Dec)
- `domain/start-plan.js` counts, `domain/prep.js` keeps, the start is the calendar's own race entry (`prep.race = 'c:'+id`). Screens: `ui/screen-start.js`,
  one way in, `splanOpen(sport)`; rows S400 to S414 in the sources. The coordinator adds the Pro lock.
- Hard limits, held by 400 random histories: no workout over 1.1 times the longest of 30 days, a week by its size's growth, hard work at most 20 % of
  the time, every 4th week lighter, 1 to 3 weeks of taper. A week that went differently is a question; nothing changes before the tap.
- `calPause` no longer moves a plan's workouts: those in the pause are left out, and the plan offers to be counted again.
- For Ivan: a new plan is refused while a leg place is marked (one that runs only gets a line, his decision of 24 Dec); under 18 or no age given only
  the calm size up to 10 km run and 50 km ridden; 7 days after an illness is marked; the bike table is our own, no study read.
- A marked back does not count as a leg place (`sportMarked`); pregnancy is known only from imported marks of the cycle.

## 30 Dec: the builder's faults (shipped; not tried on a real iPhone)
- A walk through the builder gave 37 findings; the plain faults are fixed and held by `test/build-faults.test.js`.
- The black screen: `sbHold` kept the scroll by growing `#sb_end`. The room now goes when no step would be in sight, and as the page is scrolled up.
- Start from the builder: the start carries the workout whole (`put: 'raw|…'`, `calRawOf`), nothing is written before the clock (`sbStarted`).
  Opened from a start (`pick:1`) it goes back into that start. `own` in the session: this start put the plan on today, so throwing it away takes it off.
- Ivan, 30 Dec: training numbers follow research and professional practice, done and reported; only looks go to him as a picture first.
- Numbers, 30 Dec, second change: figures alone in a length are minutes (`stwLong`; a pace keeps `stwClock`); ready runs and swims (S1110); watts up to 1000 % (S351).
- Typed with no threshold: `tgt.of` holds what lo and hi are percents of (`stwOwn`), so 200 W stay 200 W. Read a target through `stwRel` (percent of the
  person's threshold, or null), `stwZ` (its zone, 0 when unknown), `stwAbs`; never `stwF` or `zoneOf` on a raw one. No zone, load or advice before a threshold.
- Waits for a picture and Ivan's yes: one word list for the card and the builder; the header; one way a tap on a card works.
- The Sport page (trainer row, a second Start) was left alone: PR 818 rewrites it.

## 25 Dec: a ramp, a cadence, sets, a step until the Lap button (branch `pr/workout-builder-more-1225`, waits for Ivan's yes to the look)
- Ivan: «Додавай звісно. Працюй.» Model: `tgt.ramp:'up'|'down'` beside lo and hi (never lo as the start), `dur:{t:'lap',v:0}`, `cad`, a repeat in a repeat.
  Chosen so that a phone with the old app keeps the record and reads a range; there a run with a Lap step shows the known time without "from".
- A ramp is added up second by second (`stwPieces`); a device that has only level steps gets `stwStairs`, and the sheet says so (`stairs`).
- `stwTotals().laps`: with one the screen says "from 42 min"; `calPlan().from` carries it to the calendar, `min` and `load` stay null.
- .ZWO: `Ramp`, no "until Lap" (named). .FIT: duration type 5, cadence of a run halved (the unit is turns). Not seen on a real watch.
- `ble-session.js` follows a ramp and waits for `bleCtlLap`; it still has no screen, so no Lap button and no cadence shown during a ride.
- Sets are made in the sheet of a repeat; the screen offers two levels, a file with three is read and shown.

## 24 Dec: the workout builder (`ui/screen-build.js`, `domain/workout-build.js`, `domain/workout-verdict.js`)
- Ivan: «Я хочу ще прописувати», «Роби, як це роблять професійні додатки», «всюди треба зробити за однією логікою». Two screens: `calEdit` and
  the open step (`open` in `calEdit`'s params holds its path, "1.0", which outlives a reload). One draft for both: the hidden `#sb_w`; number fields are `data-nodraft`.
- Typed numbers: `stwClock`, `stwMetres`; kept as percent to three decimals (`stwPct`), so they read back as typed. The pad has a third kind,
  `data-pad="clock"` (":" for the separator), `data-bump` names a screen's own − / +, and a field hears `padclose`.
- `STW_METRICS.other=['hr']`: ski, rowing, hike, walk are built by heart rate. Nothing is sent to a device for them.
- `stwVerdict(w,date)` says one thing: `hard`, `long`, `much`, `rest`, `mark`, `ok`, all against the person's own history. No limit from a study.
- Left out, because the paper could not be opened from the session (pmc.ncbi.nlm.nih.gov, bjsm.bmj.com refused; PubMed shows a browser check):
  +10 % over the longest run of 30 days (Frandsen 2025; specs/preparation-levels.md records an earlier chat reading it in full), critical power and speed,
  how much fast running fits a week, how long a recovery has to be. "Fast work: at most N min for your week" of the third picture waits for that.
- The page never moves under a finger: `sbHold` scrolls by what the advice above added, or keeps its room; a typed change redraws nothing but its own parts.

## 24 Dec: gear (`domain/gear.js`, `ui/screen-gear.js`, `ST.gear`)
- Things, parts, care, defaults, matching a name in a file, bulk choice, and every distance added up on reading (bike.md 4, 13).
  The phone screens are built and closed: `GEAR_OPEN=false` hides the row, the routes and the row on a workout. It opens only
  after Ivan's yes to the new consent and privacy text (gear goes to the account), which is not given yet.
- The row on a workout is in `viewAct` (agreed with chat B, the look has its yes). The computer page has its yes too: list 320, gap 28,
  the thing on the right, from 1280 px; it waits for chat A's shared layout. In the left list give the name the room (no chevron there).
- The question about the account is asked on the first look at Gear (`consentAskGear`), its own consent kind `gear`. Until the yes the gear is
  only on the phone (`core/gear-keep.js`: left out of the push, kept on a pull, put aside per owner on signing out). The WORDS in
  `strings/consent.js` (`gear.*`, `row.gear*`, `gearOff.*`) and the privacy page paragraph wait for Ivan; `GEAR_OPEN` stays off.
- A corrected distance of a workout moves every figure by itself, if the correction is what `actsIn()` returns.
- The sync carries `ST.gear` (`SYNC_DECISIONS`), the file copy too. A photo stays on the phone (`pic:'own'` in the record).
- A choice made on a workout a connected service brought carries our id of that workout (`act`). The workout's tombstone takes
  the choice with it: `gearSweep` (`core/gear-keep.js`) in `linkPurge` and in `syncApply`, the same in `linkCut` on the server,
  and out of the decisions the sync remembers. A plain delete would come back from the other phone. `gearLoses(service)` gives
  the numbers said before a disconnect.
- Import: two fields the domain reads and nobody writes yet: `gearN`, the name of the bike or shoes in a file, and `down`, metres
  descended. The climb of a snow day is not shown as its descent.
- No number is suggested for any reminder: none has a row in `docs/science/sources.md`. The field stays empty.
- 29 Dec (Ivan: «щоб розуміти, коли його міняти … коли точити … професійно»): `GEAR_USUAL` + `gearUsual(x)` (S741) give the usual
  range and the check that decides (chain stretch 0.5/0.75 %, pads 0.5 mm, tyre indicators, cleats, shoe cushioning, snow wax
  every 3–6 days, a tune 1–2 a season, trainer calibration). The screens show it in grey (`.gr-usual`) and the reminder form has
  «Use {lo}» (`grTake`); the field is still empty until tapped. New kind `trainer` (sports `spin`, counted in hours, care `calib`),
  care `service` on skis and boards. Due parts stand first. `test/gear-usual.test.js`. GEAR_OPEN still off: the consent and
  privacy text wait for Ivan's yes.
- 29 Dec, second pass (Ivan on the call): chains in turn (`gearAddPart(…,{queue:true})` puts a part in the bike's queue for no
  time; `gearQueue(g)`, `gearRotate(id,next,when)`; each chain keeps its own km; the bike's care `rotate` is done on a turn);
  groupsets (`set` on a drivetrain part, `GEAR_SET_KINDS`; moving the groupset moves its parts; replacing it re-points them);
  part `crank`. The chain's grey line follows the part's own rides (`gearCond`, `gearMix`, `gearUsualOn`): a gravel,
  cyclocross or mountain ride (the watch's gtype) or a wet day (>= 1 mm in the phone's rain log, `wet` in
  core/weather-place.js, kept from the forecasts already fetched, never sent) wears like mud; indoor is dry; no ride known
  says both ranges. Ivan replaced the bike's «Дорога / Бруд і дощ» question with this on the call (29 Dec); the person's own
  reminder number always stays theirs, ours is the faint note with «Use». Ranges moved off
  the shop 3 000–5 000: dry road with drip lube 3 500–6 000 (Zero Friction Cycling's lab), mud and rain 300–1 000 (BIKE magazin,
  riders' reports); snowboard boots 50–100 days (Burton). Gear list grouped by kind (`GR_GROUPS`); a row in More
  (`gearMoreRow`, screen-profile.js); the sport row says how many workouts have no gear and opens the bulk choice.
  `gearStartRow(type,slot)` is ready for the «before the start» screens (ui/cardio.js, ui/play-tiles.js, the recording
  thread's files): it sets the kind's default, so the saved workout takes it. Not placed there yet.
  Garmin's files and API carry no gear name; Strava's activities.csv has «Activity Gear», not parsed (no real fixture).
- A workout with no time of day counts as the last of its day. One workout has one main thing and, beside it,
  footwear with its own default (Ivan's answer, 24 Dec); for running and hiking the shoes are the main thing, bindings are a part of the board.

## 23 Dec: a workout as a file (`domain/workout-file.js`)
- `wofZwo(w,{name,note})` → `{file,text}` or `{err,steps}`; `wofFit(w,date,{name})` → `{file,bytes}` or `{err,need}`. Pure, no screen yet.
- The .FIT uses the same steps as the Garmin connection (`gwCardio`, `gwFitSteps`), watts of that day. The .ZWO is % of threshold, bike and power only.
- Not checked: a .ZWO opened in the real Zwift, a .FIT on a real Edge. Both need a person.

## State
- One reading rule for a night (audit F6): `hrvState` / `rhrState` / `sleepState` / `readPeriod` in
  `domain/activities.js` (S02, S40). The Health card, How to improve, Patterns, `dayReady` and `nightOf` read
  only these. 30 days, at least 14 nights; ln HRV −1 SD warn, −2 SD bad; RHR +1/+2 SD; sleep < 6 h or 90 min
  under the median bad, < 7 h and under mean − 1 SD warn; periods by the smallest worthwhile change (0.5 SD).
- Stale watch data (F5): `recoveryRead().stale`; the card names the date and gives no verdict.
- Patterns (`domain/recovery.js`) on keys (`data/strings/rcv.js`), load from `loadDays` (gym + cardio, F7),
  today's partial steps/stress left out (F13), minimum differences named in `RCV_MIN` (S41).
- `domain/endur-records.js`: `pwrCurve(from,to)`, `pwrCompare(a,b)`, `pwrNew(id)`. Measured bests only, e-bikes left out, nothing
  stored. No screen reads it: the look waits for a mockup and Ivan's yes (bike.md, build order 10).
- `docs/garmin-application.md` brought up to date (tiers of autumn 2026, §10.1 fees, §15.11 AI, a question to send);
  `docs/partner-applications.md` is new: Wahoo, Polar, Hammerhead. Only Ivan can send them.
- Activity cards: triathlon on keys with plurals and swim in metres (F10), steps = last 7 finished days
  (F15), empty week is one line (U25), speed vs pace, none for ski/snowboard (F16), durations with units (U17),
  Garmin load (i), sorted copies of the activity list (latent).
- Garmin energy (F4): a push stores `akcal` (Health API `activeKilocalories`), never `kcal`; energy.js takes
  nothing off `akcal`. Connect/archive `calories` stays `kcal` (kind not documented in the repo).
- Load from heart rate is marked an estimate when the profile has no sex (F22).
- Cycle: 80 % prediction interval with Student t (F9), phases/fertile window from 4 kept cycles or a measured
  sign, tiles "Usual" / "Shortest–longest" (U21), doctor sheet names the median "the middle cycle" (F8).

## 23 Dec: the training calendar, without a screen (`domain/calendar.js`, `ST.cal`)
- Built: calendar.md K1 (state, sync) and most of K2 (`calPut`, `calMove`, `calSkip`, `calSeries`, `calSerSet`, `calLink`, `calStatus`, `calItems`,
  `calPlannedLoad`, `calWeekSummary`), and bike.md 2.8 (`calPause` shows, `calPauseDo` does, `calUndo` takes back).
- Not built: the gym program laid over the days (`calGymForecast`, needs K3), `calAsWeek`, `calSent`, K4, K5, every screen. Screens wait for Ivan.
- P1 of bike.md 2.5 is in (Ivan, 23 Dec: yes): `stwTotals` counts a bike workout's load by the weighted power of its steps (`stwWeighted`), as for a
  done ride. Heart-rate, run and swim targets are unchanged.
- Measured with 2,000 entries, half with steps: 908 KB, a save 3 ms, two months read in 4 ms. That is five years or more of plans; `calTidy` is
  not switched on, but the size has to be looked at again before a coach fills calendars.
- Cardio logged inside a gym session (`sessCardio`) is not matched to a plan yet.

## 23 Dec: the gym program over the days, and the load ahead (calendar.md 4.5, 8.2; K3, K4)
- `calGymForecast(m,to,now)`: the open program days on their likely dates; `weekUsualDays(n)` (`domain/nutrition.js`) is the one rule for
  usual weekdays, taken out of `weekTrainPlanRaw` with the same answer. `calItems` carries them as `forecast`, `calPlannedLoad` counts them.
- `loadOfPlanDay(m,w,d)`, `loadForecast(to,sport)` (`domain/train-load.js`): `{rows, until}`; a day with a workout of unknown load has
  `known:false`; under 42 days of real history there is no Fitness, however many days are planned.
- Decided here, not in the spec: a gym day fixed on a date and missed goes back into the line, since the program does not move on without it.
- Not done: `calPlan` gives no minutes for a gym day; the day's carbohydrates from the calendar (K5) change numbers and wait for Ivan's yes.

## 23 Dec: the calendar on the screen (`ui/screen-cal.js`, routes `cal`, `calItem`, `calAdd`)
- Look approved by Ivan on 23 Dec (mockups). Opened from Manage of every Sport mode (`calRow`). Everything is by taps: no typing form (`calEdit` of
  calendar.md 5.4 is not built), so a note, a time of day, a zone and a distance goal cannot be entered yet. No month view, no drag.
- A template workout is stored as `stw:'tpl:<key>'` without a name, so its name follows the language (`calTplName`).
- The week on screen lives in the route's params, the sport in `cal.scope`. Flows: `test/cal-screen.test.js`.

## 23 Dec: Form and Fitness, and the plan on a sport's page (`ui/screen-form.js`, route `form`)
- bike.md build order 1 and the home of PR 6. Bike, Run and Swim show today's plan, the next one, the Form and Fitness tiles and the week's load by day;
  Analytics shows the same tiles, for everything together in Overall. Under 42 days: the week's load, and the date Fitness comes.
- The taper sentence of the mockup (half the volume in the last two weeks) is left out: the screen cannot know that the plan has a taper.
- `nd.soonSport` now promises only zones and thresholds, records and gear; the "soon" card of Analytics stays only where there is no load to show.

## 23 Dec: thresholds and zones (`ui/screen-zones.js`, routes `zones`, `thrEdit`, `thrTest`)
- bike.md build order 2, for bike, run and swim. `zoneEdges` gives the edges as `zoneOf` sorts them: at 250 W zone 3 ends at 226, not at the 225 of
  the mockup. `thrOffers` is `thrPropose` without what was answered "Not now" (`thrDecline`, stored in `ST.thr` as `no:<kind>:<sport>`, so it syncs).
- `thrPropose` still offers a first threshold heart rate off any ride when nothing is known; `thrOffers` keeps it off the screen. P2 is built: `hrMaxFound` takes the highest beats of workouts only within 10.8 of the age formula (S277).
- No plan editing follows a new threshold: steps are stored as percent, so planned watts move by themselves.

## 23 Dec: "Send to…", a planned workout as a file (`ui/workout-send.js`)
- bike.md 2.7, on a planned bike workout (Zwift, ROUVY, Karoo, MyWhoosh: .ZWO; Garmin by cable: .FIT) and a planned run (Garmin). Not for a swim.
- The place chosen last stands first (`send.to`). Nothing is stored about what was sent: a line says the file is a copy, instead of the
  "older version" notice of the spec, which needs `calSent`.
- Folders: ROUVY and Karoo from their own help. Zwift's help names Documents, its forum says Windows moved to %LocalAppData%, so both are named.
  MyWhoosh and GARMIN/NewFiles come from guides of other people. No file has been opened in a real app or device yet: a person has to.

## 23 Dec: the workout screen and the power curve (`ui/screen-act.js` route `act`, `ui/screen-curve.js` route `curve`)
- `actDetail` opens the screen for everything but strength, which keeps its sheet. `calOfAct` finds the plan a workout belongs to.
- Ride chart (24 Dec): a file's power and pulse are kept on this phone only (`domain/ride-trace.js`, `data/ride-traces.js`, the
  photos' store), at most 3,600 averages a ride; not synced, not exported (Ivan's choice D). Importing the same file on
  another phone brings the chart without a second workout. Rides that came from Garmin's connection have no chart.
  With no plan the screen says Laps, with one whose steps match it says Intervals.
- Run cadence is not shown: some files count one foot, some both. 
- The curve reads `pwrRides`: a ride stored twice is counted once. The threshold is not taken from the best 20 minutes (a calculation, for Ivan).

## 23 Dec: building a workout (`ui/screen-build.js`, route `calEdit`)
- One set of steps, `domain/workout-build.js`; every change goes through `sbSet`, which draws and keeps the draft (`sb:n:<sport>`, `sb:c:<plan>`, `sb:w:<mine>`).
- A draft remembers what the plan was when work began (`from`). If the plan has changed since, the plan is shown and the draft is offered.
- A workout with no name is called by its main part (`sbAuto`). The top heart-rate zone ends at the person's highest pulse, or 10 % above its lower edge.
- Not built: effort 1-10 as a target, ramps; the model has neither, and both change calculations.

## Open
- F23 / F8 strategy tile (`ui/screen-strategy.js`, nutrition zone): still the ring and the plain mean 43.
- Expenditure window `lastCycleLen` (`core/private.js`) still the last single cycle (39).
- F4: legacy pushed activities already stored with active energy in `kcal` cannot be told apart; a recorded
  push and an archive row with `bmrCalories` would settle whether Connect's `calories` is total.
- F2 untouched (needs Ivan's raw rows).
- Garmin bands (Body Battery, stress) are from Garmin's manual pages read through search; the pages could
  not be fetched here.

## 23 Dec — a night corrected or added by hand (Ivan, 22 Dec, from the mockup: «все так»)

- `ST.sleepFix[date] = {on, from, to, at}`; the watch's own record in `ST.daily` is never touched, so one tap brings it back and a new sync does not undo the correction. It is a decision (`SYNC_DECISIONS`), cleared by `on:false`.
- Every reader of a day goes through `dayRead(date)` (`domain/activities.js`), never `ST.daily[date]`: a corrected night has the length and the times, and no stages or score, because nobody measured them. The formulas did not change. The MCP answer marks it `typed_by_hand`.
- The way in is Recovery › Sleep (`recInfo('sleep')`): last night, and the watch's newest night when that is another day. The Recovery card keeps its look; only a card with no Sleep row at all gets «Add sleep».
- Ceiling 16 h: `SLEEP_FIX_MAX`, S276. Test: `test/sleep-fix.test.js`, on the real de-identified Garmin history.

## 26 Dec 2026 — builder test isolation (#624)

- On 40012546 and cef2507e a draft save between fixture reset and opening the next run restored 9:00 before invalid input. Leaving the old editor before reset keeps the new run at 4:15. The test now checks that starting value too. No product code changed.
- Recovery goes first. Check CI on the fix and then on main before resuming #622 and #623. The trainer row in #621 remains a disabled announcement.

## Season with several starts (29 Dec 2026, Ivan: «Роби все одночасно»)
- Every calendar start (`kind:'race'`) may carry `prio`: `main` | `second` (for a result) | `train` (as a workout); none = the
  plan's own is main, any other is `second` (the old behaviour of every start on the way). `calEntry` keeps it; `seaSet` changes it.
- `domain/season.js` holds the rules (S930–S936): days off and calm days after a start by distance (run) or hours (bike), the
  mini-taper before one for a result, a workout start that is one of the week's hard runs, a start too close to the main one run as
  a workout, two main starts' spacing (21 / 56 / 84 days). `stpBuild` reads them through `seaMarks` and `seaAs`; swim keeps the
  old day-before/of/after rule.
- `stpAsk` → `{k:'race'}` when a start was put inside the weeks after they were decided (`stpNewRace`); the card offers Count again.
- Screens: `splanSeason` (row on the plan page), `seaAdd`, the sheet `seaPick`; the start-on-the-way form asks how it is run.
- Open: the plan to the next main start is made by the person after the first one (button «План до наступного старту» once the
  plan in force is behind); no automatic chaining of two plans; swim has no table of its own.
## 29 Dec 2026 — the pace of a race over its climbs (user: «Роби все одночасно»)
- A race on the calendar (run or bike) takes the organiser's course file, GPX or TCX: `rpCourseRead` keeps only the height
  every 100 m (`ST.cal[id].course = {name, km, step, alt, up, down}`), never a position. The choices are `ST.cal[id].pace =
  {sec, split:'even'|'neg', pos:'hoods'|'drops'}`; both go through `calSet`, so they are stamped with the entry.
- Run: even effort by Strava's 2017 grade curve (S940) on every 100 m piece, never on a km's net grade; walk where Brill &
  Kram's switch says so (S942). Bike: Martin's physics (S943), +5 % on climbs (+10 % under 1 km), less going down, nothing
  where it rolls 50 km/h by itself, never over 60 (S944); with no goal, the share of FTP its length allows (S945).
- Goal: own on the race › the plan's goal › (run) the time the recent flat runs give, carried over the course › (bike) FTP.
- Screens `racePace`, `racePaceKm` (`ui/screen-race-pace.js`), a row on the race's own page (`rpcRow`, `ui/screen-cal.js`).
  Sweeps: four ids in `test/start-plan-seed.js`. Test: `test/race-pace.test.js`, on real tracks of `test/fixtures/summits`.
- Open: the plan to the watch (Garmin's own course pacing) and to the voice coach; a course from a planned route once those
  are live; wind and heat are not counted (heat is said in "How it is counted").
- 29 Dec, gear OPENED (GEAR_OPEN=true) on Ivan's yes to opening and to the privacy paragraph (privacy.html en/uk/no: gear in
  the account, gear photos + rain log on the phone, AI table row). A part from its photo: POST /api/ai/gear
  (worker/gear-scan.js) takes {image, of} only (legal check of 29 Dec: Strava 5.3/5.10, nothing from a service to an AI), its
  own consent ai.gear v1 (AI_ASKED), answers {parts:[{kind,brand,model,speeds,size,sure}], need:'label'|''}; several products
  → the person picks; no model → asks for the label. Tested on a mocked reply only: a live run on the 33 shop photos of
  29 Dec (project files) is still to do once a key is at hand. Things and parts carry `brand` beside `name`; bike part
  `derailleur`. ground-rules AI 5 changed the same day.

## 29 Dec 2026 — the race time forecast (coordinator for the user: «прогноз часу на старт… Згоден, додавай»)

- `domain/race-time.js`: `rtFor(sport, km, {at, course, open})` gives `{mid, lo, hi, band, how, src…}` or `{none}`; never one
  exact time. Run to the half: Riegel 1.06 from the best flat run outdoors of 56 days, at least a quarter of the race
  (stpNow's rule). Marathon: Vickers & Vertosick 2016 with the weekly mileage (S948). Past the marathon: silence (`far`).
  Bike: a power law through the person's 5–60 min bests of 90 days, capped by `RP_FTP` past an hour, the time from
  race-pace.js's physics, so a course file counts. Swim: Riegel 1.03 in the pool, 85–93 % of CSS in open water.
- Band (S949): our synthesis of the published errors, widened by doublings, age of the source and a training effort.
- `rtTrend` recomputes it for each of 12 weeks. `rtRace(x)` for a calendar race (the season thread can read it).
- Reads the best-efforts table of the gap thread through `typeof fastBest` (`domain/endur-records.js`, coming): with it a
  fast 10 km inside a long run counts too; without it whole sessions only.
- Screen `raceTime` (`ui/screen-race-time.js`): from a race (`{id}`) or a sport (`{sport}`, the row among its thresholds on
  the sport page, `ui/screen-zones.js`), chips sport / distance / pool–open kept by `viewOf`. Test `test/race-time.test.js`.
- The Vickers & Vertosick coefficients were checked against the paper's Additional file 1 (Europe PMC). OPEN: the start
  plan's own "Now" tile (stpNow) and rpGoal still use Riegel only; switching them to this forecast changes their logic.

## 30 Dec 2026 — running plans that hold the week, and a trail climbed step by step (Ivan, of the picture: «Гарно. Подобається», «Кльово виглядає біг, публікуй»)

- `domain/start-more.js`, `ui/screen-more.js`, `strings/smore.js`, on top of start-free.js; nothing that was there is gone.
- Programs with no start: Keep your form (8 weeks, 50 / 67 / 100 % of the usual week, one fast run or none), Run faster
  (8 weeks, the same kilometres, 1–2 fast), Stronger hills (6 weeks). `p.mode`, `p.hold` (the week the share is taken from, so
  a recount or eight weeks more never shrinks it twice), `p.amt`. Someone who already runs sees Keep your form on top; From
  zero to 5 km is then a tile. Too few kilometres for a fast run is a warning, never a closed door.
- Trail: sliders under the two fields, a course drawing, `p.ground` (hills / hill / flat), the climb of a kilometre rising from
  the person's own (`p.up0`) to the start's, a downhill run a week from week 3. A plan made before has no `ground` and is
  counted as before. The climb of the hill and downhill runs is not counted in a week's metres, and the screen says so.
- Sources S1120–S1122 (all level D: the weeks, reps and the ramp's shape are our own). Test `test/start-more.test.js`.
- Open: sliders not tried on a real iPhone; bike and swim have only what #680 and #689 gave; the live clock does not lead
  through the steps yet.

## 30 Dec 2026 — the builder says what it holds (Ivan, of the before-and-after picture: «Так, роби й публікуй»)

- The header stays on a long workout: `uiPinBar` (kit.js), a strip of glass in `#pinhost` under Back, never in the page, so it
  cannot shake. First pixels scrolled: the header's title; the name gone under it: the name and the length. Another long screen
  can take it with one call; `backDock()` moves it, `pinBarNow()` fills it.
- Several steps are named by the main one with no minutes ("Endurance"); `sbAuto(…, 1)` and `(…, 2)` are the names made up
  before, so an old one is still not taken for a typed one.
- No threshold: a zone's name and the talk test (`SB_TALK`) in the builder and on the plan's card, never per cent.
- `sbWord(sport, step)` is the one list of words for a step: builder, card, player, laps.
- Ready swims by metres: `STW_TPL.css` (8 × 100), `STW_TPL.easy50` (10 × 50), S474.
- A draft says it is one (`SB.back`), with "Start a new one"; undo brings the draft back.
- Test `test/build-look.test.js`. Not tried on a real iPhone. Open from the list of 37: 21 (PR #828 touches it).

## 30 Dec 2026 — cycling programs with no start, a mountain start, a ride explained and cut, a threshold moved (Ivan, of the picture velo-programy: «Так, будуй усі»)

- `domain/bike-free.js`, `domain/bike-day.js`, `ui/bike-free.js`, `ui/bike-day.js`, strings `bkfree`, `bkday`, on top of
  start-free.js, start-more.js and bike-plan.js; nothing that was there is gone.
- No start: Raise your threshold, Stronger uphill (they grow, a test in week 8), Little time, Keep your form (they hold the hours
  of `p.amt`), Start riding (eight weeks from 65 to 150 min, `free:'c25k'` for the bike). `p.where` `mix` puts the firm rides on
  the trainer and the rest outside; a place chosen for today wins (`viewSet('bike.placeDay')`).
- Mountain start: `goal.up` and `ground` for the bike, 45 m climbed = 1 flat km (S809, worked out from the power equation).
- Today's card: why this ride, and the same one in 40 (the long one in 90) minutes, undone by Undo. After the test, or a ride with
  a better 20 minutes, the threshold is offered (`bikeThr`): Apply or Keep; the plan's targets are percents and follow.
- A bike plan's weeks show in hours. Sources S806–S809. Tests `test/bike-free.test.js`, `test/bike-free-screen.test.js`.
- Open: sliders not tried on a real iPhone; more ready bike workouts; the same ride read back from Zwift.

## 31 Dec 2026 — the rest of the builder walk (Ivan, of the picture dribnytsi-bulo-stane: «Так, роби й публікуй»)

- A tap on a workout in Plan a workout always looks at it first (`calWSheet`); a day already chosen is its first button, `#calw_day`.
- Another session open: `calBusy` says so where Start would be, in the sheet and on the plan's own page, and leads to it.
- The library's sliders of days and weeks are not drawn over single workouts. The kinds of a step stand two by two (`uiSeg({wrap:true})`).
- The builder's name is a textarea of one line of text that wraps (`sbNameFit`). A typed-over number is marked in the sport's hue.
- Ukrainian: «Вручну» for a step until Lap, «Почати поїздку». Not tried on a real iPhone.
