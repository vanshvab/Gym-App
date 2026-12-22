/* OVERHUMAN — keyed text for the workout logger, exercises and programs.
   English first, Ukrainian beside it (core/lang.js). */
strings('train',{
  /* the logger's totals row in the app bar (logBarHtml) */
  lbMin:     ['Collapse workout', 'Згорнути тренування'],
  lbTime:    ['Time', 'Час'],
  lbSets:    ['Sets', 'Сети'],
  lbStim:    ['Stim. reps', 'Стим. повт.'],
  lbFinish:  ['Finish', 'Завершити'],
  setRemoved: ['Set {n} removed', 'Сет {n} прибрано'],
  /* the list under the days on the Training tab */
  manage:       ['Manage', 'Керування'],
  /* the Activity card */
  streakLabel:  {en:{one:'{n} week in a row',other:'{n} weeks in a row'},
                 uk:{one:'{n} тиждень поспіль',few:'{n} тижні поспіль',many:'{n} тижнів поспіль',other:'{n} тижня поспіль'}},
  /* the Activity card (ui/screen-train.js activityCard) */
  actTitle:     ['Activity','Активність'],
  actW:         ['Week','Тиждень'],
  actM:         ['Month','Місяць'],
  actQ:         ['3 mo','3 міс'],
  actY:         ['Year','Рік'],
  /* the number is drawn large, the words beside it (activityCard in screen-train.js) */
  actDays:      {en:{one:'{n} day trained',other:'{n} days trained'},
                 uk:{one:'{n} день із тренуванням',few:'{n} дні з тренуванням',many:'{n} днів із тренуванням',other:'{n} дня з тренуванням'}},
  actDaysGym:   {en:{one:'{n} gym day',other:'{n} gym days'},
                 uk:{one:'{n} день у залі',few:'{n} дні в залі',many:'{n} днів у залі',other:'{n} дня в залі'}},
  actDaysRun:   {en:{one:'{n} running day',other:'{n} running days'},
                 uk:{one:'{n} день із бігом',few:'{n} дні з бігом',many:'{n} днів із бігом',other:'{n} дня з бігом'}},
  actDaysBike:  {en:{one:'{n} cycling day',other:'{n} cycling days'},
                 uk:{one:'{n} день на велосипеді',few:'{n} дні на велосипеді',many:'{n} днів на велосипеді',other:'{n} дня на велосипеді'}},
  actDaysSwim:  {en:{one:'{n} swimming day',other:'{n} swimming days'},
                 uk:{one:'{n} день плавання',few:'{n} дні плавання',many:'{n} днів плавання',other:'{n} дня плавання'}},
  actDaysOf:    {en:{one:'{n} day: {sport}',other:'{n} days: {sport}'},
                 uk:{one:'{n} день: {sport}',few:'{n} дні: {sport}',many:'{n} днів: {sport}',other:'{n} дня: {sport}'}},
  actIn1:      ['in January','у січні'],
  actIn2:      ['in February','у лютому'],
  actIn3:      ['in March','у березні'],
  actIn4:      ['in April','у квітні'],
  actIn5:      ['in May','у травні'],
  actIn6:      ['in June','у червні'],
  actIn7:      ['in July','у липні'],
  actIn8:      ['in August','у серпні'],
  actIn9:      ['in September','у вересні'],
  actIn10:     ['in October','у жовтні'],
  actIn11:     ['in November','у листопаді'],
  actIn12:     ['in December','у грудні'],
  actInQ:       ['in 3 months','за 3 місяці'],
  actInY:       ['in {y}','за {y} рік'],
  streakTitle:  ['Week streak', 'Серія тижнів'],
  streakBody:   ['The streak counts weeks in a row with at least one workout or other activity. If you trained in each of the last 3 weeks, the streak is 3. The current week never breaks it: with no workout yet it simply waits until Sunday.',
                 'Серія — це скільки тижнів поспіль містили хоча б одне тренування або іншу активність. Якщо тренування були кожного з останніх 3 тижнів, серія — 3. Поточний тиждень її не обриває: поки тренування ще не було, він просто чекає до неділі.'],
  actAll:       ['All','Усе'],
  actMore:      ['{days}, {when}. Details','{days}, {when}. Докладно'],
  actBack:      ['Previous period','Попередній період'],
  actFwd:       ['Next period','Наступний період'],
  actSports:    ['Show one sport','Показати один спорт'],
  /* the sheet behind the large number; a month only half gone says how many of its days have gone instead of an
     average (clarity U14: "0.5 a week") */
  actRowDays:   ['Days trained','Дні з тренуванням'],
  actRowLift:   ['Workouts','Тренування'],
  actRowSoFar:  ['Days of the month so far','Днів місяця позаду'],
  actRowPerWk:  ['Workouts a week','Тренувань на тиждень'],
  actRowSets:   ['Working sets','Робочі сети'],
  actMin:       ['{n} min','{n} хв'],
  actNoTime:    ['time not recorded','час не записано'],
  actWeekOf:    ['Week of {d}: {days}','Тиждень від {d}: {days}'],
  mapName:      ['Activity by day', 'Активність по днях'],
  mapRest:      ['Rest day', 'День без тренувань'],
  mapLater:     ['Not yet', 'Ще попереду'],
  mapSets:      {en:{one:'{n} set', other:'{n} sets'},
                 uk:{one:'{n} сет', few:'{n} сети', many:'{n} сетів', other:'{n} сета'}},
  mapOpen:      ['Open', 'Відкрити'],
  legendOther:  ['Other activity', 'Інша активність'],
  planLine:     {en:{one:'{name} · {n} set a week', other:'{name} · {n} sets a week'},
                 uk:{one:'{name} · {n} сет на тиждень', few:'{name} · {n} сети на тиждень', many:'{name} · {n} сетів на тиждень', other:'{name} · {n} сета на тиждень'}},
  exSub:        ['{n} in the catalogue', '{n} у каталозі'],
  exSubOwn:     ['{n} in the catalogue · {c} yours', '{n} у каталозі · {c} своїх'],
  otherSub:     ['Pick a ready program or import one', 'Обрати готову програму або імпортувати'],
  undo:       ['Undo',            'Відмінити'],

  /* a week of a plan (domain/week-flow.js) */
  otherDay:         ['Another day', 'Інший день'],
  dayN:             ['Day {n}', 'День {n}'],
  startDay:         ['Start', 'Почати'],
  rest:             ['Rest day', 'Відпочинок'],
  restDone:         ['Workout done', 'Тренування зроблено'],
  restNext1:        ['Tomorrow', 'Завтра'],
  restNextN:        {en:{one:'In {n} day',other:'In {n} days'},uk:{one:'Через {n} день',few:'Через {n} дні',many:'Через {n} днів',other:'Через {n} дня'}},
  emptyHint:        ['This day is still empty. Start and add exercises as you go: after the workout they become this day.', 'У плані цей день ще порожній. Почни й додавай вправи по ходу — після тренування вони стануть цим днем.'],
  emptyStart:       ['Start and add as you go', 'Почати й додавати по ходу'],
  emptyFill:        ['Fill in now', 'Заповнити зараз'],
  pickPlan:         ['Choose a programme', 'Обрати програму'],
  logTitle:         ['D{n} · {name} · W{w}', 'Д{n} · {name} · Т{w}'],
  logTitleDl:       ['D{n} · {name} · Deload', 'Д{n} · {name} · Розвантаження'],
  /* an empty workout, started from My programs: no plan, no day */
  emptyTitle:       ['Workout · {date}', 'Тренування · {date}'],
  dropSet:          ['− Set', '− Сет'],
  dropSetA:         ['Remove the last set', 'Прибрати останній сет'],
  nextDay:          ['Next', 'Далі'],
  dayOrder:         ['Order of the days', 'Порядок днів'],
  history:          ['Workout history', 'Історія тренувань'],
  historySub:       {en:{one:'{n} workout · last {date}', other:'{n} workouts · last {date}'},
                     uk:{one:'{n} тренування · останнє {date}', few:'{n} тренування · останнє {date}', many:'{n} тренувань · останнє {date}', other:'{n} тренування · останнє {date}'}},
  otherDayTitle:    ['Which day today?', 'Який день сьогодні?'],
  recommended:      ['Recommended: the most rested muscles', 'Рекомендовано: мʼязи найбільше відпочили'],
  tiredLine:        ['Still recovering: {list}', 'Ще відновлюються: {list}'],
  restedLine:       ['Muscles rested', 'Мʼязи відпочили'],
  endWeek:          ['End week', 'Завершити тиждень'],
  endWeekQ:         ['End week {w}?', 'Завершити тиждень {w}?'],
  skippedDays:      {en:{one:'{n} day skipped', other:'{n} days skipped'},
                     uk:{one:'Пропущено {n} день', few:'Пропущено {n} дні', many:'Пропущено {n} днів', other:'Пропущено {n} дня'}},
  skippedMus:       ['Muscles that miss a session: {list}', 'Мʼязи, що пропускають сесію: {list}'],
  endWeekHow:       ['Next week adds no sets for them — it repeats this week. The weeks after go on as planned.', 'Наступного тижня для них сети не додаються — повтор цього тижня. Далі — за планом.'],
  weekEnded:        ['Week {w} ended', 'Тиждень {w} завершено'],
  weekEndedCard:    {en:{one:'Week {w} ended · {n} day skipped', other:'Week {w} ended · {n} days skipped'},
                     uk:{one:'Тиждень {w} завершено · пропущено {n} день', few:'Тиждень {w} завершено · пропущено {n} дні', many:'Тиждень {w} завершено · пропущено {n} днів', other:'Тиждень {w} завершено · пропущено {n} дня'}},
  reopenWeek:       ['Take the week back', 'Повернути тиждень'],
  /* the day card: three figures over their words, and the week's strip */
  figEx:            {en:{one:'{n} exercise',other:'{n} exercises'},uk:{one:'{n} вправа',few:'{n} вправи',many:'{n} вправ',other:'{n} вправи'}},
  figSets:          {en:{one:'{n} set',other:'{n} sets'},uk:{one:'{n} сет',few:'{n} сети',many:'{n} сетів',other:'{n} сета'}},
  figMin:           {en:{one:'{n} minute',other:'{n} minutes'},uk:{one:'{n} хвилина',few:'{n} хвилини',many:'{n} хвилин',other:'{n} хвилини'}},
  weekDone:         ['{n} of {m} this week', '{n} з {m} за тиждень'],
  reopenUntil:      ['Possible until the first set of the new week.', 'Можна, доки в новому тижні немає жодного сету.'],
  weekRuns:         {en:{one:'Week {w} has run {n} day', other:'Week {w} has run {n} days'},
                     uk:{one:'Тиждень {w} триває {n} день', few:'Тиждень {w} триває {n} дні', many:'Тиждень {w} триває {n} днів', other:'Тиждень {w} триває {n} дня'}},
  daysLeft:         {en:{one:'{n} workout not done', other:'{n} workouts not done'},
                     uk:{one:'не зроблено {n} тренування', few:'не зроблено {n} тренування', many:'не зроблено {n} тренувань', other:'не зроблено {n} тренування'}},
  reopenWeekN:      ['Take week {w} back', 'Повернути тиждень {w}'],
  addDay:           ['Add a day', 'Додати день'],
  doRest:           ['Do the days left', 'Зробити дні, що лишились'],

  /* the lifter's plans (ui/plan-sheet.js) */
  planSub:          ['{days} days · {ex} exercises', 'Днів: {days} · вправ: {ex}'],
  planAtWeek:       ['week {w} of {of}', 'тиждень {w} з {of}'],
  planAtWeekPlain:  ['week {w}', 'тиждень {w}'],
  planFinished:     ['finished', 'завершено'],
  planRunMeso:      ['mesocycle', 'мезоцикл'],
  planRunPlain:     ['no block', 'без блоку'],
  planWhere:        ['Week {w} · {done} of {days} days done', 'Тиждень {w} · зроблено {done} з {days} днів'],
  planContinue:     ['Continue where you left off', 'Продовжити з того місця'],
  planRestart:      ['Start over', 'Почати заново'],
  planRestartSub:   ['A new block from week 1', 'Новий блок з першого тижня'],
  planEdit:         ['Edit', 'Редагувати'],
  planDuplicate:    ['Duplicate', 'Дублювати'],
  planCopyName:     ['{name} (copy)', '{name} (копія)'],
  planDuplicated: ['Copy added', 'Копію додано'],
  planOrder: ['Reorder', 'Змінити порядок'],
  planArchive:      ['Archive', 'Архівувати'],
  planArchiveSub:   ['Hidden from the list, nothing is deleted', 'Зникне зі списку, нічого не видаляється'],
  planUnarchive:    ['Restore from archive', 'Повернути з архіву'],
  planArchived: ['Program archived', 'Програму архівовано'],
  archive:          ['Archive', 'Архів'],
  pauseQ:           {en:{one:'Back after {n} day', other:'Back after {n} days'},
                     uk:{one:'Повернення після {n} дня', few:'Повернення після {n} днів', many:'Повернення після {n} днів', other:'Повернення після {n} дня'}},
  pauseWhy:         ['After a break like this, part of the strength needs a week to come back. Repeating week {prev} first is easier on the joints; week {w} follows it, and the block grows by a week.', 'Після такої перерви сила повертається не одразу — на це йде близько тижня. Якщо спершу повторити тиждень {prev}, суглобам буде легше; тиждень {w} піде слідом, а блок стане на тиждень довшим.'],
  pauseRepeat:      ['Repeat week {w} (recommended)', 'Повторити тиждень {w} (рекомендовано)'],
  pauseGo:          ['Carry on with week {w}', 'Продовжити з тижня {w}'],
  planDelete: ['Delete program', 'Видалити програму'],
  planDeleteQ:      ['Delete “{name}”?', 'Видалити «{name}»?'],
  planDeleteBody: ['The program goes for good. Your logged workouts stay in the history.', 'Програма зникне назавжди. Записані тренування лишаться в історії.'],

  /* muscles this session (showMuscles, domain/session-volume.js) */
  musTitle:     ['Muscles this session', 'Мʼязи за сесію'],
  musNone:      ['This workout has no sets that count as muscle volume.', 'У цьому тренуванні немає сетів, що рахуються в обсяг мʼязів.'],
  musSum:       {en:{one:'{d} of {n} set done', other:'{d} of {n} sets done'},
                 uk:{one:'Зроблено {d} з {n} сету', few:'Зроблено {d} з {n} сетів', many:'Зроблено {d} з {n} сетів', other:'Зроблено {d} з {n} сету'}},
  musDone:      ['{d} of {p} today', '{d} з {p} сьогодні'],
  /* the finish sheet's "next week" rows: why a muscle's sets did not move (domain/meso.js applyFeedback) */
  fbWeekDone: ["this week's added sets were already given on an earlier day", 'сети цього тижня вже додано на попередньому дні'],
  fbNoSlot:   ["no day of the plan trains this muscle — nothing to add to", 'жоден день плану не тренує цей мʼяз — нема куди додати'],
  /* the diet's hold on set additions (dietSetsRule, domain/nutrition.js) */
  dietHold:       ['Hard cut: no sets added', 'Жорсткий дефіцит: сети не додаються'],
  dietHoldDeficit:['You eat about {n} kcal a day less than you burn. Past 500 the plan keeps your sets where they are and adds none until the deficit is smaller.', 'Ти їси приблизно на {n} ккал на день менше, ніж витрачаєш. Понад 500 план тримає сети як є і не додає нових, доки дефіцит не зменшиться.'],
  dietHoldRate:   ['Your goal is to lose {pct} % of your weight a week. Past 0.75 % the plan keeps your sets where they are and adds none.', 'Твоя ціль — мінус {pct} % ваги на тиждень. Понад 0,75 % план тримає сети як є і не додає нових.'],
  dietHoldFloor:  ['Your calorie target sits at its lowest safe level. While it does, the plan keeps your sets where they are and adds none.', 'Твоя ціль калорій стоїть на найнижчому безпечному рівні. Поки так, план тримає сети як є і не додає нових.'],
  dietHoldKeep:   ['Sets are not taken away for the diet: only a measured MRV does that.', 'Через дієту сети не забираються: це робить лише виміряний MRV.'],
  musWeek:      ['Week {a} → {b}', 'Тиждень {a} → {b}'],
  musOver:      ['{n} past MRV — more than this muscle recovers from in a week', 'На {n} понад MRV — більше, ніж мʼяз встигає відновити за тиждень'],
  musKeyBefore: ['earlier this week', 'раніше цього тижня'],
  musKeyDone:   ['done today', 'зроблено сьогодні'],
  musKeyPlan:   ['still planned', 'ще заплановано'],
  musCount:     ['MEV and MRV count the sets of exercises a muscle is the target of. A muscle an exercise only helps gets half a set, shown on its own line. An easy set counts for less.', 'MEV і MRV рахують сети вправ, для яких мʼяз — цільовий. Мʼяз, що лише допомагає, отримує пів сету — окремим рядком. Легкий сет рахується менше.'],
  musHelper:    ['Helper only today', 'Сьогодні лише допомагає'],
  musInd:       ['+{n} as a helper this week, not counted in MEV or MRV', '+{n} як допоміжний за тиждень, не входить у MEV і MRV'],

  /* the logger: the set to aim for */
  tgt:        ['Target: {what}', 'Ціль: {what}'],
  tgtKgReps:  {en:{one:'{kg} kg × {n} rep',other:'{kg} kg × {n} reps'}, uk:'{kg} кг × {n} повт.'},
  tgtReps:    {en:{one:'{n} rep',other:'{n} reps'}, uk:'{n} повт.'},
  tgtRange:   ['{lo}–{hi} reps', '{lo}–{hi} повт.'],
});

