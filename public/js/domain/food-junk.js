/* OVERHUMAN — the first thing you eat today

   A sweet or an energy drink is not a crime, and this file does not stop
   anybody logging one: the diary records what was eaten, not what should
   have been. But the first entry of an empty day sets the day up, and a
   person who starts on sugar alone will be hungry in an hour with the
   protein target untouched. That is worth one word, once.

   Judged by the macros of the portion, never by the name. A name can say
   anything — "fitness bar", "protein cola", a brand nobody has heard of —
   and the numbers cannot. The same test therefore works in every language
   the catalogue speaks, and for foods it has never seen.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The two shapes of "calories with nothing in them". Both read the portion
   as it was actually logged, not an abstract 100 g, so a tablespoon of oil
   in a pan is not mistaken for a plate of chips.

   dense — a sweet, a pastry, crisps: a lot of energy per gram, carried by
   sugar or fat, with no protein worth counting.
   liquid — cola, an energy drink, juice: thin enough to drink, so the
   energy density looks harmless while the sugar of a whole meal goes down
   in two minutes without touching hunger. */
const FJ_P100_MAX=15;     /* above this the food is feeding muscle, whatever else it does: nuts, peanut butter, tofu */
const FJ_DENSE_KCAL=300;  /* kcal/100 g — chocolate 540, crisps 530, gummy sweets 343, honey 304, a banana 89 */
const FJ_DENSE_C=50, FJ_DENSE_F=25;
const FJ_SERVE_KCAL=120;  /* a portion under this is a bite, not a meal replaced: 40 g of gummy sweets is 137 */
/* Fat alone needs a bigger portion before it is anybody's breakfast: butter
   and oil are cooked with, not eaten, and 20 g of either is a pan, not a
   meal. Sugar needs no such allowance — 40 g of sweets is already the
   problem this file is about. */
const FJ_FAT_SERVE_KCAL=250;
const FJ_DRINK_KCAL=60;   /* kcal/100 g at or under which a food is drinkable */
/* Grams of carbohydrate in the glass before it counts as a sugar hit. Set
   above whole fruit on purpose: an apple is 25 g and a big banana 35 g, a
   half-litre of cola or of an energy drink is 53–55 g. Fruit is not what
   this file is for, and a rule that scolds somebody for an apple would be
   ignored — rightly — within a week. */
const FJ_DRINK_C=45;
/* The smaller gate, for a drink whose name says it is a sweet one: a 250 ml
   can is 26–28 g of sugar, and it is still the whole day's first thing. */
const FJ_DRINK_C_REFINED=20;
const FJ_P_SERVE=5;       /* grams of protein in the portion that make it a real food */

/* Fibre looked like the way to tell fruit from sweets and it is not: milk
   chocolate carries 3.4 g per 100 g, crisps 4.4, a croissant 2.6, while a
   watermelon carries 0.4. Judging by it let every one of those through and
   scolded the melon. It is not used here.

   One place needs more than the macros. A small can of an energy drink is
   27 g of sugar and an apple is 25 g, at the same energy density — nothing
   in the numbers separates them, and a rule that calls an apple junk would
   deserve to be ignored. So the sugar load alone decides at 45 g, which no
   portion of fruit reaches, and below that a drink is only called out when
   its name says what it is. The name can only ever ADD a case, never excuse
   one: a sweet with a healthy name still meets the thresholds above, and a
   protein shake never reaches this line because its protein answers first. */
const FJ_SWEET_DRINK=/cola|coke|pepsi|fanta|sprite|brus|soda|lemonade|limonade|energy ?drink|energidrikk|monster|red ?bull|burn\b|кола|лимонад|газован|енергетик|енергетичн/i;

/* Returns 'dense', 'liquid' or '' for a portion of g grams of a food with
   per-100-g macros. The name is read only for the one case above. '' is the
   answer for most of the catalogue. */
function junkKind(per,g,name){
  if(!per||!(g>0))return'';
  const k=+per.kcal||0, p=+per.p||0, c=+per.c||0, f=+per.f||0, r=g/100;
  if(p*r>=FJ_P_SERVE||p>=FJ_P100_MAX)return'';
  if(k>=FJ_DENSE_KCAL){
    const sweet=c>=FJ_DENSE_C, fatty=f>=FJ_DENSE_F;
    if(sweet&&k*r>=FJ_SERVE_KCAL)return'dense';
    if(fatty&&k*r>=FJ_FAT_SERVE_KCAL)return'dense';
  }
  if(k>0&&k<=FJ_DRINK_KCAL){
    const named=FJ_SWEET_DRINK.test(String(name||''));
    if(c*r>=(named?FJ_DRINK_C_REFINED:FJ_DRINK_C))return'liquid';
  }
  return'';
}

/* The whole decision in one call, for the screen that has just logged a food.
   o is the entry as it was written {name, g, per}; d is what the screen knows
   that this file cannot: {before} how many foods the day already held before
   this one, and {protein, meals} the day's protein goal and how many meals it
   is split over. Returns null — the usual answer — or the tip to show.

   Only an empty day earns a word. Somebody who has eaten breakfast and then
   has a sweet is having a sweet after breakfast, which is nobody's business
   but theirs, and a second warning would be nagging. */
function junkFirst(o,d){
  d=d||{};
  if(!o||!o.per||+d.before>0)return null;
  const kind=junkKind(o.per,o.g,o.name);
  if(!kind)return null;
  return junkFirstTip({kind:kind,kcal:(+o.per.kcal||0)*(+o.g||0)/100,protein:d.protein,meals:d.meals});
}

/* The word said once, when the day's diary was empty and the first thing in
   it is one of the two. opts: {kind, kcal, protein, meals} — what it is, what
   the portion costs, the day's protein goal and how many meals it is split
   over, each allowed to be missing.

   The message names what is missing rather than calling the food poison: the
   person can see for themselves that a sweet is a sweet, and what they cannot
   see is that the day's protein now has to fit into one meal fewer. */
function junkFirstTip(o){
  o=o||{};
  const kcal=Math.round(+o.kcal||0);
  const per=(+o.protein>0&&+o.meals>0)?Math.round(o.protein/o.meals):0;
  const need=per?'Нормальний прийом — це ' + per + ' г білка. ':'';
  if(o.kind==='liquid')
    return{k:'warn',t:'Це пиття, а не їжа',
      d:'У цьому '+kcal+' кКал цукру і нуль білка. Голод він не зніме: за годину повернеться ще '+
        'сильніший, а до вечора добирати білок уже ніколи. '+need+'Поїж спочатку, а це — після.'};
  return{k:'warn',t:'Так день не починають',
    d:kcal+' кКал, а білка майже немає. Такий старт тягне на солодке й далі, '+
      'а норма білка нікуди не зникла — просто доганяти її тепер нічим. '+need+'Спершу поїж нормально.'};
}
