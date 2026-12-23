/* OVERHUMAN — peak for a record (domain/plan-peak.js): the arithmetic, the gate,
   the plan that comes back whole

   Ivan approved the feature on 21 Dec 2026 («дуже офігенно», then «подобаються всі
   варіанти… ще професійніше»). Every expected value below is worked out by hand in
   the comment beside it, from the published formula (Epley, S15: 1RM = w × (1 +
   reps/30)) or from the numbers on the approved pictures — never read off the code.

     node test/peak.test.js                                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/soreness.js','domain/thresholds.js','domain/train-load.js',
  'domain/deload.js','domain/deload-signal.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js','domain/age-policy.js','domain/day.js','domain/plan-peak.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-GB']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,tol,label){if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot();
const TODAY=A.today();
const W=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0&&false});
function fresh(){
  A.ST=A.blank();A.ST.sessions=[];A.ST.mesos=[];A.ST.activities=[];A.ST.daily={};A.ST.learn={on:true,dec:{}};
  A.ST.profile.bw=[];A.ST.profile.inj=[];A.ST.save=null;
  return A.ST;
}
/* A plan of three days, as the approved picture: D1 bench, row, overhead press, curl;
   D2 squat, Romanian deadlift; D3 incline dumbbell press (the dips' place), pulldown. */
function plan(o){
  const m=A.newMeso(Object.assign({name:'Test',weeks:4,days:[
    {name:'Upper Heavy',slots:[{exId:'s_bench_press',sets:4},{exId:'s_barbell_row',sets:4},{exId:'s_overhead_press',sets:3},{exId:'s_barbell_curl',sets:3}]},
    {name:'Lower Heavy',slots:[{exId:'s_back_squat',sets:4},{exId:'s_romanian_deadlift',sets:3}]},
    {name:'Upper Light',slots:[{exId:'s_incline_dumbbell_press',sets:4},{exId:'s_lat_pulldown',sets:3}]}]},o||{}));
  A.ST.mesos.push(m);m.active=true;return m;
}
/* Six weekly sessions of a lift in the 8 weeks to today, the last 3 days ago. */
function history(exId,w,reps,rir,n){
  for(let i=0;i<(n||6);i++){const d=A.addDays(TODAY,-3-7*i);
    A.ST.sessions.push({id:exId+i,date:d,started:new Date(d+'T18:00:00').getTime(),entries:[{exId,sets:[W(w,reps,rir),W(w,reps,rir)]}]})}
}
function weighIns(kgAt){for(let i=0;i<=21;i++)A.ST.profile.bw.push({date:A.addDays(TODAY,-i),kg:+kgAt(i).toFixed(3)})}

/* ---------- the numbers on the approved pictures ---------- */
t('Epley reserve of each week: 4×3 @85 % leaves 2, 3×2 @90 % 1, a single @93 % 1, 2×2 @75 % 8',()=>{
  /* 30 × (1/0.85 − 1) = 5.29 reps to failure − 3 done = 2.29 → 2; 30 × (1/0.9 − 1) = 3.33 − 2 = 1.33 → 1;
     30 × (1/0.93 − 1) = 2.26 − 1 = 1.26 → 1; 30 × (1/0.75 − 1) = 10 − 2 = 8 */
  is([A.peakRIR(0.85,3),A.peakRIR(0.90,2),A.peakRIR(0.93,1),A.peakRIR(0.75,2)],[2,1,1,8]);
});
t('a 4-week block tests on the fifth day of week 4: started Mon 21 Dec, test Fri 15 Jan (as the picture)',()=>{
  /* 7 × 3 + 4 = 25 days after 21 Dec 2026 = 15 Jan 2027 */
  is(A.peakTestDate('2026-12-21',4),'2027-01-15');
  is(A.peakScheme(3).map(s=>s.pct),[0.90,0.85,0.75],'3 weeks: the last three of the four');
});
t('bench 1RM 120 kg: weeks 102.5 / 107.5 / 112.5 + 102.5, attempts 110 → 115 → 122.5',()=>{
  fresh();plan();
  /* 120 × 0.85 = 102 → 102.5; × 0.90 = 108 → 107.5; × 0.93 = 111.6 → 112.5; attempts 110.4 → 110,
     115.2 → 115, 122.4 → 122.5 (2.5 kg plates) */
  const p={lifts:['s_bench_press'],weeks:4,start:TODAY,test:A.addDays(TODAY,25),base:{s_bench_press:120},put:{s_bench_press:{di:0,si:0,was:null}}};
  is([1,2,3].map(k=>A.peakWork(p,'s_bench_press',k,TODAY).w),[102.5,107.5,102.5]);
  is(A.peakWork(p,'s_bench_press',3,TODAY).top.w,112.5);
  is(A.peakAttempts(p,'s_bench_press',TODAY).map(a=>a.w),[110,115,122.5]);
  is(A.peakAttempts(p,'s_bench_press',TODAY).map(a=>a.rec),[false,false,true],'only the third is past the max');
  /* the warm-up from the opener 110: 55 × 5, 77 → 77.5 × 3, 93.5 → 92.5 × 1; rests 2, 2½, 3 min */
  is(A.peakLadder(p,'s_bench_press',TODAY).map(r=>[r.w,r.reps,r.rest]),[[55,5,120],[77.5,3,150],[92.5,1,180]]);
});
t('weighted dip at 84 kg bodyweight, 1RM 131.5: +37.5 / +42.5 / +50 kg, totals 121.5 / 126.5 / 134 (the picture)',()=>{
  fresh();plan();A.ST.profile.bw=[{date:TODAY,kg:84}];
  /* 131.5 × 0.92 = 120.98 − 84 = 36.98 → 37.5 (121.5); × 0.96 = 126.24 − 84 = 42.24 → 42.5 (126.5);
     × 1.02 = 134.13 − 84 = 50.13 → 50 (134) */
  const p={lifts:['s_weighted_dip'],weeks:4,start:TODAY,test:TODAY,base:{s_weighted_dip:131.5},put:{}};
  const a=A.peakAttempts(p,'s_weighted_dip',TODAY);
  is(a.map(x=>x.w),[37.5,42.5,50]);is(a.map(x=>x.L),[121.5,126.5,134]);
  /* the ladder from the opener (121.5 kg in all): 50 % = 60.75, under bodyweight → 0 × 5; 70 % = 85.05 − 84
     = 1.05 → 0 on the belt, the same as the step before, so left out; 85 % = 103.3 − 84 = 19.3 → 20 × 1 */
  is(A.peakLadder(p,'s_weighted_dip',TODAY).map(r=>[r.w,r.reps,r.rest]),[[0,5,120],[20,1,180]]);
});

