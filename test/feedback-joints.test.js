/* OVERHUMAN — how a workout went: the load question and the joints question
   (Ivan, 21 Dec: step 1 variant B, steps 2–3 as on the picture he approved)

   The load is RP's third question beside soreness and pump (meso.js setChange,
   @source S200). A joint that hurt is asked per movement after Save
   (sess.jp, meso.js jpHurt / applyFeedback, swap.js jpOffers, @source S201).
   Every expected value is read off the ADD table by hand
   (ADD = {'00':[2,2,1], '01':[2,1,0], '10':[2,1,1], '11':[1,1,0]}, [soreness][perf] → by pump 0,1,2),
   or counted from the sessions written here.

     node test/feedback-joints.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/week-flow.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/swap.js','domain/learn-obs.js',
  'data/strings/mus.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

const A=boot();
const id=n=>{const e=A.CAT.find(e=>e.name===n);if(!e)throw new Error('no '+n+' in the catalogue');return e.id};
const S=(w,reps,rir)=>({w,reps,rir,done:true,warm:false,fail:rir===0});

/* ---------- the load answer (S200) ---------- */
t('"too little" lets the add go to the top of the range, as a weak pump does',()=>{
  is(A.setChange(0,0,2),{d:2,why:'add'},'pump maximal alone: ADD 00 by pump 2 = 2 a week');
  is(A.setChange(0,0,2,0),{d:3,why:'add'},'with load too little: ADD 00 by pump 0 = 3 a week');
  is(A.setChange(1,1,2),{d:0,why:'enough'},'ADD 11 by pump 2 = 0');
  is(A.setChange(1,1,2,0),{d:1,why:'add'},'ADD 11 by pump 0 = 1');
});
t('"just right" changes nothing',()=>{
  for(const s of [0,1])for(const p of [0,1])for(const u of [0,1,2])is(A.setChange(s,p,u,1),A.setChange(s,p,u),'sore '+s+' perf '+p+' pump '+u);
});
t('"too much" holds the sets: no add this week',()=>{
  is(A.setChange(0,0,0,2),{d:0,why:'heavy'},'would have been +3');
  is(A.setChange(1,0,1,2),{d:0,why:'heavy'},'would have been +1');
});
t('the load never takes a set away — only soreness and measured reps do',()=>{
  is(A.setChange(3,2,1,2),{d:-1,why:'sorehard'},'still sore and struggling: the one removal stays, unchanged');
  is(A.setChange(3,2,1,0),{d:-1,why:'sorehard'},'too little does not cancel a measured removal either');
  is(A.setChange(0,3,0,0),{d:0,why:'drop'},'a measured miss is still a miss');
  for(const s of [0,1,2,3])for(const p of [0,1,2,3])for(const u of [0,1,2])for(const l of [0,1,2]){
    const a=A.setChange(s,p,u,l).d, b=A.setChange(s,p,u).d;
    ok(a>=0||b<0,'the load answer took a set away at '+[s,p,u,l]);
  }
});
t('no pump answer is no reading, whatever the load',()=>{
  is(A.setChange(0,0,null,0),{d:0,why:'nodata'});
  is(A.setChange(null,0,0,0),{d:0,why:'nodata'});
});

