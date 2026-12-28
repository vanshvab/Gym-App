# Preparation: the data model (draft, reviewed by chat B)

Status: **24 Dec 2026. Built: how a plan is kept, laid on the calendar and synced (`domain/prep.js`); no screen uses it yet. The rest is a draft.** Chat B read it against the code of main, found it fit for mockups and named six places to
mend; they are mended here. Levelling after a merge (section 2) has its yes, with six points of its own, all in the code. The merge rules were read again on main `82373756`. One mechanism for running,
cycling, swimming and triathlon from the first day; a sport that has no generator yet simply has no goal to pick.

## 1. Four stores, all of them decisions with `at` (`SYNC_DECISIONS`: `ath.*`, `race.*`, `prep.*`; `cal.*` is there)

A field is never missing: `''`, `null` or `false`. Nothing is removed, only `off:true`.

    ST.ath[sport]   {id:'run'|'bike'|'swim', at, off, level:'new'|'mid'|'adv'|'comp', days:[7 × minutes a day, 0 = none], exp, f:{…}}
                    f[key] = {v, src:['own'|'garmin'|'wahoo'|'file'|…], on}   only what the person confirmed or corrected
                    What the app reads from history is worked out on every read and never stored here.
                    Thresholds stay in ST.thr, weight in the weight log, injuries in profile.inj: the profile only shows them.
    ST.race[id]     {id, at, off, name, known:''|key of our name, date, t, place, kind:'run'|'bike'|'swim'|'tri'|'du'|'aqua'|'other', prio:'main'|'second'|'train',
                     legs:[{sport, km, up}], goal:{k:'finish'|'time', sec}, url, route, note, cond, photo,
                     res:null|{sec, src:'own'|'device', legs:[{k:'swim'|'t1'|'bike'|'t2'|'run', sec, km, ext, id}]}}
                    ext: the outside id of the workout, which survives deleting and importing again; id only for one typed by hand (no ext).
                    route, photo: keys of the device store, like body photos. The file does not reach the server, and the screen says beside it
                    that it is on this phone only; another device says «The file is on another device», not «no file».
    ST.prep[id]     {id, at, off, made, rev, v, rules, by:{run,bike,swim}, st:'on'|'done'|'stopped', goal, race:raceId|'', sports:[…], level, from, to,
                     base:{…}, gym, weeks:[{w, from, phase, light, slots:[{s, d, sp, k, min, km, zone, st:null|[…]}]}]}
                    st: the steps, short: [k, amount, lo, hi, 'm'?] in seconds, or metres with 'm'; a repeat is [n, [steps]]
                    v: the time of the last making, rebuild or stop. Levelling after a merge does not change it.
                    by: 'watt' | 'pace' | 'pulse' | 'min' for each sport, chosen once, at the making or a rebuild, and stored.
                    base: what the plan was counted from; each number is {v, src:[…]}, a list, since one number can come from several services.
                    weeks[].slots: everything needed to lay the day out. About 460 bytes a week, 12 KB for 26 weeks.
    ST.cal[id]      as today plus prep:null|{id, w, s, rev, v} and grp:'' (what is done as one: bike → run, the legs of a race)

- `rules` is the version of the rules a plan was made by. A release that changes a rule does not move a plan that is running: the plan keeps
  its `weeks`, and a week's row holds all the numbers of its days, so laying out only copies: it chooses nothing and calculates nothing. New rules come in only through "was → will be" and the person's yes.
- **One race date.** Races live in two places today: `profile.event`, and calendar entries `kind:'race'`, which Form, Zones and the pause read.
  Both move into `ST.race`, under fixed ids (`ev`, and `c:<id of the entry>`) and with their own `at`, so two devices make the same record.
  - An older version on another phone goes on writing the old way. So the move is repeated whenever the old record's `at` is newer, and
    `raceNow()` reads both places for some releases; a race found in both is shown once.
  - The old calendar entry is not removed; it is drawn from its `ST.race` record. The first run writes through the same function.
- **One level is the main one: `ath[sport].level`.** `profile.level.endur`, asked once at the first run, is only the answer for a sport that has no
  `ath` record yet; changing the level in the profile of a sport does not write it back. The fourth level is `comp` in the data and
  «Професіонал» / «Professional» on the screen, as Ivan approved it; the short «Pro» is never written, it is the name of the paid version.
  A level changes what is offered and shown. It never changes a running plan.

