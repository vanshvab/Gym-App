# 🧭 social — handoff (11 Dec 2026, 23:55, stopped by the weekly-limit stop)

## State
- **Social spec is written and complete, NOT in main.** Draft copy for reading: project doc `claude/tasks/social-spec-draft.md` (marked DRAFT; Ukrainian, like the rest of docs/redesign; every in-app text is specified English-first through t() keys).
- **Local commit `4e28551`** in this chat's cloud workspace (`/home/claude/gym-app`, on top of main d35a0ae): `docs/redesign/social.md` (new), `docs/redesign/tasks.md` (block T61–T70), `docs/roadmap.md` (stage 6*, order is Ivan's call), `docs/redesign/decisions.md` (pointer to S1–S17). Docs only.
- **ship.sh: 283 of 283 test files green** (1520 s). The push did not land: 12 minutes in the push queue, the lock (`ship-lock`) kept beating under other sessions while origin/main stayed at 367409e. I stopped my own ship run; it held no lock. Nothing half-done is in main.
- `claude/tasks/queue.md`: items 4–5 of "Friends & social" and 🧭 item 2 carry «в роботі: 🧭 social»; 🧭 item 1 (calendar) is marked done (T60, 2f5629f) so it is not dispatched a third time.

## To finish (5 minutes, no new work)
1. In this same chat: "push the social spec". `scripts/ship.sh "<same message>" docs` — the `.git/ship-green` record makes it skip the full suite and only catch up with main. If the chat is gone: take the draft from the project doc, remove the DRAFT line, add the three small doc blocks (they are described in section 9 and 10 of the draft) and ship.
2. After it lands: replace «в роботі» in queue.md with "spec done: docs/redesign/social.md (T61–T70, <hash>)" and delete `claude/tasks/social-spec-draft.md`.
3. Someone should check why the ship lock was held for 12+ minutes with main not moving (holder ids 13562 → 22246, beating every ~2 min) — possibly a session stopped mid-push by the same limit stop.

## What the spec decides (one line each)
- Two parts: A — public profile, people search, "Everyone" feed scope (T62–T65); B — challenges and partner rewards (T66–T70). T61 (DPIA, lawyer, policy texts, partner agreement template, letter to Garmin) comes before any code.
- Everything off by default, 18+ only (server-checked), place picked from a list down to the municipality, never from GPS.
- Rewards for completing, never for rank or by draw; verification on the server from Garmin (server-to-server) and live logger sessions; manual entries, files and imports never earn a reward.
- A partner receives nothing about a person; the reward is a code; offers are labelled as advertising and never targeted on training or health data.

## Open for Ivan — S1–S17, each with a recommendation (section 10 of the draft)
The ones that block: S1 (where the stage goes — advice: split, A after the redesign, B after ENK + lawyer + first partner), S12 (ask Garmin in writing before Garmin-verified results are shown to other people), S13 (fallback if Apple reads a workout-unlocked discount as marketing on fitness data, guideline 5.1.3), S14 (Ivan's employer and partner shops).

## Calendar — nothing pushed, as instructed
- The calendar spec already existed (T60, 2f5629f). No calendar change is in the repo or in commit 4e28551.
- While checking it against main 3492c13 I found three defects in the existing calendar.md, for whoever owns it next (not fixed, coordinator's call):
  1. `ST.calSent` is specified as an add-only synced map that is cleared when Garmin is disconnected — a clear cannot travel between devices (CLAUDE.md, State), so the other device would bring the keys back.
  2. The gym-day record handed to `weekCost()` has no `load`; `weekCost` sums `load`, gets NaN, and rule R9 silently never fires. It also needs the person's context `c` and treats the week as a circle (Sunday's "next day" is the same week's Monday).
  3. The spec predates the new first run (8c228eb): "usual days" ignore `ST.profile.week`, so the calendar would show a different week from the one shown on the Plan step; T40's endurance sessions have no place in it.
- A patch with these fixes is kept outside the repo in this chat's workspace (`/home/claude/keep/calendar-rev2.patch`). It is applied nowhere; delete or use on the coordinator's word.
