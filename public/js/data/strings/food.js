/* OVERHUMAN — food tracker strings. English first, Ukrainian beside it
   (core/lang.js). */
strings('food',{
  macroUnknown: ['The source gives no number for the macros marked —. They are left out of the day’s totals, not counted as 0.',
                 'Для макросів із позначкою — у джерелі немає числа. Вони не рахуються як 0 — їх просто немає в сумі дня.'],
  dayGaps:      {en:{one:'{n} food today lacks some macros, so those totals are lower than real.',
                     other:'{n} foods today lack some macros, so those totals are lower than real.'},
                 uk:{one:'{n} продукт сьогодні без частини макросів — ці суми нижчі за реальні.',
                     few:'{n} продукти сьогодні без частини макросів — ці суми нижчі за реальні.',
                     many:'{n} продуктів сьогодні без частини макросів — ці суми нижчі за реальні.',
                     other:'{n} продукту сьогодні без частини макросів — ці суми нижчі за реальні.'}},
});
