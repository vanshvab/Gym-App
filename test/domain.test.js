/* OVERHUMAN — domain tests
   Runs core/ and domain/ in plain Node, with no DOM and no browser: the proof
   that the layering rule in ARCHITECTURE.md holds, and the worked examples the
   engine's arithmetic is checked against.

     node test/domain.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/stimulus.js',
  'domain/meso.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/nutrition.js',
  'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/coach.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  // expose every top-level binding so the tests can reach it
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

const {api:A}=boot();
const S=(w,reps,rir,o)=>Object.assign({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0},o||{});
const id=n=>A.CAT.find(e=>e.name===n).id;

/* ---------- persistence ---------- */
t('state survives a save and a load',()=>{
  const {api:B,mem}=boot();
  B.ST.profile.name='x';ok(B.save()===true,'save() returned false');
  ok(mem['overhuman.v1'],'nothing written under the key');
  B.ST=B.blank();B.load();is(B.ST.profile.name,'x');
});

/* ---------- RIR schedule ---------- */
t('RIR ramps in whole steps and holds 2 then 3 in longer blocks',()=>{
  is(A.rirSchedule(4,3,0),[3,2,1,0]);
  is(A.rirSchedule(5,3,0),[3,2,2,1,0]);
  is(A.rirSchedule(6,3,0),[3,3,2,2,1,0]);
  is(A.rirSchedule(4,4,1),[4,3,2,1]);
  is(A.rirSchedule(5,4,1),[4,3,2,2,1]);
  is(A.rirSchedule(3,3,0),[3,2,0]);
  is(A.rirSchedule(1,3,0),[0]);
});
t('a pinned lift never goes below 1 RIR; a curl does',()=>{
  const m=A.newMeso({name:'t',weeks:4,days:[{name:'d',slots:[{exId:id('Bench Press'),sets:3},{exId:id('Cable Curl'),sets:3}]}]});
  is(A.targetRIR(m,4,id('Bench Press')),1);is(A.targetRIR(m,4,id('Cable Curl')),0);
  is(A.rirFor(m,5),5,'deload');
});

/* ---------- stimulating reps ---------- */
t('stimulating reps = min(reps, 5 - RIR)',()=>{
  is(A.stimOfSet(S(100,10,4)),1);
  is(A.stimOfSet(S(100,10,0)),5);
  is(A.stimOfSet(S(100,10,2)),3);
  is(A.stimOfSet(S(140,3,0)),3,'3RM: every rep counts');
  is(A.stimOfSet(S(120,4,3)),2,'7RM stopped at 4');
  is(A.stimOfSet(S(100,10,5)),0);
  is(A.stimOfSet(S(100,10,7)),0);
});
t('equal tonnage, different stimulus; unrated and warm-up sets are not guessed',()=>{
  const easy=[S(100,10,4),S(100,10,4),S(100,10,4)],hard=[S(100,10,0),S(100,10,0),S(100,10,0)];
  is(A.volOf({sets:easy}),A.volOf({sets:hard}),'tonnage');
  is(A.stimOf(easy).stim,3);is(A.stimOf(hard).stim,15);
  const mix=[S(100,10,null),S(60,10,0,{warm:true}),S(100,10,1),{w:100,reps:10,rir:'',done:true,warm:false,fail:true}];
  is(A.stimOf(mix),{stim:9,rated:2,unrated:1});
});

/* ---------- performance from the log ---------- */
t('a heavier bar is not read as a worse day',()=>{
  ok(Math.abs(A.repsAt(100,10,102.5)-9.02)<0.01,'repsAt');
  is(A.repsAt(100,10,100),10);
});
t('performance score per set (target RIR 2)',()=>{
  const prev=S(100,10,3);
  is(A.perfOfSet(prev,S(100,12,2),2),0,'two reps to spare');
  is(A.perfOfSet(prev,S(102.5,10,2),2),1,'as planned');
  is(A.perfOfSet(prev,S(102.5,10,0),2),2,'matched only at failure');
  is(A.perfOfSet(prev,S(100,9,1),2),2,'could tie only at failure');
  is(A.perfOfSet(prev,S(100,9,0),2),3,'one rep short at failure');
  is(A.perfOfSet(prev,S(102.5,8,0),2),3,'short at the heavier load');
  is(A.perfOfSet(prev,S(100,10,null),2),1,'no RIR: plan assumed followed');
  is(A.perfOfSet(prev,S(100,7,null),2),3,'no RIR: fell by more than the reserve');
});

/* ---------- set progression table ---------- */
t('RP set progression: soreness x performance, pump picks inside the range',()=>{
  is(A.setChange(0,0,0).d,2);is(A.setChange(0,0,2).d,1);
  is(A.setChange(0,1,0).d,2);is(A.setChange(0,1,1).d,1);is(A.setChange(0,1,2).d,0);
  is(A.setChange(1,0,1).d,1);is(A.setChange(1,1,0).d,1);is(A.setChange(1,1,2).d,0);
  is(A.setChange(2,0,0).d,0,'healed just in time: no add');
  is(A.setChange(3,1,0).d,0,'still sore: no add');
  is(A.setChange(3,2,1),{d:-1,why:'sorehard'},'still sore and struggling: one off');
  is(A.setChange(0,2,0).d,0,'struggled: no add');
  is(A.setChange(0,3,0),{d:0,why:'drop'});
  is(A.setChange(null,1,0).why,'nodata');is(A.setChange(0,null,1).d,1,'no baseline counts as planned');
});

/* ---------- a whole block, driven through the engine ---------- */
function freshBlock(){
  const {api:B}=boot();
  const m=B.newMeso({name:'T',weeks:5,days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(week,day,sets,fb)=>{            // sets: {exerciseName:[[w,reps,rir],...]}
    const d={id:'s'+(++n),date:B.addDays(B.today(),-60+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    B.ST.draft=d;return B.commitSession(d).report;
  };
  return{B,m,run};
}
t('good recovery adds sets to the muscle, on that day, from next week on',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[30,10,3],[30,10,3],[30,10,3]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]});
  is(B.plannedDirect(m,2).chest,8,'week 1 has no soreness reading: no change');
  run(1,1,{'Incline Dumbbell Press':[[26,10,3],[26,10,3],[26,10,3]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:0,pump:0}});
  is(B.plannedDirect(m,1).chest,8,'the week already trained is untouched');
  is(B.plannedDirect(m,2).chest,10,'+2 on day B');
  is(B.plannedDirect(m,5).chest,10,'carried forward');
  is(m.days[0].slots[0].ws[1],3,'day A unchanged');
  is(B.mesoWeek(m),2,'week 1 done, on to week 2');
});
t('a set goes to the movement with fewer sets, and comes off the one with more',()=>{
  const {B,m}=freshBlock();
  is(B.changeMuscleSets(m,0,'chest',2,1),1);is([m.days[0].slots[0].ws[1],m.days[0].slots[1].ws[1]],[3,3],'fly had fewer');
  is(B.changeMuscleSets(m,0,'chest',2,-1),-1);
  is(B.plannedDirect(m,2).chest,8);
});
t('adds stop at the per-session ceiling',()=>{
  const {B,m}=freshBlock();
  is(B.changeMuscleSets(m,0,'chest',2,20),7,'5 + 7 = 12 direct sets in a session');
  is(m.days[0].slots[0].ws[1]+m.days[0].slots[1].ws[1],12);
});
t('one missed session is a warning; two in a row for the muscle is its local MRV',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:1,pump:1},back:{sore:1,pump:1}});
  const dayB=(w,reps,rir)=>run(w,1,{'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]});
  dayA(1,10,3);dayB(1,10,3);
  let r=dayA(2,8,0);                               // 30x8 to failure after 30x10: cannot tie last week
  is(r.find(x=>x.k==='chest').why,'drop');is(m.mus.chest.strikes,1);
  is(B.mesoSignals(m).watch,['chest']);
  is(r.find(x=>x.k==='chest').d,0,'no sets added on a miss');
  is(r.find(x=>x.k==='back').why,'add','the other muscle is judged on its own');
  r=dayB(2,8,0);                                   // the next chest session misses too
  const row=r.find(x=>x.k==='chest');
  is(row.why,'mrv');is(row.at,B.plannedDirect(m,2).chest);
  is(row.mrv,row.at-1,'own MRV = the volume that broke, minus one');
  is(m.mus.chest.rec,'due');is(B.mesoSignals(m).atMRV,['chest']);is(B.mesoSignals(m).watch,[]);
  is(B.ST.profile.lm.chest.mrv,row.mrv);
  is(B.lm('chest').mrv,row.mrv,'and it replaces the table value');
  is(B.mrvEstimate('chest',6),6,'never below the table MEV');
  B.ST.profile.goal='cut';is(B.lm('chest').mrv,24,'but not under a different goal');B.ST.profile.goal='bulk';
  r=dayA(3,5,5);                                   // the harness flags chest entries as the recovery session
  is(r.find(x=>x.k==='chest').why,'recovered');is(m.mus.chest.rec,'done');
  is(m.mus.chest.resume,{week:3,day:1},'resumes at the next chest session');
  is(B.lastPerf(id('Dumbbell Bench Press')).week,2,'a recovery session is not a performance to progress from');
  is(B.capFor(m,'chest'),row.mrv,'and the block will not climb back to the volume that broke');
  is(B.mesoForecast(m).find(x=>x.k==='chest').mrv,row.mrv);
});
t('a good session between two misses clears the warning',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]});
  const dayB=w=>run(w,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  dayA(1,10,3);dayB(1);dayA(2,8,0);is(m.mus.chest.strikes,1);
  dayB(2);is(m.mus.chest.strikes,0);
  dayA(3,7,0);is(m.mus.chest.strikes,1);ok(!m.mus.chest.mrv,'not consecutive: no MRV');
});
t('accumulation ends when half the trained muscles are at MRV',()=>{
  const {B,m,run}=freshBlock();
  is(B.mesoSignals(m).endNow,false);
  m.mus={chest:{mrv:9,strikes:0}};is(B.mesoSignals(m).endNow,false,'one of two is half, but RP asks for at least two muscles');
  m.mus.back={mrv:7,strikes:0};is(B.mesoSignals(m).endNow,true);
  is(B.endAccumulation(m),false,'nothing trained yet: nothing to end');
  const A1={'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},B1={'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]};
  run(1,0,A1);run(1,1,B1);run(2,0,A1);
  ok(B.endAccumulation(m),'endAccumulation');is(m.weeks,2);is(B.isDeload(m,3),true);is(B.mesoWeek(m),3,'deload is next');
  is(B.rirFor(m,2),2,'past weeks keep their targets');is(B.plannedSets(m,0,0,3),2,'deload = half of week 1');
});

