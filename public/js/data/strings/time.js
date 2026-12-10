/* OVERHUMAN — strings: the time a workout takes and what gives when it is short
   English first, Ukrainian beside it (core/lang.js). */
strings('time',{
  title:    ['Time per workout','Час на тренування'],
  none:     ['No limit','Без ліміту'],
  min:      ['{n} min','{n} хв'],
  dayLine:  ['about {n} min','≈ {n} хв'],
  hint:     ['Minutes count each set by its kind — a heavy compound takes about twice an isolation — and your own sessions tune it once you have five logged.',
             'Хвилини рахуються за типом сету: важка базова забирає вдвічі більше, ніж ізоляція. Після п’яти твоїх тренувань час підлаштовується під тебе.'],
  tuned:    ['Tuned to your own sessions ({n} logged): ×{x}.','Підлаштовано під твої тренування (їх {n}): ×{x}.'],
  removedSets:{en:{one:'{n} set removed to fit the time — isolation first, never below 2 sets.',other:'{n} sets removed to fit the time — isolation first, never below 2 sets.'},
               uk:{one:'Забрано {n} сет, щоб вкластися в час: спершу ізоляція, не менше 2 сетів.',few:'Забрано {n} сети, щоб вкластися в час: спершу ізоляція, не менше 2 сетів.',many:'Забрано {n} сетів, щоб вкластися в час: спершу ізоляція, не менше 2 сетів.',other:'Забрано {n} сета, щоб вкластися в час: спершу ізоляція, не менше 2 сетів.'}},
  removedEx:  {en:{one:'{n} exercise removed — from the muscle with the most room above its MEV.',other:'{n} exercises removed — from the muscles with the most room above their MEV.'},
               uk:{one:'Прибрано {n} вправу — з мʼяза, що має найбільше запасу над MEV.',few:'Прибрано {n} вправи — з мʼязів, що мають найбільше запасу над MEV.',many:'Прибрано {n} вправ — з мʼязів, що мають найбільше запасу над MEV.',other:'Прибрано {n} вправи — з мʼязів, що мають найбільше запасу над MEV.'}},
  belowTitle:['Below MEV after trimming','Нижче MEV після скорочення'],
  belowRow:  ['{m}: {sets} of {mev} sets a week · {missing} short · about {min} min','{m}: {sets} із {mev} сетів на тиждень · бракує {missing} · ≈ {min} хв'],
  belowHint: ['Below MEV a muscle only holds what it has. More time, or more days, brings it back.','Нижче MEV мʼяз лише тримає те, що має. Більше часу чи днів повернуть його.'],
  over:      ['Some days still run over {n} min — there is nothing left to take out.','Деякі дні все одно довші за {n} хв — нічого більше забирати.'],
});
