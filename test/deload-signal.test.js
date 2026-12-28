/* OVERHUMAN — the deload signal (B4, Task P3): strength held lower AND
   recovery worse → deload for systemic fatigue

   Spec: docs/brain-spec.md section 3. Every expected value is worked out by
   hand in the comment beside it, or by the independent Python below (run on
   the Garmin fixture) — never read off the code.

   The set rule is the engine's (meso.js): margin = reps + RIR − repsAt,
   repsAt(w0, r0, w1) = (30 + r0)·w0/w1 − 30 (Epley, inverted); a set is down
   when margin ≤ −1. Outside a plan an unrated set takes RIR 2.
   In these tests a "normal" exposure is 3 × 100 kg × 8 at RIR 2, a "down"
   one 3 × 100 × 5 at RIR 2: against a normal one 5 + 2 − 8 = −1 → down; a
   normal one against a normal one 8 + 2 − 8 = +2 → not down.

     node test/deload-signal.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/recovery.js',
  'domain/week-flow.js','domain/soreness.js','domain/thresholds.js','domain/train-load.js',
  'domain/deload.js','domain/deload-signal.js','domain/learn.js','domain/learn-obs.js','domain/muscle-rest.js','domain/day-ready.js'];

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
  return ctx.__api;
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,tol,label){if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot();
const D='2026-06-15', NOW=new Date(D+'T18:00:00').getTime();
const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});
/* the first n barbell/machine movements of the catalogue that load the body
   as logged (no bodyweight share), so 100 kg is 100 kg */
const LIFTS=A.CAT.filter(e=>!e.custom&&['barbell','machine','cable','smith'].indexOf(e.eq)>=0&&e.t).slice(0,12).map(e=>e.id);
const NORMAL=[[100,8,2],[100,8,2],[100,8,2]], DOWN=[[100,5,2],[100,5,2],[100,5,2]];
function fresh(){A.ST=A.blank();A.ST.sessions=[];A.ST.mesos=[];A.ST.activities=[];A.ST.daily={};A.ST.soreLog=[];A.ST.learn={on:true,dec:{}};return A.ST}
let sid=0;
/* One imported session on day `day` (by name), `ago` days before D, with
   each movement's rows. */
function sess(ago,day,rows){
  const s={id:'s'+(++sid),date:A.addDays(D,-ago),dayName:day,
    entries:Object.keys(rows).map(ex=>({exId:ex,sets:rows[ex].map(r=>S(r[0],r[1],r[2]))}))};
  A.ST.sessions.push(s);return s;
}
/* n movements on day A, weekly at 21, 14, 7, 0 days ago: two normal, then
   for the first `held` of them two down. */
function history(n,held){
  [21,14,7,0].forEach((ago,i)=>{
    const rows={};
    LIFTS.slice(0,n).forEach((ex,j)=>{rows[ex]=(i>=2&&j<held)?DOWN:NORMAL});
    sess(ago,'A',rows);
  });
}

