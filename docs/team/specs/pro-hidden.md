# Pro: hidden 24 Dec, shown again 25 Dec 2026 (Ivan)

**Now:** Ivan, 25 Dec: «Ну тоді включай, вмикай про.» The date is in both blocks, nothing is sold until
Stripe is connected. Since 29 Dec `PRO_SPLIT` is `"1"` (Ivan: «У кого немає підписки… вона буде показуватися, але її не можна буде використати… попап: перейдіть на Pro або Max», «для будь-якої функції»): the free plan's limits hold for an account whose free months are over, and a closed thing opens `proOpen(why)`'s short window. There is no button to buy and the Pro screen says so. The day Pro can be bought the date is set anew, so nobody's free months run
out before there is anything to buy. Held by `test/pro-on.test.js`; below is how it was hidden and how to hide it again.

Ivan: «Pro ХОВАЄМО й відкладаємо, нічого не видаляємо.» No date. Code, tables, tests, pictures and the places of the first 30 stay.

## The one switch
`PRO_LAUNCH` in `wrangler.toml`, empty in both blocks. Empty or unreadable: nothing is limited or sold, and `GET billing/me` / `billing/plan` answer
`shown:false`, so the page draws no Plan row, label, card, price or Pro screen (`proShown()`, `public/js/core/pro.js`); a way to the Pro screens opens the
first tab. Until the server has answered, and offline, the page shows nothing either. The owner's list stays in Admin (`adminPro`).
`npx wrangler deploy` replaces the variables with the file's (no `keep_vars`), so a value typed into the dashboard lives only until the next deploy.
Held by `test/pro-hidden.test.js`, with the clock at 2 January 2027.

## The day Pro returns (only on Ivan's word)
1. The date in both blocks. The first 30 have 12 months from that date, accounts older than it 3 months, newer ones 14 days (`worker/billing.js`).
2. The two lines below go back to `public/privacy.html`, after Google, with the page's date; `test/docs-match-code.test.js` is red until they are there.
   If what they describe has changed since, the wording is checked first.
3. `test/pro-hidden.test.js` holds the opposite and is replaced.

## The privacy page's lines, word for word
English:
```html
  <li><b>Stripe</b>, only if you buy OVERHUMAN Pro. Pro cannot be bought yet, so today Stripe receives nothing about you. When you order, you pay on Stripe's own page, where Stripe may also call itself Link. We send Stripe your email address, an account number that does not name you, your language, the plan and when you asked for Pro to start. We receive the plan, the amounts and the dates, never your card number. Stripe takes the payment as a controller of its own, for fraud checks and its legal duties.</li>
```
Ukrainian:
```html
  <li><b>Stripe</b> — лише якщо ти купуєш OVERHUMAN Pro. Купити Pro ще не можна, тож сьогодні Stripe нічого про тебе не отримує. Коли ти оформлюєш замовлення, оплата проходить на сторінці самого Stripe, де він може називатися ще й Link. Ми передаємо Stripe твою пошту, номер акаунта, який не називає тебе, мову, план і час, коли ти просиш почати дію Pro. Отримуємо план, суми й дати, але ніколи номер картки. Stripe приймає оплату як самостійний контролер: для перевірок на шахрайство й своїх юридичних обовʼязків.</li>
```