## 2. The days: what is written, and with which stamp

- Entries have fixed ids, `p:<plan>:<week>:<slot>`, as `m:…` for a gym day. Two devices that lay out the same week write the same records.
- **The same to the letter on both phones.** `stwFromTpl` and `calEntry` give steps random ids (`uid()`); a plan's entry gets fixed ones,
  `<entry id>:<number>`, and no field that depends on the moment or the device.
- Written: this week and the next three. The later weeks are laid out on reading, as `calGymAhead` does, and feed `calPlannedLoad`.
  The next week is written where the state is cleaned (at start, after a sync), never while a screen is drawn.
- **A later day has no entry yet.** Opening, changing or sending it goes through a function of its own, as `calGymAhead` does for the gym:
  changing or sending first writes the entry, looking does not.
- **Weeks that passed while the app was closed** are not written afterwards. The plan shows such a week from its row: what was planned, and beside
  it what the workouts of those days add up to (a watch may have brought them). A week with neither says «No records», never «missed», and
  counts in no share of plan done. After 7 days or more away the plan offers to be counted again from now.
- **No "changed by hand" flag is needed.** What the plan writes carries `at = made + rev`, a time near the plan's birth. What a person moves,
  skips or edits gets the real time, which is always later. So:
  - a person's change wins in `syncMerge` even when another phone rebuilt the plan afterwards without seeing it;
  - "by hand" is `x.at > made + x.prep.rev`, the entry's own `rev`, not the plan's. `calSet`, `calFact`, the pause and also «Undo» stamp the
    real time, so an entry stays "by hand" after an undo; that is accepted. It also holds for a phone with an older version of the app.
- A rebuild gives the plan a new `at` and `rev + 1` and rewrites only the entries of the plan's own. A changed one is listed in "was → will be".
  If the person agrees to give it up, it is switched off and the new one gets an id with `:<rev>` at the end.
