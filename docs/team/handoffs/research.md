# Handoff: research (competitor voices, watch gaps)

28 December 2026. Written by the claude.ai chat "Market: what users miss" as its last ticket; the chat takes no new tasks.
Research only: this zone changed no code and no test.

## State

- The report is in main, unchanged since 14 December, byte-identical to the project docs:
  - `claude/research/voc-2026-12-14.md` — findings, theme table, per-app notes, method and limits, section 10 (what changed in
    run 2) and section 11 (watch gaps).
  - `claude/research/voc-2026-12-14-backlog.md` — proposals A1–A3, B1–B6, C1–C4, borrowed ideas, research operations R1–R5,
    watch items F1–F6.
  - `claude/research/voc-2026-12-14-data.md` — the 447 coded rows with a link per (app, source) pair. Paraphrases only: no
    review text, no user names.
- **Competitor voices from Apple's reviews feed: not done, and not doable from a chat like this one.** The public feed
  (`itunes.apple.com/<cc>/rss/customerreviews/id=<appId>/sortBy=mostRecent/json`) is refused by the fetch tool with
  "robots_disallowed". It was tried on the us, gb and no storefronts on 14 December and again on 28 December, with the same
  answer. It is not a permission prompt waiting for an answer, as `coordinator-claudeai.md` has it: the host's robots rules
  exclude the feed for this tool. No other route was tried (decision of 14 December: no paid scraper, no scraping, no way round).
- **Garmin and Apple watch gaps: done** — section 11 of the report and section F of the backlog.
- Every "OVERHUMAN status" in the report was read from project docs on 14 December, never from a screen. Main has moved
  since (injuries, gym state and more are in the code now). Check `git log` and the screen before acting on a backlog line.

## Findings (numbers are reviews in the sample, not shares of a market)

Sample: 447 public reviews and forum posts, 25 apps, 46 pages; 288 hold a complaint or a request. Mostly the App Store's
"most helpful" lists (10 per storefront, no stars), US-heavy; Reddit 0, Google Play 5, Norway 10, Germany 30.

1. Money is the loudest complaint and it is about fairness: price or paywall 85 of 288 (29.5 %), 16 of the 29 "I am leaving"
   reviews. 11 of the 51 paywall reviews describe a feature that used to be free and now costs money.
2. A lost workout is rare and the most damaging: reliability 50 (17.4 %); data loss 13 with the highest intensity of any
   theme above ten rows.
3. In lifting apps the commonest complaint is friction while logging: 33 of 128. Per-side reps and single-or-double weight
   repeat, and one vendor's own team says the topic comes up constantly.
4. The app that plans and progresses by itself is the most loved thing (32 praise mentions). It is resented when it gives
   no reason, jumps too far, or cannot bend: fixed day order and start day are the closest competitor's weak point.
5. Injuries, age and beginners are under-served by the "science" apps: 15, of which 5 ask outright for an injury mode.
6. Redesigns that remove a function or add taps are a reason to leave, in every category: 39 (13.5 %).
7. People who lift and do endurance fall between products: 19; strength is an afterthought in endurance and recovery tools.
8. Cycle trackers: paywall and ads 23 of 70, then life stages with no period, privacy (4, the angriest theme), and graphs of
   symptoms across the cycle. Direct demand for cycle-synced training is thin in this sample.
9. Watches (54 forum threads and articles, counted apart from the 447): on Garmin, editing reps and weight on the wrist is
   unreliable (10 threads); Apple's own workout app records lifting as one block with no sets; recovery platforms' users ask
   for import of lifting from the logger they already use (10 threads); Garmin allows one coach plan at a time.
10. What the sample does not show: a wish for training and food in one app appears 4 times (1.4 %). It stays a hypothesis.

## Decisions taken while this ran (14 December)

- Routing of the backlog: `claude/decisions/2026-12-14-voc-routing.md`. A2 (offline proof of the logger) and the B1 audit
  (how per-side and per-hand loads are counted) went out first; the rest was queued there.
- Pro charter: `claude/decisions/2026-12-14-pro-charter.md`. Five rules approved; "nothing free ever moves to Pro" was not
  adopted, so no text may promise "free forever". The backlog (A1) keeps the evidence and one proposal for how a feature
  could move without the damage seen in the reviews.
- Sources: free and official only. No paid scraper, no scraping, Google Play skipped (no official API for other apps'
  reviews), Reddit only through its official API once the owner has registered an app himself.

## Open questions

1. Does anyone outside the team ask for lifting and food in one app? Two questions for the tester conversations are written
   out in the backlog (R3) as a proposal for the script in `claude/business/plan.md`; nobody has added them yet.
2. Per-side logging: how many of our own sessions hold a unilateral lift that volume or records count wrongly? (B1 audit.)
3. Do the women we build for want cycle-aware suggestions, or a free, private tracker with honest patterns? The reviews
   support the second more than the first.
4. If a feature ever moves from free to Pro, how — so that it does not repeat finding 1?
5. Watch items, each to be checked on a real device before anything is promised: does a planned strength workout from us
   reach a Garmin with unrounded 0.5 kg steps and per-set targets; does it sit beside an active Garmin coach plan; do the
   Shortcuts actions that write a workout to Apple Health and read samples from it behave on a current iPhone.
6. Starred, dated store reviews for the home market: only if the owner brings the feed files himself, or a tool that may
   read the feed is used. Until then Norway and Germany are too thin to say anything about.

## Limits to keep in mind when quoting the report

- Rows are paraphrases made through a summarising fetch tool and coded by one coder; no row was checked against the
  original wording, and there was no second coder.
- "Most helpful" lists lean to long, balanced, older reviews: 208 of the 447 are dated before 2024.
- Counts under ten (privacy, cycle-aware training, one app for everything) are signals to test, not findings.
- Fit and effort in the ranking are judgment. Change them and the order changes.

## Hashes

- The three research docs came into main with the project mirror of 14 December (`claude/README.md`); this zone landed no
  commit of its own before this one.
- This handoff: the pull request that adds this file.
- `docs/team/queue.md` still lists "research" as running; the row can be closed by whoever owns the queue.
