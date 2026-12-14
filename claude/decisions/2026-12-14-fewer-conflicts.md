# Fewer merge conflicts (Ivan, 14 Dec 07:57, by voice: "apply your advice")

Why conflicts happen: many chats branch from main, work 1–2 h, and meanwhile others change the same lines — mostly shared files: data/strings/*.js, public/index.html (script list), test baselines (cyrillic-literals.baseline.json), domain/nutrition.js / diet.js.

## Rules from now (all chats, coordinator enforces)
1. **One owner per file at a time.** Before touching a file outside your zone, ask the coordinator; two chats never edit the same file in the same hour. Owners map: docs/team/owners.md (Tech Lead creates it from current areas).
2. **Small, frequent ships.** One ticket = one topic, ideally ≤ 1 h of work; no bundles of 3–4 commits from different topics.
3. **Rebase right before shipping** (fetch + rebase onto current origin/main immediately before `scripts/ship.sh`), never ship a branch based on a main older than 30 min.
4. **Shared files split by zone** (Tech Lead + 🌐): strings files one per zone/screen (e.g. strings/food.js → food-diary / nutrition / water), index.html script list generated or grouped by zone, test baselines per zone — so different zones never touch the same file.
5. **Fewer active chats: waves of ~6.** Wave 1 (active now): 🛡 Tech Lead (queue + rule 4), 🎨B Today tiles + Garmin accordion, 🎨D food screens (phase/day strip/Water A), A2 nutrition (adaptive targets next), 🏋2 Sport tile + day status, 🌸 cycle v3. Wave 2 (pause after finishing and shipping the current commit; resume when a wave-1 chat finishes): A5 cross-area fixes (e1RM single-rep, weekly sets), A1 bulk start-volume choice, 🎨F friends (groups, referral ledger, share profile), Design Lead 2 distribution A+C, 🧩3, 🎥 videos, 🔎 catalogue ranges, ⌚/PDF import. Coach spec stays paused.

## Done when
docs/team/owners.md exists; strings/index.html split shipped; ship.sh refuses a base older than N minutes or rebases automatically; drops per day trend down (coordinator tracks dropped/blocked counts in each patrol).
