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

## 3. Hevy: лише офіційні шляхи

Hevy приходить у застосунок двома шляхами: ключ API Hevy самої людини
(`/api/import/hevy`, ключ ніде не зберігається) і файл експорту CSV, який
читається на телефоні. Посилання Hevy не відкриваються: читати сторінки сайту
Hevy — це скрейпінг (рішення Івана, 20 грудня). Два секрети Cloudflare
(Account ID і токен Browser Rendering), що відкривали ці сторінки в
справжньому браузері, більше не потрібні: їх можна видалити командою
`npx wrangler secret delete`.

## 4. Пошта

```
npx wrangler secret put RESEND_API_KEY

# --- вхід з Apple (сайт і застосунок з App Store; worker/apple.js) --------------------
# Перші три спільні. Без APPLE_WEB_CLIENT_ID кнопки немає на сайті; без APPLE_CLIENT_ID — в застосунку для iPhone, і Google
# там теж схований. Кнопці на сайті потрібні ще файли Apple «Logo – Sign in with Apple» (з текстом, середній розмір,
# developer.apple.com/design/resources): public/img/apple/logo-black.svg і logo-white.svg, без змін.
# На developer.apple.com: App ID з увімкненим Sign in with Apple → Services ID, прив'язаний до нього; домен overhuman.app,
# Return URL https://overhuman.app/api/auth/apple/callback. Для прихованих адрес: Services → Sign in with Apple for Email
# Communication → домен overhuman.app і no-reply@overhuman.app. Server-to-Server Notification Endpoint в App ID:
# https://overhuman.app/api/auth/apple/events
npx wrangler secret put APPLE_TEAM_ID        # Team ID, 10 знаків
npx wrangler secret put APPLE_KEY_ID         # Key ID ключа Sign in with Apple
npx wrangler secret put APPLE_PRIVATE_KEY    # увесь текст файлу .p8
npx wrangler secret put APPLE_CLIENT_ID      # Bundle ID застосунку
npx wrangler secret put APPLE_WEB_CLIENT_ID  # Services ID сайту
# --- акаунт перевіряльника магазинів (worker/review.js) ------------------------
npx wrangler secret put REVIEW_EMAIL         # окрема адреса, якою ніхто не користується
npx wrangler secret put REVIEW_CODE          # шість випадкових цифр

# --- помічник імпорту (необовʼязково) ---------------------------------------
# Без цих ключів маршрути відповідають {off:true}, а застосунок працює на
# розпізнавачі, що живе на телефоні. Ключі в клієнт не потрапляють ніколи.
npx wrangler secret put AI_IMPORT_KEY        # Claude — єдиний провайдер ШІ

# --- база загальних продуктів USDA (необовʼязково) ---------------------------
# Повний склад (амінокислоти, вітаміни, мінерали) на сторінці продукту.
# Без ключа працює DEMO_KEY: USDA обмежує його ~30 запитами на годину з адреси.
# Ключ безкоштовний: https://fdc.nal.usda.gov/api-key-signup
npx wrangler secret put FDC_API_KEY

# Порядок, моделі та стелі витрат — у wrangler.toml [vars]:
#   AI_PROVIDERS="claude"  AI_IMPORT_MODEL="claude-haiku-5-5"
#   AI_STRONG_DAY="30" (Sonnet і сильніші, на людину за добу)
#   AI_BURST_MIN="10"  AI_BURST_HOUR="120"  (захист від зловживань)
#   AI_MONTH_USD="2"  AI_MONTH_CLAUDE_USD="1"  AI_MONTH_OPENAI_USD="1" (на людину за календарний місяць)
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

## 6. Переїзд в інший акаунт Cloudflare

На час копіювання база не має змінюватися. Секрет `MOVE_PAUSE` зі значенням `1`
ставить сервер на паузу: сторінка відкривається, `/api/*` відповідає 503,
нагадування не йдуть, записи лишаються на телефоні й синхронізуються потім.
Це секрет, а не змінна, бо змінну зняв би наступний деплой.

1. Новий акаунт: порожня база, `MOVE_PAUSE=1`, усі секрети старого Worker.
2. Старий акаунт: `MOVE_PAUSE=1`. Від цієї миті база не змінюється.
3. `npx wrangler d1 export <база> --remote --output=move.sql` у старому акаунті,
   далі `node scripts/d1-split.js move.sql ready.sql` (D1 не приймає команд, довших
   за 100 000 байтів, а довга історія людини саме така),
   `npx wrangler d1 execute <нова база> --remote --file=ready.sql` у новому.
   Порівняй кількість рядків у кожній таблиці. Обидва файли містять дані
   людей: не в репозиторій, і видали їх, щойно числа зійшлися.
4. Перенеси домен, додай його до нового Worker, видали `MOVE_PAUSE` там.
   На старому пауза лишається: інакше нагадування прийдуть двічі.

## 7. Людина не може увійти: акаунт Apple видалено, а пошта була прихована

Прихована адреса Apple зникає разом з акаунтом Apple, тож ні кнопка, ні код на пошту вже не відкриють акаунт.
Дані в ньому лишаються. Людина пише на hello@overhuman.app.

1. **Спершу без нас, якщо записи ще на телефоні.** На екрані входу: «Дані на телефоні» → «Зберегти у файл». Лише коли
   файл збережено: там само «Стерти їх», увійти з новою поштою й відкрити цей файл в «Імпорт і дані». Новий акаунт
   отримає записи, але не друзів і чат.
2. **Інакше — нова пошта для того самого акаунта.** Попроси нікнейм, стару приховану адресу (…@privaterelay.appleid.com)
   і нову. Одного нікнейма не досить: його бачать друзі. Без старої адреси, що збігається з акаунтом, пошту не міняй.
3. Напиши на стару адресу, що просять змінити пошту, і зачекай сім днів. Хтось відповів, що не просив, — не міняй.
4. Переконайся, що на нову адресу акаунта немає, і зміни її:

```bash
npx wrangler d1 execute overhuman --env legacy --remote --command \
  "UPDATE users SET email = 'нова' WHERE email = 'стара' AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'нова')"
```

5. Людина входить кодом на нову пошту. У відповіді не пиши нічого з її записів.

## Ліміти безкоштовних тарифів

| Сервіс | Безкоштовно |
|---|---|
| Workers | 100 000 запитів на день |
| D1 | 5 ГБ, 5 млн читань на день |
| Resend | 3 000 листів на місяць, 100 на день |

Для застосунку, яким користуються ти й кілька друзів, платити не доведеться.
