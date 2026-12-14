# Poor night → lighter-day offer (Ivan, 14 Dec 11:12: "do it professionally, with all the inaccuracies in mind")

Owner: A5 (held feature "poor night → −1 rep / +1 RIR"). Brain numbers in code (rule 3), every number sourced in docs/science/sources.md.

## Evidence it rests on
- Craven et al. 2022, Sports Med (meta-analysis, sleep ≤ 6 h): mean −7.56 % performance (95 % CI −11.9 to −3.13), very high heterogeneity (I² 98 %); PM tasks consistently affected, AM tasks largely not.
- Knowles et al. 2018, J Sci Med Sport: one night of deprivation had little effect on strength; consecutive nights of restriction reduced multi-joint force output.
- Consumer wearables: total sleep time is moderately accurate against PSG; sleep stages and vendor "sleep scores" are not reliable for decisions. HRV/RHR only meaningful against the person's own baseline.

## Behaviour
1. **Offer, never automatic.** In the logger before the first working set: "Short night: 5 h 10 min, HRV 12 % under your usual. Lighter day? −1 rep, +1 RIR on the main lifts." Buttons: "Lighter day" / "As planned". Choice saved (rule 8), Undo during the session.
2. **Trigger (all from that morning's synced data, never a guess):**
   - total sleep < 6 h (or ≥ 90 min under the person's 30-day median), AND
   - at least one of: overnight HRV < baseline − 1 SD (rolling 30 days, ≥ 14 nights of data), or resting HR > baseline + 1 SD.
   - Not the vendor sleep score, not stages.
   - Two or more short nights in a row = stronger wording ("third short night").
3. **No data, no offer:** no sync this morning, under 14 nights of baseline, watch not worn, nap-only, time-zone change in the last 48 h → nothing shown (rule 7: little data — stay quiet).
4. **Session time matters:** evening sessions (Ivan) use the morning's night; a session within 3 h of waking gets the softer wording (AM effect is small per Craven).
5. **Personal validation before showing anything:** on the person's own history, compare e1RM residual (vs their trend) on nights that would have triggered vs normal nights. Show the offer only if ≥ 8 flagged sessions exist and the personal drop is larger than their normal session-to-session noise; then quote it: "on nights like this your top sets were ~4 % lower". Otherwise do not show (and say so in the (i)).
6. **What "lighter" changes:** main compound lifts only; −1 rep at the same load OR +1 RIR — the logged RIR always wins over the plan. Sets unchanged (volume decisions stay with MEV/MRV logic). Never on a deload week.
7. **Learning:** sessions on a flagged day are tagged; the MEV/MRV learner and e1RM trend weight them as low-readiness days, not as regression (same rule as day-status sick/alcohol).
8. **Explain and undo** (rule from day-status §6): what changed, the numbers it used, Undo.
9. **Privacy:** sleep/HRV numbers go to AI only as numbers if at all (rule 2); no AI needed for this feature.

## Tests (real data only)
- Ivan's real Garmin fixture (de-identified): how often it triggers (expected far below "every 6th morning"), and the personal-validation result, worked by hand.
- Property test: random HRV/sleep around a stable baseline → no trigger beyond the expected false-positive rate.
- Missing-sync, short baseline, time-zone change → no offer.
- Choice persists across reload and sync; Undo restores the plan.
- Rule 16 shots of the logger offer (SE/13/Pro Max, dark/light, en/uk).
