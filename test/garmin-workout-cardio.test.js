/* OVERHUMAN — a builder workout (bike, run, swim) as Garmin workout steps
   (domain/garmin-workout.js gwCardio + gwFitSteps)

   FIT profile values (FIT SDK Profile, workout_step; read off the official
   @garmin/fitsdk package's Profile.types):
     intensity       0 active · 2 warmup · 3 cooldown · 4 recovery
     duration_type   0 time (raw ms) · 1 distance (raw cm) · 6 repeat
     target_type     0 speed · 1 heart rate · 2 open · 3 cadence · 4 power
     custom range    power: watts + 1000 (workout_power, wattsOffset 1000)
                     heart rate: beats + 100 (workout_hr, bpmOffset 100)
                     speed: mm/s (custom_target_speed_* scale 1000 on m/s)
   Checked with the official SDK outside the repo (its licence keeps it out of
   it): the steps of every case below that sends (seven workouts) were written
   into a FIT workout file with @garmin/fitsdk's Encoder (file_id, workout with
   its FIT sport, workout_step) and read back with its Decoder — every field
   came back as written, and read through the profile's subfields as
   durationTime 600 s, durationDistance 5000 m, customTargetSpeedLow 3.88 m/s,
   customTargetPowerLow 1220 (220 W past the 1000 offset), heart rate 253
   (153 beats past the 100 offset), cadence 85–95 rpm as the secondary target.

   Every expected step is written out by hand from the rules above.

     node test/garmin-workout-cardio.test.js                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/garmin-ex.js',
  'domain/garmin-workout.js','domain/workout-build.js','domain/swim-drills.js'];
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
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+'\n got  '+JSON.stringify(got)+'\n want '+JSON.stringify(want))}

const A=boot();
const D='2026-03-10';
function fresh(thr){
  A.ST=A.blank(); A.ST.sessions=[]; A.ST.activities=[]; A.ST.daily={}; A.ST.thr={}; A.ST.profile={};
  (thr||[]).forEach((r,i)=>{A.ST.thr['t'+i]=Object.assign({id:'t'+i,sport:'all',from:'2026-01-01',at:1,src:'typed',off:false},r)});
}
const fit=(w,date)=>{const r=A.gwCardio(w,date||D);if(r.err)throw new Error('refused: '+JSON.stringify(r));return A.gwFitSteps(r.model)};
const S=(k,dur,tgt,cad)=>Object.assign({k,dur,tgt:tgt||null},cad?{cad}:{});
const sec=v=>({t:'time',v}), dist=v=>({t:'dist',v});

t('sweet spot at FTP 250: watts + 1000 for the day, three rounds as one repeat step',()=>{
  fresh([{kind:'power',sport:'bike',v:250}]);
  /* warm 10 min 55–65 % → 137.5→138, 162.5→163 W; work 12 min 88–93 % → 220, 232.5→233 W;
     rest 5 min 50–55 % → 125, 137.5→138 W (recovery); cool 10 min 50–55 % → 125, 138 W */
  is(fit(A.stwFromTpl('sweetspot','bike')),[
    {messageIndex:0,intensity:2,durationType:0,durationValue:600000,targetType:4,targetValue:0,customTargetValueLow:1138,customTargetValueHigh:1163},
    {messageIndex:1,intensity:0,durationType:0,durationValue:720000,targetType:4,targetValue:0,customTargetValueLow:1220,customTargetValueHigh:1233},
    {messageIndex:2,intensity:4,durationType:0,durationValue:300000,targetType:4,targetValue:0,customTargetValueLow:1125,customTargetValueHigh:1138},
    {messageIndex:3,durationType:6,durationValue:1,targetValue:3},
    {messageIndex:4,intensity:3,durationType:0,durationValue:600000,targetType:4,targetValue:0,customTargetValueLow:1125,customTargetValueHigh:1138}]);
});
t('run threshold at 4.00 m/s (4:10 per km): speed in mm/s',()=>{
  fresh([{kind:'pace',sport:'run',v:4}]);
  /* warm 70–80 % → 2.80–3.20 m/s; work 97–100 % → 3.88–4.00; rest 60–70 % → 2.40–2.80; cool 65–75 % → 2.60–3.00 */
  is(fit(A.stwFromTpl('threshold','run')),[
    {messageIndex:0,intensity:2,durationType:0,durationValue:600000,targetType:0,targetValue:0,customTargetValueLow:2800,customTargetValueHigh:3200},
    {messageIndex:1,intensity:0,durationType:0,durationValue:600000,targetType:0,targetValue:0,customTargetValueLow:3880,customTargetValueHigh:4000},
    {messageIndex:2,intensity:4,durationType:0,durationValue:120000,targetType:0,targetValue:0,customTargetValueLow:2400,customTargetValueHigh:2800},
    {messageIndex:3,durationType:6,durationValue:1,targetValue:3},
    {messageIndex:4,intensity:3,durationType:0,durationValue:300000,targetType:0,targetValue:0,customTargetValueLow:2600,customTargetValueHigh:3000}]);
});
t('distance in cm, heart rate as beats + 100 with cadence beside it, a repeat inside a repeat',()=>{
  fresh([{kind:'hr',sport:'all',v:170}]);
  /* threshold heart rate 170, typed:
     5 km at 90–95 % → 153, 161.5→162 beats, cadence 85–95 → 500000 cm, 253/262
     2 × [ 3 × [1 min work 100–105 % → 170, 178.5→179; 30 s rest, open] ; 2 min rest 60–70 % → 102, 119 ]
     steps: 0 the 5 km, 1 work, 2 rest, 3 inner repeat (back to 1, ×3), 4 rest, 5 outer repeat (back to 1, ×2) */
  const w={id:'w',name:'Mixed',sport:'bike',steps:[
    S('warm',dist(5000),{m:'hr',lo:90,hi:95},{lo:85,hi:95}),
    {k:'rep',n:2,steps:[{k:'rep',n:3,steps:[S('work',sec(60),{m:'hr',lo:100,hi:105}),S('rest',sec(30))]},S('rest',sec(120),{m:'hr',lo:60,hi:70})]}]};
  is(fit(w),[
    {messageIndex:0,intensity:2,durationType:1,durationValue:500000,targetType:1,targetValue:0,customTargetValueLow:253,customTargetValueHigh:262,
      secondaryTargetType:3,secondaryTargetValue:0,secondaryCustomTargetValueLow:85,secondaryCustomTargetValueHigh:95},
    {messageIndex:1,intensity:0,durationType:0,durationValue:60000,targetType:1,targetValue:0,customTargetValueLow:270,customTargetValueHigh:279},
    {messageIndex:2,intensity:4,durationType:0,durationValue:30000,targetType:2},
    {messageIndex:3,durationType:6,durationValue:1,targetValue:3},
    {messageIndex:4,intensity:4,durationType:0,durationValue:120000,targetType:1,targetValue:0,customTargetValueLow:202,customTargetValueHigh:219},
    {messageIndex:5,durationType:6,durationValue:1,targetValue:2}]);
});
t('a swim at critical speed 1.20 m/s; the rest with no target is open; cadence alone is the target',()=>{
  fresh([{kind:'css',sport:'swim',v:1.2}]);
  /* warm 75–85 % → 0.90–1.02 m/s; work 98–102 % → 1.176–1.224; rest 1 min open; cool 70–80 % → 0.84–0.96 */
  const st=fit(A.stwFromTpl('threshold','swim'));
  is(st[0],{messageIndex:0,intensity:2,durationType:0,durationValue:480000,targetType:0,targetValue:0,customTargetValueLow:900,customTargetValueHigh:1020});
  is(st[1],{messageIndex:1,intensity:0,durationType:0,durationValue:300000,targetType:0,targetValue:0,customTargetValueLow:1176,customTargetValueHigh:1224});
  is(st[2],{messageIndex:2,intensity:4,durationType:0,durationValue:60000,targetType:2});
  is(st[3],{messageIndex:3,durationType:6,durationValue:1,targetValue:5});
  is(st[4].customTargetValueLow+'/'+st[4].customTargetValueHigh,'840/960');
  fresh([]);
  is(fit({id:'c',name:'Spin',sport:'bike',steps:[S('work',sec(300),null,{lo:90,hi:100})]}),
    [{messageIndex:0,intensity:0,durationType:0,durationValue:300000,targetType:3,targetValue:0,customTargetValueLow:90,customTargetValueHigh:100}]);
});
t('watts are those of the threshold in force on the day: 250 until 31 May, 300 from 1 June',()=>{
  fresh([{kind:'power',sport:'bike',v:250},{kind:'power',sport:'bike',v:300,from:'2026-06-01',at:2}]);
  const w={id:'x',name:'',sport:'bike',steps:[S('work',sec(600),{m:'power',lo:100,hi:100})]};
  is(fit(w,'2026-05-31')[0].customTargetValueLow,1250);
  is(fit(w,'2026-06-01')[0].customTargetValueLow,1300);
});

