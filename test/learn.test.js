/* OVERHUMAN — self-learning: the MRV per muscle
   What is held here:
     1. the model against an independent calculation — the expected numbers
        were worked out by a separate Python implementation of the method
        written from the description in learn.js, not read off this code
        (the script is quoted below so anyone can run it again);
     2. properties over thousands of generated histories: never outside the
        science bounds, never more than one step at a time, silent without
        evidence, monotone in the evidence, never raised on a cut;
     3. the owner's real Hevy history (test/fixtures/real): it carries no
        RIR on a single set, and must teach the MRV nothing;
     4. the whole path through the real engine — a block whose chest breaks
        at a known volume, the proposal, Accept, Decline, back to the table,
        an old "learning off" ignored, numbers typed by hand — and the store
        and sync rules:
        every answer a value with `at`, nothing deleted.

     node test/learn.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/deload.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js','domain/fit.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
const LATER=[];
function t(name,fn){
  const yes=()=>{pass++;console.log('PASS '+name)}, no=e=>{fail++;console.log('FAIL '+name+': '+e.message)};
  try{const r=fn();if(r&&typeof r.then==='function')LATER.push(r.then(yes,no));else yes()}catch(e){no(e)}
}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

const {api:A}=boot();
const T=k=>A.MUS[k];
const B_=(v,w,block)=>({kind:'break',v,w:w==null?1:w,block:block||'b1'});
const H_=(v,block)=>({kind:'held',v,w:1,block:block||'b1'});

/* ---------- 1. against an independent calculation ----------
   Python, written apart from learn.js (edge 0.5, grid 0..60):

     def post(mav,mrv,obs,e=0.5):
       sd=max(2,(mrv-mav)/2); p=[]
       for x in range(61):
         v=math.exp(-(x-mrv)**2/(2*sd*sd))
         for kind,V,w in obs:
           z=(V-0.5-x) if kind=='b' else (x-(V-0.5))
           v*=(1/(1+math.exp(-z/e)))**w
         p.append(v)
       p=[v/sum(p) for v in p]
       # quantile q: smallest x with cumulative >= q

   Its answers, (median, 10th, 90th percentile), on the table whose MRV is
   the middle of RP's range (muscles.js):
     chest (MAV 16, MRV 20), nothing           20 17 23
     chest, broke at 18                         17 16 18
     chest, broke at 18 after a bad night (0.5) 18 16 20
     chest, broke at 18 and at 17               16 15 17
     chest, held 20 and 21                      22 20 24
     chest, held 22 and 23                      23 22 25
     biceps (MAV 20, MRV 23), broke 21, held 19 20 19 21
     quads (MAV 14, MRV 16), broke at 13        12 11 14
   The proposal rule is then applied by hand from the text of learn.js. */
const est=r=>[r.med,r.lo,r.hi];
t('no evidence: the table, and silence',()=>{
  const r=A.lrnMRV(T('chest'),[],20,false);
  is(est(r),[20,17,23]);is(r.propose,null);is(r.why,'silent');
});
t('one break at 18 chest sets: estimate 17, proposal one step down, 20 → 18',()=>{
  const r=A.lrnMRV(T('chest'),[B_(18)],20,false);
  is(est(r),[17,16,18]);is(r.propose,18,'max(17, 20 − 2, MAV 16)');is(r.dir,-1);
});
t('a break after a bad night weighs half: estimate 18, and half a break proposes nothing',()=>{
  const r=A.lrnMRV(T('chest'),[B_(18,0.5)],20,false);
  is(est(r),[18,16,20]);is(r.propose,null);is(r.why,'thin');
});
t('two breaks: estimate 16, still only one step, 18',()=>{
  const r=A.lrnMRV(T('chest'),[B_(18,1,'b1'),B_(17,1,'b2')],20,false);
  is(est(r),[16,15,17]);is(r.propose,18);
});
t('held 20 and 21 in two blocks: estimate 22, raise to 22 on a gaining block',()=>{
  const r=A.lrnMRV(T('chest'),[H_(20,'b1'),H_(21,'b2')],20,false);
  is(est(r),[22,20,24]);is(r.propose,22,'min(22, 20 + 2, 25)');is(r.dir,1);
});
t('the same evidence on a cut raises nothing',()=>{
  const r=A.lrnMRV(T('chest'),[H_(20,'b1'),H_(21,'b2')],20,true);
  is(r.propose,null);is(r.why,'cut');
});
t('two holds inside ONE block are not two blocks: no raise',()=>{
  const r=A.lrnMRV(T('chest'),[H_(22,'b1'),H_(23,'b1')],20,false);
  is(est(r),[23,22,25]);is(r.propose,null);is(r.why,'thin');
});
t('biceps broke at 21 and held 19: estimate 20, proposal 23 → 21',()=>{
  const r=A.lrnMRV(T('biceps'),[B_(21,1,'b1'),H_(19,'b1')],23,false);
  is(est(r),[20,19,21]);is(r.propose,21);
});
t('quads broke at 13: estimate 12, but the floor is RP\'s MAV of 14 and the step is 2 → 14',()=>{
  const r=A.lrnMRV(T('quads'),[B_(13)],16,false);
  is(est(r),[12,11,14]);is(r.propose,14);
  const r2=A.lrnMRV(T('quads'),[B_(13)],14,false);
  is(r2.propose,null,'already at the floor');is(r2.why,'floor');
});
t('the table MRV is the middle of RP\'s range, MEV and MAV the upper ends (muscles.js)',()=>{
  /* RP's rows, MEV | MAV | MRV, as quoted in muscles.js. */
  const RP={chest:[[4,6],[6,16],[16,24]],triceps:[[4,6],[6,16],[16,20]],traps:[[0,4],[4,12],[12,20]],forearm:[[0,8],[8,24],[24,30]],
    sdelt:[[6,8],[8,24],[24,30]],quads:[[4,6],[6,14],[14,18]],rdelt:[[0,4],[4,12],[12,20]],calves:[[4,6],[6,16],[16,24]],
    fdelt:[[0,2],[4,8],[8,12]],abs:[[0,4],[4,12],[12,20]],biceps:[[8,10],[14,20],[20,26]]};
  Object.keys(RP).forEach(k=>{const r=RP[k],L=T(k);
    is([L.mev,L.mav,L.mrv],[r[0][1],r[1][1],(r[2][0]+r[2][1])/2],k)});
  ['back','hams'].forEach(k=>is([T(k).mav,T(k).mrv],{back:[20,25],hams:[12,16]}[k],k+': RP gives single numbers by frequency'));
  /* glutes: RP's current glute guide (S21, read 14 Dec 2026) is a range again,
     MEV 6-8 | MAV 8-24 | MRV 24-30: MAV its upper end 24, MRV the middle 27.
     The table MEV stays 0 (glutes optional when squats and deadlifts run). */
  is([T('glutes').mav,T('glutes').mrv],[24,(24+30)/2],'glutes: RP\'s current range');
});

/* The whole program library under the new ceiling. Every program, and every
   focus on every base, is started as a block and then climbed as fast as the
   engine ever climbs: +2 sets for each muscle after every session, every
   week (setChange's most). No muscle may stand above its MRV in any week of
   any of them — unless the program or the focus names that muscle in
   `overMRV` and says why, which none does today. */
t('no program in the library plans any muscle past its MRV in any week',()=>{
  const {api:B}=boot(), bad=[], seen=[];
  const run=(tag,days,flag)=>{
    if(!days.length)return;
    const m=B.newMeso({name:tag,days,weeks:B.rampForecast(days).weeks});
    for(let w=1;w<m.weeks;w++)m.days.forEach((d,di)=>{
      const ks={};d.slots.forEach(sl=>{const e=B.exById(sl.exId);if(e)e.pri.forEach(k=>ks[k]=1)});
      Object.keys(ks).forEach(k=>B.changeMuscleSets(m,di,k,w+1,2));
    });
    for(let w=1;w<=m.weeks;w++){const v=B.plannedDirect(m,w);
      Object.keys(v).forEach(k=>{if(B.MUS[k]&&v[k]>B.lm(k).mrv&&(flag||[]).indexOf(k)<0)bad.push(tag+' week '+w+': '+k+' '+v[k]+' > MRV '+B.lm(k).mrv)})}
    seen.push(tag);
  };
  B.PROGRAMS.forEach(p=>{
    if(p.spec)Object.keys(B.FOCUS).forEach(f=>[3,4,6].forEach(per=>
      run(p.id+'/'+f+'/'+per,B.programDays(p.id,f,per),(p.overMRV||[]).concat(B.FOCUS[f].overMRV||[]))));
    else run(p.id,B.programDays(p.id),p.overMRV);
  });
  ok(seen.length>=20,'only '+seen.length+' programs were climbed');
  none(bad);
});
function none(list){if(list.length)throw new Error(list.length+' over the ceiling:\n  '+list.slice(0,30).join('\n  '))}

