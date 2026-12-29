/* OVERHUMAN — a plan day as a Garmin workout
   What the watch shows is a list of steps. The shape here is the FIT protocol's
   own workout model (FIT SDK profile, message workout_step), which is public and
   is what Garmin devices run; the Training API carries the same steps. The JSON
   the Training API wants around them is documented only in the Garmin Developer
   Portal, so it is written in one place on the server, not here.

   A day becomes, per exercise (a superset: per group of exercises):
     repeat N times:  exercise step (reps or time, weight if the app suggests one)
                      rest step (the slot's rest, seconds)
   Exercise codes come from GX_MAP (domain/garmin-ex.js): category and, where
   Garmin has the very movement, its name. A movement of the lifter's own or one
   Garmin has no category for goes as a step with the name only.

   FIT field values used (profile types):
     intensity        0 active, 1 rest
     duration_type    0 time (value in ms), 29 reps (value = reps),
                      6 repeat until steps complete (value = first step to repeat,
                        target_value = how many times)
   Values are in the units the FIT SDK reads and writes them (its Encoder and
   Decoder): exercise_weight in kilograms (the SDK applies the profile's ×100
   scale itself), duration_value as the profile's raw value (ms for time).

   A cardio workout from the builder (domain/workout-build.js, ST.stw) becomes
   the same kind of list, its repeats as repeat steps (nested repeats nest):
     intensity        2 warmup, 0 active (work), 4 recovery (rest), 3 cooldown
     duration_type    0 time (ms), 1 distance (raw cm: the profile's ×100)
     target_type      4 power, 1 heart rate, 0 speed, 3 cadence, 2 open;
                      target_value 0 = a custom range in
                      custom_target_value_low / _high, raw:
                        power   watts + 1000   (type workout_power: 0–1000 is % FTP)
                        heart   beats + 100    (type workout_hr: 0–100 is % of max)
                        speed   mm/s           (the profile's ×1000 on m/s)
                        cadence rpm
     cadence beside another target goes in secondary_target_* (fields 19–22).
   Targets go in absolute units for the day the workout is sent for (stwAbs):
   the watch has no idea of our thresholds, and a percent of FTP would be read
   against the watch's own.
   Pure: data in, data out. No DOM, no state. */

const GW_ACTIVE=0, GW_REST=1, GW_TIME=0, GW_REPS=29, GW_REPEAT=6;
const GW_MAX_STEPS=100;          // a FIT workout holds at most this many steps here
const GW_OPEN=5;                 // until the Lap button (FIT SDK profile, wkt_step_duration) @source S355
const GW_DIST=1, GW_T_SPEED=0, GW_T_HR=1, GW_T_OPEN=2, GW_T_CAD=3, GW_T_POWER=4;
/* A swim's drill: the stroke "drill" (a kick too: the watch counts no strokes then) or freestyle for a pull, and the one piece of
   kit a step can name (FIT SDK profile: wkt_step_target swim_stroke, swim_stroke, workout_equipment). @source S596 */
const GW_T_STROKE=11, GW_STROKE={drill:4,free:0}, GW_EQ={fins:1,board:2,paddles:3,buoy:4};
/* A pull names its buoy, a kick its board, a drill the fins: paddles are never the one piece written. */
const GW_EQ_FIRST=['buoy','board','fins'];
const GW_INTENSITY={warm:2,work:GW_ACTIVE,recover:4,cool:3};
const GW_OFFSET={power:1000,hr:100};                 // workout_power / workout_hr offsets
const GW_FIT_SPORT={run:1,bike:2,swim:5,strength:10};   // FIT sport, for the workout message

/* One day. slots: the plan day's slots; o.sets(i) → sets for slot i this week;
   o.load(exId) → {w, reps} suggested, or null; o.timed(exId) → seconds if the
   movement is held for time; o.name(exId) → the movement's name. */
function gwDay(title,slots,o){
  const groups=[];
  (slots||[]).forEach((sl,i)=>{
    const n=Math.max(0,Math.round(o.sets(i)||0)); if(!n||!sl||!sl.exId)return;
    const last=groups[groups.length-1];
    if(sl.ss&&last&&last.ss===sl.ss){last.items.push({sl,i});last.n=Math.max(last.n,n);return}
    groups.push({ss:sl.ss||null,n,items:[{sl,i}]});
  });
  const steps=groups.map(g=>({repeat:g.n,steps:g.items.map(({sl})=>gwExercise(sl,o)).concat(
    [{kind:'rest',sec:Math.max(0,Math.round(+g.items[g.items.length-1].sl.rest||0))}])}));
  return{name:String(title||'').slice(0,60),sport:'strength',steps};
}
function gwExercise(sl,o){
  const m=(typeof GX_MAP!=='undefined'&&GX_MAP[sl.exId])||null;
  const st={kind:'exercise',exId:sl.exId,name:String(o.name(sl.exId)||'').slice(0,50),
    cat:m?m[0]:null,sub:m&&m.length>1?m[1]:null};
  const sec=o.timed&&o.timed(sl.exId);
  if(sec)st.sec=Math.round(sec);
  else{
    const s=o.load&&o.load(sl.exId);
    st.reps=Math.max(1,Math.round(s&&s.reps||sl.repLow||sl.repHigh||8));
    if(sl.repLow&&sl.repHigh&&sl.repHigh>sl.repLow)st.range=[sl.repLow,sl.repHigh];
    if(s&&s.w>0)st.kg=Math.round(s.w*100)/100;
  }
  return st;
}
/* The model as FIT workout_step messages, in order. A repeat comes AFTER the
   steps it repeats and points back at the first of them; a repeat inside a
   repeat does the same, so the outer one points back past the inner. */
