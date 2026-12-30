/* OVERHUMAN — a sentence about food becomes the foods and grams that were said

   Ivan, 28 Dec 2026: «Окей, можна почати розробляти таку штуку» — said "two eggs, toast and coffee", found in the diary.

   Every line was written by hand from the food list (data/foods.js: the ids and the grams of a piece, a slice, a cup, a
   spoon; CAF_DRINKS for tea and coffee drinks) before it was run, never read off the output. 2 eggs of 50 g are 100 g;
   half a glass of milk of 244 g is 122 g; 2 dl of milk at 1.03 g/ml is 206 g.

   A line: [what was said, what is expected, the day/meal/clock]. Each expected food is
     id=grams     the food with the amount that was said
     id~grams     the food with a usual amount: it must be MARKED as guessed
     ?a,b         a question whose first choices hold a and b, nothing counted
     -            words that are no food known here: said back, never turned into one
   `d.` begins a drink of the caffeine card (d.tea). An id of the longer list may be given as a set, a|b.

     node test/food-say.test.js       the check
     node test/food-say.test.js -v    what each miss was read as   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
function world(){
  const c={console};vm.createContext(c);
  for(const f of ['core/dates.js','domain/nutrients.js','domain/food.js','data/foods.js','domain/food-base.js','domain/food-basic.js','data/food-say.js','domain/food-say.js','data/foods-more.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/^(const|let) /gm,'var '),c);
  c.ST={food:{recent:[],fav:[],custom:[],log:[]},settings:{}};c.LANGUAGE=()=>'en';c.t=k=>k;
  c.foodMoreReady();
  return c;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

const UK=[
 ['два яйця, тост і кава','egg-boil=100 bread-w~25 coffee~237'],
 ['два яйця тост і кава','egg-boil=100 bread-w~25 coffee~237'],
 ['два яйця тост з маслом і кава без цукру','egg-boil=100 bread-w~25 butter~5 coffee~237'],
 ['Два яйця. Тост. Кава.','egg-boil=100 bread-w~25 coffee~237'],
 ['я зʼїла два яйця і випила каву','egg-boil=100 coffee~237'],
 ['зʼїв три яйця','egg-boil=150'],
 ["п'ять яєць",'egg-boil=250'],
 ['одне яйце та два тости','egg-boil=50 bread-w=50'],
 ['2 яйця 2 тости','egg-boil=100 bread-w=50'],
 ['на сніданок вівсянка з бананом і чай з медом','oats-c~234 banana~118 d.tea~237 honey~7','b'],
 ['сніданок вівсянка на молоці','n01.337~350','b'],
 ['на обід двісті грам курки і сто пʼятдесят грам рису','chk-cook=200 rice-w-c=150','l'],
 ['в обід 200 г курки, 150 г рису','chk-cook=200 rice-w-c=150','l'],
 ['курка 200 грам рис 150 грам','chk-cook=200 rice-w-c=150'],
 ['курка 200г, гречка 180г','chk-cook=200 buck-c=180'],
 ['на вечерю лосось 150 грамів і броколі','salmon-c=150 broc~156','d'],
 ['учора на вечерю гречка з куркою','buck-c~168 chk-cook~100','-1 d'],
 ['вчора о восьмій вечора банан','banana~118','-1 20:00'],
 ['о восьмій ранку склянка кефіру','kefir=243','8:00'],
 ['о 8:30 кава','coffee~237','8:30'],
 ['о пів на девʼяту дві чашки кави','coffee=474','8:30'],
 ['позавчора пів авокадо','avocado=75','-2'],
 ['півсклянки молока','milk-2=122'],
 ['пів склянки молока','milk-2=122'],
 ['півбанана','banana=59'],
 ['півтора банана','banana~177'],
 ['склянка молока','milk-2=244'],
 ['дві склянки води','water=474'],
 ['200 мілілітрів молока','milk-2=206'],
 ['пів літра кефіру','kefir=515'],
 ['жменя мигдалю','almond=28'],
 ['дві жмені волоських горіхів','walnut=56'],
 ['столова ложка оливкової олії','olive-oil=13.5'],
 ['дві столові ложки арахісової пасти','pb=32'],
 ['чайна ложка меду','honey=7'],
 ['2 ст. л. сметани','sourcream=24'],
 ['ложка меду','honey~21'],
 ['дві скибки житнього хліба','bread-rye=64'],
 ['шматок хліба з маслом','bread-w=25 butter~5'],
 ['хліб з твердим сиром','bread-w~25 gulost~10'],
 ['сто грамів творогу','cottage=100'],
 ['кисломолочний сир 200 грамів','cottage=200'],
 ['десять грамів масла','butter=10'],
 ['кілограм картоплі','pot-boil=1000'],
 ['три картоплини','pot-boil=408'],
 ['картопляне пюре і котлета','mash~200 ?meatcake,fishcake'],
 ['борщ зі сметаною','bX469033~100 sourcream~12'],
 ['зелений чай','d.green~237'],
 ['капучино та банан','d.cappuccino~180 banana~118'],
 ['лате і круасан','d.latte~240 *'],
 ['кола без цукру','d.cola0~330'],
 ['кока-кола','d.cola~330'],
 ['кава з молоком','n13.079~237'],
 ['кава з цукром','coffee~237 sugar~4'],
 ['чай без цукру','d.tea~237'],
 ['двісті пʼятдесят грам полуниці','strawb=250'],
 ['250 полуниць','strawb~250'],
 ['порція протеїну','whey=32'],
 ['банка тунця','tuna-can=112'],
 ['сир','?gulost,cottage'],
 ['сік','?orange-j,apple-j'],
 ['склянка соку','?orange-j,apple-j'],
 ['горіхи','?walnut,almond'],
 ['каша','?oats-c,buck-c'],
 ['домашня сметана','sourcream~12'],
 ['великий банан і маленьке яблуко','banana~118 apple~182'],
 ['йогурт Danone','yog-lf~245'],
 ['омлет і помідор','egg-scr~61 tomato~123'],
 ['вареники десять штук','varenyky=380'],
 ['два голубці','holubtsi=206'],
 ['кавун','watermelon~100'],
 ['хінкалі і кава','- coffee~237'],
 ['я не їла хліб',''],
 ['не їв хліб, тільки яблуко','apple~182'],
 /* heard wrong: one slip is asked about, never taken */
 ['два яйця тос і кава','egg-boil=100 ?bread-w coffee~237'],
 ['гичка','*?'],
 ['малоко','milk-2~244'],
 /* no food in it */
 ['привіт як справи','-'],
 ['сьогодні гарна погода','-','0'],
 ['треба подзвонити мамі','-'],
 ['раз раз перевірка','-'],
 ['де мої ключі','-'],
 ['',''],
];
const EN=[
 ['two eggs, toast and coffee','egg-boil=100 bread-w~25 coffee~237'],
 ['two eggs toast and coffee','egg-boil=100 bread-w~25 coffee~237'],
 ['I had two eggs and a slice of toast','egg-boil=100 bread-w=25'],
 ['2 eggs with 2 slices of bread and butter','egg-boil=100 bread-w=50 butter~5'],
 ['three boiled eggs','egg-boil=150'],
 ['one fried egg','egg-fry=46'],
 ['a banana','banana=118'],
 ['half a banana','banana=59'],
 ['half an avocado','avocado=75'],
 ['a glass of milk','milk-2=244'],
 ['half a glass of milk','milk-2=122'],
 ['two glasses of water','water=474'],
 ['a handful of almonds','almond=28'],
 ['two handfuls of walnuts','walnut=56'],
 ['200 grams of chicken and 150 grams of rice','chk-cook=200 rice-w-c=150'],
 ['two hundred grams of chicken','chk-cook=200'],
 ['a hundred and fifty grams of salmon','salmon-c=150'],
 ['two hundred and fifty grams of strawberries','strawb=250'],
 ['chicken 200 grams rice 150 grams','chk-cook=200 rice-w-c=150'],
 ['chicken with rice','chk-cook~100 rice-w-c~158'],
 ['for breakfast porridge with a banana','oats-c~234 banana=118','b'],
 ['chicken and rice for lunch','chk-cook~100 rice-w-c~158','l'],
 ['salmon with broccoli for dinner','salmon-c~100 broc~156','d'],
 ['yesterday for dinner 200 g pasta','pasta-c=200','-1 d'],
 ['yesterday at eight in the evening a banana','banana=118','-1 20:00'],
 ['at 8 am coffee','coffee~237','8:00'],
 ['at half past eight two cups of coffee','coffee=474','8:30'],
 ['coffee at 9:15','coffee~237','9:15'],
 ['black coffee','coffee~237'],
 ['coffee with milk','coffee~237 milk-2~15'],
 ['coffee without sugar','coffee~237'],
 ['coffee with sugar','coffee~237 sugar~4'],
 ['green tea with honey','d.green~237 honey~7'],
 ['a cappuccino and an apple','d.cappuccino=180 apple=182'],
 ['two lattes','d.latte=480'],
 ['a diet coke','d.cola0=330'],
 ['a can of coke','d.cola=330'],
 ['one tablespoon of olive oil','olive-oil=13.5'],
 ['two tablespoons of peanut butter','pb=32'],
 ['a teaspoon of honey','honey=7'],
 ['a spoon of honey','honey~21'],
 ['a scoop of protein','whey=32'],
 ['protein shake','whey~32'],
 ['a can of tuna','tuna-can=112'],
 ['one and a half cups of rice','rice-w-c=237'],
 ['a cup of cooked buckwheat','buck-c=168'],
 ['greek yogurt with blueberries and honey','gy-0~170 blueb~148 honey~7'],
 ['cottage cheese 200 grams','cottage=200'],
 ['a kilo of potatoes','pot-boil=1000'],
 ['three potatoes','pot-boil=408'],
 ['mashed potatoes','mash~200'],
 ['200 ml of milk','milk-2=206'],
 ['half a litre of kefir','kefir=515'],
 ['ten grams of butter','butter=10'],
 ['large banana and a small apple','banana~118 apple=182'],
 ['fresh strawberries','strawb~152'],
 ['juice','?orange-j,apple-j'],
 ['a glass of orange juice','orange-j=248'],
 ['chocolate','?milkchoc,darkchoc'],
 ['nuts','?walnut,almond'],
 ['some fish','?salmon-c,cod-c'],
 ['bacon and eggs','bacon-c~100 egg-boil~50'],
 ['hummus with carrots','hummus~15 carrot~61'],
 ['spaghetti','pasta-c~140'],
 ["I didn't eat the bread",''],
 ['no bread, just an apple','apple=182'],
 /* heard wrong */
 ['two egs','?egg-boil'],
 ['bananna','?banana'],
 /* no food in it */
 ['the weather is nice','-'],
 ['call my mother','-'],
 ['testing testing','-'],
 ['where are my keys','-'],
 ['good morning','-'],
];
const NO=[
 ['to egg, brødskive og kaffe','egg-boil=100 bread-w~25 coffee~237'],
 ['to egg brødskive og kaffe','egg-boil=100 bread-w~25 coffee~237'],
 ['jeg spiste to egg og drakk kaffe','egg-boil=100 coffee~237'],
 ['tre kokte egg','egg-boil=150'],
 ['ett stekt egg','egg-fry=46'],
 ['en banan','banana=118'],
 ['en halv banan','banana=59'],
 ['en halv avokado','avocado=75'],
 ['halvannen banan','banana~177'],
 ['et glass melk','milk-2=244'],
 ['et halvt glass melk','milk-2=122'],
 ['to glass vann','water=474'],
 ['2 dl melk','milk-2=206'],
 ['en halv liter kefir','kefir=515'],
 ['en neve mandler','almond=28'],
 ['200 gram kylling og 150 gram ris','chk-cook=200 rice-w-c=150'],
 ['to hundre gram kylling','chk-cook=200'],
 ['kylling 200 gram ris 150 gram','chk-cook=200 rice-w-c=150'],
 ['kylling med ris','chk-cook~100 rice-w-c~158'],
 ['brødskive med brunost','bread-w~25 brunost~8'],
 ['to brødskiver med brunost','bread-w=50 brunost~8'],
 ['knekkebrød med ost','knekkebrod~12 gulost~10'],
 ['to knekkebrød','knekkebrod=24'],
 ['havregrøt med blåbær til frokost','oats-c~234 blueb~148','b'],
 ['til lunsj to brødskiver med leverpostei','bread-w=50 liverpate~20','l'],
 ['laks og poteter til middag','salmon-c~100 pot-boil~136','d'],
 ['i går til middag 200 gram pasta','pasta-c=200','-1 d'],
 ['i går en banan','banana=118','-1'],
 ['i forgårs et eple','apple=182','-2'],
 ['klokka åtte kaffe','coffee~237','8:00'],
 ['klokka halv ni kaffe','coffee~237','8:30'],
 ['kl 9:15 et eple','apple=182','9:15'],
 ['kaffe med melk','coffee~237 milk-2~15'],
 ['kaffe uten sukker','coffee~237'],
 ['svart kaffe','coffee~237'],
 ['te med honning','d.tea~237 honey~7'],
 ['grønn te','d.green~237'],
 ['en cappuccino og et eple','d.cappuccino=180 apple=182'],
 ['en spiseskje olivenolje','olive-oil=13.5'],
 ['to spiseskjeer peanøttsmør','pb=32'],
 ['en teskje honning','honey=7'],
 ['en porsjon proteinpulver','whey=32'],
 ['en boks tunfisk','tuna-can=112'],
 ['gresk yoghurt med bringebær','gy-0~170 raspb~123'],
 ['lettmelk','milk-1~244'],
 ['et glass appelsinjuice','orange-j=248'],
 ['tre poteter','pot-boil=408'],
 ['potetmos','mash~200'],
 ['makrell i tomat','mackerel-tom~40'],
 ['cottage cheese 200 gram','cottage=200'],
 ['ti gram smør','butter=10'],
 ['en stor banan og et lite eple','banana=118 apple=182'],
 ['ferske jordbær','strawb~152'],
 ['gulrot og agurk','carrot~61 cucumber~300'],
 ['pølse med ketsjup','frankfurter~65 ketchup~17'],
 ['juice','?orange-j,apple-j'],
 ['nøtter','?walnut,almond'],
 ['fisk','?salmon-c,cod-c'],
 ['sjokolade','?milkchoc,darkchoc'],
 ['en vaffel med syltetøy','waffle=85 jam~20'],
 ['cola zero','d.cola0~330'],
 ['jeg har ikke spist brød',''],
 /* heard wrong */
 ['bannan','?banana'],
 /* no food in it */
 ['hvordan går det','-'],
 ['fint vær','-'],
 ['ring moren min','-'],
 ['hvor er nøklene mine','-'],
];
const hm=m=>Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
const id=o=>(o.k||'').replace(/^b:/,'').replace(/^d:/,'d.');
function said(c,r){
  const w=r.when, wh=[w.day!=null?String(w.day):'',w.meal||'',w.t!=null?hm(w.t):''].filter(Boolean).join(' ');
  return{when:wh,got:r.lines.map(l=>l.state==='ok'?id(l.o)+(l.guess?'~':'=')+Math.round(l.q*l.o.ug*10)/10:l.state==='ask'?'?'+l.alts.map(id).join(','):'-')};
}
/* '' when a line reads as written, else what differs */
function miss(c,x,langs){
  const s=said(c,c.sayRead(x[0],langs)), want=x[1].split(' ').filter(Boolean);
  if(want[0]==='*?')return s.got.length===1&&!/[=~]/.test(s.got[0])?'':'read as '+s.got.join(' ');
  const same=want.length===s.got.length&&want.every((w,i)=>{
    const g=s.got[i];
    if(w==='*')return true;
    if(w[0]==='?')return g[0]==='?'&&w.slice(1).split(',').every(k=>g.slice(1).split(',').includes(k));
    if(w.includes('|')){return w.split('|').some(k=>g===k||g.replace(/[=~].*/,'')===k)}
    return w===g});
  if(!same)return'read as «'+s.got.join(' ')+'», meant «'+x[1]+'»';
  return s.when===(x[2]||'')?'':'when «'+s.when+'», meant «'+(x[2]||'')+'»';
}
const c=world(), V=process.argv.includes('-v');
if(V)for(const [n,L] of [['uk',UK],['en',EN],['no',NO]])L.forEach(x=>{const m=miss(c,x,[n]);if(m)console.log(n+' «'+x[0]+'» '+m)});
for(const [n,L] of [['Ukrainian',UK],['English',EN],['Norwegian',NO]])
  t(L.length+' '+n+' phrases, each read as it was said',()=>{
    if(L.length<60)throw new Error('the table holds '+L.length);
    const bad=L.map(x=>[x[0],miss(c,x,[{Ukrainian:'uk',English:'en',Norwegian:'no'}[n]])]).filter(x=>x[1]);
    if(bad.length)throw new Error(bad.length+' misread\n  '+bad.map(b=>'«'+b[0]+'» '+b[1]).join('\n  '));
  });
