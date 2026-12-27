/* OVERHUMAN — training load, Fitness, Fatigue and Form (B1, Task P1)

   Spec: docs/redesign/load-model.md, sections 2.1, 2.2 and 2.4.
   Every expected number below is worked out by hand from the published
   formula, in the comment beside it, or by an independent implementation
   written in this file (the property checks) — never read off the code.

   The heart-rate weighting is Banister's (Morton, Fitz-Clarke, Banister 1990):
     per minute  x · a·e^(b·x),  x = (HR − rest) / (max − rest)
     men a=0.64 b=1.92, women a=0.86 b=1.67
   scaled so that one hour at the threshold heart rate is 100.
   The person in these tests: rest 50, max 190, threshold 169 (x = 0.85).

     node test/train-load.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
/* to one decimal, as the plan states its numbers */
function near(got,want,label,tol){tol=tol==null?0.05:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot();
const P={rest:50,max:190,thr:169,sex:'m'};
const fresh=()=>{A.ST=A.blank();A.ST.sessions=[];A.ST.activities=[];A.ST.mesos=[];return A.ST};
const id=n=>A.CAT.find(e=>e.name===n).id;
const S=(w,reps,rir,o)=>Object.assign({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0},o||{});
const D0='2026-01-01';
/* A day with a load of L, carried by an activity rated RPE 7 (100 an hour,
   section 2.1 row 4): the duration is L/100 hours. */
const actLoad=(date,L,o)=>Object.assign({id:'a'+date+Math.random(),type:'other',date,dur:L/100*60,rpe:7},o||{});

/* ---------- Step 1: heart rate ---------- */
t('an hour at the threshold heart rate is 100, half an hour is 50',()=>{
  near(A.loadHr(60,169,P),100.0); near(A.loadHr(30,169,P),50.0);
});
t('45 min at 140: 38.1 for a man, 40.1 for a woman',()=>{
  /* x = 90/140 = 0.642857; threshold x = 0.85
     man:   0.642857·e^(1.92·0.642857) / (0.85·e^(1.92·0.85)) = 2.2088/4.3470 = 0.50812 → ×0.75×100 = 38.1
     woman: 0.642857·e^(1.67·0.642857) / (0.85·e^(1.67·0.85)) = 1.8809/3.5148 = 0.53514 → 40.1 */
  near(A.loadHr(45,140,P),38.1);
  near(A.loadHr(45,140,Object.assign({},P,{sex:'f'})),40.1);
});
t('time in zones: zone mid-points 55/65/75/85/95 % of max give 46.3 for 10/20/20/10 min',()=>{
  /* per hour at each mid-point (x = (pct·190−50)/140): 18.9 / 33.1 / 54.0 / 84.5 / 128.4
     (10·18.9 + 20·33.1 + 20·54.0 + 10·84.5) / 60 = 2776/60 = 46.27 */
  near(A.loadZones([600,1200,1200,600,0],60,P),46.3);
});
t('RF1: zones that add up to more than the duration are taken as given, no negative time below zone 1',()=>{
  /* 50 min in zone 1 + 50 min in zone 2 on a 60-min activity (a watch bug):
     50/60·18.9 + 50/60·33.1 = 15.75 + 27.58 = 43.3 — the sum of its two zones */
  near(A.loadZones([3000,3000,0,0,0],60,P),43.3);
  near(A.loadZones([-600,3000,0,0,0],60,P),A.loadZones([0,3000,0,0,0],60,P),'a negative zone is no time',1e-9);
  near(A.loadZones([3000,3000,0,0,0],60,P),A.loadZones([3000,0,0,0,0],60,P)+A.loadZones([0,3000,0,0,0],60,P),'sum of parts',1e-9);
});

/* ---------- Step 2: sets ---------- */
t('3 upper compound sets at RIR 2 are 9.0; 3 lower compound sets at RIR 3 are 11.5',()=>{
  fresh();
  /* 3 × 1.0 (compound) × 1.00 (RIR 2) × 3.0 = 9.0 */
  near(A.loadOfSession({id:'s1',date:D0,entries:[{exId:id('Bench Press'),sets:[S(80,8,2),S(80,8,2),S(80,8,2)]}]}).load,9.0);
  /* 3 × 1.5 (quads compound) × 0.85 (RIR 3) × 3.0 = 11.475 */
  near(A.loadOfSession({id:'s2',date:D0,entries:[{exId:id('Back Squat'),sets:[S(100,8,3),S(100,8,3),S(100,8,3)]}]}).load,11.475,'',1e-9);
});
t('an isolation on the legs is 0.6, a failed set counts as RIR 0',()=>{
  fresh();
  /* Leg extension: 2 × 0.6 × 1.30 (RIR 0) × 3.0 = 4.68 */
  near(A.loadOfSession({id:'s',date:D0,entries:[{exId:id('Leg Extension'),sets:[S(50,12,0),S(50,12,null,{fail:true})]}]}).load,4.68,'',1e-9);
});
t('warm-up and odd sets add nothing; a movement nobody knows is 0.8',()=>{
  fresh();
  const r=A.loadOfSession({id:'s',date:D0,entries:[
    {exId:id('Bench Press'),sets:[S(40,10,5,{warm:true}),S(9999,8,2,{odd:'w'}),S(80,8,2)]},
    {exId:'c_nobody',sets:[S(20,10,2)]}]});
  /* bench: one working set 1.0×1.0×3 = 3.0; unknown: 0.8×1.0×3 = 2.4 */
  near(r.load,5.4,'',1e-9); is(r.sets,2); is(r.rated,2);
});
t('an unrated set uses the plan week\'s target RIR, outside a plan 1.00',()=>{
  const st=fresh();
  st.mesos=[{id:'m1',weeks:4,startRIR:3,endRIR:0,rirs:[3,2,1,0],days:[]}];
  const sets=[S(80,8,null),S(80,8,null),S(80,8,null)];
  /* week 1 targets RIR 3 → 0.85: 3 × 1.0 × 0.85 × 3.0 = 7.65 */
  const inPlan=A.loadOfSession({id:'s',date:D0,mesoId:'m1',week:1,entries:[{exId:id('Bench Press'),sets}]});
  near(inPlan.load,7.65,'',1e-9); is(inPlan.rated,0);
  near(A.loadOfSession({id:'s',date:D0,mesoId:null,week:0,entries:[{exId:id('Bench Press'),sets}]}).load,9.0,'',1e-9);
});
t('RF3: the same session twice (duplicate import, same Hevy id or same start) counts once in the day',()=>{
  const st=fresh();
  const one=()=>({id:'x'+Math.random(),date:D0,started:1767250800000,hevy:'2026-01-01T07:00:00Z',entries:[{exId:id('Bench Press'),sets:[S(80,8,2),S(80,8,2),S(80,8,2)]}]});
  st.sessions=[one(),one()];
  near(A.loadDays(D0,D0)[D0].total,9.0,'same hevy id',1e-9);
  const b=one(),c=one(); delete b.hevy; delete c.hevy; st.sessions=[b,c];
  near(A.loadDays(D0,D0)[D0].total,9.0,'same start',1e-9);
  /* a watch's strength activity on a day the logger has a session is that session */
  st.activities=[{id:'w',type:'strength',date:D0,dur:60}];
  near(A.loadDays(D0,D0)[D0].total,9.0,'watch strength',1e-9);
  is(Object.keys(A.loadDays(D0,D0)[D0].bySport),['gym']);
});
t('two different sessions on one day both count',()=>{
  const st=fresh();
  st.sessions=[{id:'a',date:D0,started:1,hevy:'h1',entries:[{exId:id('Bench Press'),sets:[S(80,8,2)]}]},
               {id:'b',date:D0,started:2,hevy:'h2',entries:[{exId:id('Bench Press'),sets:[S(80,8,2)]}]}];
  near(A.loadDays(D0,D0)[D0].total,6.0,'',1e-9);
});

/* ---------- Step 3: series ---------- */
t('100 a day from the first day: on day 42 Fitness 100, Fatigue 100 (A3 D3: a history does not start from rest)',()=>{
  const st=fresh();
  for(let i=0;i<42;i++)st.activities.push(actLoad(A.addDays(D0,i),100));
  const s=A.loadSeries(D0,A.addDays(D0,41));
  /* raw: 100·(1 − e^(−42/42)) = 63.21 and 100·(1 − e^(−42/7)) = 99.75, each divided by the
     weight seen so far — the same 1 − e^(−42/42) and 1 − e^(−42/7) — so 100 and 100 */
  near(s[41].fitness,100); near(s[41].fatigue,100); near(s[41].load,100);
  is(s.length,42);
});
t('Form % divides by Fitness, never by less than 20',()=>{
  /* fitness 10, fatigue 16: −6 / max(10,20) = −0.30; fitness 50, fatigue 60: −10/50 = −0.20 */
  near(A.loadForm(10,16).pct,-0.30,'',1e-9); near(A.loadForm(50,60).pct,-0.20,'',1e-9); near(A.loadForm(50,60).form,-10,'',1e-9);
});
t('the words: +6 % fresh, −5 % steady, −20 % building, −31 % tired',()=>{
  is([0.06,-0.05,-0.20,-0.31].map(A.loadWord),['fresh','steady','building','tired']);
  is([0.05,-0.10,-0.30].map(A.loadWord),['steady','steady','building'],'the bounds belong to the calmer word');
});
t('fewer than 42 days of history: no word, and how many days there are',()=>{
  const st=fresh();
  for(let i=0;i<30;i++)st.activities.push(actLoad(A.addDays(D0,i),50));
  const s=A.loadState(A.addDays(D0,29));
  is(s.word,null); is(s.fitness,null); is(s.form,null); is(s.ready,{days:30,need:42});
  ok(typeof s.fatigue==='number','fatigue is shown from 14 days');
  near(s.load7,350,'',1e-9);
});
t('with 42 days the state is the morning\'s: yesterday\'s Fitness minus yesterday\'s Fatigue',()=>{
  const st=fresh();
  for(let i=0;i<50;i++)st.activities.push(actLoad(A.addDays(D0,i),i<43?50:150));
  const d=A.addDays(D0,49), s=A.loadState(d), ser=A.loadSeries(A.addDays(D0,48),d);
  near(s.fitness,ser[0].fitness,'',1e-9); near(s.fatigue,ser[0].fatigue,'',1e-9);
  near(s.form,ser[0].fitness-ser[0].fatigue,'',1e-9); is(s.ready,{days:50,need:42});
  ok(s.word==='tired'||s.word==='building','a heavy week reads as work, got '+s.word);
});
t('a sport on its own counts only its own load',()=>{
  const st=fresh();
  st.activities=[actLoad(D0,40,{type:'run'}),actLoad(D0,30,{type:'bike'})];
  near(A.loadSeries(D0,D0,'run')[0].load,40,'',1e-9); near(A.loadSeries(D0,D0)[0].load,70,'',1e-9);
});

/* ---------- Step 4: which source ---------- */
t('power beats heart rate on a bike: 60 min at 200 W with a 250 W threshold is 64',()=>{
  fresh();
  const r=A.loadOfAct({type:'bike',date:D0,dur:60,np:200,pw:180,hr:150},P,{power:250});
  /* 1 h × (200/250)² × 100 = 64 (the weighted power, not the average) */
  near(r.load,64,'',1e-9); is(r.src,'power');
});
t('pace counts a flat run, and is skipped above 15 m of climb per km',()=>{
  fresh();
  /* 10 km in 50 min = 3.333 m/s against a threshold of 3.333 m/s: 50/60 × 1² × 100 = 83.3 */
  const flat=A.loadOfAct({type:'run',date:D0,dist:10,dur:50,elev:100,hr:150},P,{pace:10000/3000});
  near(flat.load,83.3); is(flat.src,'pace');
  /* the same run against 3.0 m/s: (3.333/3.0)² = 1.2346 → 50/60 × 1.2346 × 100 = 102.9 */
  near(A.loadOfAct({type:'run',date:D0,dist:10,dur:50,elev:100},P,{pace:3.0}).load,102.9);
  const hilly=A.loadOfAct({type:'run',date:D0,dist:10,dur:50,elev:200,hr:150},P,{pace:10000/3000});
  is(hilly.src,'hr');
  /* hr 150 for 50 min: x=100/140; 0.714286·e^(1.371429)/4.3470 = 2.8146/4.3470 = 0.64749 → ×50/60×100 = 54.0 */
  near(hilly.load,54.0);
});
t('a swim counts its speed cubed against the critical speed',()=>{
  fresh();
  /* 2 km in 40 min = 0.8333 m/s; CSS 1.0 m/s: (40/60) × 0.8333³ × 100 = 38.6 */
  near(A.loadOfAct({type:'swim',date:D0,dist:2,dur:40},P,{css:1.0}).load,38.6);
});
t('an e-bike ignores power',()=>{
  fresh();
  const r=A.loadOfAct({type:'bike',gtype:'e_bike_mountain',date:D0,dur:60,np:200,hr:150},P,{power:250});
  is(r.src,'hr');
});
t('zones before the average heart rate; RPE when there is no heart rate; nothing known is null',()=>{
  fresh();
  is(A.loadOfAct({type:'run',date:D0,dur:60,hr:150,zones:[600,1200,1200,600,0]},P,{}).src,'zones');
  const r=A.loadOfAct({type:'other',date:D0,dur:90,rpe:8},P,{});
  near(r.load,1.5*115,'',1e-9); is(r.src,'rpe');                       // 1.5 h × 115
  is(A.loadOfAct({type:'other',date:D0,dur:90},P,{}),{load:null,src:null,est:false});
  is(A.loadOfAct({type:'run',date:D0,hr:150},P,{}),{load:null,src:null,est:false},'no duration');
});
t('a watch strength session with no sets is time × 32 × effort',()=>{
  fresh();
  /* 60 min, RPE 6 → k 0.85: 1 × 32 × 0.85 = 27.2; no rating → 32 */
  near(A.loadOfAct({type:'strength',date:D0,dur:60,rpe:6,hr:120},P,{}).load,27.2,'',1e-9);
  const r=A.loadOfAct({type:'strength',date:D0,dur:60},P,{}); near(r.load,32,'',1e-9); is(r.src,'time');
});
t('an estimated threshold heart rate is marked as an estimate',()=>{
  fresh();
  is(A.loadOfAct({type:'run',date:D0,dur:60,hr:150},Object.assign({},P,{est:true}),{}).est,true);
  is(A.loadOfAct({type:'run',date:D0,dur:60,hr:150},P,{}).est,false);
});
t('RF2: a threshold set today leaves yesterday\'s load as it was',()=>{
  const st=fresh();
  A.thrSet('power','bike',250,'2026-11-01');
  const y={id:'y',type:'bike',date:'2026-12-09',dur:60,np:200}, td={id:'t',type:'bike',date:'2026-12-10',dur:60,np:200};
  st.activities=[y,td];
  near(A.loadOfAct(y).load,64,'before',1e-9);
  A.thrSet('power','bike',200,'2026-12-10');
  near(A.loadOfAct(y).load,64,'yesterday after the change',1e-9);
  near(A.loadOfAct(td).load,100,'today uses the new one',1e-9);
});

/* ---------- Step 5: properties (2 000 inputs each, independent formula) ---------- */
let seed=12345; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
/* Banister, written again here from the paper and not from train-load.js */
const trimp=(min,hr,p)=>{const k=p.sex==='f'?[0.86,1.67]:[0.64,1.92],x=(hr-p.rest)/(p.max-p.rest),xt=(p.thr-p.rest)/(p.max-p.rest);
  return min*x*k[0]*Math.exp(k[1]*x)/(60*xt*k[0]*Math.exp(k[1]*xt))*100};
t('property: heart-rate load matches the formula, is never negative and is linear in time',()=>{
  for(let i=0;i<2000;i++){
    const rest=40+rnd()*30, max=170+rnd()*40, p={rest,max,thr:rest+(0.75+rnd()*0.2)*(max-rest),sex:rnd()<0.5?'m':'f'};
    const hr=rest+rnd()*(max-rest), min=1+rnd()*300, L=A.loadHr(min,hr,p);
    ok(L>=0,'negative load '+L);
    ok(Math.abs(L-trimp(min,hr,p))<1e-6,'formula '+L+' vs '+trimp(min,hr,p));
    ok(Math.abs(A.loadHr(2*min,hr,p)-2*L)<1e-6,'not linear in time');
  }
});
t('property: moving time into a higher zone never lowers the load',()=>{
  for(let i=0;i<2000;i++){
    const z=[0,0,0,0,0].map(()=>Math.round(rnd()*3600)), dur=z.reduce((a,b)=>a+b,0)/60;
    const from=Math.floor(rnd()*4), to=from+1+Math.floor(rnd()*(4-from)), mv=Math.round(rnd()*z[from]);
    const z2=z.slice(); z2[from]-=mv; z2[to]+=mv;
    const a=A.loadZones(z,dur,P), b=A.loadZones(z2,dur,P);
    ok(a>=0&&b>=a-1e-9,'zones '+JSON.stringify(z)+' → '+JSON.stringify(z2)+': '+a+' → '+b);
    ok(Math.abs(A.loadZones(z.map(x=>2*x),2*dur,P)-2*a)<1e-6,'zones not linear in time');
  }
});
t('property: Fitness and Fatigue stay between the smallest and largest daily load so far (a weighted average of them)',()=>{
  for(let run=0;run<40;run++){
    const st=fresh(); const n=50, loads=[];
    for(let i=0;i<n;i++){const L=rnd()<0.3?0:Math.round(rnd()*200);loads.push(L);if(L)st.activities.push(actLoad(A.addDays(D0,i),L))}
    const first=loads.findIndex(x=>x>0); if(first<0)continue;
    const ser=A.loadSeries(A.addDays(D0,first),A.addDays(D0,n-1));
    /* the same model written out here: a day's value moves toward the day's load by (1 − e^(−1/τ)),
       divided by the weight seen so far, 1 − e^(−n/τ) after n days (A3 D3) */
    let RF=0,RT=0,F=0,T=0,lo=Infinity,hi=-Infinity;
    ser.forEach(function(r,i){
      const L=loads[first+i]; lo=Math.min(lo,L); hi=Math.max(hi,L);
      RF+=(L-RF)*(1-Math.exp(-1/42)); RT+=(L-RT)*(1-Math.exp(-1/7));
      F=RF/(1-Math.exp(-(i+1)/42)); T=RT/(1-Math.exp(-(i+1)/7));
      ok(Math.abs(r.load-L)<1e-6,'load of day '+i);
      if(r.fitness!=null){ok(r.fitness>=lo-1e-9&&r.fitness<=hi+1e-9,'fitness '+r.fitness+' outside '+lo+'…'+hi);ok(Math.abs(r.fitness-F)<1e-6,'fitness model')}
      if(r.fatigue!=null){ok(r.fatigue>=lo-1e-9&&r.fatigue<=hi+1e-9,'fatigue outside');ok(Math.abs(r.fatigue-T)<1e-6,'fatigue model')}
    });
  }
});

/* ---------- Step 7: warnings ---------- */
const days=(st,from,n,L)=>{for(let i=0;i<n;i++)if(L)st.activities.push(actLoad(A.addDays(from,i),L))};
const codes=d=>A.loadWarnings(d).map(w=>w.code);
t('ramp: a week above 1.5 × the mean of the four before it, when that mean is at least 100',()=>{
  /* 49 days at 20 (each earlier week 140, mean 140 ≥ 100), then 7 days at 30.1: 210.7 > 1.5 × 140 = 210 */
  let st=fresh(); days(st,D0,49,20); days(st,A.addDays(D0,49),7,30.1);
  const d=A.addDays(D0,55), w=A.loadWarnings(d).find(x=>x.code==='ramp');
  ok(w,'no ramp warning'); near(w.nums.week,210.7,'',1e-6); near(w.nums.mean,140,'',1e-6);
  /* 29.9 a day: 209.3, just under */
  st=fresh(); days(st,D0,49,20); days(st,A.addDays(D0,49),7,29.9);
  ok(codes(d).indexOf('ramp')<0,'209.3 is not above 210');
  /* earlier weeks of 98: the mean is under 100, nothing to compare with */
  st=fresh(); days(st,D0,49,14); days(st,A.addDays(D0,49),7,60);
  ok(codes(d).indexOf('ramp')<0,'mean 98 is under 100');
});
/* The form of each morning, written out here with the same model, to count
   the days below −30 % independently of the code. */
function tiredDays(loads,lastIdx){
  let F=0,T=0,cnt=0; const pct=[];
  /* divided by the weight seen so far (A3 D3); the morning of day i has seen i days */
  for(let i=0;i<=lastIdx;i++){const f=i?F/(1-Math.exp(-i/42)):0, g=i?T/(1-Math.exp(-i/7)):0;pct.push((f-g)/Math.max(f,20));F+=(loads[i]-F)*(1-Math.exp(-1/42));T+=(loads[i]-T)*(1-Math.exp(-1/7))}
  for(let i=lastIdx-6;i<=lastIdx;i++)if(pct[i]<-0.30)cnt++;
  return cnt;
}
t('tired: Form % under −30 on at least 5 of the last 7 days',()=>{
  /* 300 days at 50 (Fitness has settled at 50, Form ≈ 0), then a block at
     200. Counted with the model above: a 6-day block leaves 5 of the last 7
     mornings under −30 %, a 5-day block 4. */
  const run=k=>{const st=fresh(),loads=[];for(let i=0;i<300+k;i++){const L=i<300?50:200;loads.push(L);st.activities.push(actLoad(A.addDays(D0,i),L))}
    return{d:A.addDays(D0,300+k-1),n:tiredDays(loads,300+k-1)}};
  const yes=run(6); is(yes.n,5,'independent count, 6-day block');
  const w=A.loadWarnings(yes.d).find(x=>x.code==='tired'); ok(w,'5 of 7 should warn'); is(w.nums.days,5);
  const no=run(5); is(no.n,4,'independent count, 5-day block');
  ok(codes(no.d).indexOf('tired')<0,'4 of 7 should not');
});
t('break: 10 days with no load after training, with Fitness before and now',()=>{
  let st=fresh(); days(st,D0,50,50);
  const last=A.addDays(D0,49);
  const w=A.loadWarnings(A.addDays(last,10)).find(x=>x.code==='break');
  ok(w,'no break warning'); is(w.nums.days,10);
  ok(w.nums.fitNow<w.nums.fitBefore,'fitness has fallen');
  /* the usual week is 7 × 50 = 350, the first week back at most 70 % of it */
  near(w.nums.usual,350,'',1e-6); near(w.nums.cap,245,'',1e-6);
  ok(codes(A.addDays(last,9)).indexOf('break')<0,'9 days is not a break');
});
t('no warnings before 42 days of history',()=>{
  const st=fresh(); days(st,D0,20,20); days(st,A.addDays(D0,20),7,200);
  is(A.loadWarnings(A.addDays(D0,26)),[]);
});
t('a reading does not write the state',()=>{
  const st=fresh(); days(st,D0,50,50);
  const before=JSON.stringify(A.ST);
  A.loadState(A.addDays(D0,49)); A.loadSeries(D0,A.addDays(D0,49)); A.loadWarnings(A.addDays(D0,60)); A.loadDays(D0,A.addDays(D0,49));
  is(JSON.stringify(A.ST),before);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
