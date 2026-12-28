/* OVERHUMAN — the day's caffeine, from the food log (domain/nutrients.js caffeineDay)

   Ivan, 15 Dec 2026, by voice, summed up and answered «Да-да-да, було б чудово»:
   coffee or an energy drink is logged as ordinary food, in any meal, scanned or
   typed ("espresso today"); under the water card the day shows only the caffeine
   total and the time of the last dose; barcode data often lacks caffeine, so
   coffee and popular drinks get typical values.

   The day below is logged the way the app logs it (addFood, the base list's own
   coffee row — USDA SR Legacy fdcId 171890, data/foods.js), with names as a
   person types them. Every expected figure is worked out by hand in the comment
   beside it from the table in docs/science/sources.md (S115–S117), never read off
   the code. The nights in the Patterns tests are the owner's real Garmin nights
   (test/fixtures/real/garmin-ivan-anon.json).

     node test/caffeine-day.test.js                                           */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js',
  'domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js',
  'domain/food.js','domain/food-kind.js','data/foods.js','domain/food-base.js','domain/nutrients.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js',
  'domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js',
  'domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/compare.js','domain/stats.js','domain/draft.js','domain/day.js',
  'domain/supplements.js','domain/supp-safety.js','domain/recovery.js',
  'data/strings/coach.js','data/strings/cmp.js','data/strings/mus.js','data/strings/food.js','data/strings/supp.js',
  /* the card and its sheet, drawn as strings (no DOM: kit.js guards its listeners) */
  'ui/icons.js','ui/kit.js','ui/screen-supps.js'];
const GARMIN=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));

function boot(nowIso){
  const NOW=new Date(nowIso).getTime();
  class FDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,RegExp,isFinite,isNaN,parseFloat,parseInt,
    navigator:{languages:['en-US']},
    sheet(h){ctx.__sheet=h},tr:s=>s,uiFormDef(){},document:{addEventListener(){},querySelector(){return null}},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v},__sheetOf(){return globalThis.__sheet}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2026-12-15';
const per0={kcal:1,p:0.1,c:0,f:0};
/* One day of coffee, as the person logged it. */
function coffeeDay(A,d){
  d=d||DAY;
  const base=A.FOOD_BASE.find(x=>x.base==='coffee');
  A.addFood({date:d,t:8*60+10,name:base.name,g:237,per:base.per,meal:'b'});                       // the base row, a cup
  A.addFood({date:d,t:11*60,name:'Espresso',g:30,per:per0});                                      // typed
  const cap=A.addFood({date:d,t:0,name:'Капучино',g:180,per:{kcal:41,p:2.2,c:3.4,f:2}});         // typed, put in lunch
  A.addFood({date:d,t:12*60,name:'Coca-Cola Zero',g:330,per:{kcal:0.3,p:0,c:0,f:0},code:'5449000131805'});
  A.addFood({date:d,t:16*60+10,name:'Red Bull Energy Drink',g:250,per:{kcal:46,p:0,c:11,f:0},nut:{caffeine:32,sugars:11}}); // scanned, label figure
  A.addFood({date:d,t:20*60,name:'Decaf coffee',g:237,per:per0});
  A.addFood({date:d,t:13*60,name:'Chicken breast',g:150,per:{kcal:165,p:31,c:0,f:3.6}});
  /* the cappuccino carries no clock of its own, only its meal (an import does
     this): its time is lunch's, 13:00 with the default day */
  cap.t=null;cap.mid='l';
  return d;
}

/* ---------- the total, by hand ----------
   brewed coffee 40 mg/100 g × 237 g = 94.8 → 95
   espresso     212 mg/100 g ×  30 g = 63.6 → 64
   cappuccino   one shot (180 g rounds to 1 shot of 240 g) = 63
   cola          10 mg/100 g × 330 g = 33
   Red Bull     its own label, 32 mg/100 g × 250 g = 80
   decaf, chicken: 0
   total 95 + 64 + 63 + 33 + 80 = 335 mg; the last dose 16:10 (decaf is not caffeine) */
