# Day status: "I'm sick", "I had alcohol" (+ the same layer for other off days)

Ivan, 13 Dec 21:24: buttons and system adaptation for "got sick" and "drank alcohol" — super important; help people by adapting the system. 21:24: "protein synthesis differs; sometimes it is better to skip a few sessions." 21:29: "Show this" — every adaptation must be visible to the person (§6).

Principle: one shared **day status** layer (rule E, rule 8). A status is set in 1–2 taps from Today (and from the logger/food diary), stored per day with start/end, syncs, and every area reads it. No moralising, no streak penalties. Code computes, AI only explains (rule 3). Every number from the sources register with evidence level (rule 7).

Lead: 🏋2 Training (0b09c01e) builds the layer + training adaptation and the §6 notice. A2 nutrition applies §3; 🧠/A5 exclusions; 🔔 reminders; 🌸 cycle link. Each owner changes only its files (rule 1) and reports its adaptation to the §6 notice through the layer's API.

## 1. Statuses (v1)
- **Sick**: where — "above the neck" / "below the neck" / fever; severity 1–3; "better" button ends it.
- **Alcohol**: standard drinks (chips 1/2/3–4/5+ or count) and when. Optional drink type for kcal.
- Same layer, later: poor sleep, high stress, travel/jet lag, injury (body area → exercises excluded), vacation/break. 🌸 period pain feeds it as well.

## 2. Training (🏋2)
Sick:
- Neck check (sports-medicine guidance, expert level): above the neck → lighter (fewer sets, higher RIR, no top sets); below the neck or fever → rest.
- Skipping is a first-class, recommended option: below-neck/fever or several sick days → the app proposes "skip the next N sessions" (N by rule, editable); the plan shifts forward, volume is not crammed into later days. Mesocycle week extended, never failed; streaks unaffected.
- Return: first 1–2 sessions at reduced volume/intensity, then normal progression.
- Performance during/just after illness never counts as plateau/regression; e1RM/PR not updated from those sessions.
- Persistent or chest/heart symptoms → "talk to a doctor before hard training".
Alcohol:
- Next-day readiness lower; heavy intake (5+) → "skip or light session" offered, not forced.
- Next-day performance drop excluded from plateau detection.
- Explanation from the register: alcohol and illness lower muscle protein synthesis and recovery (e.g. Parr et al. 2014), so a hard session then gives less growth for more fatigue.

## 3. Nutrition (A2)
Sick: maintenance on sick days; food gaps never read as "ate 0"; sick and following days' weigh-ins flagged and excluded/down-weighted in the adaptive expenditure model and the trend.
Alcohol: own "alcohol" kcal line (7 kcal/g; standard drink by country from the register); next-day weigh-in flagged (water); tips: water, protein meal, sleep; no shaming. Pregnancy mode: official advice, no drink budget.

## 4. Learning and other areas
- 🧠 self-learning (MEV/MRV, recovery, rest times) and adaptive expenditure exclude or down-weight status days.
- 🔔: sick → training reminders muted, one daily "feeling better?" check-in; alcohol → nothing pushy.
- Weekly summary: mentions status days as context, numbers only.
- 🌸: illness can delay a period → prediction notes it.

## 5. Privacy
Health data: not to AI as text (codes/counts only), not shown to Crew unless shared, deletable, in export/import and the doctor report.

## 6. Show every adaptation (Ivan: "Show this")
- When a status is set, one card lists exactly what changed, each line from the owner that did it:
  "Plan: next 2 sessions skipped, week 3 extended to Thu" · "Training reminders paused until you tap Better" · "These days are not used to learn your volume and calories" · "Calories: maintenance (2,450) instead of 2,050" · "Weigh-ins until Fri marked as water".
- Each line has Undo/Change where it makes sense; real numbers, not generic text (rule 16).
- Status days carry a small mark in every place they affect: calendar, training history, weight chart, food diary, learning/adaptive screens ("2 days excluded: sick"), notifications settings ("paused: sick").
- Ending the status shows what returns ("reminders back on, normal plan from Mon").
- Test: set status → every listed screen shows the mark and the card lists only adaptations that really happened (no line without a real change).

## Done when
Status set → reload → other device → every screen above reflects it and shows §6 (rule 8 test); red-first tests on real data; en/uk keys; rule 16 screens; no screen contradicts another.