/* the finish (ui/screen-finish.js) */
strings('fin',{
  whySets:    ['Next week\'s sets: muscles with ticked sets are decided as usual — by soreness, pump and reps. Muscles with no ticked set stay unchanged.',
                 'Сети на наступний тиждень: для мʼязів, де є відмічені сети, рішення як звичайно — за кріпатурою, пампом і повторами. Мʼязи без жодного відміченого сету лишаються без змін.'],
  unticked:   {en:{one:'{n} set is not ticked and will not be saved.', other:'{n} sets are not ticked and will not be saved.'},
               uk:{one:'{n} сет не відмічено — він не збережеться.', few:'{n} сети не відмічено — вони не збережуться.', many:'{n} сетів не відмічено — вони не збережуться.', other:'{n} сету не відмічено — вони не збережуться.'}},
  backToTick: ['Back to tick them', 'Повернутися й відмітити'],
  howWent:    ['How it went', 'Як зайшло'],
  save:       ['Save workout', 'Зберегти тренування'],
  /* the day was changed in the gym: the question, in the card and in the sheet the pinned Save opens */
  progChanged:   ['The program was changed during the workout', 'Програму змінено під час тренування'],
  progQ:         ['What should happen to the program?', 'Що робити з програмою далі?'],
  progHint:      ['The workout is saved either way, unchanged. Load is not part of this: the next target is worked out from the logged sets by itself.',
                  'Тренування збережеться в обох випадках без змін. Вага сюди не входить: наступна ціль рахується із записаних сетів сама.'],
  progKeep:      ['Save, leave the program alone', 'Зберегти, програму не чіпати'],
  progKeepSub:   ['Next time this day will be as the plan has it.', 'Наступного разу цей день буде таким, як у плані.'],
  progUpdate:    ['Save and update the program', 'Зберегти й оновити програму'],
  progUpdSub:    ['These changes will be in this day from this week on.', 'Ці зміни будуть у цьому дні з цього тижня й далі.'],
  progUpdDeload: ['These changes become part of this day of the program.', 'Ці зміни стануть частиною цього дня програми.'],
  dayEmpty:      ['This day is empty in the plan', 'У плані цей день порожній'],
  dayFill:       ['Save as this day of the plan', 'Зберегти як цей день програми'],
  dayFillSub:    ['Next time this day will be exactly this.', 'Наступного разу цей день буде саме таким.'],
  dayLeave:      ['Save, leave the day empty', 'Зберегти, день лишити порожнім'],
});

