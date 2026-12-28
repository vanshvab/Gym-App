# Giving Pro (gift) — handoff, 28 Dec

State: built and tested, not sold. The look is the one Ivan approved on 28 Dec 06:54 («Клас, мені подобається. Додаємо
його, працюємо з ним»): box C (graphite, light from inside, thin violet ribbon, the OVERHUMAN wordmark), one box for every
occasion, the occasion is the greeting only.

- Price (Ivan, 28 Dec 05:41): first month the monthly price, each next month 10 % cheaper than the one before, up to 12
  months; after a year a twelfth of the yearly price per month. 3 mo 241, 6 mo 417, 12 mo 639, 24 mo 1288 kr.
  Server decides (`worker/gift.js giftPrice`), the page previews (`public/js/domain/gift.js giftTotal`); one test holds them equal.
- Server: `worker/gift.js`, table `pro_gifts` (schema.sql). Routes gift/inbox, gift/create, gift/open, gift/claim; only the
  account's own gifts; billing rate limit. gift/create checks the whole order and answers `gift.soon` (503): nothing is
  sold until payments are connected (ground rules). Opening writes one `billing_subs` row, source 'friend'; on top of a
  running Pro it starts when that one ends. Erasure: `pro_gifts` in ERASE (words, mail hash and link go).
- Page: `public/js/ui/screen-gift.js`, screen 'gift' in steps (start, who, mail, len, card, check, mine, open).
  `proGiftRow()` is drawn by the Pro page (`proGiftDoor`, PR #685); `giftAct(p)` on a friend's profile while Pro is shown,
  outside store apps. Pictures: `public/img/gift/` (made on Ivan's Recraft account; wordmark composited from mail-mark.png).
- Open: the gift's own one-time Stripe payment and its webhook (marks `paid`, sends the letter); the gift letter itself;
  store apps (Apple/Google IAP gifting) — all wait for payments to be connected, with Ivan.
- Tests: test/worker-gift.test.js (server, prices by hand, stranger gets nothing), test/gift-screens.test.js (the flow).
