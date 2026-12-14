# Branded launch screen with rotating tips (Ivan, 14 Dec 09:24)

"A short branded screen on first launch, only while files load. And at the bottom, like in games, tips on how to use the app right and to 100 %. A different one every time." 09:25: "something like that, but the texts can be better" → v2 tips below.

Owner: 🛡 Tech Lead (c553b5d7) as T-A7 in claude/tasks/architecture-hardening.md (index.html / sw / boot are his); visual check by Design Lead 2. Texts: keys en/uk (English first), reviewed by 🌐 rules.

## Behaviour
- iOS PWA startup images (apple-touch-startup-image for current iPhone sizes, light/dark) so there is never a white flash; Android via manifest background_color + icon.
- In-app launch screen = the same picture (logo on brand background) + one tip at the bottom; shown only while the app is not yet interactive. No artificial delay: if the app is ready in < 400 ms (cached start) the screen is not shown at all; if a tip was shown, it stays at least ~1.5 s so it can be read (fade out, no jump into the app).
- Tips rotate without repeats until all were shown (persisted index, rule 8; per device ok); new tips added to the end are shown next.
- Only tips about features that are live. No taps on the launch screen. The same tips can appear later as a dismissible card on Today (separate decision).
- Accessible: readable size, contrast in light/dark, en/uk fit 2 lines on iPhone SE.
- Tests: absent on warm start; present with a tip on cold throttled start; no repeats across N launches; reduced motion; layout lint en/uk SE/13/Pro Max.

## Tips v2 (style: a short bold headline + one line of why; second person; no jargon without meaning; English first, Ukrainian natural, not a word-for-word copy)
Format on screen: **Headline** — line.

1. **Leave 1–3 reps in the tank.** That's where growth happens without frying your recovery. / **Лишай 1–3 повтори в запасі.** Там ріст, і відновлення не горить.
2. **Log your RIR.** It turns a guess into an accurate 1RM and honest progress. / **Записуй RIR.** Так замість здогадок — точний 1ПМ і чесний прогрес.
3. **Step on the scale every morning.** One day is water. The trend is the truth. / **Ставай на ваги щоранку.** Один день — це вода. Правда — у тренді.
4. **Check-in day moves your calories.** Open it — the plan adapts to your real body. / **Чек-ін змінює калорії.** Відкривай його — план підлаштовується під тебе.
5. **Grow between MEV and MRV.** Fewer sets won't build, more won't recover. Training shows where you are. / **Ріст — між MEV і MRV.** Менше не будує, більше не відновлюється. «Тренування» покаже, де ти.
6. **Deload is a weapon, not a weakness.** A light week now, new records after. / **Розвантаження — це зброя, а не слабкість.** Легкий тиждень — і нові рекорди після.
7. **On a hard cut, keep your sets — don't add.** You protect the muscle you already have. / **На жорсткій сушці тримай сети, не додавай.** Так бережеш м'язи, які вже є.
8. **Start your cut on Monday.** Plan a phase from any future day. / **Почни сушку з понеділка.** Фазу можна запланувати з будь-якого дня наперед.
9. **Not sure about form? Tap the exercise.** A technique video is one tap away. / **Сумніваєшся в техніці? Тапни вправу.** Відео — за один дотик.
10. **Bring your Hevy history.** Years of lifts move over in a minute — nothing lost. / **Перенеси історію з Hevy.** Роки тренувань — за хвилину, без втрат.
11. **Connect Garmin.** Sleep, HRV and resting heart rate tell the app when to push and when to back off. / **Підключи Garmin.** Сон, HRV і пульс спокою підкажуть, коли тиснути, а коли відпустити.
12. **Train with a friend.** Send your personal link: Friends → Add. / **Тренуйся з другом.** Надішли своє посилання: Друзі → Додати.
13. **See what's really growing.** Progress by exercise shows what's up, holding or down. / **Дивись, що справді росте.** «Прогрес за вправами» покаже, що росте, тримається чи падає.
14. **Ask your own Claude.** Connect it in Settings → Integrations and talk about your training. / **Спитай свого Claude.** Підключи в Налаштуваннях → Інтеграції й говори про свої тренування.
15. **Water in one tap.** +250 or +500 ml — done before you put the bottle down. / **Вода — одним дотиком.** +250 чи +500 мл, ще до того, як поставиш пляшку.
16. **Nothing gets lost.** Every change is saved and on your other devices in seconds. / **Нічого не губиться.** Кожна зміна зберігається й за секунди є на інших пристроях.

Copy rules: headline ≤ 6 words; line ≤ 80 characters in en and uk; numbers and claims must match the app's rules (sources register); no promises of results; no shaming. Add tips as features ship (sick/alcohol, cycle, doctor report, groups, bulk start offer).