/* "How was your day": four 1–5 questions after a workout and in the Strategy sheet (ui/screen-finish.js wellBlock).
   Each tap is saved at once, so nothing waits for a confirmation; "Stop asking" is the quiet last line and asks first
   (Ivan, 21 Dec: «знизу є кнопка Stop asking this, і вона дуже активна… треба її зробити другою»). */
strings('well',{
  title:    ['How was your day?', 'Як минув день?'],
  intro:    ['Rate 1 to 5. Later you’ll see why a workout went better or worse.',
             'Оціни від 1 до 5. Потім буде видно, чому тренування йшло краще чи гірше.'],
  sleep:    ['Sleep', 'Сон'],
  energy:   ['Energy', 'Енергія'],
  calm:     ['Calm', 'Спокій'],
  mood:     ['Mood', 'Настрій'],
  sleep0:   ['Bad', 'Погано'],   sleep1:  ['So-so', 'Так собі'],   sleep2:  ['OK', 'Нормально'],  sleep3:  ['Good', 'Добре'],    sleep4:  ['Great', 'Чудово'],
  energy0:  ['Empty', 'Порожньо'], energy1: ['Low', 'Мало'],      energy2: ['OK', 'Нормально'],  energy3: ['Good', 'Добре'],    energy4: ['Full', 'Повно'],
  calm0:    ['On edge', 'На межі'], calm1:  ['Tense', 'Напружено'], calm2:  ['OK', 'Нормально'],  calm3:   ['Calm', 'Спокійно'], calm4:   ['Easy', 'Легко'],
  mood0:    ['Poor', 'Кепсько'], mood1:   ['So-so', 'Так собі'],   mood2:   ['OK', 'Нормально'],  mood3:   ['Good', 'Добре'],    mood4:   ['Great', 'Чудово'],
  ends:     ['1 — {lo} · 5 — {hi}', '1 — {lo} · 5 — {hi}'],
  done:     ['Done', 'Готово'],
  saved:    ['Saved', 'Збережено'],
  stop:     ['Don’t ask again', 'Більше не питати'],
  stopA11y: ['Don’t ask how your day was again', 'Більше не питати, як минув день'],
  stopQ:    ['Stop asking about your day?', 'Більше не питати про день?'],
  /* what goes with the answers — each line is a place in the code that reads them (wellStopAsk) */
  loseSupp: ['Supplements: no check of what they do to your sleep and energy', 'Добавки: не буде видно, як вони впливають на сон і енергію'],
  loseStrat:['Strategy: the “Sleep and how you feel” row goes', 'Стратегія: зникне рядок «Сон і самопочуття»'],
  loseToday:['Today: the Sleep tile goes', 'Сьогодні: зникне плитка «Сон»'],
  /* the way back, spelled as the app spells it: the gear on More, the Training group, the switch */
  where:    ['Settings › Training › Ask how your day was', 'Налаштування › Тренування › Питати, як минув день'],
  switchL:  ['Ask how your day was', 'Питати, як минув день'],
  stopBody: ['Your answers are kept. You can turn this back on here:', 'Твої відповіді збережуться. Повернути можна тут:'],
  keep:     ['Keep', 'Залишити'],
  stopOk:   ['Stop asking', 'Не питати'],
  off:      ['Turned off', 'Вимкнено'],
  offWhere: ['To turn it back on: {where}', 'Повернути: {where}'],
});

