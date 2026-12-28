# Adaptive targets must work like MacroFactor (Ivan, 13 Dec 18:32)

Ivan: on a cut, eats over the target and still loses weight; "the algorithm doesn't react, doesn't analyse, says nothing. It should work like MacroFactor: after a week or two it keeps adapting the numbers to you and sees the real situation."

## What the live app shows (coordinator, overhuman.app, 13 Dec 18:50)
- Food → Strategy: the targets and the starting expenditure come from the formula and are never measured.
- "Model ready" counts food days and weigh-ins; the check-ins list holds starting estimates only, no measurement yet.
- Diary card says "The model starts once there is a week of logged food and two weeks of weigh-ins" while Strategy says "2 more days of food" — two different rules on two screens.
- It already notices protein under the target.
- Nothing says the obvious: eating over the target and still losing means the expenditure estimate is too low.

## Root causes
1. Hard gate: no number at all until the window passes (≥7 complete food days, ≥2 weigh-ins in each half + one before). MacroFactor starts from the estimate and moves it every day, weighting the data by how much there is.
2. A day marked "incomplete" is dropped — check how many days are dropped and why (if days well over the target were counted incomplete, the model never sees them).
3. Check-in only proposes; nothing adjusts on its own.
4. A2 fixes not yet in main: N7 (expenditure bias — least-squares weight change), N12 (check-in due on day 7), N1 (target under the floor).

## Definition of Done
- Expenditure = blend of the starting estimate and the measured value, weight of the measurement growing with logged days and weigh-ins (documented formula, source: MacroFactor's published approach + energy balance 7,700 kcal/kg already in code); visible from day 3 with its uncertainty band, never a jump.
- Daily insight from the data, by numbers only (rule 3): "You average N kcal and the trend falls X kg/week → you burn about M. Targets will move to ~T at the check-in (Mon)". Same for macros: where intake sits vs targets.
- Weekly check-in applies the new targets automatically (MacroFactor behaviour), with a card saying what changed and why, and Undo. Manual style keeps a "propose only" switch.
- One readiness rule shown the same on every screen.
- Incomplete-day rule explained on the day itself ("not counted because…"), one tap to mark it complete.
- Tests on a food + weigh-in history → expected expenditure computed independently by hand; property tests of the blend (monotone in data, no jump over N %/day); mutation-checked; state-persists; en/uk.
Owner: A2 nutrition (9c313f75) after its 8 fixes land; 💊 screens; 🎨D for layout if needed.
