# Ворота на GitHub — що натиснути Івану (12 грудня)

> **СТАН 12.12, 02:45 (🛡2, зупинка через ліміт):** НЕ НАТИСКАТИ, поки координатор не скаже.
> Ворота (коміт 1358e8d: ci.yml, ship-pr.sh, stamp-sw.js + тести) стоять у черзі ship.sh квитком #8, у main ще не потрапили.
> Повтору «зелене, якщо пройшло окремо» в 1358e8d НЕМАЄ: червоне лишається червоним (правило D). Він був лише на гілці PR #1 (556cb9e).
> Наступна сесія: (1) `node scripts/ship-queue.js status`: коміт у main? Якщо квиток зник без пушу, перезапусти
> `scripts/ship.sh` з тими самими шляхами (див. claude/handoff/merge-queue.md). (2) Після пушу перевір check «Workers Builds»
> на коміті в main і що https://overhuman.app/sw.js має `overhuman-v<N>-<коміт>`. (3) Закрий PR #1, відкрий docs-only PR через
> `scripts/ship-pr.sh`, заміряй час (ціль < 10 хв; на PR #1 було 6 хв 12 с) і лише тоді віддай Івану кроки нижче.
> Ризик: з увімкненим ruleset пуш черги ship.sh у main теж буде відхилено. Спершу всі чати переходять на ship-pr.sh.

Нічого не змінюється, поки ти це не ввімкнеш: ship.sh працює як раніше.
Ключ, пароль чи токен ніде вводити не треба.

## Важливо: справжній merge queue GitHub дає лише репозиторіям ОРГАНІЗАЦІЇ
`vanshvab/Gym-App` належить особистому акаунту, тож пункту «Require merge queue» у тебе не буде.
Тому є два варіанти. **Рекомендую A зараз** (5 хвилин, нічого не ламає), а B — пізніше, якщо захочеш справжню чергу.

---

## Варіант A — зараз (без переносу репозиторію)
PR зливаються паралельно, щойно стають зеленими; кожен PR перевіряється разом із main, яким той був на момент перевірки.
Після кожного злиття main перевіряється ще раз — це тривога на випадок, якщо два PR окремо зелені, а разом ні.

**1. Дозволити автозлиття**
1. Відкрий https://github.com/vanshvab/Gym-App/settings (вкладка **Settings** з шестернею, вгорі сторінки репо).
2. Ліворуч має бути відкрито **General**. Прокрути до розділу **Pull Requests**.
3. Галочки:
   - ☑ **Allow squash merging** (залиш увімкненим)
   - ☐ **Allow merge commits**: зніми (у main лишається один коміт на задачу)
   - ☐ **Allow rebase merging**: зніми
   - ☑ **Allow auto-merge**: постав
   - ☑ **Automatically delete head branches**: постав (чати самі гілки видалити не можуть)
   Зберігається одразу, кнопки «Save» тут немає.

**2. Правило для main**
1. Там само ліворуч: **Code and automation → Rules → Rulesets**.
2. Зелена кнопка **New ruleset** → **New branch ruleset**.
3. **Ruleset Name:** `main-gate`
4. **Enforcement status:** `Active`
5. **Bypass list:** нічого не додавай (інакше чати, які пушать від твого імені, обходитимуть ворота).
6. **Target branches** → **Add target** → **Include default branch**.
7. У **Rules** познач:
   - ☑ **Restrict deletions**
   - ☑ **Block force pushes**
   - ☑ **Require a pull request before merging** → розгорнеться блок:
     - **Required approvals:** `0`
     - **Allowed merge methods:** лише **Squash**
   - ☑ **Require status checks to pass** → **Add checks** → введи `ci` → вибери **ci** (іконка GitHub Actions)
     - ☐ **Require branches to be up to date before merging**: НЕ став (саме це знову вишикувало б усіх у чергу)
8. Унизу **Create**.
9. Напиши координатору «ворота ввімкнені»: він перемкне чати на `scripts/ship-pr.sh`.

**Як вимкнути:** Settings → Rules → Rulesets → `main-gate` → Enforcement status `Disabled` → Save changes. ship.sh знову працює одразу.

---

## Варіант B — справжня черга (пізніше; лише разом із координатором)
Потрібен перенос репо в організацію (безкоштовна організація підходить). Це зачіпає багато чого, тому тільки за чек-листом:
- Cloudflare Workers Builds у ОБОХ акаунтах (OVERHUMAN і UKKS) треба заново підключити до нового власника репо.
- Чати мають заново підключити репозиторій під новою адресою.
- Адреса GitHub Pages репо зміниться.

Після переносу в тому ж ruleset `main-gate` познач ☑ **Require merge queue**:
- **Merge method:** Squash
- **Build concurrency:** 5
- **Minimum group size:** 1 · **Maximum group size:** 5
- **Wait time to meet minimum group size:** 1 хвилина
- ☑ **Require all queue entries to pass required checks**
- **Status check timeout:** 30 хвилин

Воркфлоу вже слухає `merge_group`, тож у коді нічого міняти не треба.