/* the exercise form: make one, or change one (ui/screen-exercise.js) */
strings('exform',{
  newTitle:      ['New exercise', 'Нова вправа'],
  editTitle:     ['Edit exercise', 'Редагувати вправу'],
  name:          ['Name', 'Назва'],
  namePlace:     ['e.g. Seated cable row', 'Напр. Тяга блока сидячи'],
  nameEn:        ['Name in English', 'Назва англійською'],
  nameUk:        ['Name in Ukrainian', 'Назва українською'],
  nameUkPlace:   ['Optional', 'Необовʼязково'],
  track:         ['What you log', 'Що записуєш'],
  trackPick:     ['Choose what the logger asks for in each set.', 'Обери, що логер питатиме в кожному сеті.'],
  trackLocked:   ['Sets are already logged for it, so what it records stays.', 'Для неї вже записані сети, тому те, що вона записує, не змінюється.'],
  track_wr:      ['Weight × reps', 'Вага × повт.'],
  track_reps:    ['Reps', 'Повтори'],
  track_time:    ['Time', 'Час'],
  track_dist:    ['Distance & time', 'Км і час'],
  track_dur:     ['One block of time', 'Один блок часу'],
  hint_wr:       ['Each set: kg and reps, like a bench press or a row.', 'Кожен сет: кг і повтори, як жим чи тяга.'],
  hint_reps:     ['Each set: reps, with optional extra kg — pull-ups, dips, push-ups.', 'Кожен сет: повтори, за бажання додаткові кг — підтягування, бруси, віджимання.'],
  hint_time:     ['Each set: seconds held — a plank, a hang.', 'Кожен сет: секунди утримання — планка, вис.'],
  hint_dist:     ['One effort: kilometres and minutes — treadmill, bike, rower. Not counted as sets for muscles.', 'Одне зусилля: кілометри й хвилини — доріжка, вело, гребля. У сети для мʼязів не рахується.'],
  hint_dur:      ['One block: minutes only — warm-up, cool-down, stretching. Not counted as sets for muscles.', 'Один блок: лише хвилини — розминка, заминка, розтяжка. У сети для мʼязів не рахується.'],
  type:          ['Type', 'Тип'],
  type_compound: ['Compound', 'Базова'],
  type_isolation:['Isolation', 'Ізоляція'],
  typeHint_compound:['Several joints work: squat, press, row.', 'Працює кілька суглобів: присід, жим, тяга.'],
  typeHint_isolation:['One joint works: curl, raise, extension.', 'Працює один суглоб: згинання, розведення, розгинання.'],
  eq:            ['Equipment', 'Обладнання'],
  pri:           ['Target muscles', 'Цільові мʼязи'],
  priOpt:        ['Target muscles · optional', 'Цільові мʼязи · не обовʼязково'],
  priHint:       ['Up to two. Their weekly sets count towards MEV and MRV.', 'До двох. Їхні сети йдуть у тижневий обсяг до MEV і MRV.'],
  sec:           ['Assisting muscles', 'Допоміжні мʼязи'],
  secAdd:        ['Add assisting muscles', 'Додати допоміжні мʼязи'],
  secHint:       ['Up to four, optional.', 'До чотирьох, не обовʼязково.'],
  note:          ['Note', 'Нотатка'],
  notePlace:     ['Seat height, grip, cues', 'Висота сидіння, хват, підказки'],
  reset:         ['Back to the original', 'Повернути як було'],
  resetQ:        ['Back to the original?', 'Повернути як було?'],
  resetBody:     ['Name, muscles, equipment and type return to the catalogue. Your logged sets stay.', 'Назва, мʼязи, обладнання й тип повернуться до каталогу. Записані сети лишаться.'],
  editEx:        ['Edit exercise', 'Редагувати вправу'],
});

