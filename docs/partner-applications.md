# Applications to every company, ready to paste

Generated texts, one place. For the owner: only they can sign, and keys go into the server by their own hand, never into a chat, a file or a commit.
Read on the companies' own pages on 23 December 2026. Not read, because the page was closed to us: the Hammerhead support articles, both COROS articles, Suunto's agreement. Forms behind a login may call a field something else.
The website to give everywhere is `https://overhuman.app/about`: the home page is only a sign-in form.
Confirmed by Ivan, 23 Dec: a paid subscription is planned, up to 900 people in the first year.
Order of applying (Ivan, 24 Dec): Garmin and Wahoo first, because people there decide; Polar and Hammerhead are self-service; a letter to MyWhoosh; Zwift in March 2027; Withings later.
The server side of Wahoo, Polar and Hammerhead is built and off until its keys are set (`docs/links.md`). It ran only against a stand-in so far.
Garmin's setup after approval is in `garmin-application.md`; the plan is `docs/team/specs/devices.md`.

| Company | When | What it gives |
|---|---|---|
| Garmin | Apply now | Тренування, сон, HRV і стрес із годинника приходять самі. Планові тренування йдуть на годинник, якщо Garmin дасть і Training API. |
| Wahoo | Apply now | Заїзди з ELEMNT і заплановані тренування на нього. Розглядають люди, строк не названо. |
| Suunto | Apply now | Тренування, сон і відновлення з годинника; планові тренування через SuuntoPlus Guides. Обіцяють відповідь за два тижні. |
| Polar | Self-service, now | Тренування, сон і HRV, лише нові після підключення. Планові тренування надіслати не можна. Без розгляду: ключ створюєш сам. |
| Hammerhead Karoo | Self-service, now | Заїзди з Karoo і планові тренування на нього файлом. Без розгляду, потрібен акаунт Hammerhead і логотип SVG. |
| COROS | Later | Просять компанію з уже наявними користувачами. Подавати, коли буде що показати. |
| Zwift | Later | Заявки закриті до весни 2027. Нагадаю у березні. Доти працює файл .ZWO. |
| WHOOP | Later | Відновлення, сон, тренування. Потрібна членська підписка WHOOP; без схвалення лише 10 людей. |
| Oura | Later | Сон, HRV, відновлення. Без схвалення лише 10 людей; ШІ дозволено тільки через їхній сервіс. |
| Withings | Later | Вага з розумних вагів. З 13 жовтня 2026 передача даних стороннім застосункам потребує платного Withings+, з винятками, зокрема для давніх акаунтів. Умов для партнерів ми не читали: вони за входом. |
| Google Health (Fitbit) | Later | Сон, пульс, тренування з Fitbit і Pixel Watch. Для понад 100 людей щороку потрібен аудит на 500–4500 доларів. |
| MyWhoosh | Later | Відкритої програми немає, є лише домовленість напряму. Доти працює файл .ZWO. |
| ROUVY | Later | Відкритої програми немає, є лише домовленість напряму. Доти працює файл .ZWO. |
| Apple Health і Health Connect | With the native apps | Apple Watch, Samsung, Amazfit та інші. Окремої заявки немає: доступ дають разом із застосунком для телефона. |

Strava is not on the list: its policy forbids any AI use, shows data only to that person and limits a cache to seven days.

## The company, for every form

- **Company name:** Shvab Systems
- **Legal form:** Sole proprietorship (enkeltpersonforetak), registered in Norway, org. no. 931 868 535
- **App name:** OVERHUMAN
- **Website:** https://overhuman.app/about
- **Privacy policy:** https://overhuman.app/privacy
- **Terms:** https://overhuman.app/terms
- **Support and contact email:** hello@overhuman.app
- **Address:** Flatekvålsvegen 94
- **City, postal code, country:** Skulestadmo, 5710, Norway
- **Job title:** Founder

## Garmin

Apply now · https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/

**Primary business service**

> Consumer fitness software

**Industry**

> Health and fitness

**App overview**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. With the person's consent we read activity summaries, sleep, HRV, stress and Body Battery, and daily summaries, so that people who wear a Garmin watch see their recovery next to their training without exporting files. Each reading is shown with its source, "Garmin [device model]". We do not use GPS tracks or location.

**Training API, if asked**

> People can send a planned workout to Garmin Connect so that it runs on the watch: strength workouts with exercises, sets, target reps, weight and rest, and structured rides and runs with steps and power, pace or heart rate targets. A workout is sent only when the person chooses it and has allowed the transfer. A changed plan replaces what was sent, and a deleted one is removed.

**Business model**

> A consumer app sold directly to the people who use it; it is free today, and from January 2027 a paid plan with more features is offered beside the free one. Connecting Garmin will not carry a charge of its own. No advertising and no data sales.

**Vendors, including analytics and AI providers**

> Cloudflare: hosting, the database, and counting visits to the site without cookies (never what a person records). Resend: sends the sign-in email. Google: only if the person chooses Sign in with Google. Anthropic: optional AI features, off until the person agrees; Garmin data is not sent to them. No advertising networks.

