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
for(const f of ['domain/food.js','domain/food-base.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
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
t('a short word is allowed one edit only: "бурак" is not turned into "курка"',()=>is(S('бурак').foods.length,0));
/* English is the app's first language: the same in English. */
t('English: "bukwheat" → "buckwheat", "chiken brest" → "chicken breast", "bananna" → "banana"',()=>{is(S('bukwheat').fix,'buckwheat');is(S('chiken brest').fix,'chicken breast');is(S('bananna').fix,'banana')});
t('English: "ommelette" and "omlette" find the omelette, "cotage chese" the cottage cheese',()=>{is(S('ommelette').fix,'omelette');is(S('omlette').fix,'omelette');is(S('cotage chese').fix,'cottage cheese')});
t('English: the foods offered are the ones the corrected word names ("salmn" → salmon only)',()=>is(S('salmn').foods.every(x=>/salmon/i.test(x.en)),true));
t('no food is offered for what is no food',()=>is(S('xyzqw'),{fix:null,foods:[]}));
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