/* ---------- the person's choices (Ivan, 21 Dec, ~11:09 UTC: «3 повторення, чи одне повторення може обрати людина») ---------- */
t('a three-rep test at 1RM 120: the 3RM is 120 / 1.1 = 109.1, attempts 100 × 3, 105 × 3, 112.5 × 3',()=>{
  fresh();
  /* 109.09 × 0.92 = 100.36 → 100; × 0.96 = 104.73 → 105; × 1.02 = 111.27 → 112.5 (2.5 kg plates) */
  const p={lifts:['s_bench_press'],weeks:4,start:TODAY,test:TODAY,base:{s_bench_press:120},put:{},reps:3};
  const a=A.peakAttempts(p,'s_bench_press',TODAY);
  is(a.map(x=>[x.w,x.reps]),[[100,3],[105,3],[112.5,3]]);
  /* only the third stands for more than the max: 112.5 × 1.1 = 123.75 > 120; 105 × 1.1 = 115.5 */
  is(a.map(x=>x.rec),[false,false,true]);
});
t('a made triple is an estimate: 112.5 × 3 is the real set, its max 123.75 by Epley — not a 1RM of 112.5',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  m.peak=A.peakNew(m,['s_bench_press'],4,A.addDays(TODAY,-25),{reps:3});m.peak.test=TODAY;
  const d=A.peakTestDraft(m,m.peak,TODAY);
  is(d.entries[0].sets.filter(x=>x.att).map(x=>x.reps),[3,3,3],'the draft asks three reps');
  [1,2,3].forEach(k=>A.peakAttemptSet(d,'s_bench_press',k,'easy'));
  A.ST.draft=d;A.commitSession(d,{});
  const b=A.liftBests('s_bench_press',TODAY);
  /* base 120 (100 × (1 + 6/30)); the third: 120/1.1 × 1.02 = 111.27 → 112.5 */
  is([b.real.w,b.real.reps],[112.5,3]);near(b.est.kg,123.75,1e-9,'the estimate');
});
t('the result: a single is the new best, a triple an estimate, each against the 120 kg the block began from',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  m.peak=A.peakNew(m,['s_bench_press'],4,A.addDays(TODAY,-25));m.peak.test=TODAY;
  const d=A.peakTestDraft(m,m.peak,TODAY);
  A.peakAttemptSet(d,'s_bench_press',1,'easy');A.peakAttemptSet(d,'s_bench_press',2,'easy');
  const s3=d.entries[0].sets.find(x=>x.att===3);s3.w=122.5;A.peakAttemptSet(d,'s_bench_press',3,'hard');
  const p=m.peak;A.ST.draft=d;A.commitSession(d,{});
  const sess=A.ST.sessions.find(x=>x.peak==='test');
  /* 122.5 × 1 at no reserve is 122.5 itself; 122.5 − 120 = 2.5 */
  is(A.peakOutcome(sess,p).map(r=>[r.w,r.reps,r.max,r.est,r.base,r.gain]),[[122.5,1,122.5,false,120,2.5]]);
  /* a triple: 112.5 × (1 + 3/30) = 123.75, an estimate, 3.75 over 120 */
  const tri={date:TODAY,entries:[{exId:'s_bench_press',sets:[{w:105,reps:3,rir:0,done:true,att:2},{w:112.5,reps:3,rir:0,done:true,att:3}]}]};
  is(A.peakOutcome(tri,p).map(r=>[r.max,r.est,r.gain]),[[123.75,true,3.75]]);
  /* a miss is no result: reps 0 */
  const miss={date:TODAY,entries:[{exId:'s_bench_press',sets:[{w:110,reps:0,rir:0,done:true,fail:true,att:1}]}]};
  is(A.peakOutcome(miss,p).map(r=>[r.max,r.gain]),[[0,0]]);
});
t('one reminder the day before the test, at the morning hour, and none outside the coming week or once done',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  m.peak=A.peakNew(m,['s_bench_press'],4,A.addDays(TODAY,-20));m.peak.test=A.addDays(TODAY,5);m.peak.moved=null;
  const r=A.peakRemindItems();
  is(r.map(x=>[x.date,x.time]),[[A.addDays(TODAY,4),String(A.dayMorningHour(A.addDays(TODAY,4))).padStart(2,'0')+':00']]);
  is(r[0].p.peak.en,'Bench Press');ok(/[а-я]/i.test(r[0].p.peak.uk),'the Ukrainian name for a Ukrainian reader: '+r[0].p.peak.uk);
  m.peak.test=A.addDays(TODAY,8);is(A.peakRemindItems(),[],'the day before is 7 days away: not in the 7 days sent');
  m.peak.test=A.addDays(TODAY,7);is(A.peakRemindItems().length,1,'the day before is the last of the 7 days');
  m.peak.test=TODAY;is(A.peakRemindItems(),[],'the day before has passed');
  m.peak.test=A.addDays(TODAY,5);m.peak.done={date:TODAY,at:1};is(A.peakRemindItems(),[],'a finished block reminds of nothing');
});
t('under 18 the test is always three reps, whatever was chosen; a little pain turns a single into three',()=>{
  fresh();const p={lifts:['s_bench_press'],weeks:4,start:TODAY,test:TODAY,base:{s_bench_press:120},put:{},reps:1};
  is(A.peakAttempts(p,'s_bench_press',TODAY).map(x=>x.reps),[1,1,1],'adult, single chosen');
  A.ST.profile.born=new Date().getFullYear()-17;
  is([A.peakRepsLocked(),A.peakReps(p)],[true,3],'17');
  is(A.peakAttempts(p,'s_bench_press',TODAY).map(x=>x.reps),[3,3,3]);
  A.ST.profile.born=null;
  is(A.peakAttempts(p,'s_bench_press',TODAY,{pain:'some'}).map(x=>[x.reps,x.off]),[[3,''],[3,''],[3,'cap']],'some pain');
});
t('a picked test day: the weeks are laid out backwards from it; one in the hardest or deload week moves and says why',()=>{
  fresh();const m=plan({weeks:6});history('s_bench_press',100,5,1,6);
  /* week 1 now; 29 Jan is plan week 1 + floor(39/7) = 6 = m.weeks, the hardest → 5 Feb, week 7 = deload → 12 Feb */
  const pick=A.addDays(TODAY,39);
  let p=A.peakNew(m,['s_bench_press'],4,TODAY,{test:pick});
  is([p.test,p.moved&&p.moved.from,p.moved&&p.moved.why],[A.addDays(TODAY,53),pick,'hard']);
  /* a day in week 4 stays, and the start is 25 days before it */
  const ok4=A.addDays(TODAY,25);
  p=A.peakNew(m,['s_bench_press'],4,TODAY,{test:A.addDays(ok4,3)});
  is([p.test,p.start,p.moved],[A.addDays(ok4,3),A.addDays(TODAY,3),null]);
});
t('the days offered: 28 from the first the weeks allow, only the training days once the person has named them',()=>{
  fresh();const m=plan({plain:true});
  const all=A.peakDateOptions(m,4,TODAY);
  is([all.length,all[0].date],[28,A.addDays(TODAY,25)]);
  A.ST.profile.day={train:{days:[0,2,4]},at:1};
  const mwf=A.peakDateOptions(m,4,TODAY);
  /* 28 consecutive days hold exactly four of each weekday: 3 × 4 = 12 */
  is(mwf.length,12);
  ok(mwf.every(o=>[1,3,5].indexOf(new Date(o.date+'T12:00:00').getDay())>=0),'Mon, Wed, Fri only');
});
t('after the start, until test day, the type and the day can change — stamped; on test day they cannot',()=>{
  fresh();const m=plan({plain:true});history('s_bench_press',100,5,1,6);A.peakStart(m,['s_bench_press'],4);
  const at0=m.peak.at, test0=m.peak.test;
  ok(A.peakSetReps(m,3),'type');is(m.peak.reps,3);ok(m.peak.at>=at0,'stamped');
  ok(A.peakSetDate(m,A.addDays(test0,2)),'day');is([m.peak.test,m.peak.start,m.peak.moved],[A.addDays(test0,2),TODAY,null]);
  m.peak.test=TODAY;
  is([A.peakSetReps(m,1),A.peakSetDate(m,A.addDays(TODAY,3))],[false,false],'on test day');
});

