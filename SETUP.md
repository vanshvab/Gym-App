# Налаштування OVERHUMAN

Три кроки. Два безкоштовні, третій — коли захочеш впустити друзів.

## 1. База даних

У новому акаунті Cloudflare:

```
npx wrangler d1 create overhuman
```

Вивід містить `database_id` — встав його у `wrangler.toml` замість `PASTE_DATABASE_ID_HERE`.
Далі накати схему:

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

## 3. Пошта

```
npx wrangler secret put RESEND_API_KEY
```

Поки ключ не заданий, код входу не надсилається, а пишеться в лог Worker'а
(`npx wrangler tail`) — цього досить, щоб розробляти.

Відправник за замовчуванням — пісочниця `onboarding@resend.dev`. Вона
безкоштовна й не потребує нічого, але доставляє **тільки на адресу власника
акаунта Resend**. Для інших людей потрібен домен, який ти контролюєш: додаєш
його в Resend, Resend дає SPF і DKIM записи, ти ставиш їх у DNS. Після
верифікації міняєш `MAIL_FROM` у `wrangler.toml`.

## Ліміти безкоштовних тарифів

| Сервіс | Безкоштовно |
|---|---|
| Workers | 100 000 запитів на день |
| D1 | 5 ГБ, 5 млн читань на день |
| Resend | 3 000 листів на місяць, 100 на день |

Для застосунку, яким користуються ти й кілька друзів, платити не доведеться.