t('the week follows what was trained, not the calendar',()=>{
  const {B,m,run}=freshBlock();
  const A1={'Dumbbell Bench Press':[[30,10,3]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},B1={'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]};
  m.start=B.addDays(B.today(),-200);                 // a start date long past changes nothing
  is(B.mesoWeek(m),1);
  run(1,0,A1);is(B.mesoWeek(m),1,'one day left in week 1');
  run(1,1,B1);is(B.mesoWeek(m),2,'every day trained: next week');
  run(3,0,A1);is(B.mesoWeek(m),3,'training in week 3 leaves week 2 behind, nothing stored');
  ok(!m.closed||!m.closed[2],'no flag was needed');
  B.closeWeek(m,3);is(B.mesoWeek(m),4,'a week can be closed by hand');
  is(B.mesoFinished(m),false);
  for(let w=4;w<=6;w++){run(w,0,A1);run(w,1,B1)}
  is(B.mesoWeek(m),6);is(B.mesoFinished(m),true,'deload trained: the block is over');
});
t('a plan written by the old version still reads',()=>{
  const {api:B}=boot();
  const old={id:'o',name:'OLD',weeks:4,start:'2026-10-01',goal:'cut',startRIR:3,endRIR:0,active:true,viewWeek:2,
    days:[{name:'Upper',slots:[{exId:id('Bench Press'),repLow:8,repHigh:12,note:'',rest:150,ws:[4,4,5,5,2]}]}]};
  B.ST.mesos=[old];
  B.ST.sessions=[{id:'a',date:'2026-10-02',mesoId:'o',week:1,dayIdx:0,entries:[{exId:id('Bench Press'),fb:{sore:1,work:1},sets:[S(90,10,3)]}]},
                 {id:'b',date:'2026-10-09',mesoId:'o',week:2,dayIdx:0,entries:[{exId:id('Bench Press'),fb:{sore:1,work:1},sets:[S(92.5,10,2)]}]}];
  is(B.onboard().done,true,'someone with data is not sent through the first run');
  is(B.mesoWeek(old),3);is(B.plannedSets(old,0,0,3),5);is(B.plannedSets(old,0,0,5),2,'deload count kept at the end of ws');
  is([1,2,3,4,5].map(w=>B.rirFor(old,w)),[3,2,1,0,5],'schedule rebuilt from startRIR and endRIR');
  is(B.targetRIR(old,4,id('Bench Press')),1,'the bench floor still applies');
  is(B.changeMuscleSets(old,0,'chest',3,1),1);is(old.days[0].slots[0].ws,[4,4,6,6,2],'deload slot untouched');
  ok(B.endAccumulation(old));is(old.weeks,2);is(old.days[0].slots[0].dl,2);is(B.mesoWeek(old),3);ok(B.isDeload(old,3));
});

t('the last accumulation week plans nothing, but still measures',()=>{
  const {B,m,run}=freshBlock();
  const dayA=(w,reps,rir,fb)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir]],'Cable Fly':[[15,15,3]],'Lat Pulldown':[[60,10,3]]},fb);
  const dayB=w=>run(w,1,{'Incline Dumbbell Press':[[26,10,3]],'Seated Cable Row':[[60,10,3]]});
  for(let w=1;w<=4;w++){dayA(w,10,3);dayB(w)}
  const before=B.plannedDirect(m,5).chest;
  const r=dayA(5,10,3,{chest:{sore:0,pump:0}});
  is(r.find(x=>x.k==='chest').why,'last');is(B.plannedDirect(m,5).chest,before);
  is(B.plannedSets(m,0,0,6),2,'deload count is not touched by feedback');
});

/* ---------- load and reps for next time ---------- */
t('load suggestion: add weight, hold reps; add a rep when the plate is too big',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[100,10,3],[100,10,3],[100,10,3]],'Cable Fly':[[10,12,3],[10,12,3]],'Lat Pulldown':[[60,10,0],[60,9,0],[60,8,0]]});
  let s=B.suggestLoad(id('Dumbbell Bench Press'),m,2,{lo:6,hi:10});
  is([s.w,s.reps,s.rir,s.k],[102.5,10,2,'up'],'100x10 @3 -> 102.5x10 @2');
  s=B.suggestLoad(id('Cable Fly'),m,2,{lo:12,hi:20});
  is([s.w,s.reps,s.k],[10,13,'reps'],'10 kg cannot go up 2 %: one more rep');
  s=B.suggestLoad(id('Lat Pulldown'),m,2,{lo:8,hi:12});
  is([s.w,s.reps,s.k],[57.5,10,'down'],'went to failure early: back off to restore the reserve');
});
t('deload: week-1 load and half the reps, then half the load',()=>{
  const {B,m,run}=freshBlock();
  run(1,0,{'Dumbbell Bench Press':[[100,10,3]],'Cable Fly':[[10,12,3]],'Lat Pulldown':[[60,10,3]]});
  run(2,0,{'Dumbbell Bench Press':[[110,10,2]],'Cable Fly':[[10,13,2]],'Lat Pulldown':[[62.5,10,2]]});
  let s=B.suggestLoad(id('Dumbbell Bench Press'),m,6,{dayIdx:0});is([s.w,s.reps,s.k],[100,5,'dl1']);
  s=B.suggestLoad(id('Dumbbell Bench Press'),m,6,{dayIdx:1});is([s.w,s.reps,s.k],[50,5,'dl2']);
  s=B.suggestLoad(id('Dumbbell Bench Press'),m,3,{rec:true});is([s.w,s.reps,s.k],[55,5,'rec']);
});

/* ---------- block length from the ramp ---------- */
t('block length is the week half the muscles reach the MRV range, kept to 4-6',()=>{
  const f=A.rampForecast(A.programDays('ul4'));
  const chest=f.rows.find(r=>r.k==='chest');
  is([chest.start,chest.rate,chest.zone],[8,2,5],'8 sets, +2 a week, reaches 16 in week 5');
  ok(f.weeks>=4&&f.weeks<=6,'weeks '+f.weeks);
  is(A.rampForecast([{slots:[{exId:id('Leg Press'),sets:14}]}]).weeks,4,'already in the zone: still the 4-week minimum');
});

