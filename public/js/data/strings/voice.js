/* OVERHUMAN — strings: the voice coach on runs and rides (domain/voice-cues.js, ui/voice-say.js; docs/team/specs/voice-coach.md).
   English first, Ukrainian beside it (core/lang.js). These are SAID, not shown: every sentence is short and whole, numbers are
   handed in as numbers, and a pace is "{a}" — minutes and seconds as two spoken numbers ("5 42"), the way runners say it.
   Norwegian waits for Norwegian in the app; its sentences are in the plan. */
strings('voice',{
  /* start, pause, finish */
  start:      ['Started.','Почали.'],
  pause:      ['Paused.','Пауза.'],
  autoPause:  ['Auto-paused.','Автопауза.'],
  resume:     ['Resumed.','Продовжуємо.'],
  done:       [{one:'Done. {n} kilometre.',other:'Done. {n} kilometres.'},{one:'Готово. {n} кілометр.',few:'Готово. {n} кілометри.',many:'Готово. {n} кілометрів.',other:'Готово. {n} кілометра.'}],

  /* the split: one sentence each, said in this order */
  split:        ['Kilometre {n}. {a} per kilometre.','Кілометр {n}. {a} на кілометр.'],
  splitOnly:    ['Kilometre {n}.','Кілометр {n}.'],
  splitRide:    [{one:'{n} kilometre. {v} an hour.',other:'{n} kilometres. {v} an hour.'},{one:'{n} кілометр. {v} на годину.',few:'{n} кілометри. {v} на годину.',many:'{n} кілометрів. {v} на годину.',other:'{n} кілометра. {v} на годину.'}],
  splitRideOnly:[{one:'{n} kilometre.',other:'{n} kilometres.'},{one:'{n} кілометр.',few:'{n} кілометри.',many:'{n} кілометрів.',other:'{n} кілометра.'}],
  time:         ['Time: {d}.','Час: {d}.'],
  avg:          ['Average {a}.','У середньому {a}.'],
  avgRide:      ['Average {v}.','У середньому {v}.'],
  hr:           ['Heart rate {n}.','Пульс {n}.'],
  power:        ['Power {n} watts.','Потужність {n} ват.'],

  /* numbers as words go into the sentences above */
  kmh:   [{one:'{n} kilometre',other:'{n} kilometres'},{one:'{n} кілометр',few:'{n} кілометри',many:'{n} кілометрів',other:'{n} кілометра'}],
  hours: [{one:'{n} hour',other:'{n} hours'},{one:'{n} година',few:'{n} години',many:'{n} годин',other:'{n} години'}],
  mins:  [{one:'{n} minute',other:'{n} minutes'},{one:'{n} хвилина',few:'{n} хвилини',many:'{n} хвилин',other:'{n} хвилини'}],
  secs:  [{one:'{n} second',other:'{n} seconds'},{one:'{n} секунда',few:'{n} секунди',many:'{n} секунд',other:'{n} секунди'}],
  metres:[{one:'{n} metre',other:'{n} metres'},{one:'{n} метр',few:'{n} метри',many:'{n} метрів',other:'{n} метра'}],
  kms:   [{one:'{n} kilometre',other:'{n} kilometres'},{one:'{n} кілометр',few:'{n} кілометри',many:'{n} кілометрів',other:'{n} кілометра'}],

  /* the steps of a planned workout */
  stepNow:    ['Interval {i} of {n}. {len}.','Відрізок {i} з {n}. {len}.'],
  stepLast:   ['Last interval. {len}.','Останній відрізок. {len}.'],
  stepRest:   ['Recovery. {len} easy.','Відновлення. {len} легко.'],
  nextWork:   ['{d}. Next: interval, {len}.','{d}. Далі відрізок: {len}.'],
  nextRest:   ['{d}. Next: {len} easy.','{d}. Далі {len} легко.'],
  tgtPace:    ['Target {a} to {b} per kilometre.','Ціль від {a} до {b} на кілометр.'],
  tgtKmh:     ['Target {a} to {b} kilometres an hour.','Ціль від {a} до {b} кілометрів на годину.'],
  tgtW:       ['Target {a} to {b} watts.','Ціль від {a} до {b} ват.'],
  tgtHr:      ['Target heart rate {a} to {b}.','Цільовий пульс від {a} до {b}.'],

  /* outside the target */
  fast:       ['A bit fast.','Трохи швидко.'],
  slow:       ['A bit slow.','Трохи повільно.'],
  powerHi:    ['Ease off a little.','Трохи легше.'],
  powerLo:    ['Push a little more.','Трохи сильніше.'],
  hrHi:       ['Heart rate is high. Ease off.','Пульс високий. Трохи легше.'],
  hrLo:       ['Heart rate is low. A little harder.','Пульс низький. Трохи сильніше.'],
  stepWarm:   ['Warm-up. {len} easy.','Розминка. {len} легко.'],
  stepCool:   ['Cool-down. {len} easy.','Заминка. {len} легко.'],
  lenLap:     ['Until you press Lap','До натискання «Коло»'],

  /* the sheet: «Voice coach», opened from the row before the start and from the ride's menu (ui/voice-coach.js) */
  title:      ['Voice coach','Голосовий тренер'],
  on:         ['Voice','Голос'],
  onSub:      ['Speaks while the screen is on','Каже вголос, поки екран увімкнений'],
  off:        ['Off','Вимкнено'],
  every:      ['How often','Як часто'],
  everyKm:    ['Every {n} km','Кожен {n} км'],
  km:         ['{n} km','{n} км'],
  says:       ['What it says','Що каже'],
  sPace:      ['Pace for the split','Темп за відрізок'],
  sSpeed:     ['Speed for the split','Швидкість за відрізок'],
  sTime:      ['Time','Час'],
  sHr:        ['Heart rate','Пульс'],
  sPower:     ['Power','Потужність'],
  sSteps:     ['What now and what next','Що зараз і що далі'],
  sAlerts:    ['“A bit fast” or “slow”','«Трохи швидко» чи «повільно»'],
  sEvents:    ['Start, pause, finish','Старт, пауза, фініш'],
  listen:     ['Hear an example','Послухати приклад'],
  noVoice:    ['This phone cannot speak from a web page.','Цей телефон не вміє говорити зі сторінки.']
});