/* ---------- refusals ---------- */
t('no FTP: refused with what is missing, never watts made up',()=>{
  fresh([]);
  is(A.gwCardio(A.stwFromTpl('sweetspot','bike'),D),{err:'thr',need:'power'});
  is(A.gwCardio(A.stwFromTpl('threshold','run'),D),{err:'thr',need:'pace'});
  /* heart rate with nothing to anchor it: no typed max or threshold, no birthday, no activities */
  is(A.gwCardio({id:'h',name:'',sport:'run',steps:[S('work',sec(600),{m:'hr',lo:80,hi:90})]},D),{err:'thr',need:'hr'});
});
t('empty, a strength sport, a bad step: the builder\'s own codes',()=>{
  fresh([{kind:'power',sport:'bike',v:250}]);
  is(A.gwCardio({id:'e',name:'',sport:'bike',steps:[]},D),{err:'empty'});
  is(A.gwCardio({id:'s',name:'',sport:'strength',steps:[S('work',sec(60))]},D),{err:'sport'});
  is(A.gwCardio({id:'d',name:'',sport:'bike',steps:[S('work',sec(-5))]},D),{err:'dur'});
  is(A.gwCardio(null,D),{err:'sport'});
});
t('more than 100 FIT steps is refused rather than cut; 9 rounds of 50 steps (450 on the watch) is 51 FIT steps and goes',()=>{
  fresh([]);
  const many=Array.from({length:101},()=>S('work',sec(60)));
  is(A.gwCardio({id:'l',name:'',sport:'bike',steps:many},D),{err:'long'});
  const r=A.gwCardio({id:'r',name:'',sport:'bike',steps:[{k:'rep',n:9,steps:Array.from({length:50},()=>S('work',sec(5)))}]},D);
  ok(!r.err,'refused '+JSON.stringify(r)); is(A.gwFitSteps(r.model).length,51);
});
t('the name is cut to 60 characters; a strength day is drawn exactly as before',()=>{
  fresh([]);
  is(A.gwCardio({id:'n',name:'x'.repeat(80),sport:'bike',steps:[S('work',sec(60))]},D).model.name.length,60);
  is(A.gwFitSteps({name:'d',sport:'strength',steps:[{repeat:2,steps:[{kind:'exercise',name:'Plank',cat:19,sub:null,sec:30},{kind:'rest',sec:30}]}]}),[
    {messageIndex:0,intensity:0,wktStepName:'Plank',durationType:0,durationValue:30000,exerciseCategory:19},
    {messageIndex:1,intensity:1,durationType:0,durationValue:30000},
    {messageIndex:2,durationType:6,durationValue:0,targetValue:2}]);
});