t('a day with coffee, espresso, a cappuccino, a cola and a Red Bull comes to 335 mg, the last at 16:10',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  const c=A.caffeineDay(DAY);
  is(c.mg,335,'total');
  is(c.last,'16:10','last dose');
  is(c.items.map(x=>[x.name,x.mg,x.src]),[
    ['Кава чорна',95,'typical'],['Espresso',64,'typical'],['Coca-Cola Zero',33,'typical'],['Капучино',63,'typical'],['Red Bull Energy Drink',80,'own']],'items in the order they were had');
});
t('typical values: a scanned drink with no caffeine figure still counts, from the table (cola 10 mg/100 ml × 330 ml = 33)',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Pepsi 0,33l',g:330,per:{kcal:43,p:0,c:11,f:0},nut:{sugars:11}});
  is(A.caffeineDay(DAY).mg,33);
  is(A.caffeineDay(DAY).items[0].k,'cola');
});
/* S240: the Norwegian bottler gives Pepsi Max 120 mg a litre, a fifth more than a cola: 330 ml × 12/100 = 39.6 → 40 */
t('Pepsi Max was counted as a cola, 33 mg a can: it has 40',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Pepsi Max 0,33l',g:330,per:{kcal:0.4,p:0,c:0,f:0},nut:{sugars:0}});
  is(A.caffeineDay(DAY).mg,40);
  is(A.caffeineDay(DAY).items[0].k,'pepsi0');
  A.addFood({date:DAY,t:610,name:'Пепсі Макс 0,33 л',g:330,per:{kcal:0.4,p:0,c:0,f:0}});A.addFood({date:DAY,t:620,name:'Пепсі 0,33 л',g:330,per:{kcal:43,p:0,c:11,f:0}});
  is(A.caffeineDay(DAY).items.map(x=>[x.k,x.mg]),[['pepsi0',40],['pepsi0',40],['cola',33]],'spelt in Ukrainian');
});
t('the food\'s own caffeine wins over the table: a 500 ml can labelled 30 mg/100 ml is 150, not 32 × 5 = 160',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Monster Energy',g:500,per:{kcal:47,p:0,c:12,f:0},nut:{caffeine:30}});
  is(A.caffeineDay(DAY).mg,150);
});
t('an own figure of 0 is measured none: decaf with caffeine 0 on its label adds nothing',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Espresso',g:30,per:per0,nut:{caffeine:0}});
  is(A.caffeineDay(DAY).mg,0);
});
t('lattes by the shot: 350 ml is one shot (63), 470 ml two (126)',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Latte',g:350,per:per0});
  is(A.caffeineDay(DAY).mg,63);
  A.addFood({date:DAY,t:700,name:'Flat white grande',g:470,per:per0});
  is(A.caffeineDay(DAY).mg,63+126);
});
t('tea: black 20 and green 12 mg/100 ml — a 250 ml mug each is 50 and 30; herbal tea and iced tea get no figure',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Чай чорний',g:250,per:per0});
  A.addFood({date:DAY,t:700,name:'Green tea',g:250,per:per0});
  A.addFood({date:DAY,t:800,name:'Чай ромашковий',g:250,per:per0});
  A.addFood({date:DAY,t:900,name:'Lipton Ice Tea',g:500,per:per0});
  is(A.caffeineDay(DAY).items.map(x=>x.mg),[50,30]);
});
t('a food flavoured with coffee is not a drink of it: coffee cake and a coffee yoghurt add nothing',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Coffee cake',g:120,per:{kcal:400,p:5,c:50,f:20}});
  A.addFood({date:DAY,t:700,name:'Coffee yoghurt',g:150,per:{kcal:90,p:4,c:12,f:3}});
  is(A.caffeineDay(DAY).mg,0);
});

/* ---------- the last dose ---------- */
t('the last dose is the latest time: an entry\'s own time, or its meal\'s time when it has none',()=>{
  const A=boot(DAY+'T18:00:00');
  const e=A.addFood({date:DAY,t:0,name:'Капучино',g:180,per:per0});
  e.t=null;e.mid='s1';                     // the 18:30 meal of the default day
  A.addFood({date:DAY,t:9*60,name:'Espresso',g:30,per:per0});
  is(A.caffeineDay(DAY).last,'18:30');
});
t('no clock and no meal: counted in the total, but no last time is made up',()=>{
  const A=boot(DAY+'T18:00:00');
  const e=A.addFood({date:DAY,t:0,name:'Espresso',g:30,per:per0});
  e.t=null;
  const c=A.caffeineDay(DAY);
  is([c.mg,c.last],[64,null]);
});

/* ---------- no line on a day without caffeine ---------- */
t('a day of food without caffeine: total 0, no last time, nothing to draw',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Chicken breast',g:150,per:{kcal:165,p:31,c:0,f:3.6}});
  A.addFood({date:DAY,t:700,name:'Decaf coffee',g:237,per:per0});
  is(A.caffeineDay(DAY),{mg:0,last:null,lastMin:null,items:[]});
});

