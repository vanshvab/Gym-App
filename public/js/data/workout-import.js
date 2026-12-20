/* OVERHUMAN — logged workouts read off a photo or a text, into the history
   The model has read the page into the checked shape (kind "workouts",
   domain/import-structure.js). This turns it into sessions the way the Hevy
   history import does (data/hevy.js), with the same rules:

     - every exercise is matched by data/ex-match.js; a close match or a new
       exercise waits for the person, nothing is substituted;
     - a workout with no date is not given today's: the person is asked once,
       for all of them;
     - a workout already in the history — the same day with the same
       exercises — is shown and left out, never added twice;
     - a set without RIR or RPE is stored without one, so it teaches the
       app's MRV nothing (domain/learn.js reads only sets that carry it);
     - a warm-up set stays a warm-up set and counts no volume;
     - the whole read is one entry in the import ledger, so one undo takes
       it back.

   Layer: data/ — reads and writes the store.
*/

/* The draft the check screen edits. */
function workoutsDraft(v,flags){
  flags=flags||{};
  const dr={kind:'workouts',date:null,items:v.items.map((w,wi)=>({
    date:w.date, title:w.title||'', on:true, dupe:null,
    flags:flags['w'+wi]||[],
    exercises:w.exercises.map((e,ei)=>{
      let r=matchExercise(e.name), prop=null;
      if(r.status==='none'){prop=proposeNewExercise(e.name,null);prop.ok=false;if(prop.twin){r={status:'similar',ex:null,cands:[prop.twin]};prop=null}}
      return{name:e.name,raw:e.raw,how:r.status,exId:r.status==='exact'?r.ex.id:null,cands:r.cands.map(x=>x.id),prop:prop,
        track:e.track||null,minutes:e.minutes==null?null:e.minutes,km:e.km==null?null:e.km,on:true,
        flags:Object.keys(flags).filter(k=>k==='w'+wi+'.e'+ei||k.indexOf('w'+wi+'.e'+ei+'.')===0).reduce((a,k)=>a.concat(flags[k]),[]),
        sets:e.sets.map(s=>({w:s.w,reps:s.reps,rir:s.rir,rpe:s.rpe,type:s.type,fromLb:!!s.fromLb}))};
    })
  }))};
  workoutsMarkDupes(dr);
  return dr;
}
/* What the person has to settle before anything is written: a close match,
   an unconfirmed new exercise, and the date when a workout has none. */
function workoutsUnsettled(dr){
  const out=[];
  dr.items.forEach((w,wi)=>{
    if(!w.on)return;
    if(!w.date&&!dr.date)out.push(['date',wi]);
    w.exercises.forEach((e,ei)=>{
      if(!e.on||e.exId)return;
      if(e.how==='similar'||e.how==='none'&&!(e.prop&&e.prop.ok))out.push(['ex',wi,ei]);
    });
  });
  return out;
}
/* The day a workout lands on: its own date, or the one asked for once. */
const workoutDay=(dr,w)=>w.date||dr.date||null;
/* A workout already in the history: the same day, and the same exercises
   (by catalogue id, in any order). Left out by default, shown with why. */
function workoutsMarkDupes(dr){
  dr.items.forEach(w=>{
    const day=workoutDay(dr,w); w.dupe=null;
    if(!day)return;
    const ids=w.exercises.map(e=>e.exId).filter(Boolean).sort().join(',');
    if(!ids)return;
    const twin=ST.sessions.find(s=>s.date===day&&(s.entries||[]).map(x=>x.exId).filter(Boolean).sort().join(',')===ids);
    if(twin){w.dupe=twin.id;w.on=false}
  });
}
/* The key a read workout is remembered by, so the same page imported again
   is recognised even after the person renamed the session. */
function workoutKeyOf(day,w){
  return'read:'+day+':'+w.exercises.map(e=>(e.exId||'')+'x'+e.sets.length).join('|');
}

/* Write the settled draft. Returns {added, skipped, made, batch}. */
function workoutsWrite(dr){
  if(workoutsUnsettled(dr).length)return null;
  const batch=newImportBatch('workouts',t('imp.wkBatch'),{app:'photo'});
  const made=[];
  /* new exercises the person confirmed */
  dr.items.forEach(w=>w.exercises.forEach(e=>{
    if(!e.on||e.exId||e.how!=='none'||!(e.prop&&e.prop.ok))return;
    const ex=makeConfirmedExercise(e.prop,made);
    if(ex){e.exId=ex.id;rememberExAlias(e.name,ex.id)}
  }));
  batch.ex=made.map(e=>e.id);
  const have={}; ST.sessions.forEach(s=>{if(s.ext)have[s.ext]=1});
  let added=0, skipped=0;
  dr.items.forEach(w=>{
    if(!w.on){skipped++;return}
    const day=workoutDay(dr,w), key=workoutKeyOf(day,w);
    if(have[key]){skipped++;return}
    const entries=w.exercises.filter(e=>e.on&&e.exId).map(e=>{
      const ex=exById(e.exId), tk=ex?exTrack(ex):'wr';
      return{exId:e.exId,v:null,note:'',rest:ST.settings.rest,fb:null,ss:null,
        sets:tk==='dur'||tk==='dist'
          /* the time and distance as written; nothing written, nothing made up */
          ? [Object.assign({sec:e.minutes>0?Math.round(e.minutes*60):0,done:true,warm:false,fail:false,rir:''},tk==='dist'?{km:e.km>0?e.km:0}:null)]
          : e.sets.filter(s=>s.reps>0||s.w>0||s.sec>0).map(s=>Object.assign({
              w:s.w||0,reps:s.reps||0,
              /* no reserve written, no reserve stored: these sets teach MRV nothing */
              rir:s.rir!=null?clamp(Math.round(s.rir),0,5):(s.rpe!=null?clamp(Math.round(10-s.rpe),0,5):''),
              done:true,warm:s.type==='warmup',fail:s.type==='failure',drop:s.type==='drop'},s.sec>0?{sec:s.sec}:null))};
    }).filter(e=>e.sets.length);
    if(!entries.length){skipped++;return}
    const sid=uid(), d=new Date(day+'T12:00:00');
    batch.sessions.push(sid);
    ST.sessions.push({id:sid,date:day,started:d.getTime(),mesoId:null,week:0,dayIdx:0,
      dayName:w.title||t('imp.wkSession'),durationMin:0,entries:entries,src:'photo',ext:key,imp:batch.id});
    have[key]=1; added++;
  });
  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  save();
  return{added:added,skipped:skipped,made:made,batch:batch.id};
}