**APIs**

> Health API, Activity API, Training API

**Expected users in the next 12 months**

> Up to 900. The app itself holds connections under the Starter limit and keeps a waiting list.

**Prior contact with Garmin**

> None

**Data handling, if asked**

> The person connects from their own account and approves it on Garmin's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it. Tokens are encrypted at rest (AES-GCM). Raw push messages are deleted once processed; the delivery log is deleted after 7 days.

**Question to send with it: AI**

> Our app has optional AI features that are off until the person agrees. We keep all Garmin data out of them. May one person's own workout summaries be shown to a language model, with that person's explicit consent, only to answer that person, with no training on them? Until you confirm in writing, nothing changes.

**Question to send with it: coach**

> We plan coach accounts. May a coach the athlete has chosen see the athlete's Garmin workouts inside our app, with the athlete's explicit consent that can be withdrawn at any time? Until you confirm in writing, a coach does not see them.


## Wahoo

Apply now · https://developers.wahooligan.com

**Send first: to wahooapi@wahoofitness.com**

> Subject: Questions before applying for the Wahoo Cloud API
>
> Hello,
>
> I run OVERHUMAN, a training app for people who lift, ride, run and swim (https://overhuman.app/about). I would like to let people connect their Wahoo account, bring completed rides into their training history and send planned workouts to their ELEMNT. Before I apply I want to be sure we fit your agreement:
>
> 1. People can also connect other brands, such as a Garmin account. Does that conflict with the clause on services competitive to Wahoo's products?
> 2. The agreement says user information may not be stored, and also encourages caching. May we keep a person's workouts in that person's own training history for as long as they stay connected, and delete them when they disconnect?
> 3. We plan coach accounts. May a coach the athlete has chosen see the athlete's Wahoo workouts, with the athlete's express consent?
>
> Thank you.
> [your name]
> Shvab Systems, Norway

**App description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. We read completed rides (the summary and the .FIT file) into the person's training history, and send structured workouts the person has planned to their ELEMNT for the day they chose.

**Redirect URI**

> https://overhuman.app/api/links/wahoo/callback

**Webhook URL**

> https://overhuman.app/api/links/wahoo/hook

**Data handling, if asked**

> The person connects from their own account and approves it on Wahoo's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it.

**Vendors, if asked**

> Cloudflare: hosting, the database, and counting visits to the site without cookies (never what a person records). Resend: sends the sign-in email. Google: only if the person chooses Sign in with Google. Anthropic: optional AI features, off until the person agrees; Wahoo data is not sent to them. No advertising networks.


## Suunto

Apply now · https://www.suunto.com/welcomepartners

**About the app**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned.

**What the integration does**

> People connect their Suunto account and their completed workouts appear in their training history, once each, and count in the training load and recovery the app shows. Later we want to send planned workouts to the watch as SuuntoPlus Guides.

**Why together**

> Our users lift as well as run and ride. They see a Suunto workout and a strength workout in one training load, and plan the week from both.

**Data handling, if asked**

> The person connects from their own account and approves it on Suunto's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it.

**Vendors, if asked**

> Cloudflare: hosting, the database, and counting visits to the site without cookies (never what a person records). Resend: sends the sign-in email. Google: only if the person chooses Sign in with Google. Anthropic: optional AI features, off until the person agrees; Suunto data is not sent to them. No advertising networks.

**Questions to send with it**

> 1. What are the rules for storing, deleting and showing Suunto data, and is there a call to revoke access when a person disconnects?
> 2. We plan coach accounts. May a coach the athlete has chosen see the athlete's Suunto workouts inside our app, with the athlete's explicit consent that can be withdrawn at any time? Until you confirm in writing, a coach does not see them.


## Polar

Self-service, now · https://admin.polaraccesslink.com

**Application description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. With the person's consent we read their completed workouts into their training history, with Polar named as the source.

**Authorization callback domain / redirect URL**

> https://overhuman.app/api/links/polar/callback

**Webhook URL (set by our server, not in the form)**

> https://overhuman.app/api/links/polar/hook


## Hammerhead Karoo

Self-service, now · https://dashboard.hammerhead.io

**App description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. We read completed rides into the person's training history and send planned workouts to their Karoo for the day they chose.

**Redirect URL**

> https://overhuman.app/api/links/hammerhead/callback

**Webhook URL**

> https://overhuman.app/api/links/hammerhead/hook

**Scopes**

> activity:read workout:write

**If there is no API tab: to hammerhead.integrations@sram.com**

> Subject: API access for OVERHUMAN
>
> Hello,
>
> I run OVERHUMAN, a training app for people who lift, ride, run and swim (https://overhuman.app/about). I would like to let Karoo riders bring their rides into their training history and send planned workouts to the Karoo (activity:read, workout:write). Could you enable API access for my account, and tell me your rules for storing ride data and showing it to a coach the rider has chosen?
>
> Thank you.
> [your name]
> Shvab Systems, Norway


## COROS

Later · https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application

**To api@coros.com**

> Subject: Partner API application: OVERHUMAN
>
> Hello,
>
> Shvab Systems (Norway, org. no. 931 868 535) runs OVERHUMAN, a training app for people who lift, ride, run and swim: https://overhuman.app/about. We would like COROS users to bring their completed workouts into one training history and to send planned workouts to their watch.
>
> Active users: [number]
> Technical contact: hello@overhuman.app
> Redirect URI: https://overhuman.app/api/links/coros/callback
> Privacy policy: https://overhuman.app/privacy
>
> The person connects from their own account and approves it on COROS's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it.
>
> Please tell us what else you need.
> [your name]


## Zwift

Later · https://forums.zwift.com/t/new-training-community-racing-api-partnership-requests-on-hold-autumn-2026-spring-2027/673637

**To zwift-link@zwift.com, March 2027**

> Subject: Training API partnership: OVERHUMAN
>
> Hello,
>
> I run OVERHUMAN, a training app for people who lift, ride, run and swim (https://overhuman.app/about). It has a structured workout builder and a training calendar, and riders already take their planned workouts to Zwift as .ZWO files. With the Training API the planned workout would be waiting in Zwift on its day, and the completed ride would return to the plan.
>
> Could you tell me how to apply now that requests are open again?
>
> Thank you.
> [your name]
> Shvab Systems, Norway


## WHOOP

Later · https://developer.whoop.com

**App description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. With the person's consent we read their recovery, sleep and workouts and show them next to their training, with WHOOP named as the source.

**Question to send with it: storage**

> May we keep a person's own recovery, sleep and workout summaries in that person's history while they stay connected, and delete them when they disconnect?

**Data handling**

> The person connects from their own account and approves it on WHOOP's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it.

**Redirect URL**

> https://overhuman.app/api/links/whoop/callback


## Oura

Later · https://cloud.ouraring.com/docs/

**App description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. With the person's consent we read their sleep, readiness and heart rate summaries and show them next to their training. Oura data is not sent to any AI feature.

**Data handling**

> The person connects from their own account and approves it on Oura's page. They can disconnect in the app at any time. We then delete the access tokens and the data the connection brought to our server. Deleting the OVERHUMAN account does the same. We do not sell data, use it for advertising, or train AI models on it. Data is deleted within 72 hours of a request.

**Redirect URL**

> https://overhuman.app/api/links/oura/callback


## Withings

Later · https://developer.withings.com/dashboard/

**App description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs strength and endurance training and food, and counts every sport in one training load. It is a web app at overhuman.app, in English and Ukrainian, for people aged 16 and over. Native apps for iPhone and Android are planned. With the person's consent we read their weight and body composition measurements into their weight log. Withings data is not sent to any AI feature or shown to anyone else.


## Google Health (Fitbit)

Later · https://developers.google.com/health/app-verification

**Why each scope is needed**

> Activity: completed workouts go into the person's training history and training load. Sleep and heart rate: shown next to training as recovery. We ask for nothing else.

**Limited Use statement**

> OVERHUMAN's use of information received from Google Health APIs will adhere to the Google user data policy, including the Limited Use requirements. The data is used only to show the person their own training and recovery, is not sold, and is not used for advertising or to train AI models.


## MyWhoosh

Later · https://mywhoosh.com/docs/partner-connections/

**Partnership letter**

> Subject: Planned workouts from OVERHUMAN in MyWhoosh
>
> Hello,
>
> I run OVERHUMAN, a training app for people who lift, ride, run and swim (https://overhuman.app/about). Riders build structured workouts in it and take them to MyWhoosh as .ZWO files. Do you have an official way for a training app to place a planned workout in a rider's MyWhoosh account, and to read the completed ride back with the rider's consent?
>
> Thank you.
> [your name]
> Shvab Systems, Norway


## ROUVY

Later · https://rouvy.com/contact-us

**Partnership letter**

> Subject: Planned workouts from OVERHUMAN in ROUVY
>
> Hello,
>
> I run OVERHUMAN, a training app for people who lift, ride, run and swim (https://overhuman.app/about). Riders build structured workouts in it and take them to ROUVY as .ZWO files. Do you have an official way for a training app to place a planned workout in a rider's ROUVY account, and to read the completed ride back with the rider's consent?
>
> Thank you.
> [your name]
> Shvab Systems, Norway


## Apple Health і Health Connect

With the native apps · https://developer.apple.com/programs/enroll/

**iPhone: why we read Health data**

> OVERHUMAN reads your workouts, sleep, heart rate and weight so that they stand next to your training. Nothing is read until you allow it.

**iPhone: why we write Health data**

> OVERHUMAN saves the workouts you record here to Health.

**Health Connect declaration: exercise**

> Completed workouts are shown in the person's training history and counted in their training load.

**Health Connect declaration: sleep, heart rate, HRV, resting heart rate**

> Shown to the person as recovery, next to the training it affects.

**Health Connect declaration: weight**

> Added to the person's weight log, which their calorie and training figures use.
