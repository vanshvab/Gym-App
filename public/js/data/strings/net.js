/* OVERHUMAN — what the app says when a request to its server fails
   (data/api.js). English first, Ukrainian beside it (core/lang.js). */
strings('net',{
  offline:     ['You are offline. Your training is saved on this phone; this part needs the connection.',
                'Немає інтернету. Тренування збережені на телефоні; для цього потрібен звʼязок.'],
  unreachable: ['Cannot reach the server. Check the connection and try again.',
                'Не вдається звʼязатися з сервером. Перевір інтернет і спробуй ще раз.'],
  slow:        ['The server is taking too long to answer. Try again in a moment.',
                'Сервер відповідає надто довго. Спробуй ще раз за хвилину.'],
  server:      ['The server had a problem — not your doing. Try again in a moment.',
                'На сервері збій — це не твоя помилка. Спробуй ще раз за хвилину.'],
  failed:      ['The request did not go through ({n}).','Помилка запиту ({n}).'],
});