/* progress by exercise (domain/ex-progress.js) */
strings('prog',{
  title:       ['Progress by exercise', 'Прогрес по вправах'],
  current:     ['Current', 'Поточні'],
  all:         ['All', 'Усі'],
  up:          ['Rising', 'Росте'],
  flat:        ['Holding', 'Стоїть'],
  down:        ['Falling', 'Падає'],
  few:         ['Too few sessions to tell', 'Замало сесій, щоб сказати'],
  none:        ['Nothing logged yet.', 'Записів ще немає.'],
  noneCurrent: ['Nothing from the current plan or the last 4 weeks yet. Older history is under All.', 'Ще нічого з поточного плану чи за 4 тижні. Старіша історія — в «Усі».'],

});

/* warm-up sets (domain/warmup.js) */
strings('warm',{
  auto:    ['Warm-up sets automatically', 'Розминкові сети автоматично'],
  autoSub: ['2–3 lighter sets before the first heavy lift of each muscle. They count towards nothing.', '2–3 легші сети перед першою важкою вправою на мʼяз. Нікуди не рахуються.'],
});

/* the warm-up advice before a day and the warm-up / cool-down blocks (domain/warmup.js warmupAdvice, wcHas) */
strings('wadv',{
  title:       ['Warm-up', 'Розминка'],
  sum:         ['Warm-up · about {min} min', 'Розминка · близько {min} хв'],
  gen:         ['Start with about {min} minutes of easy cardio or moving around, until you feel warm.', 'Почни з приблизно {min} хвилин легкого кардіо чи руху, доки не стане тепло.'],
  genLower:    ['Heavy legs today: give the warm-up about {min} minutes of easy cardio and bodyweight squats, until you feel warm.', 'Сьогодні важкі ноги: приділи розминці близько {min} хвилин — легке кардіо й присідання без ваги, доки не стане тепло.'],
  legs:        ['Legs: move your hips, knees and ankles. Easy squats and lunges will do.', 'Ноги: розрухай кульшові, колінні й гомілковоступневі суглоби. Підійдуть легкі присідання й випади.'],
  hinge:       ['Lower back: a few slow hip hinges with a straight back wake it up.', 'Поперек: кілька повільних нахилів від стегон із рівною спиною його розбудять.'],
  push:        ['Pressing: circle your shoulders and open up your upper back.', 'Жими: покрути плечима й розімни грудний відділ спини.'],
  pull:        ['Pulling: loosen your shoulders, elbows and wrists. A light row or a hang helps.', 'Тяги: розімни плечі, лікті й запʼястя. Допоможе легка тяга чи вис.'],
  ramp:        ['Then the lighter ramp-up sets of {ex}.', 'Далі — легші розминкові сети вправи «{ex}».'],
  stretchHeavy:['Stretch on the move. If you hold a stretch, keep it under {sec} seconds per muscle: longer holds take strength from heavy sets.', 'Тягнись у русі. Якщо тримаєш розтяжку — менше {sec} секунд на мʼяз: довше утримання забирає силу перед важкими сетами.'],
  stretch:     ['Stretch on the move. A short hold is fine.', 'Тягнись у русі. Коротке утримання — теж добре.'],
  coreFirst:   ['{a} comes before {b}. A tired core holds a heavy weight less well: move {a} to the end.', '«{a}» стоїть перед «{b}». Втомлений кор гірше тримає важку вагу: перенеси «{a}» на кінець.'],
  preEx:       ['{a} comes before {b} and tires the same muscle, so {b} gets fewer reps. Unless that is the plan, do {b} first.', '«{a}» стоїть перед «{b}» і втомлює той самий мʼяз, тож у «{b}» буде менше повторів. Якщо це не задум — зроби «{b}» спершу.'],
  gripFirst:   ['{a} comes before {b}: a tired grip can give out before your back does. Move {a} to the end.', '«{a}» стоїть перед «{b}»: втомлений хват може здатися раніше за спину. Перенеси «{a}» на кінець.'],
  cool:        ['Optional: about {min} easy minutes to wind down. It feels good, but it does not prevent soreness tomorrow.', 'За бажанням: близько {min} хвилин спокійного руху, щоб охолонути. Це приємно, але від кріпатури завтра не рятує.'],
  rLegs:       ['legs', 'ноги'],
  rHinge:      ['lower back', 'поперек'],
  rPush:       ['shoulders', 'плечі'],
  rPull:       ['back and arms', 'спина й руки'],
  /* the one line under the warm-up block's target in the logger (ui/screen-train.js) */
  line:        ["Easy cardio, then move the joints you'll train today", 'Легке кардіо й рухи в суглобах, які сьогодні працюють'],
});

/* the one question about warm-up and cool-down blocks, and its row in Settings */
strings('wc',{
  q:     ['Add a warm-up and cool-down to your workouts?', 'Додавати розминку й заминку до тренувань?'],
  qSub:  ['A short warm-up made for each day, before the ramp-up sets. The cool-down is optional, for comfort. You can change this in Settings.', 'Коротка розминка під кожен день, перед розминковими сетами. Заминка — за бажанням, для комфорту. Змінити можна в налаштуваннях.'],
  yes:   ['Yes, add them', 'Так, додавати'],
  no:    ['No, thanks', 'Ні, дякую'],
  set:   ['Warm-up and cool-down', 'Розминка й заминка'],
  on:    ['Added', 'Додаються'],
  off:   ['Not added', 'Не додаються'],
  unset: ['Not chosen', 'Не обрано'],
  skip:  ['Skip today', 'Пропустити сьогодні'],
  back:  ['Settings', 'Налаштування'],
});

/* the rest timer (screen-train.js editRest, restPushHint) */
strings('rest',{
  work:     ['Working sets', 'Робочі сети'],
  warm:     ['Warm-up sets', 'Розминкові сети'],
  pushHint: ['Turn on notifications to know when your rest is over', 'Увімкни сповіщення, щоб знати, коли відпочинок скінчиться'],
  pushOn:   ['Turn on', 'Увімкнути'],
  sound:    ['Sound at the end of the rest', 'Звук у кінці відпочинку'],
  soundSub: ['Beeps on the last 5 seconds while the app is open', 'Сигнали на останніх 5 секундах, коли апка відкрита'],
  on:       ['On', 'Увімк.'],
  off:      ['Off', 'Вимк.'],
});

