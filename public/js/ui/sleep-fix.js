/* OVERHUMAN — a night corrected or added by hand (Ivan, 22 Dec, approved with the mockup). The way in is where
   sleep is explained: Recovery › Sleep. Two wheels, no keyboard. The record and the rule are domain/activities.js. */
const SLEEP_STEP=5;
function sleepFixRow(date){
  /* No date: the newest card. Last night first, and the newest day of the watch when that is another day. */
  const R=date?null:recoveryRead(), days=date?[date]:[today()].concat(R&&R.date!==today()?[R.date]:[]);
  return'<div class="k-stack slfix">'+uiList(days.map(d=>{const x=dayRead(d), v=x&&x.sleep&&x.sleep.total;
    return uiRow({raw:true,label:esc(t(v>0?'sleepfix.fix':'sleepfix.add')),sub:esc(v>0?t('sleepfix.nightOf',{date:fmtD(d),v:rcvHM(v)}):t('sleepfix.noneOn',{date:fmtD(d)})),
      onclick:"sleepFixSheet('"+d+"')",chev:true})}))+'</div>';
}
/* Only where the day's card has no Sleep row to tap: the night can be added there. A card that has one keeps the
   look Ivan approved, and the way in is that row. */
function sleepAddRow(R,date,newest){
  const d=newest?today():date; if(!d||(R&&R.metrics.some(m=>m.k==='sleep')))return'';
  const x=dayRead(d); if(x&&x.sleep&&x.sleep.total>0)return'';
  return'<button class="recrow" onclick="sleepFixSheet(\''+d+'\')"><span class="grow"><span class="recn">'+esc(t('sleepfix.add'))+'</span><small>'+esc(t('sleepfix.none'))+'</small></span>'+icon('plus',18)+'</button>';
}
let SLFIX=null;
/* Opens on the correction, else on what the watch has, else on this person's usual day. */
function sleepFixSheet(date){
  const f=sleepFixOn(date), w=((ST.daily||{})[date]||{}).sleep, has=!!(w&&w.total>0), D=dayFor(date);
  const mins=function(s){const d=new Date(s*1000);return Math.round((d.getHours()*60+d.getMinutes())/SLEEP_STEP)*SLEEP_STEP%1440}, near=function(m){return((Math.round(m/SLEEP_STEP)*SLEEP_STEP)%1440+1440)%1440};
  const a=f?f.from:has&&w.s?mins(w.s):near(D.sleep), b=f?f.to:has&&w.e?mins(w.e):near(D.wake);
  const V=[];for(let i=0;i<1440;i+=SLEEP_STEP)V.push(i);
  SLFIX={date:date,a:a,b:b,isNew:!f&&!has};
  sheet('<h3>'+esc(t('sleepfix.title',{date:fmtD(date)}))+'</h3>'+uiStack(
    '<p class="sm muted">'+esc(has?t('sleepfix.watch',{v:rcvHM(w.total)}):t('sleepfix.none'))+'</p>',
    '<div class="slwheels"><div><p class="sm muted">'+esc(t('sleepfix.from'))+'</p>'+wheelHTML('w_slA',V,a,t('sleepfix.from'),sleepFixSum,rcvClock)+'</div>'+
      '<div><p class="sm muted">'+esc(t('sleepfix.to'))+'</p>'+wheelHTML('w_slB',V,b,t('sleepfix.to'),sleepFixSum,rcvClock)+'</div></div>',
    '<p class="sm" id="slsum" role="status"></p>',
    '<div class="k-stack" id="slacts">'+uiBtn(t('sleepfix.save'),'sleepFixSave()','primary',' id="slsave"')+
      (f?uiBtn(t(has?'sleepfix.back':'sleepfix.remove'),'sleepFixUndo()','ghost'):'')+'</div>'));
  wheelInit('w_slA');wheelInit('w_slB');sleepFixSum();
}
function sleepFixSum(){
  const el=$('#slsum'), btn=$('#slsave'); if(!el||!btn||!SLFIX)return;
  const a=wheelVal('w_slA'), b=wheelVal('w_slB'), n=sleepSpan(SLFIX.date,a,b), ok=n.total>0&&n.total<=SLEEP_FIX_MAX;
  el.innerHTML=ok?'<b>'+esc(rcvHM(n.total))+'</b> <span class="muted">'+esc(t('sleepfix.hand'))+'</span>':esc(t('sleepfix.tooLong'));
  /* Save is there once something is different; its place is kept, so the sheet does not change height. */
  btn.style.visibility=ok&&(SLFIX.isNew||a!==SLFIX.a||b!==SLFIX.b)?'':'hidden';
}
function sleepFixSave(){
  if(!SLFIX||!sleepFixSet(SLFIX.date,wheelVal('w_slA'),wheelVal('w_slB')))return;
  SLFIX=null;closeSheet();render();toast(t('sleepfix.saved'),{kind:'ok'});
}
function sleepFixUndo(){
  if(!SLFIX)return;
  const w=((ST.daily||{})[SLFIX.date]||{}).sleep;
  sleepFixOff(SLFIX.date);SLFIX=null;closeSheet();render();toast(t(w&&w.total>0?'sleepfix.restored':'sleepfix.removed'),{kind:'ok'});
}
