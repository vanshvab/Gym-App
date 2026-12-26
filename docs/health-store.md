# Apple Health and Health Connect: the plan

Asked for by Ivan on 24 December 2026: workouts, pulse, sleep and weight, without any partner. **A plan. No code, and none
of the texts below is in the app, until Ivan's yes.** It builds on what he confirmed on 10 December (`claude/handoff/stores.md`):
day summaries go into `ST.daily` in Garmin's shape, our own rules count from them, and nothing of it ever goes to AI.

Only the store apps can read these; the website cannot. They bring Apple Watch, Samsung, Amazfit and whatever else writes there.

## What we ask to read

One permission for each kind of data, and only what a screen uses. Google: "Permissions that are not required for a health app
to perform its core functionality should not be requested" ([policy](https://support.google.com/googleplay/android-developer/answer/12261419)).

| What | iPhone | Android | Where it goes | Why |
|---|---|---|---|---|
| Workouts: kind, start, length, distance, energy | workouts | `READ_EXERCISE`, `READ_DISTANCE`, `READ_ACTIVE_CALORIES_BURNED` | `ST.activities`, through the importer that files use | training history and load |
| Pulse during those workouts | heart rate | `READ_HEART_RATE` | average, highest and time in zones of that workout. The all-day pulse is not kept | load by pulse |
| Resting pulse | resting heart rate | `READ_RESTING_HEART_RATE` | `ST.daily[date].rhr` | recovery |
| Sleep | sleep analysis | `READ_SLEEP` | `ST.daily[date].sleep` | recovery |
| Weight | body mass | `READ_WEIGHT` | the weight log (`ST.profile.bw`) | calorie and training figures |

**Second step, asked for when it is built:** HRV. The iPhone gives it as SDNN and Android as RMSSD, which is also Garmin's
way. They are different numbers for the same night, so each needs a norm of its own and they never share a chart line.

**Never asked for:** routes and location (postponed), cycle, medicines, blood values, clinical records, mood, food. Writing our
workouts into Health was confirmed on 10 December; it is a separate permission and a separate later step.

## How it behaves

- **Asked when needed.** Settings → Connections → Apple Health or Health Connect: our screen says what and why, then the phone's
  own window opens. A no changes nothing else in the app.
- **The iPhone does not tell us about a no.** Apple: "your app doesn't know whether someone granted or denied permission to read
  data" ([Apple](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data)). So we never write "refused"
  there; when nothing comes, we say where to look. Android does say which permissions are on.