/* ---------- volume counts ---------- */
t('landmarks see direct sets only; indirect is kept beside them; warm-ups count for neither',()=>{
  const v=A.volumeOf([{entries:[{exId:id('Bench Press'),sets:[S(60,10,null,{warm:true}),S(100,8,2),S(100,8,2)]}]}]);
  is(v.dir,{chest:2});is(v.ind,{triceps:1,fdelt:1});
});
t('an unrated set is not booked as a set to failure',()=>{
  const {api:B}=boot();
  B.ST.sessions=[{id:'a',date:B.today(),entries:[{exId:id('Bench Press'),sets:[S(100,8,null),S(100,8,null),S(100,8,0),S(100,8,3)]}]}];
  const a=B.failAudit(28);is([a.tot,a.fail,a.unrated],[2,1,2]);
});

/* ---------- the program library ---------- */
t('every program: real catalogue movements, sets between MEV and MAV in week 1',()=>{
  ok(A.PROGRAMS.length>=5,'five programs');
  const check=(pid,focus)=>{
    const tag=pid+(focus?'/'+focus:''),days=A.programDays(pid,focus),p=A.progById(pid);
    is(days.length,p.per,tag+' days');
    const dir={},freq=A.programFrequency(days);
    days.forEach(d=>{
      ok(d.slots.length>=3,tag+' '+d.name+' has too few movements');
      const per={};let tot=0;
      d.slots.forEach(s=>{const e=A.exById(s.exId);ok(e&&A.CAT.indexOf(e)>=0,tag+' unknown movement');
        ok(s.repLow>=5&&s.repHigh<=30&&s.repLow<s.repHigh,tag+' rep range');
        dir[e.pri[0]]=(dir[e.pri[0]]||0)+s.sets;per[e.pri[0]]=(per[e.pri[0]]||0)+s.sets;tot+=s.sets});
      ok(tot<=25,tag+' '+d.name+' '+tot+' sets in a session');
      Object.keys(per).forEach(k=>ok(per[k]<=12,tag+' '+k+' '+per[k]+' sets in one session'));
    });
    const F=focus?A.FOCUS[focus].mus:[];
    Object.keys(dir).forEach(k=>{
      const L=A.MUS[k],n=dir[k];
      ok(n<=L.mav,tag+' '+k+' '+n+' above MAV '+L.mav);
      if(focus&&F.indexOf(k)<0){ok(n>=L.mv,tag+' '+k+' '+n+' below maintenance '+L.mv);return}
      if(!L.opt||F.indexOf(k)>=0)ok(n>=Math.max(L.mev,1),tag+' '+k+' '+n+' below MEV '+L.mev);
    });
    F.forEach(k=>{ok(dir[k]>0,tag+' focus '+k+' untrained');ok(freq[k]>=3,tag+' focus '+k+' only '+freq[k]+'x a week')});
    if(!focus)['chest','back','quads','hams','sdelt','biceps','triceps','calves'].forEach(k=>
      is(freq[k],p.freq,tag+' '+k+' frequency'));
    const m=A.programMeso(pid,focus);
    ok(m.weeks>=4&&m.weeks<=6&&m.rirs.length===m.weeks&&m.rirs[0]===3&&m.rirs[m.weeks-1]===0,tag+' block');
    ok(m.days.every(d=>d.slots.every(s=>s.ws.length===m.weeks&&s.dl>=1)),tag+' slots');
  };
  ['fb3','ul4','ppl6','bro5'].forEach(p=>check(p));
  Object.keys(A.FOCUS).forEach(f=>check('uls',f));
});
t('the library prefers movements with evidence at long muscle length',()=>{
  const names=(pid,f)=>[].concat(...A.programDays(pid,f).map(d=>d.slots.map(s=>A.exById(s.exId).name)));
  const ul=names('ul4');
  ok(ul.indexOf('Seated Leg Curl')>=0&&ul.indexOf('Lying Leg Curl')<0,'seated over lying leg curl, even twice a week');
  ok(ul.indexOf('Standing Calf Raise')>=0&&ul.indexOf('Seated Calf Raise')<0,'standing over seated calf raise');
  ok(ul.indexOf('Overhead Cable Extension')>=0,'overhead triceps extension');
  ok(ul.indexOf('Dumbbell Bench Press')>=0,'geometry preference leads');
  const nt=names('uls','necktraps');
  ok(nt.indexOf('Neck Extension')>=0&&nt.indexOf('Neck Curl')>=0&&nt.filter(n=>/Shrug/.test(n)).length===3,'neck and traps specialization');
});
t('nothing is tagged at long length without a reason on file',()=>{
  is(A.CAT.filter(e=>e.len===2).map(e=>e.name).sort(),['Overhead Cable Extension','Seated Leg Curl','Standing Calf Raise']);
  ok(A.CAT.filter(e=>e.len===1).every(e=>['chest','quads','hams','biceps'].indexOf(e.pri[0])>=0),'len 1 outside the muscles reasoned about');
  ok(A.CAT.every(e=>e.len===0||e.len===1||e.len===2));
  is(new Set(A.CAT.map(e=>e.id)).size,A.CAT.length,'duplicate ids');
});

/* ---------- dates stay local ---------- */
t('addDays moves the day in a zone east of Greenwich',()=>{
  is(A.addDays('2026-03-28',1),'2026-03-29');is(A.addDays('2026-03-29',1),'2026-03-30');   // DST night in Europe
  is(A.addDays('2026-12-31',1),'2027-01-01');is(A.weekStart('2026-12-02'),'2026-11-30');
});

/* ============================================================
   the clock and the rest timer  (domain/session.js)
   Pure time maths: every figure is the gap between a stored timestamp and the
   moment it is asked for, so a locked phone, a sleeping tab and an app that
   was killed and reopened all read the same number. No UI here.
   ============================================================ */
const T0=Date.UTC(2026,11,3,18,0,0);                   // an arbitrary wall clock
t('the session clock is a difference between timestamps, not a counter',()=>{
  is(A.elapsedSec(T0,T0),0);
  is(A.elapsedSec(T0,T0+7400),7,'truncated to whole seconds');
  is(A.elapsedSec(T0,T0+90*60000),5400,'an hour and a half of locked screen');
  is(A.elapsedSec(T0,T0+11*3600*1000),39600,'a tab asleep overnight still reads true');
  is(A.elapsedSec(0,T0),0,'no start: nothing to count');
  is(A.elapsedSec(T0,T0-60000),0,'a clock moved backwards never runs negative');
});
t('an hour gets its own field',()=>{
  is(A.fmtClock(0),'0:00');is(A.fmtClock(7),'0:07');is(A.fmtClock(760),'12:40');
  is(A.fmtClock(3725),'1:02:05','not 62:05');is(A.fmtClock(-5),'0:00');is(A.fmtClock(null),'0:00');
});
t('the rest timer is an end time, so it survives a reload and a hard kill',()=>{
  const r=A.restStart(150,T0,2);
  is(r,{end:T0+150000,total:150,ex:2});
  is(A.restLeft(r,T0),150);
  is(A.restLeft(r,T0+100000),50);
  is(A.restLeft(r,T0+149100),1,'rounded up: never shows 0 while it is still resting');
  is(A.restLeft(r,T0+150000),0);
  is(A.restLeft(r,T0+4*3600*1000),0,'woken up hours later: the rest is simply over');
  is(A.restLeft(null,T0),0);
  is(A.restStart(0,T0,1),null,'no rest asked for, no timer');
  is(A.restStart(150,T0).ex,-1,'an exercise is optional');
});
t('+15 and -15; taking away more than is left ends the rest',()=>{
  const r=A.restStart(60,T0,0);
  is(A.restBump(r,15,T0),{end:T0+75000,total:75,ex:0});
  is(A.restBump(r,-15,T0),{end:T0+45000,total:45,ex:0});
  is(A.restBump(r,-15,T0+50000),null,'10 s left, 15 taken off');
  is(A.restBump(r,15,T0+60000),null,'already finished: nothing to bump');
  is(A.restBump(null,15,T0),null);
});
t('session minutes: the clock, unless a duration was typed at the finish',()=>{
  const d={started:T0,entries:[]};
  is(A.sessionMinutes(d,T0+74*60000),74);
  is(A.sessionMinutes({started:T0,fin:{dur:52}},T0+74*60000),52,'the typed figure wins');
  is(A.sessionMinutes({started:T0,fin:{dur:0}},T0+74*60000),0,'including zero');
  is(A.sessionMinutes({started:T0,fin:{dur:null}},T0+74*60000),74,'but not a cleared one');
});
t('the cursor is the first set still open',()=>{
  const en=(exId,n,done)=>({exId,sets:Array.from({length:n},(_,i)=>({done:i<done}))});
  is(A.draftCursor({entries:[en('a',3,3),en('b',3,1)]}),{ei:1,si:1,exId:'b',of:3});
  is(A.draftCursor({entries:[en('a',2,2)]}),{ei:0,si:-1,exId:'a',of:2},'all ticked');
  is(A.draftCursor({entries:[]}),null);
  is(A.draftCursor(null),null,'a draft with nothing in it does not throw');
});

