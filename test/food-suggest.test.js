/* OVERHUMAN — "did you mean" in the food search

   Ivan, 8 Dec: a search that finds nothing should not say "nothing found"
   but offer what was most likely meant. Typos, a word typed on the other
   keyboard layout, a Russian spelling of a Ukrainian word; and nothing at
   all for a word that is no food, so it never guesses wildly.

     node test/food-suggest.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const c={};vm.createContext(c);
for(const f of ['domain/food.js','data/foods.js','domain/food-base.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
const S=q=>c.foodSuggest(q,c.FOOD_BASE), names=q=>S(q).foods.map(x=>x.name);

t('a letter missing: "грчка" means buckwheat, corrected to "гречка"',()=>{const s=S('грчка');is(s.fix,'гречка');is(names('грчка').every(n=>/Гречка/.test(n)),true)});
t('typed on the English layout: "uhtxrf" is "гречка"',()=>is(S('uhtxrf').fix,'гречка'));
t('two letters swapped count as one: "омлт" → "омлет", "chiken" → "chicken"',()=>{is(S('омлт').fix,'омлет');is(S('chiken').fix,'chicken')});
t('the correction keeps the letter й: "яйцо" → "яйце", not "яице"',()=>is(S('яйцо').fix,'яйце'));
t('a Russian spelling finds the Ukrainian food: "кураче филе"',()=>is(names('кураче филе').every(n=>/Куряче філе/.test(n)),true));
t('only the nearest are offered, never a different food one edit further: "грчка" offers no chicken',()=>is(names('грчка').some(n=>/Куряче/.test(n)),false));
/* "бурак" was the probe here until beetroot joined the base (11 Dec) with "бурак" among its
   words: it now finds the beetroot, and still never the chicken. The probe for the rule is
   "курок", two edits from "курка" and from every food word. */
t('a short word is allowed one edit only: "курок" is not turned into "курка"',()=>is(S('курок').foods.length,0));
t('"бурак" finds the beetroot, raw and boiled, and never the chicken',()=>is(S('бурак').foods.map(x=>x.base).concat(names('бурак').filter(n=>/Куряче/.test(n))),['beet','beet-c']));
/* English is the app's first language: the same in English. */
t('English: "bukwheat" → "buckwheat", "chiken brest" → "chicken breast", "bananna" → "banana"',()=>{is(S('bukwheat').fix,'buckwheat');is(S('chiken brest').fix,'chicken breast');is(S('bananna').fix,'banana')});
t('English: "ommelette" and "omlette" find the omelette, "cotage chese" the cottage cheese',()=>{is(S('ommelette').fix,'omelette');is(S('omlette').fix,'omelette');is(S('cotage chese').fix,'cottage cheese')});
t('English: the foods offered are the ones the corrected word names ("salmn" → salmon only)',()=>is(S('salmn').foods.every(x=>/salmon/i.test(x.en)),true));
t('no food is offered for what is no food',()=>is(S('xyzqw'),{fix:null,foods:[]}));
/* Ivan, 21 Dec: for foods the base does not have, "did you mean" offered
   another food — "granola" canola oil, "курага" (dried apricots) chicken,
   "fiskekaker" rice cakes. A suggestion must be a typo away: one letter in a
   word of up to seven, two up to eleven; read in the other alphabet a short
   word must be a food word exactly, and a mistyped beginning counts from
   five letters. Otherwise nothing is offered and the shop search answers. */
t('"granola" is not turned into canola oil',()=>{
  const r=S('granola');   /* since 23 Dec the list has granola itself */
  is({fix:r.fix,foods:r.foods.map(x=>x.base)},{fix:null,foods:['granola']});
});
/* Both are in the base since 22 Dec: each finds itself, and still nothing else. */
t('"курага" (dried apricots) is not turned into chicken',()=>is([S('курага').fix,S('курага').foods.map(x=>x.base)],[null,['apricot-d']]));
t('"fiskekaker" (fish cakes) is not turned into rice cakes',()=>is([S('fiskekaker').fix,S('fiskekaker').foods.map(x=>x.base)],[null,['fishcake']]));
t('other foods the base does not have get nothing either: "кутя", "борщ", "ряжанка", "sushi", "raspeball", "ramen"',()=>
  is(['кутя','борщ','ряжанка','sushi','raspeball','ramen'].filter(q=>S(q).foods.length).map(q=>q+' -> '+S(q).fix),[]));
t('a real typo is still corrected: "kyling" finds the chicken, "брокколі" is «броколі», not Norwegian "brokkoli"',()=>{
  is(S('kyling').foods.every(x=>/chicken/i.test(x.en)),true);is(S('kyling').foods.length>0,true);is(S('брокколі').fix,'броколі')});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