- **How far back.** On connecting, the last 30 days: that is what Health Connect gives without one more permission
  ([Android](https://developer.android.com/health-and-fitness/guides/health-connect/develop/read-data)). On an iPhone a person may
  allow only recent data. Older history comes from files, and the screen says so.
- **When.** While the app is open, when it comes back to the front. No background reading in the first version: a locked iPhone
  keeps this store closed anyway, and Android wants a separate permission.
- **What was changed or deleted there.** Each time, the last 30 days are read again and compared by the phone's own id: a
  changed record is updated, a missing one is removed here with a tombstone. An empty answer to a kind that had records removes
  nothing: on an iPhone it may only mean that access was turned off.
- **The same workout twice.** Garmin, Wahoo and Polar write into Health too. A workout goes through the same check as files
  (`domain/act-merge.js`); one that came straight from the device or a file wins, and Health only fills what is missing. What we
  wrote there ourselves is skipped by its source.
- **One source for one number.** For a night, a resting pulse or a weight: what the person typed, then the device's own
  connection or file, then Health. Two sources are never averaged or added. Inside Health one night comes from one source: the one with sleep stages, then the longest.

## Where it goes, and where it never goes

| | |
|---|---|
| The phone | yes |
| The account's copy on our server | only with the consent `sync` the app already asks for; its text must name Health |
| AI: weekly report, explanations, coach chat | **never, not even with consent.** Apple: "Even with permission, you can only share information to a third party if they also provide a health or fitness service to the user" ([Apple](https://developer.apple.com/documentation/healthkit/protecting-user-privacy)) |
| The Claude connector (`worker/mcp.js`) | never, for the same reason |
| Friends, the feed, shared pictures, plan contests | never |
| A coach | not in the first version. Later only with a separate permission from the person |
| Ads, sale, iCloud | never. Apple forbids each |

So every record carries `via: 'health'`, the day's readings a list of which ones came this way (as `gk` does for Garmin), and a
weight the same mark. **The weekly report today sends the weight trend and averages of sleep, HRV and resting pulse from imported
files: it must leave these out first**, before anything is read. So must `explainBrief`, which sends body weight, `worker/mcp.js` and the feed. A figure counted from both is left out whole.

## Disconnecting

An iPhone app cannot take its own permission back; the person does it in Health. Our button does what we can:

1. Reading stops at once, on this phone.
2. Everything that came from Health is deleted from the phone and from the account's copy: workouts, nights, resting pulse, weights.
   Each goes with a tombstone, so another device does not bring it back.
3. A workout from another source keeps its own data and loses only what Health had filled in. What the person typed stays.
4. Nothing in Apple Health or Health Connect is touched.
5. The screen says how many records will go **before** the confirming tap, and then shows the way to turn access off.

Health belongs to one phone. Disconnecting on it removes the records everywhere, because the account is shared. Deleting the
OVERHUMAN account deletes them as it deletes the rest.

## Texts for Ivan's yes

The Ukrainian is a translation of the English. The iPhone's name is Apple Health, Android's is Health Connect; each phone shows only its own.

| Where | English | Ukrainian |
|---|---|---|
| Phone's window, iPhone | OVERHUMAN reads your workouts, pulse, sleep and weight to show them next to your training and count your load and recovery. | OVERHUMAN читає твої тренування, пульс, сон і вагу, щоб показати їх поруч із тренуваннями й рахувати навантаження та відновлення. |
| Our screen, title | Apple Health | Apple Health |
| What it does | Workouts, pulse, sleep and weight from your watch and scales come here by themselves. | Тренування, пульс, сон і вага з годинника й вагів приходять сюди самі. |
| Where it goes | They stay on your phone and in your account's copy, if you keep one. They never go to AI, friends or advertisers. | Вони лишаються на телефоні й у копії твого акаунта, якщо вона ввімкнена. Вони ніколи не йдуть до AI, друзів чи рекламодавців. |
| Choice | On the next screen you choose what to allow. | На наступному екрані ти обираєш, що дозволити. |
| Old history | The last 30 days come at once. Add older workouts from files. | Останні 30 днів прийдуть одразу. Давніші тренування додай із файлів. |
| Button | Connect Apple Health | Підключити Apple Health |
| Nothing came, iPhone | Nothing has come yet. Check what is allowed: Health → your photo → Apps → OVERHUMAN. | Поки нічого не прийшло. Перевір, що дозволено: Здоровʼя → твоє фото → Програми → OVERHUMAN. |
| Disconnect, question | Disconnect Apple Health? {n} records that came from it will be deleted here. Nothing is deleted in Apple Health. | Відключити Apple Health? Тут буде видалено записи, що прийшли з нього: {n}. В Apple Health нічого не зникне. |
| After it | Deleted. To close access completely: Health → your photo → Apps → OVERHUMAN. | Видалено. Щоб закрити доступ зовсім: Здоровʼя → твоє фото → Програми → OVERHUMAN. |

The path in Health is from [Apple's help](https://support.apple.com/en-us/108779); the exact Ukrainian words are checked on a real iPhone.
The privacy page needs a section "Apple Health and Health Connect" saying the same as the two tables above; Android also wants it
to open from its permission window.

## With what

[`@capgo/capacitor-health`](https://github.com/Cap-go/capacitor-health) 9.0.1: free, MPL-2.0 (we may use it; changes to its own files would have
to be published), for Capacitor 9, both phones. It gives each record's source and id, which is what the plan needs. Two things to handle:

- Its Android part asks for more than we use, such as blood oxygen, breathing and every write permission. We strike those out, and a test holds the final list.
- It has no list of deletions, which is why the last 30 days are compared again.

`@perfood/capacitor-healthkit` is for Capacitor 4, `capacitor-health` 8.4.0 was made for 8. If the chosen one fails on a real phone, we write
our own small reader for these five kinds.

## Sex, date of birth and height (Ivan, 24 Dec; not built yet)

The profile fills itself where it can. The name and photo come with the sign-in; these three never do: we do not ask Google or Apple's
sign-in for them. On the iPhone they can come from Apple Health (`biologicalSex`, `dateOfBirth`, `height`), under these rules:

- Its own question, apart from the one for activities: what is read, what for (calorie and heart-rate formulas), and that it can be refused.
- Only into an empty field, shown before it is saved, since sex cannot be changed in the app afterwards. What a person entered is never replaced.
- Read once when asked, not watched. Apple does not tell an app that a read was refused, so nothing found just leaves the field to fill by hand.
- Same guards as the rest of Health data: `via: 'health'` travels with the value, and the privacy page names it before it is switched on.
- Health Connect on Android has height only; the other two stay by hand there.

## Order, in small steps

1. The guards first: `via: 'health'` kept out of AI, the connector and the feed. Tests with the guard taken out must turn red.
2. Pure reader `domain/health-source.js`: samples in, activities and days out. Tests on a real, de-identified Health export (Ivan's rule: no invented rows).
3. Reading, comparing, disconnecting, on both phones; the screens after a mockup and Ivan's yes.
4. The privacy page and the consent text, in the same change that turns it on.
5. The stores: HealthKit ticked in the App ID and the app's entitlement (then the archive must be signed too, `native/ios/archive.sh`);
   Google's Health apps declaration, one reason for each kind.
6. A week on a real iPhone and a real Android phone before anyone else gets it.

**HealthKit is not ticked in the App ID for the first TestFlight build:** that build does not read Health.

## Questions for Ivan

1. The texts above: yes?
2. Disconnecting deletes what came from Health, as with Garmin: yes? (Keeping it would be the other way.)
3. First version without HRV, then HRV as its own step: yes?

## Not checked

Which of a workout's figures the iPhone gives with the workout permission alone. How the chosen part behaves on a real phone. Google's
section on Health Connect data was read only in summary; it is read in full before the declaration is filed.
