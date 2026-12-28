# Fixture: a Period Calendar (.pc) backup, made up

For the cycle-tracking import reader (`docs/team/specs/cycle-tracking.md`, 4.2).
File: `test/fixtures/made/period-calendar.pc`. The person does not exist: every date, length and note comes from the
seeded generator `scripts/make-fixture-period-calendar.js`, which reads no other file.

Format, as the app writes it: Java block-data wrapper (0x7A, 1024-byte chunks), the ZIP entry names, the `cloud.db`
schema, coded symptoms (`id:level#`), cervical fluid lists, workout JSON, a negative length where the person set none,
`create_date` 0 in old rows, empty text as `''` in old rows and NULL in new ones.

Expected (read with Python's sqlite3 on the unpacked `cloud.db`): 57 period rows, 20190510..20260421, 17 of them with a
length the person set; 19 note rows. `test/cycle-import.test.js` checks the reader against these figures and the file
against its script.