/* ---------- 2. properties ---------- */
let seed=20261204;
const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const KS=Object.keys(A.MUS).filter(k=>!A.MUS[k].prov);
function genObs(){
  const n=ri(0,6), o=[];
  for(let i=0;i<n;i++)o.push({kind:rnd()<0.5?'break':'held',v:ri(1,40),w:rnd()<0.2?0.5:1,block:'b'+ri(1,4)});
  return o;
}
t('3000 histories: a proposal stays inside the bounds and moves at most one step',()=>{
  for(let i=0;i<3000;i++){
    const k=KS[ri(0,KS.length-1)], L=T(k), b=A.lrnBounds(L);
    const inForce=ri(b.lo,b.hi), cut=rnd()<0.3, r=A.lrnMRV(L,genObs(),inForce,cut);
    ok(r.med>=0&&r.med<=60&&r.lo<=r.med&&r.med<=r.hi,'quantiles out of order: '+JSON.stringify(r));
    if(r.propose==null)continue;
    ok(r.propose>=b.lo&&r.propose<=b.hi,k+' proposed '+r.propose+' outside '+b.lo+'–'+b.hi);
    ok(Math.abs(r.propose-inForce)<=A.LRN.mrvStep,'a jump of '+(r.propose-inForce));
    ok(r.propose!==inForce,'a proposal that changes nothing');
    ok(Math.sign(r.propose-inForce)===Math.sign(r.med-inForce),'proposed against the estimate');
    if(cut)ok(r.propose<inForce,'raised on a cut');
  }
});
t('evidence moves the estimate the right way: a lower break never raises it, a hold never lowers it',()=>{
  for(let i=0;i<1500;i++){
    const k=KS[ri(0,KS.length-1)], L=T(k), o=genObs();
    const m0=A.lrnQuantile(A.lrnPosterior(L,o),0.5);
    const lowest=Math.min.apply(null,o.filter(x=>x.kind==='break').map(x=>x.v).concat([L.mrv]));
    const mB=A.lrnQuantile(A.lrnPosterior(L,o.concat([B_(ri(1,lowest))])),0.5);
    const mH=A.lrnQuantile(A.lrnPosterior(L,o.concat([H_(ri(1,40))])),0.5);
    ok(mB<=m0,k+': a break raised the median '+m0+' → '+mB);
    ok(mH>=m0,k+': a hold lowered the median '+m0+' → '+mH);
  }
});
t('with no evidence every muscle\'s estimate is exactly its table MRV',()=>{
  KS.forEach(k=>is(A.lrnMRV(T(k),[],T(k).mrv,false).med,T(k).mrv,k));
});
t('evidence of weight 0, of an unknown kind or with no volume is ignored',()=>{
  const junk=[{kind:'break',v:10,w:0,block:'x'},{kind:'??',v:10,w:1,block:'x'},{kind:'break',v:0,w:1,block:'x'},null];
  const r=A.lrnMRV(T('chest'),junk,20,false);
  is(est(r),[20,17,23]);is(r.n,0);is(r.propose,null);
});
t('the bounds muscles.js clamps an accepted value to are the model\'s own',()=>{
  /* lmLearned repeats the rule inline (muscles.js loads before learn.js).
     If either side changes alone, an accepted value could be clamped to a
     number the model never offered. */
  KS.forEach(k=>{
    const b=A.lrnBounds(T(k));
    A.ST.learn={on:true,dec:{['mrv:'+k+':gain']:{choice:'accept',v:999,at:1}}};
    is(A.lmLearned(k),b.hi,k+' high');
    A.ST.learn.dec['mrv:'+k+':gain'].v=1;
    is(A.lmLearned(k),b.lo,k+' low');
  });
  A.ST.learn={on:true,dec:{}};
});

/* ---------- 3. the owner's real history ---------- */
t('Ivan\'s real Hevy history: imported whole, no RIR on any set, and the MRV learns nothing from it',()=>{
  const {api:R}=boot();
  const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
  const res=R.importCommit([R.importInspect('workouts.csv',csv)],{});
  ok(res,'the verified Hevy adapter refused the real file');
  const ss=R.ST.sessions;
  is(ss.length,9,'nine workouts in the file');
  let work=0,withRir=0;
  ss.forEach(s=>s.entries.forEach(en=>R.workSets(en).forEach(x=>{work++;if(R.setRIR(x)!=null)withRir++})));
  ok(work>=100,'work sets read: '+work);
  is(withRir,0,'a real Hevy set carries no reserve');
  is(R.learnProposals(),[],'outside a block the log teaches nothing');
  ok(R.learnAll().every(r=>r.n===0),'evidence found in an imported history');

  /* The same nine sessions as though they had been trained inside a block
     in this app: still nothing, because without the reserve a drop cannot
     be told from a set taken to failure. The gate says why. */
  const m=R.newMeso({name:'CUT MESO1',weeks:4,goal:'cut',days:[{name:'A',slots:[{exId:ss[0].entries[0].exId,sets:3}]}]});
  R.activateMeso(m);
  const asc=ss.slice().sort((a,b)=>a.date<b.date?-1:1);
  asc.forEach((s,i)=>{s.mesoId=m.id;s.week=1+Math.floor(i/3);s.dayIdx=0});
  R.ST.profile.goal='cut';
  const chest=R.learnMRV('chest');
  is(chest.n,0,'chest evidence from sets with no RIR');
  ok(chest.skipped.some(x=>x.why==='rir'&&x.share===0),'the block was not reported as left out for want of RIR: '+JSON.stringify(chest.skipped));
});