/* the running workout's bar on other screens (ui/workout-bar.js) */
strings('wkb',{
  setOf:   ['Set {n} of {of}', 'Сет {n} із {of}'],
  warm:    ['Warm-up', 'Розминка'],
  allDone: ['All sets ticked', 'Усі сети відмічено'],
  none:    ['No exercises yet', 'Вправ ще немає'],
  rest:    ['Rest {t}', 'Відпочинок {t}'],
  back:    ['Back to the workout', 'Повернутись до тренування'],
  discard: ['Discard workout', 'Відхилити тренування'],
  /* a session of any other mode, breathing included */
  backRun:    ['Back to the session', 'Повернутись до сесії'],
  discardRun: ['Discard session', 'Відхилити сесію'],
  dropB:      ['Its time is not kept.', 'Її час не збережеться.'],
  toSave:     ['Finished, not saved yet', 'Завершено, ще не збережено'],
  left:       ['left', 'лишилося'],
  /* folded to the side */
  fold:     ['Fold to the side', 'Згорнути вбік'],
  unfold:   ['Unfold the bar', 'Розгорнути плашку'],
  restOver: ['Rest is over', 'Відпочинок завершено'],
});

/* a pair of dumbbells: the weight of one or of both (screen-train.js wSheet) */
strings('wmode',{
  q:        ['Is that one dumbbell or both together?', 'Це вага однієї гантелі чи обох разом?'],
  one:      ['One dumbbell', 'Однієї гантелі'],
  oneSub:   ['{kg} kg in each hand', 'По {kg} кг у кожній руці'],
  both:     ['Both together', 'Обох разом'],
  bothSub:  ['{kg} kg in each hand', 'По {kg} кг у кожній руці'],
  chipOne:  ['kg: one dumbbell', 'кг: 1 гантель'],
  chipBoth: ['kg: both together', 'кг: обидві разом'],
  chipArm:  ['kg: one arm', 'кг: одна рука'],
  chipLeg:  ['kg: one leg', 'кг: одна нога'],
  chipSide: ['kg: one side', 'кг: одна сторона'],
  /* the cue in the Target box of a one-side movement, until its first set is ticked (viewLog) */
  weakFirst: ['Start with your weaker side, then match its reps with the stronger one', 'Почни зі слабшої сторони, а сильнішою зроби стільки ж повторів'],
});

/* a set's "as last time" button (screen-train.js); the bar that sat on the system keyboard
   left with it when the logger got its own set pad (Ivan, 15 Dec) */
strings('kbar',{
  prevSet: ['Set {n} as last time: {v}', 'Сет {n} як минулого разу: {v}'],
});

/* the set timer of a timed set (screen-train.js stim*) */
strings('stim',{
  start:   ['Start the timer, set {n}', 'Запустити таймер, сет {n}'],
  pause:   ['Pause the timer, set {n}: {t} left', 'Поставити таймер на паузу, сет {n}: лишилось {t}'],
  resume:  ['Resume the timer, set {n}: {t} left', 'Продовжити таймер, сет {n}: лишилось {t}'],
  none:    ['Enter a time first', 'Спершу внеси час'],
  bar:     ['Set {t}', 'Сет {t}'],
  beep:    ['Interval beep', 'Сигнал через проміжок'],
  beepSub: ['A short beep every few seconds while the set timer runs, with the app open.', 'Короткий сигнал через рівні проміжки, поки йде таймер сету й застосунок відкритий.'],
  off:     ['Off', 'Вимкнено'],
  every:   ['Every {n} s', 'Кожні {n} с'],
  other:   ['Other', 'Інше'],
  done:    ['Done', 'Готово'],
});

/* sounds of the three moments (ui/sounds.js) */
strings('snd',{
  title:    ['Sounds', 'Звуки'],
  ev_rest:  ['End of rest', 'Кінець відпочинку'],
  ev_start: ['Workout start', 'Старт тренування'],
  ev_gym:   ['"Time for the gym" reminder', 'Нагадування «час у зал»'],
  ev_water: ['Water added', 'Додано воду'],
  k_beep:   ['Beep', 'Біп'],
  k_bell:   ['Bell', 'Дзвіночок'],
  k_gong:   ['Gong', 'Гонг'],
  k_plop:   ['Plop', 'Пуньк'],
  k_wego:   ['We go gym!', 'Погнали в зал (We go gym!)'],
  k_custom: ['Your own file', 'Свій файл'],
  k_none:   ['No sound', 'Без звуку'],
  ownPick:  ['Choose a file…', 'Вибрати файл…'],
  ownRule:  ['mp3, m4a or wav, up to 10 s and 1 MB. Kept only on this phone.', 'mp3, m4a або wav, до 10 с і 1 МБ. Зберігається лише на цьому телефоні.'],
  ownNone:  ['No file chosen on this phone yet', 'На цьому телефоні ще немає файлу'],
  notAudio: ['That is not a sound file', 'Це не звуковий файл'],
  tooBig:   ['The file is over 1 MB', 'Файл більший за 1 МБ'],
  tooLong:  ['The sound is longer than 10 s', 'Звук довший за 10 с'],
  saved:    ['Sound saved on this phone', 'Звук збережено на цьому телефоні'],
  sec:      ['s', 'с'],
  back:     ['Back', 'Назад'],
  limit:    ['A notification\'s own sound is the phone\'s and cannot be changed; these play while the app is open or once you open it from the reminder.', 'Звук самого сповіщення — системний і не змінюється; ці звуки грають, коли апка відкрита або відкрита з нагадування.'],
});

/* plates on the bar (domain/plates.js) */
strings('plates',{
  chip:     ['Load the bar', 'Зібрати штангу'],
  title:    ['How to load the bar', 'Як зібрати штангу'],
  eq:       ['{kg} kg = bar {bar} + {side} on each side', '{kg} кг = гриф {bar} + на кожен бік {side}'],
  eqEmpty:  ['{kg} kg = the empty bar', '{kg} кг = порожній гриф'],
  sets:     ['Sets {list}', 'Сети {list}'],
  under:    ['Lighter than the {bar} kg bar', 'Легше за гриф {bar} кг'],
  near:     ['Cannot be made exactly with your plates, nearest {kg} kg', 'Точно не скласти твоїми дисками, найближче {kg} кг'],
  none:     ['No weight in the sets yet', 'У сетах ще немає ваги'],
  gymRow:   ['Your gym: bar {bar} kg', 'Твій зал: гриф {bar} кг'],
  gymTitle: ['Bar and plates in your gym', 'Гриф і диски в твоєму залі'],
  bar:      ['Bar', 'Гриф'],
  have:     ['Plates, kg', 'Диски, кг'],
  back:     ['Done', 'Готово'],
});