/* ---------- S: strength ---------- */
t('120 × 6 at RIR 0, then 100 × 8 at RIR 3: expected 13.2 reps, margin −2.2 → down',()=>{
  /* repsAt = 36 · 120 / 100 − 30 = 13.2; margin = 8 + 3 − 13.2 = −2.2 ≤ −1 */
  near(A.repsAt(120,6,100),13.2,1e-9);
  is(A.perfOfSet(S(120,6,0),S(100,8,3),2),3);
  is(A.perfOfSet(S(100,8,2),S(100,8,2),2),1,'a repeat is not a drop');
  is(A.perfOfSet(S(100,8,2),S(100,5,2),2),3,'the fixture\'s "down"');
});
t('one exposure down is not held; two in a row are',()=>{
  fresh();
  [21,14,7].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map((ex,j)=>[ex,i===2&&j===0?DOWN:NORMAL]))));
  let h=A.strengthHeld(D);
  is([h.K,h.down.length],[4,0],'one down');
  sess(0,'A',Object.fromEntries(LIFTS.slice(0,4).map((ex,j)=>[ex,j===0?DOWN:NORMAL])));
  h=A.strengthHeld(D);
  is(h.down.map(x=>x.exId),[LIFTS[0]]);
  is(h.down[0].ref,{date:A.addDays(D,-14)},'the reference is the last exposure that was not down');
  is(h.down[0].last,[{date:A.addDays(D,-7),drops:3,n:3},{date:D,drops:3,n:3}]);
});
t('a normal exposure in between resets it: down, normal, down is not held',()=>{
  fresh();
  [28,21,14,7,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map((ex,j)=>[ex,j===0&&(i===2||i===4)?DOWN:NORMAL]))));
  is(A.strengthHeld(D).down,[]);
});
t('half the sets is enough, fewer is not: 2 of 3 down holds, 1 of 3 does not',()=>{
  fresh();
  const two=[[100,5,2],[100,5,2],[100,8,2]], one=[[100,5,2],[100,8,2],[100,8,2]];
  [21,14,7,0].forEach((ago,i)=>sess(ago,'A',{[LIFTS[0]]:i>=2?two:NORMAL,[LIFTS[1]]:i>=2?one:NORMAL,[LIFTS[2]]:NORMAL,[LIFTS[3]]:NORMAL}));
  is(A.strengthHeld(D).down.map(x=>x.exId),[LIFTS[0]]);
});
t('a different plan day is never compared: the light day stays its own baseline',()=>{
  fresh();
  /* day A heavy, day B light (100 × 5) for the same movements: compared with
     A, B would be down every time; compared with itself it never is */
  [21,14,7,0].forEach(ago=>{
    sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map(ex=>[ex,NORMAL])));
    sess(ago,'B',Object.fromEntries(LIFTS.slice(0,4).map(ex=>[ex,DOWN])));
  });
  const h=A.strengthHeld(D);
  is([h.K,h.down.length],[4,0],'K counts movements, not movement × day');
});
t('key movements: fewer than 4 → null; three exposures in 42 days, the last within 14',()=>{
  fresh();history(3,3);
  is(A.strengthHeld(D),null,'K = 3');
  fresh();
  [35,28,21].forEach(ago=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,5).map(ex=>[ex,NORMAL]))));
  is(A.strengthHeld(D),null,'last exposure 21 days ago');
  fresh();
  [14,0].forEach(ago=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,5).map(ex=>[ex,NORMAL]))));
  is(A.strengthHeld(D),null,'only one earlier exposure');
});
t('a reference older than 28 days is no reference',()=>{
  /* normal 27 days ago, down at 9 and 0: the down at 0 is 27 days after its
     reference → held. Normal 29 days ago instead: the down at 0 has no
     reference within 28 days (the one at 9 is down, not a reference) → not held */
  fresh();
  [27,9,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map(ex=>[ex,i===0?NORMAL:DOWN]))));
  is(A.strengthHeld(D).down.length,4,'reference 27 days back');
  fresh();
  [29,9,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map(ex=>[ex,i===0?NORMAL:DOWN]))));
  is(A.strengthHeld(D).down.length,0,'a reference 29 days back');
});
t('a recovery entry and a deload week are never compared',()=>{
  fresh();history(4,4);
  A.ST.sessions.forEach((s,i)=>{if(i>=2)s.entries.forEach(en=>{en.rec=true})});
  is(A.strengthHeld(D),null,'recovery entries counted');
  /* the block's deload week (week 5 of a 4-week block), easy on purpose */
  fresh();
  const m=A.newMeso({name:'Old',weeks:4,goal:'bulk',days:[{name:'A',slots:[{exId:LIFTS[0],sets:3}]}]});A.ST.mesos.push(m);
  [[28,3],[21,4],[7,5],[0,5]].forEach(([ago,w],i)=>{const s=sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map(ex=>[ex,i>=2?DOWN:NORMAL])));
    Object.assign(s,{mesoId:m.id,week:w,dayIdx:0})});
  is(A.strengthHeld(D),null,'the deload week was compared');
});
t('a warm-up block is not a movement: it never makes a key movement',()=>{
  fresh();
  const wu=A.CAT.find(e=>e.name==='Warm Up').id;
  [21,14,7,0].forEach(ago=>{const s=sess(ago,'A',Object.fromEntries(LIFTS.slice(0,3).map(ex=>[ex,NORMAL])));
    s.entries.push({exId:wu,sets:[{w:'',reps:'',sec:300,done:true,warm:false}]})});
  ok(A.workSets(A.ST.sessions[0].entries[3]).length>0,'fixture: the timed block is a work set to the logger');
  is(A.strengthHeld(D),null,'3 lifts + a warm-up counted as 4 key movements');
});
t('exactly half the sets down is down: 2 of 4',()=>{
  fresh();
  const four=[[100,8,2],[100,8,2],[100,8,2],[100,8,2]], half=[[100,5,2],[100,5,2],[100,8,2],[100,8,2]];
  [21,14,7,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,4).map((ex,j)=>[ex,j===0?(i>=2?half:four):NORMAL]))));
  is(A.strengthHeld(D).down.map(x=>[x.exId,x.last[1].drops,x.last[1].n]),[[LIFTS[0],2,4]]);
});