/* ---------- 4. through the real engine ---------- */
const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});
function block(B,name,goal){
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name,weeks:5,goal,days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=B.ST.sessions.length;
  const run=(week,day,sets,fb,date)=>{
    const d={id:name+'s'+(++n),date:date||B.addDays(B.today(),-120+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    B.ST.draft=d;return{d,report:B.commitSession(d).report};
  };
  const dayA=(w,reps,rir,date)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:1,pump:1},back:{sore:1,pump:1}},date);
  const dayB=(w,reps,rir,date)=>run(w,1,{'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]},{},date);
  return{m,dayA,dayB};
}
/* Week 1 at 10 reps, then two chest sessions in a row that cannot tie them:
   the engine's own local-MRV rule fires at the week-2 planned chest volume. */
function brokenBlock(B,name,goal,date){
  const k=block(B,name,goal);
  k.dayA(1,10,3);k.dayB(1,10,3);
  k.dayA(2,8,0);
  const r=k.dayB(2,8,0,date);
  return Object.assign(k,{row:r.report.find(x=>x.k==='chest'),broke:r.d});
}
t('a block that breaks: one break at the volume the engine recorded, a proposal one step down, explained',()=>{
  const {api:B}=boot();
  const k=brokenBlock(B,'Block 1','bulk');
  is(k.row.why,'mrv','the fixture did not reach the local-MRV rule');
  const vol=k.m.mus.chest.mrv;
  const r=B.learnMRV('chest');
  const br=r.obs.filter(o=>o.kind==='break');
  is(br.length,1);is(br[0].v,vol);is(br[0].w,1);is(br[0].name,'Block 1');
  /* The independent model above gives the median for this evidence; the
     rule: down by at most 2 from 20, never under 16. */
  const med=A.lrnMRV(T('chest'),r.obs,20,false).med;
  is(r.propose,Math.max(med,18,16));
  is(B.learnProposals().map(x=>x.k).indexOf('chest')>=0,true);
  is(B.lm('chest').mrv,20,'nothing moves before the lifter answers');
});
t('Accept: the engine plans to the new MRV, under this goal only; Back to science: the table again',()=>{
  const {api:B}=boot();
  brokenBlock(B,'Block 1','bulk');
  const want=B.learnMRV('chest').propose;
  ok(B.learnDecide('chest','accept')!==false);
  const d=B.ST.learn.dec['mrv:chest:gain'];
  is([d.choice,d.v,d.from],['accept',want,20]);ok(typeof d.at==='number','an answer with no time on it');
  is(B.lm('chest').mrv,want);is(B.lm('chest').learned,1);
  is(B.capFor({mus:{}},'chest'),want,'the set progression\'s ceiling follows');
  B.ST.profile.goal='cut';is(B.lm('chest').mrv,20,'a ceiling learned while gaining does not govern a cut');
  B.ST.profile.goal='bulk';
  is(B.learnProposals().filter(x=>x.k==='chest').length,0,'the accepted value is not proposed again');
  B.learnDecide('chest','reset');
  is(B.ST.learn.dec['mrv:chest:gain'].choice,'reset','reset is a value, not a deleted record');
  is(B.lm('chest').mrv,20);
});
t('after Accept the next step needs a new block, and starts from the accepted value',()=>{
  const {api:B}=boot();
  brokenBlock(B,'Block 1','bulk');
  const first=B.learnMRV('chest').propose;
  B.learnDecide('chest','accept');
  is(B.learnMRV('chest').why,'waiting','the same block proposed a second step');
  brokenBlock(B,'Block 2','bulk');
  const r=B.learnMRV('chest');
  is(r.inForce,first);
  if(r.propose!=null)ok(first-r.propose<=2&&r.propose<first,'second step '+first+' → '+r.propose);
  ok(r.n>1,'the second block added no evidence');
});
t('Decline: hidden until there is more evidence than when it was declined',()=>{
  const {api:B}=boot();
  brokenBlock(B,'Block 1','bulk');
  B.learnDecide('chest','reject');
  is(B.learnProposals().filter(x=>x.k==='chest').length,0,'a declined proposal came straight back');
  ok(B.learnMRV('chest').rejected);
  brokenBlock(B,'Block 2','bulk');
  is(B.learnProposals().filter(x=>x.k==='chest').length,1,'new evidence did not bring it back');
});
/* Ivan, 2026-12-07: learning is always on, for everyone, with no switch. A
   learn.on:false saved by the old switch must neither hide a proposal nor
   switch an accepted value off, and is written back as true where state
   arrives. Numbers typed by hand still win over a learned one. */
t('an "off" saved by the old switch is ignored and written back as on; numbers typed by hand win',()=>{
  const {api:B}=boot();
  brokenBlock(B,'Block 1','bulk');
  const want=B.learnMRV('chest').propose;
  B.ST.learn.on=false;
  is(B.learnProposals().filter(x=>x.k==='chest').length,1,'a stored off still hid the proposal');
  B.learnDecide('chest','accept');
  is(B.lm('chest').mrv,want,'a stored off still switched the accepted MRV back to the table');
  is(B.normalizeLearn(),true);is(B.ST.learn.on,true,'off is not written back as on');
  is(B.normalizeLearn(),false,'the second run changes nothing');
  B.ST.learn={dec:{}};is(B.normalizeLearn(),true,'a record without the field gets on:true');
  B.ST.learn=null;is(B.normalizeLearn(),false,'no record, no throw');
  B.ST.learn={on:true,dec:{'mrv:chest:gain':{choice:'accept',v:want,at:1}}};
  B.lmSave('chest',{mev:8,mav:15,mrv:19});
  is(B.lm('chest').mrv,19,'hand numbers lose to a learned one');
  is(B.learnMRV('chest').why,'hand');
});
t('a break after a short night (Garmin) weighs half',()=>{
  const {api:B}=boot();
  const date=B.addDays(B.today(),-30);
  B.ST.daily={[date]:{sleep:{total:300}}};
  /* Trained on up to that day, so it is not one of the first after time off (test/after-break.test.js). */
  for(let d=-72;d<-30;d+=7)B.ST.sessions.push({id:'mid'+d,date:B.addDays(B.today(),d),entries:[]});
  const k=brokenBlock(B,'Block 1','bulk',date);
  is(k.broke.date,date);
  const br=B.learnMRV('chest').obs.find(o=>o.kind==='break');
  is([br.w,br.bad],[0.5,true]);
  is(B.learnMRV('chest').propose,null,'half a break is not enough to propose');
});
t('nonsense answers are refused, and nothing is accepted that was never proposed',()=>{
  const {api:B}=boot();
  is(B.learnDecide('chest','accept'),false,'accepted with no proposal');
  is(B.learnDecide('chest','maybe'),false);
  is(B.learnDecide('nope','reject'),false);
  is(B.learnDecide('neck','reject'),false,'neck has no RP landmark to learn towards');
  is(Object.keys(B.ST.learn.dec).length,0);
  B.ST.learn='garbage';is(B.learnProposals(),[],'a broken learn record does not throw');
  is(B.lm('chest').mrv,20);
});


/* ---------- block length ----------
   Same Python, prior 5 ± 1 weeks, grid 0..12, edge 0.5:
     nothing                                  5 4 6
     cut short at 4 (held 4, break 5)         4 4 5
     cut short at 2 (held 2, break 3)         3 3 4
     ran a full 6 once                        6 5 7
     ran a full 6 in two blocks               6 5 7
     cut short at 5                           5 4 6                        */
const W_=(v,kind,block)=>({kind,v,w:1,block});
t('block length: the model against the independent numbers, and the rule',()=>{
  is(est(A.lrnWeeks([],5,false)),[5,4,6]);is(A.lrnWeeks([],5,false).propose,null);
  let r=A.lrnWeeks([W_(4,'held','a'),W_(5,'break','a')],5,false);
  is(est(r),[4,4,5]);is(r.propose,4,'one week down');
  r=A.lrnWeeks([W_(2,'held','a'),W_(3,'break','a')],5,false);
  is(est(r),[3,3,4]);is(r.propose,4,'never under RP\'s 4 weeks, and one step at a time');
  r=A.lrnWeeks([W_(6,'held','a')],5,false);
  is(est(r),[6,5,7]);is(r.propose,null,'one block cannot raise it');
  r=A.lrnWeeks([W_(6,'held','a'),W_(6,'held','b')],5,false);
  is(r.propose,6,'two full blocks raise it by one week');
  is(A.lrnWeeks([W_(6,'held','a'),W_(6,'held','b')],5,true).propose,null,'not on a cut');
  is(A.lrnWeeks([W_(6,'held','a'),W_(6,'held','b')],6,false).propose,null,'never past RP\'s 6 weeks');
});
t('block length, 2000 histories: always 4–6, one week at a time',()=>{
  for(let i=0;i<2000;i++){
    const o=[];for(let j=ri(0,5);j>0;j--){const a=ri(1,9),b='b'+ri(1,4);o.push(W_(a,'held',b));if(rnd()<0.5)o.push(W_(a+1,'break',b))}
    const inF=ri(4,6), r=A.lrnWeeks(o,inF,rnd()<0.3);
    if(r.propose==null)continue;
    ok(r.propose>=4&&r.propose<=6,'proposed '+r.propose);
    ok(Math.abs(r.propose-inF)===1,'jumped '+(r.propose-inF));
  }
});
/* A block whose chest AND back both reach local MRV in week 2 — every muscle
   it trains — which is the engine's own signal to end accumulation. */
t('block length through the engine: a block cut short by the systemic signal teaches it; Accept sets the next plan\'s length',()=>{
  const {api:B}=boot();
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name:'Cut short',weeks:5,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(w,day,reps,rir)=>{
    const d={id:'f'+(++n),date:B.addDays(B.today(),-60+n),started:Date.now(),mesoId:m.id,week:w,dayIdx:day,dayName:'x',
      fb:{chest:{sore:1,pump:1},back:{sore:1,pump:1}},
      entries:m.days[day].slots.map(sl=>({exId:sl.exId,rec:false,sets:[S(day?26:30,reps,rir),S(day?26:30,reps,rir),S(day?26:30,reps,rir)]}))};
    B.ST.draft=d;return B.commitSession(d).report;
  };
  run(1,0,10,3);run(1,1,10,3);run(2,0,8,0);run(2,1,8,0);
  const sg=B.mesoSignals(m);
  is(sg.endNow,true,'the fixture did not reach the systemic signal: '+JSON.stringify(sg));
  ok(B.endAccumulation(m));
  const r=B.learnWeeks();
  is(r.obs.map(o=>[o.kind,o.v]),[['held',2],['break',3]],'what the block taught');
  is(est(r),[3,3,4],'the independent numbers for "cut short at 2"');
  is(r.propose,4);
  const days=B.weekOneDays(m), before=B.rampForecast(days);
  ok(!before.learned);
  B.learnDecide('weeks','accept');
  is(B.ST.learn.dec['weeks:gain'].v,4);
  const after=B.rampForecast(days);
  is([after.weeks,after.learned],[4,true],'the next plan does not start from the accepted length');
  is(B.repeatMeso(m).weeks,4,'"repeat this block" ignores it');
  B.ST.profile.goal='cut';is(B.rampForecast(days).learned,false,'a gaining block\'s length reached a cut');
  B.ST.profile.goal='bulk';B.ST.learn.on=false;is(B.rampForecast(days).learned,true,'an old stored off still dropped it');
});
t('block length: a block ended for no known reason, a plain plan and a running block teach nothing',()=>{
  const {api:B}=boot();
  const k=block(B,'Holiday','bulk');
  k.dayA(1,10,3);k.dayB(1,10,3);
  is(B.learnWeeks().obs,[],'a running block taught something');
  ok(B.endAccumulation(k.m));
  const r=B.learnWeeks();
  is(r.obs,[]);is(r.skipped.map(x=>x.why),['reason']);
  const id=n=>B.CAT.find(e=>e.name===n).id;
  B.startPlan({name:'Plain',run:'plain',days:[{name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3}]}]});
  is(B.learnWeeks().obs,[]);
});
t('reading what was learned writes nothing to the store',()=>{
  const {api:B}=boot();
  brokenBlock(B,'Block 1','bulk');
  delete B.ST.learn;
  const before=JSON.stringify(B.ST);
  B.learnAll();B.learnProposals();B.learnWeeks();B.learnMRV('chest');B.lm('chest');B.rampForecast(B.weekOneDays(B.ST.mesos[0]));
  is(JSON.stringify(B.ST)===before,true,'a read changed the state');
});