/* ---------- a joint that hurt: the add goes elsewhere (S201 for the offer) ---------- */
function block(){
  const B=boot();
  const m=B.newMeso({name:'T',weeks:5,days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  B.activateMeso(m);
  let n=0;
  const run=(week,day,fb,jp)=>{
    const rows={'Dumbbell Bench Press':[30,10,3],'Cable Fly':[15,15,3],'Lat Pulldown':[60,10,3],'Incline Dumbbell Press':[26,10,3],'Seated Cable Row':[60,10,3]};
    const d={id:'s'+(++n),date:B.addDays(B.today(),-60+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=B.exById(sl.exId),r=rows[e.name];return{exId:sl.exId,sets:[S(r[0],r[1],r[2]),S(r[0],r[1],r[2])]}})};
    if(jp)d.jp=jp;
    B.ST.draft=d;return B.commitSession(d,{now:Date.now()+n*1000});
  };
  return{B,m,run};
}
/* Week 2 of a 5-week block: target RIR 2 (rirSchedule 3,2,2,1,0). The same weight and
   reps at RIR 3 as week 1: margin = 10 + 3 − 10 = 3, under target + 2 = 4, so perf 1.
   Soreness 0, perf 1, pump 0 → ADD '01' by pump 0 = +1 chest set for the week (sets a week, main e353449cb);
   day B also trains chest and is not done in week 2, so day A takes ceil(1 / 2) = 1, from week 3. */
t('without a joint answer, the +1 goes to the movement with fewer sets first',()=>{
  const {B,m,run}=block();
  run(1,0);run(1,1);
  const r=run(2,0,{chest:{sore:0,pump:0}}).report.find(x=>x.k==='chest');
  is([r.why,r.d],['add',1]);
  is([m.days[0].slots[0].ws[2],m.days[0].slots[1].ws[2]],[3,3],'bench stays at 3, fly 2→3');
});
t('"a bit" on the fly: the set goes to the bench press, not to the fly',()=>{
  const {B,m,run}=block();
  run(1,0);run(1,1);
  const fly=id('Cable Fly');
  const res=run(2,0,{chest:{sore:0,pump:0}},{[fly]:1});
  const r=res.report.find(x=>x.k==='chest');
  is([r.why,r.d],['add',1]);
  is([m.days[0].slots[0].ws[2],m.days[0].slots[1].ws[2]],[4,2],'bench 3→4, fly stays at 2');
  is(B.ST.sessions.find(s=>s.week===2&&s.dayIdx===0).jp,{[fly]:1},'the answer is stored on the session');
});
t('every chest movement of the day hurt: the add has nowhere to go',()=>{
  const {B,m,run}=block();
  run(1,0);run(1,1);
  const r=run(2,0,{chest:{sore:0,pump:0}},{[id('Cable Fly')]:2,[id('Dumbbell Bench Press')]:1}).report.find(x=>x.k==='chest');
  is([r.why,r.d],['joint',0]);
  is([m.days[0].slots[0].ws[2],m.days[0].slots[1].ws[2]],[3,2],'nothing added');
});
t('"no" (0) is an answer that blocks nothing',()=>{
  const {B,m,run}=block();
  run(1,0);run(1,1);
  run(2,0,{chest:{sore:0,pump:0}},{[id('Cable Fly')]:0});
  is([m.days[0].slots[0].ws[2],m.days[0].slots[1].ws[2]],[3,3],'the fly, with fewer sets, takes the set as with no answer');
});
t('a movement swapped in the workout: the plan slot it stood in for is spared too',()=>{
  const B=boot();
  ok(eq(B.jpHurt({entries:[{exId:'x',was:'y',sets:[]},{exId:'z',sets:[]}],jp:{x:1,z:0}}),['x','y']),'x hurt, it stood in for y; z said no');
});

/* ---------- the offer after Save ---------- */
function hist(B,exId,answers){            // answers oldest first: 1 / 2 / null
  B.ST.sessions=answers.map((a,i)=>({id:'h'+i,date:B.addDays(B.today(),-answers.length+i),ended:1e12+i*864e5,mesoId:'m',week:1,dayIdx:0,
    entries:[{exId,sets:[S(30,10,2)]}],jp:a==null?undefined:{[exId]:a}})).reverse();
  return B.ST.sessions[0];
}
t('"a bit" once is not offered; twice in a row is, with the rules\' first stand-in',()=>{
  const B=boot(), ex=id('Bench Press');
  is(B.jpOffers(hist(B,ex,[null,1])),[],'once');
  const o=B.jpOffers(hist(B,ex,[1,1]));
  is(o.length,1);is([o[0].exId,o[0].lvl,o[0].n],[ex,1,2]);
  is(o[0].to,B.swapCandidates(ex,{taken:[ex],max:1})[0].id,'the same candidate the swap screen puts first');
  is(B.jpOffers(hist(B,ex,[1,0,1])),[],'a session with "no" in between breaks the run');
});
t('"it hurt" once is offered at once',()=>{
  const B=boot(), ex=id('Bench Press');
  const last=hist(B,ex,[null,2]), o=B.jpOffers(last);
  is([o.length,o[0].lvl,o[0].n],[1,2,1]);
  B.jpKeep(ex);B.ST.learn.dec['jp:'+ex].at=last.ended+1;
  is(B.jpOffers(last),[],'kept after it: that session does not ask again');
});
t('"keep" is stamped and not asked again for that run; a new run after it is',()=>{
  const B=boot(), ex=id('Bench Press');
  const last=hist(B,ex,[1,1]);
  B.jpKeep(ex);
  const dec=B.ST.learn.dec['jp:'+ex];
  is(dec.choice,'keep');ok(typeof dec.at==='number','a decision carries when it was made (SYNC_DECISIONS learn.dec.*)');
  dec.at=last.ended+1;
  is(B.jpOffers(last),[],'the same session after keep');
  /* two more painful sessions after the keep */
  B.ST.sessions.unshift({id:'n1',date:B.today(),ended:dec.at+1000,entries:[{exId:ex,sets:[S(30,10,2)]}],jp:{[ex]:1}});
  is(B.jpOffers(B.ST.sessions[0]),[],'one after the keep is not a run yet');
  B.ST.sessions.unshift({id:'n2',date:B.today(),ended:dec.at+2000,entries:[{exId:ex,sets:[S(30,10,2)]}],jp:{[ex]:1}});
  is(B.jpOffers(B.ST.sessions[0]).length,1,'two after it are');
});
t('"replace" puts the stand-in in every slot that held the movement, and undo puts it back',()=>{
  const B=boot(), ex=id('Dumbbell Bench Press'), to=id('Incline Dumbbell Press');
  const m=B.newMeso({name:'T',weeks:4,days:[{name:'A',slots:[{exId:ex,sets:3,repLow:6,repHigh:10},{exId:id('Lat Pulldown'),sets:3}]},{name:'B',slots:[{exId:ex,sets:2}]}]});
  const was=B.jpSwapPlan(m,ex,to);
  is(was.length,2,'two slots held it');
  is([m.days[0].slots[0].exId,m.days[1].slots[0].exId],[to,to]);
  is([m.days[0].slots[0].repLow,m.days[0].slots[0].repHigh],[6,10],'a rep range the lifter set stays');
  B.jpSwapUndo(m,was);
  is([m.days[0].slots[0].exId,m.days[1].slots[0].exId],[ex,ex]);
});

/* ---------- the joint named under "It hurt" (Ivan, 21 Dec: one tap to name it) ---------- */
t('lower back named on a barbell row: the stand-in is the chest-supported row, which does not load the lower back',()=>{
  /* Barbell Row's rules' first stand-in is Pendlay Row (erectors among its helpers); Chest Supported Row
     helps with rear delts, biceps and traps — no erectors, the muscle INJURY_AREAS.back names. */
  const B=boot(), ex=id('Barbell Row');
  const last=hist(B,ex,[null,2]);
  is(B.exById(B.jpOffers(last)[0].to).name,'Pendlay Row','no joint named: the rules\' first');
  last.jpj={[ex]:'back'};
  const o=B.jpOffers(last)[0];
  is([B.exById(o.to).name,o.area],['Chest Supported Row','back']);
  ok((B.exById(o.to).pri.concat(B.exById(o.to).sec)).indexOf('erectors')<0,'the stand-in spares the erectors');
});
t('a joint no stand-in can spare keeps the rules\' first: elbow on a bench press (every press uses the triceps)',()=>{
  const B=boot(), ex=id('Bench Press');
  const last=hist(B,ex,[null,2]); last.jpj={[ex]:'elbow'};
  const o=B.jpOffers(last)[0];
  is(o.to,B.swapCandidates(ex,{taken:[ex],max:1})[0].id);
  is(o.area,'elbow','the joint still goes with the offer, for the injury it records');
});
t('a joint that is not one of the six, or cleared to an empty value, is no joint',()=>{
  const B=boot(), ex=id('Barbell Row');
  is(B.jpArea({jpj:{[ex]:''}},ex),null);
  is(B.jpArea({jpj:{[ex]:'neckA'}},ex),null,'only the six on the picker');
  is(B.jpArea({jpj:{[ex]:'knee'}},ex),'knee');
  is(B.JP_JOINTS,['shoulder','elbow','wrist','back','hip','knee']);
  B.JP_JOINTS.forEach(a=>ok(B.INJURY_AREAS[a],a+' is an injury area the swap and the profile know'));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
