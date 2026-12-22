/* OVERHUMAN — strings: deleting the account (ui/screen-erase.js), signing out and in (ui/account.js).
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
  /* Signing out and in (ui/account.js, data/sync.js syncLeave / syncArrive). Ivan, 20 Dec
     2026: an account's data never goes into another account; it stays in its own and
     comes back on signing in there again. */
  'out.ask':      ['Your data stays in your account and leaves this phone. Sign in again to get it back.',
                   'Твої дані лишаться в акаунті й зникнуть із цього телефону. Увійди знову — і вони повернуться.'],
  'out.unsynced': ['Your latest changes haven\'t reached your account yet. Connect to the internet and sign out again.',
                   'Останні зміни ще не дійшли до акаунта. Підключись до інтернету й вийди ще раз.'],
  'out.onlyHere': ['Your data is kept only on this phone, so signing out would erase it. Allow a copy in your account, or export it and clear the phone first.',
                   'Твої дані зберігаються лише на цьому телефоні, тож вихід їх стер би. Спершу дозволь копію в акаунті або експортуй дані й очисть телефон.'],
  'out.workout':  ['A workout is in progress. Finish or discard it, then sign out.',
                   'Триває тренування. Заверши або скасуй його, тоді вийди.'],
  'in.other':     ['This phone holds changes for @{handle} that haven\'t reached that account. Sign in as @{handle} first to save them.',
                   'На цьому телефоні є зміни @{handle}, які ще не дійшли до того акаунта. Спершу увійди як @{handle}, щоб їх зберегти.'],
  'in.otherAnon': ['This phone holds changes for another account that haven\'t reached it. Sign in to that account first to save them.',
                   'На цьому телефоні є зміни іншого акаунта, які ще не дійшли до нього. Спершу увійди в той акаунт, щоб їх зберегти.'],
  /* Signed out: the Sign in block at the top of More and of Settings, and the red dot on the More tab and the
     Profile row (Ivan, 21 Dec: «винести це іншою кнопкою, зробити це зрозуміліше і доступніше», «червоним маячком») */
  'in.go':        ['Sign in', 'Увійти'],
  'in.lead':      ['Sign in with your email to keep your training in your account on every device and to see friends.',
                   'Увійди поштою, щоб тренування зберігалися в акаунті на кожному пристрої і щоб бачити друзів.'],
  'in.dot':       ['Not signed in', 'Не в акаунті'],
  /* The account card (ui/account.js accountCard), after "N not in the feed yet." */
  'card.kept':    ['The server gets a summary for friends; your records are kept in your account and come back when you sign in.',
                   'На сервер іде підсумок для друзів; твої записи зберігаються в акаунті й повертаються, коли ти входиш.'],
  'card.here':    ['The server gets a summary for friends; your records are kept only on this phone.',
                   'На сервер іде підсумок для друзів; твої записи зберігаються лише на цьому телефоні.'],
});