module.exports={UK,EN,NO};
/* Ivan, 29 Dec 2026: «Також я не можу сказати голосом щось типу запиши завтра на обід чи сьогодні на вечір та всі інші
   можливі варіанти». The day is Tuesday 29 December 2026; every distance is counted on the calendar by hand. */
const DAYS={uk:[
 ['запиши завтра на обід борщ','1 l'],['на завтрашній обід борщ','1 l'],['внеси вчорашню вечерю рис','-1 d'],['додай до обіду банан','l'],['запиши на обід о другій годині борщ','l 2:00'],['на вихідні рис','4'],['завтра на обід двісті грамів курки','1 l'],['сьогодні на вечір омлет','0 d'],['запиши на сьогодні на вечір рис','0 d'],
 ['сьогодні ввечері кефір','0 d'],['завтра вранці вівсянка','1 b'],['на завтра на сніданок два яйця','1 b'],['завтра вдень банан','1 l'],['заплануй на післязавтра на вечерю лосось','2 d'],
 ['банан на завтра на перекус','1 s'],['завтра о восьмій вечора банан','1 20:00'],['завтра ввечері о восьмій банан','1 20:00'],['завтра зранку о сьомій кава','1 7:00'],['вчора ввечері рис','-1 d'],
 ['завтра банан','1'],['кефір перед сном','22:00'],['завтра на ніч кефір','1 22:00'],['на ланч борщ','l'],
 ['у пʼятницю на обід борщ','3 l'],['на пʼятницю на обід борщ','3 l'],['на неділю на сніданок млинці','5 b'],['у понеділок на обід борщ','-1 l'],['на понеділок борщ','6'],['минулої пʼятниці на вечерю рис','-4 d'],
 ['минулого вівторка рис','-7'],['у вівторок рис','0'],['на вівторок рис','0'],['наступного вівторка рис','7'],['наступної середи на обід рис','1 l'],['за неділю на вечерю рис','-2 d'],
 ['2 січня на обід борщ','4 l'],['на 31 грудня на вечерю шинка','2 d'],['27 грудня банан','-2'],['3-го числа банан','5'],
 ['через два дні на обід рис','2 l'],['через тиждень рис','7'],['три дні тому на вечерю рис','-3 d'],['тиждень тому банан','-7'],['2 дні тому банан','-2']],
en:[
 ['tomorrow for lunch rice','1 l'],["add rice to tomorrow's lunch",'1 l'],["add salmon to yesterday's dinner",'-1 d'],['rice for later tonight','0 d'],['a banana after lunch','l'],['record rice for the day after tomorrow at 7 pm','2 19:00'],['I had pizza on Saturday night','-3 d'],['add rice for tomorrow lunch','1 l'],['rice tonight','0 d'],['today in the evening rice','0 d'],['tomorrow morning porridge','1 b'],['this evening a banana','0 d'],
 ['the day after tomorrow for dinner salmon','2 d'],['on Friday for lunch rice','3 l'],['last Friday rice','-4'],['next Tuesday rice','7'],['Friday evening rice','3 d'],['Monday dinner rice','-1 d'],['in two days rice','2'],['three days ago a banana','-3'],
 ['a week ago rice','-7'],['January 2 rice','4'],['2nd of January for lunch rice','4 l'],['last night rice','-1 d'],['banana before bed','22:00'],['tomorrow evening at eight a banana','1 20:00'],['yesterday morning coffee','-1 b']],
no:[
 ['i morgen til lunsj ris','1 l'],['i kveld laks','0 d'],['i morgen tidlig havregrøt','1 b'],['i overmorgen til middag laks','2 d'],['på fredag til lunsj ris','3 l'],['forrige fredag ris','-4'],['om to dager ris','2'],
 ['for tre dager siden en banan','-3'],['2. januar ris','4'],['om en uke ris','7'],['i går kveld ris','-1 d']]};
