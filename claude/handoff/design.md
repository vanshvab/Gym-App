# Handoff — 🎨 Дизайн і верстка (7 Dec 2026)

Область: примітиви верстки (kit), клавіатура, лінти, стани очікування, дизайн-аудит. Мова з Іваном — українська, коротко.
Рядки «N…/K…/V…/D…» — з claude/design-audit-2026-12-06.md та design-audit-recheck-2026-12-07.md; «рядок 74» — таблиця Івана.

## Зроблено і в main
- Sideways-скрол (v189), стани очікування kit (uiWait/uiSkel/uiProgress/uiBusy, v216).
- N3: uiTitle — один відступ 16 px від заголовка до першого блоку; лінт title-gap / title-raw.
- K2/V3/V4: аркуш ≤ --vvh, нижня панель на клавіатурі (--kbh), vvSync — єдиний слухач; test/keyboard-steady.
- V15/V16/D14/D15: контраст і розмір тексту; a11y-baseline порожній.
- Рядок 74 (P0, таб-бар «левітує», v271): причина — pinTabbar() зсував бар translateY за visualViewport; після повернення в PWA
  iOS на мить звітує короткий viewport без resize. Тепер бар лише CSS (fixed, bottom 0, safe-area); kit перечитує
  клавіатуру на pageshow / visibilitychange / focusout. test/tabbar-steady (27 кейсів, 9 червоні на старому коді).
- Плейсхолдери: одне правило ::placeholder, токен --ph (темна #88888D, світла #626267, AA 4.5), вага 400.
  a11y-lint читав колір поля, а не ::placeholder — тепер читає справжній. 📸 і 🍽 мають взяти це в екрани замірів/New food.

## Не в main (готове, лежить у /tmp або описане — відновити з опису)
1. «Ніщо не стрибає»: KIT_SWITCH-утримання натиснутого елемента, no-jump.test (uk/en), CLS-скрол; правило в CLAUDE.md.
2. V12/V13: єдиний Back (uiBack), висота кнопок var(--tap), радіус --r-sm; потім `layout-lint --prune` (~14 рядків).
3. Панель таймера відпочинку ховається на search/chat; lint «під панеллю».
4. Порожні «+ Додати»: .spadd як рядок списку; lint nested-frame.
5. V18 монохром: --hi=var(--fg), .linkbtn, activity «mv» контуром, --zone-1/2 нейтральні (зараз сині).
6. docs/design-audit-2026-12-06.md — закомітити з проєктного документа.

## Відкрито (черга Івана)
- Іконки м'язів + горизонтальні чіпи-фільтри в пікері вправ (мультивибір, зберігається, підгрупи другим рядом).
- Десктоп ≥1024: колонка 720–960 або бокова навігація, бейдж прив'язаний до іконки, 1440/1920 у лінті.
- Аудит усіх екранів/аркушів за правилом 12; світла тема в layout-lint.
- W1–W5 (Activity/тижневий стрип) — Activity heatmap уже зробили інші; перевірити тільки W5 (обрізаний стрип).
- Просити Івана перевірити клавіатуру і таб-бар на справжньому iPhone (емуляція не доказ).

## Підводні камені
- ship.sh: main рухається швидше за прогін тестів (~7 хв) — «push overtaken» 3–4 рази; lock_branch у scripts/ship.conf порожній (🛡).
- Довгі команди — тільки з timeout, одна за одною; фонові процеси гинуть після відповіді.
- net-safe.test флейкає під паралельним раннером (маршрути на сторінці vs контексті) — інший чат переробив; не чіпати.
- layout-lint.baseline.json і a11y-lint.baseline.json можуть лише зменшуватись.
- Спінер у reduce-motion: клас-рівневий !important «breathe». `\b` не працює з кирилицею в regex.
- Копії кіту для правок робити через `git archive`, ship — лише з gym-app; під час ship не редагувати gym-app.

## Ключові файли
public/js/ui/kit.js (vvSync, kitFit, uiTitle, стани), public/js/ui/tabs.js, public/js/ui/shell.js (fitScrim),
public/index.html (блок KIT ~2630+, токени --sp-*, --ph), test/probe.js (keyboard), test/layout-lint.test.js,
test/a11y-lint.test.js, test/keyboard-steady.test.js, test/tabbar-steady.test.js, qa-скрипти в /home/claude/qa.

## Домовленості
- Тексти uk/en — не чіпаю (🌐). Екрани замірів і New food — 📸 / 🍽, вони лише підключають --ph.
- Координатор перевіряє за списком правила 16; звіт Івану: що зроблено → як перевірено → хеш → що натиснути → ризики.