/* ---------- starting volume ----------
   Same Python, prior = table MEV with spread 2, grid −30..60, edge 0.5:
     chest (MEV 6, MAV 16), nothing                 6 3 9
     chest, too much at 8 (break 8)                 5 3 7
     chest, too much at 6 (break 6)                 4 3 6
     chest, room at 6 in two blocks (held 7, 7)     8 7 10
     chest, room at 8 in two blocks (held 9, 9)     9 8 11
     chest, fine at 10 in two blocks (held 10, 10)  10 9 11
     glutes (MEV 0), nothing                        0 −3 3 → shown as 0 0 3   */
const ST_=(v,kind,block)=>({kind,v,w:1,block});
t('starting volume: the model against the independent numbers, and the rule',()=>{
  is(est(A.lrnStart(T('chest'),[],6,false)),[6,3,9]);
  let r=A.lrnStart(T('chest'),[ST_(8,'break','a')],8,false);
  is(est(r),[5,3,7]);is(r.propose,6,'max(5, 8 − 2, MEV 6)');
  r=A.lrnStart(T('chest'),[ST_(6,'break','a')],6,false);
  is(est(r),[4,3,6]);is(r.propose,null,'never a start under RP\'s MEV');is(r.why,'floor');
  r=A.lrnStart(T('chest'),[ST_(7,'held','a'),ST_(7,'held','b')],6,false);
  is(est(r),[8,7,10]);is(r.propose,8);
  r=A.lrnStart(T('chest'),[ST_(10,'held','a'),ST_(10,'held','b')],6,false);
  is(est(r),[10,9,11]);is(r.propose,8,'two sets at a time');
  is(A.lrnStart(T('chest'),[ST_(10,'held','a'),ST_(10,'held','b')],6,true).propose,null,'not raised on a cut');
  is(est(A.lrnStart(T('glutes'),[],0,false)),[0,0,3],'a quantile below zero is shown as zero');
});
t('starting volume, 3000 histories: always inside [MEV, MAV], at most two sets a move',()=>{
  for(let i=0;i<3000;i++){
    const k=KS[ri(0,KS.length-1)], L=T(k), o=[];
    for(let j=ri(0,4);j>0;j--)o.push(ST_(ri(0,L.mav+4),rnd()<0.5?'break':'held','b'+ri(1,3)));
    const inF=ri(L.mev,L.mav), r=A.lrnStart(L,o,inF,rnd()<0.3);
    if(r.propose==null)continue;
    ok(r.propose>=L.mev&&r.propose<=L.mav,k+' proposed '+r.propose);
    ok(Math.abs(r.propose-inF)<=2&&r.propose!==inF,'moved '+(r.propose-inF));
  }
});
/* Two blocks in which chest recovered so well after week 1 at 8 sets that
   the engine added sets (soreness 0, pump 0), and week 2 held. */
