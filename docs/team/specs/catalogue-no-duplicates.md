<!-- Copied from the claude.ai project doc `claude/decisions/2026-12-13-catalogue-no-duplicates.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth. A decision of Ivan's: do not reopen it. -->

# Decision: no duplicates in the exercise catalogue (Ivan, 13 Dec 17:40)

Ivan: "Не має бути дублікатів." This settles every duplicate question in claude/qa/catalogue-audit-AC.md, -DK.md, -LR.md, -SZ.md. Do not ask Ivan per pair.

How (quality first, nothing lost):
1. One movement = one catalogue entry. A pair is a duplicate when it is the same movement (same equipment, same body position, same prime mover). Real variants stay separate (e.g. incline vs flat, dumbbell vs barbell, seated vs standing when the stimulus differs) — when in doubt, decide by the movement, not the name, and note why in the audit file.
2. Keep the entry with the better data (technique text, real photo/video, muscles, Garmin/Hevy mapping); move the other's names into its aliases (en + uk) so search still finds both.
3. Migration, never data loss: old id → kept id map in one place; every logged set, program, mesocycle, favourite, custom note, Hevy/Garmin import mapping and synced state follows the map on load and on sync (normalize on arrival, both devices). Test: real Hevy export + owner state with the old ids → after load and sync every record points to the kept id, counts and volumes unchanged (computed independently).
4. Guard: a catalogue test fails when two entries share the same normalized en or uk name or alias, or the same Garmin/Hevy key.
5. Order: shared mechanism (alias + id map + guard) first by 🔎2 (D–K, 7446b33), then letter ranges one ticket at a time: A–C, L–R, S–Z, D–K (rule 1 serial order).
