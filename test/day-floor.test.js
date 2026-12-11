/* OVERHUMAN — on a cut, no single day's target goes under the energy floor.

   Coordinator, 11 Dec, on Ivan's real numbers: a rest day of 2 094 kcal under
   a floor of 2 154. dayTargets() held a day to ST.food.plan.floor only — and
   that field is written only once a planned expenditure or an accepted
   check-in exists. Before that (the starting estimate, the manual style) the
   shift off rest days ran free.

   The case, from the owner's real weigh-ins (test/fixtures/real/
   hevy-bodyweight-anon.json), a man, 181 cm, cut at the recommended rate,
   no plan yet; next week marked Mon/Wed/Fri training.
   By hand:
     floor = (25 kcal + 5 allowance) × 0.85 (lean assumption for a man, no
             body-fat figure) × trend weight            (DIET.EA, FFM_ASSUME)
     room  = kcal − floor; shift ≤ floor(room/4) g of carbohydrate
   Since P4 (domain/fuel.js) the week is shared 3:5 over rest and training
   days and a rest day may go no lower than the floor's carbohydrate:
     min   = c − floor(room/4)
   The trend (per day since audit A4 D5: days between weigh-ins on a straight
   line, t += 0.25 × (value − t) once a day), worked out from the fixture
   outside the app: 83.26 kg (the last three weigh-ins 85.4, 84.4, 82.6; the
   per-weigh-in trend it replaced said 84.78).
   Starting estimate: Mifflin 10 × 83.26 + 6.25 × 181 − 5 × 30 + 5 = 1818.85,
   × 1.55 = 2819 → 2820. Cut at 0.6 % a week: 0.006 × 83.26 × 7700 / 7 = 549.5
   → 2270 kcal. Protein 2.2 g/kg → 183 g, fat 0.6 g/kg → 50 g, carbohydrate
   (2270 − 732 − 450) / 4 = 272 g.
   floor = 30 × 0.85 × 83.26 = 2123; room 147 → min 272 − 36 = 236 g (3:5
   alone would give 211.6, so the floor holds every rest day) → rest 236 g =
   2270 − 36 × 4 = 2126 kcal; the three training days share 7 × 272 − 4 × 236
   = 960 g → 320 each (2462 kcal). The week is exact: 1904 g = 7 × 272.
   The property: for every target from 1 600 to 3 400 kcal and 1–6 training
   days, no day is under the floor and the week's carbohydrate stays within
   rounding of seven times the day's. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));

function lifter(trainIdx){
  const A=boot();
  A.ST.profile.bw=[];FIX.weighins.forEach(w=>A.addBW(w.kg,A.addDays(A.today(),-w.daysAgo)));
  A.ST.profile.sex='m';A.ST.profile.height=181;A.ST.profile.goal='cut';
  A.curPhase();A.retarget();
  const ws=A.addDays(A.weekStart(A.today()),7);
  for(let i=0;i<7;i++)A.setPlanDay(A.addDays(ws,i),trainIdx.indexOf(i)>=0);
  return {A,ws,w:A.trendAt(A.trendSeries(30),A.today())};
}
const week=(A,ws)=>{const o=[];for(let i=0;i<7;i++)o.push(A.dayTargets(A.addDays(ws,i)));return o};

t('the case: no plan written yet, so no stored floor — and still no rest day under 2123',function(){
  const {A,ws,w}=lifter([1,3,5]);
  is(A.ST.food.plan,undefined,'precondition: no plan');
  is(w,83.26,'trend weight');
  const floor=Math.round(30*0.85*w);is(floor,2123,'floor by hand');
  is(A.foodState().goals.kcal,2270);is(A.foodState().goals.c,272);
  const d=week(A,ws);
  is(d.map(x=>x.kind),['rest','train','rest','train','rest','train','rest']);
  is([d[0].c,d[0].kcal,d[1].c,d[1].kcal],[236,2126,320,2462]);
  is(d.reduce((s,x)=>s+x.c,0),1904,'week carbohydrate, exact');
  is(d.filter(x=>x.kind==='train').map(x=>x.c).sort(),[320,320,320],'training days');
});
t('a floor that IS stored still wins (the plan is the decision)',function(){
  const {A,ws}=lifter([1,3,5]);
  A.ST.food.plan={tdee:2700,floor:2250};
  const d=week(A,ws);ok(d.every(x=>x.kind==='flat'||x.kcal>=2250),JSON.stringify(d.map(x=>x.kcal)));
});
t('not on a cut: the floor does not apply',function(){
  const {A,ws}=lifter([1,3,5]);
  A.ST.profile.goal='bulk';A.foodState().phase.kind='bulk';
  const d=week(A,ws);ok(d[0].kcal<2123,'a bulk day may sit below a cut floor: '+d[0].kcal);
});
t('property: 1600–3400 kcal × 1–6 training days, no day under the floor, the week within rounding',function(){
  const sets=[[1],[1,4],[1,3,5],[0,1,3,5],[0,1,2,4,5],[0,1,2,3,4,5]];
  let checked=0;
  sets.forEach(function(tr){
    const {A,ws,w}=lifter(tr), floor=Math.round(30*0.85*w), g=A.foodState().goals;
    for(let k=1600;k<=3400;k+=10){
      g.kcal=k;g.c=Math.max(60,Math.round((k-g.p*4-g.f*9)/4));
      const d=week(A,ws), rest=7-tr.length;
      /* A target under the floor no longer leaves the days under it: each day
         is raised to the floor in carbohydrate (claude/qa/algo-audit-nutrition.md,
         N1; test/cut-floor-training.test.js). So the week's carbohydrate is seven
         times the target's own, or seven times the floor's when that is higher. */
      d.forEach(function(x){ok(x.kcal>=floor-1,k+' kcal, '+tr.length+' days: '+x.kind+' '+x.kcal+' < '+floor)});
      const cWeek=k>=floor?g.c:g.c+Math.ceil((floor-k)/4);
      const sum=d.reduce((s,x)=>s+x.c,0);
      ok(Math.abs(sum-7*cWeek)<=Math.ceil(rest/2),k+' kcal, '+tr.length+' days: week '+sum+' vs '+7*cWeek);
      checked++;
    }
  });
  ok(checked===6*181,'checked '+checked);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