/* ============================================================
   routine changes  (domain/session.js)
   The question "update the program?" is asked only when the day really moved,
   and it names what moved.
   ============================================================ */
function liveDraft(){
  const {api:B}=boot();
  const m=B.newMeso({name:'R',weeks:4,days:[{name:'Upper',slots:[
    {exId:id('Bench Press'),sets:3,repLow:6,repHigh:10},
    {exId:id('Lat Pulldown'),sets:3,repLow:8,repHigh:12},
    {exId:id('Cable Curl'),sets:2,repLow:10,repHigh:15}]}]});
  B.activateMeso(m);
  const entries=m.days[0].slots.map((sl,si)=>({exId:sl.exId,src:si,note:sl.note||'',rest:sl.rest,ss:null,rec:false,
    sets:Array.from({length:sl.ws[0]},()=>({w:60,reps:8,rir:2,done:true,warm:false,fail:false}))}));
  const d={id:'d1',date:B.today(),started:T0,mesoId:m.id,week:1,dayIdx:0,dayName:'Upper',fb:{},
    entries,plan:B.planSnapshot(entries),rest:null,fin:{}};
  B.ST.draft=d;
  return{B,m,d};
}
t('a day trained as written asks nothing',()=>{
  const {B,d}=liveDraft();
  is(B.routineChanges(d),[],'no diff, no prompt');
  is(B.routineChanges({entries:[{exId:'x',sets:[]}]}),[],'a draft with no plan asks nothing either');
});
t('every kind of change is seen, and the words match what moved',()=>{
  const {B,d}=liveDraft();
  d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});   // 3 -> 4 sets
  d.entries[1].rest=300;                                                        // rest
  d.entries[2].note='slow eccentric';                                           // note
  const ch=B.routineChanges(d);
  is(ch.map(c=>c.t).sort(),['note','rest','sets']);
  is(ch.find(c=>c.t==='sets'),{t:'sets',exId:id('Bench Press'),src:0,from:3,to:4});
  is(B.changeText(ch.find(c=>c.t==='sets')),'Bench Press — сетів: 3 → 4');
  is(B.changeText(ch.find(c=>c.t==='rest')),'Lat Pulldown — відпочинок: 2:30 → 5:00');
  is(B.changeText(ch.find(c=>c.t==='note')),'Cable Curl — нотатку змінено');
});
t('warm-up sets are not a change to the program',()=>{
  const {B,d}=liveDraft();
  d.entries[0].sets.unshift({w:20,reps:12,rir:'',done:true,warm:true,fail:false});
  is(B.routineChanges(d),[],'a warm-up is not a working set');
});
t('an exercise added, removed, swapped or moved is named',()=>{
  const {B,d}=liveDraft();
  d.entries.splice(1,1);                                                        // remove the pulldown
  d.entries.push({exId:id('Cable Fly'),src:null,note:'',rest:150,ss:null,
    sets:[{w:12,reps:15,rir:1,done:true,warm:false,fail:false}]});              // added in the gym
  d.entries[0].exId=id('Dumbbell Bench Press');                                 // swapped
  const ch=B.routineChanges(d);
  is(ch.filter(c=>c.t==='add').length,1);is(ch.filter(c=>c.t==='remove').length,1);
  is(B.changeText(ch.find(c=>c.t==='add')),'Додано вправу: Cable Fly — сетів: 1');
  is(B.changeText(ch.find(c=>c.t==='remove')),'Прибрано вправу: Lat Pulldown');
  is(B.changeText(ch.find(c=>c.t==='swap')),'Замінено вправу: Bench Press → Dumbbell Bench Press');
});
t('reordering the day is a change on its own',()=>{
  const {B,d}=liveDraft();
  const x=d.entries.splice(2,1)[0];d.entries.unshift(x);
  ok(B.routineChanges(d).some(c=>c.t==='order'),'order');
  is(B.changeText({t:'order'}),'Змінено порядок вправ');
});
t('saving without the answer leaves the plan exactly as it was',()=>{
  const {B,m,d}=liveDraft();
  d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});
  const before=JSON.stringify(m.days);
  const res=B.commitSession(d,{updateRoutine:false,now:T0+3600000});
  is(res.routine,0,'nothing written');
  is(res.changes.length,1,'but the change was reported back');
  is(JSON.stringify(m.days),before,'the program is untouched');
});
t('saving with the answer writes the shape from this week on, and leaves the past alone',()=>{
  const {B,m,d}=liveDraft();
  d.week=2;d.entries[0].sets.push({w:60,reps:8,rir:2,done:true,warm:false,fail:false});
  d.entries[1].rest=300;d.entries.splice(2,1);
  const res=B.commitSession(d,{updateRoutine:true,now:T0+3600000});
  ok(res.routine>0,'written');
  is(m.days[0].slots.length,2,'the dropped movement left the plan');
  is(m.days[0].slots[0].ws,[3,4,4,4],'week 1 keeps what it had; week 2 on carries the new count');
  is(m.days[0].slots[1].rest,300);
  is(m.days[0].slots[0].repLow,6,'the rep range the slot already had survives');
});
t('a movement added in the gym counts zero sets in the weeks before it existed',()=>{
  const {B,m,d}=liveDraft();
  d.week=3;
  d.entries.push({exId:id('Cable Fly'),src:null,note:'',rest:150,ss:null,tgt:{lo:12,hi:20},
    sets:[{w:12,reps:15,rir:1,done:true,warm:false,fail:false},{w:12,reps:15,rir:1,done:true,warm:false,fail:false}]});
  B.commitSession(d,{updateRoutine:true,now:T0+3600000});
  const sl=m.days[0].slots.find(s=>s.exId===id('Cable Fly'));
  is(sl.ws,[0,0,2,2],'it was not there in weeks 1 and 2');
});

/* ============================================================
   strange data  (domain/validate.js)
   Never refuses. The limits are the lifter's own history of that one
   movement; while the history is thin only coarse physiological bounds apply.
   ============================================================ */
const H=(date,sets,easy)=>({date,easy:!!easy,sets});
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
/* a bench log that has seen nothing heavier than 100 kg and nothing longer
   than 8 reps, in steps of 2.5 kg */
const BENCH=A.profileOf([
  H('2026-11-02',[S(95,8,2),S(95,8,1),S(97.5,7,0)]),
  H('2026-11-09',[S(97.5,8,2),S(97.5,8,1),S(100,7,0)]),
  H('2026-11-16',[S(100,8,2),S(100,8,1),S(100,7,0)]),
  H('2026-11-23',[S(100,8,2),S(100,8,1),S(100,8,0)])]);
const THIN=A.profileOf([H('2026-11-23',[S(100,8,2)])]);
const judge=(s,ctx)=>A.judgeSet(s,Object.assign({p:BENCH,i:0,eq:'barbell',others:[]},ctx||{}));
const codes=v=>v?v.flags.map(f=>f.code):null;

