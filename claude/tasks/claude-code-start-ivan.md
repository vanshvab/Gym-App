# Як перейти в Claude Code (для Івана, 13 Dec 16:35)

Коли Tech Lead напише хеш коміту з docs/team/ (координатор скаже тут у чаті):

1. Desktop-застосунок Claude → вкладка **Code**.
2. Відкрий папку з репо vanshvab/Gym-App (або клонуй її там, якщо ще нема).
3. Встав першим повідомленням (англійською, як є):

> You are the OVERHUMAN coordinator. Read CLAUDE.md and everything in docs/team/ first; they are the rules and the current state. Session 1: (a) build .claude/settings.json (advisor opus; allowlist for npm test / scripts/ship.sh; hook that blocks any git push not run by scripts/ship.sh; post-edit lint for Cyrillic in public/js/ui and domain), (b) .claude/agents/ - one subagent per area from docs/team/areas.md with its owned files and Definition of Done, plus a read-only QA reviewer, (c) ship them through scripts/ship.sh. Then take over the open P0s from docs/team/ (background redraw, Today strip, sheet spacing) using the area subagents. Report to me in Ukrainian, short, with screenshots for every screen change.

4. Паролі й ключі ніколи не вставляй у чат — лише в Cloudflare/GitHub secrets.

Старі чати в claude.ai доробляють поточні задачі й закриваються з handoff (правило 15). Тут, у проєкті, лишаються твої рішення, огляди, вибір дизайнів.