function roomyBlock(B,name){
  const k=block(B,name,'bulk');
  k.dayA(1,10,3);
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const sl=k.m.days[1].slots;
  const d={id:name+'b1',date:B.addDays(B.today(),-100),started:Date.now(),mesoId:k.m.id,week:1,dayIdx:1,dayName:'x',
    fb:{chest:{sore:0,pump:0},back:{sore:0,pump:0}},
    entries:sl.map(s=>({exId:s.exId,rec:false,sets:[S(26,10,3),S(26,10,3),S(26,10,3)]}))};
  B.ST.draft=d;B.commitSession(d);
  k.dayA(2,10,3);
  return k;
}
t('starting volume through the engine: room after week 1 in two blocks, Accept, and the next block starts there',()=>{
  const {api:B}=boot();
  const a=roomyBlock(B,'Roomy 1');
  is(B.plannedDirect(a.m,1).chest,8);ok(B.plannedDirect(a.m,2).chest>8,'the engine did not add chest sets after week 1');
  roomyBlock(B,'Roomy 2');
  const r=B.learnStart('chest');
  is(r.obs.map(o=>[o.how,o.v1,o.kind,o.v]),[['room',8,'held',9],['room',8,'held',9]]);
  is(est(r),[9,8,11],'the independent numbers for "room at 8, twice"');
  /* In force is the start the blocks really had, 8 (algorithm audit A1, P1-6;
     it was the table MEV 6, so this proposed 8 — the start already in use).
     The estimate 9 is within the step of 2 from 8: the proposal is 9. */
  is([r.inForce,r.propose],[8,9]);
  ok(B.learnDecide('start:chest','accept')!==false);
  is(B.ST.learn.dec['start:chest:gain'].v,9);
  /* A block that starts chest at 6 is moved to the accepted 9 when repeated. */
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const small=B.newMeso({name:'Small',weeks:4,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  is(B.plannedDirect(small,1).chest,6);
  const next=B.repeatMeso(small);
  is(B.plannedDirect(next,1).chest,9,'the repeated block ignored the accepted start');
  is(B.plannedDirect(next,1).back,6,'a muscle with nothing accepted moved');
  B.ST.profile.goal='cut';is(B.plannedDirect(B.repeatMeso(small),1).chest,6,'a gaining start reached a cut');
  B.ST.profile.goal='bulk';B.ST.learn.on=false;is(B.plannedDirect(B.repeatMeso(small),1).chest,9,'an old stored off still dropped it');
});
t('starting volume: week 2 that dropped is a break at the week-1 volume',()=>{
  const {api:B}=boot();
  const k=block(B,'Heavy start','bulk');
  k.dayA(1,10,3);k.dayB(1,10,3);k.dayA(2,7,0);
  const o=B.learnStart('chest').obs;
  is(o.map(x=>[x.how,x.kind,x.v]),[['high','break',8]]);
});
t('starting volume: Ivan\'s real history has no RIR, and teaches no start',()=>{
  const {api:R}=boot();
  const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
  R.importCommit([R.importInspect('workouts.csv',csv)],{});
  const ss=R.ST.sessions;
  const m=R.newMeso({name:'CUT MESO1',weeks:4,goal:'cut',days:[{name:'A',slots:[{exId:ss[0].entries[0].exId,sets:3}]}]});
  R.activateMeso(m);
  ss.slice().sort((a,b)=>a.date<b.date?-1:1).forEach((s,i)=>{s.mesoId=m.id;s.week=1+Math.floor(i/3);s.dayIdx=0});
  R.ST.profile.goal='cut';
  ok(R.learnAll().filter(r=>r.type==='start').every(r=>r.n===0),'a start learned from sets with no RIR');
});


/* ---------- recovery between sessions ----------
   Wilson 95 % by hand (Python, z = 1.96):
     6 of 10   0.3127 – 0.8318        8 of 10   0.4902 – 0.9433
     1 of 12   0.0149 – 0.3539        0 of 8    0      – 0.3244
     8 of 8    0.6756 – 1                                                   */
const r4=x=>Math.round(x*1e4)/1e4;
t('recovery: the Wilson interval against the hand numbers',()=>{
  [[6,10,0.3127,0.8318],[1,12,0.0149,0.3539],[8,10,0.4902,0.9433],[0,8,0,0.3244],[8,8,0.6756,1]].forEach(([d,n,lo,hi])=>{
    const w=A.lrnWilson(d,n);is([r4(w.lo),r4(w.hi)],[lo,hi],d+' of '+n);
  });
});
const P_=(gapH,drop)=>({gapH,drop});
const many=(n,d,gap)=>Array.from({length:n},(_,i)=>P_(gap,i<d));
t('recovery: said only when both groups have 8 and the intervals do not overlap',()=>{
  is(A.lrnRecovery(many(10,8,40).concat(many(12,1,90))).why,'needsLong','8/10 after < 60 h against 1/12 after > 72 h');
  is(A.lrnRecovery(many(10,6,40).concat(many(12,1,90))).why,'same','6/10 against 1/12 overlap (0.31 < 0.35): nothing to say');
  is(A.lrnRecovery(many(7,7,40).concat(many(12,0,90))).why,'thin','seven short gaps are not enough');
  is(A.lrnRecovery(many(10,8,65).concat(many(12,1,90))).why,'thin','60–72 h belongs to neither side');
  is(A.lrnRecovery(many(10,0,40).concat(many(10,9,90))).why,'odd','worse after more rest is not a recovery finding');
  is(A.lrnRecovery([]).why,'silent');
});
t('recovery, 2000 random sets of comparisons: never a finding on fewer than 8 a side or on overlapping intervals',()=>{
  for(let i=0;i<2000;i++){
    const ps=[];for(let j=ri(0,40);j>0;j--)ps.push(P_(ri(10,150),rnd()<rnd()));
    const r=A.lrnRecovery(ps);
    ok(r.short.lo<=r.short.hi&&r.long.lo<=r.long.hi);
    if(r.why==='needsLong')ok(r.short.n>=8&&r.long.n>=8&&r.short.lo>r.long.hi,JSON.stringify(r));
  }
});
t('recovery on Ivan\'s real history: the bench comparison worked by hand, and silence overall',()=>{
  const {api:R}=boot();
  const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
  R.importCommit([R.importInspect('workouts.csv',csv)],{});
  const pairs=R.lrnRecoveryPairs('chest');
  /* 11 Nov (shifted): bench 90×10, 110×3, 100×6, 90×9, 80×10 — best Epley
     110·(1 + 3/30) = 121.0 — against 25 Oct: 90×10, 110×2, 100×7, 90×8 —
     best 100·(1 + 7/30) = 123.33. 121.0 > 123.33 × 0.975 = 120.25: no drop.
     The chest session before it was 8 Nov 13:45, and this one 11 Nov 19:49:
     78.07 hours. No RIR is logged, so none is added. */
  const hit=pairs.find(p=>p.ex.some(x=>Math.abs(x.e0-123.333)<0.01&&Math.abs(x.e1-121)<0.01));
  ok(hit,'the 11 Nov bench comparison is missing: '+JSON.stringify(pairs.map(p=>[p.date,Math.round(p.gapH),p.ex.map(x=>[Math.round(x.e0*100)/100,Math.round(x.e1*100)/100])])));
  is(Math.round(hit.gapH*100)/100,78.07);
  is(hit.ex.find(x=>Math.abs(x.e1-121)<0.01).drop,false);
  ok(pairs.length<2*A.LRN.recMin,'nine workouts cannot fill both groups');
  is(R.learnRecoveryAll(),[],'a finding from nine workouts');
});
t('recovery: a recovery session is never compared',()=>{
  const {api:B}=boot();
  const k=brokenBlock(B,'Block 1','bulk');
  const r=k.dayA(3,5,5);                         // the engine owes chest a recovery session: the harness flags it rec
  is(r.report.find(x=>x.k==='chest').why,'recovered','the fixture did not produce a recovery session');
  const recEx=r.d.entries.filter(e=>e.rec).map(e=>e.exId);
  ok(recEx.length,'no entry carried rec');
  const p=B.lrnRecoveryPairs('chest').find(x=>x.date===r.d.date);
  ok(!p||!p.ex.some(x=>recEx.indexOf(x.exId)>=0),'a half-load recovery set was read as a drop: '+JSON.stringify(p));
});
t('recovery: a top set 4 % under the last one is a drop, one above it is not (Epley by hand)',()=>{
  const {api:B}=boot();
  const id=B.CAT.find(e=>e.name==='Dumbbell Bench Press').id;
  const ses=(sid,day,w)=>({id:sid,date:'2026-03-0'+day,started:new Date(2026,2,day,18).getTime(),mesoId:null,week:0,dayIdx:0,
    entries:[{exId:id,sets:[S(w,10,null)]}]});
  /* 100×10 → 100·(1 + 10/30) = 133.33; 96×10 = 128.00, 4.0 % under (a drop:
     under 133.33 × 0.975 = 130.0); then 98×10 = 130.67 against that 128.00,
     2 % over (not one). The base is always the last time the movement was done. */
  B.ST.sessions=[ses('a',1,100),ses('b',4,96),ses('c',8,98)];
  const p=B.lrnRecoveryPairs('chest');
  is(p.map(x=>[x.date,x.drop,Math.round(x.gapH)]),[['2026-03-04',true,72],['2026-03-08',false,96]]);
});

/* ---------- going into the deload early ---------- */
/* The block from "block length through the engine": chest and back both hit
   their local MRV in week 2 — every muscle it trains — so the engine says end
   accumulation (mesoSignals.endNow). */
function fatigued(B){
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name:'Cut short',weeks:5,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(w,day,reps,rir)=>{
    const d={id:'f'+(++n),date:B.addDays(B.today(),-20+n),started:Date.now(),mesoId:m.id,week:w,dayIdx:day,dayName:'x',
      fb:{chest:{sore:1,pump:1},back:{sore:1,pump:1}},
      entries:m.days[day].slots.map(sl=>({exId:sl.exId,rec:false,sets:[S(day?26:30,reps,rir),S(day?26:30,reps,rir),S(day?26:30,reps,rir)]}))};
    B.ST.draft=d;B.commitSession(d);return d;
  };
  run(1,0,10,3);run(1,1,10,3);run(2,0,8,0);run(2,1,8,0);
  return{m,run};
}
t('deload advice: the muscles at their ceiling, and next week before against the deload week after',()=>{
  const {api:B}=boot(), {m}=fatigued(B);
  const a=B.deloadAdvice(m);
  ok(a,'no advice although the engine says end accumulation');
  is([a.week,a.next,a.planned],[2,3,5]);
  is(a.atMRV.slice().sort(),['back','chest']);
  /* AFTER is RP's deload as the engine builds it: half of week 1's sets per
     slot, never more: 3 → 1.5 → 1 (audit T18, wave 2), at a reserve of 5 — four slots, 4 sets. */
  a.days.forEach(d=>d.rows.forEach(r=>is([r.after.sets,r.after.rir],[1,5])));
  is(a.sets.after,4);
  /* BEFORE is the plan's own week 3 for each slot. */
  a.days.forEach((d,di)=>d.rows.forEach((r,si)=>is(r.before.sets,m.days[di].slots[si].ws[2])));
  is(a.sets.before,a.days.reduce((x,d)=>x+d.rows.reduce((y,r)=>y+r.before.sets,0),0));
  is(a.muscles.chest.after,2,'two chest slots at 1 set');
});
t('deload: start, then undo puts the planned weeks back exactly; too late once the deload is trained',()=>{
  const {api:B}=boot(), {m,run}=fatigued(B);
  const closed0=JSON.stringify(m.closed||{});
  ok(B.deloadStart(m));
  is([m.weeks,B.isDeload(m,3),m.ended.week,m.ended.planned,m.ended.undone],[2,true,2,5,false]);
  ok(m.ended.at>1e12,'the decision carries no time, so the sync cannot tell it from an older one');
  is(B.plannedSets(m,0,0,3),1,'the deload week is not RP\'s half of week 1 (3 → 1)');
  is(B.deloadAdvice(m),null,'advice for a block already deloading');
  ok(B.deloadCanUndo(m));
  const t1=m.ended.at;
  ok(B.deloadUndo(m));
  is([m.weeks,JSON.stringify(m.closed),m.ended.undone],[5,closed0,true]);
  ok(m.ended.at>t1,'the undo is not newer than the start');
  ok(B.deloadAdvice(m),'after undo the case for deloading is back');
  is(B.learnWeeks().obs,[],'an undone deload taught the block length');
  ok(B.deloadStart(m));
  run(3,0,8,5);                                   // the deload week has been trained
  is(B.deloadCanUndo(m),false);is(B.deloadUndo(m),false);is(m.weeks,2);
  is(B.learnWeeks().obs.map(o=>[o.kind,o.v]),[['held',2],['break',3]],'the block length did not learn from the deload started here');
});
t('deload: no advice without the signal, on a plain plan, or when the deload is next anyway',()=>{
  const {api:B}=boot();
  const k=block(B,'Calm','bulk');k.dayA(1,10,3);k.dayB(1,10,3);
  is(B.deloadAdvice(k.m),null,'advice with nothing at its ceiling');is(B.deloadStart(k.m),false);
  is(B.deloadAdvice(null),null);
  const p=B.newMeso({name:'Plain',plain:true,days:[{name:'A',slots:[{exId:k.m.days[0].slots[0].exId,sets:3}]}]});
  is(B.deloadAdvice(p),null);
});
t('deload: where state arrives, old records take the new shape and weeks follow the newest decision',()=>{
  const {api:B}=boot();
  const id=B.CAT.find(e=>e.name==='Dumbbell Bench Press').id;
  const mk=(e,weeks)=>{const m=B.newMeso({name:'x',weeks:5,days:[{name:'A',slots:[{exId:id,sets:3}]}]});m.weeks=weeks;m.ended=e;B.ST.mesos.push(m);return m};
  const legacy=mk({planned:5,at:2,date:'2026-11-01'},2);
  const stale=mk({planned:5,week:3,at:1733500000000,date:'2026-11-01',closedBefore:{1:1},undone:false},5);
  const undone=mk({planned:5,week:3,at:1733600000000,date:'2026-11-01',closedBefore:{1:1,2:1},undone:true},3);
  is(B.normalizeDeload(),true);
  is([legacy.ended.week,legacy.ended.at,legacy.weeks],[2,0,2],'an old record');
  is([stale.weeks,!!stale.closed[3]],[3,true],'weeks that merged back to 5 over an active deload');
  is([undone.weeks,JSON.stringify(undone.closed)],[5,'{"1":1,"2":1}'],'weeks left short after an undo arrived');
  is(B.normalizeDeload(),false,'the second run changed something');
});

/* ---------- today's load hint from sleep and HRV ----------
   Daily records shaped as the Garmin import stores them (garmin.js: hrv in
   ms, sleep.total in minutes, filed under the wake-up date). Hand numbers
   (Python, statistics.stdev — the n−1 sample deviation):
     HRV week 50 52 55 48 53 51 56 → on ln, mean ≈ 52 ms, mean − SD ≈ 49.x ms:
       44 ms is low, 51 ms is not
     sleep week 450 430 470 440 460 455 445 min → mean 450, mean − SD ≈ 437:
       400 min is low (under 7 h and under 437), 425 is not (under 437 but
       not under 7 h)
     a short sleeper, 390 380 400 385 395 390 388 → mean 390, mean − SD ≈ 383:
       385 min is under 7 h but not under their own usual — not low        */
function readyWeek(B,hrv,sleep,today,last){
  B.ST.daily={};
  hrv.forEach((v,i)=>{const d=B.addDays(today,-(i+1));(B.ST.daily[d]=B.ST.daily[d]||{}).hrv=v});
  sleep.forEach((v,i)=>{const d=B.addDays(today,-(i+1));(B.ST.daily[d]=B.ST.daily[d]||{}).sleep={total:v}});
  B.ST.daily[today]=last;
}
/* Since 15 Dec (audit F6, Ivan's «Всі неточності чи помилки теж виправити»)
   the hint reads a night by the one rule every screen uses: the 30 nights
   before, at least 14 of them (domain/activities.js). The weeks above, twice
   over (14 nights), by hand (Python statistics, n−1):
     HRV  ln mean → 52.08 ms, mean − 1 SD 49.46, − 2 SD 46.97: 44 is low, 51 not
     sleep mean 450, mean − 1 SD 437.3, median 450: 400 is low (under 7 h and
          under 437; not short — over 6 h and over 450 − 90), 425 is not
     the short sleeper: mean 389.7, mean − 1 SD 383.5: 385 is not low      */
const HW=[50,52,55,48,53,51,56,50,52,55,48,53,51,56], SW=[450,430,470,440,460,455,445,450,430,470,440,460,455,445];
t('readiness: low HRV against the lifter\'s own week',()=>{
  const {api:B}=boot(), d='2026-12-06';
  readyWeek(B,HW,SW,d,{hrv:44,sleep:{total:450}});
  let r=B.dayReady(d);
  is([r.bad,r.hrv.low,r.hrv.mean,r.hrv.n,r.sleep.low],[true,true,52,14,false]);
  readyWeek(B,HW,SW,d,{hrv:51,sleep:{total:450}});
  is(B.dayReady(d).bad,false,'51 ms called low');
});
t('readiness: short sleep needs both — under 7 h and under the lifter\'s own usual',()=>{
  const {api:B}=boot(), d='2026-12-06';
  readyWeek(B,HW,SW,d,{hrv:53,sleep:{total:400}});
  is([B.dayReady(d).bad,B.dayReady(d).sleep.mean],[true,450]);
  readyWeek(B,HW,SW,d,{hrv:53,sleep:{total:425}});
  is(B.dayReady(d).bad,false,'425 min (7 h 5) called short');
  readyWeek(B,HW,[390,380,400,385,395,390,388,390,380,400,385,395,390,388],d,{hrv:53,sleep:{total:385}});
  is(B.dayReady(d).bad,false,'a 6.5 h sleeper at 6 h 25 was called short against their own usual');
});
t('readiness: silent with under 14 nights of history or without last night; an old stored off changes nothing',()=>{
  const {api:B}=boot(), d='2026-12-06';
  readyWeek(B,HW.slice(0,13),SW.slice(0,13),d,{hrv:30,sleep:{total:200}});
  is([B.dayReady(d).bad,B.dayReady(d).hrv,B.dayReady(d).sleep],[false,null,null],'thirteen nights were read as a usual');
  readyWeek(B,HW,SW,d,{});
  is(B.dayReady(d).bad,false,'no reading last night, yet a hint');
  readyWeek(B,HW,SW,d,{hrv:44});
  B.ST.learn.on=false;is(B.dayReady(d).bad,true,'44 against 48–56 (low, see above) was silenced by an old off');
  B.ST.daily=null;is(B.dayReady(d).bad,false,'no daily data threw or hinted');
});
t('readiness: the target keeps its weight and loses one rep; a single and a good day are untouched',()=>{
  const {api:B}=boot(), d='2026-12-06';
  readyWeek(B,HW,SW,d,{hrv:44,sleep:{total:450}});
  const r=B.dayReady(d), tg={w:80,reps:8,rir:2,k:'add'};
  const a=B.readyAdjust(tg,r);
  is([a.w,a.reps,a.rir,a.k],[80,7,3,'add']);ok(a.ready===r,'the reason did not travel with the target');
  is(tg.reps,8,'the original target was changed');
  is(B.readyAdjust({w:140,reps:1,rir:1},r),{w:140,reps:1,rir:1});
  is(B.readyAdjust(tg,{bad:false}),tg);is(B.readyAdjust(null,r),null);
});

t('readiness through the Garmin importer: export-format rows in, the same verdict out',()=>{
  const {api:B}=boot();
  const src=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','garmin-format','week-bad-night.json'),'utf8'));
  B.ST.daily=B.garminDays(src);
  is(Object.keys(B.ST.daily).length,8,'the importer did not read eight days');
  /* deep + light + rem: the importer leaves awake time out of the total */
  is([B.ST.daily['2026-12-06'].sleep.total,B.ST.daily['2026-12-06'].hrv],[400,44]);
  /* Eight nights are under the 14 the rule needs for a usual: the hint stays silent
     (it read a 7-night week as a norm before 15 Dec). */
  const r=B.dayReady('2026-12-06');
  is([r.bad,r.hrv,r.sleep],[false,null,null],'eight nights were read as a usual');
});

/* ---------- rest between sessions: the soreness check-in ---------- */
function restPlan(B){
  const id=n=>B.CAT.find(e=>e.name===n).id;
  const m=B.newMeso({name:'Rest',weeks:4,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3}]},{name:'B',slots:[{exId:id('Lat Pulldown'),sets:3}]}]});
  B.activateMeso(m);return{m,id};
}
t('the check-in: what is not an answer is refused, and the newest answer for a day is the one read',()=>{
  const {api:B}=boot(), {m}=restPlan(B);
  const bad=[null,{},{mesoId:'nope',week:1,day:0,ok:true},{mesoId:m.id,week:1,day:5,ok:true},{mesoId:m.id,week:0,day:0,ok:true},
    {mesoId:m.id,week:1,day:0,ok:true,sore:{chest:1}},{mesoId:m.id,week:1,day:0,ok:false},{mesoId:m.id,week:1,day:0,ok:false,sore:{chest:3}},
    {mesoId:m.id,week:1,day:0,ok:false,sore:{wings:1}},{mesoId:m.id,week:1,day:0,ok:true,strength:2}];
  bad.forEach((o,i)=>is(B.soreCheck(o),false,'case '+i));
  is((B.ST.soreLog||[]).length,0,'a refused answer was stored');
  const a=B.soreCheck({mesoId:m.id,week:1,day:0,ok:false,sore:{chest:2},strength:-1});
  ok(a&&a.id&&typeof a.at==='number');
  const b=B.soreCheck({mesoId:m.id,week:1,day:0,ok:true,strength:0});
  ok(b.at>a.at,'the second answer is not newer');
  is(B.soreLogRead().map(r=>[r.id,r.ok,r.sore,r.strength]),[[b.id,true,{},0]],'the read did not take the newest answer for the day');
});
t('the check-in on another device: both answers travel, and the newer one is read',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const keyFn=new Function(src.slice(src.indexOf('function syncKey'),src.indexOf('}',src.indexOf('function syncKey'))+1)+';return syncKey')();
  const merge=new Function('syncKey',src.slice(src.indexOf('const syncAt='),src.indexOf('/* One active mesocycle'))+';return syncMerge')(keyFn);
  const r1={id:'c1',date:'2026-12-01',at:100,mesoId:'m',week:1,day:0,ok:false,sore:{chest:2},strength:-1};
  const r2={id:'c2',date:'2026-12-01',at:200,mesoId:'m',week:1,day:0,ok:true,sore:{},strength:0};
  const {api:B}=boot();
  [merge({soreLog:[r1]},{soreLog:[r2]}),merge({soreLog:[r2]},{soreLog:[r1]})].forEach(x=>{
    is(x.soreLog.length,2,'an answer was lost in the merge');
    B.ST.soreLog=x.soreLog;
    is(B.soreLogRead().map(r=>r.id),['c2'],'the older "still sore" was read over the newer "all fine"');
  });
});
/* Sessions and answers at known moments: a chest session ending 18:00 on
   1 March; a check-in before day A at 10:00 on 3 March is 40 h later, one
   before day A at 12:00 on 5 March is 90 h after a session ending 18:00 on
   1 March... each pair below is built to an hour count worked out by hand. */
