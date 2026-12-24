# docs/team — how the team works (source of truth from 13 Dec 2026)

Coding work moved from claude.ai chats to Claude Code (Ivan, 13 Dec, 16:33). This folder is now the reference everyone works from. The claude.ai project docs it was copied from are Ivan's archive. If the two ever disagree, this folder wins.

## Rules and structure
- `hierarchy.md`: the roles, and rules 0, Q, D, E and 1–16 (English first, decide without asking, one owner per file, …).
- `areas.md`: the areas, and the files and directories each one owns (like CODEOWNERS).
- `owners.md`: the same as a machine-readable map, one owner per file; `ship.sh` warns when a ticket touches another zone's files. Set your zone: `git config overhuman.zone <zone>`.

## Audit
- Weekly self-audit: `audit/README.md` (playbook), `audit/findings.md` (ledger), `decisions.md` (settled decisions), `../architecture/logic-map.md` (where each number comes from).

## Work
- `queue.md`: tasks waiting for their area.
- `p0/`: P0 briefs, each with its Definition of Done. A brief is closed by a **Status: CLOSED** line at its top naming the commits and tests that meet each point; it stays here for its history.
  - open: none
  - closed: `background-redraw.md` (21 Dec), `today-strip.md` (21 Dec)
- `specs/`: specs and decisions that are not P0:
  - `cycle-tracking.md` (new area 🌸, Ivan 13 Dec)
  - `strategy-phase-start.md` (Food → Strategy: future start and layout; 🎨D with 💊)
  - `catalogue-no-duplicates.md` (Ivan's decision: one movement = one entry; do not reopen)
  - `one-ecosystem-rule.md` (rule E: a feature is done only when its data is imported, exported, synced and used)
  - `preparation-model.md`, `preparation-levels.md` (preparation for a start: what is kept, how phones agree; levels, weeks, three sizes of plan and which one is suggested)
  - `edit-workout.md` (correct a recorded workout, effort 1 to 10: mockup approved 24 Dec, files split between chats A and B)
  - `period-calendar-fixture.md` (the de-identified .pc fixture in `test/fixtures/real/`, with its SHA-256)
- `handoffs/`: one file per area: state, decisions, open items, hashes. A session writes its handoff here before it stops (rule 15).

## The move
- `claude-code-migration.md`: the plan for the move and the next steps.
- `coordinator.md`: the coordinator's last handoff from claude.ai.
