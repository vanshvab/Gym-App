/* OVERHUMAN — Food does not contradict itself (review of 28 Dec 2026)

   1. Strategy › Today said "The model starts once the last 14 days hold 7 days of logged food…" to a person whose
      log held 28 of them and whose week analysis was ready.
   2. The meal cards worked out protein from the OLDEST weight on record: ST.profile.bw is newest first and they took
      the last of it.
   3. Energy balance: the diary's slide measured a fixed 30 days of its own, the Analytics tile the model's window —
      two figures for one thing; and with less than 30 days of weigh-ins the slide said "not measured yet" and drew
      dashes beside the tile's figure.

   Real data: the owner's weigh-ins (Hevy measurement export) and his four complete days of 7–10 Dec 2026 (2 888,
   2 723, 2 823, 2 706 kcal; test/fixtures/real/food-week-ivan.json), laid in turn. By hand: any 28 days of them hold
   each seven times, so the average is 11 140 / 4 = 2 785; the last 30 add the second and the third once more,
   (77 980 + 2 823 + 2 706) / 30 = 2 784.

     node test/food-one-answer.test.js                                                                             */
const fs=require('fs'),path=require('path');
const {lifter,weighins}=require('./real-nutrition.js');
const {boot}=require('./probe.js');
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','food-week-ivan.json'),'utf8'));
const D4=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>FOOD.days[d]);
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DELTA=Math.round((Date.parse('2026-12-15')-Date.parse('2025-10-25'))/864e5);
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* his weigh-ins up to 25 Oct 2025, moved so that day is 15 Dec 2026 */
const W=weighins().filter(([d])=>d<='2025-10-25').map(([d,kg])=>[shift(d,DELTA),kg]);
const state=(days,from)=>"ST.profile.bw=[];"+JSON.stringify(W.filter(([d])=>d>=from))+".forEach(function(w){addBW(w[1],w[0])});"+
  "ST.profile.sex='m';ST.profile.height=181;ST.food.log=[];ST.food.plan=null;ST.food.checkins=[];var D4="+JSON.stringify(D4)+
  ";for(var i=1;i<="+days+";i++){var x=D4[i%4];ST.food.log.push({id:'m'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}"+
  "ST.food.goals="+JSON.stringify(FOOD.goals)+";ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)});";

t('the last weigh-in is found by its date, in whatever order the list stands',()=>{
  const A=lifter('2026-04-20'), w=weighins().slice().sort((a,b)=>a[0]<b[0]?-1:1), rec=w.map(([date,kg])=>({date,kg}));
  is([w[0][1],w[w.length-1][1]],[88,82.6],'precondition: 88 kg is the oldest, 82.6 the newest');
  [rec,rec.slice().reverse(),rec.slice(5).concat(rec.slice(0,5))].forEach(l=>{
    A.ST.profile.bw=l;is(A.lastWeighIn().kg,82.6);
  });
  A.ST.profile.bw=[];is(A.lastWeighIn(),null);
});

(async()=>{
  const read=async(lang,st)=>{
    const p=await boot({lang,seed:'lifter',clock:'2026-12-15T12:00:00',state:st});
    if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    await p.screen("TAB='food';NAV=[];FDAY=null",'#dashrow');
    const r=await p.page.evaluate(()=>{
      const flat=e=>e?e.textContent.replace(/[\s\u00a0\u202f]+/g,' ').trim():null;
      const s=document.querySelectorAll('#dashrow .dashcard')[2], tile=document.querySelector('.antile[data-an=bal]');
      const o={win:usableWindow(),ready:!!checkIn(),slide:flat(s),nums:[...s.querySelectorAll('.eqrow b')].map(b=>flat(b)),
        tile:flat(tile),tileV:flat(tile&&tile.querySelector('.antv b')),tileS:flat(tile&&tile.querySelector('.ants'))};
      todaySheet();o.sheet=flat(document.querySelector('#scrim'));closeSheet();
      return o;
    });
    /* the meal cards with no protein target: 0.4 g a kilogram a meal */
    r.meal=await p.page.evaluate(w=>{
      ST.food.goals={kcal:0,p:0,c:0,f:0};ST.profile.bw=w.map(x=>({date:x[0],kg:x[1]})).sort((a,b)=>a.date<b.date?1:-1);
      const g=a=>(a.map(x=>x.t).join(' ').match(/(\d+) г білка/)||[])[1];
      return[mealBw(),g(mealAdvice({meals:4,bw:mealBw()})),g(mealAdvice({meals:4}))]},
      weighins().map(([d,kg])=>[shift(d,Math.round((Date.parse('2026-12-14')-Date.parse(weighins().map(x=>x[0]).sort().pop()))/864e5)),kg]));
    await p.close();return r;
  };
  const num=s=>+String(s).replace('−','-').replace(/[^\d-]/g,'');
  const full=await read('en',state(40,'2000')), uk=await read('uk',state(40,'2000'));
  /* His weigh-ins from 3 Oct 2025 on. By hand: 21 days back is 4 Oct, and the first half (to 13 Oct) holds one weigh-in
     of the two needed; 14 days back is 11 Oct, with 11, 16, 17 Oct in one half and 21–24 Oct in the other. So 14. */
  const short=await read('en',state(22,shift('2025-10-03',DELTA)));
  const none=await read('en',state(3,'2027'));

  t('Today: with the week analysis ready, it is not said that the model will start once there is data',()=>{
    ok(full.ready,'precondition: a check-in is there');
    ok(!/The model starts once/.test(full.sheet),full.sheet);
    ok(/The data for it is there: open the week analysis/.test(full.sheet),full.sheet);
    ok(!/Модель почне рахувати/.test(uk.sheet)&&/відкрий аналіз тижня/.test(uk.sheet),uk.sheet);
  });
  t('Today: with too little logged, the rule is still said',()=>{
    ok(!none.ready,'precondition');ok(/The model starts once the last 14 days hold 7 days/.test(none.sheet),none.sheet);
  });
  t('Energy balance: 28 days on the slide and on the tile, one figure',()=>{
    is(full.win,28,'precondition');
    is(full.nums.length,3);is(num(full.nums[0]),2785,'the food by hand, over 28 days and not 30 (2 784)');
    is(num(full.nums[2]),num(full.nums[0])-num(full.nums[1]),'food − expenditure');
    is(full.nums[2],full.tileV,'the slide and the tile');
    ok(/Last 28 days, per day/.test(full.slide),full.slide);is(full.tileS,'last 28 days');
    ok(/За 28 днів, на день/.test(uk.slide),uk.slide);is(uk.nums[2],uk.tileV);
  });
  t('Energy balance: two weeks of weigh-ins give the slide the tile\'s figure, not dashes',()=>{
    is(short.win,14,'precondition');
    ok(/\d/.test(short.tileV),'precondition: the tile has a figure');
    is(short.nums[2],short.tileV);ok(!/not been measured|—/.test(short.slide),short.slide);
    ok(/Last 14 days, per day/.test(short.slide),short.slide);
  });
  t('Energy balance: nothing measured is still said, with dashes',()=>{
    is(none.nums,['—','—','—']);ok(/has not been measured yet/.test(none.slide),none.slide);
  });
  t('the meal cards take today\'s 82.6 kg (33 g a meal), not the first 88 kg (35 g)',()=>is(full.meal,[82.6,'33','33']));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
