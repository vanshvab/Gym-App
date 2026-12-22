/* OVERHUMAN — strings: what the training steers around (domain/avoid.js) — the
   injury areas, a limb out of action, how bad it is, the equipment classes of the
   gym and the changes in the ordinary day. Read through getters in avoid.js, so
   every screen that draws them gets the reader's language. English first,
   Ukrainian beside it, as the screens showed them. */
strings('avoid',{
  /* the areas a person points at */
  'area.neckA':    ['Neck','Шия'],
  'area.scap':     ['Between the shoulder blades','Між лопатками'],
  'area.shoulder': ['Shoulder','Плече'],
  'area.chestA':   ['Chest and ribs','Груди, ребра'],
  'area.elbow':    ['Elbow','Лікоть'],
  'area.wrist':    ['Wrist and hand','Запʼясток, кисть'],
  'area.back':     ['Lower back','Поперек'],
  'area.absA':     ['Abs and groin','Прес, пахвина'],
  'area.hip':      ['Hip','Таз'],
  'area.knee':     ['Knee','Коліно'],
  /* was «Задня стегна», which is not Ukrainian (test/i18n-avoid.test.js) */
  'area.ham':      ['Hamstring','Задня поверхня стегна'],
  'area.calfA':    ['Calf and Achilles','Литка, ахілл'],
  'area.ankle':    ['Ankle','Гомілковостоп'],
  /* a limb out of action */
  'limb.arm':      ['Arm','Рука'],
  'limb.leg':      ['Leg','Нога'],
  /* how bad, and what the app does about it */
  'how.tweak':     ['A pinch or a pull','Защемило, потягнуло'],
  'how.tweakD':    ['I will route around what loads this area directly.','Обійду те, що навантажує цю ділянку напряму.'],
  'how.tear':      ['A tear or a strain','Надрив, розтягнення'],
  'how.tearD':     ['I will route around it and around what pulls nearby. Returning to load is gradual, and not on an app\'s advice.',
                    'Обійду і її, і те, що тягне поруч. Повертати навантаження — поступово і не за порадою застосунку.'],
  'how.out':       ['A limb out of action','Кінцівка не робоча'],
  'how.outD':      ['A cast, a fracture, an ankle you cannot stand on. What is left is what the rest of the body can do.',
                    'Гіпс, перелом, нога підвернута так, що не стати. Лишиться те, що можна робити рештою тіла.'],
  'how.dx':        ['A diagnosis from a clinician','Є діагноз від лікаря'],
  'how.dxD':       ['I will write down what the clinician said and keep it in front of you. Interpreting a diagnosis, and deciding when a restriction lifts, is not something this app will do.',
                    'Запишу, що сказав лікар, і триматиму це перед очима. Тлумачити діагноз і вирішувати, коли обмеження знімати, застосунок не буде.'],
  /* the gym's equipment classes */
  'eq.barbell':    ['Barbell','Штанга'],
  'eq.dumbbell':   ['Dumbbells','Гантелі'],
  'eq.machine':    ['Machines','Тренажери'],
  'eq.cable':      ['Cables','Блоки'],
  'eq.smith':      ['Smith','Сміт'],
  'eq.plate':      ['Plates','Диски'],
  'eq.kettlebell': ['Kettlebells','Гирі'],
  'eq.band':       ['Bands','Гуми'],
  'eq.bodyweight': ['Bodyweight','Своя вага'],
  /* what changed the ordinary day */
  'ev.move':       ['I move much less, or much more','Рухаюсь значно менше або більше'],
  'ev.trip':       ['A holiday or a trip','Відпустка, відрядження'],
  'ev.ill':        ['Illness','Хвороба'],
  'ev.work':       ['My work or my commute changed','Змінилась робота чи дорога на неї'],
  'ev.other':      ['Something else that changed the ordinary day','Інше, що змінило звичайний день']
});