/* soreness before training a muscle, RP's scale (domain/soreness.js) */
strings('sore',{
  ok:         ['All good', 'Все ок'],
  no:         ['no', 'ні'],
  isOk:       ['Muscles have recovered', 'Мʼязи відновились'],
  canGo:      ['Ready to start', 'Можна починати'],
  isHard:     ['{mus}: still sore', '{mus}: ще болить'],
  isBit:      ['{mus}: a bit sore', '{mus}: трохи болить'],
  isWait:     ['Still recovering: {mus}', 'Ще відновлюються: {mus}'],
  restReady:  ['The other muscles are ready', 'Решта мʼязів готова'],
  rate:       ['Sore or not? Tap to rate', 'Болить чи ні? Оціни'],
  bit:        ['a bit', 'трохи'],
  strong:     ['strongly', 'сильно'],
  whereTitle: ['What is still sore?', 'Що ще болить?'],
  whereHint:  ['“Strongly” also changes which day is recommended.', '«Сильно» ще й змінює рекомендований день.'],
  other:      ['Another muscle', 'Інший мʼяз'],
  done:       ['Done', 'Готово'],
  pain:       ['Pain in a joint, or sharp pain', 'Біль у суглобі чи гострий біль'],
  rowAsk:     ['soreness now', 'кріпатура зараз'],
  l0:         ['None', 'Не було'],
  l1:         ['Healed early', 'Пройшла раніше'],
  l2:         ['Just healed', 'Щойно пройшла'],
  l3:         ['Still sore', 'Ще болить'],
  fromHome:   ['from the home screen', 'з головної'],
  none:       ['Not answered', 'Без відповіді'],
  dropSet:    ['Strongly sore: you may drop one set of it today — your call.', 'Сильно болить: сьогодні можна прибрати 1 сет — на твій розсуд.'],
  soToday:    ['So today is {day}', 'Тому сьогодні {day}'],
  allSore:    ['Every day left this week loads what is strongly sore: {list}. A rest day is the better call today, or the least affected day — your choice.', 'Усі дні, що лишились цього тижня, вантажать те, що сильно болить: {list}. Сьогодні краще день відпочинку або найменш зачеплений день — вибір за тобою.'],
});

/* pain is not soreness (domain/avoid.js injuries) */
strings('pain',{
  title:  ['Where does it hurt?', 'Де болить?'],
  hint:   ['Joint or sharp pain is not soreness: exercises that load the place are marked, a swap is offered, and their weight stops climbing until you remove it in Profile.', 'Біль у суглобі чи гострий — не кріпатура: вправи, що навантажують це місце, позначаються, пропонується заміна, а вага в них перестає рости, доки не прибереш це в профілі.'],
  doctor: ['If the pain stays, see a doctor or a physiotherapist.', 'Якщо біль тримається — до лікаря чи фізіотерапевта.'],
  saved:  ['Marked: {area}', 'Позначено: {area}'],
  hold:   ['Loads a painful place ({area}): weight held, a swap is one tap away', 'Навантажує болюче місце ({area}): вага не росте, заміна — в одну дію'],
});

/* the length of a block (domain/plan-list.js, blockSheet) */
strings('block',{
  weekOf:     ['Week {w} of {n}', 'Тиждень {w} з {n}'],
  shape:      {en:{one:'{n} week building + deload', other:'{n} weeks building + deload'},
               uk:{one:'{n} тиждень накопичення + розвантаження', few:'{n} тижні накопичення + розвантаження', many:'{n} тижнів накопичення + розвантаження', other:'{n} тижня накопичення + розвантаження'}},
  title:      ['Length of the block', 'Довжина блоку'],
  rec_learned:['Recommended {n}: the length your own blocks have shown.', 'Рекомендовано {n}: таку довжину показали твої власні блоки.'],
  rec_level:  ['Recommended {n} for your level: a newer lifter can climb longer, an advanced one meets fatigue sooner.', 'Рекомендовано {n} для твого рівня: новачок може рости довше, досвідчений швидше впирається у втому.'],
  rec_forecast:['Recommended {n}: about how long this plan\'s sets take to reach the growth zone.', 'Рекомендовано {n}: приблизно стільки тижнів сети цього плану доходять до зони росту.'],
  kept:       {en:{one:'Not shorter than {n} week: weeks already trained stay.', other:'Not shorter than {n} weeks: weeks already trained stay.'},
               uk:{one:'Не коротше {n} тижня: уже натреновані тижні лишаються.', few:'Не коротше {n} тижнів: уже натреновані тижні лишаються.', many:'Не коротше {n} тижнів: уже натреновані тижні лишаються.', other:'Не коротше {n} тижня: уже натреновані тижні лишаються.'}},
  rirTitle:   ['Reps in reserve by week', 'Запас до відмови по тижнях'],
  whyRepeat:  ['A RIR shows twice when the block is longer than the steps from start to end: the extra weeks are spent at 2 first, then 3 — never by repeating the last week, the one closest to failure. In those weeks it is the sets that grow.', 'RIR повторюється, коли тижнів більше, ніж кроків від старту до кінця: зайві тижні йдуть спершу на RIR 2, потім 3 — і ніколи не повторюють останній тиждень, найближчий до відмови. У такі тижні ростуть сети.'],
  early:      ['The deload can still come earlier if fatigue piles up — the app will say so.', 'Розвантаження може прийти й раніше, якщо накопичиться втома, — застосунок про це скаже.'],
});

/* going into the deload early (domain/deload.js, deloadSheet) */
strings('deload',{
  see:        ['See the deload', 'Подивитись розвантаження'],
  title:      ['Deload now?', 'Розвантаження зараз?'],
  why:        ['{n} of {of} trained muscles have hit their limit (MRV): {list}. Past it, sets add fatigue rather than growth.', 'Уперлись у межу (MRV) {n} з {of} мʼязів, що тренуються: {list}. Далі сети додають утому, а не ріст.'],
  compare:    ['Sets in week {w}: planned → deload', 'Сети тижня {w}: заплановано → розвантаження'],
  total:      ['All muscles', 'Усі мʼязи'],
  how:        ['The deload week: half of week 1\'s sets, week 1\'s weights for the first half of the week and half of them after. Then the next block starts low again.', 'Тиждень розвантаження: половина сетів першого тижня, вага першого тижня в першій половині тижня і половина ваги — у другій. Далі новий блок знову з малого обʼєму.'],
  apply:      ['Start the deload', 'Почати розвантаження'],
  undoNote:   ['You can take it back until the first deload workout.', 'Можна скасувати до першого тренування розвантаження.'],
  started:    ['Next: the deload week', 'Далі — тиждень розвантаження'],
  earlyTitle: ['Deload brought forward to week {w}', 'Розвантаження перенесено на тиждень {w}'],
  earlySub:   {en:{one:'The plan had {n} week of building. Nothing of the deload is trained yet, so it can be undone.', other:'The plan had {n} weeks of building. Nothing of the deload is trained yet, so it can be undone.'},
               uk:{one:'У плані — {n} тиждень накопичення. Розвантаження ще не почато, тож його можна скасувати.', few:'У плані — {n} тижні накопичення. Розвантаження ще не почато, тож його можна скасувати.', many:'У плані — {n} тижнів накопичення. Розвантаження ще не почато, тож його можна скасувати.', other:'У плані — {n} тижня накопичення. Розвантаження ще не почато, тож його можна скасувати.'}},
  undo:       ['Undo the deload', 'Скасувати розвантаження'],
  undone:     ['The planned weeks are back', 'Заплановані тижні повернуто'],
});

