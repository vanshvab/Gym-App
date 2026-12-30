# Stage prep (bodybuilding / physique show) — handoff, 29 Dec 2026

State: built on branch claude/project-thread-i6fjom (on top of race-fuel PR 769), not published: waits for Ivan's yes on the
finished screens. Files: domain/stage.js, ui/screen-stage.js, data/strings/stage.js, test/stage.test.js, test/stage-seed.js.

Decisions:
- Ivan, 29 Dec (voice): a stage prep with clear safe limits; all the phases (loading, unloading); look at what professionals
  do and add it, within the law. No plan for water, salt, potassium, diuretics, laxatives or drugs: named as a danger only.
- The show is a calendar entry (sport gym, kind race). ST.food.stage {at,on,cal,weeks,load,gkg,tried} is one decision.
- Never writes the phase (load rules, rule H1): computed targets only on the load days (D-3, D-2 full, D-1 half), the day
  and 28 days after (no deficit). stageTheme() is the reader for the shared load rules; sgClashes() is rule H3.
- Numbers and sources: docs/science/sources.md S735; reviewed by Fable on 29 Dec (lower untried default 5 g/kg,
  front-loading, no depletion, danger lists, 113/103/112).

Open: Ivan's yes on the screens; then ship-pr.sh. Ask the user before adding the show to the calendar screen's own add flow.