function gwFitSteps(model){
  const out=[];
  (function emit(nodes){
    for(const g of nodes||[]){
      if(Array.isArray(g.steps)){
        const from=out.length; emit(g.steps);
        if(g.repeat>1)out.push({messageIndex:out.length,durationType:GW_REPEAT,durationValue:from,targetValue:g.repeat});
      }else out.push(gwFitStep(g,out.length));
    }
  })(model&&model.steps);
  return out.length>GW_MAX_STEPS?null:out;
}
function gwFitStep(s,i){
  if(s.kind==='rest')return{messageIndex:i,intensity:GW_REST,durationType:GW_TIME,durationValue:s.sec*1000};
  if(s.kind==='exercise'){
    const f={messageIndex:i,intensity:GW_ACTIVE,wktStepName:s.name};
    if(s.sec){f.durationType=GW_TIME;f.durationValue=s.sec*1000}else{f.durationType=GW_REPS;f.durationValue=s.reps}
    if(s.cat!=null)f.exerciseCategory=s.cat;
    if(s.sub!=null)f.exerciseName=s.sub;
    if(s.kg)f.exerciseWeight=s.kg;
    return f;
  }
  const f={messageIndex:i,intensity:GW_INTENSITY[s.kind]};
  if(s.lap){f.durationType=GW_OPEN;f.durationValue=0}
  else if(s.sec!=null){f.durationType=GW_TIME;f.durationValue=s.sec*1000}
  else{f.durationType=GW_DIST;f.durationValue=Math.round(s.m*100)}
  const raw=(type,v)=>type==='speed'?Math.round(v*1000):Math.round(v)+(GW_OFFSET[type]||0);
  const code={power:GW_T_POWER,hr:GW_T_HR,speed:GW_T_SPEED};
  if(s.tgt){
    f.targetType=code[s.tgt.type]; f.targetValue=0;
    f.customTargetValueLow=raw(s.tgt.type,s.tgt.lo); f.customTargetValueHigh=raw(s.tgt.type,s.tgt.hi);
    if(s.cad){f.secondaryTargetType=GW_T_CAD;f.secondaryTargetValue=0;
      f.secondaryCustomTargetValueLow=s.cad.lo;f.secondaryCustomTargetValueHigh=s.cad.hi}
  }else if(s.cad){f.targetType=GW_T_CAD;f.targetValue=0;f.customTargetValueLow=s.cad.lo;f.customTargetValueHigh=s.cad.hi}
  else if(s.stroke!=null){f.targetType=GW_T_STROKE;f.targetValue=s.stroke}
  else f.targetType=GW_T_OPEN;
  if(s.eq!=null)f.equipment=s.eq;
  return f;
}
/* How many of our steps or strokes are one turn of the file. */
const gwCad=sport=>sport==='run'?2:1;
/* A builder workout (ST.stw) as Garmin steps for the day it is done.
   {model} — the steps, as gwDay gives them, for gwFitSteps and gwHash;
   {err} — why not: a builder check's code (stwCheck: 'sport', 'empty', …),
   'thr' with `need` — a target whose threshold is not set for that day
   (watts with no FTP are a guess, so nothing is sent), or 'long' — more
   than GW_MAX_STEPS FIT steps, refused rather than cut.
   A FIT step has one target or a range and no way to say "from here to there", so a ramp goes as stairs (stwStairs) and
   `stairs` in the answer says so. Cadence there is in turns a minute, and a runner's turn is two steps;
   o.steps leaves it in steps, for a watch that counts them (domain/watch-workout.js). */
function gwCardio(w,date,o){
  const bad=stwCheck(w); if(bad.length)return{err:bad[0]};
  date=date||today();
  let need=null, stairs=false;
  const conv=nodes=>[].concat(...nodes.map(function(y){
    if(y.k==='rep')return[y];
    const l=stwStairs(y,w.sport,date); if(l.length>1)stairs=true; return l;
  })).map(function(x){
    if(x.k==='rep')return{repeat:x.n,steps:conv(x.steps)};
    const s={kind:x.k==='rest'?'recover':x.k};
    if(x.dur.t==='time')s.sec=Math.round(x.dur.v); else if(x.dur.t==='lap')s.lap=true; else s.m=x.dur.v;
    if(x.tgt){
      const a=stwAbs(x.tgt,w.sport,date);
      if(a)s.tgt={type:x.tgt.m==='power'?'power':x.tgt.m==='hr'?'hr':'speed',lo:a.lo,hi:a.hi};
      else if(!need)need=x.tgt.m;
    }
    if(x.cad){const c=o&&o.steps?1:gwCad(w.sport);s.cad={lo:Math.round(x.cad.lo/c),hi:Math.round(x.cad.hi/c)}}
    const dr=w.sport==='swim'&&swdShown(x);                          // a drill, a kick or a pull with its kit (domain/swim-drills.js)
    if(dr){s.stroke=dr==='pull'?GW_STROKE.free:GW_STROKE.drill;const g=swdGear(x,null),e=GW_EQ_FIRST.find(k=>g.indexOf(k)>=0);if(e)s.eq=GW_EQ[e]}
    return s;
  });
  const steps=conv(w.steps);
  if(need)return{err:'thr',need:need};
  const model={name:String(w.name||'').slice(0,60),sport:w.sport,steps:steps};
  return gwFitSteps(model)?Object.assign({model:model},stairs?{stairs:true}:{}):{err:'long'};
}
/* A short fingerprint of what the watch would show, to tell a changed plan
   from one already sent (FNV-1a over the FIT steps). */
function gwHash(model){
  const s=JSON.stringify(gwFitSteps(model)||[])+'|'+model.name;
  let h=0x811c9dc5; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
  return h.toString(36);
}