/* ---------- R: recovery ---------- */
/* 28 base days alternating mean ± d: sample SD = d·√(28/27). */
const SDF=Math.sqrt(28/27);
function daily(k,base,d,week,nights,baseDays){
  const put=(date,v)=>{const x=A.ST.daily[date]=A.ST.daily[date]||{};if(k==='sleep')x.sleep={total:v};else x[k]=v};
  for(let i=0;i<(baseDays==null?28:baseDays);i++)put(A.addDays(D,-7-i),base(i%2?1:-1));
  for(let i=0;i<(nights==null?7:nights);i++)put(A.addDays(D,-i),week);
}
const ks=r=>r.worse.map(x=>x.k).sort();
t('HRV (log): 0.6 SD under the base is worse, 0.4 SD is not',()=>{
  const sd=0.1*SDF;
  fresh();daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(4-0.6*sd));
  let r=A.recoveryWeek(D);is([r.avail,ks(r)],[1,['hrv']]);
  near(r.worse[0].z,-0.6,1e-9);near(r.worse[0].base,Math.exp(4),1e-9);near(r.worse[0].week,Math.exp(4-0.6*sd),1e-9);
  fresh();daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(4-0.4*sd));
  is(ks(A.recoveryWeek(D)),[]);
});
t('sleep 0.6 SD under: worse at 6 h 22, not at 7 h 12 (≥ 7 h)',()=>{
  /* base 400 ± 30 → SD 30.55, week 400 − 18.33 = 381.7 min; base 450 ± 30 → week 431.7 */
  fresh();daily('sleep',s=>400+30*s,0,400-0.6*30*SDF);
  is(ks(A.recoveryWeek(D)),['sleep']);
  fresh();daily('sleep',s=>450+30*s,0,450-0.6*30*SDF);
  is(ks(A.recoveryWeek(D)),[]);
});
t('resting HR +0.6 SD: worse at +2.4 beats, not at +0.6 beats',()=>{
  fresh();daily('rhr',s=>50+4*s,0,50+0.6*4*SDF);
  is(ks(A.recoveryWeek(D)),['rhr']);
  fresh();daily('rhr',s=>50+1*s,0,50+0.6*1*SDF);
  is(ks(A.recoveryWeek(D)),[]);
});
t('fewer than 4 nights in the week or 14 days in the base: that metric is unavailable',()=>{
  fresh();daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(3),3);
  is(A.recoveryWeek(D),{avail:0,worse:[]});
  fresh();daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(3),4,13);
  is(A.recoveryWeek(D),{avail:0,worse:[]});
  fresh();daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(3),4,14);
  is(A.recoveryWeek(D).avail,1);
});