/* activities: the history sheet with nothing in it (ui/screen-activities.js) */
strings('acts',{
  none: ['No activities yet. Strength sessions live on the Training tab; here go runs, rides, swims, walks — logged by hand or brought in from Garmin.', 'Активностей ще немає. Силові — на вкладці «Тренування»; тут біг, вело, плавання, ходьба — записані вручну або з Garmin.'],
  add:  ['Log an activity', 'Записати активність'],
  /* one activity, the week card, the triathlon card (audit F10, F15, F16, U17, U25) */
  dist:        ['Distance', 'Дистанція'],
  time:        ['Time', 'Час'],
  pace:        ['Pace', 'Темп'],
  speed:       ['Average speed', 'Середня швидкість'],
  hrAvg:       ['Average heart rate', 'Середній пульс'],
  elev:        ['Elevation gain', 'Набір висоти'],
  kcal:        ['Calories', 'Калорії'],
  akcal:       ['Active calories', 'Активні калорії'],
  km:          ['{v} km', '{v} км'],
  m:           ['{v} m', '{v} м'],
  bpm:         ['{v} bpm', '{v} уд/хв'],
  perKm:       ['{v} /km', '{v} /км'],
  per100m:     ['{v} /100 m', '{v} /100 м'],
  kmh:         ['{v} km/h', '{v} км/год'],
  dM:          ['{m} min', '{m} хв'],
  dMS:         ['{m} min {s} s', '{m} хв {s} с'],
  dHM:         ['{h} h {m} min', '{h} год {m} хв'],
  loadInfoT:   ['What Garmin load is', 'Що таке навантаження Garmin'],
  loadInfo:    ['Garmin’s own number for how hard this workout was on your body, worked out by the watch from your heart rate during it. The bigger the number, the harder the workout. It is not the app’s Load, which is counted another way, so the two numbers differ.',
                'Власне число Garmin про те, наскільки важким це тренування було для тіла. Годинник рахує його за пульсом під час тренування. Що більше число, то важче тренування. Це не Load застосунку: його рахують інакше, тож числа різняться.'],
  wkTitle:     ['This week', 'Цей тиждень'],
  wkNone:      ['Nothing yet this week', 'Цього тижня ще нічого'],
  wkStrength:  ['Strength', 'Силові'],
  wkCardio:    ['Cardio', 'Кардіо'],
  wkCardioTime:['Cardio time', 'Час кардіо'],
  steps7:      ['Steps a day, last 7 days', 'Кроків на день, останні 7 днів'],
  triTitle:    ['Triathlon · 90 days', 'Тріатлон · 90 днів'],
  tri_swim:    ['Swim', 'Плавання'],
  tri_bike:    ['Bike', 'Велосипед'],
  tri_run:     ['Run', 'Біг'],
  times:       {en:{one:'{n} time', other:'{n} times'},
                uk:{one:'{n} раз', few:'{n} рази', many:'{n} разів', other:'{n} рази'}},
  triMissing:  ['Not covered: {list}. Triathlon counts once all three are there.', 'Не закрито: {list}. Тріатлон рахується, коли є всі три.'],
  triDone:     ['All three disciplines covered in 90 days.', 'Усі три дисципліни закриті за 90 днів.'],
});

/* the filters of the exercise list and the picker (ui/screen-exercise.js) */
strings('exflt',{
  muscles:   ['Muscles', 'Мʼязи'],
  equipment: ['Equipment', 'Обладнання'],
  all:       ['All', 'Усі'],
  backSub:   ['Lats & upper back', 'Широчі й верх спини'],
  backShort: ['Lats', 'Широчі'],
  clear:     ['Clear filters', 'Зняти фільтри'],
  drop:      {en:{one:'Remove “{what}” — {n} exercise', other:'Remove “{what}” — {n} exercises'},
              uk:{one:'Прибрати «{what}» — {n} вправа', few:'Прибрати «{what}» — {n} вправи', many:'Прибрати «{what}» — {n} вправ', other:'Прибрати «{what}» — {n} вправи'}},
  show:      {en:{one:'Show {n} exercise', other:'Show {n} exercises'},
              uk:{one:'Показати {n} вправу', few:'Показати {n} вправи', many:'Показати {n} вправ', other:'Показати {n} вправи'}},
  new:       ['New exercise', 'Нова вправа'],
  techPic:   ['{name}: how it is done, start and finish', '{name}: як виконувати, початок і кінець'],
});

/* Strange data in the logger (domain/validate.js): the plate-step check. {w} and
   {step} come formatted the language's way (kgStr). */
strings('odd',{
  stepOff:   ['{w} kg does not fit the {step} kg steps you have loaded this movement in so far.',
              '{w} кг не лягає на крок {step} кг, яким досі змінювалась вага в цій вправі.'],
  stepAny:   ['{w} kg — ordinary plates and machine steps cannot make that load.',
              '{w} кг — звичайними млинцями й кроком тренажера таку вагу не скласти.'],
});
/* The RIR of one set, a short sheet from the set row's key (rirSet in
   ui/screen-train.js; Ivan's variant A, 20 Dec: «Цей»), and the sheet with
   every set of the movement it leads to (rirPad). */
strings('rir',{
  setN:      ['Set {n}', 'Сет {n}'],
  warmN:     ['Warm-up {n}', 'Розминка {n}'],
  load:      ['{kg} kg × {n}', '{kg} кг × {n}'],
  reps:      {en:{one:'{n} rep',other:'{n} reps'}, uk:'{n} повт.'},
  askRir:    ['Reps in reserve', 'Запас повторів'],
  askRpe:    ['Effort (RPE)', 'Зусилля (RPE)'],
  plan:      ['plan {v}', 'план {v}'],
  tapRir:    ['Tap how many reps you had left', 'Торкнись, скільки повторів ще лишалось'],
  tapRpe:    ['Tap how hard the set was', 'Торкнись, наскільки важко було'],
  /* what the highlighted key means, after the key's own label in bold */
  rir0:      ['— to failure, not one more rep', '— до відмови, жодного повтору більше'],
  rir1:      ['— one more rep was left', '— у запасі ще один повтор'],
  rir2:      ['— two more reps were left', '— лишалось ще два'],
  rir3:      ['— three more were left', '— лишалось ще три'],
  rir4:      ['— four more were left', '— лишалось ще чотири'],
  rir5:      ['— easy, five or more left', '— легко, пʼять і більше в запасі'],
  rpe10:     ['— to failure', '— до відмови'],
  rpe9:      ['— one more rep was left', '— у запасі ще один повтор'],
  rpe8:      ['— two more reps were left', '— лишалось ще два'],
  rpe7:      ['— three more were left', '— лишалось ще три'],
  rpe6:      ['— easy, four or more left', '— легко, чотири й більше в запасі'],
  all:       ['All sets of this exercise', 'Усі сети вправи'],
  allTitle:  ['{name} for sets', '{name} для сетів'],
  done:      ['Done', 'Готово'],
});