t('a verdict is a verdict: it never blocks the entry',()=>{
  const v=judge(S(100,125,null));
  is(Object.keys(v).sort(),['flags','sig','thin'],'no refusal of any kind in the shape');
  ok(v.flags.every(f=>typeof f.msg==='string'&&f.msg.length>0),'every flag says what is wrong');
  ok(v.flags.every(f=>['w','reps','rir'].indexOf(f.field)>=0),'and which box to highlight');
  ok(v.flags.every(f=>f.fix===null||f.fix==='swap'||f.fix==='warm'),'a fix is an offer, not an order');
  /* and the same set still commits, flagged, exactly as it was typed */
  const {B,m,d}=liveDraft();
  d.entries[0].sets=[{w:100,reps:125,rir:'',done:true,warm:false,fail:false}];
  B.commitSession(d,{updateRoutine:false,now:T0+3600000});
  const saved=B.ST.sessions[0].entries[0].sets[0];
  is([saved.w,saved.reps],[100,125],'saved as typed');
  is(saved.odd,['reps_hi'],'with the flag kept beside it');
});
t('reps outside a reasonable range',()=>{
  is(codes(judge(S(100,125,null))),['reps_hi'],"Ivan's example: 100 kg x 125");
  is(codes(judge(S(100,8,2))),null,'a normal set is quiet');
  is(codes(judge(S(100,20,null))),['reps_hi'],'20 reps where the log has never passed 8');
  is(codes(judge(S(0,200,null),{eq:'bodyweight',p:THIN})),['reps_hi'],'150 is the line with no load');
  is(codes(judge(S(0,120,null),{eq:'bodyweight',p:THIN})),null,'120 push-ups is believable');
  is(codes(judge(S(100,2,0))),['reps_lo'],'a double where the log never goes under 7');
});
t('weight and reps entered the wrong way round — the commonest slip',()=>{
  const v=judge(S(8,100,null));
  is(codes(v),['swap']);is(v.flags[0].fix,'swap');is(v.flags[0].field,'reps');
  ok(/100 кг × 8/.test(v.flags[0].msg),'it offers the reading that makes sense: '+v.flags[0].msg);
  is(codes(judge(S(10,60,null),{p:THIN,tgt:{w:60,lo:8,hi:12}})),['swap'],'thin log: the plan is the reference');
  is(codes(judge(S(100,8,2))),null,'the right way round is not a transposition');
  ok((codes(judge(S(100,100,null)))||[]).indexOf('swap')<0,'equal numbers cannot be swapped');
  /* a transposition silences the flags it would otherwise set off */
  ok(judge(S(8,100,null)).flags.length===1,'one headline, not a pile');
});
t('a weight that jumps against this exercise own history',()=>{
  is(codes(judge(S(130,8,null))),['jump'],'130 x 8 after a best of 100 x 8');
  is(codes(judge(S(102.5,8,2))),null,'the ordinary step up is not a jump');
  is(codes(judge(S(120,3,0))),null,'more weight for fewer reps is the same strength, not a jump');
  is(codes(judge(S(130,8,null),{p:THIN})),null,'with a thin log there is nothing to jump against');
  is(codes(judge(S(600,8,null))),['load_hi'],'past what anyone lifts on a bar');
  is(codes(judge(S(200,8,null),{eq:'dumbbell',p:THIN})),['load_hi'],'the coarse cap is by equipment');
  is(codes(judge(S(200,8,null),{eq:'machine',p:THIN})),null,'a plate-loaded machine goes higher');
});
t('a weight the plates or the machine cannot make',()=>{
  is(codes(judge(S(101,8,2))),['step'],'the bench has only ever moved in 2.5 kg steps');
  is(codes(judge(S(102.5,8,2))),null,'on the step');
  is(codes(judge(S(100.1,8,2),{p:THIN})),['step'],'thin log: nothing moves in steps under 0.25 kg');
  is(codes(judge(S(100.25,8,2),{p:THIN})),null,'micro plates exist');
});
t('a set that contradicts the others of the same exercise today',()=>{
  const peer=i=>Object.assign({i},S(100,8,2));
  is(codes(judge(S(40,8,2),{i:1,others:[peer(0)]})),['today_w'],'half the weight of the rest of the day');
  is(judge(S(40,8,2),{i:1,others:[peer(0)]}).flags[0].fix,'warm','and one tap calls it a warm-up');
  is(codes(judge(S(100,8,2),{i:1,others:[peer(0)]})),null,'the same as its peers is quiet');
  /* fatigue takes reps away between sets, it does not hand them out */
  const long=A.profileOf([H('2026-11-02',[S(60,30,2),S(60,28,1),S(60,25,0)]),
    H('2026-11-09',[S(60,30,2),S(60,28,1),S(60,25,0)]),
    H('2026-11-16',[S(60,30,2),S(60,28,1),S(60,25,0)])]);
  const first=Object.assign({i:0,done:true},S(60,12,1));
  is(codes(judge(S(60,25,null),{p:long,i:1,others:[first]})),['today_reps'],
    '12 reps with one left, then 25 at the same weight');
  is(codes(judge(S(60,11,null),{p:long,i:1,others:[first]})),null,'fewer than before is normal');
});
t('an RIR that does not square with what was performed',()=>{
  const long=A.profileOf([H('2026-11-02',[S(60,20,2),S(60,18,1),S(60,15,0)]),
    H('2026-11-09',[S(60,20,2),S(60,18,1),S(60,15,0)]),
    H('2026-11-16',[S(60,20,2),S(60,18,1),S(60,15,0)])]);
  const first=Object.assign({i:0,done:true},S(60,12,1));                 // 12 reps, one left: a ceiling of 13
  const v=judge(S(60,12,5),{p:long,i:1,others:[first]});
  is(codes(v),['rir']);is(v.flags[0].field,'rir');
  is(codes(judge(S(60,12,1),{p:long,i:1,others:[first]})),null,'the same reserve as the set before is fine');
  /* and the reserve claimed would make the set a record it plainly is not */
  is(codes(judge(S(120,8,4))),['rir'],'120 x 8 claiming four in reserve, after a best of 100 x 8');
  is(codes(judge(S(120,8,0))),null,'the same bar to failure is only a good day, not a contradiction');
});
t('while the history is thin only the coarse bounds apply, and the verdict says so',()=>{
  is(THIN.thin,true);is(BENCH.thin,false);
  is(A.profileOf([]).thin,true,'no history at all');
  is(judge(S(100,125,null),{p:THIN}).thin,true,'the verdict carries it, so the UI can explain');
  is(judge(S(100,125,null)).thin,false);
  /* the very same set: strange for one lifter, ordinary for another */
  const high=A.profileOf([H('2026-11-02',[S(60,30,2),S(60,28,1)]),H('2026-11-09',[S(60,30,2),S(60,28,1)]),
    H('2026-11-16',[S(60,30,2),S(60,28,1)])]);
  is(codes(judge(S(60,30,2),{p:BENCH})),['reps_hi'],'30 reps is odd for a lifter who never passes 8');
  is(codes(judge(S(60,30,2),{p:high})),null,'and ordinary for one who lives there');
  is(codes(judge(S(60,30,2),{p:THIN})),null,'and unjudgeable while the log is thin');
});
t('a deliberately light session is not read as strange',()=>{
  is(codes(judge(S(40,8,2),{easy:true})),null,'a deload is light on purpose');
  is(codes(judge(S(40,8,2))),['light'],'the same load on an ordinary day is not');
  is(codes(judge(S(40,8,2,{warm:true}))),null,'nor is a set marked as a warm-up');
});
t('a set still being typed is not judged, and "it is correct" silences the numbers it was said about',()=>{
  is(judge({w:100,reps:'',rir:'',done:false,warm:false}),null,'half typed');
  is(judge({w:'',reps:125,rir:'',done:false,warm:false}),null);
  const s={w:100,reps:125,rir:'',done:true,warm:false,fail:false};
  s.ok=A.setSig(s);
  const {B,d}=liveDraft();
  d.entries[0].sets=[s];
  is(A.draftVerdict(d,0,0),null,'confirmed');
  s.reps=126;
  ok(A.draftVerdict(d,0,0),'and the confirmation lapses the moment a number changes');
});
t('the limits are read from the log of this one movement, and a flagged set is not evidence',()=>{
  const {api:B}=boot();
  const sess=(date,sets)=>({id:date,date,entries:[{exId:id('Bench Press'),sets}]});
  B.ST.sessions=[sess('2026-11-23',[S(100,8,2),S(100,8,1),S(100,8,0)]),
                 sess('2026-11-16',[S(100,8,2),S(100,8,1),S(100,8,0)]),
                 sess('2026-11-09',[S(100,8,2),S(100,8,1),S(100,8,0)])];
  let p=B.exProfile(id('Bench Press'));
  is([p.sessions,p.sets,p.thin,p.maxW,p.typW,p.repMax],[3,9,false,100,100,8]);
  is(B.judgeSet(S(100,8,2),{p,i:0,eq:'barbell'}),null);
  ok(B.judgeSet(S(100,30,null),{p,i:0,eq:'barbell'}),'30 reps is new for this lifter');
  /* a set that was flagged and never confirmed does not become the new normal */
  B.ST.sessions[0].entries[0].sets.push(Object.assign(S(300,8,0),{odd:['load_hi']}));
  p=B.exProfile(id('Bench Press'));
  is(p.maxW,100,'the 300 kg typo is left out of the history');
  /* the session being judged is excluded from its own history */
  is(B.exProfile(id('Bench Press'),'2026-11-23').sessions,2);
  /* and a deload is real work, but not "the usual load" */
  const m=B.newMeso({name:'D',weeks:2,days:[{name:'U',slots:[{exId:id('Bench Press'),sets:3}]}]});
  B.activateMeso(m);
  B.ST.sessions.unshift(Object.assign(sess('2026-11-30',[S(60,8,4)]),{mesoId:m.id,week:3}));
  is(B.isDeload(m,3),true,'week 3 of a 2-week block is the deload');
  is(B.exProfile(id('Bench Press')).typW,100,'the deload does not drag the usual load down');
});
t('an unfinished workout and its rest timer round-trip through storage',()=>{
  const {api:B,mem}=boot();
  const r=B.restStart(150,T0,1);
  B.ST.draft={id:'d',date:B.today(),started:T0,mesoId:'m',week:1,dayIdx:0,dayName:'U',fb:{},rest:r,
    entries:[{exId:id('Bench Press'),src:0,rest:150,note:'',sets:[{w:100,reps:8,rir:2,done:true,warm:false,fail:false}]}]};
  ok(B.save(),'written');
  B.ST=B.blank();B.load();
  is(B.ST.draft.started,T0,'the start timestamp, not a counter');
  is(B.ST.draft.rest,r,'and the rest timer as an end time');
  is(B.elapsedSec(B.ST.draft.started,T0+45*60000),2700,'so the clock is right after a restart');
  is(B.restLeft(B.ST.draft.rest,T0+60000),90);
  is(B.restLeft(B.ST.draft.rest,T0+9*3600*1000),0,'killed and reopened the next morning');
});
t('a workout left open overnight is the commonest wrong duration',()=>{
  is(A.durationVerdict(120),null);is(A.durationVerdict(240),null);
  const v=A.durationVerdict(600);
  is(v.flags[0].code,'long');is(v.flags[0].field,'dur');is(v.flags[0].fix,null);
});