/* ---------- which lifts ---------- */
t('a lift qualifies with 6 counted sessions in 8 weeks; 3 reads "3 of 6", none "not in your log"',()=>{
  fresh();plan();history('s_bench_press',100,5,1,6);history('s_overhead_press',50,5,1,3);
  const c=A.peakCands(TODAY), by=id=>c.find(x=>x.id===id);
  ok(by('s_bench_press').ok,'bench');
  /* 100 × (1 + (5 + 1)/30) = 120 kg */
  near(by('s_bench_press').base.full,120,0.01,'bench 1RM');
  is([by('s_overhead_press').ok,by('s_overhead_press').why,by('s_overhead_press').n],[false,'few',3]);
  is(by('s_deadlift').why,'none');
  ok(!c.some(x=>x.id==='s_lat_pulldown'),'a machine pulldown is not offered for a max');
});
t('an injured area greys the lift with its reason, the others stay',()=>{
  fresh();plan();history('s_bench_press',100,5,1,6);
  A.ST.profile.inj=[{area:'shoulder',how:'injury',date:A.addDays(TODAY,-14),at:1}];
  const b=A.exBlocked('s_bench_press');
  const c=A.peakCands(TODAY).find(x=>x.id==='s_bench_press');
  if(b&&(b.why==='injury'||b.why==='hurts'))is([c.ok,c.why],[false,b.why]);
  else ok(c.ok,'not blocked by the injury model, so not greyed');
});