function restHistory(B,m,id,pairs){
  let n=0;
  pairs.forEach(([gapH,sore])=>{
    const t0=Date.UTC(2026,0,1)+n*14*86400000; n++;
    const d=new Date(t0).toISOString().slice(0,10);
    B.ST.sessions.push({id:'r'+n,date:d,started:t0-3600000,ended:t0,mesoId:m.id,week:1,dayIdx:0,entries:[{exId:id('Dumbbell Bench Press'),sets:[S(30,10,2)]}]});
    B.ST.soreLog=B.ST.soreLog||[];
    B.ST.soreLog.push({id:'k'+n,date:d,at:t0+gapH*3600000,mesoId:m.id,week:1,day:0,ok:!sore,sore:sore?{chest:1}:{},strength:null});
  });
}
t('soreness pairs: the hours since the muscle was last trained, and whether it was sore',()=>{
  const {api:B}=boot(), {m,id}=restPlan(B);
  restHistory(B,m,id,[[40,true],[90,false]]);
  is(B.sorePairs('chest').map(p=>[Math.round(p.gapH),p.drop]),[[40,true],[90,false]]);
  is(B.sorePairs('back'),[],'day A does not train back, and back was not named');
});
t('rest: 48 h by default; 72 h when soreness clearly says so; never shorter; an old stored off changes nothing',()=>{
  const {api:B}=boot(), {m,id}=restPlan(B);
  is(B.muscleRestInfo('chest'),Object.assign(B.muscleRestInfo('chest'),{h:48,why:'rp'}));
  /* 8 of 10 sore after 40 h, 1 of 12 after 90 h: Wilson 0.49–0.94 against
     0.015–0.35 (the hand numbers above) — clearly apart. */
  const p=[];for(let i=0;i<10;i++)p.push([40,i<8]);for(let i=0;i<12;i++)p.push([90,i<1]);
  restHistory(B,m,id,p);
  const r=B.muscleRestInfo('chest');
  is([r.h,r.why,r.sore.short.d,r.sore.short.n,r.sore.long.d,r.sore.long.n],[72,'sore',8,10,1,12]);
  is(B.muscleRestH('chest'),72);is(B.muscleRestH('back'),48);
  is(B.learnRecoveryAll().map(x=>x.k),['chest']);
  B.ST.learn.on=false;is(B.muscleRestH('chest'),72,'an old off shortened the rest back to 48');is(B.learnRecoveryAll().map(x=>x.k),['chest']);
});
t('the week reads the learned rest: chest trained 60 h ago is still recovering, back is not',()=>{
  const {api:B}=boot(), {m,id}=restPlan(B);
  const p=[];for(let i=0;i<10;i++)p.push([40,i<8]);for(let i=0;i<12;i++)p.push([90,i<1]);
  restHistory(B,m,id,p);
  const now=Date.UTC(2027,5,1,12), at=now-60*3600000;
  B.ST.sessions.push({id:'last',date:'2027-05-29',ended:at,mesoId:m.id,week:2,dayIdx:0,entries:[
    {exId:id('Dumbbell Bench Press'),sets:[S(30,10,2)]},{exId:id('Lat Pulldown'),sets:[S(60,10,2)]}]});
  const rec=B.recentMuscles(now);
  is([!!rec.chest,!!rec.back],[true,false],'60 h is past 48 for back but inside the learned 72 for chest');
  B.ST.learn.on=false;is(!!B.recentMuscles(now).chest,true,'an old off let chest train at 60 h');
});
t('rest: the opposite finding (sorer after MORE rest) never shortens it',()=>{
  const {api:B}=boot(), {m,id}=restPlan(B);
  const p=[];for(let i=0;i<10;i++)p.push([40,false]);for(let i=0;i<12;i++)p.push([90,i<11]);
  restHistory(B,m,id,p);
  is(B.muscleRestH('chest'),48);
});
t('rest on Ivan\'s real history: 48 h for every muscle',()=>{
  const {api:R}=boot();
  const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
  R.importCommit([R.importInspect('workouts.csv',csv)],{});
  ok(Object.keys(R.MUS).every(k=>R.muscleRestH(k)===48),'nine workouts lengthened a rest');
});

