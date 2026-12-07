# Handoff — 🛡 Безпека й структура (2026-12-07)

## Стан
- Аудит B1–B10 зроблено й у main: B1–B7 раніше, B8 34b5bc1, B9 85f3821, B10 2ee59fe.
- B10 доповнення 0699d4c (v259): CSP/HSTS/XFO на самій сторінці й статиці через `public/_headers`
  (статику Cloudflare віддає повз Worker — `secure()` бачить лише /api/* і /login). До цього на живому
  overhuman.app сторінка йшла БЕЗ заголовків. Перевірити на живому після деплою: `fetch('/')` →
  `content-security-policy` є.
- Захист AI від зловживань (worker/ai-guard.js) + тайм-аут листа входу — v260. Живий v259 перевірено:
  CSP/HSTS/XFO на сторінці, застосунок під CSP без помилок у консолі.
- Черга пушів ship.sh, паралельні тести з трасуванням, merge-драйвер списків, `--weekdays` — готові.
- a11y-lint + baseline (17 рядків), api() з кодами помилок (offline/timeout/server), aria-labels — у main.

## Відкриті задачі (номери з таблиці аудиту)
- a11y-рядки: 17 записів у `test/a11y-lint.baseline.json` (здебільшого food — контраст). Baseline лише коротшає.
- D1: екрани геть з `data/api.js`, `data/sync.js`, `data/pulse.js` → `ui/`; data лише публікує події;
  grep-тест «data/ не торкається DOM».
- D2: розбити `worker/index.js` (~1800 рядків) на модулі + таблиця маршрутів. Graphify проіндексовано
  (vanshvab/Gym-App) — callers/impact через нього.
- D3: реєстр onSaved, тест списків, простори імен.
- E: документи = код. SECURITY.md бреше: пише «токен у HttpOnly cookie, не в localStorage» — насправді
  токен досі в localStorage (B4 варіант 2, HttpOnly-cookie, відкладено координатором). Також описати
  заголовки, хешовані коди, ліміти, ai-guard. ARCHITECTURE.md; тест на однакові блоки env у wrangler.toml.
- Прибрати старі рядки './js/…' із SHELL у `public/sw.js` (не використовуються з STATIC/scriptsOf).
- Юридичне (черга після B): privacy + terms, «чернетка, не перевірено юристом» лише в репо,
  `docs/legal-questions.md`; контакт hello@overhuman.app.
- B4 варіант 2: сесія в HttpOnly cookie замість localStorage.

## Підводні камені
- Статика ≠ Worker: заголовки для сторінки — лише в `public/_headers` (тест
  `asset-security-headers` тримає їх = `worker/headers.js`). probe.js читає `_headers` як Cloudflare.
- CSP: жодного eval/new Function у застосунку (`no-eval.test.js`); тести мають 'unsafe-eval' лише в probe.
- D1 обмежує 100 параметрів — harness це імітує; не біндити списки id, а JOIN.
- `ai-guard`: 10/хв, 120/год, ≤25 % денного бюджету на акаунт; тести, що б'ють модель десятками
  викликів, ставлять `AI_BURST_MIN/HOUR` високо в env (як worker-bodyai).
- Ніколи `git checkout <file>` з незакоміченою роботою; мутації — через копію файлу.
- Довгі команди — з timeout; `run-tests.js --changed` без timeout раз висів 1 год 43 хв.
- Пуш вручну блокується — лише `scripts/ship.sh`. `lock_branch` у ship.conf порожній, доки Ivan не
  вимкне non-production branch builds у Cloudflare (обидва акаунти).
- curl з контейнера до overhuman.app блокує проксі — живу перевірку робити через Chrome.

## Ключові файли
worker/index.js, worker/input.js, worker/oauth.js, worker/push.js, worker/headers.js, worker/ai-guard.js,
public/_headers, schema.sql, public/js/data/api.js, public/sw.js, scripts/ship.sh, scripts/run-tests.js,
scripts/merge-lists.js, test/worker-harness.js, test/worker-security.test.js, test/ai-guard.test.js,
test/probe.js, test/asset-headers.js, test/a11y-lint.test.js.

## Домовленості з іншими чатами
- 🤖 AI-функції: знімає ліміти на людину для DeepSeek/Haiku (`aiRoom`/`aiLimits` — їхні). Мій шар —
  `aiGuard` після `aiRoom` у `aiReserve` і `aiBudgetWatch` в `aiSettle`; коди відмов 'burst'/'share'
  ідуть клієнту як `reason:'limit'`. Якщо 🤖 підніме AI_DAY_USD — частка 25 % масштабується сама.
  Лист Ivan на ALERT_EMAIL (типово hello@overhuman.app) раз на день на поріг 50/80/100 %.
- 🌐 Мови: i18n не моє. 📸 Тіло: я лише підняв ліміти темпу в env worker-bodyai.test.js.
- Флейкі, не мої: kit-states (🎨), weekly property lo=hi=0 (🤖).
- Нічний прогін 3:17 — Ivan вимкнув.