/* ---------- when not to ---------- */
t('weight falling 1.2 % a week blocks the test; the date offered is 2 weeks after the cut ends',()=>{
  fresh();plan();
  /* 0.145 kg a day lost: slope −1.015 kg a week over a mean of 84 + 0.145 × 10.5 = 85.52 → −1.19 % */
  weighIns(i=>84+0.145*i);
  A.ST.food.phase={id:'c',kind:'cut',start:A.addDays(TODAY,-40),weeks:13,at:1};
  const g=A.peakGate(TODAY);
  near(g.pace,-1.19,0.01,'pace');
  is([g.block,g.why],[true,'loss']);
  /* the cut ends 40 days ago + 91 = 51 days from today; plus 14 */
  is(g.cutEnd,A.addDays(TODAY,51));is(g.after,A.addDays(TODAY,65));
});
t('0.6 % a week is allowed with "the aim is to match it"; 0.3 % says nothing',()=>{
  fresh();plan();weighIns(i=>84+0.072*i);   /* −0.504 kg/wk over 84.76 → −0.59 % */
  let g=A.peakGate(TODAY);is([g.block,g.mild],[false,true]);
  fresh();plan();weighIns(i=>84+0.036*i);   /* −0.252 / 84.38 → −0.30 % */
  g=A.peakGate(TODAY);is([g.block,g.mild],[false,false]);
});
t('a cut past 12 weeks blocks even at a slow pace',()=>{
  fresh();plan();weighIns(()=>84);A.ST.food.phase={id:'c',kind:'cut',start:A.addDays(TODAY,-90),weeks:16,at:1};
  is(A.peakGate(TODAY).why,'long');
});
t('the gate reads and never writes: no phase is created on the way',()=>{
  fresh();plan();delete A.ST.food.phase;
  A.ST.profile.limb=[];   /* exBlocked (avoid.js, not this feature) attaches this list lazily — a separate, older habit */
  const before=JSON.stringify(A.ST);
  A.peakGate(TODAY);A.peakCands(TODAY);
  is(JSON.stringify(A.ST)===before,true);
});
t('a poor night suggests postponing, named in the person\'s own numbers (sleep, resting pulse)',()=>{
  fresh();
  for(let i=1;i<=25;i++)A.ST.daily[A.addDays(TODAY,-i)]={sleep:{total:450+(i%3)*10},rhr:55+(i%2)};
  A.ST.daily[TODAY]={sleep:{total:340},rhr:61};
  const r=A.peakReady(TODAY);
  /* resting HR mean of the 25 nights: 13 × 56 (odd i) + 12 × 55 = 1388 / 25 = 55.52 → 61 − 55.52 = 5.48 → 5 */
  is([r.bad,r.sleep,r.rhr],[true,340,5]);
  A.ST.daily[TODAY]={sleep:{total:470},rhr:55};
  is(A.peakReady(TODAY).bad,false,'an ordinary night says nothing');
  /* 6 h 40 min: under 7 h and under the usual − 1 SD (460 − 8.3), but not short (≥ 6 h, 60 min under the
     median 460) — the near level, which on a test morning says nothing */
  A.ST.daily[TODAY]={sleep:{total:400},rhr:55};
  is([A.sleepState(TODAY).lvl,A.peakReady(TODAY).bad],['warn',false]);
});