/* ---------- the rule ---------- */
function block(week,weeks,slots){
  const m=A.newMeso({name:'B',weeks:weeks||5,goal:'bulk',days:[{name:'A',slots:slots||[{exId:LIFTS[0],sets:3}]}]});
  A.activateMeso(m);
  m.closed={};for(let w=1;w<week;w++)m.closed[w]=1;
  return m;
}
const worse2=()=>{const sd=0.1*SDF;daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(4-0.6*sd));daily('rhr',s=>50+4*s,0,50+0.6*4*SDF);daily('sleep',s=>450+30*s,0,450)};
const worse1=()=>{const sd=0.1*SDF;daily('hrv',s=>Math.exp(4+0.1*s),0,Math.exp(4-0.6*sd));daily('rhr',s=>50+1*s,0,50);daily('sleep',s=>450+30*s,0,450)};
t('3 held of 9 key movements and 2 metrics worse → the signal; with 1 metric worse → null',()=>{
  fresh();history(9,3);worse2();
  const m=block(3);is(A.mesoWeek(m),3);
  const sg=A.deloadSignal(m,NOW);
  ok(sg,'no signal');
  is([sg.strength.K,sg.strength.down.length,sg.strict,sg.recovery.src,sg.week],[9,3,false,'watch',3]);
  is(sg.recovery.week.worse.map(x=>x.k).sort(),['hrv','rhr']);
  fresh();history(9,3);worse1();
  is(A.deloadSignal(block(3),NOW),null);
});
t('2 held of 9 with recovery worse → null (fewer than 3); 3 of 10 → null (under a third)',()=>{
  fresh();history(9,2);worse2();is(A.deloadSignal(block(3),NOW),null);
  fresh();history(10,3);worse2();is(A.deloadSignal(block(3),NOW),null);
});
t('no recovery data at all: by strength only, stricter — 4 of 8 → strict, 3 of 8 → null',()=>{
  fresh();history(8,4);
  const sg=A.deloadSignal(block(3),NOW);
  ok(sg,'no signal');is([sg.strict,sg.recovery.src],[true,null]);
  fresh();history(8,3);is(A.deloadSignal(block(3),NOW),null);
});
t('no watch: the week\'s check-ins decide — 2 of 3 "sore/weaker" is worse, 1 of 3 is not',()=>{
  const ans=(bad)=>{[2,1,0].forEach((ago,i)=>A.ST.soreLog.push({id:'c'+i,date:A.addDays(D,-ago),at:NOW-ago*864e5-i,mesoId:'x',week:3,day:i,
    ok:i>=bad,sore:i<bad?{chest:1}:{},strength:0}))};
  fresh();history(9,3);ans(2);
  const sg=A.deloadSignal(block(3),NOW);ok(sg,'no signal');is([sg.strict,sg.recovery.src],[false,'self']);
  fresh();history(9,3);ans(1);
  is(A.deloadSignal(block(3),NOW),null,'1 of 3 called recovery worse');
});
t('silent: weeks 1–2, the last accumulation week, a deload week, a block already deloading',()=>{
  [[1,5],[2,5],[5,5],[6,5]].forEach(([w,ws])=>{fresh();history(9,3);worse2();is(A.deloadSignal(block(w,ws),NOW),null,'week '+w+' of '+ws)});
  fresh();history(9,3);worse2();
  const m=block(3);m.ended={planned:5,week:2,at:1,date:D,undone:false};
  is(A.deloadSignal(m,NOW),null,'ended');
});
t('silent for 14 days after a deload week was trained or after a break of 10 days',()=>{
  fresh();history(9,3);worse2();
  const old=A.newMeso({name:'Old',weeks:4,goal:'bulk',days:[{name:'A',slots:[{exId:LIFTS[0],sets:3}]}]});
  A.ST.mesos.push(old);
  A.ST.sessions.push({id:'dl',date:A.addDays(D,-10),mesoId:old.id,week:5,dayIdx:0,entries:[]});
  const m=block(3);
  is(A.deloadSignal(m,NOW),null,'deload 10 days ago');
  A.ST.sessions.find(s=>s.id==='dl').date=A.addDays(D,-15);
  ok(A.deloadSignal(m,NOW),'a deload 15 days ago still silences');
  fresh();
  /* exposures at 40, 33, 22 (gap 11 days), 15, 7, 0 — the break ended 22 days ago: not silent;
     at 31, 24, 12 (gap 12), 7, 0 — the break ended 12 days ago: silent */
  [40,33,22,15,7,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,9).map((ex,j)=>[ex,i>=4&&j<3?DOWN:NORMAL]))));
  worse2();ok(A.deloadSignal(block(3),NOW),'a break that ended 22 days ago');
  fresh();
  [31,24,12,7,0].forEach((ago,i)=>sess(ago,'A',Object.fromEntries(LIFTS.slice(0,9).map((ex,j)=>[ex,i>=3&&j<3?DOWN:NORMAL]))));
  worse2();is(A.deloadSignal(block(3),NOW),null,'a break that ended 12 days ago');
});
t('"Not now" is a decision with at: silent until one more movement is held lower',()=>{
  fresh();history(9,3);worse2();
  const m=block(3);
  ok(A.deloadDecline(m,NOW));
  const d=A.ST.learn.dec['deload:'+m.id+':3'];
  is([d.choice,d.down],['reject',3]);ok(typeof d.at==='number');
  is(A.deloadSignal(m,NOW),null,'declined, nothing new');
  /* a fourth movement goes down twice in a row */
  A.ST.sessions.slice(-2).forEach(s=>{s.entries[3].sets=DOWN.map(r=>S(r[0],r[1],r[2]))});
  is(A.deloadSignal(m,NOW).strength.down.length,4,'a new drop did not bring it back');
  is(A.deloadDecline(block(1),NOW),false,'declined with no signal');
});
t('the "Not now" travels: decisions on every sync path, the newer one wins a merge',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','sync.js'),'utf8');
  const line=re=>{const m=src.match(re);if(!m)throw new Error('sync.js changed: '+re);return m[0]};
  const body=line(/^const syncRec=.*$/m)+'\n'+line(/^const syncAt=.*$/m)+'\n'+line(/^const syncPath=.*$/m)+'\n'+line(/^const syncCycHere=.*$/m)+'\n'+line(/^let SYNCTAB=.*$/m)+'\n'+line(/^const syncFirst=.*$/m)+'\n'+
    src.slice(src.indexOf('const SYNC_DECISIONS='),src.indexOf('/* ---------- what was deleted'));
  const S2=new Function('CL',body+';return{syncKeepDecisions}')(()=>({rev:1}));
  const mine={learn:{on:true,dec:{'deload:b:3':{choice:'reject',down:3,at:500}}}};
  const older={learn:{on:true,dec:{}}};
  is(S2.syncKeepDecisions(JSON.parse(JSON.stringify(older)),mine).learn.dec['deload:b:3'],{choice:'reject',down:3,at:500},'a copy without the answer dropped it');
  const keyFn=new Function(src.slice(src.indexOf('function syncKey'),src.indexOf('}',src.indexOf('function syncKey'))+1)+';return syncKey')();
  const merge=new Function('syncKey',src.slice(src.indexOf('const syncAt='),src.indexOf('/* One active mesocycle'))+';return syncMerge')(keyFn);
  const a={learn:{on:true,dec:{'deload:b:3':{choice:'reject',down:3,at:500}}}}, b={learn:{on:true,dec:{'deload:b:3':{choice:'reject',down:4,at:900}}}};
  is(merge(a,b).learn.dec['deload:b:3'].down,4);is(merge(b,a).learn.dec['deload:b:3'].down,4);
});
t('a reading writes nothing',()=>{
  fresh();history(9,3);worse2();const m=block(3);
  const before=JSON.stringify(A.ST);
  A.deloadSignal(m,NOW);A.strengthHeld(D);A.recoveryWeek(D);A.deloadAdvice(m,NOW);
  is(JSON.stringify(A.ST)===before,true);
});

