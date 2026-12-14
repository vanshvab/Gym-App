# OVERHUMAN agent orchestra (Ivan's decision, 10 Dec 2026)

One leader, thinkers, workers, testers. Each chat has one area and an icon in its title.

## 0. Speed rules (Ivan, 11 Dec, 01:27) — apply to every chat
1. **Self-dispatch.**
   - When a task is pushed (ship.sh green) and checked, the chat does NOT wait for the coordinator. It takes the next task for its own area from `claude/tasks/queue.md` (and from the docs that queue links to: brain-plan-2026-12-11.md, owner-panel.md, integrations.md), top to bottom.
   - A task waiting on another area's output, or needing Ivan's decision, is skipped. The chat names it in one line in its report.
   - The report to the coordinator is short: done → commit hash → what is next.
   - If the area's queue is empty, the chat writes a handoff and says "queue empty".
2. **Nights.** The coordinator patrols the chats about once an hour at night:
   - restarts stopped chats;
   - approves small things;
   - collects questions for Ivan.
3. **Pushes go one at a time** (lock_branch in ship.sh, 🛡).
   - While working, a chat runs only the tests affected by its change (graphify_tests_for / graphify_impact).
   - The full suite runs once, in ship.sh.
4. **More chats in parallel**, 6–8 instead of 4–5, each in its own area. Areas never edit each other's files without reason.
5. **Decisions in batches.**
   - The coordinator approves small things itself (Ivan's delegation, 11 Dec).
   - Questions that are really Ivan's are collected into ONE message a day, morning or evening, each with a recommendation.
   - Nobody stands still waiting for an answer: while a question is open, the chat takes the next task.

## 1. Roles and models

| Layer | Chat | Model / effort | Does | Does not |
|---|---|---|---|---|
| **Leader** | 🎯 Coordinator | Opus · Medium | Hands out tasks, checks commits and the live site, reports to Ivan, keeps the rules | Write code |
| **Thinkers** (short-lived, spec only) | 🧭 Architecture & IA | Fable · High | Structure, flows, decisions, program builder | Code, design |
| | 🧠 Brains | Fable · High | Formulas, algorithms, self-learning, reading data | Code, design |
| | 💼 Business & growth | Fable · High | Strategy, partnerships, the council mode | Code |
| **Workers** | 🎨 Design & layout | Opus · Medium | Kit, primitives, redesign, layout lint | Logic |
| | 🛡 Security & structure | Opus · Medium | Worker, sync, ship.sh, legal | UI |
| | 🚴 Endurance | Opus · Medium | Load/form (P1), builder, Bluetooth logic | — |
| | 🏋 Training | Sonnet · Medium (Opus for P2/P3) | Logger, programs, swaps | — |
| | 🍽 Food tracker | Sonnet · Medium | Products, diary, scanners | — |
| | 💊 Nutrition & supplements | Sonnet · Medium (Opus for P4/P5) | Phases, targets, supplements | — |
| | ⌚ Import & Garmin | Sonnet · Medium | Imports, two-way Garmin | — |
| | 🌐 Languages | Sonnet · Medium | i18n, t() keys | — |
| | 🧩 Interface & state | Sonnet · Medium | General state, screens without an owner | — |
| | 🤖 AI functions | Sonnet · Medium | aiAsk, prompts, caching | — |
| | 🔔 Notifications, 📸 Body & friends, 📱 Stores | Sonnet · Medium | Their own areas | — |
| **Testers** | 🔍 QA | Opus · Medium | Looks at screens with its own eyes before Ivan does (claude/handoff/qa.md) | Change code |
| | Automatic gates | ship.sh | Tests, layout lint, a11y, ui-inventory, blocks; red blocks the push | — |

**Flow:**
1. Ivan → 🎯.
2. A thinker writes the spec: 🧭/🧠, only when logic, formulas or structure change.
3. A worker implements, with tests.
4. ship.sh.
5. 🔍 checks.
6. 🎯 checks the live site.
7. Report to Ivan.

### Complex code goes to Opus (Ivan, 10 Dec)
The worker's default is Sonnet. A task goes to Opus · Medium when it makes sense, meaning a Sonnet mistake would be expensive or hard to see.

**Opus tasks:**
- sync and saving state (conflicts, a newer choice never overwritten by an older one);
- migrations of D1 schemas and of data on the phone;
- the worker: security, rate limits, OAuth, the external APIs of Garmin, Hevy, Resend;
- implementing 🧠's formulas and algorithms (load, form, carbs, deload, self-learning);
- concurrency, caches, the service worker, offline mode;
- refactoring large modules (screen-train.js, worker/index.js);
- a bug whose cause is not found after one attempt.

**Sonnet tasks:**
- screens from a ready spec and kit primitives;
- texts and translations;
- simple fixes with a clear cause;
- tests from a ready list.

**Who decides:**
- 🎯 names the model in the task. The chat may ask to switch to Opus, giving its reason in one line.
- After an Opus task, the next simple task goes back to Sonnet.

**Investment rule (Ivan, 10 Dec):** spend where it pays off. Before a costly task, weigh its effect for users and its time saved against its cost.

## 2. Token and credit savings (in order of effect)

1. **Short chats.**
   - Every message resends the whole chat history, and a long chat is the biggest cost.
   - A chat closes when its wave of tasks is done or when the context is beyond about 60 %.
   - Before closing it writes a handoff (`claude/handoff/<area>.md`, 20–40 lines).
   - The new chat starts from the handoff, not from the old history.
2. **Model by role** (table and rules above).
   - Fable only for thinkers, only for specs, then the chat closes.
   - Effort is Medium by default; High only for Fable.
3. **Graphify everywhere it fits:** section 3.
4. **Tests:**
   - locally, only the ones affected by the change (graphify_tests_for / graphify_impact);
   - the full suite once, in ship.sh;
   - pushes go through a queue, so nobody loops for hours.
5. **Fewer screenshots.**
   - Use get_page_text and find instead of full screenshots, at scale 0.4–0.5.
   - 🎯 does not open idle chats without a reason.
6. **Prompt caching:**
   - claude.ai caches chats on its own, as long as the project instructions and docs do not change often;
   - every edit to project docs resets the cache in all chats, so 🎯 writes docs in batches, not after every message.
7. **No duplication.**
   - One fact lives in one place: CLAUDE.md, a handoff, or Graphify memory.
   - Chats do not retell each other's history.

## 3. Graphify: where it is mandatory

The repo vanshvab/Gym-App is indexed. Its answers carry commitSha; if that is older than HEAD, read the files that changed after that commit directly.

| Task | Tool | Instead of |
|---|---|---|
| Where a function or behaviour is defined | `graphify_find`, `query_graph` (skeleton: true) | grep and reading whole files |
| Who calls X, what breaks if it changes | `graphify_callers`, `graphify_impact` (include_risk) | manual search |
| Which tests to run | `graphify_tests_for` | the whole suite locally |
| A file's dependencies | `graphify_file_neighbors` | reading imports by hand |
| A reusable implementation | `graphify_patterns` | writing a new one |
| A decision, constraint or gotcha | `remember` / `recall` | repeating it in every chat |

**Who uses which tools:**
- Workers: before changing code, impact plus tests_for.
- 🔍 and 🛡: impact on every push to know what to recheck.
- Thinkers: query_graph to see how the logic works now.

Free plan: 3 repos, 25k nodes, 10 PR reviews a month. The index refreshes on its own; if it is stale, treat it as a hint and check the files directly.

## 4. Open items
- **Prompt caching in the app's AI (🤖, Opus):** deferred until users or AI spend grow. Today's spend is small, and repeated requests are already answered from ai_cache.
  - aiCall sends everything as one user message, with no `system` and no `cache_control`;
  - measure the static part of each prompt (coach, swap, weekly, import, supp lookup, body-ai);
  - where it is at least 1024 tokens (Sonnet) / 2048 (Haiku) and repeats, move it into `system` with `cache_control: ephemeral`;
  - for DeepSeek, keep the static part first (its cache works on the prompt prefix);
  - test: the second identical call reports cache_read_input_tokens > 0;
  - the ai_cache response cache stays as it is.
- **Ponytail:** not in the plugin catalogue or the connector registry, not in December either. Waiting for a link from Ivan.
- **The push queue in ship.sh (🛡):**
  - pushes go one at a time;
  - stabilise the flaky tests pages, food-card-steady and keyboard-steady.