t('the day and the meal, near and far, are heard, and the food beside them is still the food',()=>{
  const w=world();w.today=()=>'2026-12-29';const bad=[];
  for(const L in DAYS)DAYS[L].forEach(x=>{
    const s=said(w,w.sayRead(x[0],[L]));
    if(s.when!==x[1])bad.push('«'+x[0]+'» when «'+s.when+'», meant «'+x[1]+'»');
    if(s.got.length!==1||s.got[0]==='-')bad.push('«'+x[0]+'» foods '+s.got.join(' '));
  });
  if(bad.length)throw new Error(bad.length+'\n  '+bad.join('\n  '));
});
t('several meals in one sentence: each food goes to its own',()=>{
  const w=world();w.today=()=>'2026-12-29';
  const at=(x,L)=>{const r=w.sayRead(x,[L||'uk']);return r.lines.map(l=>{const g=w.sayWhenAt(r.when,l.from);return id(l.o||{k:'?'})+' '+[g.day,g.meal].join(' ')})};
  eq(at('завтра на сніданок вівсянка, на обід борщ і хліб, на вечерю лосось').map(x=>x.split(' ').slice(1).join(' ')),['1 b','1 l','1 l','1 d']);
  eq(at('рис на обід, лосось на вечерю'),['rice-w-c  l','salmon-c  d'],'said after the food');
  eq(at('яйця на сніданок і рис на обід завтра'),['egg-boil 1 b','rice-w-c 1 l'],'the one day named is the day of both');
  eq(at('rice today for lunch and salmon tomorrow for dinner','en'),['rice-w-c 0 l','salmon-c 1 d']);
  eq(!!w.sayRead('завтра на обід рис і лосось',['uk']).when.list,false,'one meal is no list');
});
t('words of a day or a number that are food stay food',()=>{
  const w=world();w.today=()=>'2026-12-29';
  eq(said(w,w.sayRead('два банани і рис',['uk'])),{when:'',got:['banana=236','rice-w-c~158']});
  eq(said(w,w.sayRead('200 грамів рису на обід',['uk'])),{when:'l',got:['rice-w-c=200']});
});
t('the language chosen does not have to be the one spoken',()=>{
  eq(c.sayRead('два яйця',['en']).lang,'uk');
  eq(c.sayRead('two eggs and a slice of bread',['uk','no']).lang,'en');
  eq(c.sayRead('to egg og en brødskive',['uk','en']).lang,'no');
});
t('"at eight" is the eight o\'clock that has passed, the evening one for dinner',()=>{
  const at=(s,now)=>c.sayClock(c.sayRead(s,['en']).when,now);
  eq(at('coffee at eight',10*60),8*60);
  eq(at('coffee at eight',21*60),20*60);
  eq(at('pasta for dinner at eight',10*60),20*60);
  eq(at('coffee at 8 am',21*60),8*60);
  eq(at('coffee',21*60),null);
});
t('the food eaten before comes first: its own name, its last amount, marked as last time',()=>{
  const w=world();
  w.ST.food.recent=[{name:'Rema 1000 Kaffe Latte',per:{kcal:60,p:3,c:5,f:3},g:250,code:'7032069715'},{base:'egg-boil',src:'base',name:'x',per:{kcal:155,p:12.6,c:1.1,f:10.6},g:150,qty:3,unit:w.baseById('egg-boil').units[0].n}];
  let l=w.sayRead('eggs',['en']).lines[0];eq([id(l.o),l.q*l.o.ug,l.guess,l.last],['egg-boil',150,true,true]);
  l=w.sayRead('kaffe latte',['no']).lines[0];
  if(!l.alts.some(o=>o.x.code==='7032069715'))throw new Error('the product eaten before is not among the choices');
  w.ST.food.custom=[{id:'d1',src:'recipe',parts:[],name:'Бабусин суп',per:{kcal:40,p:2,c:5,f:1},units:[{n:'порція',g:300}]}];
  l=w.sayRead('бабусин суп',['uk']).lines[0];eq([l.state,l.o.x.name,l.q*l.o.ug],['ok','Бабусин суп',300]);
  w.ST.food.recent.unshift(Object.assign({},w.baseById('cottage'),{g:200}));
  l=w.sayRead('сир',['uk']).lines[0];eq([l.state,id(l.o)],['ok','cottage'],'the cheese this person eats answers «сир»');
});
t('reading changes nothing in the state',()=>{
  const w=world(), was=JSON.stringify(w.ST);UK.concat(EN,NO).slice(0,80).forEach(x=>w.sayRead(x[0],['uk']));eq(JSON.stringify(w.ST),was);
});
t('a choice keeps the amount that was said',()=>{
  const l=c.sayRead('two glasses of juice',['en']).lines[0], a=c.sayChoose(l,l.alts.find(o=>id(o)==='apple-j'));
  eq([a.state,a.q*a.o.ug,a.guess],['ok',496,false]);
});
t('more than one entry can hold is not taken as said',()=>{
  const l=c.sayRead('900 bananas',['en']).lines[0];if(!(l.q*l.o.ug<=5000))throw new Error('took '+l.q*l.o.ug+' g');
  const m=c.sayRead('40 kilos of rice',['en']).lines[0];eq([m.q*m.o.ug,m.guess],[158,true]);
});
/* What the screen teaches to say must itself be understood (data/food-say.js SAY_TIPS, shown while it listens). */
t('every example shown while it listens is read whole: each food found, nothing asked, nothing misheard',()=>{
  const bad=[];let n=0;
  for(const l of ['uk','en','no'])for(const h of ['m','d','e']){eq(c.SAY_TIPS[l][h].length,5,l+h);
    c.SAY_TIPS[l][h].forEach((p,i)=>{n++;const L=c.sayRead(p,[l]).lines, foods=p.replace(/^Hundre og femti /,'').replace(/ (with milk|med melk)$/,', milk').split(/, | й | і | and | og /).filter(x=>!/^(дві скибки|сто грамів|two slices|a hundred grams|to skiver|hundre gram|femti gram .*)$/i.test(x)&&!/^(Сто пʼятдесят|Hundre)$/.test(x)&&!/^A hundred$/.test(x)).length;
      if(L.length!==foods||L.some(x=>x.state!=='ok'||x.near||x.part)||(i===0&&L[0].guess)||p.length>52)bad.push(l+h+' '+p+' → '+said(c,c.sayRead(p,[l])))})}
  eq([n,bad],[45,[]]);
});
t('the owner\'s ten sentences, by hand',()=>{
  const want={uk:['egg-boil~100 bread-w n13.079','chk-cook~200 buck-c','bX930252 sourcream','banana~59 kefir~243','bX469033 bread-w~25','rice-w-c~150','varenyky~380','almond~28 apple','egg-scr tomato cucumber','deruny d.tea'],
    en:['egg-boil~100 bread-w coffee milk-2','chk-cook~200 buck-c','cottage honey','banana~59 kefir~243','rice-w-c bread-w~25','salmon-c~150','pb bread-w','almond~28 apple','egg-scr tomato cucumber','oats-c blueb d.tea']};
  for(const l of ['uk','en'])c.VOICE_TEN[l].forEach((p,i)=>{const L=c.sayRead(p,[l]).lines, w=want[l][i].split(' ');
    eq(L.map(x=>x.state==='ok'?id(x.o):x.state),w.map(x=>x.split('~')[0]),p);w.forEach((x,k)=>{const g=x.split('~')[1];if(g)eq(Math.round(L[k].q*L[k].o.ug),+g,p)})});
});
t('misheard Ukrainian lands on the food and is marked as heard',()=>{
  for(const [x,w] of [['сто грамів греш ки','buck-c'],['сир ники','bX930252'],['вориники з картоплею','varenyky'],['кіфір','kefir'],['огірак','cucumber'],['памідор','tomato'],['борч','bX469033'],['дируни','deruny']]){
    const L=c.sayRead(x,['uk']).lines;eq(L.map(l=>[l.state,id(l.o),!!l.near]),[['ok',w,true]],x)}
  eq(c.sayRead('гарна погода',['uk']).lines.filter(l=>l.state==='ok').length,0,'talk that is not food');
  eq(c.sayRead('огірок',['uk']).lines.map(l=>!!l.near),[false],'a word heard right is not marked');
});
t('a hundred and fifty in Norwegian is one number',()=>{const l=c.sayRead('hundre og femti gram laks',['no']).lines;eq(l.map(x=>[id(x.o),Math.round(x.q*x.o.ug)]),[['salmon-c',150]])});
console.log('\n'+pass+' passed, '+fail+' failed');process.exitCode=fail?1:0;
