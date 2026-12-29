# Logos of connected services

Ivan, 29 Dec: «І ти чого не використовуєш іконки під Zwift, … під Cloud, під Apple Health, Health Connect … То має бути
свої логотипи», then «Також Garmin та інші». The rule that stays (ground rules 6.3, Ivan 11 Dec): a partner's logo only by
its own rules and only from its own source, never redrawn. Until a service allows it, its row keeps our neutral line icon.

The one place a logo is switched on is `CONN_LOGO` in `public/js/ui/screen-connect.js`; its files live in
`public/img/brand/`, unchanged. `test/connect-services.test.js` fails on any other bitmap on the Connections screen.

| Service | Logo now | What its owner's rules say (checked 29 Dec 2026) | What turns it on |
|---|---|---|---|
| Health Connect | **Yes**, Google's file `health_connect_logo.png` (192 px), on white or very light grey | [Health Connect UI guidelines](https://developer.android.com/health-and-fitness/guides/health-connect/design/ui-guidelines), "Assets": icons on white or very light grey (black if needed), transparent background | Done |
| Apple Health | No | Apple's *Developer Artwork License for HealthKit* (in `Icon-Apple-Health.dmg`, [Design Resources](https://developer.apple.com/design/resources/#technologies)): only inside an **iOS app** that uses HealthKit, only for Apple Developer Program members, never on a website. [HIG, HealthKit](https://developer.apple.com/design/human-interface-guidelines/healthkit): the name "Apple Health" beside it, not a button, unchanged, no smaller than the other icons, clear space 1/10 of its height | The native iOS app reading HealthKit (not built, `docs/team/handoffs/store-app.md`). The icon is bundled in the app, never served from `public/` |
| Garmin | No | [Garmin Connect brand guidelines](https://developer.garmin.com/brand-guidelines/connect/): logos and badges are for licensees with a **commercially available** Garmin Connect integration, unaltered; blue #11A9ED, black or white | Garmin's approval of the developer application (applied 24 Dec), then its kit from the portal |
| Claude | No | [Anthropic trademark guidelines](https://www.anthropic.com/legal/trademark-guidelines): logos only where Anthropic permits it in writing, in materials it approved; it supplies the files. Ask: marketing@anthropic.com | Anthropic's written yes (needs Ivan's yes to write) |
| Zwift | No | Its community logos are for fans, not products; anything else is cleared by partnerships@zwift.com. The integration is closed until spring 2027 | Zwift's yes, with the integration |
| Wahoo | No | Its agreement asks for its logo and links once connected, by its Media Kit | Wahoo's answers (letter of 24 Dec), then the Media Kit |
| Suunto | No | "Suunto compatible" logo and a link to suunto.com on the connection screen | Suunto's approval |
| Polar, Hammerhead, COROS | No | Rows are not shown (`docs/legal/connection-terms.md`) | Their approval and guidelines |