- **Two phones rebuild offline.** The later plan wins whole, but `syncMerge` chooses each entry by itself: with equal stamps by the text of the JSON,
  with unequal ones by the higher `rev`, even when that `rev` belongs to the plan that lost. The week would be put together from two plans.
  So at start and after every merge (`normalizePrep`, before `syncRemember`) the plan looks at its own entries, those switched off too, and also when it is
  stopped or off itself. If one it may rewrite (not behind, not done, not changed by hand) has another `prep.v`, or any has a `prep.rev` above the plan's:
  1. the plan takes `rev` = the highest `rev` among itself and **all** its entries (behind, done, off, changed by hand), plus one, and `at` + 1; `v` stays;
  2. its entries are laid out again with the stamp `made + rev`, which is now above both sides; what the plan does not have goes `off`, **under the plan's new
     `rev` and `v`**: with the losing plan's own it would hide a day of the winning one.
  A rebuild and a stop take their `rev` the same way. A change by hand is stamped at least `made` + 1 minute, for a phone whose clock is behind. What was levelled
  in a pull is sent at once: the hash is not kept then. The merge itself is not touched: older versions of the app compare `at` only.
  Both phones do the same from the same data and get the same records; a second pass changes nothing. Laying out again without raising `rev`
  is not enough when the losing plan had the higher `rev`: its entries stay in `c.dec` with a later stamp, and `syncGuardPush` puts them back into
  what is sent. Checked on a throwaway model of `syncNewer`, `c.dec` and the guard (not the app's own code, `syncKeepDecisions` not modelled), about
  19,600 random pairs of offline rebuilds, some with an entry changed by hand: laying out again only left the phones or the account apart in 2,051;
  with `rev` raised, in none. Chat B then checked the real merge functions, 2 and 3 phones, 2,000 random histories each: without the parts in bold
  the week stayed mixed in 39 and 77, with them in none. `test/prep-sync.test.js` runs the same on the app's whole sync, with days passing and workouts done.
- "Undo everything": the plan `off`, its future entries `off`, workouts already done and entries changed by hand stay.

Size, measured on JSON: an interval run 734 bytes, an easy one 318, a week's row with five days 460. Five a week for 26 weeks come to about 63 KB, all of it only
at the end. The plan's own row is about 12 KB. The phone also keeps a full copy of every decision (`c.dec`), so there it is twice as much.

## 3. The calendar functions that must learn about it

| Function | Today | Needed |
|---|---|---|
| `calPause` | moves only written entries; the first race of any kind is the wall | an entry with `prep` goes to the plan's own rebuild; only a race with `prio:'main'` is the wall |
| `calWrite` | stamps everything with now | a second writer for the plan, with `made + rev`, that never writes over a changed entry |
| `calLink` | one workout closes one plan of its sport and day | unchanged; a group has no state of its own, see section 4 |
| `calPlannedLoad`, `loadForecast` | written entries and the gym forecast | the plan's later weeks too, marked as an estimate |
| `calItems` (month, any later week) | written entries and the gym forecast | the plan's later weeks, laid out on reading |
| `calGet` in `screen-cal.js`, `screen-build.js`, `workout-send.js` | finds a written entry only | a later day of a plan, by its fixed id |
| `screen-form.js`, `screen-zones.js` | the first `kind:'race'` entry | `raceNow()` |
| `calSerSet` | a series | not used by a plan |

## 4. A race and its legs

- Reading works today: `fitActivity` takes several sessions out of one .FIT, and `test/ride-files.test.js` reads a real triathlon file.
  The legs come out as separate workouts. **Lost:** that they were one event, and the transitions (`sportOf` drops them).
- Needed: `multi` and the leg's number on each leg of a file (`domain/garmin.js` already sets `multi`, nothing reads it), and the seconds of the
  transition before it on the leg, `tr`. A transition does not become a workout, so no count or load changes.
- Chat B takes this import: `multi`, the leg's number and `tr`, a small PR of its own after #538 (the same files).
- **What a group (`grp`) shows.** Its parts have states, the group only counts them: «1 of 2» on the day, both parts below with their own state.
  It is «Done» when each part is. When the day is over with one of two done it stays «1 of 2 done»; it is not called missed. The share of plan
  done counts parts, not groups.
- A race finds its workout by day and kind and asks once: `res.legs[].ext`. One start may hold several workouts.

## 5. Limits taken in

- **No threshold:** every workout has a second form by pulse, or minutes and a plain zone (`src:'free'`, `zone`). It is picked once per sport from what the
  person has, and stored in the plan (`by`). A threshold that appears later is offered in a rebuild; laying out never decides it. By feel is a later step of its own.
- **Under 42 days of history** the plan reads minutes, distance and the longest workout only, never Form.
- **Hills:** a run over 15 m of climb per km and every ultra are planned in time and climb. No planned load is shown for them.
- **Connected services:** `src` stands beside every number of `f` and `base`. A field from a service, and a number counted from it, goes to no AI
  and to no coach unless that service allows it.
- **A service is cut off and its data must go** (`linkPurge`, Wahoo today). **Proposed, waits for Ivan's answer: not to be coded before it.** Ivan (24 Dec) wanted the plan to stay if the terms allow it. They were read
  (`docs/legal/connection-terms.md`): no service whose workouts we read clearly allows it, so the plan is counted again without its numbers.
  1. The numbers from it go from `ath.f`, `base` and `res.legs` in the same call. The service is taken out of `src`; a number left with no source is `null`.
     A number that also has another source is counted again from that source, not kept.
  2. A plan is touched when any number of its `base`, or the threshold behind its `by`, had the service in `src`. Other plans are left alone.
  3. **Enough is left** (own entries, files, another service): a rebuild with the same goal, date and size of plan; new `v`, `rev`, `at`. If that size
     is closed now, the next smaller open one; if there is none, the person chooses.
  4. **Not enough is left:** the plan gets `st:'stopped'`, its `weeks` are emptied and the entries not done go `off` with their steps emptied. The app asks
     for two numbers, the usual week and the longest workout. The fields are empty: the old numbers are not offered back.
  5. Past weeks lose their planned numbers too. The dates, the goal, the start and what the person ticked or wrote by hand stay. An entry the person
     only moved keeps its new date and takes the new content; one whose steps they wrote themselves stays.
  6. Every record touched gets a new `at`, otherwise the old one stays in `c.dec` and comes back.
  7. Where the service sets a term for the server (COROS, 24 hours), the server empties the same fields in the account's copy without waiting for the
     phone; the count itself happens when the app is next opened.
  A service is added to the exception list only with a clause or a written answer that allows keeping derived data.
- **A request to delete the data or the account** deletes `ath`, `race` and `prep` with everything else.
- **What the person sees.** Before: «Disconnect Wahoo? Its workouts and the numbers from them will be deleted. The plan "Spring run" will be counted again without
  them.» with the weeks as they are and as they will be; when nothing is left to count from: «The plan will stop until you enter your usual week and
  longest run.» After: one line on the plan, «Counted again without Wahoo, 24 Dec», until it is tapped away. Access ended on the service's side: the same
  text beforehand, with the date and «Connect again». Wording waits for Ivan's yes.
- **The gym:** the plan never moves it. It takes another day for the key workout or offers to pin the gym day (`src:'meso'`, id `m:…`). When the gym
  forecast shifts by itself the plan is not rebuilt in silence: it warns. The hours between heavy legs and a key workout need a source and a row in
  `sources.md`; the «two days» of the mock are ours (D) until then.
- **Not part of this:** sending to a watch (`calSent` is not built).
- **Carbohydrates by the plan** (Ivan asked for the link on 28 Dec: «Чи все воно комунікує між собою?»): the kind of a coming food day is read from what is
  planned for it, then from the usual of that weekday (`fuelWeekWhy`, through `domain/one-week.js`). Built on `pr/one-week-1228`, not shipped: Ivan sees it first.
- **Export and import** (rule E): `ath`, `race`, `prep` go into the full copy; a race list as a table; a workout as .FIT (all) and .ZWO (bike, power).
- **Words:** «Підготовка до рекорду» of the gym keeps its name; this section is «Підготовка до старту» wherever both can be seen.

## 6. Names of races (Ivan, 24 Dec; working scheme, his final word is open)

This replaces the rule of the same day that allowed «Preparing for <a known race>».

- **Our names are plain and say the figures.** «Full triathlon · 226 km», under it «3.8 km swim · 180 km bike · 42.2 km run»;
  «Half triathlon · 113 km» (1.9 · 90 · 21.1); «Olympic · 51.5 km» (1.5 · 40 · 10); «Sprint · 25.75 km» (0.75 · 20 · 5).
  Bike: «Multi-day mountain race», «Mountain stage», «18-hour ride».
- **No name of another's race anywhere in our words:** app, site, stores, advertising.
- **The person names their own start.** After that the app shows it: «Preparing for: <their name>». It is their text: never a template,
  a hint, an example in the field or a suggestion.
- **Search:** someone who types a known name is shown the distance under our plain name; the typed name is not repeated by us.
- **One file holds the names**, `data/race-names.js`: key → our name, distances, and the words it is found by. A race keeps the key (`known`).
  The search words are the one place where another's name stands; they are read by the search only and are never drawn.
- Test: another's names are found in no other file of `public/`; with each search word typed, the page holds it nowhere but in the field.
- To bring in line: the first run says «Ironman» / «Айронмен» and «70.3» (`data/strings/onboard.js`, `ev_im`, `ev_703`).
- In the PR of the spec this goes into `docs/ground-rules.md` 6.3.

## 7. Order of work, and what is open

1. `ST.race` first, a PR of its own: the empty state, `SYNC_DECISIONS`, export, `raceNow()`, the move of both old places, and Form, Zones and the
   pause reading it. «My races» needs only this.
2. The import of a race with several legs (chat B, after #538).
3. `ST.ath`, `ST.prep` and the calendar functions of section 3.

**Tests that must be able to fail:** two phones rebuild offline with equal and with different `rev`, then sync in both orders: both end with the same
week, all of one plan, and the next sync changes nothing · an entry changed by hand survives that · a release with other rules leaves a running plan's
later weeks as they were · after a service is cut off none of its numbers is in the state or in `c.dec` · a race added by an older version appears once.

**Built out of order:** the keeping of `ST.prep` (24 Dec) came before `ST.race`, because its sync rule had just been settled. `prep.race` is '' until then.
