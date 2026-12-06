/* OVERHUMAN — keyed text for the workout logger, exercises and programs.
   English first, Ukrainian beside it (core/lang.js). */
strings('train',{
  setRemoved: ['Set {n} removed', 'Сет {n} прибрано'],
  undo:       ['Undo',            'Відмінити'],

  /* a week of a plan (domain/week-flow.js) */
  otherDay:         ['Another day', 'Інший день'],
  otherDayTitle:    ['Which day today?', 'Який день сьогодні?'],
  recommended:      ['Recommended: the most rested muscles', 'Рекомендовано: мʼязи найбільше відпочили'],
  tiredLine:        ['Trained in the last 48 h: {list}', 'Тренувались за 48 год: {list}'],
  restedLine:       ['Muscles rested', 'Мʼязи відпочили'],

  /* the lifter's plans (ui/plan-sheet.js) */
  yourPlans:        ['Your plans', 'Твої плани'],
  planActive:       ['Active', 'Активний'],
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
  planDuplicated:   ['Copy added to your plans', 'Копію додано до планів'],
  planOrder:        ['Change order', 'Змінити порядок'],
  planArchive:      ['Archive', 'Архівувати'],
  planArchiveSub:   ['Hidden from the list, nothing is deleted', 'Зникне зі списку, нічого не видаляється'],
  planUnarchive:    ['Restore from archive', 'Повернути з архіву'],
  planArchived:     ['Plan archived', 'План в архіві'],
  archive:          ['Archive', 'Архів'],
  archiveN:         ['Archive · {n}', 'Архів · {n}'],
  planDelete:       ['Delete plan', 'Видалити план'],
  planDeleteQ:      ['Delete “{name}”?', 'Видалити «{name}»?'],
  planDeleteBody:   ['The plan goes for good. Your logged workouts stay in the history.', 'План зникне назавжди. Записані тренування лишаться в історії.'],
});
