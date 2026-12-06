/* OVERHUMAN — strings: the supplement catalogue's names
   One key per catalogue entry, supp.name.<id> (domain/supplements.js SUPPS).
   English first, Ukrainian beside it. Read through bothLangs() so a push names
   the supplement in the reader's language; strings.test checks that every
   catalogue id has its key and no key outlives its id. A person's own
   supplement is never here — what they typed is never translated. */
strings('supp',{
  'name.creatine':    ['Creatine', 'Креатин'],
  'name.caffeine':    ['Caffeine', 'Кофеїн'],
  'name.citrulline':  ['Citrulline malate', 'Цитрулін малат'],
  'name.betaalanine': ['Beta-alanine', 'Бета-аланін'],
  'name.vitd':        ['Vitamin D3', 'Вітамін D3'],
  'name.omega3':      ['Omega-3', 'Омега-3'],
  'name.magnesium':   ['Magnesium (glycinate)', 'Магній (гліцинат)'],
  'name.zma':         ['ZMA', 'ZMA'],
  'name.ashwagandha': ['Ashwagandha', 'Ашваганда'],
  'name.melatonin':   ['Melatonin', 'Мелатонін'],
  'name.probiotic':   ['Probiotic', 'Пробіотик'],
  'name.multi':       ['Multivitamin', 'Мультивітаміни'],
  'name.iron':        ['Iron', 'Залізо'],
  'name.copper':      ['Copper (chelated)', 'Мідь (хелат)'],
  'name.bcomplex':    ['B-complex', 'Вітаміни групи B'],
  'name.aces':        ['Vitamins A, C, E + selenium', 'Вітаміни A, C, E + селен'],
  'name.alcar':       ['Acetyl-L-carnitine', 'Ацетил-L-карнітин'],
  'name.tudca':       ['TUDCA', 'TUDCA'],
});
