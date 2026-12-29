-- OVERHUMAN — D1 schema

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  handle      TEXT UNIQUE NOT NULL,
  name        TEXT,
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER
);

-- One row per login attempt. The emailed link carries token_hash's token and
-- only ever renders a page; signing in needs the code, posted explicitly.
CREATE TABLE IF NOT EXISTS login_codes (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  code        TEXT NOT NULL DEFAULT '',  -- legacy: always '' now; only code_hash is kept
  code_hash   TEXT,               -- sha256('login:' + id + ':' + code)
  token_hash  TEXT NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_codes_email ON login_codes(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_codes_token ON login_codes(token_hash);

-- Calls per network and bucket (sign-in, Hevy, USDA, research), for the rate
-- limits. k = sha256(bucket + ':' + address): never the address itself. Each
-- row expires at `until` and the nightly sweep deletes it.
CREATE TABLE IF NOT EXISTS rate_hits (k TEXT NOT NULL, at INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_rate_hits ON rate_hits(k, at);

-- One row per letter sent to the owner (worker/ai-guard.js): key and UTC day, so each alert goes once a day.
CREATE TABLE IF NOT EXISTS owner_alerts (k TEXT PRIMARY KEY, at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS workouts (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  date         TEXT NOT NULL,
  title        TEXT,
  meso         TEXT,
  week         INTEGER,
  duration_min INTEGER,
  volume_kg    REAL,
  sets         INTEGER,
  payload      TEXT NOT NULL,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workouts_user ON workouts(user_id, date DESC);

-- Symmetric: an accepted friendship is two rows.
CREATE TABLE IF NOT EXISTS friends (
  user_id      TEXT NOT NULL,
  friend_id    TEXT NOT NULL,
  status       TEXT NOT NULL,          -- 'pending' | 'accepted'
  requested_by TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);

CREATE TABLE IF NOT EXISTS likes (
  workout_id TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (workout_id, user_id)
);

-- A word under someone's workout. Created with the rest of this file; a
-- database made before it existed gets it by applying this file again (every
-- statement is IF NOT EXISTS). The Worker's on-first-use copy, feedTables, was
-- never called and was removed in D2.
CREATE TABLE IF NOT EXISTS comments (
  id         TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_w ON comments(workout_id, created_at);

-- One picture per workout, the shrunk JPEG as a data URL. In D1 rather than
-- object storage because a feed of a few friends is a few megabytes a year
-- and object storage is one more thing to set up, one more thing to pay for
-- and one more place for a file to be left behind when a workout is deleted.
-- It is read by its own request, never in the feed query: the list must stay
-- light when nobody scrolls far enough to see the pictures.
CREATE TABLE IF NOT EXISTS workout_photos (
  workout_id TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  data       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  from_id    TEXT NOT NULL,
  to_id      TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read_at    INTEGER,
  -- the message this one answers, in the same thread (worker/messages.js)
  reply_to   TEXT,
  -- when the author last changed the words (within EDIT_WINDOW of sending)
  edited_at  INTEGER,
  -- taken back by the author: the words are wiped and the row stays so a reply to it can say so
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_msg_from ON messages(from_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_msg_to   ON messages(to_id, created_at DESC);
-- One reaction per person per message (worker/reactions.js). Taken back = emoji ''
-- with a newer `at`, never a DELETE: the later decision wins on every phone.
CREATE TABLE IF NOT EXISTS reactions (
  message_id TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  emoji      TEXT NOT NULL,
  at         INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

-- A session two or more people agree to train at a set time.
CREATE TABLE IF NOT EXISTS invites (
  id           TEXT PRIMARY KEY,
  host_id      TEXT NOT NULL,
  starts_at    INTEGER NOT NULL,
  place        TEXT,
  note         TEXT,
  created_at   INTEGER NOT NULL,
  cancelled_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_invites_host ON invites(host_id, starts_at);

CREATE TABLE IF NOT EXISTS invite_guests (
  invite_id    TEXT NOT NULL,
  user_id      TEXT NOT NULL,
  status       TEXT NOT NULL,          -- 'pending' | 'going' | 'declined'
  responded_at INTEGER,
  PRIMARY KEY (invite_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_guests_user ON invite_guests(user_id, status);

-- One row per call a signed-in user makes to a route that spends a paid key.
-- Counted per hour to cap what one session can burn (SECURITY.md).
-- One row per question put to a model. It is the ledger the ceilings are
-- counted from, so it carries what a ceiling needs: who asked, when, which
-- provider and model answered, how many tokens each way, and what that is
-- worth in dollars. The Worker adds the later columns to an older database
-- on first use (aiTables in worker/index.js), so no migration is run by hand.
CREATE TABLE IF NOT EXISTS ai_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  provider TEXT,
  model TEXT,
  tok_in INTEGER,
  tok_out INTEGER,
  usd REAL,
  -- 'strong' (Sonnet, Opus and up: a generous allowance a day) or 'light'
  -- (Haiku: none) — worker/index.js aiTier
  tier TEXT,
  -- the job a call belongs to (one PDF import read in parts): the per-minute
  -- guard counts a job once — worker/ai-guard.js aiGuard
  job TEXT,
  -- 1 when the account was younger than AI_NEW_DAYS at the moment of the call
  -- and 0 when older: written at reservation (worker/index.js aiReserve). The
  -- breaker and the new-account pools read it: a row keeps its side when the
  -- account is erased and user_id becomes 'erased'. NULL on rows from before
  -- it: those are read by joining users as before. (No comma in this comment:
  -- SQLite 3.51 cuts a dropped last column at the last comma before it.)
  fresh INTEGER,
  -- whose bill the call is on ('claude' or 'openai') from the reservation on: the
  -- account's month is counted per provider (worker/ai-guard.js aiSeat). NULL on
  -- rows from before it: Claude.
  vendor TEXT
);
CREATE INDEX IF NOT EXISTS idx_ai_calls_user ON ai_calls(user_id, created_at);
-- the whole app's spending for a day is a scan over time alone
CREATE INDEX IF NOT EXISTS idx_ai_calls_at ON ai_calls(created_at);

-- The same question, asked twice, is answered once: a screenshot re-imported
-- or a file header mapped again costs nothing the second time. Keyed by the
-- SHA-256 of what was asked about, and read before any ceiling is checked,
-- because a cached answer spends nothing.
CREATE TABLE IF NOT EXISTS ai_cache (
  hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- The week in review: one generation per person per week. The first answer
-- that passed its checks is kept and handed back for that week, free. The
-- Worker also creates these on first use (weeklyTables in worker/ai-coach.js).
CREATE TABLE IF NOT EXISTS ai_weekly (
  user_id TEXT NOT NULL,
  week TEXT NOT NULL,
  lang TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, week)
);
-- When each person wants the weekly report: weekday (0 Monday … 6 Sunday),
-- hour and time zone. The newer choice wins (at). Friday 18:00 without a row.
CREATE TABLE IF NOT EXISTS weekly_prefs (
  user_id TEXT PRIMARY KEY,
  dow INTEGER NOT NULL,
  hour INTEGER NOT NULL,
  tz TEXT NOT NULL,
  at INTEGER NOT NULL
);
-- Who has been told "your week in review is ready", so the Sunday push goes
-- out once even though the cron runs every 15 minutes.
CREATE TABLE IF NOT EXISTS weekly_push (
  user_id TEXT NOT NULL,
  week TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, week)
);

-- The account's own data: one snapshot of the app's state per account, so a
-- second device starts where the first one is. The Worker also creates these
-- on first use (stateTables in worker/index.js). Parts, because a D1 row holds
-- at most 2 MB. Cycle and wellbeing records are never part of it.
CREATE TABLE IF NOT EXISTS user_state (
  user_id     TEXT PRIMARY KEY,
  rev         INTEGER NOT NULL,
  enc         TEXT NOT NULL,          -- 'gzip64' | 'json'
  parts       INTEGER NOT NULL,
  bytes       INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_state_parts (
  user_id     TEXT NOT NULL,
  part        INTEGER NOT NULL,
  data        TEXT NOT NULL,
  PRIMARY KEY (user_id, part)
);
-- Which revisions have been claimed. Checking the revision and writing it are
-- two round trips, so two devices pushing together both passed the check and
-- the second quietly replaced the first. Claiming is a primary key: the second
-- claim raises, D1 rolls that batch back whole, and the device gets the 409 it
-- already knows how to merge from. Only the newest row per person is kept.
CREATE TABLE IF NOT EXISTS user_state_rev (
  user_id     TEXT NOT NULL,
  rev         INTEGER NOT NULL,
  at          INTEGER NOT NULL,
  PRIMARY KEY (user_id, rev)
);


-- Signing in with a provider. Created by the Worker on first use too, so no
-- deploy needs a manual migration; they are written down here as well.
CREATE TABLE IF NOT EXISTS identities (
  provider   TEXT NOT NULL,       -- 'google' | 'apple'
  subject    TEXT NOT NULL,       -- the provider's own stable id for the person
  user_id    TEXT NOT NULL,
  email      TEXT,                -- what it was at the time, to show which account is linked
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS idx_identities_user ON identities(user_id);

-- Sign in with Apple (worker/apple.js): the refresh token that takes the app's
-- access back at Apple when the account is deleted, sealed. A deleted account's
-- row loses the person and waits, at most 30 days, for Apple's answer.
CREATE TABLE IF NOT EXISTS apple_tokens (
  id         TEXT PRIMARY KEY,
  user_id    TEXT,
  subject    TEXT,
  client     TEXT NOT NULL,       -- the bundle id or the Services ID it was given to: it is taken back by the same
  refresh    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  gone_at    INTEGER
);
CREATE INDEX IF NOT EXISTS idx_apple_tokens_user ON apple_tokens(user_id);

-- One row per trip to the provider: the PKCE verifier, which never leaves
-- the server, and the state, which proves the browser coming back is the
-- one that left. Single use, ten minutes.
CREATE TABLE IF NOT EXISTS oauth_flow (
  state      TEXT PRIMARY KEY,
  provider   TEXT NOT NULL,
  verifier   TEXT NOT NULL,
  origin     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER,
  ask        INTEGER      -- 1: the app can ask "do you already have an account?"
);

-- The one-time code the browser carries home. It holds a user id and no
-- token: the session is minted only when the app redeems it over a POST.
CREATE TABLE IF NOT EXISTS oauth_exchange (
  code_hash  TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER,
  via        TEXT,        -- 'google' or 'apple': whose sign-in it was
  photo      TEXT         -- where Google keeps the picture, forgotten once it is asked for
);

-- Google or Apple proved an address that no account here has. Kept until the
-- person says whether they already have an account, half an hour at most; the
-- key to it is in that browser's cookie, here only its hash. Taken once.
CREATE TABLE IF NOT EXISTS oauth_new (
  id         TEXT PRIMARY KEY,
  provider   TEXT NOT NULL,
  subject    TEXT NOT NULL,
  email      TEXT NOT NULL,
  name       TEXT,
  photo      TEXT,
  expires_at INTEGER NOT NULL
);

-- Web Push, reminders and plans (worker/push.js). push.js also creates these
-- on first use, so a database made from an older copy of this file keeps working.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL,
  auth TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id);
CREATE TABLE IF NOT EXISTS push_vapid (id INTEGER PRIMARY KEY, jwk TEXT NOT NULL, pub TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_prefs (user_id TEXT PRIMARY KEY, lang TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_settings (
  user_id TEXT PRIMARY KEY, off TEXT NOT NULL DEFAULT '[]', q_on INTEGER NOT NULL DEFAULT 0,
  q_from INTEGER NOT NULL DEFAULT 22, q_to INTEGER NOT NULL DEFAULT 8, tz TEXT NOT NULL DEFAULT 'UTC');
CREATE TABLE IF NOT EXISTS reminders (
  user_id TEXT NOT NULL, kind TEXT NOT NULL, on_ INTEGER NOT NULL, due TEXT NOT NULL,
  hour INTEGER NOT NULL, tz TEXT NOT NULL, sends INTEGER NOT NULL DEFAULT 0, last_sent INTEGER,
  PRIMARY KEY (user_id, kind));
CREATE TABLE IF NOT EXISTS supp_plans (
  user_id TEXT PRIMARY KEY, on_ INTEGER NOT NULL, tz TEXT NOT NULL, items TEXT NOT NULL, sent TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS plans (
  user_id TEXT NOT NULL, kind TEXT NOT NULL, on_ INTEGER NOT NULL, tz TEXT NOT NULL, items TEXT NOT NULL,
  sent TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (user_id, kind));
-- A week's plan a person lets friends see (worker/compete.js), only with consent 'plan'.
CREATE TABLE IF NOT EXISTS compete_plan (
  user_id TEXT NOT NULL, week TEXT NOT NULL, sets INTEGER NOT NULL, sessions INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (user_id, week));
-- A family and its one shopping list (worker/family.js): who is in it (five at most), who runs it, invitations
-- (a friend, or a link for one person, 7 days), the lines with who put them on and who has them in the bag, and
-- what changed, 30 days. Never a diary, a weight or a workout. Created by the Worker on first use too.
CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS family_members (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, joined_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_family_members_f ON family_members(family_id);
CREATE TABLE IF NOT EXISTS family_invites (id TEXT PRIMARY KEY, family_id TEXT NOT NULL, from_id TEXT NOT NULL,
  to_id TEXT, token_hash TEXT, state TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, answered_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_family_invites_to ON family_invites(to_id, state);
CREATE INDEX IF NOT EXISTS idx_family_invites_f ON family_invites(family_id, state);
CREATE TABLE IF NOT EXISTS family_items (family_id TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, gm TEXT NOT NULL DEFAULT '{}',
  n INTEGER NOT NULL DEFAULT 0, on_ INTEGER NOT NULL, got INTEGER NOT NULL DEFAULT 0, by_id TEXT NOT NULL, got_by TEXT, also TEXT,
  got_at INTEGER, at INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (family_id, id));
CREATE TABLE IF NOT EXISTS family_log (family_id TEXT NOT NULL, at INTEGER NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL,
  item_id TEXT, name TEXT, g REAL);
CREATE INDEX IF NOT EXISTS idx_family_log_f ON family_log(family_id, at);
-- Where a person is now, for the members of their family they picked, Start to Finish of one recorded workout only
-- (worker/live.js; off until Ivan's yes). Places deleted at Finish or Stop; with neither, 72 h after the last signal.
CREATE TABLE IF NOT EXISTS family_live (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, to_ids TEXT NOT NULL,
  sport TEXT NOT NULL, started_at INTEGER NOT NULL, at INTEGER NOT NULL, km REAL NOT NULL DEFAULT 0, s INTEGER NOT NULL DEFAULT 0,
  pts TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'live', ended_at INTEGER, off INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_family_live_f ON family_live(family_id);
-- Relatives without the app (worker/live.js): the addresses a person typed (five at most), the links of the letters (only
-- their hash, until Finish or 24 h), and who asked for no more letters from whom (only the address's hash).
CREATE TABLE IF NOT EXISTS live_contacts (user_id TEXT NOT NULL, id TEXT NOT NULL, email TEXT NOT NULL,
  created_at INTEGER NOT NULL, ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, id));
-- One stable stop key per address and sender, kept past a removal so an old letter still stops; when this sender last asked.
CREATE TABLE IF NOT EXISTS live_mail (email_hash TEXT NOT NULL, from_id TEXT NOT NULL, out_key TEXT NOT NULL UNIQUE,
  asked_at INTEGER, yes_hash TEXT, PRIMARY KEY (email_hash, from_id));
-- Whom a person shows it to (worker/live.js live/picks): family handles and contact ids, so the phone keeps no list.
CREATE TABLE IF NOT EXISTS live_picks (user_id TEXT PRIMARY KEY, to_h TEXT NOT NULL DEFAULT '[]', mail_ids TEXT NOT NULL DEFAULT '[]', at INTEGER NOT NULL);
-- Letters to one address today, from all senders together (twelve at most); yesterday's rows are swept.
CREATE TABLE IF NOT EXISTS live_mail_day (email_hash TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS live_links (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, contact_id TEXT NOT NULL,
  email_hash TEXT NOT NULL, started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_live_links_u ON live_links(user_id);
CREATE TABLE IF NOT EXISTS live_optout (email_hash TEXT NOT NULL, from_id TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (email_hash, from_id));
CREATE TABLE IF NOT EXISTS invite_reminded (invite_id TEXT PRIMARY KEY, at INTEGER NOT NULL);

-- Pooled, anonymous research (worker/research.js); also created on first use.
CREATE TABLE IF NOT EXISTS research (
  cid TEXT NOT NULL, key TEXT NOT NULL, label TEXT NOT NULL, metrics TEXT NOT NULL,
  updated_at INTEGER NOT NULL, PRIMARY KEY (cid, key));
CREATE INDEX IF NOT EXISTS idx_research_key ON research(key);

-- Profile photos friends see: one 256 px JPEG per person, checked from its bytes (worker/avatar.js).
CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, data BLOB NOT NULL, v INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS avatar_hits (user_id TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_avatar_hits ON avatar_hits(user_id, at);

-- The 18+ check of every photo others can see (worker/moderation.js). A photo
-- waits here, unpublished, until it has a verdict: allowed ones are copied to
-- avatars / workout_photos and their bytes dropped from here; blocked ones keep
-- no bytes; held ones keep them for the owner to look at. One row per place a
-- photo can be (kind, ref): a newer upload replaces the older one waiting.
CREATE TABLE IF NOT EXISTS photo_mod (
  kind       TEXT NOT NULL,          -- 'avatar' (ref = user id) | 'workout' (ref = workout id)
  ref        TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  sha        TEXT NOT NULL,          -- SHA-256 of the JPEG's bytes
  data       TEXT,                   -- base64, only while it waits
  status     TEXT NOT NULL,          -- 'pending' | 'ok' | 'held' | 'blocked'
  category   TEXT,                   -- none | fitness_skin | nudity | sexual | sexual_minor | owner
  why        TEXT,                   -- why it is held: unsure, mixed, down, unset, limit, refused, shape, …
  at         INTEGER NOT NULL,
  decided_at INTEGER,
  PRIMARY KEY (kind, ref)
);
CREATE INDEX IF NOT EXISTS idx_photo_mod_status ON photo_mod(status, at);
CREATE INDEX IF NOT EXISTS idx_photo_mod_user ON photo_mod(user_id);

-- What the person agreed to (worker/consent.js): the account keeping a copy
-- of their data ('sync') and AI features ('ai'). The decision, when, and the
-- version of the wording shown. Created by the Worker if missing.
CREATE TABLE IF NOT EXISTS consents (
  user_id  TEXT NOT NULL,
  kind     TEXT NOT NULL,
  granted  INTEGER NOT NULL,
  at       INTEGER NOT NULL,
  v        TEXT NOT NULL,
  PRIMARY KEY (user_id, kind)
);

-- The account's age (worker/age.js; the app is 18+). `decl` is the answer of
-- before 28 Dec 2026: 1 = "I am 16 or over", 0 = "I am under 16"; the date of birth decides.
-- A date under 18 is never moved older by the client. Created by the Worker.
CREATE TABLE IF NOT EXISTS account_age (
  user_id  TEXT PRIMARY KEY,
  decl     INTEGER NOT NULL,
  born     INTEGER,
  bday     TEXT,
  at       INTEGER NOT NULL,
  store    TEXT                       -- what the phone's own store says: 'under' | 'minor' | 'adult' (worker/age.js); no range, no date
);

-- AI calls for accounts not known to be 18 (worker/age.js): who, which
-- feature, when and a code ('call', 'signal', 'screened'). Never a prompt, a
-- reply or anything typed. Kept 90 days.
CREATE TABLE IF NOT EXISTS ai_minor_log (
  user_id  TEXT NOT NULL,
  kind     TEXT NOT NULL,
  code     TEXT NOT NULL,
  at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_minor_log_at ON ai_minor_log(at);

-- Blocking and reporting between people (worker/safety.js; App Store 1.2).
-- A block is one row per direction it was made in; either row keeps the two
-- apart. A report keeps a copy of what was reported (`content`), so the owner
-- can judge it even after it is gone. Created by the Worker if missing.
CREATE TABLE IF NOT EXISTS blocks (
  user_id    TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_blocks_b ON blocks(blocked_id);
CREATE TABLE IF NOT EXISTS reports (
  id             TEXT PRIMARY KEY,
  reporter_id    TEXT NOT NULL,
  kind           TEXT NOT NULL,          -- 'comment' | 'message' | 'workout' | 'user'
  target_id      TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  reason         TEXT NOT NULL,
  content        TEXT,
  status         TEXT NOT NULL DEFAULT 'open',
  created_at     INTEGER NOT NULL,
  resolved_at    INTEGER,
  action         TEXT,
  UNIQUE (reporter_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS idx_reports_open ON reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(kind, target_id);
-- Moderation (worker/safety.js, public/js/domain/moderation.js; DSA Art. 16-17).
-- A hold: what enough different people reported, hidden from everyone but its
-- author until the owner decides. A decision about a person (hold, remove,
-- warn, suspend, ban), stamped with its rule, read by that person as a notice.
CREATE TABLE IF NOT EXISTS mod_holds (
  kind           TEXT NOT NULL,
  target_id      TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_at     INTEGER NOT NULL,
  PRIMARY KEY (kind, target_id)
);
CREATE TABLE IF NOT EXISTS mod_actions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,                -- whom the decision is about
  action     TEXT NOT NULL,                -- 'hold' | 'remove' | 'warn' | 'suspend' | 'ban'
  reason     TEXT NOT NULL,                -- the rule (MOD_REASONS)
  kind       TEXT,
  target_id  TEXT,
  content    TEXT,                         -- their own comment or workout title, nothing else
  created_at INTEGER NOT NULL,
  until      INTEGER,                      -- a suspension's end
  seen_at    INTEGER
);
CREATE INDEX IF NOT EXISTS idx_mod_actions_user ON mod_actions(user_id, created_at);
-- "Not interested" in a post and muting a person's posts (worker/safety.js):
-- left out of this person's own feed on every device; nobody else is affected.
CREATE TABLE IF NOT EXISTS feed_hides (
  user_id        TEXT NOT NULL,
  kind           TEXT NOT NULL,            -- 'workout' | 'user'
  target_id      TEXT NOT NULL,            -- the workout's id, or the muted person's user id
  target_user_id TEXT NOT NULL,            -- whose it is: goes with their account
  at             INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS idx_feed_hides_target ON feed_hides(target_user_id);

-- Deleting an account (worker/account.js): the emailed confirmation code, as a
-- hash, one per person, for 10 minutes. Created by the Worker if missing.
CREATE TABLE IF NOT EXISTS account_erase (
  user_id TEXT PRIMARY KEY, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);

-- ---------- Garmin Connect (worker/garmin.js, docs/GARMIN.md) ----------
-- One connection per person. Starter Access (OAuth2 PKCE, Garmin pushes to
-- the webhooks). Tokens are sealed with AES-GCM (GARMIN_TOKEN_KEY) and never
-- leave the Worker. status 'active' is what counts against the Starter cap.
CREATE TABLE IF NOT EXISTS garmin_connections (
  user_id        TEXT PRIMARY KEY,
  garmin_user_id TEXT NOT NULL,
  status         TEXT NOT NULL,            -- 'active' | 'revoked'
  access_enc     TEXT,
  refresh_enc    TEXT,
  access_exp     INTEGER,
  refresh_exp    INTEGER,
  permissions    TEXT,                     -- JSON list, as Garmin last reported it
  device_name    TEXT,                     -- the last device seen in a push
  last_push_at   INTEGER,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_garmin_conn_gid ON garmin_connections(garmin_user_id, status);
CREATE INDEX IF NOT EXISTS idx_garmin_conn_status ON garmin_connections(status);
-- A trip to Garmin's consent page: state and PKCE verifier, ten minutes.
CREATE TABLE IF NOT EXISTS garmin_oauth_flow (
  state      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  verifier   TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);
-- Every pushed summary, once: the same summary sent twice is one row
-- (garmin user, kind, summary id, hash of the payload). The payload is kept
-- only until it is processed.
CREATE TABLE IF NOT EXISTS garmin_events (
  id             TEXT PRIMARY KEY,
  garmin_user_id TEXT NOT NULL,
  user_id        TEXT,
  kind           TEXT NOT NULL,
  ext_id         TEXT NOT NULL,
  payload_hash   TEXT NOT NULL,
  payload        TEXT,
  received_at    INTEGER NOT NULL,
  processed_at   INTEGER,
  attempts       INTEGER NOT NULL DEFAULT 0,
  error          TEXT,
  UNIQUE (garmin_user_id, kind, ext_id, payload_hash)
);
CREATE INDEX IF NOT EXISTS idx_garmin_events_todo ON garmin_events(processed_at, received_at);
-- What the app reads: normalized activities and days, by source.
CREATE TABLE IF NOT EXISTS garmin_records (
  user_id     TEXT NOT NULL,
  source_type TEXT NOT NULL,                -- 'garmin_starter' | 'garmin_personal'
  kind        TEXT NOT NULL,                -- 'activity' | 'daily' | 'sleep' | 'hrv' | 'stress'
  ext_id      TEXT NOT NULL,
  date        TEXT,
  device_name TEXT,
  data        TEXT NOT NULL,                -- JSON, the app's own field names; a 'stress' row may also hold bbm, the day's Body Battery curve, server-only (garminData strips it)
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, source_type, kind, ext_id)
);
CREATE INDEX IF NOT EXISTS idx_garmin_records_since ON garmin_records(user_id, updated_at);
-- Waiting for a Starter slot. invited_at: a slot was offered (held 48 h).
CREATE TABLE IF NOT EXISTS garmin_waitlist (
  user_id    TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  invited_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_garmin_wait_order ON garmin_waitlist(invited_at, created_at);
-- When Garmin data of a kind was last removed for a person (a permission taken
-- back, Disconnect, deregistration): each phone removes its own copy then.
CREATE TABLE IF NOT EXISTS garmin_purges (
  user_id     TEXT PRIMARY KEY,
  activity_at INTEGER,
  health_at   INTEGER
);
-- The owner's own pushes, de-identified, only while GARMIN_CAPTURE=1: at most
-- 60, 14 days, to replace the invented payloads in the tests.
CREATE TABLE IF NOT EXISTS garmin_capture (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  kind       TEXT NOT NULL,
  payload    TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_garmin_capture_user ON garmin_capture(user_id, created_at);
-- Planned workouts on their way to Garmin Connect (worker/garmin-plan.js): want 'set' | 'gone', state 'todo' | 'ok' |
-- 'bad'; workout_id and schedule_id are Garmin's own numbers. Empty while GARMIN_TRAINING_ON is off.
CREATE TABLE IF NOT EXISTS garmin_workouts (
  user_id     TEXT NOT NULL,
  key         TEXT NOT NULL,
  date        TEXT,
  sport       TEXT,
  body        TEXT NOT NULL,
  sig         TEXT NOT NULL,
  want        TEXT NOT NULL,
  state       TEXT NOT NULL,
  workout_id  TEXT,
  schedule_id TEXT,
  tries       INTEGER NOT NULL DEFAULT 0,
  next_at     INTEGER NOT NULL DEFAULT 0,
  busy_until  INTEGER NOT NULL DEFAULT 0,
  hold_until  INTEGER NOT NULL DEFAULT 0,   -- Garmin asked this account to wait
  asked       INTEGER NOT NULL DEFAULT 0,   -- a new workout was sent and its number is not known yet
  error       TEXT,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE INDEX IF NOT EXISTS idx_garmin_workouts_todo ON garmin_workouts(state, next_at);
-- The owner's Personal API key (GARMIN_OWNER_EMAIL only): sealed key, the
-- 24-hour access token it was exchanged for, and the pull's back-off.
CREATE TABLE IF NOT EXISTS garmin_personal (
  user_id       TEXT PRIMARY KEY,
  key_enc       TEXT NOT NULL,
  access_enc    TEXT,
  access_exp    INTEGER,
  last_pull_at  INTEGER,
  backoff_until INTEGER,
  fails         INTEGER NOT NULL DEFAULT 0,
  last_error    TEXT,
  updated_at    INTEGER NOT NULL
);

-- The Claude connector (worker/mcp.js, docs/CLAUDE-CONNECTOR.md). Claude
-- registers itself as an OAuth client, the person allows it in the app, and
-- Claude reads that account's synced data, read only. Tokens are stored only
-- as SHA-256. Created by the Worker on first use too.
CREATE TABLE IF NOT EXISTS mcp_clients (client_id TEXT PRIMARY KEY, name TEXT, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mcp_requests (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, state TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, user_id TEXT, code_hash TEXT UNIQUE, code_exp INTEGER, used_at INTEGER, can_write INTEGER, terms INTEGER, can_cycle INTEGER);
CREATE TABLE IF NOT EXISTS mcp_grants (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, client_id TEXT NOT NULL, client_name TEXT, created_at INTEGER NOT NULL, last_used_at INTEGER, revoked_at INTEGER, can_write INTEGER, terms INTEGER, can_cycle INTEGER);
CREATE INDEX IF NOT EXISTS idx_mcp_grants_user ON mcp_grants(user_id, revoked_at);
CREATE TABLE IF NOT EXISTS mcp_tokens (hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_mcp_tokens_grant ON mcp_tokens(grant_id);
CREATE TABLE IF NOT EXISTS mcp_changes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, grant_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT, status TEXT NOT NULL, created_at INTEGER NOT NULL, done_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_mcp_changes_user ON mcp_changes(user_id, status);
CREATE TABLE IF NOT EXISTS mcp_advice (user_id TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL);

-- Invite links (worker/invite.js): one live token per person; revoking stamps revoked_at and issues a new one.
CREATE TABLE IF NOT EXISTS invite_links (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, revoked_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_invite_links_user ON invite_links(user_id, revoked_at);
-- Who brought whom: written once for a new account, never changed (referral rewards read it later).
CREATE TABLE IF NOT EXISTS invite_attr (user_id TEXT PRIMARY KEY, invited_by TEXT NOT NULL, token TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_invite_attr_by ON invite_attr(invited_by, at);
-- Per-person limits for social calls (accepting invites, nickname lookups).
CREATE TABLE IF NOT EXISTS social_hits (user_id TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_social_hits ON social_hits(user_id, kind, at);

-- Following (worker/social.js): one row per follower and person followed.
-- status 'accepted' shows the person's workouts in the follower's feed;
-- 'pending' is a request the person followed has not answered yet.
CREATE TABLE IF NOT EXISTS follows (
  follower_id TEXT NOT NULL,
  followee_id TEXT NOT NULL,
  status      TEXT NOT NULL,          -- 'pending' | 'accepted'
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (follower_id, followee_id)
);
CREATE INDEX IF NOT EXISTS idx_follows_followee ON follows(followee_id, status);
-- Who sees a person's workouts (vis 'all' | 'approve', vis_at when they chose it)
-- and the city they can be found in by people of the same city: a city id from
-- the app's city list, only while they show it, never coordinates. No row: the
-- person has not answered yet, and is treated as 'approve' and never listed.
-- teen_open: an account not known to be 18+ chose to appear in Active athletes
-- (off unless it says so; it is never in the same-city list).
CREATE TABLE IF NOT EXISTS social_prefs (
  user_id   TEXT PRIMARY KEY,
  vis       TEXT NOT NULL,
  vis_at    INTEGER NOT NULL,
  city_id   INTEGER,
  teen_open INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_social_prefs_city ON social_prefs(city_id);
-- Who may write to whom (worker/social.js): the asker follows the owner, the owner
-- says yes (status 'ok') or no ('no'), a decision with `at`, the newer one winning;
-- 'pending' until answered. Friends need no row. A yes taken back stops new messages.
CREATE TABLE IF NOT EXISTS chat_perms (
  asker_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  status   TEXT NOT NULL,
  at       INTEGER NOT NULL,
  PRIMARY KEY (asker_id, owner_id)
);
CREATE INDEX IF NOT EXISTS idx_chat_perms_owner ON chat_perms(owner_id, status);

-- Shared corrections of a product's numbers (worker/food-fix.js; rules in
-- public/js/domain/food-crowd.js). Nothing here names a person: `tok` is an
-- HMAC of account and product under a Worker secret, deleted when the value is
-- decided, after 90 days, or when the account is erased; `day` is a date only.
CREATE TABLE IF NOT EXISTS food_fix_pending (
  product   TEXT NOT NULL,
  nutrient  TEXT NOT NULL,
  value     REAL NOT NULL,
  tok       TEXT NOT NULL,
  day       TEXT NOT NULL,
  PRIMARY KEY (product, nutrient, tok)
);
CREATE TABLE IF NOT EXISTS food_fix_shared (
  product   TEXT NOT NULL,
  nutrient  TEXT NOT NULL,
  value     REAL NOT NULL,
  n         INTEGER NOT NULL,
  day       TEXT NOT NULL,
  PRIMARY KEY (product, nutrient)
);

-- The owner's admin panel (worker/admin.js, docs/team/specs/admin-panel.md): one
-- row each time the owner opens a section or someone's data, written BEFORE the
-- answer (no row, no data). Repeats within 15 minutes raise n. Append-only: kept
-- 12 months (worker/retention.js); on erasure target_id becomes 'erased' and the
-- note goes (worker/account.js). scope: 'aggregate' | 'account' | 'health' |
-- 'health:session:<id>' | 'export'; reason for health and export: 'request' | 'legal'.
CREATE TABLE IF NOT EXISTS admin_access (
  id         TEXT PRIMARY KEY,
  at         INTEGER NOT NULL,
  actor_id   TEXT NOT NULL,
  route      TEXT NOT NULL,
  target_id  TEXT,
  scope      TEXT NOT NULL,
  reason     TEXT,
  note       TEXT,
  n          INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_admin_access_at ON admin_access(at);
CREATE INDEX IF NOT EXISTS idx_admin_access_target ON admin_access(target_id, at);

-- Which version of this file the database has been brought up to
-- (worker/schema.js). The Worker applies this file to its own database on the
-- first request an isolate serves: every CREATE above, then any column a table
-- is missing, then the indexes; once that has worked it writes one row here,
-- k = 'schema:' + the SHA-256 of this file, so the next isolate reads one row
-- and does nothing. A version that changes this file is applied by the first
-- request it serves, on both Cloudflare accounts, with no step run by hand.
-- One line a day of the panel's own totals (worker/admin.js adminDaily, from the
-- 15-minute cron; the day's last run stands): how many accounts and how many
-- were seen in the last 7 and 30 days. Counts of everyone, no user id. They give
-- the overview its trend against last week; kept 400 days (retention.js).
CREATE TABLE IF NOT EXISTS admin_daily (
  day        TEXT PRIMARY KEY,
  accounts   INTEGER NOT NULL,
  active7    INTEGER NOT NULL,
  active30   INTEGER NOT NULL,
  at         INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS schema_meta (k TEXT PRIMARY KEY, at INTEGER NOT NULL);

-- OVERHUMAN Pro (worker/billing.js). One row per subscription, gift or friend
-- month; an account's Pro is the best row that is in force. The free months of
-- the first accounts and the 14 days of a new one are computed, never written.
-- source: 'stripe' | 'grant' | 'friend'; ext_id: Stripe's sub_… or our own id.
-- status: what Stripe last said, mapped (worker/billing.js billStatus); the
-- moment-dependent part (is it still inside period_end or grace_end) is decided
-- on reading. test = 1: a Stripe sandbox row, never Pro for a customer.
-- terms / asked_at: the version of the terms the order was made under, and when
-- the buyer asked for Pro to start at once.
-- withdraw_at / kill: asked for and not finished yet are done by the cron.
-- No card, no address, no e-mail. On erasure user_id becomes 'erased' and the
-- note goes; the money rows are kept 5 years (retention.js, bookkeeping).
CREATE TABLE IF NOT EXISTS billing_subs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT,
  source      TEXT NOT NULL,
  ext_id      TEXT NOT NULL,
  status      TEXT NOT NULL,
  plan        TEXT,
  renews      INTEGER NOT NULL DEFAULT 0,
  started_at  INTEGER NOT NULL,
  period_end  INTEGER,
  grace_end   INTEGER,
  ended_at    INTEGER,
  price_minor INTEGER,
  currency    TEXT,
  test        INTEGER NOT NULL DEFAULT 0,
  lang        TEXT,
  terms       TEXT,
  asked_at    INTEGER,
  note        TEXT,
  withdraw_at INTEGER,
  refunded_at INTEGER,
  kill        INTEGER NOT NULL DEFAULT 0,
  read_at     INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL,
  tier        TEXT,                 -- 'pro' | 'max': the plan the price bought (worker/billing.js syncSub)
  UNIQUE (source, ext_id)
);
CREATE INDEX IF NOT EXISTS idx_billing_subs_user ON billing_subs(user_id);
CREATE INDEX IF NOT EXISTS idx_billing_subs_due ON billing_subs(source, period_end);

-- Pro given to someone else (worker/gift.js): one row per gift. The giver pays once; nothing renews.
-- to_user: the friend it is for, or the account that opened the email link. to_mail: sha256 of the
-- address it was sent to, never the address itself; claim: sha256 of the token in the letter's link.
-- months 1–24; price_minor in øre with VAT, decided on the server (giftPrice). occasion: bday | xmas |
-- ny | any; words: the giver's few words, at most 200 characters. send_at: when it is handed over.
-- status: unpaid | paid | opened | refunded | expired. sub_id: the billing_subs row it became when
-- opened (source 'friend', ext_id = this id), so opening twice gives Pro once.
CREATE TABLE IF NOT EXISTS pro_gifts (
  id          TEXT PRIMARY KEY,
  giver_id    TEXT NOT NULL,
  to_user     TEXT,
  to_mail     TEXT,
  claim       TEXT UNIQUE,
  months      INTEGER NOT NULL,
  price_minor INTEGER NOT NULL,
  currency    TEXT NOT NULL,
  occasion    TEXT NOT NULL,
  words       TEXT,
  lang        TEXT,
  status      TEXT NOT NULL,
  send_at     INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,
  paid_at     INTEGER,
  opened_at   INTEGER,
  sub_id      TEXT,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pro_gifts_to ON pro_gifts(to_user, status);
CREATE INDEX IF NOT EXISTS idx_pro_gifts_giver ON pro_gifts(giver_id);

-- Stripe's notifications already handled, so one delivered twice is done once.
-- Only its number, kind and subscription; never the message itself.
CREATE TABLE IF NOT EXISTS billing_events (
  ext_id     TEXT PRIMARY KEY,
  type       TEXT NOT NULL,
  sub_ext    TEXT,
  at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_billing_events_at ON billing_events(at);

-- Every letter about a subscription, once each: kind 'start' | 'cancel' |
-- 'withdraw' | 'first' | 'renew' | 'run', k which one of its kind. No address,
-- no text; sub_id is billing_subs.id.
CREATE TABLE IF NOT EXISTS billing_msgs (
  sub_id     TEXT NOT NULL,
  kind       TEXT NOT NULL,
  k          TEXT NOT NULL,
  lang       TEXT NOT NULL,
  at         INTEGER NOT NULL,
  PRIMARY KEY (sub_id, kind, k)
);

-- Which Stripe customer an account is, and the checkout page it opened last
-- (a new one closes the old one, so nobody pays twice). Gone on erasure.
CREATE TABLE IF NOT EXISTS billing_ids (
  user_id     TEXT PRIMARY KEY,
  customer    TEXT UNIQUE,
  session_id  TEXT,
  session_at  INTEGER
);

-- The order page an erased account had opened last, until Stripe says it is settled (closed, or paid, ended and paid
-- back). Only the page's number: no account, no customer. The row goes when it is done.
CREATE TABLE IF NOT EXISTS billing_closed (
  session_id  TEXT PRIMARY KEY,
  at          INTEGER NOT NULL,
  tried_at    INTEGER NOT NULL DEFAULT 0
);

-- Which items of Pro the owner has switched (worker/billing.js PRO_ITEMS): pro 1 = only with Pro, 0 = free for
-- everybody; no row = the code's default, Pro. The log has one row per change. No person in either.
CREATE TABLE IF NOT EXISTS pro_switch (
  k    TEXT PRIMARY KEY,
  pro  INTEGER NOT NULL,
  at   INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pro_switch_log (
  id   TEXT PRIMARY KEY,
  k    TEXT NOT NULL,
  pro  INTEGER NOT NULL,
  at   INTEGER NOT NULL
);

-- A plan the owner gives to an address that has no account yet (worker/give.js; empty while PRO_WAIT_KEY is not set).
-- hash: an HMAC of the address, never the address. months counts from the first sign-in, until is a fixed end, neither
-- is for good. The row goes at that sign-in or at expires_at (90 days).
CREATE TABLE IF NOT EXISTS pro_wait (
  id          TEXT PRIMARY KEY,
  hash        TEXT NOT NULL UNIQUE,
  plan        TEXT NOT NULL,
  months      INTEGER,
  until       INTEGER,
  note        TEXT,
  made_at     INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);

-- A person's own keys to their own records (worker/own-api.js): the key itself is shown once and never kept, only its
-- SHA-256. health 1 = sleep and heart rate go with it; used_day is the last day it was used, not the time.
CREATE TABLE IF NOT EXISTS api_keys (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  name        TEXT NOT NULL,
  hash        TEXT NOT NULL UNIQUE,
  health      INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  used_day    TEXT
);
CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);

-- Wahoo, Polar, Hammerhead (worker/links.js): the link with its tokens sealed, a sign-in under way,
-- and the ids of workouts waiting for the person's phone. No workout is stored here.
CREATE TABLE IF NOT EXISTS link_accounts (
  user_id     TEXT NOT NULL,
  service     TEXT NOT NULL,
  ext_user    TEXT NOT NULL,
  access_enc  TEXT,
  refresh_enc TEXT,
  access_exp  INTEGER,
  listed_at   INTEGER,
  lost_at     INTEGER,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, service)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_link_accounts_ext ON link_accounts(service, ext_user);
CREATE TABLE IF NOT EXISTS link_flow (
  state      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  service    TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS link_waiting (
  user_id    TEXT NOT NULL,
  service    TEXT NOT NULL,
  ext_id     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  taken_at   INTEGER,
  PRIMARY KEY (user_id, service, ext_id)
);

-- A program or a folder sent in a chat (message_id) or behind a link (token);
-- pack is a snapshot, read through public/js/domain/program-share.js (worker/shares.js).
CREATE TABLE IF NOT EXISTS program_shares (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  message_id TEXT,
  token      TEXT,
  ref        TEXT,
  meta       TEXT NOT NULL,
  pack       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_program_shares_msg ON program_shares(message_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_program_shares_token ON program_shares(token);
CREATE UNIQUE INDEX IF NOT EXISTS idx_program_shares_ref ON program_shares(user_id, ref);

-- What a person lets others see in their profile, and the parts of it kept only for that (worker/profile.js):
-- hide is ',online,wtime,'; city, program are JSON. A hidden thing is not kept.
CREATE TABLE IF NOT EXISTS profile_prefs (
  user_id TEXT PRIMARY KEY, at INTEGER NOT NULL, shown INTEGER NOT NULL, strangers INTEGER NOT NULL, hide TEXT NOT NULL,
  bio TEXT, pron TEXT, city TEXT, sports TEXT, program TEXT);