/* ---------- the test day ---------- */
t('a hard warm-up lowers all three attempts by 2.5 %: 110/115/122.5 become 107.5/112.5/120, or stay if kept',()=>{
  fresh();const p={lifts:['s_bench_press'],weeks:4,start:TODAY,test:TODAY,base:{s_bench_press:120},put:{}};
  /* by hand: 120 × 0.975 = 117; × 0.92 = 107.64 → 107.5; × 0.96 = 112.32 → 112.5; × 1.02 = 119.34 → 120 (2.5 kg steps) */
  const a=A.peakAttempts(p,'s_bench_press',TODAY,{feel:'hard'});
  is(a.map(x=>[x.w,x.off,x.drop]),[[107.5,'',true],[112.5,'',true],[120,'',true]]);
  /* kept: 120 × 0.92 = 110.4 → 110; × 0.96 = 115.2 → 115; × 1.02 = 122.4 → 122.5 */
  is(A.peakAttempts(p,'s_bench_press',TODAY,{feel:'hard',keep:true}).map(x=>[x.w,x.off,x.drop]),[[110,'',false],[115,'',false],[122.5,'',false]]);
  is(A.peakAttempts(p,'s_bench_press',TODAY,{feel:'ok'}).map(x=>x.w),[110,115,122.5],'as planned: the planned weights');
  /* the pain rule is unchanged: a little pain still caps at the estimate and drops the third */
  is(A.peakAttempts(p,'s_bench_press',TODAY,{pain:'some'}).map(x=>x.off),['','','cap']);
  is(A.peakAttempts(p,'s_bench_press',TODAY,{pain:'bad'}).map(x=>x.off),['pain','pain','pain']);
  is(A.peakAttempts(p,'s_bench_press',TODAY,{done:[{how:'miss'}]}).map(x=>[x.w,x.off]),[[110,''],[110,''],[122.5,'first']],'a missed first is tried again');
  is(A.peakAttempts(p,'s_bench_press',TODAY,{done:[{how:'easy'},{how:'hard'}]})[2].off,'second');
  is(A.peakAttempts(p,'s_bench_press',TODAY,{done:[{how:'easy'},{how:'easy'}]})[2].off,'');
});
t('a made single is its own max: 122.5 × 1 becomes the real best and the estimate',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  m.peak=A.peakNew(m,['s_bench_press'],4,A.addDays(TODAY,-25));m.peak.test=TODAY;
  const d=A.peakTestDraft(m,m.peak,TODAY);
  A.peakAttemptSet(d,'s_bench_press',1,'easy');A.peakAttemptSet(d,'s_bench_press',2,'easy');
  const s3=d.entries[0].sets.find(x=>x.att===3);s3.w=122.5;A.peakAttemptSet(d,'s_bench_press',3,'hard');
  A.ST.draft=d;const res=A.commitSession(d,{});
  ok(res,'saved');
  const b=A.liftBests('s_bench_press',TODAY);
  is([b.real.w,b.real.reps],[122.5,1]);near(b.est.kg,122.5,1e-9,'a true single at RIR 0 is its load');
  ok(m.peak.done&&m.peak.done.date===TODAY,'the block is over');
  is(A.peakOn(m),false);
  /* the next working weight for 5 reps at RIR 2 from 122.5 once: 122.5 × 31 / (30 + 5 + 2) = 102.6 → 102.5 */
  const sg=A.suggestLoad('s_bench_press',null,1,{lo:5,hi:5});
  is([sg.w,sg.reps,sg.k],[102.5,5,'peak']);
});
t('regression: after a test the next working weight is not held at 90 % of the single (the −10 % floor)',()=>{
  fresh();A.ST.profile.bw=[{date:TODAY,kg:84.3}];
  A.ST.sessions=[{id:'x',date:TODAY,peak:'test',entries:[{exId:'s_weighted_dip',sets:[{w:60,reps:1,rir:0,done:true,warm:false,att:2}]}]}];
  /* 144.3 × 31 / 38 = 117.7 total → 33.4 on the belt; the floor would have asked for 129.9 (45.6 on the belt) */
  const sg=A.suggestLoad('s_weighted_dip',null,1,{lo:6,hi:6});
  ok(sg.w<=35,'belt '+sg.w);
});

/* Regression (the logger on a peak's test week): every planned double read "Only 2 reps — you usually do at
   least 10" — the set checker judged a peak's few reps against the lifter's usual tens. */
t('a peak\'s planned doubles are not called "only 2 reps" against the usual 10, and do not become the usual',()=>{
  fresh();const m=plan();history('s_bench_press',100,10,1,6);
  const set=()=>({w:90,reps:2,rir:'',done:true,warm:false,fail:false});
  const d=(pk)=>({id:'dd',date:TODAY,mesoId:m.id,week:1,dayIdx:0,entries:[Object.assign({exId:'s_bench_press',tgt:{w:90,reps:2,rir:8,lo:2,hi:2},sets:[set(),set()]},pk?{peak:1}:{})]});
  /* the same sets outside a peak are still questioned: 2 × 3 ≤ 10 and 90 ≤ 100 × 1.1 */
  ok(A.draftOdd(d(false)).some(x=>x.v.flags.some(f=>f.code==='reps_lo')),'the check itself still works');
  is(A.draftOdd(d(true)).filter(x=>x.v.flags.some(f=>f.code==='reps_lo')).length,0);
  /* and a finished peak session does not teach the checker that 2 reps is usual */
  A.ST.sessions.push({id:'pk1',date:A.addDays(TODAY,-1),entries:[{exId:'s_bench_press',peak:1,sets:[set(),set()]}]});
  is(A.exProfile('s_bench_press').repMin,10);
});

