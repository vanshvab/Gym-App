# Як перейти в Claude Code (для Івана, оновлено 14 Dec 16:40)

Почати можна, коли координатор напише в чаті «Готово до Claude Code»: архів документів уже в репо (claude/), тести працюють на GitHub, а правило для main увімкнене.

1. Desktop-застосунок Claude → вкладка **Code**.
2. Відкрий папку з репо vanshvab/Gym-App (якщо її ще нема, клонуй), потім `git pull`.
3. Першим повідомленням встав цей текст (англійською, як є):

> You are the OVERHUMAN coordinator. Read CLAUDE.md, docs/team/ (areas.md, owners.md) and claude/ (requests/ivan-requests.md is the ledger of my requests — every line is chased until verified live; decisions/ are binding; tasks/ are open specs) first. Rules: quote my words and change only what I named; any visual change is shown to me as a picture before it ships; quality first, but no extra work. Shipping: main only through a pull request (scripts/ship-pr.sh) that passes the required GitHub check; never push to main, never weaken a test or a check. Session 1: (a) .claude/settings.json — allowlist for npm test and scripts/ship-pr.sh, a hook that refuses a direct git push to main, a post-edit lint for Cyrillic in public/js/ui and public/js/domain; (b) .claude/agents/ — one subagent per zone in docs/team/owners.md with its files and Definition of Done, plus a read-only QA reviewer; (c) ship them through ship-pr.sh. Then take over the open lines of claude/requests/ivan-requests.md with the zone subagents. Report to me in Ukrainian, short, with screenshots for every screen change.

4. Паролі й ключі ніколи не вставляй у чат — тільки в Cloudflare або GitHub secrets.

Старі чати в claude.ai доробляють поточні задачі й закриваються з handoff. У проєкті claude.ai залишаються твої рішення, огляди й вибір дизайнів.
