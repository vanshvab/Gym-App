# Handoff — 🤖 AI-функції (AI features, weekly report, Statistics)

Updated 2026-12-07. Owner chat: 🤖 AI-функції. Read CLAUDE.md first; ship only via scripts/ship.sh.

## State (all live on overhuman.app)
- AI features: analysis explanations (domain/explain.js, ui/shell.js coachWhy), exercise swap
  (domain/swap.js, ui/screen-swap.js), block draft (domain/draft.js, ui/screen-draft.js),
  weekly report (domain/weekly.js, ui/screen-weekly.js, worker/ai-coach.js) — all on the kit, text by key.
- Weekly report: weight/pace vs phase band, food (with "records on N of M days" when too few),
  volume vs MEV/MRV, lifts, recovery, photos, grouped decisions with Apply/Undo, week switcher,
  Friday push (worker runWeekly, push kind 'weekly'), radar card (ui/radar.js — 🧩's, used here).
- Statistics screen (Progress → Statistics, 853c5b1): period summary, muscles by day, sets per
  muscle over time, notes + "About this chart". Domain: domain/stats.js; UI: ui/screen-stats.js.
- Row 81 (AI limits, Ivan 7 Dec): shipped d448cac (v267), live — see below.

## AI limits (row 81) — how it works now
- worker/index.js: aiReserve → aiRoom (strong allowance + breaker) → aiGuardRoom (🛡's worker/ai-guard.js:
  AI_BURST_MIN=10/min, AI_BURST_HOUR=120/h, AI_USER_SHARE=¼ of AI_DAY_USD per account).
- Light models (Haiku, DeepSeek) no daily quota; strong (Sonnet/Opus/Mythos/Fable by name, aiTier)
  AI_STRONG_DAY=30/day. AI_DAY_USD=2 = signal: guard's aiBudgetWatch letters at 50/80/100 % to
  ALERT_EMAIL (owner_alerts), people still served; only AI_DAY_USD_MAX=25 refuses (breaker + letter).
- Refusal = {off,reason:'limit',limit:'burst'|'share'|'strong'|'breaker',retry ms}.
- Client: data/ai-limit.js aiLimitText(r) → "Try again in 5 minutes / at 14:30 / tomorrow at 09:10".
  Used by weekly, swap, draft, explain, import-ai (⌚), food label (🍽), body-fat photo (📸).
- Vars in BOTH wrangler envs; schema.sql has ai_calls.tier. AI_USER_DAY/MONTH are gone.

## Open / next
- Nothing assigned. Ideas only if asked: share card for Statistics is 🧩's (do not duplicate).
- V1 (audit): numbers in Analysis texts use a dot — coachN() in domain/coach.js; AI number
  validation (aiGivenNumbers, explainInvented) parses them, so change together with 🌐.
- Body map appears both on Progress (volume card) and Statistics — decide with Progress owner.

## Pitfalls
- iOS Safari has no scroll anchoring: a whole-screen render() for a switch jumps the page.
  Use kit uiRedraw(id,html) + uiKeep(el,fn); uiChips passes the chip as 2nd arg. test/no-jump.test.js.
- "A reading does not write": gymState/draftState return defaults; writers attach (gymEdit/draftEdit).
- strings.test needs literal keys in code (map objects like SWAP_WHY_KEY, STATS_PER_KEY).
- gender.test flags words ending like past tense ("розрив", "тренував") — rephrase.
- Tests touching "this week" must pass any weekday (run-tests.js --weekdays).
- Playwright page.tap() scrolls the target first — use touchscreen.tap at coordinates for position tests.
- a11y-lint skips SVG text: chart labels are checked in the weekly e2e (radar names ≥12/11 px).
- ship.sh: on "commit stays local" → git reset --soft HEAD~1 && git reset, fix, re-run.

## Key files
worker/index.js (aiAsk, aiAskImage, aiRoom, aiGuardRoom, aiReserve), worker/ai-guard.js (🛡), worker/ai-coach.js,
worker/body-ai.js (📸), public/js/data/ai-coach.js, data/ai-limit.js, data/strings/{ai,weekly,stats}.js,
domain/{weekly,stats,swap,draft,explain}.js, ui/screen-{weekly,stats,swap,draft}.js,
tests: weekly, stats, swap, draft, worker-ai, ai-limit, no-jump, screen-explain.

## Agreements with other chats
- 🧩: radar card (ui/radar.js) and the Statistics share card are theirs; shared API for their
  monthly report: statsRange/statsTotals/statsSummary/statsDelta, statsPeriodChips/statsSummaryTiles,
  kit uiTiles.
- 🔔: weekly push kind 'weekly' lives in worker/ai-coach.js — add to their mute list.
- 🍽/📸/⌚: their screens call aiLimitText for AI ceilings; their tests were moved to the new shape.
- 🛡: ai-guard.js is theirs (abuse layer); I changed only the budget wording + its test (signal,
  not refusal). Worst case per stolen session = ¼ of $2/day; global breaker $25/day.
