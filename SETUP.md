# Налаштування OVERHUMAN

Три кроки. Два безкоштовні, третій — коли захочеш впустити друзів.

## 1. База даних

У новому акаунті Cloudflare:

```
npx wrangler d1 create overhuman
```

Вивід містить `database_id` — встав його у `wrangler.toml` замість `PASTE_DATABASE_ID_HERE`.
Схему накочувати не треба: Worker сам доводить свою базу до `schema.sql` на першому
запиті після кожного деплою (`worker/schema.js`) — таблиці, колонки, індекси. Те саме
вручну, якщо колись знадобиться (безпечно повторювати, все `IF NOT EXISTS`, але нових
колонок у старі таблиці воно не додає — це робить лише Worker):

```
npx wrangler d1 execute overhuman --remote --file=schema.sql
```

## 2. Деплой

```
npx wrangler deploy
```

Застосунок стане доступним на `https://overhuman.<твій-субдомен>.workers.dev` — безкоштовно.

Щоб деплой ішов сам із кожним пушем: Workers & Pages → твій Worker → Settings →
Builds → Connect → цей репозиторій. Build command лишається порожнім,
deploy command `npx wrangler deploy`.

## 3. Посилання Hevy: справжній браузер для Worker'а

Сторінка спільної програми в Hevy малюється в браузері: `fetch()` з Worker'а
отримує порожню оболонку без жодної вправи. Щоб посилання читалось, Worker
відкриває ту саму сторінку в **справжньому браузері** на краю Cloudflare
(Browser Rendering) і бере з результату або JSON програми, або самі слова
сторінки — те, що людина скопіювала б руками.

Це є на безкоштовному плані Workers: **10 хвилин браузерного часу на добу**,
3 паралельні браузери. Сторінка встигає за дві-три секунди, тобто близько
сотні імпортів на день.

Треба два секрети:

```
npx wrangler secret put CF_ACCOUNT_ID
npx wrangler secret put CF_BROWSER_TOKEN
```

- `CF_ACCOUNT_ID` — Account ID з головної сторінки Cloudflare (праворуч,
  під списком доменів).
- `CF_BROWSER_TOKEN` — My Profile → API Tokens → Create Token → Custom token,
  єдине право **Browser Rendering: Edit**, Account Resources — цей акаунт.

Поки їх немає, нічого не ламається: посилання просто не читається, і
застосунок показує ті самі ручні способи, що й раніше — скопіювати текст
сторінки, ключ API Hevy або скриншот.

## 4. Пошта

```
npx wrangler secret put RESEND_API_KEY

# --- помічник імпорту (необовʼязково) ---------------------------------------
# Без цих ключів маршрути відповідають {off:true}, а застосунок працює на
# розпізнавачі, що живе на телефоні. Ключі в клієнт не потрапляють ніколи.
npx wrangler secret put AI_IMPORT_KEY        # Claude
npx wrangler secret put DEEPSEEK_API_KEY     # запасний

# --- база загальних продуктів USDA (необовʼязково) ---------------------------
# Повний склад (амінокислоти, вітаміни, мінерали) на сторінці продукту.
# Без ключа працює DEMO_KEY: USDA обмежує його ~30 запитами на годину з адреси.
# Ключ безкоштовний: https://fdc.nal.usda.gov/api-key-signup
npx wrangler secret put FDC_API_KEY

# Порядок, моделі та стелі витрат — у wrangler.toml [vars]:
#   AI_PROVIDERS="claude,deepseek"  AI_IMPORT_MODEL="claude-haiku-5-5"
#   DEEPSEEK_MODEL="deepseek-flash"
#   AI_STRONG_DAY="30" (Sonnet і сильніші, на людину за добу; Haiku і DeepSeek — без ліміту)
#   AI_BURST_MIN="10"  AI_BURST_HOUR="120"  AI_USER_DAY_USD="2"  (захист від зловживань)
#   AI_DAY_USD="5" (сигнал: лист на ALERT_EMAIL)  AI_DAY_USD_MAX="25" (запобіжник)
#   Що кожна означає — SECURITY.md, «Стелі витрат».
#
# Перевірити, що й скільки коштувало:
#   npx wrangler d1 execute overhuman --remote --command \
#     "SELECT provider, model, COUNT(*) n, ROUND(SUM(usd),4) usd FROM ai_calls \
#      WHERE created_at > strftime('%s','now','-1 day')*1000 GROUP BY 1,2"

```

Ключ для цього проєкту вже створений у Resend під назвою `OVERHUMAN`
(права лише на відправку). Якщо загубиться — створи новий там же, старий відклич.

Поки ключ не заданий, код входу не надсилається, а пишеться в лог Worker'а
(`npx wrangler tail`) — цього досить, щоб розробляти.

Відправник — `no-reply@overhuman.app`. Домен уже доданий у Resend
(регіон eu-west-1), лишилось додати чотири DNS-записи в Cloudflare.
**Усі — DNS only, сіра хмарка.** Cloudflare проксіює CNAME за замовчуванням,
а проксійований запис Resend не побачить.

| Тип | Імʼя | Значення | Пріоритет |
|---|---|---|---|
| TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCuSwxQPQImq4MJG+3ln9MWBAHmWzGLKW+C2p6ZFbkYN5K8TOzxJGYJEeFvhty5i2ATmV//E73i4pMnOV6OA0xQW1HeNlTkgJzio3XmrjLLIWGpUi0VMrWevRnd+AsjoDv1en1iSVRJm8/3SrsgtW+RLq9wcTOu2GXxQL9LCMcA2QIDAQAB` | — |
| MX | `send` | `feedback-smtp.eu-west-1.amazonses.com` | 10 |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` | — |
| CNAME | `rsend` | `send.forge.rmta.net` | — |

Поки домен не верифіковано, постав у `wrangler.toml` закоментований рядок
із пісочницею `onboarding@resend.dev` — вона доставляє тільки на адресу
власника акаунта Resend.

## 5. Свій домен для застосунку

Після `wrangler deploy`: Workers & Pages → overhuman → Settings → Domains &
Routes → Add → Custom domain → `overhuman.app`. Сертифікат Cloudflare
випустить сам.

## Ліміти безкоштовних тарифів

| Сервіс | Безкоштовно |
|---|---|
| Workers | 100 000 запитів на день |
| D1 | 5 ГБ, 5 млн читань на день |
| Resend | 3 000 листів на місяць, 100 на день |

Для застосунку, яким користуються ти й кілька друзів, платити не доведеться.