/* ---------- the plan comes back whole ---------- */
t('the chosen lift keeps its slot; a lift not in the plan takes the closest free one, and the screen can say which',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);A.ST.profile.bw=[{date:TODAY,kg:84}];history('s_weighted_dip',30,6,2,6);
  const p=A.peakNew(m,['s_weighted_dip','s_bench_press'],4,TODAY);
  is(p.put.s_bench_press,{di:0,si:0,was:null});
  is(p.put.s_weighted_dip,{di:2,si:0,was:'s_incline_dumbbell_press'},'dips take the incline press on D3');
});
t('every other slot runs at half its sets, rounded up: 4 → 2, 3 → 2',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  const p=A.peakNew(m,['s_bench_press'],4,TODAY), day=A.peakDay(m,p,0,1,TODAY);
  is(day.map(r=>[r.exId,r.peak,r.sets,r.from]),[['s_bench_press',true,4,4],['s_barbell_row',false,2,4],['s_overhead_press',false,2,3],['s_barbell_curl',false,2,3]]);
});
t('start, then stop: the plan\'s days are exactly what they were, and the choice is a value with `at`',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);
  const before=JSON.stringify(m.days);
  ok(A.peakStart(m,['s_bench_press'],4)!==false,'started');
  ok(A.peakOn(m)&&m.peak.at>0,'on, stamped');
  A.peakStop(m);
  is(JSON.stringify(m.days),before);
  is([m.peak.off,typeof m.peak.at],[true,'number'],'stopped is written, never deleted');
});
t('postpone moves the test 3 days and keeps where it was and why',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);A.peakStart(m,['s_bench_press'],4);
  const was=m.peak.test;A.peakPostpone(m,'ready');
  is([m.peak.test,m.peak.moved.from,m.peak.moved.why],[A.addDays(was,3),was,'ready']);
});
t('a test that would fall in the plan\'s deload week moves a week and says so',()=>{
  fresh();const m=plan({weeks:3});history('s_bench_press',100,5,1,6);
  /* a 3-week block at week 1: test day +25 → plan week 1 + 3 = 4 = the deload (weeks + 1) */
  const p=A.peakNew(m,['s_bench_press'],4,TODAY);
  is([p.moved&&p.moved.from,p.moved&&p.moved.why,p.test],[A.addDays(TODAY,25),'deload',A.addDays(TODAY,32)]);
});
t('a week of a peak moves no set count (applyFeedback leaves it out)',()=>{
  fresh();const m=plan({plain:true});history('s_bench_press',100,5,1,6);
  const before=JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws)));
  const s={id:'pk',date:TODAY,mesoId:m.id,week:1,dayIdx:0,peak:1,fb:{chest:{sore:0,pump:0}},entries:[{exId:'s_barbell_row',sets:[W(80,8,2)]}]};
  A.ST.sessions.push(s);
  is(A.applyFeedback(m,s),[]);
  is(JSON.stringify(m.days.map(d=>d.slots.map(s=>s.ws.slice(0,1)))),JSON.stringify(JSON.parse(before).map(d=>d.map(w=>w.slice(0,1)))));
});
t('a week whose top set came with 2+ more reps in reserve than planned moves the next week up 2.5 %',()=>{
  fresh();const m=plan();
  const p={lifts:['s_bench_press'],weeks:4,start:A.addDays(TODAY,-8),test:A.addDays(TODAY,17),base:{s_bench_press:120},put:{s_bench_press:{di:0,si:0,was:null}}};
  /* week 1 asked for RIR 2 at 4 × 3; the lifter logged RIR 4 → week 2: 120 × 1.025 × 0.9 = 110.7 → 110 */
  A.ST.sessions.push({id:'w1',date:A.addDays(TODAY,-6),peak:1,peakOf:p.start,entries:[{exId:'s_bench_press',sets:[W(102.5,3,4),W(102.5,3,4)]}]});
  near(A.peakAdj(p,'s_bench_press',2),1.025,1e-9);
  is(A.peakWork(p,'s_bench_press',2,TODAY).w,110);
  A.ST.sessions[A.ST.sessions.length-1].entries[0].sets=[W(102.5,3,0)];
  near(A.peakAdj(p,'s_bench_press',2),0.975,1e-9,'RIR 0 against 2: down');
});

