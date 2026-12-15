/* OVERHUMAN — sending the plan to a Garmin watch (Training API)

   A block of its own under the training screen's list, shown to someone who has
   Garmin connected. The days of this week and the whole block can be sent; each
   becomes FIT workout steps (domain/garmin-workout.js) and goes to the server,
   which passes it to Garmin once the Training API is switched on
   (worker/garmin.js garminWorkouts) and until then says so plainly.

   Sending a plan to Garmin is a transfer of the person's data to Garmin, so the
   first time asks, with a link to Garmin's privacy policy (Garmin Connect
   Developer Program Agreement §4.5). The answer is kept (settings.garminSendOk). */
const GARMIN_PRIVACY='https://www.garmin.com/privacy/connect/';
const garminHas=()=>!!(ST.settings.garminOn||ST.settings.garminAt);
function garminSendBlock(m,w){
  if(!m||!garminHas())return'';
  return'<div id="garminsend"><div class="sectitle">Garmin</div>'+uiList([uiRow({pic:uiPic('send'),label:t('garmin.sendRow'),sub:t('garmin.sendSub'),chev:true,rawSub:true,
    onclick:"garminSendSheet('"+m.id+"',"+w+")"})])+'</div>';
}
function garminSendSheet(id,w){
  const m=(ST.mesos||[]).find(x=>x.id===id); if(!m)return;
  if(ST.settings.garminSendOk!==true)return garminSendAsk(id,w);
  sheet('<h3>'+esc(t('garmin.sendT'))+'</h3>'+uiList(m.days.map((d,i)=>uiRow({label:'D'+(i+1)+' · '+esc(dayBare(d.name)),raw:true,
    sub:t('garmin.sendWeek',{w:w}),onclick:"garminSendGo('"+id+"',"+w+","+i+",this)"})).concat(
    [uiRow({label:t('garmin.sendAll'),sub:t('garmin.sendAllSub',{n:garminWorkoutsFor(m,w,-1).length}),onclick:"garminSendGo('"+id+"',"+w+",-1,this)"})])));
}
function garminSendAsk(id,w){
  sheet('<h3>'+esc(t('garmin.sendAskT'))+'</h3><p class="sm muted">'+esc(t('garmin.sendAskBody'))+'</p>'+
    '<p class="sm"><a href="'+GARMIN_PRIVACY+'" target="_blank" rel="noopener">'+esc(t('garmin.sendPrivacy'))+'</a></p>'+
    uiStack(uiBtn(t('garmin.sendYes'),"garminSendYes('"+id+"',"+w+")",'primary'),uiBtn(t('garmin.sendNo'),'closeSheet()','ghost')));
}
function garminSendYes(id,w){ST.settings.garminSendOk=true;save();garminSendSheet(id,w)}
/* The workouts for one day of week w, or for every day from week w to the end
   of the block (d = -1). */
function garminWorkoutsFor(m,w,d){
  /* the whole block: this week to the last, the deload week included */
  const last=m.plain?w:totalWeeks(m), weeks=d>=0?[w]:Array.from({length:Math.max(1,last-w+1)},(_,i)=>w+i);
  const out=[];
  weeks.forEach(wk=>m.days.forEach((day,di)=>{
    if(d>=0&&di!==d)return;
    const model=gwDay((m.name?m.name+' · ':'')+'D'+(di+1)+' '+dayBare(day.name)+' · W'+wk,day.slots.map(sl=>Object.assign({},sl,{rest:restFor(sl)})),{   /* a slot's rest is null when it follows Settings (session.js restFor) */
      sets:si=>plannedSets(m,di,si,wk),name:id=>exNameIn(id,'en'),
      load:id=>{const sl=day.slots.find(s=>s.exId===id)||{};const s=suggestLoad(id,m,wk,{dayIdx:di,lo:sl.repLow,hi:sl.repHigh});return s?{w:s.w,reps:s.reps}:null},
      timed:()=>0});
    const steps=gwFitSteps(model); if(!steps||!steps.length)return;
    out.push({key:m.id+':'+wk+':'+di,name:model.name,date:null,steps,hash:gwHash(model)});
  }));
  return out;
}
async function garminSendGo(id,w,d,btn){
  const m=(ST.mesos||[]).find(x=>x.id===id); if(!m)return;
  const ws=garminWorkoutsFor(m,w,d);
  if(!ws.length){toast(t('garmin.sendEmpty'));return}
  try{await uiBusy(btn,()=>api('integrations/garmin/workouts',{method:'POST',body:{workouts:ws}}));toast(t('garmin.sendDone'),{kind:'ok'});closeSheet()}
  catch(e){
    const c=e&&e.code||'';
    toast(c==='garmin.training_off'?t('garmin.sendOff'):c==='garmin.not_connected'?t('garmin.sendNoConn'):
      c==='garmin.no_workout_permission'?t('garmin.sendNoPerm'):(e&&e.message)||t('garmin.sendOff'),{kind:c==='garmin.training_off'?'info':'bad'});
  }
}
