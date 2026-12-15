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
  'domain/food.js','data/foods.js','domain/food-base.js','domain/nutrients.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js',
  'domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/stations.js','domain/avoid.js','domain/programs.js','domain/rebuild.js',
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
  A.addFood({date:DAY,t:600,name:'Pepsi Max 0,33l',g:330,per:{kcal:0.4,p:0,c:0,f:0},nut:{sugars:0}});
  is(A.caffeineDay(DAY).mg,33);
  is(A.caffeineDay(DAY).items[0].k,'cola');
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


/* ---------- the card under the water ---------- */
t('the card: one line "Caffeine · 335 mg · last 16:10", coloured only past a limit',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  const h=A.caffeineCard();
  ok(/>Caffeine </.test(h),'the name');
  ok(/>335 mg · last 16:10</.test(h),'the figure: '+h);
  ok(/aria-label="Caffeine 335 mg · last 16:10"/.test(h),'one sentence for VoiceOver: '+h);
  ok(!/cafover/.test(h),'335 mg is under 400 a day and no drink is over 200');
});
t('no line on a day without caffeine: the card is not drawn at all',()=>{
  const A=boot(DAY+'T18:00:00');
  A.addFood({date:DAY,t:600,name:'Chicken breast',g:150,per:{kcal:165,p:31,c:0,f:3.6}});
  is(A.caffeineCard(),'');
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

/* ---------- reads do not write ---------- */
t('caffeineDay, caffeineLate and the patterns change nothing in the state',()=>{
  const A=boot(DAY+'T18:00:00'); coffeeDay(A);
  const before=JSON.stringify(A.ST);
  A.caffeineDay(DAY);A.caffeineLate(DAY);A.suppNotes();A.caffeineDay('2026-12-14');
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
