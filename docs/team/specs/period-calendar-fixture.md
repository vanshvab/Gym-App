<!-- Copied from the claude.ai project doc `claude/fixtures/period-calendar-deidentified.md` on 13 Dec 2026, without its base64 block: the decoded file is in the repo. -->

# Fixture: Period Calendar (.pc) backup, de-identified (owner consent given 13 Dec 18:17 via Ivan)

For the cycle-tracking import reader (`docs/team/specs/cycle-tracking.md`, 4.2).
File: `test/fixtures/real/period-calendar-deidentified.pc`, decoded from the base64 in the project doc.
SHA-256: d208116175e264d106a6160fc365938a8eb6ee69e8adbf81c4ff506226e9b05d (3 967 bytes). Checked on decode, 13 Dec.

De-identification: every date and timestamp shifted by one secret random number of days (not recorded); free-text notes, profile name, height, neck and any e-mail in settings blanked; sexual-activity columns zeroed; uid=1; obfuscated 1.user/1.period/1.note replaced by empty lists (the same data lives in cloud.db); SQLite vacuumed so no deleted pages remain. Real structure kept: Java block-data wrapper (0x7A, 1024-byte chunks), ZIP entry names, cloud.db schema, 58 period rows, 24 note rows, coded symptoms (id:level#), cervical fluid lists, workout JSON.

Expected (independent, read with sqlite3 on the decoded cloud.db): period rows 58, period date range 20151219..20260425, note rows 24.

Verified on decode (13 Dec, Python unwrap of the block data → zipfile → sqlite3): ZIP holds 1.pill_record, 1.pillRecord, 1.pill, 1.user, 1.generation, 1.period, 1.note, cloud.db; period 58 rows, 20151219..20260425; note 24 rows; intimate, sextimes, condom, masturbate, organsm all zero; note text empty; user name empty; freelist 0.
