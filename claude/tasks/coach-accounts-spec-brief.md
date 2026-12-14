# Brief: Stage 1 — coach accounts / mentoring (SPEC ONLY, no code) — PAUSED

Status 13 Dec 22:12: PAUSED. Ivan 21:59 "Ок" then "Чекаємо тоді" (then we wait) — follow the roadmap rule: stage 1 (spec included) starts only when current tasks are closed. Chat "Coach accounts spec" (Fable 5.2, https://claude.ai/chat/cbd4a7fb-2699-4589-a6ae-0e3950a46fc1) was created, read only, and replied "paused". Wake it with this brief when current tasks are closed.

## Source of requirements
docs/roadmap.md "Етап 1. Тренерські акаунти" (read it first) + decisions that touch it:
- Rule E one ecosystem (claude/decisions/2026-12-13-one-ecosystem-rule.md): coach data views read the same functions as the athlete's screens.
- Day status layer (claude/tasks/day-status-spec.md): coach sees sick/off days as context only if shared.
- Cycle / female health (claude/tasks/cycle-tracking-spec.md, female-physiology-spec.md): special-category data, a separate consent category, off by default.
- Friends/groups/referrals (claude/qa/bug-2026-12-13-crew-look-picker.md): coach–athlete link is not the friend graph; invite flow may reuse the invite-link mechanism.
- Doctor report (claude/tasks/doctor-report-spec.md): not shared with coaches.
- Business plan (claude/business/plan.md): Hevy Coach pricing as reference; coach's athletes get Pro free — open pricing question.

## Deliverable
docs/redesign/coach.md (+ a T number in docs/redesign/tasks.md, + roadmap link), docs only via ship.sh:
1. Entities and roles; permission per data category (training · volume & progress · nutrition · weight & measurements · recovery · cycle/female health · day statuses); consent records; access log.
2. Flows: invite/accept/end link; assign program (copy); plan-change proposals with athlete approval; comments/ratings; revoke immediate server-side.
3. API: /api/coach/* routes, rule 2 order, 401/403/404 matrix, rate limits; D1 tables idempotent both DBs; sync rules.
4. Coach dashboard concept (desktop + phone), rule-based signals only.
5. Legal: GDPR art. 9 consent texts (en/uk), minors, Garmin Starter third-party check, privacy page — 🛡 review.
6. Multi-sport neutral model.
7. Test plan.
8. Numbered open questions with recommendations.
Ivan approves before any code.
