<!-- Copied from the claude.ai project doc `claude/tasks/claude-code-migration.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth; the project copy is Ivan's archive. -->

# Move code work to Claude Code (Ivan agreed 12 Dec 00:35: "Згоден"; confirmed 13 Dec 16:33: move EVERYTHING)

Decision 13 Dec 16:33 (Ivan): all work moves to Claude Code, not only coding. Coordinator, all area workers, reviews and expert checks (rule D) run there as subagents. The claude.ai project stays only as Ivan's archive and a place to view visuals and decide; no new worker chats are opened in claude.ai.

Order of the move:
1. Tech Lead (claude.ai, last task there): docs/team/ + CLAUDE.md "Team" section, one ship.sh ticket. Docs only.
2. Ivan opens a new Claude Code session in the Gym-App repo with the prompt from claude/tasks/claude-code-start-ivan.md. That session is the coordinator from then on.
3. The Claude Code coordinator builds .claude/settings.json (advisor opus, allowlist, push-only-via-ship.sh hook, Cyrillic lint) and .claude/agents/ (one per area + read-only QA reviewer), ships them.
4. claude.ai area chats: finish the task in hand, ship, write a handoff into docs/team/handoffs/ (via their last ship.sh ticket) and stop. No new tasks to them. The claude.ai coordinator stops dispatching once step 2 is live and only relays Ivan's visuals until the chats are closed.
5. Open P0s move with the handoffs: background redraw (⚡), Today strip (🎨B), Food Day by day (🎨D), sheet spacing + lint gap rule (Design Lead 2), P0 shake/blur resubmits.

## Why
- Coordinator spawns subagents directly instead of typing into chats via Chrome (lost letters, mis-clicks, screenshot checks, permission prompts only Ivan can answer).
- `/advisor opus` works there (rule 16).
- Hooks enforce rules mechanically (push only via ship.sh, full suite, no Cyrillic in screen code, en-first t() keys).
- Git worktree per agent → fewer conflicts; fresh context per task (rule 15).
- One place for usage: easier to keep the weekly limit under control.

## Rules that do not change
- Secrets only in Cloudflare/GitHub secrets, never in settings files or chats.
- Push only through scripts/ship.sh (merge queue). Never weaken checks or skip tests.
- Ivan answers permission prompts himself.

## Note from the Tech Lead (13 Dec)
- `.gitignore` ignores the whole `.claude/` directory (it was only for agent worktrees). Before committing `.claude/settings.json` and `.claude/agents/`, change it to ignore `.claude/*` with exceptions `!.claude/settings.json`, `!.claude/agents/`, `!.claude/hooks/` — and keep `.claude/settings.local.json` and worktrees ignored.
