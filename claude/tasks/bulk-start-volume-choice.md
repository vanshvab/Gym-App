# Block start volume by phase — a choice, not an automatic jump (Ivan, 14 Dec 07:55, by voice: "запускаю, звучить дуже добре")

Owner: A1 program algorithms (65a1debe); screens with 🏋2 (0b09c01e) for the logger/meso screen files; learning inputs from 🧠 (read-only use of learned values). Rule 3 (code computes), rule 7 (sources), rule 8 (persist/sync), rule E (show every adaptation, numbers + undo).

## Decision
- Default: a new block starts from the volume at which the person actually progressed in recent blocks (learned per muscle; already in learn/learn-obs). No hidden phase-based jump.
- Cut (hard deficit): unchanged — set additions stop, volume held, MRV never raised (already shipped 4662638).
- Bulk / surplus: at block start the app OFFERS (does not apply) a higher start for muscles with evidence: card "You can start this block 2 sets higher for chest and back. Faster growth, more fatigue." — buttons "Yes" / "Keep as is"; per-muscle list with before → after sets; undo later.
  - Eligible only where the person's own data show tolerance (e.g. last block reached its end without local-MRV signals / deload signal, performance held or rose) — rule thresholds from the register, numbers in the card.
  - No data → no offer; RP landmarks only.
  - Step size bounded (e.g. +1–2 sets/muscle, never above learned MRV − margin); values in sources register with level.
- Maintenance: offer nothing; default as above.
- The choice persists per block, syncs, and is visible in the meso screen and the weekly summary ("block started +2 sets chest/back by your choice").

## Done when
Red-first tests on Ivan's real history (eligible muscles computed independently), no offer without data, cut never raises, choice persists across reload/devices, en/uk keys, rule 16 shots shown to Ivan before ship.