/* ---------- the bedtime rule, one copy ---------- */
t('16:10 with bedtime 23:00 is late (6 h 50 min), 15:00 is not (exactly 8 h)',()=>{
  const A=boot(DAY+'T18:00:00');
  ok(A.cafLate(16*60+10,23*60),'16:10');
  ok(!A.cafLate(15*60,23*60),'15:00');
  const A2=boot(DAY+'T18:00:00'); coffeeDay(A2);
  is(A2.caffeineLate(DAY),{late:true,before:410,bed:'23:00',last:'16:10'});
});
t('bedtime 00:30: my 08:00 caffeine was "late" (bedtime read as the morning) — it is 16 h 30 min before bed',()=>{
  const A=boot(DAY+'T18:00:00');
  ok(!A.cafLate(8*60,30),'08:00 before a 00:30 bedtime');
  ok(A.cafLate(17*60,30),'17:00 is 7 h 30 min before 00:30');
  ok(A.cafLate(10,30),'00:10, after midnight, before a 00:30 bedtime');
});
t('the supplements\' caffeine note and the food log read one rule: a stack dose at 08:00 with bedtime 00:30 says nothing',()=>{
  const A=boot(DAY+'T10:00:00');
  A.ST.profile.day={wk:{wake:7*60+30,meals:[480,780,1110,1260],sleep:30}};
  A.ST.supps={stack:[{id:'caffeine',dose:'200 мг',time:'08:00',days:'all'}],log:{}};
  is(A.suppNotes().filter(n=>n.id==='caffeine').length,0);
});
t('Rule E: coffee logged at 16:10 with bedtime 23:00 shows the late note on the supplements, with the time and the bedtime',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  A.ST.supps={stack:[{id:'creatine',dose:'5 г',time:'09:00',days:'all'}],log:{}};
  const n=A.suppNotes().filter(x=>x.id==='caffeine');
  is(n.length,1,'one note');
  ok(/16:10/.test(n[0].p)&&/23:00/.test(n[0].p)&&/8 hours/.test(n[0].p),n[0].p);
});
t('Rule E: a stack dose already late says it once, not twice with the coffee',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  A.ST.supps={stack:[{id:'caffeine',dose:'200 мг',time:'17:00',days:'all'}],log:{}};
  is(A.suppNotes().filter(x=>x.id==='caffeine').length,1);
});

/* ---------- the Patterns card on Health (recovery.js) ----------
   The owner's real nights. The 90 days up to the newest night are split: the
   days before the 8 shortest following nights get a coffee at 18:00 (late
   against 23:00), the others a coffee at 09:00. The expected sentence carries
   the means of those real nights, computed here by hand from the fixture. */
function withNights(A,late){
  A.ST.daily=JSON.parse(JSON.stringify(GARMIN.days));
  const last=Object.keys(A.ST.daily).sort().pop();
  const days=[];for(let i=1;i<89;i++)days.push(A.addDays(last,-i));
  const night=d=>{const x=A.ST.daily[A.addDays(d,1)];return x&&x.sleep&&x.sleep.total>0?x.sleep.total:null};
  const real=days.filter(d=>night(d)!=null);
  const lateDays=real.slice().sort((a,b)=>night(a)-night(b)).slice(0,late);
  const base=A.FOOD_BASE.find(x=>x.base==='coffee');
  real.forEach(d=>{
    A.addFood({date:d,t:lateDays.includes(d)?18*60:9*60,name:base.name,g:237,per:base.per});
    A.addFood({date:d,t:13*60,name:'Rice',g:300,per:{kcal:130,p:2.7,c:28,f:0.3}});
  });
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
  return{a:mean(lateDays.map(night)),b:mean(real.filter(d=>!lateDays.includes(d)).map(night)),na:lateDays.length,nb:real.length-lateDays.length};
}
t('Patterns: after days with late caffeine the real nights are shorter, and the card says so with both means',()=>{
  const A=boot('2026-05-07T12:00:00');
  const x=withNights(A,8);
  ok(x.b-x.a>=20,'the fixture itself: '+x.a+' vs '+x.b);
  const f=A.recoveryPatternsCalc('month',0).find(p=>p.id==='caffeine');
  ok(f,'a caffeine finding');
  is(f.t,'After days with caffeine less than 8 hours before bed you sleep '+A.rcvHM(x.a)+', after the other days '+A.rcvHM(x.b));
  ok(f.p.indexOf('Nights after late caffeine: '+x.na+'; after the other logged days: '+x.nb)===0,f.p);
});
t('Patterns: four late days are too few — nothing is said',()=>{
  const A=boot('2026-05-07T12:00:00');
  withNights(A,4);
  is(A.recoveryPatternsCalc('month',0).filter(p=>p.id==='caffeine').length,0);
});
t('Patterns: without any food logged, caffeine is never guessed and nothing is said',()=>{
  const A=boot('2026-05-07T12:00:00');
  A.ST.daily=JSON.parse(JSON.stringify(GARMIN.days));
  is(A.recoveryPatternsCalc('month',0).filter(p=>p.id==='caffeine').length,0);
});