/* ============================================================
   a program on a different number of days  (domain/rebuild.js)
   What makes a week of training what it is are the direct sets each muscle
   gets. Those are what the rebuild holds still — not the days.
   ============================================================ */
const direct=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>{const e=A.exById(s.exId);
  if(e)e.pri.forEach(k=>o[k]=(o[k]||0)+(s.sets||0))}));return o};
function ceilings(r,tag){
  r.days.forEach((d,i)=>{
    const per={};let tot=0;
    d.slots.forEach(s=>{const e=A.exById(s.exId);per[e.pri[0]]=(per[e.pri[0]]||0)+s.sets;tot+=s.sets;
      ok(s.sets<=A.SLOT_MAX,tag+' day '+i+' '+e.name+' '+s.sets+' sets of one movement')});
    ok(tot<=A.SESSION_SETS,tag+' day '+i+' holds '+tot+' sets');
    Object.keys(per).forEach(k=>ok(per[k]<=A.MUSCLE_DAY_MAX,tag+' day '+i+' '+k+' '+per[k]+' sets in a session'));
  });
}
t('3, 4, 5 and 6 days keep every muscle weekly volume, and the landmarks with it',()=>{
  ['fb3','ul4','bro5','ppl6'].forEach(pid=>{
    const src=A.programDays(pid), before=direct(src), week=A.sum(Object.keys(before).map(k=>before[k]));
    [3,4,5,6].forEach(n=>{
      const tag=pid+'->'+n, r=A.rebuildDays(src,n);
      is(r.n,n,tag+' days');
      is(sorted(r.after),sorted(direct(r.days)),tag+' the report matches the plan it produced');
      ceilings(r,tag);
      /* A week of work that fits into n sessions is moved, never cut. */
      if(r.sets[0]<=A.SESSION_SETS*n){
        is(sorted(direct(r.days)),sorted(before),tag+' weekly direct sets per muscle');
        is(r.trimmed,[],tag+' nothing had to be given up');is(r.below,[],tag);is(r.dropped,[],tag);
        /* and so every muscle is on the same side of its landmarks as before */
        Object.keys(before).forEach(k=>{const L=A.MUS[k];if(!L)return;
          is(before[k]>=L.mev,(r.after[k]||0)>=L.mev,tag+' '+k+' side of MEV');
          is(before[k]<=L.mav,(r.after[k]||0)<=L.mav,tag+' '+k+' side of MAV')});
      } else {
        /* It does not fit. Only the overflow goes, and the report names it. */
        ok(A.sum(r.perDay)>=A.SESSION_SETS*n-r.n,tag+' cut further than the ceiling required');
        const lost=Object.keys(before).filter(k=>(r.after[k]||0)<before[k]).sort();
        is(lost,r.trimmed.map(x=>x.k).sort(),tag+' every lost set is named');
        Object.keys(before).forEach(k=>{const L=A.MUS[k];
          if(L&&!L.opt&&before[k]>=L.mev&&(r.after[k]||0)<L.mev)ok(r.below.indexOf(k)>=0,tag+' '+k+' fell under MEV unreported')});
      }
    });
  });
});
t('it is a rebuild, not a truncation: the days are laid out again',()=>{
  const src=A.programDays('ppl6'), r=A.rebuildDays(src,3);
  is(r.days.length,3);
  ok(r.days.every(d=>d.slots.length),'no empty day');
  /* truncating would have left push/pull/legs; a rebuild trains everything */
  const f=A.programFrequency(r.days);
  ['chest','back','quads','hams','sdelt','biceps','triceps','calves'].forEach(k=>
    ok(f[k]>=2,k+' trained '+(f[k]||0)+'x a week after the rebuild'));
  ok(r.days.every(d=>d.name),'every day is named');
});
t('rebuilding up raises frequency and keeps the work',()=>{
  const src=A.programDays('fb3'), r=A.rebuildDays(src,6);
  is(sorted(direct(r.days)),sorted(direct(src)),'same weekly sets');
  is(r.sets[0],r.sets[1],'same total');
  const f0=A.programFrequency(src), f1=A.programFrequency(r.days);
  ok(Math.max.apply(null,r.perDay)<Math.max.apply(null,src.map(d=>A.sum(d.slots.map(s=>s.sets)))),
    'six sessions are shorter than three');
  ok(Object.keys(f0).every(k=>(f1[k]||0)>=1),'nothing lost its direct work');
  ceilings(r,'fb3->6');
});
t('asking for the number of days the plan already has returns it untouched',()=>{
  [['fb3',3],['ul4',4],['bro5',5],['ppl6',6]].forEach(([pid,n])=>{
    const src=A.programDays(pid), r=A.rebuildDays(src,n);
    is(r.same,true,pid);is(r.n,n);is(sorted(direct(r.days)),sorted(direct(src)));
    is(JSON.stringify(r.days),JSON.stringify(src),pid+' identical');
  });
});
t('fewer days than the plan has muscle groups: it reports every set it had to give up',()=>{
  const src=A.programDays('bro5'), before=direct(src);     // five days, one body part each
  const r=A.rebuildDays(src,2);
  is(r.n,2);is(r.whole,true,'two days cannot be a split: whole-body sessions');
  ceilings(r,'bro5->2');
  ok(r.sets[1]<r.sets[0],'two sessions genuinely cannot hold five days of work');
  /* and every single lost set is named, never quietly dropped */
  const lost=Object.keys(before).filter(k=>(r.after[k]||0)<before[k]);
  is(lost.sort(),r.trimmed.map(x=>x.k).sort(),'the trimmed list is the whole truth');
  r.trimmed.forEach(x=>{is(x.from,before[x.k],x.k+' from');is(x.to,r.after[x.k]||0,x.k+' to')});
  is(r.dropped.sort(),Object.keys(before).filter(k=>!(r.after[k]>0)).sort(),'and so is the dropped list');
  /* what is cut is cut from the muscles with the most room above MEV */
  r.below.forEach(k=>{ok(before[k]>=A.MUS[k].mev&&r.after[k]<A.MUS[k].mev,k+' listed below MEV wrongly')});
  Object.keys(before).forEach(k=>{const L=A.MUS[k];
    if(L&&!L.opt&&before[k]>=L.mev&&(r.after[k]||0)<L.mev)ok(r.below.indexOf(k)>=0,k+' fell under MEV unreported')});
});
t('the rebuild never invents a movement',()=>{
  const src=A.programDays('ul4'), had={};
  src.forEach(d=>d.slots.forEach(s=>had[s.exId]=1));
  [2,3,5,6].forEach(n=>A.rebuildDays(src,n).days.forEach(d=>d.slots.forEach(s=>
    ok(had[s.exId],'day '+n+' introduced '+A.exName(s.exId)))));
});
t('the asked-for number is held inside the range the splits are written for',()=>{
  const src=A.programDays('ul4');
  is(A.rebuildDays(src,1).n,2,'below the floor');
  is(A.rebuildDays(src,9).n,6,'above the ceiling');
  is(A.rebuildDays([],4).n,0,'nothing to rebuild');
  is(A.rebuildDays(null,4).same,true,'and nothing thrown');
});
t('a plan that cannot fill a split falls back to whole-body sessions',()=>{
  const upperOnly=[{name:'U',slots:[
    {exId:id('Bench Press'),sets:4,repLow:6,repHigh:10},
    {exId:id('Lat Pulldown'),sets:4,repLow:8,repHigh:12},
    {exId:id('Lateral Raise'),sets:4,repLow:12,repHigh:20},
    {exId:id('Cable Curl'),sets:4,repLow:10,repHigh:15}]}];
  const r=A.rebuildDays(upperOnly,4);
  is(r.whole,true,'no legs to fill a lower day with');
  is(sorted(direct(r.days)),sorted(direct(upperOnly)),'and the work is all still there');
  ok(r.days.every(d=>d.slots.length),'no empty day');
});
t('the session-time estimate reads as a range',()=>{
  is(A.sessionTime([20,20]),'50–60');
  is(A.sessionTime([]),'');
  is(A.sessionTime([0,0]),'');
});

