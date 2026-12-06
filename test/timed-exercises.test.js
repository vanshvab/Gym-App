/* OVERHUMAN — a warm-up is ten minutes, not one repetition.

   Ivan opened a day in his plan and the slot said:

       Warm Up      Reps 1-1
                    Rest 2:30

   A warm-up has no repetitions and nothing to recover from. What a movement
   records was guessed from its name, and only for a movement the lifter had
   made himself — anything else was weight times reps, whatever it was. No
   name pattern knows what "Warm Up" is, so the catalogue says it instead:
   `dur`, one block of minutes.

   The rows below are Ivan's own Hevy export (test/fixtures/real), read as
   the file stands. His six warm-ups are logged the way Hevy logs them —
   `duration_seconds` and nothing else, 274 to 661 seconds — which is the
   evidence that this is one block of time and never a repetition. The
   expected values are read off that file here in the test, not off what the
   app produces.                                                           */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
const DOM=path.join(ROOT,'public','js','domain');

const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Date};
vm.createContext(ctx);
['muscles.js','catalog.js','exercise-detail.js','exercise-search.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(DOM,f),'utf8'),ctx));
vm.runInContext('globalThis.__o={CAT,exTrack,trackSlot,trackVolume,trackHasSets,trackHasReps,setHasWork,EX_TRACKS};',ctx);
const A=ctx.__o;

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* ---------- Ivan's own export ---------- */
const CSV=fs.readFileSync(path.join(ROOT,'test','fixtures','real','hevy-ivan-anon.csv'),'utf8');
function rows(){
  const lines=CSV.split('\n').filter(Boolean), head=split(lines[0]);
  return lines.slice(1).map(function(l){
    const c=split(l), o={};
    head.forEach(function(h,i){o[h]=c[i]});
    return o;
  });
}
/* A CSV reader that knows about quotes, because the titles contain commas. */
function split(line){
  const out=[]; let cur='', q=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch==='"'){ if(q&&line[i+1]==='"'){cur+='"';i++} else q=!q }
    else if(ch===','&&!q){out.push(cur);cur=''}
    else cur+=ch;
  }
  out.push(cur); return out;
}
const R=rows();
const warm=R.filter(function(x){return x.exercise_title==='Warm Up'});

t('the fixture really holds his warm-ups, logged as time and nothing else',function(){
  ok(warm.length>=6,'expected his six warm-ups in the export, found '+warm.length);
  const secs=warm.map(function(x){return +x.duration_seconds});
  ok(secs.every(function(s){return s>0}),'a warm-up with no duration: '+secs.join(','));
  ok(warm.every(function(x){return !x.reps&&!x.weight_kg}),
    'the export has reps or a weight on a warm-up, which would make this test about something else');
  /* Between four and eleven minutes, which is what a warm-up is. */
  ok(Math.min.apply(null,secs)>=240&&Math.max.apply(null,secs)<=720,
    'his warm-ups are not minutes-long blocks: '+secs.join(','));
});

t('a warm-up records one block of time, not reps',function(){
  const ex=A.CAT.filter(function(e){return e.name==='Warm Up'})[0];
  ok(ex,'the catalogue has no Warm Up, so an imported one has nothing to match');
  is(A.exTrack(ex),'dur','this is what put "Reps 1-1" on his screen');
  is(A.trackHasReps('dur'),false);
  is(A.trackHasSets('dur'),false,'a warm-up in three sets is not a warm-up');
});

t('and the block it suggests is ten minutes, in one piece',function(){
  const s=A.trackSlot('dur');
  is([s.sets,s.sec],[1,600]);
});

t('a cool-down, stretching and mobility are the same kind',function(){
  ['Cool Down','Stretching','Mobility','Foam Rolling'].forEach(function(n){
    const e=A.CAT.filter(function(x){return x.name===n})[0];
    ok(e,'no catalogue entry for '+n);
    is(A.exTrack(e),'dur',n+' records the wrong thing');
  });
});

t('the cardio machines record distance and time',function(){
  ['Treadmill','Stationary bike','Elliptical','Rowing Machine','Stair Climber'].forEach(function(n){
    const e=A.CAT.filter(function(x){return x.name===n})[0];
    ok(e,'no catalogue entry for '+n);
    is(A.exTrack(e),'dist',n+' records the wrong thing');
  });
});

t('none of them counts as volume against MEV or MRV',function(){
  const counted=A.CAT.filter(function(e){return !A.trackVolume(A.exTrack(e))&&e.pri.length});
  is(counted.map(function(e){return e.name}),[],'a timed movement claims a muscle, so it would be counted as sets');
  is(A.trackVolume('dur'),false);
  is(A.trackVolume('dist'),false);
  is(A.trackVolume('wr'),true,'ordinary lifts must still count');
  is(A.trackVolume('time'),true,'a plank is work on a muscle and still counts');
});

t('a block of time is done when it has time on it',function(){
  is(A.setHasWork({sec:600},'dur'),true);
  is(A.setHasWork({sec:0},'dur'),false);
  is(A.setHasWork({reps:10,sec:0},'dur'),false,'reps on a warm-up are not work, they are a bug');
});

/* The one that keeps it honest: nothing in the catalogue says it is timed
   and then asks for a weight. */
