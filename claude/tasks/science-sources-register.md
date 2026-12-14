# Science: one sources register + one function per number (coordinator, 13 Dec 18:45, after Ivan asked "any contradictions? how trustworthy are the studies and principles?")

## 1. Sources register — docs/science/sources.md
Every number the app's logic uses (formula, constant, threshold, default) gets one row:
`constant / function (file:line) · value · source (author year, journal, DOI or RP page) · evidence level · what it decides · test`.
Evidence levels: **A** meta-analysis / position stand / consensus statement · **B** single controlled study or validation study · **C** practitioner guideline (RP/Israetel, Nippard) — allowed by project rule 7, must be named as such · **D** convention / our own measurement on real data (say which data).
- Already sourced in docs/brain-spec.md §9 (deload, carbs, REDs, HRV, sRPE, MET, 1RM test, swim CS) — copy in, check each citation resolves.
- Known items to source or decide (from the audits): RP landmarks for hamstrings/glutes (which RP page), protein thresholds (A2 N6), expenditure method (A2 N7: least-squares weight change proposed), cut rate 0.6 %/week vs 500 kcal above 75.8 kg, activity factor 1.55 (convention), liftTrend 2.5 % step (D: measured scatter 8.2 % on Ivan's Hevy history), Fitness/Fatigue start-up bias correction (math, cite the exponential-average correction properly), cycle predictions (luteal ≈ 14 ± 2 days, fertile window 6 days).
- Guard: a test fails when a numeric constant in public/js/domain has no `@source` tag pointing to a row of the register (baseline allowed, only shrinks).
- A read-only "science reviewer" subagent in Claude Code checks every change that adds or changes a constant: source exists, level stated, test computes the expected value independently.

## 2. One function per number (contradictions found by A5)
Same value computed several ways today — each gets ONE domain function, every screen/report/connector calls it, a test asserts all callers agree on real data:
- weekly sets vs MEV/MRV: coach · stats · weekly · session-volume (+ which "week": plan week vs calendar week — needs a rule, A5 step 9)
- "is a lift rising": coach · progress list · weekly report · worker/mcp.js (A4 liftTrend is the candidate)
- e1RM: app (Epley + RIR) vs worker/mcp.js (Epley only)
- calorie floor: dayFloor/cutFloor · targetsFor · checkIn (A2 N1 fixes the main one)
- morning readiness: recoveryRead · dayReady · recoveryWeek
- sport of an activity: domain/garmin.js · worker/garmin.js · domain/sport-map.js
- body fat: ms[].fat · profile.bf · bfCombine
- week streak: screen-train · screen-profile · month
Owner: A5 (integration) with the area owners; order per claude/qa/algo-audit-integration.md fix plan.
