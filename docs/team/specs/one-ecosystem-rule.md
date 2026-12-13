<!-- Copied from the claude.ai project doc `claude/decisions/2026-12-13-one-ecosystem-rule.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth. Rule E in docs/team/hierarchy.md. -->

# Rule E — one ecosystem (Ivan, 13 Dec 18:26: "Дуже гарно сказано")

A new feature is not done until its data is imported, exported, synced and taken into account everywhere it makes sense.

In detail:
- Every source (manual entry, watch, phone health store, other apps, files, photos, text) lands in ONE normalized store through ONE import pipeline; no screen-only silos.
- Modules read each other through shared selectors, not copies (training ↔ nutrition ↔ weight ↔ measurements ↔ sleep/HRV ↔ cycle ↔ supplements ↔ notifications ↔ weekly report).
- Definition of Done for any data type: (a) importable, (b) exportable, (c) synced (rule 8), (d) used by every module where evidence supports it (rule 7), (e) shown where it changes a decision — each with a test on combined data.
- Advice is computed by code from the combined data (rule 3); AI only explains.

Goes into docs/team/hierarchy.md and CLAUDE.md as rule E.
