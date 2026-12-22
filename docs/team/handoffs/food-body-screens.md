# 🎨D Food and Body screens (zone `foodui`) — handoff

The history of this area before Claude Code is in `food-design-d.md`.



## State (22 Dec 2026) — Check-in is where the person enters figures
- Ivan, 22 Dec: «є чек-ін… що вона робить?… Чек-ін — це щось, куди ти вводиш
  дані», and «час помірятись, час зважитись, час додати фото. Їжу туди додавати не дуже логічно». He said yes to the
  pictures, and to the separate Measurements tile leaving the Today strip (the tape is inside Check-in).
- Built: `viewCheckin` / `ckDoneView` (screen-checkin.js, route `checkin`), `domain/checkin.js` (weight due 4 days
  after the last one, S212; a skip is a plain setting `ckSkipW/M/P`, so it is stamped and synced), `msDueAfter`,
  `tapeDue`, `photoDue` in screen-body.js: tape and photos on their own dates. `msDue()` — the badge, the card «Час
  замірів», the reminder — is still one round: either of the two answers it, or both put off. Flows are the old ones
  (`addBW`, `msSheet`, `bpCam`). The card, the banner and the `measure` notification open the check-in.
- `msStarted()` read weigh-ins by `d`, the state writes `date`: a person who only weighed in never got a round. Fixed.
- Tests: `test/checkin-screen.test.js`; Health order test is nine tiles; the badge test's tap opens the check-in.
- Next: the old check-in sheet moves whole to Food › Strategy as «Аналіз тижня» (second PR); the row at the foot of
  Food's Analytics waits for the slider of that block.