t('every movement that is a lift still records weight and reps',function(){
  const odd=A.CAT.filter(function(e){
    return e.pri.length&&!A.trackVolume(A.exTrack(e));
  }).map(function(e){return e.name});
  is(odd,[],'a movement that trains a muscle was marked as not being volume');
  ok(A.EX_TRACKS.indexOf('dur')>=0,'the kind is not registered, so stored data could not be validated against it');
});

/* ---------- what is already stored ----------
   The bug is in Ivan's saved plan, not only on his screen, so it has to be
   put right where state arrives rather than hidden by the drawing code.
   The plan below is the shape his was in: a Warm Up slot written as weight
   x reps, three sets a week, and a logged entry with reps on it. */
const vm2=require('vm');
function app(){
  const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Date,
    save:function(){return true}};
  vm2.createContext(ctx);
  ['muscles.js','catalog.js','exercise-detail.js','exercise-search.js'].forEach(function(f){
    vm2.runInContext(fs.readFileSync(path.join(DOM,f),'utf8'),ctx)});
  /* exById lives in core/store.js, which is not part of the domain boot;
     the catalogue is all this needs, so it is given the same lookup the app
     has for a built-in movement. */
  vm2.runInContext('globalThis.exById=function(id){return CAT.filter(function(e){return e.id===id})[0]||null};'+
    'globalThis.__a={fixTimedRecords,exTrack,trackHasSets,trackVolume,exById};',ctx);
  return ctx.__a;
}
const W='s_warm_up';
function storedTheOldWay(){
  return{
    mesos:[{id:'m1',weeks:4,days:[{name:'D1',slots:[
      {exId:W,repLow:1,repHigh:1,rest:150,ws:[3,3,3,3],dl:2},
      {exId:'s_bench_press',repLow:5,repHigh:10,rest:180,ws:[3,3,4,4],dl:2}]}]}],
    sessions:[{id:'s1',date:'2026-04-05',entries:[
      {exId:W,sets:[{w:'',reps:1,rir:'',sec:303,done:true},{w:'',reps:1,rir:'',sec:0,done:false}],
       tgt:{w:null,reps:1,rir:2,lo:1,hi:1}},
      {exId:'s_bench_press',sets:[{w:80,reps:8,rir:2,done:true}],tgt:{w:80,reps:8,rir:2,lo:5,hi:10}}]}],
    draft:null};
}

t('a warm-up already saved as reps is put right where the state arrives',function(){
  const A2=app(), st=storedTheOldWay();
  const n=A2.fixTimedRecords(st);
  ok(n>0,'nothing was corrected, so the plan on his phone would still say Reps 1-1');
  const sl=st.mesos[0].days[0].slots[0];
  is(sl.ws,[1,1,1,1],'a warm-up cannot be progressed by adding a set to it');
  is(sl.dl,1,'and it is not halved on a deload');
  ok(sl.sec>0,'the block has no length, so there is nothing to time');
  is(sl.sec,600,'the block should be the ten minutes the kind suggests');
});

t('and the lift beside it is left exactly as it was',function(){
  const A2=app(), st=storedTheOldWay();
  A2.fixTimedRecords(st);
  const sl=st.mesos[0].days[0].slots[1];
  is([sl.repLow,sl.repHigh,sl.ws,sl.dl],[5,10,[3,3,4,4],2],'an ordinary lift was changed');
  const en=st.sessions[0].entries[1];
  is([en.sets[0].w,en.sets[0].reps,en.sets[0].rir],[80,8,2],'a logged bench press lost its numbers');
});

t('a logged warm-up keeps its time and loses what it never had',function(){
  const A2=app(), st=storedTheOldWay();
  A2.fixTimedRecords(st);
  const en=st.sessions[0].entries[0];
  is(en.sets.length,1,'one block, not several');
  is(en.sets[0].sec,303,'the time he actually spent was lost');
  is([en.sets[0].reps,en.sets[0].w,en.sets[0].rir],['','',''],'reps, weight or effort left on a warm-up');
  is([en.tgt.lo,en.tgt.hi,en.tgt.reps,en.tgt.rir],[null,null,null,null],'the target still asks for reps');
});

t('running it twice changes nothing the second time',function(){
  const A2=app(), st=storedTheOldWay();
  A2.fixTimedRecords(st);
  const once=JSON.stringify(st);
  const again=A2.fixTimedRecords(st);
  is(again,0,'it corrected something on a second pass, so it is not settled');
  is(JSON.stringify(st),once,'the state moved on a second pass');
});

/* The standing claim, over everything stored. */
t('nothing timed anywhere in the state carries reps',function(){
  const A2=app(), st=storedTheOldWay();
  A2.fixTimedRecords(st);
  const bad=[];
  const check=function(where,en){
    if(A2.trackHasSets(A2.exTrack(A2.exById(en.exId))))return;
    (en.sets||[]).forEach(function(s,i){
      if(s.reps!==''&&s.reps!=null)bad.push(where+' set '+(i+1)+' reps='+s.reps);
      if(s.w!==''&&s.w!=null)bad.push(where+' set '+(i+1)+' weight='+s.w);
    });
  };
  (st.sessions||[]).forEach(function(x){(x.entries||[]).forEach(function(e){check('session '+x.date,e)})});
  if(st.draft)(st.draft.entries||[]).forEach(function(e){check('the workout in progress',e)});
  is(bad,[],'a block of time is carrying repetitions:');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
