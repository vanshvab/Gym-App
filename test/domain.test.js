/* OVERHUMAN — domain tests
   Runs core/ and domain/ in plain Node, with no DOM and no browser: the proof
   that the layering rule in ARCHITECTURE.md holds, and the worked examples the
   engine's arithmetic is checked against.

     node test/domain.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','domain/muscles.js','domain/catalog.js','domain/stimulus.js',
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

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