/* ---------- decisions on every sync path ---------- */
function decSync(){
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const line=re=>{const m=src.match(re);if(!m)throw new Error('sync.js changed: '+re);return m[0]};
  const body=line(/^const syncRec=.*$/m)+'\n'+line(/^const syncAt=.*$/m)+'\n'+line(/^const syncPath=.*$/m)+'\n'+line(/^const syncCycHere=.*$/m)+'\n'+line(/^let SYNCTAB=.*$/m)+'\n'+line(/^const syncFirst=.*$/m)+'\n'+line(/^const syncGearHere=.*$/m)+'\n'+
    src.slice(src.indexOf('const SYNC_DECISIONS='),src.indexOf('/* ---------- what was deleted'));
  const cl={rev:1};
  return new Function('CL',body+';return{syncRemember,syncGuardPush,syncKeepDecisions,syncDecPaths}')(()=>cl);
}
t('an answer to a learned proposal and hand landmarks are decisions on every sync path, not only on a merge',()=>{
  const S=decSync();
  const mine={learn:{on:true,dec:{'mrv:chest:gain':{choice:'reset',from:18,at:300}}},profile:{lmSet:{biceps:{off:true,at:300}}}};
  const older={learn:{on:true,dec:{'mrv:chest:gain':{choice:'accept',v:18,from:20,at:100}}},profile:{lmSet:{biceps:{mev:8,mav:14,mrv:18,at:100}}}};
  /* an older copy arriving does not undo what was decided here */
  const kept=S.syncKeepDecisions(JSON.parse(JSON.stringify(older)),mine);
  is(kept.learn.dec['mrv:chest:gain'].choice,'reset','an older "accept" arriving undid a reset made here');
  is(kept.profile.lmSet.biceps,{off:true,at:300},'older hand numbers came back over a reset');
  /* a newer decision from elsewhere is taken */
  const newer={learn:{on:true,dec:{'mrv:chest:gain':{choice:'accept',v:18,at:900}}},profile:{lmSet:{}}};
  is(S.syncKeepDecisions(JSON.parse(JSON.stringify(newer)),mine).learn.dec['mrv:chest:gain'].at,900);
  /* and a state that went backwards is never pushed */
  S.syncRemember(mine);
  const sent=S.syncGuardPush(JSON.parse(JSON.stringify(older)));
  is([sent.learn.dec['mrv:chest:gain'].choice,sent.profile.lmSet.biceps.off],['reset',true],'a backwards state was sent to the account');
  is(S.syncDecPaths(['food','phase'],[mine]),[['food','phase']],'a fixed path stays as it is');
});

