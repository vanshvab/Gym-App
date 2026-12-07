/* OVERHUMAN — strings: deleting the account (ui/screen-erase.js).
   English first, Ukrainian beside it (core/lang.js). */
strings('account',{
  del:        ['Delete account', 'Видалити акаунт'],
  askTitle:   ['Delete your account?', 'Видалити акаунт?'],
  askBody:    ['This deletes your account and everything kept on our server: synced data, workouts in your friends\' feed, messages, comments and your profile photo. It cannot be undone. Data on this phone stays — Settings → Clear everything erases it.',
               'Буде видалено акаунт і все, що зберігається на нашому сервері: синхронізовані дані, тренування в стрічці друзів, повідомлення, коментарі й фото профілю. Скасувати це не можна. Дані на цьому телефоні лишаться — «Налаштування → Очистити все» стирає їх.'],
  askSend:    ['Email me a code', 'Надіслати код на пошту'],
  cancel:     ['Cancel', 'Скасувати'],
  title:      ['Delete account', 'Видалення акаунта'],
  lead:       ['Enter the code from the letter sent to {email}. It works for 10 minutes.',
               'Введи код із листа, надісланого на {email}. Він дійсний 10 хвилин.'],
  code:       ['Code from the letter', 'Код із листа'],
  go:         ['Delete account for good', 'Видалити акаунт назавжди'],
  again:      ['Send a new code', 'Надіслати новий код'],
  sent:       ['A new code is on its way.', 'Новий код уже в дорозі.'],
  done:       ['Account deleted. Data on this phone stays — Settings → Clear everything erases it.',
               'Акаунт видалено. Дані на цьому телефоні лишились — «Налаштування → Очистити все» стирає їх.'],
  'err.code':   ['Wrong or expired code. Check the latest letter.', 'Код неправильний або застарів. Перевір найновіший лист.'],
  'err.locked': ['Too many wrong tries. Send a new code.', 'Забагато неправильних спроб. Надішли новий код.'],
  'err.wait':   ['A letter went out less than a minute ago. Wait a moment.', 'Лист надіслано менше хвилини тому. Зачекай трохи.'],
  'err.mail':   ['The letter could not be sent. Try again later.', 'Лист не вдалося надіслати. Спробуй пізніше.'],
  'err.failed': ['Nothing was deleted: the server could not finish. Try again.', 'Нічого не видалено: збій на сервері. Спробуй ще раз.'],
});