/* ---------- deloadAdvice: the second reason ---------- */
t('deloadAdvice: systemic, with the evidence and the same before/after table; Apply records why; Undo works',()=>{
  fresh();history(9,3);worse2();
  const m=block(3);
  /* week 3 trained once, so the deload replaces week 4 */
  A.ST.sessions.push({id:'w3',date:D,mesoId:m.id,week:3,dayIdx:0,entries:[{exId:LIFTS[0],sets:[S(100,8,2)]}]});
  const a=A.deloadAdvice(m,NOW);
  ok(a,'no advice');
  is([a.why,a.week,a.next,a.atMRV,a.evidence.strength.down.length],['systemic',3,4,[],3]);
  /* one slot of 3 sets: next week as planned vs the deload's half of week 1 */
  is(a.sets.after,Math.max(1,Math.floor(m.days[0].slots[0].ws[0]/2)));   /* half, never more (audit T18) */
  is(a.days[0].rows[0].after.rir,A.DELOAD_RIR);
  ok(A.deloadStart(m,NOW),'Apply refused');
  is([m.ended.why,m.ended.week,m.weeks],['systemic',3,3]);
  is(A.deloadAdvice(m,NOW),null,'advice for a block already deloading');
  ok(A.deloadCanUndo(m)&&A.deloadUndo(m),'Undo refused');
  is([m.weeks,m.ended.undone,m.ended.why],[5,true,'systemic']);
});
t('deloadAdvice for an MRV case is the object it always was, plus why:\'mrv\' (no evidence key)',()=>{
  fresh();
  const id=n=>A.CAT.find(e=>e.name===n).id;
  const m=block(3,5,[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]);
  m.mus={};A.mesoSignals(m).trained.forEach(k=>{m.mus[k]={mrv:10}});
  ok(A.mesoSignals(m).endNow,'fixture: endNow');
  A.ST.sessions.push({id:'w3',date:D,mesoId:m.id,week:3,dayIdx:0,entries:[]});
  const a=A.deloadAdvice(m,NOW);
  is(Object.keys(a),['week','next','planned','atMRV','trained','days','sets','muscles','why']);
  is(a.why,'mrv');
});