/* ---------- the mesocycle around a peak (coordinator, 21 Dec: «does it spoil my whole mesocycle?») ---------- */
t('(a) finished or stopped, the plan is exactly as it was — the incline press back in the dips\' slot, every set count',()=>{
  for(const end of ['stop','finish']){
    fresh();const m=plan();history('s_bench_press',100,5,1,6);A.ST.profile.bw=[{date:TODAY,kg:84}];history('s_weighted_dip',30,6,2,6);
    const before=JSON.stringify(m.days);
    ok(A.peakStart(m,['s_weighted_dip','s_bench_press'],4)!==false,'started');
    /* while on: the dips stand in the incline press's slot of day 3, every other slot at half */
    is(A.peakDay(m,m.peak,2,1,TODAY).map(r=>[r.exId,r.sets]),[['s_weighted_dip',4],['s_lat_pulldown',2]]);
    is(JSON.stringify(m.days),before,'the plan itself is not rewritten while the peak is on');
    if(end==='stop')A.peakStop(m);else A.peakFinish({date:TODAY,peak:'test',peakOf:m.peak.start,peakMeso:m.id});
    is(JSON.stringify(m.days),before,end);
    is([A.peakOn(m),A.peakOf(m)],[false,null],end+': nothing left for beginDay to apply');
    is(m.days[2].slots.map(sl=>[sl.exId,sl.ws[0]]),[['s_incline_dumbbell_press',4],['s_lat_pulldown',3]],end);
  }
});
t('(b) a peak week teaches nothing: no set change from feedback, no MEV/MRV observation, no recovery pair, no deload-signal exposure',()=>{
  fresh();const m=plan();history('s_bench_press',100,5,1,6);A.peakStart(m,['s_bench_press'],4);
  const s={id:'pkw',date:TODAY,mesoId:m.id,week:2,dayIdx:0,peak:2,peakOf:m.peak.start,fb:{chest:{sore:0,pump:2,work:0}},
    entries:[{exId:'s_bench_press',peak:1,sets:[W(107.5,2,1),W(107.5,2,1),W(107.5,2,1)]},{exId:'s_barbell_row',sets:[W(80,8,2),W(80,8,2)]}]};
  A.ST.sessions.unshift(s);
  is(A.applyFeedback(m,s),[],'applyFeedback');
  is(A.lrnEasy(s),true,'learn-obs reads the peak session as not an ordinary week');
  /* chest "broke" in week 2: an ordinary session there would be read as the MRV evidence; the peak's is not */
  m.mus={chest:{mrv:14,mrvWeek:2}};
  is(A.lrnBlockObs(m,'chest').obs.length,0,'lrnBlockObs with the peak session');
  s.peak=0;is(A.lrnBlockObs(m,'chest').obs.map(o=>[o.kind,o.date]),[['break',TODAY]],'the same session, not a peak (the check itself works)');s.peak=2;
  /* the deload signal's exposures leave the peak session out */
  const ex=Object.values(A.dlsExposures(TODAY)).filter(x=>x.exId==='s_bench_press');
  ok(!ex.some(x=>x.list.some(e=>e.s.id==='pkw')),'deload-signal exposures');
});
t('(c) the week counter and the deload stay where they were; the test day is not a plan session',()=>{
  fresh();const m=plan({weeks:4});history('s_bench_press',100,5,1,6);
  const at=()=>[m.weeks,A.totalWeeks(m),A.mesoWeek(m),[1,2,3,4,5].map(w=>A.isDeload(m,w))];
  const before=JSON.stringify(at());
  A.peakStart(m,['s_bench_press'],4);is(JSON.stringify(at()),before,'start');
  A.peakPostpone(m,'ready');is(JSON.stringify(at()),before,'postpone');
  const d=A.peakTestDraft(m,m.peak,TODAY);A.peakAttemptSet(d,'s_bench_press',1,'easy');
  A.ST.draft=d;A.commitSession(d,{});
  is([d.mesoId,d.week],[null,0],'the test session belongs to no plan week');
  is(JSON.stringify(at()),before,'after the test');
});

/* ---------- properties ---------- */
t('property: for any max 40–300 kg, every heavy week leaves at least one rep in reserve and nothing passes 102 % of the max',()=>{
  fresh();plan();
  for(let full=40;full<=300;full+=7.3){
    const p={lifts:['s_bench_press'],weeks:4,start:TODAY,test:TODAY,base:{s_bench_press:full},put:{}};
    for(let k=1;k<=4;k++){const w=A.peakWork(p,'s_bench_press',k,TODAY);
      const L=w.top?w.top.L:w.L, pct=w.top?w.top.pct:w.pct, reps=w.top?w.top.reps:w.reps;
      /* rounding moves a load by at most half a plate (1.25 kg); the reserve is judged on the load as rounded */
      const rir=30*(full/L-1)-reps;
      ok(rir>=0.5-1e-9||L<=full*pct+1.25,'week '+k+' at '+full+': reserve '+rir.toFixed(2));
      ok(L<=full*1.02+1.25,'week '+k+' over the max');
    }
    const a=A.peakAttempts(p,'s_bench_press',TODAY);
    ok(a[0].L<a[1].L||full<60,'attempts climb at '+full);ok(a[2].L<=full*1.02+1.25,'third within 102 % + half a plate');
  }
});

/* ---------- rule E: the owner's real files, together ----------
   hevy-ivan-full-anon.csv and hevy-measures-anon.csv through the real importers, the Garmin
   nights next to them (garmin-ivan-anon.json). On 2 Oct 2025 two lifts have 6+ sessions in
   the 8 weeks before. The row of 29 Sep, by hand: 90 kg × 7 at RPE 8.5 = 1.5 in reserve →
   90 × (1 + 8.5 / 30) = 115.5 kg. Attempts: 115.5 × 0.92 = 106.26 → 107.5; × 0.96 = 110.88
   → 110; × 1.02 = 117.81 → 117.5. */
