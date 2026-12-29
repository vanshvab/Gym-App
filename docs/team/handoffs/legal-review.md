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
