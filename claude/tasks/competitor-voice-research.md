# Competitor voice-of-customer research (Ivan, 14 Dec 09:31)

"We need a chat where we analyse Reddit and Google Play / App Store reviews of competitors' apps and understand what users are missing."

Owner: new chat "🔎 Market: what users miss" (research only, no code). Output to project docs; recommendations go to the coordinator, who routes them to area owners. Builds on claude/business/plan.md (Hevy analysis).

## Scope
Apps (start here, add as found):
- Training loggers/programs: Hevy, Strong, RP Hypertrophy, Alpha Progression, Fitbod, JEFIT, Boostcamp, StrongLifts, Gymshark Training, Juggernaut AI / JuggernautAI, Dr. Muscle.
- Nutrition: MacroFactor, MyFitnessPal, Cronometer, Lose It!, Carbon Diet Coach.
- Cycle / female: Flo, Clue, Period Calendar (Simple Design), Stardust, Wild.AI.
- Endurance / data: Strava, TrainingPeaks, Garmin Connect, Whoop, Oura (only where reviews talk about strength/nutrition gaps).
Sources:
- App Store (US, UK, NO, DE) and Google Play reviews, newest first, weighted to 1–3 stars and to long reviews; note version/date.
- Reddit: r/naturalbodybuilding, r/weightroom, r/Fitness, r/bodybuilding, r/StrongerByScience, r/RPstrength, r/macrofactor, r/Hevy, r/xxfitness, r/loseit, r/AdvancedRunning (cross-training), plus "app recommendation" threads of the last 12 months.
- Optional: YouTube comments on app reviews, Trustpilot.

## Method
1. Collect ≥ 300 data points (review/comment), keep: app, source, date, rating, short paraphrase, one short quote ≤ 15 words max per source, link.
2. Code into pain themes (e.g. "no auto progression", "paywall", "sync loses data", "bad food database", "no cycle-aware training", "no deload", "can't import", "too many taps mid-set", "Apple Watch", "ads", "AI nonsense").
3. Count frequency and intensity per theme and per app; note who complains (beginner / intermediate / advanced, women, endurance athletes).
4. Map each theme to OVERHUMAN: already solved (prove with the screen) / partly / missing / out of scope.
5. Opportunities ranked by (frequency × intensity × fit with our science-first natural-lifter positioning ÷ effort).

## Deliverables (project docs)
- claude/research/voc-<date>.md: summary on one page (top 10 unmet needs with numbers), theme table, per-app notes, quotes with links, method and limits.
- claude/research/voc-<date>-backlog.md: concrete proposals for the coordinator, each: problem, evidence (counts + links), proposed feature/fix, which area owns it, rough effort, how we'd measure success.
- Also: things users LOVE in competitors that we lack (to copy the idea, never the assets/text).
- Refresh monthly (later as a scheduled task if Ivan wants).

## Rules
Facts only from sources with links; paraphrase; ≤ 1 short quote per source; no personal data of reviewers beyond their public username; no scraping against terms — use what search/web fetch can read; say where coverage is thin.
