# Claude Connectors Directory — submission pack (OVERHUMAN)

Everything the developer portal (claude.ai/directory/manage → Submit new → MCP connector) asks for, ready to paste. Submit from Ivan's own Claude account (any paid plan). Source: claude.com/docs/connectors/building/submission.

## Before submitting (Ivan)
1. Add the connector to your own Claude as a custom connector and call every tool once from a chat (the portal asks you to confirm this). Prompts below.
2. The reviewer account (section 8) exists and has data.
3. Icon: `public/icon.png` (512×512, the OH icon).

## 1. Connection
- URL: `https://overhuman.app/mcp` — universal URL.

## 2. Tools
Seventeen, synced automatically; every one has a title.
- `readOnlyHint: true`: get_overview, get_workouts, get_exercise_history, get_nutrition, get_body, get_recovery, get_programs, get_water, get_advice, get_cycle, find_exercises, get_changes.
- `destructiveHint: true`: create_program, log_food, log_water, log_weight, log_workout. They only add (a weight replaces the one of the same day) and work only when the person turned on "Allow changes".

## 3. Listing
- **Name:** OVERHUMAN
- **One-liner (≤200):** Ask Claude about your strength training, nutrition, bodyweight and recovery logged in OVERHUMAN, and add to it if you allow changes.
- **Description (≤2000):**
  OVERHUMAN is a strength-training, nutrition and recovery tracker. This connector connects Claude to your own OVERHUMAN account, so you can ask about your progress in plain language and get answers backed by your real numbers.

  What Claude can read: strength sessions with every set (weight, reps, RIR); the history of any exercise with best sets and estimated one-rep max; calories, protein, carbs and fat by day against your targets; bodyweight and body measurements; and sleep, HRV, resting heart rate, steps and activities such as runs, from files you imported or typed in; your training programs, water, and the advice the app gives you.

  What Claude can add, only if you turn on "Allow changes" (off by default): a training program, food, water, bodyweight and a finished workout. Every change can be undone in the app.

  Examples: "How has my bench press progressed over two months?", "Was I short on protein this week?", "Compare my sleep on training and rest days", "Summarise my last block and suggest changes.", "Make me a three-day program and add it."

  Claude cannot edit or delete what is already there. You allow the connection inside OVERHUMAN and can disconnect at any time, in OVERHUMAN or in Claude. Only your own account is ever visible.
- **Categories:** Health & Fitness (and Productivity / Personal data if offered; pick what the portal lists).
- **Documentation URL:** https://overhuman.app/claude
- **Privacy policy URL:** https://overhuman.app/privacy
- **Support contact:** hello@overhuman.app
- **Slug:** `overhuman` (permanent once published)

## 4. Use cases
- Primary: review training progress; check nutrition against targets; relate sleep/HRV to training; plan the next block from the data.
- Users need: a free OVERHUMAN account with data synced (signed in to the app).
- Reads, and writes when the person allows it: programs, food, water, weight, workouts.

## 5. Company
- OVERHUMAN, https://overhuman.app. Primary contact: Ivan, hello@overhuman.app (or your own address for review updates).

## 6. Authentication
- Authentication requirement: **Always required**.
- Method: **OAuth sign-in**, client: **Dynamic Client Registration** (our server's `/oauth/register`). Do not enter Anthropic-held credentials (we have no static client).

## 7. Data handling
- API: our own.
- Personal health data: **Yes** — training, nutrition, bodyweight, sleep, HRV; menstrual cycle only with a switch of its own, off by default. Consent is explicit (the Allow step in the app, with a separate switch for changes); 18 and over; data from a connected Garmin or another connected service is never given; tokens stored as one-way hashes; disconnect/erase end access at once. Privacy policy section "Claude (by Anthropic)".
- Sponsored content: No.

## 8. Test & launch — reviewer access
Checked against claude.com/docs/connectors/building/testing (29 Dec 2026): the portal only asks you to confirm that you ran every tool yourself; **no credentials go into the portal**. A submission passes an automatic scan and becomes a **Community** listing; only if Anthropic escalates it to **Verified** review does a reviewer email the primary contact for test access. That account must be a test account filled with sample data, never a real person's.

The test account (invented data only, nothing from real people) is the store reviewers' account of `worker/review.js` (approved 24 Dec 2026):
1. Worker secrets `REVIEW_EMAIL` = `review@overhuman.app` and `REVIEW_CODE` (six digits) set by the owner on 29 Dec 2026. That address receives no mail and needs none: the fixed code opens only this account (ids start with `rv`), never the owner's or anyone's, with the ordinary sign-in limits.
2. Made 29 Dec 2026: date of birth 1992, synced 1–28 Dec: 16 strength sessions on an Upper / Lower block, about 220 food entries, bodyweight every other day, water, sleep / HRV / resting pulse typed by hand, four runs typed by hand. Every one of the 17 tools was called through the real OAuth flow and answered (get_cycle refuses, as it must, while its switch is off); the five changes were put in by the app.
3. When a reviewer asks, answer from the primary contact:
   > Test account: review@overhuman.app, sign-in code <REVIEW_CODE>. On the OVERHUMAN sign-in page enter the address, press Continue (no email is sent for this account), then enter the code. When asked, the account is 18+ already.
   > Steps: add https://overhuman.app/mcp as a connector → Connect → sign in as above → turn on "Allow changes" → Allow → ask "Give me an overview of my training data", "Show my bench press history", "How was my protein this week?", "How did I sleep this week?", "What's my bodyweight trend?", "Log 300 ml of water today". Keep overhuman.app open in a tab: the app puts a change in within about 20 seconds.
4. After the review: remove the two secrets; the code stops working at once.

## 9. Compliance (all seven acknowledged)
Directory guidelines; first-party API (ours); no financial transactions; no AI media generation; prompt-injection: tool results are the user's own logged data returned as JSON, no instructions; no collection of conversation data (we see only tool calls and their arguments, not the chat); public documentation at overhuman.app/claude.html.

## After submitting
Status and reviewer feedback: claude.ai/directory/manage. Once approved, press **Publish** on the listing's page there. Escalations: mcp-review@anthropic.com. Showing Claude's logo on our Connections screen is a separate question, asked of marketing@anthropic.com on 29 Dec 2026; do not ask again.

## Prompts to run each tool yourself
- get_overview: "What data do I have in OVERHUMAN?"
- get_workouts: "List my workouts from the last two weeks."
- get_exercise_history: "Show my squat history."
- get_nutrition: "My calories and protein for the last 7 days."
- get_body: "My bodyweight trend over 3 months."
- get_recovery: "My sleep and HRV this week."
- get_programs: "Which programs do I have?"
- get_water: "How much water did I drink this week?"
- get_advice: "What does OVERHUMAN advise me now?"
- find_exercises: "Which chest exercises with dumbbells are there?"
- create_program: "Make a two-day dumbbell program and add it to OVERHUMAN."
- log_food, log_water, log_weight: "Log 250 g of omelette, 400 kcal; 300 ml of water; weight 80 kg today."
- log_workout: "Log yesterday's workout: bench press 3 sets of 8 at 60 kg."
- get_changes: "Did the app put in what you sent?"