function bootReal(){
  const saved=FILES.slice();
  FILES.push('domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js');
  let B;try{B=boot()}finally{FILES.length=0;saved.forEach(f=>FILES.push(f))}
  B.ST.sessions=[];B.ST.mesos=[];B.ST.learn={on:true,dec:{}};
  B.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
  B.measureImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-measures-anon.csv'),'utf8'));
  B.ST.daily=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8')).days;
  return B;
}
const R=bootReal(), RD='2025-10-02', ROW=R.CAT.find(e=>e.name==='Barbell Row').id;
t('real import: the row qualifies at 115.5 kg from 29 Sep, the attempts are 107.5 → 110 → 117.5',()=>{
  const c=R.peakCands(RD), row=c.find(x=>x.id===ROW);
  ok(row&&row.ok,'the row qualifies');
  near(row.base.full,115.5,1e-9,'1RM');is(row.base.date,'2025-09-29');
  const p={lifts:[ROW],weeks:4,start:RD,test:RD,base:{[ROW]:row.base.full},put:{}};
  is(R.peakAttempts(p,ROW,RD).map(a=>a.w),[107.5,110,117.5]);
});
t('real import, used: a peak started on a plan made of the real lifts runs inside it, and the test day reads the real night',()=>{
  const m=R.newMeso({name:'Real',weeks:4,days:[{name:'Upper',slots:[{exId:ROW,sets:4},{exId:R.CAT.find(e=>e.name==='Lat Pulldown').id,sets:3}]}]});
  R.ST.mesos.push(m);m.active=true;
  const p=R.peakNew(m,[ROW],4,RD);m.peak=p;
  is(p.base[ROW],115.5);
  const day=R.peakDay(m,p,0,1,RD);
  /* week 1: 4 × 3 at 85 % = 98.2 → 97.5; the pulldown at half its 3 sets = 2 */
  is([day[0].work.w,day[0].sets,day[1].sets],[97.5,4,2]);
  /* 5 Oct 2025: 330 min asleep — under the 6 h line — so the test day suggests postponing, in minutes */
  const r=R.peakReady('2025-10-05');
  is([r.bad,r.sleep],[true,330]);
});
t('real import, synced: two devices\' copies of the plan — the later choice wins whole, the other\'s days stay',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const keyFn=new Function(src.slice(src.indexOf('function syncKey'),src.indexOf('}',src.indexOf('function syncKey'))+1)+';return syncKey')();
  const line=re=>{const x=src.match(re);if(!x)throw new Error('sync.js changed: '+re);return x[0]};
  const merge=new Function('syncKey',line(/^const syncRec=.*$/m)+'\n'+src.slice(src.indexOf('const syncAt='),src.indexOf('/* One active mesocycle'))+';return syncMerge')(keyFn);
  const m=R.ST.mesos[R.ST.mesos.length-1];
  const phone=JSON.parse(JSON.stringify({mesos:[m]})), laptop=JSON.parse(JSON.stringify({mesos:[m]}));
  phone.mesos[0].peak=Object.assign({},m.peak,{test:'2025-10-30',moved:{from:m.peak.test,why:'ready',at:m.peak.at+1000},at:m.peak.at+1000});
  laptop.mesos[0].days[0].name='Upper A';
  const a=merge(laptop,phone).mesos[0], b=merge(phone,laptop).mesos[0];
  is([a.peak.test,b.peak.test],['2025-10-30','2025-10-30'],'the postpone');
  is(a.days[0].name,'Upper A','the other device\'s own edit');
  const off=JSON.parse(JSON.stringify(phone));off.mesos[0].peak={lifts:[],off:true,at:m.peak.at+5000};
  is(merge(phone,off).mesos[0].peak.off,true,'a stop travels as a value');
});
t('real import, exported: the backup carries the block and a fresh device reads the same plan back',()=>{
  const json=JSON.stringify(R.ST), back=JSON.parse(json);
  const m=back.mesos[back.mesos.length-1];
  is([m.peak.lifts,m.peak.base[ROW],m.peak.test],[[ROW],115.5,R.ST.mesos[R.ST.mesos.length-1].peak.test]);
  const save=R.ST;R.ST=back;
  try{is(R.peakOf(R.ST.mesos[R.ST.mesos.length-1]).test,m.peak.test)}finally{R.ST=save}
});
/* Regression: the owner's rows were logged at 70, 80, 90 kg, so the validator learned a 10 kg
   step and took 107.5 and 117.5 for typos — the new record was left out of every best. */
t('real import, recorded: the test\'s third attempt becomes the row\'s real best — not called a typo off the usual 10 kg step',()=>{
  const m=R.ST.mesos[R.ST.mesos.length-1], p=m.peak;p.test=RD;
  const d=R.peakTestDraft(m,p,RD);
  R.peakAttemptSet(d,ROW,1,'easy');R.peakAttemptSet(d,ROW,2,'easy');R.peakAttemptSet(d,ROW,3,'hard');
  R.ST.draft=d;ok(R.commitSession(d,{}),'saved');
  const b=R.liftBests(ROW,RD);
  /* 117.5 × 1 at RIR 0: its own max, past the 29 Sep 115.5 */
  is([b.real.w,b.real.reps],[117.5,1]);near(b.est.kg,117.5,1e-9);
  is(R.ST.sessions.find(x=>x.peak==='test').entries[0].sets.filter(x=>x.odd).length,0,'no attempt marked odd');
  ok(m.peak.done&&m.peak.done.date===RD,'the block is over');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
