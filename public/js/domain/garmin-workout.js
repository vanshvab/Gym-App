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
   Pure: data in, data out. No DOM, no state. */

const GW_ACTIVE=0, GW_REST=1, GW_TIME=0, GW_REPS=29, GW_REPEAT=6;
const GW_MAX_STEPS=100;          // a FIT workout holds at most this many steps here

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
   steps it repeats and points back at the first of them. */
function gwFitSteps(model){
  const out=[];
  for(const g of model.steps){
    const from=out.length;
    for(const s of g.steps){
      if(s.kind==='rest')out.push({messageIndex:out.length,intensity:GW_REST,durationType:GW_TIME,durationValue:s.sec*1000});
      else{
        const f={messageIndex:out.length,intensity:GW_ACTIVE,wktStepName:s.name};
        if(s.sec){f.durationType=GW_TIME;f.durationValue=s.sec*1000}else{f.durationType=GW_REPS;f.durationValue=s.reps}
        if(s.cat!=null)f.exerciseCategory=s.cat;
        if(s.sub!=null)f.exerciseName=s.sub;
        if(s.kg)f.exerciseWeight=s.kg;
        out.push(f);
      }
    }
    if(g.repeat>1)out.push({messageIndex:out.length,durationType:GW_REPEAT,durationValue:from,targetValue:g.repeat});
  }
  return out.length>GW_MAX_STEPS?null:out;
}
/* A short fingerprint of what the watch would show, to tell a changed plan
   from one already sent (FNV-1a over the FIT steps). */
function gwHash(model){
  const s=JSON.stringify(gwFitSteps(model)||[])+'|'+model.name;
  let h=0x811c9dc5; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
  return h.toString(36);
}
