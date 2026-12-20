/* OVERHUMAN — strings: the tab shortcuts (ui/tabs.js). Holding a tab in the bar opens a short menu of the
   things done most from that tab (Ivan, 20 Dec, variant A: «Затискаючи нижні елементи меню хочеться щоб
   вилітали шорткати до потрібних трошки схованих функцій»). English first, Ukrainian beside it (core/lang.js).
   A shortcut whose name already exists elsewhere reads that key (weekly.title, stats.title, nd.io, nd.conn,
   sore.whereTitle, plans.emptyStart). */
strings('tabsc',{
  hint:         ['Press and hold a tab for shortcuts','Натисни й утримуй вкладку — зʼявляться швидкі дії'],
  a11yHint:     ['Press and hold for shortcuts','Утримуй, щоб відкрити швидкі дії'],
  settingsRow:  ['Tab shortcuts','Швидкі дії вкладок'],
  settingsSub:  ['Press and hold a tab in the bar','Утримуй вкладку в нижньому меню'],
  settingsIntro:['Press and hold a tab in the bar to open these. Each one is also in its usual place.',
                 'Утримуй вкладку в нижньому меню, щоб відкрити ці дії. Кожна з них є і на своєму звичному місці.'],
  /* Health */
  logWeight:    ['Log weight','Записати вагу'],
  weightSub:    ['{v} kg · {when}','{v} кг · {when}'],
  agoToday:     ['today','сьогодні'],
  agoYday:      ['yesterday','учора'],
  agoDays:      {en:{one:'{n} day ago',other:'{n} days ago'},
                 uk:{one:'{n} день тому',few:'{n} дні тому',many:'{n} днів тому',other:'{n} дня тому'}},
  measure:      ['Measurements','Заміри'],
  measureDue:   ['Due now','Саме час'],
  photos:       ['Progress photos','Фото прогресу'],
  /* Sport */
  today:        ["Today's workout",'Тренування дня'],
  exN:          {en:{one:'{n} exercise',other:'{n} exercises'},
                 uk:{one:'{n} вправа',few:'{n} вправи',many:'{n} вправ',other:'{n} вправи'}},
  act:          ['Log a run or ride','Записати біг чи велоїзду'],
  exercises:    ['Exercises','Вправи'],
  /* Food */
  addFood:      ['Add food','Додати їжу'],
  scan:         ['Scan barcode','Сканувати штрихкод'],
  water:        ['Water +{v} {u}','Вода +{v} {u}'],
  quickKcal:    ['Quick calories','Швидко калорії'],
  /* Analytics */
  cmpPhotos:    ['Compare photos','Порівняти фото'],
  history:      ['History','Історія'],
  /* More */
  friends:      ['Friends','Друзі'],
  settings:     ['Settings','Налаштування'],
});
