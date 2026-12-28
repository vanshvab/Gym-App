# Reading a supplement's label from a photo: switched off, kept

Ivan, 28 Dec 2026: «Просто його вимкни, десь винеси, може, на іншу лінію чи ще щось, щоб воно десь було, щоб при потребі
його можна було включити. Але не видаляй повністю.»

The code, its strings and its tests stay. The switch is `SUPP_AI.label`, `false` on the phone
(`public/js/domain/supplements.js`) and on the server (`worker/supp-lookup.js`). Off, no screen leads to it, the route
answers `{off:true, reason:'gone'}` and nothing is sent. Food labels are another feature and are not touched.

To turn it on, in this order:

1. Show Ivan the words below and get his yes.
2. Put each row back into the AI table of `public/privacy.html`, `public/uk/privacy.html`, `public/no/privacy.html`, after the
   food label's row, with the new date of the policy. The AI consent (`consent.ai.what`) already names a label.
3. Set both switches to `true` in one commit (`test/worker-supp-label.test.js` holds them equal).

**EN**

```html
<tr><td>Reading a supplement label ("Scan the label" on your own supplement)</td><td>Only after you take or pick it: the photo of the label. Not your name, email or the rest of your list. It is for supplements, so please do not send a photo of a medicine: it would still reach the AI, which is told to read nothing from it. Answers are cached by the picture, not by person.</td><td>Anthropic only (Claude Haiku; Claude Sonnet if Haiku is busy)</td></tr>
```

**UK**

```html
<tr><td>Читання етикетки добавки («Сканувати етикетку» у своїй добавці)</td><td>Лише після того, як ти знімеш чи обереш фото: фото етикетки. Без твого імені, пошти й решти списку. Це для добавок, тож, будь ласка, не надсилай фото ліків: воно все одно потрапить до AI, який має вказівку нічого з нього не читати. Відповіді кешуються за фото, а не за людиною.</td><td>Лише Anthropic (Claude Haiku; Claude Sonnet, якщо Haiku перевантажена)</td></tr>
```

**NO**

```html
<tr><td>Lesing av etiketten på et kosttilskudd («Scan the label» på ditt eget kosttilskudd)</td><td>Bare etter at du har tatt eller valgt det: bildet av etiketten. Ikke navnet ditt, e-posten eller resten av listen. Dette er for kosttilskudd, så ikke send bilder av medisiner: Bildet når likevel fram til KI-en, som har beskjed om ikke å lese noe fra det. Svar mellomlagres etter bildet, ikke etter person.</td><td>Bare Anthropic (Claude Haiku; Claude Sonnet hvis Haiku er opptatt)</td></tr>
```