/* ============================================================
   the exercise database  (domain/catalog.js, exercise-names.js,
   exercise-search.js, exercise-detail.js)
   ============================================================ */
const EQS=['barbell','dumbbell','machine','cable','smith','bodyweight','band','kettlebell','plate','other'];
const CYR=/[а-яіїєґ]/i;
t('the catalogue is large, and every movement is well formed',()=>{
  ok(A.CAT.length>=400,'only '+A.CAT.length+' movements');
  const keys=Object.keys(A.MUS);
  is(keys.slice().sort(),['abs','abduct','adduct','back','biceps','calves','chest','cuff','erectors','fdelt',
    'forearm','glutes','hams','neck','obliques','quads','rdelt','sdelt','tibialis','traps','triceps'].sort());
  A.CAT.forEach(e=>{
    ok(e.pri.length>=1&&e.pri.length<=2,e.name+': primary muscles');
    e.pri.concat(e.sec).forEach(k=>ok(keys.indexOf(k)>=0,e.name+': unknown muscle '+k));
    ok(e.pri.every(k=>e.sec.indexOf(k)<0),e.name+': a muscle both primary and secondary');
    ok(EQS.indexOf(e.eq)>=0,e.name+': equipment '+e.eq);
    ok(e.t==='compound'||e.t==='isolation',e.name+': type');
    ok(e.id==='s_'+e.name.toLowerCase().replace(/[^a-z0-9]+/g,'_'),e.name+': id');
  });
});
t('no duplicate ids, English names or Ukrainian names',()=>{
  is(new Set(A.CAT.map(e=>e.id)).size,A.CAT.length,'ids');
  is(new Set(A.CAT.map(e=>e.name.toLowerCase())).size,A.CAT.length,'names');
  const uk=A.CAT.map(e=>A.EXN[e.id][0].toLowerCase());
  is(new Set(uk).size,uk.length,'Ukrainian names');
});
t('every equipment type and every muscle has real coverage',()=>{
  EQS.forEach(q=>ok(A.CAT.filter(e=>e.eq===q).length>=(q==='plate'?1:5),'equipment '+q));
  /* Ten movements for a muscle RP publishes landmarks for: at that size the
     lifter has a real choice of equipment and angle. Five for a provisional
     muscle, because the bar is coverage, not padding — there are not ten
     distinct tibialis exercises in a gym, and inventing near-duplicates to
     turn this line green would put filler in the catalogue and call it
     choice. If a prov muscle ever earns a landmark it comes up to ten. */
  Object.keys(A.MUS).forEach(k=>{
    const n=A.CAT.filter(e=>e.pri[0]===k).length, need=A.MUS[k].prov?5:10;
    ok(n>=need,'muscle '+k+': '+n+' movements, needs '+need);
  });
});
t('loaded neck work keeps its reserve floor',()=>{
  const neck=A.CAT.filter(e=>e.pri.indexOf('neck')>=0);
  ok(neck.length>=8);
  neck.forEach(e=>ok(e.rirMin>=1,e.name+' has no rirMin'));
  const {B,m}=freshBlock();
  ok(B.targetRIR(Object.assign({},m,{startRIR:0,endRIR:0,rirs:[0,0,0,0,0]}),3,neck[0].id)>=1,'target RIR for the neck is never 0');
});
t('every long-length tag has its justification on file',()=>{
  const L1={};
  Object.keys(A.LEN1).forEach(g=>A.LEN1[g].forEach(n=>{ok(!L1[n],n+' in two classes');L1[n]=g}));
  Object.keys(L1).forEach(n=>ok(A.CAT.some(e=>e.name===n),'LEN1 names a movement that does not exist: '+n));
  A.CAT.forEach(e=>{
    if(e.len===1){
      is(L1[e.name],e.g,e.name+': class');
      ok(A.LEN_GEOM[e.g]&&A.LEN_GEOM[e.g].length>30,e.name+': no written argument for class '+e.g);
    }else if(e.len===2){
      const x=A.LEN2[e.id];
      ok(x&&/\b(19|20)\d\d\b/.test(x.cite)&&x.cite.length>20&&x.says.length>20,e.name+': no cited trial');
    }else{
      is(e.len,0,e.name); ok(!L1[e.name]&&!A.LEN2[e.id],e.name+' is listed but not tagged');
    }
  });
  is(Object.keys(A.LEN2).sort(),A.CAT.filter(e=>e.len===2).map(e=>e.id).sort(),'a trial with no tag, or a tag with no trial');
  is(A.CAT.filter(e=>e.len===1).length,Object.keys(L1).length,'a listed movement was not tagged');
});
t('every movement has a Ukrainian name and a write-up in both languages',()=>{
  is(Object.keys(A.EXN).sort(),A.CAT.map(e=>e.id).sort(),'EXN and the catalogue disagree');
  A.CAT.forEach(e=>{
    const en=A.exDetail(e.id,'en'),uk=A.exDetail(e.id,'uk');
    ok(en&&uk,e.name+': no detail');
    ok(en.desc.length>10&&uk.desc.length>10,e.name+': description');
    ok(en.steps.length>=2&&en.steps.length===uk.steps.length,e.name+': steps '+en.steps.length+'/'+uk.steps.length);
    ok(en.mistakes.length>=2&&en.mistakes.length<=3&&en.mistakes.length===uk.mistakes.length,e.name+': mistakes');
    ok(en.setup.length===uk.setup.length,e.name+': setup');
    ok(!!en.safety===!!uk.safety,e.name+': safety in one language only');
    ok(!CYR.test(en.desc+en.steps.join('')+en.setup.join('')+en.mistakes.join('')+en.safety),e.name+': Cyrillic in the English text');
    ok(CYR.test(uk.desc),e.name+': Ukrainian description is not Ukrainian');
  });
  is(A.exDetail('u_nope','en'),null,'a custom exercise has no write-up');
});
t('search finds a movement by its Ukrainian and by its English name',()=>{
  const first=(q,n)=>A.searchEx(q).map(e=>e.name).indexOf(n);
  [['присідання','Back Squat'],['squat','Back Squat'],['Присідання зі штангою на спині','Back Squat'],['присідань','Back Squat'],
   ['підтягування','Pull Up'],['pull up','Pull Up'],['pullup','Pull Up'],['pull-up','Pull Up'],
   ['жим лежачи','Bench Press'],['bench','Bench Press'],['станова','Deadlift'],['становая','Deadlift'],['deadlift','Deadlift'],
   ['біцепс','Barbell Curl'],['бицепс','Barbell Curl'],['румунська тяга','Romanian Deadlift'],['rdl','Romanian Deadlift'],
   ['шия','Neck Curl'],['neck','Neck Extension'],['шраги','Barbell Shrug'],['trapezius','Barbell Shrug'],['хіп траст','Hip Thrust'],['hipthrust','Hip Thrust'],
   ['ягодичный мост','Hip Thrust'],['литки','Standing Calf Raise'],['гантелі','Dumbbell Bench Press']
  ].forEach(q=>ok(first(q[0],q[1])>=0,'«'+q[0]+'» does not find '+q[1]));
  is(first('жим лежачи','Bench Press'),0,'the plain bench press leads its own name');
  ok(first('squat','Back Squat')<10,'Back Squat among the first ten for "squat"');
  is(A.searchEx('').length,A.CAT.length,'an empty query lists everything');
  is(A.searchEx('qqqxzzz').length,0,'nonsense finds nothing');
  ok(A.fold('Біцепс')===A.fold('бицепс')&&A.fold('ЇЖА')===A.fold('ижа'),'folding');
});
t('a custom exercise: made, refused, edited',()=>{
  const {api:B}=boot();
  is(B.buildCustomEx({name:'  ',pri:['chest']}).err,'name');
  is(B.buildCustomEx({name:'X',pri:[]}).err,'muscle');
  is(B.buildCustomEx({name:'X',pri:['wings']}).err,'muscle','a muscle the landmarks do not know');
  is(B.buildCustomEx({name:'back SQUAT',pri:['quads']}).err,'dup','English name, any case');
  is(B.buildCustomEx({name:'присідання зі штангою на спині',pri:['quads']}).err,'dup','Ukrainian name');
  const r=B.addCustomEx({name:'  Hip\u0000 Thruster   Machine '+'x'.repeat(100),pri:['glutes','hams','chest'],
    sec:['glutes','quads','quads','abs','calves','back','neck'],eq:'bogus',t:'compound'});
  ok(!r.err,'made');
  const e=r.ex;
  ok(/^u_/.test(e.id)&&e.custom===true&&e.len===0,'id, flag and no long-length claim');
  ok(e.name.length<=B.EX_NAME_MAX&&!/[\u0000-\u001f]/.test(e.name)&&!/\s\s/.test(e.name),'name cleaned: '+JSON.stringify(e.name));
  is(e.pri,['glutes','hams'],'two primaries at most');
  is(e.sec,['quads','abs','calves','back'],'no repeat, no primary, four at most');
  is(e.eq,'other','unknown equipment falls back'); is(e.t,'compound');
  is(B.ST.customEx.length,1,'stored where the Hevy import stores them');
  ok(B.exById(e.id)===B.ST.customEx[0],'exById finds it');
  is(B.exById('constructor'),null,'an id that names an Object property is not an exercise');
  is(B.exById('__proto__'),null);
  const id0=e.id, u=B.updateCustomEx(id0,{name:'Hip Thruster',pri:['glutes'],sec:[],eq:'machine',t:'isolation'});
  ok(!u.err&&B.ST.customEx[0].id===id0&&B.ST.customEx[0].name==='Hip Thruster'&&B.ST.customEx[0].eq==='machine','edited in place, id kept');
  is(B.updateCustomEx(id0,{name:'Hip Thruster',pri:['glutes']}).err,undefined,'its own name is not a duplicate of itself');
  is(B.buildCustomEx({name:'hip thruster',pri:['glutes']}).err,'dup','but another movement may not take it');
  const n=B.addCustomEx({name:'Neck Sled Drag X',pri:['neck'],eq:'other'});
  is(n.ex.rirMin,1,'a custom neck movement keeps the reserve floor');
  B.updateCustomEx(n.ex.id,{name:'Neck Sled Drag X',pri:['traps']});
  is(B.exById(n.ex.id).rirMin,undefined,'and loses it when it stops being neck work');
});
t('a custom exercise works in a program, in the landmarks and in the progression view',()=>{
  const {api:B}=boot();
  const c=B.addCustomEx({name:'Neck Sled Drag X',pri:['neck'],sec:['traps'],eq:'other',t:'isolation'}).ex;
  const chest=B.addCustomEx({name:'Pec Machine X',pri:['chest'],eq:'machine'}).ex;
  const m=B.newMeso({name:'C',weeks:4,days:[{name:'A',slots:[{exId:chest.id,sets:4},{exId:c.id,sets:3}]}]});
  B.activateMeso(m);
  is(B.plannedDirect(m,1).chest,4,'the custom chest movement counts as direct chest sets');
  is(B.plannedDirect(m,1).neck,3,'and the custom neck movement as neck sets');
  ok(B.plannedIndirect(m,1).traps>0,'its secondary muscle is counted as indirect work');
  ok(B.targetRIR(m,1,c.id)>=1,'the engine keeps the reserve floor on it');
  const wk=B.weekStart(B.today());
  const sess=(d,w)=>({id:'q'+d,date:B.addDays(wk,d),started:1,mesoId:m.id,week:1,dayIdx:0,dayName:'A',fb:{},
    entries:[{exId:chest.id,sets:[S(w,10,2),S(w,10,2),S(w,9,1)]}]});
  B.ST.sessions.push(sess(0,40),sess(2,45));
  is(B.volumeOf(B.ST.sessions).dir.chest,6,'weekly direct volume sees the custom movement');
  const wkS=B.exSeries(chest.id,'week',4);
  is(wkS.length,4); const last=wkS[3];
  is([last.n,last.sets,last.reps,last.top,last.vol],[2,6,58,45,40*29+45*29]);
  ok(last.stim===20&&last.e1rm>45,'stimulating reps and 1RM are there');
  ok(wkS.slice(0,3).every(r=>r.sets===0),'empty weeks come back empty');
  is(B.exSeries(chest.id,'month',3).length,3);
  is(B.prs(chest.id).hw,45,'records read it');
  is(B.exTrend(chest.id).length,2,'the per-session trend too');
  is(B.exTrend(chest.id)[1].repsTot,29);
  is(B.searchEx('pec machine x').map(e=>e.name)[0],'Pec Machine X','search finds it');
  ok(B.searchEx('шия').some(e=>e.id===c.id),'and by muscle in Ukrainian');
  is(B.exTitle(c.id),'Neck Sled Drag X','a custom name is shown as typed');
  is(B.exTitle('s_back_squat'),'Присідання зі штангою на спині','a built-in shows its Ukrainian name');
  is(B.exTitle('nope'),'—');
});
t('an imported exercise with no muscle does not break search or the series',()=>{
  const {api:B}=boot();
  B.ST.customEx.push({id:'u_imp',name:'Some Hevy Thing',pri:[],sec:[],eq:'other',t:'isolation',custom:true,imported:true});
  is(B.searchEx('hevy').map(e=>e.name),['Some Hevy Thing']);
  is(B.exSeries('u_imp','week',2).length,2);
  is(B.exTitle('u_imp'),'Some Hevy Thing');
});
t('exSeries sums by week and by month from the logged sets',()=>{
  const {api:B}=boot(); const ex=id('Bench Press'), wk=B.weekStart(B.today());
  const mk=(date,sets)=>B.ST.sessions.push({id:'z'+date,date,started:1,week:1,dayIdx:0,dayName:'',fb:{},entries:[{exId:ex,sets}]});
  mk(B.addDays(wk,-7),[S(100,5,0),S(100,5,1),S(60,10,'',{warm:true})]);
  mk(B.addDays(wk,1),[S(105,5,2)]);
  const s=B.exSeries(ex,'week',3);
  is([s[1].sets,s[1].reps,s[1].top,s[1].vol,s[1].stim],[2,10,100,1000,9],'last week, warm-up left out: 5 reps at RIR 0 and 4 at RIR 1');
  is([s[2].sets,s[2].top,s[2].stim],[1,105,3],'this week');
  is(s[0].sets,0);
  is(B.exSeries(ex,'week').length,12,'twelve weeks by default');
  is(B.exSeries(ex,'month').length,12);
});
t('the exercise files keep the layering rule, and every program slot resolves',()=>{
  ['exercise-names.js','exercise-search.js','exercise-detail.js','catalog.js'].forEach(f=>{
    const src=fs.readFileSync(path.join(ROOT,'domain',f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    ok(!/document\.|\$\(|render\(\)|sheet\(|toast\(|window\./.test(src),f+' touches the screen');
  });
  ok(A.programDays('ul4').every(d=>d.slots.every(s=>A.exById(s.exId))),'every program slot resolves');
});
t('the translation layer reaches the Ukrainian names and the long-length texts',()=>{
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Map,document:{documentElement:{}},render(){},
    localStorage:{getItem:()=>null,setItem(){}},save(){return true}};
  vm.createContext(ctx);
  const src=['core/dates.js','core/store.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js','data/i18n.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';ST.settings.lang="en";globalThis.T={tr,DICT,CAT,EXN,LEN_GEOM,LEN2}',ctx);
  const T=ctx.T;
  T.CAT.forEach(e=>is(T.tr(T.EXN[e.id][0]),e.name,'Ukrainian name of '+e.name));
  Object.keys(T.LEN_GEOM).forEach(k=>ok(!CYR.test(T.tr(T.LEN_GEOM[k])),'class '+k+' untranslated'));
  Object.keys(T.LEN2).forEach(k=>ok(!CYR.test(T.tr(T.LEN2[k].says)),'trial '+k+' untranslated'));
  is(T.tr('Присідання зі штангою на спині · 100 кг'),'Back Squat · 100 kg','inside a longer line');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