/* ---------- the card under the water ----------
   Variant C (Ivan, 20 Dec: «Оцей найбільше мені подобається візуально»): the figure against 400 mg, whether the last
   dose is clear of bedtime, the day strip, the list behind a row, three drinks in one tap. On a day without caffeine it
   still shows (the coordinator's decision, 20 Dec: the quick adds have to be reachable), and the switch hides it. */
t('the card: "335 of 400 mg", late for sleep, "Last 16:10 · 6.8 h before bed", coloured only past a limit',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  const h=A.caffeineCard();
  ok(/<b class="wttl">Caffeine<\/b>/.test(h),'the name');
  ok(/<b class="num">335<\/b> of 400 mg/.test(h),'the figure: 95 + 64 + 63 + 33 + 80 = 335');
  ok(/aria-label="335 of 400 mg, Late for sleep. Last 16:10 · 6.8 h before bed"/.test(h),'one sentence for VoiceOver');
  /* 23:00 − 16:10 = 6 h 50 min = 6.83 h, said to one decimal */
  ok(h.indexOf('Last 16:10 · 6.8 h before bed')>=0,'the last dose and the hours to bed');
  ok(/5 drinks/.test(h),'the list row counts the five drinks');
  ok(!/cafover/.test(h),'335 mg is under 400 a day and no drink is over 200');
  is((h.match(/cafQuick\('/g)||[]).length,3,'three drinks in one tap');
});
t('on a day without caffeine the card still shows 0 and its three drinks',()=>{
  const A=boot(DAY+'T12:00:00');
  A.addFood({date:DAY,t:600,name:'Chicken breast',g:150,per:{kcal:165,p:31,c:0,f:3.6}});
  const h=A.caffeineCard();
  ok(/<b class="num">0<\/b> of 400 mg/.test(h),'0 of 400');
  ok(h.indexOf('Nothing yet · fine until 15:00')>=0,'23:00 − 8 h = 15:00');
  is((h.match(/cafQuick\('/g)||[]).length,3,'the three drinks');
});
t('switched off, the card is not drawn at all',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  A.ST.settings.cafCard=false;
  is(A.caffeineCard(),'');
  is(A.cafCardOn(),false);
  A.ST.settings.cafCard=true;
  ok(A.caffeineCard().length>0,'on again');
});
t('the card turns warn past 400 mg a day: five espressos of 30 ml (5 × 64 = 320) and a cola 330 (33) and a Red Bull 250 (80) = 433',()=>{
  const A=boot(DAY+'T18:00:00');
  for(let i=0;i<5;i++)A.addFood({date:DAY,t:480+i*60,name:'Espresso',g:30,per:per0});
  A.addFood({date:DAY,t:900,name:'Coca-Cola',g:330,per:per0});
  A.addFood({date:DAY,t:960,name:'Red Bull',g:250,per:per0});
  is(A.caffeineDay(DAY).mg,433);
  ok(/cafover/.test(A.caffeineCard()),'warn colour');
});
t('the (i) sheet lists each drink with its source and says the limits and the bedtime with numbers',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  A.caffeineInfo(DAY);
  const h=A.__sheetOf();
  ['Кава чорна','Espresso','Typical espresso: 212 mg per 100 ml','Typical: 1 espresso shot, 63 mg','From the food&#39;s own data',
   'Today: 335 mg of the 400 mg a day','400 mg a day and up to 200 mg at a time','at 60 kg that is 180 mg',
   'Your last caffeine was at 16:10, less than 8 hours before your usual bedtime (23:00)','With bedtime at 23:00, that is by 15:00']
    .forEach(s=>ok(h.indexOf(s)>=0,'missing: '+s));
});

/* ---------- the drinks of the card and of More (Ivan, 20 Dec) ----------
   Each figure by hand from S117 and the portion of S118: espresso 30 g × 212/100 = 63.6 → 64; double 60 g → 127.2 → 127;
   brewed coffee 237 g × 40/100 = 94.8 → 95; americano 240 g, cappuccino 180 g and latte 240 g are one shot, 63;
   double latte 470 g is round(470/240) = 2 shots, 126; black tea 237 × 20/100 = 47.4 → 47; green 237 × 12/100 = 28.44 → 28;
   cola 330 × 10/100 = 33; energy drink 250 × 32/100 = 80; 500 → 160. */
const DRINK_MG={espresso:64,espresso2:127,coffee:95,americano:63,cappuccino:63,latte:63,latte2:126,tea:47,green:28,cola:33,energy:80,energy2:160,
  /* 22 Dec: cola zero 330 × 10/100 = 33; Pepsi Max 330 × 12/100 = 39.6 → 40; an energy drink zero as the sugared one */
  cola0:33,pepsi0:40,energy0:80,energy02:160};
['en','uk'].forEach(function(lang){
  t('every drink is counted as its button says ('+lang+')',()=>{
    const A=boot(DAY+'T07:00:00'); A.ST.settings.lang=lang;
    is(A.CAF_DRINKS.map(d=>d.id).sort(),Object.keys(DRINK_MG).sort(),'the list');
    A.CAF_DRINKS.forEach(function(d){
      is(A.cafDrinkMg(d),DRINK_MG[d.id],d.id+' on the button');
      const e=A.cafDrinkAdd(d.id,DAY);
      ok(e,d.id+' logged');
      is(A.caffeineDay(DAY).items.find(x=>x.id===e.id).mg,DRINK_MG[d.id],d.id+' as counted');
    });
    is(A.caffeineDay(DAY).mg,Object.values(DRINK_MG).reduce((a,b)=>a+b,0),'the day');
  });
});
t('a quick drink is a food entry of this minute: a coffee at 07:35 is 237 g of the base list\'s coffee, 2 kcal',()=>{
  const A=boot(DAY+'T07:35:00');
  const e=A.cafDrinkAdd('coffee',DAY);
  is([e.date,e.t,e.g],[DAY,455,237]);
  is(Math.round(A.dayTotals(DAY).kcal),2,'237 g × 1 kcal / 100 g');
  is(A.caffeineDay(DAY).last,'07:35');
});
t('own amount: 200 mg is 200 mg; 0, −5 and 1 500 mg (past the 1 200 mg the FDA calls toxic) are refused',()=>{
  const A=boot(DAY+'T09:00:00');
  is(A.cafOwnAdd(0,DAY),null); is(A.cafOwnAdd(-5,DAY),null); is(A.cafOwnAdd(1500,DAY),null); is(A.cafOwnAdd('abc',DAY),null);
  ok(A.cafOwnAdd(200,DAY),'200 logged');
  is(A.caffeineDay(DAY).mg,200);
  ok(A.cafOwnAdd(1200,DAY),'1 200 is still a dose');
  is(A.caffeineDay(DAY).mg,1400);
});

/* ---------- pills and pre-workouts from Supplements (Ivan, 20 Dec: «кофеїн таблетками… предтрен… дружити з
   карточкою кофеїну») — one record, read by the card, the Supplements' note and the 8-hour rule alike ---------- */
function pillAndPre(A){
  const pill=A.suppSaveCustom({n:'Caffeine pill',amount:200,unit:'mg',form:'tablet',sched:{kind:'daily',start:'2026-12-01'},times:['12:00']});
  const pre=A.suppSaveCustom({n:'Pre-workout',amount:1,unit:'scoops',form:'powder',caf:300,sched:{kind:'daily',start:'2026-12-01'},times:['17:00']});
  return{pill,pre};
}
t('a coffee, a caffeine pill and a pre-workout on one day: 95 + 200 + 300 = 595 mg, last 17:00, late for a 23:00 bed',()=>{
  const A=boot(DAY+'T18:00:00');
  const base=A.FOOD_BASE.find(x=>x.base==='coffee');
  A.addFood({date:DAY,t:480,name:base.name,g:237,per:base.per});
  const {pill,pre}=pillAndPre(A);
  is(A.caffeineDay(DAY).mg,95,'not taken yet: nothing from Supplements');
  A.suppMark(pill.id,DAY,true); A.suppMark(pre.id,DAY,true);
  const c=A.caffeineDay(DAY);
  is(c.mg,595,'the day');
  is(c.items.map(x=>[x.t,x.mg,x.src]),[[480,95,'typical'],[720,200,'supp'],[1020,300,'supp']],'each at its time');
  is(c.last,'17:00');
  const L=A.caffeineLate(DAY); is([L.late,L.before],[true,360],'23:00 − 17:00 = 6 h, under 8');
  /* the card shows the same total, warn: over 400 a day and 300 in one dose */
  const h=A.caffeineCard(); ok(/<b class="num cafover">595<\/b>/.test(h),'the card');
  /* QA, 20 Dec: the card said «3 напої» with a pill among them — a pill is not a drink. With a supplement on the
     list the link counts sources; a day of drinks only still says drinks. */
  ok(/3 sources/.test(h)&&!/drinks?\b/.test(h.replace(/aria-label="[^"]*"/g,'')),'three sources on the list, no pill called a drink');
  A.ST.settings.lang='uk';ok(/3 джерела/.test(A.caffeineCard()),'uk: «3 джерела»');A.ST.settings.lang='en';
  /* Supplements say the same late dose, from the same selector */
  const n=A.suppNotes().find(x=>x.id==='caffeine'&&x.k==='warn');
  ok(n,'the late note in Supplements');
});
t('no double count: a dose is the supplement\'s tick, a pre-workout without a figure counts nothing, untaking it takes it off',()=>{
  const A=boot(DAY+'T18:00:00');
  const {pill}=pillAndPre(A);
  const bare=A.suppSaveCustom({n:'Pre-workout X',amount:1,unit:'scoops',form:'powder',sched:{kind:'daily',start:'2026-12-01'},times:['16:00']});
  A.suppMark(pill.id,DAY,true); A.suppMark(bare.id,DAY,true);
  is(A.caffeineDay(DAY).mg,200,'the pill only; the bare pre-workout has said no mg');
  is(A.cafSuppMine().find(x=>x.id===bare.id).mg,null,'and More asks for it');
  is(A.ST.food.log.length,0,'nothing was copied into the food log');
  A.suppMark(pill.id,DAY,false);
  is(A.caffeineDay(DAY).mg,0,'marked not taken: off the card');
  is(A.suppTaken(pill.id,DAY),false,'the same tick in Supplements');
});
t('caffeine from the ready list counts by its usual 200 mg until the person sets theirs, then by theirs, at its own time',()=>{
  const A=boot(DAY+'T18:00:00');
  A.suppAdd('caffeine'); A.suppSet('caffeine',{time:'10:00'});
  A.suppMark('caffeine',DAY,true);
  let c=A.caffeineDay(DAY);
  is([c.mg,c.last],[200,'10:00']);
  A.suppSet('caffeine',{dose:'100 mg'}); is(A.caffeineDay(DAY).mg,100,'typed before 28 Dec');
  is(A.suppReadySave('caffeine',{amount:0.15,unit:'g',times:['10:00'],days:'all'}),true); c=A.caffeineDay(DAY); is([c.mg,c.last],[150,'10:00']);
  is(A.suppReadySave('caffeine',{amount:2,unit:'tsp',times:['10:00'],days:'all'}),true); is(A.caffeineDay(DAY).mg,0,'a spoon is not turned into milligrams');
});
t('a serving of caffeine past 1 200 mg in the supplement form is a typing slip: refused',()=>{
  const A=boot(DAY+'T18:00:00');
  const o={n:'Pre-workout',amount:1,unit:'scoops',form:'powder',sched:{kind:'daily'},times:['17:00']};
  is(A.suppCustomError(Object.assign({},o,{caf:5000})),'caf');
  is(A.suppCustomError(Object.assign({},o,{caf:250})),'');
  is(A.suppCustomError(Object.assign({},o,{caf:''})),'');
});

/* ---------- a heavy day never overflows (Ivan, 20 Dec: 5 energy drinks, 4 coffees, 25 espressos) ---------- */
t('5 energy drinks, 4 coffees and 25 espressos: 2 380 mg, every bar inside the strip, every entry on the list',()=>{
  const A=boot(DAY+'T22:00:00');
  const base=A.FOOD_BASE.find(x=>x.base==='coffee');
  for(let i=0;i<5;i++)A.addFood({date:DAY,t:420+i*150,name:'Energy drink',g:250,per:per0});
  for(let i=0;i<4;i++)A.addFood({date:DAY,t:450+i*120,name:base.name,g:237,per:base.per});
  for(let i=0;i<25;i++)A.addFood({date:DAY,t:480+i*30,name:'Espresso',g:30,per:per0});
  /* 5 × 80 + 4 × 95 + 25 × 64 = 400 + 380 + 1 600 */
  is(A.caffeineDay(DAY).mg,2380);
  const h=A.caffeineCard();
  const hs=[...h.matchAll(/class="cafdose" style="left:([\d.]+)%;height:(\d+)px"/g)].map(m=>[+m[1],+m[2]]);
  ok(hs.length>0&&hs.length<34,'close doses are one bar: '+hs.length+' bars for 34 drinks');
  ok(hs.every(x=>x[1]>=5&&x[1]<=22),'no bar taller than the 22 px strip');
  ok(hs.every(x=>x[0]>=0&&x[0]<=100),'no bar past the strip');
  A.caffeineInfo(DAY);
  is((A.__sheetOf().match(/class="cafed"/g)||[]).length,34,'the list holds every one');
});

/* ---------- a drink of one's own (Ivan, 22 Dec: «еспресо з 200 грам апельсинового соку, це виходить Bumblebee…
   щоб тобі додавався і як останнє, що ти пив в кофеїн») ----------
   By hand: espresso 30 g × 212/100 = 63.6 mg; orange juice none; over 230 g that is 27.65 mg per 100 g, and the
   whole glass 63.6 → 64. Energy: espresso 9 × 0.3 + juice 45 × 2 = 92.7 kcal. */
const esp={name:'Espresso',g:30,per:{kcal:9,p:0.1,c:1.7,f:0.2}};
const juiceOf=(A,g)=>{const b=A.FOOD_BASE.find(x=>x.base==='orange-j');return{name:b.en,g:g,per:b.per}};
const bumble=A=>A.recipeFood({name:'Bumblebee',items:[esp,juiceOf(A,200)],drink:true});
t('Bumblebee counted as 0 mg: an espresso with 200 g of orange juice is the espresso\'s 64 mg, last drunk at its time',()=>{
  const A=boot(DAY+'T15:30:00'), d=A.saveDish(bumble(A));
  is(d.nut.caffeine,27.65,'per 100 g'); is(d.nutGap.indexOf('caffeine'),-1,'juice has none: nothing is missing');
  const e=A.cafDishAdd(d.id,DAY);
  is([e.g,e.qty,e.unit],[230,1,'склянка'],'one glass');
  const c=A.caffeineDay(DAY);
  is([c.mg,c.last,c.items[0].name,c.items[0].src],[64,'15:30','Bumblebee','parts']);
  is(A.caffeineLate(DAY).late,true,'15:30 is under 8 h before 23:00: the sleep rule sees it');
  is(Math.round(A.dayTotals(DAY).kcal),93,'its energy');
  A.editFood(e.id,{g:115,date:DAY,t:930});
  is(A.caffeineDay(DAY).mg,32,'half a glass, 31.8');
});
t('Bumblebee is the same drink out of a backup file: the whole state written out and read in again',()=>{
  const A=boot(DAY+'T15:30:00'), d=A.saveDish(bumble(A)); A.cafDishAdd(d.id,DAY);
  const file=JSON.stringify(A.ST), B=boot(DAY+'T15:30:00'); Object.assign(B.ST,JSON.parse(file));
  is(B.caffeineDay(DAY).mg,64); is(B.cafMine().map(o=>[o.dish.name,o.g,o.mg]),[['Bumblebee',230,64]]);
});
t('a pitcher for two: one glass is half of it, 1 shot + 1 shot over two glasses = 64 mg each',()=>{
  const A=boot(DAY+'T12:00:00');
  const d=A.saveDish(A.recipeFood({name:'Pitcher',items:[Object.assign({},esp,{g:60}),juiceOf(A,400)],servings:2,drink:true}));
  is(A.lastPortion(d),230); is(A.caffeineDay(DAY).mg,0); A.cafDishAdd(d.id,DAY); is(A.caffeineDay(DAY).mg,64);
});
t('a dish saved before 22 Dec, without its parts\' nutrients, and its old entry count too, and reading writes nothing',()=>{
  const A=boot(DAY+'T12:00:00'), f=bumble(A);
  const old={id:'old1',at:1,name:f.name,src:'recipe',code:null,per:f.per,units:[{n:'уся страва',g:230}],
    parts:f.parts.map(p=>({name:p.name,g:p.g,per:p.per})),cook:{w:null,s:1}};
  A.ST.food.custom=[old];
  A.ST.food.log=[{id:'e1',date:DAY,t:600,name:'Bumblebee',g:230,per:Object.assign({},f.per),meal:'Прийом',code:null}];
  const was=JSON.stringify(A.ST);
  is(A.caffeineDay(DAY).mg,64,'the old entry');
  is(A.cafMine().map(o=>[o.dish.id,o.g,o.mg]),[['old1',230,64]],'listed among My drinks');
  is(A.dishNutOf(old).nut.sugars,7.3,'and the juice\'s sugars: 8.4 × 2 / 2.3');
  is(JSON.stringify(A.ST)===was,true,'a read wrote the state');
});
t('a decaf latte of one\'s own is not a coffee, whatever it is called; its caffeine is said unknown, not 0',()=>{
  const A=boot(DAY+'T12:00:00'), m=A.FOOD_BASE.find(x=>x.base==='milk-32');
  const f=A.recipeFood({name:'My latte',items:[{name:'Decaf coffee',g:60,per:per0},{name:m.en,g:200,per:m.per}],drink:true});
  A.saveDish(f);A.addFood(Object.assign(A.foodCore(f),{date:DAY,t:600,g:260}));
  is(A.caffeineDay(DAY).mg,0,'a decaf was counted as a latte\'s shot');
  is(f.nutGap.indexOf('caffeine')>=0,true,'said unknown');
  const iced=A.recipeFood({name:'Iced coffee',items:[{name:'Decaf coffee',g:200,per:per0}],drink:true});
  is(iced.nutGap.indexOf('caffeine')>=0,true,'a decaf alone'); A.addFood(Object.assign(A.foodCore(iced),{date:DAY,t:610,g:200}));
  is(A.caffeineDay(DAY).mg,0,'a decaf alone was counted as a coffee');
});
t('a part nobody gives a figure for makes the caffeine "at least", never a silent whole',()=>{
  const A=boot(DAY+'T12:00:00');
  const f=A.recipeFood({name:'Mix',items:[esp,{name:'Guarana powder',g:5,per:{kcal:300,p:5,c:60,f:2}}],drink:true});
  is(f.nutGap.indexOf('caffeine')>=0,true); is(A.partsNoCaf(f.parts),['Guarana powder']);
  A.addFood(Object.assign(A.foodCore(f),{date:DAY,t:600,g:35}));
  is([A.caffeineDay(DAY).mg,A.caffeineDay(DAY).items[0].part],[64,true]);
});
t('a dish of three litres cooked down carries its nutrients by the finished weight: rice\'s fibre 1.3 × 1.5 over 750 g',()=>{
  const A=boot(DAY+'T12:00:00'), r=A.FOOD_BASE.find(x=>x.base==='rice-w-r');
  is(A.recipeFood({name:'Rice',items:[{name:r.en,g:150,per:r.per,nut:r.nut}],cookedG:750}).nut.fiber,0.26);
});
t('the quick drinks: Bumblebee is first on the day it was made, by its count after that, and one tap adds it as it is now',()=>{
  const A=boot(DAY+'T12:00:00'), d=A.saveDish(bumble(A));
  is(A.cafQuickList().map(q=>q.id||q.dish.name),['espresso','coffee','energy','Bumblebee'],'made, not drunk yet');
  const e=A.cafDishAdd(d.id,DAY);
  is(A.cafQuickList().map(q=>q.id||q.dish.name),['Bumblebee','espresso','coffee','energy'],'drunk today for the first time');
  e.date='2026-12-14'; for(let i=0;i<2;i++)A.addFood({date:'2026-12-1'+i,t:600,name:'Green tea',g:237,per:per0});
  is(A.cafQuickList().map(q=>q.id||q.dish.name).slice(0,2),['green','Bumblebee'],'two teas before one Bumblebee');
  A.saveDish(A.recipeFood({name:'Bumblebee',items:[Object.assign({},esp,{g:60}),juiceOf(A,170)],drink:true}),d.id);
  is(A.caffeineDay(DAY).mg,0); A.cafAgain(e.id,DAY);
  is(A.caffeineDay(DAY).mg,127,'a second shot since: 60 g × 2.12');
});
t('the quick drinks: a can that says its own caffeine is among them, a dark chocolate and a typed 200 mg are not',()=>{
  const A=boot(DAY+'T12:00:00'), y='2026-12-14';
  A.addFood({date:y,t:600,name:'Club-Mate drink',g:500,per:{kcal:20,p:0,c:5,f:0},nut:{caffeine:20}});
  A.addFood({date:y,t:610,name:'Dark chocolate',g:20,per:{kcal:598,p:7.8,c:45.9,f:42.6},nut:{caffeine:80}});
  A.cafOwnAdd(200,y);
  is(A.cafQuickList().map(q=>q.id||q.e.name),['Club-Mate drink','espresso','coffee','energy']);
});
t('the quick drinks hold eight at most, and the one drunk last is always there',()=>{
  const A=boot(DAY+'T12:00:00');
  ['espresso','espresso2','coffee','americano','cappuccino','latte','tea','green'].forEach(id=>{A.cafDrinkAdd(id,'2026-12-10');A.cafDrinkAdd(id,'2026-12-11')});
  A.cafDrinkAdd('cola0','2026-12-14');
  const q=A.cafQuickList().map(x=>x.id);
  is(q.length,8); is(q[7],'cola0');
});
t('a cola zero has no calories and the regular one 122 (330 × 37/100), the same caffeine; an energy drink says its size',()=>{
  const A=boot(DAY+'T12:00:00');
  is(A.cafDrinkAdd('cola0',DAY).per.kcal,0); is(A.dayTotals(DAY).kcal,0);
  A.cafDrinkAdd('cola',DAY); is(Math.round(A.dayTotals(DAY).kcal),122);
  is(A.caffeineDay(DAY).items.map(x=>x.mg),[33,33]);
  ['en','uk'].forEach(l=>{A.ST.settings.lang=l;['energy','energy2','energy0','energy02'].forEach(id=>{
    const d=A.cafDrink(id);ok(A.cafDrinkName(d).indexOf(String(d.g))>=0,id+' in '+l+': '+A.cafDrinkName(d))})});
});
t('entries logged as "Кола", "Енергетик", "Energy drink, large" before the rows were renamed are still those drinks',()=>{
  const A=boot(DAY+'T12:00:00');
  is(['Кола','Cola','Енергетик','Energy drink','Енергетик великий','Energy drink, large'].map(n=>A.cafDrinkOf({name:n})),['cola','cola','energy','energy','energy2','energy2']);
});

/* ---------- reads do not write ---------- */
t('caffeineDay, caffeineLate and the patterns change nothing in the state',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  const before=JSON.stringify(A.ST);
  A.caffeineDay(DAY);A.caffeineLate(DAY);A.suppNotes();A.caffeineDay('2026-12-14');
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