/* ---------- migration ---------- */
t('an MRV found before December 2026 whose block is gone becomes a break, and is asked about',()=>{
  const {api:B}=boot();
  /* noteMRV wrote {mrv: volume − 1}: a block that broke at 19 sets left 18. */
  B.ST.profile.lm={chest:{mrv:18,date:'2026-10-01',meso:'Old block',goal:'bulk'},back:{mrv:20,meso:'Old block',goal:'cut'}};
  const r=B.learnMRV('chest');
  is(r.obs.map(o=>[o.kind,o.v,o.w,o.legacy,o.name]),[['break',19,1,true,'Old block']]);
  is(r.propose,Math.max(A.lrnMRV(T('chest'),r.obs,20,false).med,18,16),'one step down from the table, as for any break');
  is(B.learnMRV('back').n,0,'a ceiling found on a cut does not reach a gaining block');
  is(B.lm('chest').mrv,20,'and it is not imposed until accepted');
});
t('an old MRV whose block still exists is not counted twice',()=>{
  const {api:B}=boot();
  const k=brokenBlock(B,'Block 1','bulk');
  B.ST.profile.lm={chest:{mrv:k.m.mus.chest.mrv-1,meso:'Block 1',goal:'bulk'}};
  is(B.learnMRV('chest').obs.filter(o=>o.kind==='break').length,1);
});
t('hand landmarks saved before they carried a time are stamped once as the oldest decision',()=>{
  const {api:B}=boot();
  B.ST.profile.lmSet={chest:{mev:8,mav:15,mrv:19,date:'2026-11-01'},back:{off:true,at:5}};
  is(B.normalizeLandmarks(),true);
  is(B.ST.profile.lmSet.chest.at,0);is(B.ST.profile.lmSet.back.at,5,'a stamped record is left alone');
  is(B.normalizeLandmarks(),false,'the second run changes nothing');
  B.ST.profile.lmSet=null;is(B.normalizeLandmarks(),false,'no record, no throw');
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const merge=new Function('syncKey',src.slice(src.indexOf('const syncAt='),src.indexOf('/* One active mesocycle'))+';return syncMerge')(x=>JSON.stringify(x));
  const oldCopy={chest:{mev:8,mav:15,mrv:19,at:0}}, newer={chest:{off:true,at:1733500000000}};
  is(merge(oldCopy,newer).chest,newer.chest,'a decision made since wins over the stamped old one');
  is(merge(newer,oldCopy).chest,newer.chest);
});
t('boot and sync both run the landmark and learning clean-up where state arrives',()=>{
  const app=fs.readFileSync(path.join(ROOT,'app.js'),'utf8'), sync=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const arrive=sync.slice(sync.indexOf('function syncApply'));
  ok(/normalizeLandmarks\(\)/.test(app),'boot does not stamp old hand landmarks');
  ok(/normalizeLandmarks\(\)/.test(arrive),'a state arriving from another device is not stamped');
  ok(/if\(normalizeLearn\(\)\)save\(\)/.test(app),'boot does not write an old off back as on through save()');
  ok(/normalizeLearn\(\)/.test(arrive),'an off arriving from an older app version is not written back as on');
});
t('no switch and no "learning off" branch is left anywhere in the app',()=>{
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.(js|html)$/.test(e.name)?[path.join(d,e.name)]:[]);
  const bad=/learnOn\b|setLearnOn|setLearnSw|\bL\.on\s*[!=]==\s*false|learn\.on\s*[!=]==\s*false|learn\.learning'|learnOff/;
  const hits=walk(path.join(ROOT,'..')).filter(f=>bad.test(fs.readFileSync(f,'utf8'))).map(f=>path.relative(ROOT,f));
  is(hits,[],'files still switch learning off');
});
t('learn.on stays a tracked field, so the true written back here outranks an older false',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const i=src.indexOf('const SYNC_FIELDS='), j=src.indexOf('let SYNCBASE');
  const flat=new Function('syncRec',src.slice(i,j)+';return syncFlat')(x=>!!x&&typeof x==='object'&&!Array.isArray(x));
  const f=flat({learn:{on:false,dec:{'mrv:chest:gain':{choice:'accept',v:18,at:1}}}});
  is(f['learn.on'],false,'learn.on is not tracked, so an older device\'s off could come back over the true');
  ok(!('learn.dec' in f),'decisions are stamped records and travel by the ordinary merge');
});

/* ---------- the store and sync ---------- */
t('hand landmarks: back to the table is written as a value with a time, never deleted',()=>{
  const {api:B}=boot();
  B.lmSave('chest',{mev:8,mav:15,mrv:19});
  const a=B.ST.profile.lmSet.chest; ok(typeof a.at==='number');
  B.lmReset('chest');
  ok('chest' in B.ST.profile.lmSet,'reset deleted the record: another device would hand the old numbers back');
  is(B.ST.profile.lmSet.chest.off,true);is(B.lm('chest').mrv,20);
  B.lmSave('chest',{mev:6,mav:16,mrv:20});
  is(B.ST.profile.lmSet.chest.off,true,'saving the table values is going back to the table');
});
t('hand landmarks against an accepted learned MRV: the table is a real choice, the learned numbers are the default',()=>{
  const {api:B}=boot();
  B.ST.learn={on:true,dec:{'mrv:chest:gain':{choice:'accept',v:18,n:1,from:20,at:1}}};
  is([B.lmDefault('chest').mrv,B.lmDefault('chest').mav,B.lmDefault('chest').learned],[18,16,1]);
  ok(B.lmSave('chest',{mev:6,mav:16,mrv:20}));
  is([B.lm('chest').mrv,B.lm('chest').set],[20,1],'choosing RP\'s 20 over the learned 18 was thrown away as "the default"');
  ok(B.lmSave('chest',{mev:6,mav:16,mrv:18}));
  is([B.ST.profile.lmSet.chest.off,B.lm('chest').mrv,B.lm('chest').learned],[true,18,1],'the learned numbers saved as hand numbers');
});
t('sync: the newer answer wins whole, for learning and for hand landmarks',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const i=src.indexOf('const syncAt='), j=src.indexOf('/* One active mesocycle');
  const merge=new Function('syncKey',src.slice(i,j)+';return syncMerge')(x=>JSON.stringify(x));
  const older={learn:{on:true,dec:{'mrv:chest:gain':{choice:'accept',v:22,n:1,from:24,at:100}}},
               profile:{lmSet:{chest:{mev:8,mav:15,mrv:19,at:100}}}};
  const newer={learn:{on:true,dec:{'mrv:chest:gain':{choice:'reset',n:1,from:22,at:200}}},
               profile:{lmSet:{chest:{off:true,at:200}}}};
  [merge(older,newer),merge(newer,older)].forEach((m,x)=>{
    is(m.learn.dec['mrv:chest:gain'],newer.learn.dec['mrv:chest:gain'],'learn, order '+x);
    is(m.profile.lmSet.chest,{off:true,at:200},'lmSet, order '+x+' — no MEV from one device joined to the other');
  });
});
t('a device whose only answer is a learning decision is not an empty device',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const i=src.indexOf('function syncEmpty'), j=src.indexOf('/* ---------- the two directions');
  const empty=new Function(src.slice(i,j)+';return syncEmpty')();
  ok(empty({profile:{},food:{},water:{},learn:{on:true,dec:{}}}));
  ok(!empty({profile:{},food:{},water:{},learn:{on:true,dec:{'mrv:chest:gain':{choice:'reject',at:1}}}}),
    'a fresh sign-in would copy the account over a declined proposal');
});

Promise.all(LATER).then(()=>{
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
});