/* ---------- a Garmin history (test/fixtures/made/garmin.json) ----------
   Independent check, Python, written apart from this code:

     def val(day,k): v = sleep.total if k=='sleep' else day[k]; ln(v) for hrv; None if not > 0
     week = the 7 days to `date`, base = the 28 before; need ≥ 4 / ≥ 14
     z = (mean(week) − mean(base)) / sample_sd(base)
     hrv z ≤ −0.5 · sleep z ≤ −0.5 and mean < 420 · rhr z ≥ 0.5 and +2 beats

   On 2025-02-14:
     hrv 42.99 ms against 50.71, z −1.38 · rhr 57.43 against 55.04, z +2.23 ·
     sleep not worse (z −0.40 there, above −0.5)
   Over the whole history: 921 days with ≥ 2 metrics available, 27 of them
   with ≥ 2 metrics worse (2.9 %).     */
const F=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8'));
t('a Garmin history: a week of low HRV and a high resting pulse reads as recovery worse, with the numbers',()=>{
  fresh();A.ST.daily=F.days;
  const r=A.recoveryWeek('2025-02-14');
  is([r.avail,ks(r)],[3,['hrv','rhr']]);
  const h=r.worse.find(x=>x.k==='hrv'), p=r.worse.find(x=>x.k==='rhr');
  near(h.week,42.99,0.005);near(h.base,50.71,0.005);near(h.z,-1.38,0.005);
  near(p.week,57.43,0.005);near(p.base,55.04,0.005);near(p.z,2.234,0.005);
});
t('a Garmin history: 27 of 921 days with two metrics worse — R alone comes weeks before strength does, hence S and R',()=>{
  fresh();A.ST.daily=F.days;
  const ds=Object.keys(F.days).sort();
  let n=0,tot=0;
  for(let d=ds[0];d<=ds[ds.length-1];d=A.addDays(d,1)){const r=A.recoveryWeek(d);if(r.avail>=2){tot++;if(r.worse.length>=2)n++}}
  is([n,tot],[27,921]);
});
/* ---------- a full Hevy history (hevy-full.csv) ----------
   Imported through the real importer, next to the Garmin days. */
