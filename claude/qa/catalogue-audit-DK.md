# Catalogue audit, range D–K — report

Chat: 🔎2. Range: the 166 movements of `domain/catalog.js` whose English name starts with D to K. Photos looked at 11 Dec; data, text and tests 11–12 Dec 2026.

## Numbers

| | |
|---|---|
| Checked | 166 / 166 (names en/uk, muscles, type, equipment, station, track, technique, photo, Garmin code, search words) |
| Technique | 166 own cards (description, 2–6 steps, 2–3 mistakes), 52 with a safety note; 0 family templates left in the range |
| Ukrainian names corrected | 78 (the old name stays a search word) |
| Muscles / type / track / RIR floor fixed | 10 movements |
| Stations fixed | 7 movements |
| Garmin codes fixed | 40 movements (+39 of Ivan's real Garmin rows now resolve exactly) |
| Photos | 136 looked at by eye: 90 right, 41 wrong → removed, 5 replaced, 3 added; 27 have none in the open photo set |
| Without a photo after the audit | 73 (wrong is worse than missing) |

## Commits

1. Shared mechanism for all four ranges + D–K photos — `domain/exercise-text.js`, photo manifest check in `test/domain.test.js`, `test/fixtures/photo-check-dk.json`. Hash: see the coordinator message.
2. D–K data: muscles, type, stations, Garmin.
3. D–K technique and names as keys: `public/js/data/strings/exd-dk.js`, `test/catalogue-audit-dk.test.js`.

## How other ranges use the mechanism

- Technique: `public/js/data/strings/exd-<range>.js`, `strings('exd',{'desc.<id>':[en,uk], 's1.<id>'…'s6.<id>', 'm1.<id>'…'m4.<id>', 'safe.<id>'})`. 2–6 steps and 2–3 mistakes, the same count in both languages. Script line in index.html, in the alphabetical block of strings.
- Names: `strings('exn',{'name.<id>':[catalogue English name, Ukrainian name], 'find.<id>':[Latin words, Cyrillic words]})`.
- Photos: `test/fixtures/photo-check-<range>.json` with `range.re`, `auditor`, `checked`, `how`, and for each movement `{photo, verdict: ok|replaced|added|removed|none, note}`. For a covered range the photo map must equal it.
- Do not delete legacy EXD / EXN rows; 🔎2 removes them in one commit after all four ranges land.
- Strictness that helped: the D–K test refuses any line of technique shared with another movement or copied from a family. Generic lines ("Lower slowly to straight arms") collide fast across 160 movements; write what is particular to the lift.

## Needs one decision across all ranges (not changed)

1. Hinges count `back` (lats) where the erectors work: Deadlift, Deficit / Dumbbell / Kettlebell Deadlift, Dumbbell RDL, Kettlebell Swing, Kettlebell Sumo Deadlift (and RDL, Rack Pull, Sumo, pull-through elsewhere). Recommend `erectors`, keep `back` only for heavy barbell pulls.
2. Conditioning and mobility count hypertrophy sets: Downward Dog (hams), High Knees and High Knee Skips (quads), Jumping Jack (calves); Burpee, Mountain Climber, Bear Crawl elsewhere. Recommend no muscles and `track:'dur'` — touches logged history, so Ivan's call.
3. Decline Sit Up (and Sit Up) count quads; Dumbbell Push Press (and Push Press) count quads for a shallow dip. Recommend removing.
4. Farmers Walk (and Suitcase Carry) log weight × reps; a carry is time or distance.
5. Shrugs: Dumbbell Shrug, Barbell Shrug, Trap Bar Shrug are `compound`. Making Dumbbell Shrug alone `isolation` broke the program swap (it matches by type) and the db4 time label, so all shrugs must move together.
6. `len` tag (long length) missing where the class already covers the lift: Full Squat, Horizontal Leg Press, Dumbbell Front Squat, Heel Elevated Goblet Squat, Deficit Reverse Lunge (squat); Decline Dumbbell Fly (fly).
7. Stations left: Decline Crunch / Sit Up need a bench that tilts head-down (`decline` is a rare station, so this would hide them in many gyms); JM Press and Floor Press are often done in a rack.
8. Body-weight share (`BWF`) missing for 24 bodyweight rows: Downward Dog, Dragon Flag, Dragonfly, Elbow to Knee, Floor Triceps Dip, Frog Jump, Front Lever Hold, Front Lever Raise, Glute Kickback on Floor, Handstand Hold, Handstand Push Up, Heel Taps, High Knee Skips, High Knees, Hollow Rock, Jumping Jack, Jumping Lunge, Kipping Pull Up, Knee Raise Parallel Bars, Hand Release Push Up, Hanging Oblique Knee Raise, Incline Reverse Crunch, Elevated Feet Plank, Extended Plank. The numbers need a source — left empty.
9. High Cable Curl and Overhead Cable Curl (O) look like the same movement.
10. Elliptical → `Elliptical_Trainer` and Jump Rope → `Rope_Jumping` photos are verified correct; left to the cardio rows owner (🎨A).

## Every movement

| Movement | Ukrainian name | Muscles · type · track · RIR floor | Photo (checked 11 Dec) | Garmin | Technique |
|---|---|---|---|---|---|
| Incline Barbell Press | Жим штанги на похилій лаві | ok | ok | **benchPress → benchPress/inclineBarbellBenchPress** | own, with safety |
| Incline Dumbbell Press | Жим гантелей на похилій лаві | ok | ok | **benchPress → benchPress/inclineDumbbellBenchPress** | own, with safety |
| Dumbbell Bench Press | Жим гантелей лежачи | ok | ok | ok | own, with safety |
| Dip | Віджимання на брусах | ok | ok | **suspension/dip → tricepsExtension/bodyWeightDip** | own, with safety |
| Front Squat | Фронтальне присідання | ok | ok | ok | own, with safety |
| Hack Squat | **Гакк-присідання → Гак-присідання** | ok | ok | ok | own, with safety |
| Deadlift | Станова тяга | ok | ok | ok | own, with safety |
| Hip Thrust | **Сідничний міст зі штангою (хіп-траст) → Хіп-траст зі штангою** | ok | ok | **hipRaise → hipRaise/barbellHipThrustWithBench** | own, — |
| Face Pull | Тяга до обличчя на блоці | ok | ok | **row → row/facePull** | own, — |
| Dumbbell Shrug | Шраги з гантелями | ok | ok | ok | own, — |
| Dumbbell Curl | Згинання рук з гантелями | ok | ok | **curl → curl/dumbbellBicepsCurl** | own, — |
| Incline Dumbbell Curl | Згинання рук з гантелями на похилій лаві | ok | ok | **curl → curl/inclineDumbbellBicepsCurl** | own, — |
| Hammer Curl | Молотки з гантелями | ok | ok | ok | own, — |
| Hanging Leg Raise | Підйом ніг у висі | ok | **removed**: knees bent to 90 degrees: it is the knee raise, not the straight-leg raise | ok | own, — |
| Decline Bench Press | **Жим штанги лежачи на негативній лаві → Жим штанги лежачи на лаві з від’ємним нахилом** | ok | ok | ok | own, with safety |
| Decline Dumbbell Press | **Жим гантелей на негативній лаві → Жим гантелей на лаві з від’ємним нахилом** | ok | ok | **benchPress → benchPress/declineDumbbellBenchPress** | own, with safety |
| Incline Machine Press | **Жим у тренажері на похилій лаві → Жим у тренажері під кутом угору** | ok | ok | ok | own, — |
| Decline Machine Press | **Жим у тренажері на негативному куті → Жим у тренажері під кутом униз** | ok | ok | ok | own, — |
| Floor Press | **Жим штанги лежачи з підлоги → Жим штанги лежачи на підлозі** | ok | ok | ok | own, with safety |
| Dumbbell Floor Press | **Жим гантелей лежачи з підлоги → Жим гантелей лежачи на підлозі** | ok | ok | ok | own, — |
| Kettlebell Floor Press | **Жим гирі лежачи з підлоги → Жим гирі лежачи на підлозі** | ok | ok | ok | own, — |
| Dumbbell Fly | Розведення гантелей лежачи | ok | ok | **flye → flye/dumbbellFlye** | own, — |
| Incline Dumbbell Fly | Розведення гантелей на похилій лаві | ok | ok | **flye → flye/inclineDumbbellFlye** | own, — |
| Incline Cable Fly | **Зведення рук на блоках на похилій лаві → Зведення рук на нижніх блоках на похилій лаві** | ok | ok | ok | own, — |
| High-to-Low Cable Fly | **Зведення рук на блоках зверху вниз → Зведення рук на верхніх блоках зверху вниз** | **chest / fdelt · isolation → chest · isolation** | ok | ok | own, — |
| Incline Cable Press | **Жим на блоках на похилій лаві → Жим на нижніх блоках на похилій лаві** | ok | ok | ok | own, — |
| Incline Push Up | **Віджимання від опори (руки вище) → Віджимання з руками на підвищенні** | ok | ok | ok | own, — |
| Decline Push Up | Віджимання з піднятими ногами | ok | ok | ok | own, — |
| Deficit Push Up | Віджимання з глибокою амплітудою | ok | **removed**: a plain push-up on the floor, hands not raised | ok | own, — |
| Iso-Lateral Chest Press | Жим у тренажері з незалежними важелями | ok | ok | ok | own, — |
| Knee Push Up | Віджимання з колін | ok | **removed**: a full push-up on the toes | **pushUp → pushUp/kneelingPushUp** | own, — |
| Iso-Lateral Lat Pulldown | **Тяга верхнього блока в тренажері з незалежними важелями → Вертикальна тяга в тренажері з незалежними важелями** | ok | **removed**: a cable pulldown, not the plate-loaded lever machine | ok | own, — |
| Iso-Lateral Row | Тяга в тренажері з незалежними важелями | ok | ok | ok | own, — |
| Kettlebell Row | Тяга гирі в нахилі | ok | ok | ok | own, — |
| Inverted Row | Тяга до грифа лежачи під ним | ok | ok | **row → row/invertedRow** | own, — |
| Feet Elevated Inverted Row | Тяга лежачи під грифом з піднятими ногами | ok | **removed**: feet at floor level, not raised | ok | own, — |
| Dumbbell Pullover | **Пулловер з гантеллю → Пуловер з гантеллю** | ok | ok | **row → pullUp** | own, — |
| Incline Dumbbell Shrug | **Шраги лежачи на похилій лаві → Шраги з гантелями лежачи грудьми на похилій лаві** | **traps / rdelt · isolation → traps · isolation** | **→ Middle_Back_Shrug** | ok | own, — |
| Isometric Neck Hold | Ізометричне утримання шиї | ok | ok | ok | own, with safety |
| Dumbbell Scaption Raise | **Мах гантелями в площині лопатки → Підйом гантелей у площині лопаток (скапшн)** | ok | ok | **lateralRaise → lateralRaise/scaption** | own, — |
| Dumbbell Upright Row | Тяга гантелей до підборіддя | ok | ok | ok | own, — |
| Dumbbell Shoulder Press | Жим гантелей стоячи | ok | **→ Standing_Dumbbell_Press** | ok | own, with safety |
| Dumbbell Push Press | **Швунг гантелей → Швунг жимовий з гантелями** | ok | **removed**: a strict standing press, no leg drive | ok | own, with safety |
| Kettlebell Press | Жим гирі над головою | ok | ok | **benchPress → shoulderPress** | own, with safety |
| Front Raise | Підйом гантелей перед собою | ok | ok | ok | own, — |
| EZ Bar Curl | Згинання рук із EZ-грифом | ok | ok | **curl → curl/standingEzBarBicepsCurl** | own, — |
| Incline Hammer Curl | Молотки на похилій лаві | ok | ok | ok | own, — |
| Drag Curl | Згинання штанги з протягуванням уздовж тулуба | ok | ok | ok | own, — |
| High Cable Curl | **Згинання рук на верхніх блоках → Згинання рук на двох верхніх блоках** | ok | **→ Overhead_Cable_Curl** | ok | own, — |
| EZ Bar Preacher Curl | Згинання EZ-грифа на лаві Скотта | ok | ok | ok | own, — |
| Dumbbell Preacher Curl | Згинання гантелі на лаві Скотта | ok | ok | ok | own, — |
| Incline Cable Curl | **Згинання рук на блоці на похилій лаві → Згинання рук на нижньому блоці лежачи на похилій лаві** | ok | **removed**: a standing cable curl, no incline bench | ok | own, — |
| Hammer Preacher Curl | Молотки на лаві Скотта | ok | ok | ok | own, — |
| Dumbbell Skull Crusher | Французький жим із гантелями лежачи | ok | ok | **tricepsExtension → tricepsExtension/dumbbellLyingTricepsExtension** | own, with safety |
| Dumbbell Kickback | Розгинання руки з гантеллю в нахилі | ok | ok | ok | own, — |
| JM Press | **Жим JM → Жим Джей-Ем (JM)** | ok | ok | ok | own, with safety |
| Diamond Push Up | Алмазні віджимання | ok | ok | ok | own, — |
| EZ Bar Skull Crusher | Французький жим з EZ-грифом лежачи | ok | ok | **tricepsExtension → tricepsExtension/lyingEzBarTricepsExtension** | own, with safety |
| Incline Skull Crusher | **Французький жим на похилій лаві → Французький жим лежачи на похилій лаві** | ok | ok | ok | own, with safety |
| Farmers Walk | Прогулянка фермера | ok | ok | ok | own, — |
| Dead Hang | Вис на перекладині | **forearm / back+traps · isolation → forearm · isolation** | **removed**: a pull-up (the bug Ivan saw) | ok | own, — |
| Hand Gripper | **Еспандер кистьовий → Кистьовий еспандер** | ok | **removed**: a plate pinch squeeze, not a gripper | ok | own, — |
| Finger Curl | Згинання пальців зі штангою | ok | ok | ok | own, — |
| Goblet Squat | **Гоблет-присідання → Гоблет-присідання з гантеллю** | ok | ok | ok | own, — |
| Dumbbell Squat | Присідання з гантелями | ok | ok | ok | own, — |
| Kettlebell Goblet Squat | Гоблет-присідання з гирею | ok | ok | ok | own, — |
| Dumbbell Lunge | **Випади з гантелями на місці → Випади вперед з гантелями** | ok | ok | ok | own, — |
| Dumbbell Split Squat | Спліт-присідання з гантелями | ok | **removed**: rear foot on a bench: a Bulgarian split squat | ok | own, — |
| Front Foot Elevated Split Squat | Спліт-присідання з піднятою передньою ногою | ok | **removed**: rear foot on a bench, the opposite of this movement | ok | own, — |
| Dumbbell Step Up | **Забігання на тумбу з гантелями → Підйом на тумбу з гантелями** | ok | **→ Dumbbell_Step_Ups** | ok | own, — |
| Dumbbell Thruster | Трастер з гантелями | ok | **removed**: a dumbbell squat with the weights at the sides, no press | ok | own, with safety |
| Jump Squat | **Присідання зі стрибком → Присідання з вистрибуванням** | ok | ok | **squat → plyo/bodyWeightJumpSquat** | own, — |
| Heels Elevated Squat | Присідання з піднятими п’ятами | ok | **removed**: heels flat on the floor | ok | own, — |
| Dumbbell Romanian Deadlift | Румунська тяга з гантелями | ok | ok | ok | own, with safety |
| Good Morning | Нахили зі штангою на плечах | ok | ok | ok | own, with safety |
| Deficit Deadlift | Станова тяга з підвищення | ok | ok | ok | own, with safety |
| Dumbbell Deadlift | Станова тяга з гантелями | ok | **removed**: a stiff-legged deadlift | ok | own, with safety |
| Kettlebell Deadlift | Станова тяга з гирею | ok | **removed**: a single-leg deadlift | ok | own, with safety |
| Dumbbell Leg Curl | Згинання ніг із гантеллю лежачи | ok | **removed**: a leg curl machine | ok | own, with safety |
| Glute Ham Raise | **Згинання на GHD (glute-ham raise) → Підйом на GHD (glute-ham raise)** | **hams / glutes+back · compound → hams / glutes+erectors · compound** | **→ Glute_Ham_Raise** | ok | own, with safety |
| Dumbbell Hip Thrust | **Сідничний міст з гантеллю → Хіп-траст з гантеллю** | ok | **removed**: a barbell | ok | own, — |
| Glute Bridge | Сідничний міст | ok | ok | **hipRaise → hipRaise/hipRaise** | own, — |
| Donkey Kick | **Відведення ноги назад на четвереньках → Відведення ноги назад в упорі на колінах** | ok | ok | **bandedExercises/donkeyKick → hipStability/quadrupedHipExtension** | own, — |
| Hip Abduction Machine | Розведення ніг у тренажері | ok | ok | ok | own, — |
| Glute Focused Back Extension | **Гіперекстензія на сідниці → Гіперекстензія з акцентом на сідниці** | ok | ok | ok | own, — |
| Kettlebell Swing | Махи гирею | ok | **removed**: one arm; the two-hand swing is this movement | ok | own, with safety |
| Frog Pump | **Жаб’ячий міст → Сідничний міст «жаба»** | ok | **removed**: a glute bridge with the feet flat and knees in line | ok | own, — |
| Fire Hydrant | **Підйом колін убік на четвереньках → Відведення коліна вбік в упорі на колінах** | ok | none in the set | **bandedExercises/fireHydrant → hipStability/fireHydrantKicks** | own, — |
| Donkey Calf Raise | **Підйом на носки в нахилі (віслючий) → Підйом на носки в нахилі** | ok | ok | ok | own, — |
| Dumbbell Calf Raise | Підйом на носки з гантелями | ok | ok | **calfRaise → calfRaise/standingDumbbellCalfRaise** | own, — |
| Dumbbell Calf Jump | **Стрибки на литки з гантелями → Стрибки на носках з гантелями** | ok | none in the set | ok | own, — |
| Decline Crunch | **Скручування на похилій лаві → Скручування на лаві з від’ємним нахилом** | ok | ok | ok | own, — |
| Decline Sit Up | **Підйом корпуса на похилій лаві → Підйом корпусу на лаві з від’ємним нахилом** | ok | **removed**: a crunch, the trunk never comes up | **crunch → sitUp** | own, — |
| Dead Bug | Мертвий жук | ok | ok | ok | own, — |
| Hollow Hold | Утримання «човник» | ok | **removed**: a jackknife sit-up | ok | own, — |
| Hanging Knee Raise | Підйом колін у висі | ok | ok | ok | own, — |
| Dumbbell Side Bend | Нахили з гантеллю вбік | ok | ok | **chop → core/weightedSideBend** | own, — |
| Flutter Kick | **Мах ногами лежачи (флаттер) → Махи ногами лежачи («ножиці»)** | ok | **removed**: prone on a bench (a reverse flutter kick), this one is done on the back | ok | own, — |
| Hip Adduction Machine | Зведення ніг у тренажері | ok | ok | ok | own, with safety |
| External Rotation | **Зовнішня ротація плеча в блоці → Зовнішня ротація плеча на блоці** | ok | ok | ok | own, with safety |
| Dumbbell External Rotation | **Зовнішня ротація з гантеллю → Зовнішня ротація плеча з гантеллю лежачи на боці** | ok | ok | ok | own, with safety |
| Internal Rotation | **Внутрішня ротація в блоці → Внутрішня ротація плеча на блоці** | ok | ok | ok | own, with safety |
| Dumbbell Reverse Curl | **Зворотне згинання з гантелями → Згинання рук з гантелями хватом зверху** | ok | ok | ok | own, — |
| Full Can Raise | **Підйом гантелей за схемою full can → Підйом рук «повна банка»** | ok | ok | ok | own, with safety |
| Jefferson Curl | **Джефферсон-кол → Джефферсон-керл** | ok | **removed**: a flat-back stiff-legged deadlift | ok | own, with safety |
| Deadlift High Pull | **Станова тяга з протяжкою до підборіддя → Тяга до грудей із підлоги (high pull)** | ok | **removed**: a snatch pull: wide grip, the bar never reaches the chest | ok | own, with safety |
| Decline Dumbbell Fly | **Розведення гантелей на негативній лаві → Розведення гантелей на лаві з від’ємним нахилом** | ok | ok | **flye → flye/declineDumbbellFlye** | own, — |
| Downward Dog | **Собака мордою вниз → Собака мордою вниз (поза йоги)** | ok | none in the set | **legCurl → pose/downwardFacingDog** | own, — |
| Dragon Flag | Прапор дракона | ok | **removed**: a lying leg raise, hips stay on the bench | ok | own, with safety |
| Dragonfly | **Бабка → «Бабка» (полегшений прапор дракона)** | ok | none in the set | ok | own, with safety |
| Dumbbell Snatch | **Ривок гантелі → Ривок гантелі однією рукою** | ok | **removed**: a kettlebell, and only the start of the lift | ok | own, with safety |
| Elbow to Knee | Лікоть до коліна | ok | ok | **crunch/kneesToElbow → crunch/elbowToKneeCrunch** | own, — |
| Feet Up Bench Press | Жим лежачи з піднятими ногами | **chest / triceps+fdelt · compound → chest / triceps+fdelt · compound · RIR≥1** | **removed**: feet on the floor | ok | own, with safety |
| Floor Triceps Dip | **Зворотні віджимання від підлоги → Зворотні віджимання на підлозі** | ok | **removed**: a dip on parallel bars | ok | own, with safety |
| Frog Jump | **Стрибки «жаба» → Стрибки «жаба» з присіду** | ok | ok | ok | own, — |
| Front Lever Hold | **Передній вис (утримання) → Передній вис на перекладині** | ok | none in the set | **row → core/modifiedFrontLever** | own, — |
| Front Lever Raise | Підйоми в передній вис | ok | **removed**: a standing leg swing | **row → core** | own, — |
| Full Squat | Глибоке присідання зі штангою | **quads / glutes · compound → quads / glutes · compound · RIR≥1** | ok | ok | own, with safety |
| Glute Kickback on Floor | **Відведення ноги назад на підлозі → Відведення прямої ноги назад в упорі на колінах** | ok | ok | ok | own, — |
| Gorilla Row | Тяга «горила» з гирями | ok | **removed**: narrow stance, bells hanging: an alternating row, not the gorilla row | ok | own, — |
| Handstand Hold | Стійка на руках (утримання) | ok | **removed**: the two frames play a handstand push-up | ok | own, with safety |
| Handstand Push Up | Віджимання в стійці на руках | ok | ok | ok | own, with safety |
| Hang Clean | **Взяття на груди з виса → Взяття на груди з вису** | ok | ok | ok | own, with safety |
| Hang Snatch | **Ривок з виса → Ривок з вису** | ok | ok | ok | own, with safety |
| Heel Taps | **Торкання пʼят → Торкання п’ят лежачи** | ok | ok | **chop → crunch** | own, — |
| High Knee Skips | **Стрибки з високим підніманням колін → Підскоки з високим підніманням колін** | ok | none in the set | **squat → cardio** | own, — |
| High Knees | **Біг з високим підніманням колін → Біг на місці з високим підніманням колін** | ok | none in the set | **squat → cardio** | own, — |
| Hollow Rock | Гойдання в «човнику» | ok | **removed**: a jackknife sit-up | ok | own, — |
| Jump Shrug | **Шраги в стрибку → Шраги в стрибку зі штангою** | ok | **removed**: a clean shrug, feet on the floor | ok | own, — |
| Jumping Jack | **Стрибки «джампінг джек» → Стрибки «джампінг-джек»** | ok | **removed**: a star jump from a squat | **plyo → cardio/jumpingJacks** | own, — |
| Jumping Lunge | **Випади в стрибку → Випади зі стрибком** | ok | ok | **lunge → plyo/alternatingJumpLunge** | own, — |
| Kettlebell Around the World | Гиря навколо тулуба | ok | **removed**: file does not exist upstream (404), and a halo is another movement | **crunch → core** | own, — |
| Kettlebell Clean | Взяття гирі на груди | ok | ok | ok | own, — |
| Kettlebell Curl | **Згинання на біцепс з гирею → Згинання рук з гирею** | ok | **removed**: dumbbells | **curl → curl/kettlebellBicepsCurl** | own, — |
| Kettlebell Halo | Гало з гирею | ok | **removed**: file does not exist upstream (404) | ok | own, — |
| Kettlebell High Pull | **Протяжка гирі → Тяга гирі до грудей у стійці сумо** | ok | ok | ok | own, — |
| Kettlebell Snatch | Ривок гирі | ok | ok | **olympicLift → olympicLift/singleArmKettlebellSnatch** | own, with safety |
| Kipping Pull Up | **Кіпінг-підтягування → Підтягування з кіпом** | ok | **removed**: a strict pull-up | ok | own, with safety |
| Knee Raise Parallel Bars | **Підйом колін на брусах → Підйом колін в упорі на брусах** | ok | ok | ok | own, — |
| Kneeling Band Pulldown | **Тяга гуми зверху на колінах → Тяга гуми зверху стоячи на колінах** | ok | **removed**: a cable, not a band | ok | own, — |
| Horizontal Leg Press | Горизонтальний жим ногами | ok | **removed**: a 45-degree sled | ok | own, with safety |
| Kettlebell Sumo Squat | **Сумо-присідання з гирею → Присідання сумо з гирею** | ok | **removed**: a dumbbell | ok | own, — |
| Kettlebell Thruster | **Трастер з гирями → Трастер з двома гирями** | **quads / fdelt+glutes · compound → quads / fdelt+glutes+triceps · compound** | ok | **olympicLift → squat** | own, with safety |
| Incline Dumbbell Squeeze Press | **Стискаючий жим гантелей на похилій лаві → Жим гантелей зі стисканням на похилій лаві** | **chest / triceps+fdelt · isolation → chest / triceps+fdelt · compound** | none in the set | ok | own, with safety |
| Hand Release Push Up | Віджимання з відривом рук | ok | none in the set | ok | own, — |
| Kettlebell Chest Press | **Жим гирь лежачи → Жим двох гир лежачи** | ok | none in the set | ok | own, — |
| Kroc Row | **Тяга Крока → Тяга Крока (важка тяга гантелі)** | ok | none in the set | ok | own, — |
| EZ Bar Pullover | Пуловер з EZ-грифом | ok | none in the set | ok | own, — |
| Dumbbell Radial Deviation | Відведення кисті з гантеллю в бік великого пальця | ok | none in the set | ok | own, — |
| Dumbbell Pronation and Supination | **Пронація й супінація з гантеллю → Пронація й супінація передпліччя з гантеллю** | ok | none in the set | ok | own, — |
| Dumbbell Front Squat | **Фронтальні присідання з гантелями → Фронтальне присідання з гантелями** | ok | none in the set | ok | own, — |
| Dumbbell Lateral Step Up | **Бічні закроки на платформу з гантелями → Бічний підйом на тумбу з гантелями** | ok | none in the set | ok | own, — |
| Heel Elevated Goblet Squat | Гоблет-присідання з піднятими п’ятами | ok | none in the set | ok | own, — |
| Kettlebell Sumo Deadlift | Станова тяга сумо з гирею | ok | none in the set | ok | own, with safety |
| Deficit Reverse Lunge | Зворотні випади з підвищення | ok | **+ Elevated_Back_Lunge** | **lunge → lunge/reverseDumbbellBoxLunge** | own, — |
| Hack Squat Calf Raise | Підйоми на носки в гак-машині | ok | none in the set | ok | own, with safety |
| Hanging Oblique Knee Raise | **Підйом колін у висі до ліктя → Підйом колін у висі з поворотом убік** | ok | none in the set | ok | own, — |
| Incline Reverse Crunch | Зворотне скручування на похилій лаві | ok | **+ Decline_Reverse_Crunch** | ok | own, — |
| Elevated Feet Plank | **Планка з піднятими ногами → Планка з ногами на підвищенні** | **abs · isolation → abs · isolation · time** | none in the set | ok | own, — |
| Extended Plank | Подовжена планка | **abs · isolation → abs · isolation · time** | none in the set | ok | own, — |
| Half Kneeling Cable Chop | **Дроворуб на блоці з положення на одному коліні → Дроворуб на блоці стоячи на одному коліні** | ok | none in the set | ok | own, — |
| Dumbbell Chop | Дроворуб із гантеллю | ok | none in the set | ok | own, — |
| Kettlebell Windmill | Вітряк із гирею | ok | **+ Kettlebell_Windmill** | ok | own, with safety |
| Foam Rolling | **Ролик → Розкочування на масажному ролику** | ok | none in the set | ok | own, — |
| Elliptical | Еліптичний тренажер | ok | none in the set | ok | own, — |
| Jump Rope | Скакалка | ok | none in the set | ok | own, — |