/* ---------- property: what the watch runs is what the builder holds ----------
   An independent player of FIT steps (repeat = go back to step `durationValue`
   until done `targetValue` times, counting each repeat step on its own) must
   give the builder's own expansion (stwFlat): the same kinds, durations and
   targets, in the same order, for random workouts with repeats nested 3 deep. */
function play(steps){
  const out=[], left={};
  for(let i=0;i<steps.length;){
    const s=steps[i];
    if(s.durationType===6){
      if(left[i]==null)left[i]=s.targetValue-1;
      if(left[i]>0){left[i]--;
        for(let j=s.durationValue;j<i;j++)if(steps[j].durationType===6)delete left[j];
        i=s.durationValue;continue}
      delete left[i]; i++; continue;
    }
    out.push(s); i++;
  }
  return out;
}
let seed=7; const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
function randNodes(depth){
  const n=1+rnd(3), out=[];
  for(let i=0;i<n;i++){
    if(depth<3&&rnd(3)===0){out.push({k:'rep',n:1+rnd(4),steps:randNodes(depth+1)});continue}
    const k=['warm','work','rest','cool'][rnd(4)], m=['power','hr',null][rnd(3)];
    const lo=40+rnd(80);
    out.push(S(k,rnd(2)?sec(10+rnd(600)):dist(100+rnd(5000)),m?{m,lo,hi:lo+rnd(20)}:null,rnd(4)?null:{lo:60,hi:60+rnd(40)}));
  }
  return out;
}
t('property: 300 random workouts play back on the watch as the builder expands them',()=>{
  fresh([{kind:'power',sport:'bike',v:280},{kind:'hr',sport:'all',v:165}]);
  const INT={warm:2,work:0,rest:4,cool:3};
  for(let k=0;k<300;k++){
    const w={id:'p'+k,name:'',sport:'bike',steps:randNodes(1)};
    const r=A.gwCardio(w,D); if(r.err){ok(r.err==='long','only too long may be refused: '+JSON.stringify(r));continue}
    const got=play(A.gwFitSteps(r.model)), want=A.stwFlat(w.steps);
    is(got.length,want.length,'case '+k+' length');
    want.forEach(function(s,i){
      const g=got[i];
      is(g.intensity,INT[s.k],'case '+k+' step '+i+' intensity');
      is(g.durationType===0?g.durationValue/1000:g.durationValue/100,s.dur.v,'case '+k+' step '+i+' duration');
      if(s.tgt){const thr=s.tgt.m==='power'?280:165, off=s.tgt.m==='power'?1000:100;
        is(g.customTargetValueLow,Math.round(thr*s.tgt.lo/100)+off,'case '+k+' low');
        is(g.customTargetValueHigh,Math.round(thr*s.tgt.hi/100)+off,'case '+k+' high')}
      else is(g.targetType,s.cad?3:2,'case '+k+' open or cadence');
    });
  }
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
