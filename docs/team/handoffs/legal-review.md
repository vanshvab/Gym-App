# Legal review: handoff

State of 29 Dec 2026. Asked by Ivan on 28 Dec: a full review, on Fable, of the app, its policy texts and its features against
GDPR, the store rules and the laws of Norway and the EU, not limited to what he named; fix what is found.

## Done
- Read: `docs/ground-rules.md`, `docs/legal-questions.md`, `docs/legal/`, the three public pages, `worker/` headers for billing,
  consent, retention, admin, safety; `native/` manifests; the open PRs that touch privacy.
- Rules opened on the day: Apple's App Review Guidelines, Google Play's Health content and services policy, the Commission's
  pages on the CRA; news and law-firm notes for Norway's DSA and AI acts and the withdrawal function. Norway's dates for the last
  three could not be confirmed from an official page.
- Written: `docs/legal/dpia-and-record.md` (record of processing, draft impact assessment) and section 13 of
  `docs/legal-questions.md` (twelve questions and the table of store rules with their state).

## Open, by owner
- Ivan: read and sign the impact assessment; a lawyer for section 13; a business phone number for Apple's trader status; the
  yes on the wording below.
- Wording that waits for Ivan's yes (nothing of it is published): the transfer line for Cloudflare, Resend, Google and Stripe
  and four retention lines in `privacy.html` (all three languages); one sentence in `terms.html` on the automatic check of
  shared photos and words; "not for planning a pregnancy" beside "Not for contraception"; the permission texts in `Info.plist`.
- Server (tech lead): a journal of consent changes instead of only the latest answer (`worker/consent.js`); an EU jurisdiction
  for the database, if a move is practical.
- Native shell: `NSMicrophoneUsageDescription`, `RECORD_AUDIO`, a location text that names workouts and the weather.
- Pro and Max: purchase through Apple and Google before Pro is sold with a store app live; the paid part of the terms.

## Not repeated here
Gear photos to AI (memory `gear-ai-legal.md`, PR 765) and live position for family (project files `family-live-2026-12-29/`).

## Consent journal (29 Dec 2026, built, NOT in main: waits for Ivan's yes)
It keeps something new about people, so it ships only together with its sentence on the privacy page, after Ivan's yes. The
finished change with its tests is a patch in the project files, `legal-review-2026-12-29/consent-journal.patch` (`git am`). What it does:

`consents` kept only the latest answer, so an earlier yes could not be shown (GDPR Art. 7(1)). `worker/consent.js` then writes
every answer to `consent_log` as well, in the same batch: kind, yes or no, when, the wording's version. Never changed, read only
by the person (`GET /api/consents?log=1`), erased with the account. No migration: the Worker creates the table on first use.
Answers given before this ships are not in it. The privacy page already says the answer, its time and its wording version are
kept; that the earlier answers are kept too is one more clause for Ivan's yes. Tests: `test/worker-consent.test.js`.

## The database in the EU: what a move would take (nothing was changed)
Cloudflare's note of 5 Nov 2025: a D1 jurisdiction (`eu`) can be set only when a database is created, never on an existing one;
it binds where the database runs and stores data, while Workers may still reach it from anywhere. So a move means a new database:
1. `wrangler d1 create <name> --jurisdiction eu`, then the schema.
2. Stop writes (the Worker answers "back in a minute" to every write), export the old database, import it into the new one,
   compare row counts per table and a checksum of `user_state_parts`.
3. Point `database_id` in `wrangler.toml` at the new one, deploy, let writes in again. The old database stays untouched
   (ground rule 7.3) and is the way back.
What could go wrong: a write that lands during the copy is lost unless writes are really stopped; the export can hit D1's size
and time limits on the largest tables and needs splitting; the 30-day point-in-time history does not come along; a device that
pushed against the old revision numbers must not be confused (the revisions are copied, so it is not, if nothing was written in
between); the `MAPS` bucket and the Durable Object have their own location and are not moved by this. What it does not solve:
requests are still handled at Cloudflare's edge worldwide and Cloudflare stays a US company, so the transfer line on the
privacy page is needed either way. The benefit is narrower than it sounds; worth doing while the database is small, before the
store launch, on Ivan's word. Cloudflare's own page could not be opened from this session (host not allowed): read it before acting.