function real(){
  const B=bootImport();B.ST.sessions=[];B.ST.mesos=[];
  B.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8'));
  B.ST.daily=F.days;return B;
}
function bootImport(){
  const saved=FILES.slice();
  FILES.push('domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js');
  try{return boot()}finally{FILES.length=0;saved.forEach(f=>FILES.push(f))}
}
const R=real();
t('titles as Hevy keeps them: the plan day is its number, a renamed day keeps it, a name seen with a number stands for it',()=>{
  is(R.dlsTitle('D2 / LEAN MESO3 W1 / Lower Strength / RIR 3'),{d:'d2',name:'lower strength'});
  is(R.dlsTitle('W1 / Lower B -20% to weight  / RIR 3'),{d:null,name:'lower b'});
  is(R.dlsTitle('D1 / MESO2 W2 (BASE) / Upper Strength / RIR 2'),{d:'d1',name:'upper strength'});
  const names=R.dlsNameDays(R.ST.sessions);
  is([names['lower a'],names['lower strength'],names['upper volume'],names['leg day']],['d2','d2','d3',undefined]);
  is(R.dlsDayKey({dayName:'W1 / Lower A / 100% weight / RIR 3'},names),'d:d2');
  is(R.dlsDayKey({dayName:'Leg Day'},names),'n:leg day');
});
t('the leg press of 28 Oct 2025 is down — 170 kg two weeks before, then 160 × 9, 8, 8, 8',()=>{
  /* D2 on 14 Oct: 170 × 11, 10, 8, 9; on 28 Oct 160 × 9 (RPE 7), 8 (6.5), 8 (7), 8 (8).
     Set 1: 9 + 3 − (41·170/160 − 30) = 12 − 13.56 = −1.6 → down;
     set 2: 8 + 3.5 − (40·170/160 − 30) = 11.5 − 12.5 = −1 → down;
     set 3: 8 + 3 − (38·170/160 − 30) = 11 − 10.4 = +0.6 → not;
     set 4: 8 + 2 − (39·170/160 − 30) = 10 − 11.4 = −1.4 → down; 3 of 4 → down */
  const by=R.dlsExposures('2025-10-28');
  const sq=Object.values(by).find(x=>x.day==='d:d2'&&R.exById(x.exId).name==='Leg Press');
  const e=sq.list.find(x=>x.s.date==='2025-10-28');
  is([e.ref.s.date,e.drops,e.n,e.down],['2025-10-14',3,4,true]);
});
t('twice in a row cuts the noise of single drops',()=>{
  /* Each day of the year, read as the rule reads it outside a block. The
     private check (claude/brain-spec-2026-12-11.md 3.5) found a single drop
     three times as often as twice in a row: requiring both must
     leave far fewer days with S than a single drop would.
     The file is steadier than a person, so the bad days are put in here: one
     poor week in six (broken nights: 4 reps fewer on every set) and one
     fortnight of illness, 14–27 Jul 2025, with 7 fewer.
     Only the fortnight is a reason to deload. */
  R.ST.sessions.forEach(s=>{const wk=Math.floor((Date.parse(s.date)-Date.parse('2025-05-19'))/(7*864e5));
    const off=s.date>='2025-07-14'&&s.date<='2025-07-27'?7:wk>=0&&wk%6===2?4:0;
    if(off)s.entries.forEach(en=>en.sets.forEach(x=>{if(!x.warm&&x.reps>0)x.reps=Math.max(1,x.reps-off)}))});
  const ds=R.ST.sessions.map(s=>s.date).sort();
  let sDays=0,once=0,both=0;
  for(let d=ds[0];d<=ds[ds.length-1];d=R.addDays(d,1)){
    const h=R.strengthHeld(d);if(!h)continue;
    const n=h.down.length, S=n>=3&&n*3>=h.K;
    if(S){sDays++;if(R.dlsRecovery(d).R===true)both++}
    /* the same day with "once" instead of "twice": exposures whose last one is down */
    const by=R.dlsExposures(d),look=R.addDays(d,-42),seen={};
    Object.values(by).forEach(x=>{const L=x.list.filter(e=>e.s.date>=look);if(L.length>=3&&L[L.length-1].s.date>=R.addDays(d,-14)&&L[L.length-1].down)seen[x.exId]=1});
    const n1=Object.keys(seen).length;if(n1>=3&&n1*3>=h.K)once++;
  }
  ok(sDays>0&&sDays*3<once,'twice in a row: '+sDays+' days, once: '+once+' days');
  console.log('  the year: S on '+sDays+' days, S and R on '+both);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
