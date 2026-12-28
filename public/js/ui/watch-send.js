/* OVERHUMAN — "Send to watch": a planned workout on the wrist, for its date (Ivan, 28 Dec)

   Beside the file of ui/workout-send.js, which stays as it is. Two ways here, each shown only where it exists:
     Apple Watch   in the iPhone app alone, from iOS 17 (shellHas('watch'), native/ios/App/App/Watch): the watch's own Workout app
     Garmin        for whoever has Garmin connected; it waits for Garmin's approval and says so (worker/garmin-plan.js)
   What goes is decided in domain/watch-workout.js; this file asks, hands the whole list over whenever the calendar or a
   threshold has changed, and says what came of it. Nothing here says "on the watch" unless the phone has read it back. */
const WT={n:0,timer:0,sig:null,busy:false,res:null,gbusy:false,gsig:null,gres:null,open:null};
const WT_LOST={power:'wsend.lost_power',hr:'wsend.lost_hr',speed:'wsend.lost_speed',cad:'wsend.lost_cad'};
const wtApple=()=>shellHas('watch');
const wtGarminUsed=()=>garminHas()&&(wtwAuto('garmin')||Object.keys(ST.calSent||{}).some(k=>ST.calSent[k].garmin===true));

/* ---------- handing over ---------- */
/* The week ahead as the watch is to hold it; an entry that cannot go keeps its reason. */
function wtAppleList(){
  const ids={}, bad={}, stairs={}, list=[];
  wtwList('apple',WTW_DAYS).forEach(function(x){
    const r=wtwPlan(x,calName(x)); if(r.err){bad[x.id]=r;return}
    ids[r.plan.id]=x.id; if(r.stairs)stairs[x.id]=true; list.push(r.plan);
  });
  return{ids:ids,bad:bad,stairs:stairs,list:list,sig:list.map(p=>p.id).join()};
}
async function wtAppleSync(ask){
  const w=wtApple(); if(!w)return;
  const L=wtAppleList(), mine=++WT.n; let r;
  WT.sig=L.sig;WT.busy=true;wtDraw();
  try{r=await w.sync({ask:!!ask,list:L.list})}catch(e){r={state:'error'}}
  if(mine!==WT.n)return;                                       // a later list is on its way: its answer counts
  const by=o=>{const m={};Object.keys(o||{}).forEach(k=>{if(L.ids[k])m[L.ids[k]]=o[k]});return m};
  WT.busy=false;
  WT.res={state:r&&r.state||'error',on:(r&&r.on||[]).map(i=>L.ids[i]),lost:by(r&&r.lost),refused:by(r&&r.refused),max:r&&r.max,named:!(r&&r.named===false),bad:L.bad,stairs:L.stairs};
  if(WT.res.state==='error')WT.sig=null;                       // tried again with the next change or the next opening
  wtDraw();
}
/* Garmin holds two weeks of its calendar. The steps are the same as in the file by cable. */
function wtGarminList(){
  const bad={}, list=[];
  wtwList('garmin',WTW_GARMIN_DAYS).forEach(function(x){
    const g=gwCardio({name:calName(x),sport:x.sport,steps:x.steps},x.date); if(g.err){bad[x.id]=g;return}
    list.push({key:'cal:'+x.id,name:g.model.name,date:x.date,sport:x.sport,steps:gwFitSteps(g.model)});
  });
  return{list:list,bad:bad,sig:JSON.stringify(list)};
}
/* o.look: only ask how things stand; o.again: try what was refused once more. */
async function wtGarminSync(o){
  if(!garminHas()||!signedIn()||WT.gbusy)return;
  o=o||{};
  const L=wtGarminList(), rows={}; let code='', r=null;
  WT.gbusy=true;if(!o.look)wtDraw();
  try{r=o.look?await api('integrations/garmin/workouts'):await api('integrations/garmin/workouts',{method:'POST',body:{workouts:L.list,whole:today(),again:!!o.again}})}
  catch(e){code=e&&e.code||'error'}
  (r&&r.rows||[]).forEach(function(x){if(/^cal:/.test(x.key))rows[x.key.slice(4)]=x});
  WT.gbusy=false;WT.gres={code:code,rows:rows,bad:L.bad};
  if(!o.look&&!code)WT.gsig=L.sig;
  wtDraw();
}
/* After every change of the state, once it has settled: the list is compared and sent only when it differs. */
function wtSoon(){
  if(WT.timer||!(wtApple()||ST.settings.garminSendRide===true))return;
  WT.timer=setTimeout(function(){
    WT.timer=0;
    if(wtApple()&&wtAppleList().sig!==WT.sig)wtAppleSync();
    if(ST.settings.garminSendRide===true&&WT.gres&&!WT.gres.code&&wtGarminList().sig!==WT.gsig)wtGarminSync();
  },1500);
}
/* At a start and on coming back: a new day moves the week, and the watch itself may have changed. */
function wtWake(){
  if(wtApple())wtAppleSync();
  if(ST.settings.garminSendRide===true&&wtGarminUsed())wtGarminSync();
}
if(typeof document!=='undefined'){
  saveHook('after',wtSoon);
  window.addEventListener('load',function(){setTimeout(wtWake,1500)});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)wtWake()});
}

/* ---------- how one workout stands ---------- */
/* {k, …}: a key of `wsend` for the line under the switch, and what else there is to say or to do. */
function wtAppleState(x){
  const r=WT.res, end=addDays(today(),WTW_DAYS), bad=r&&r.bad[x.id];
  if(!wtwGoes(x,'apple'))return{k:'wsend.wOff'};
  if(x.date>=end)return{k:'wsend.wLater',v:{d:calDate(addDays(x.date,1-WTW_DAYS))}};
  if(WT.busy||!r)return{k:'wsend.wWait',wait:true};
  if(r.state==='unsupported')return{k:'wsend.wNone'};
  if(r.state==='denied')return{k:'wsend.wDenied'};
  if(r.state==='ask')return{k:'wsend.wAsk',ask:true};
  if(bad)return bad.err==='thr'?{k:'wsend.wThr',thr:bad.need}:{k:'wsend.bad'};
  if(r.on.indexOf(x.id)>=0)return{k:'wsend.wOn'};
  const no=r.refused[x.id];
  return no==='full'?{k:'wsend.wFull',v:{n:r.max}}:no&&x.sport==='swim'?{k:'wsend.wSwim'}:no?{k:'wsend.wNo'}:{k:'wsend.wErr',again:true};
}
function wtGarminState(x){
  const r=WT.gres, row=r&&r.rows[x.id], bad=r&&r.bad[x.id];
  if(!wtwGoes(x,'garmin'))return{k:'wsend.wOff'};
  if(x.date>=addDays(today(),WTW_GARMIN_DAYS))return{k:'wsend.wLater',v:{d:calDate(addDays(x.date,1-WTW_GARMIN_DAYS))}};
  if(WT.gbusy||!r)return{k:'wsend.wWait',wait:true};
  if(r.code)return{k:r.code==='garmin.not_connected'?'wsend.gConn':r.code==='garmin.no_workout_permission'?'wsend.gPerm':'wsend.wErr',again:true};
  if(bad)return bad.err==='thr'?{k:'wsend.wThr',thr:bad.need}:{k:'wsend.bad'};
  if(!row)return{k:'wsend.wErr',again:true};
  return row.state==='ok'?{k:'wsend.gOn'}:row.state==='todo'?{k:'wsend.gWay'}:{k:row.error==='permission'?'wsend.gPerm':row.error==='connect'?'wsend.gConn':'wsend.gNo',again:true};
}
const wtGarminReady=()=>!!WT.gres&&WT.gres.code!=='garmin.training_off'&&WT.gres.code!=='error';

/* A switch stands on only for what is really there, read back; the person's wish (wtwGoes) waits under it and goes by itself
   once it can. While a list is on its way, what was there stays shown: the switch does not flick off and on. */
const wtThere=(x,to)=>wtwGoes(x,to)&&(to==='apple'?!!WT.res&&(WT.res.on||[]).indexOf(x.id)>=0:!!WT.gres&&!!WT.gres.rows&&!!WT.gres.rows[x.id]&&WT.gres.rows[x.id].state==='ok');

/* ---------- the row and the sheet ---------- */
/* The names of the watch and of the two programs stay as they are in every language: a page translator leaves them alone. */
const wtSay=s=>esc(s).replace(/Apple Watch|Garmin Connect|\bWatch\b/g,m=>'<span translate="no">'+m+'</span>');
/* Garmin stands in one place: with it connected the file by cable is in this sheet, not under "Send to…" as well. */
const wtCable=x=>wtHere(x)&&garminHas()&&wsFor(x.sport).some(p=>p.id==='garmin');
const wtHere=x=>x&&x.src==='stw'&&wtwSport(x)&&(!!wtApple()||garminHas());
function wtRow(x){
  if(!wtHere(x))return'';
  const on=wtApple()&&wtThere(x,'apple');
  return uiRow({raw:true,pic:uiPic('watch'),label:esc(t('wsend.wRow')),sub:wtSay(on?t('wsend.wOn'):[wtApple()?'Apple Watch':'',garminHas()?'Garmin':''].filter(Boolean).join(', ')),chev:true,onclick:'wtSheet('+calArg(x.id)+')'});
}
/* The whole sheet is drawn again under the finger as answers arrive; the line under a switch always has its place. */
function wtBody(x){
  const id=calArg(x.id), out=[], cable=()=>uiRow({raw:true,label:esc(t('wsend.garmin')),chev:true,onclick:'wsPlace('+id+",'garmin','watch')"}), say=s=>s.wait?uiWaitIn(t(s.k)):'<span>'+wtSay(t(s.k,s.v))+'</span>';
  const sw=(label,on,fn,sub)=>'<button type="button" class="swrow" role="switch" aria-checked="'+(!!on)+'" onclick="'+fn+'"><span class="grow"><span class="swl">'+esc(label)+'</span>'+(sub?'<span class="tiny dim swsub">'+sub+'</span>':'')+'</span><i class="sw" aria-hidden="true"></i></button>';
  const group=(name,to,s,notes,row)=>{
    const there=wtThere(x,to);
    const go=[s.ask?uiBtn(t('wsend.wAllow'),'wtAppleSync(true)','primary'):'',s.thr?uiBtn(t('wsend.setThr'),"closeSheet();go('thrEdit',{kind:'"+safeId(s.thr)+"',sc:'"+safeId(x.sport)+"'})",'primary'):'',
      s.again?uiBtn(t('wsend.wAgain'),to==='apple'?'wtAppleSync()':'wtGarminSync({again:true})','ghost'):'',
      wtwGoes(x,to)&&!there&&!s.wait?uiBtn(t('wsend.wDrop'),'wtPut('+id+",'"+to+"',false)",'ghost'):''].join('');
    return'<div class="k-group wt-'+to+'"><div class="k-sec">'+wtSay(name)+'</div>'+uiList([
      sw(t('wsend.wThis'),there,"wtPut("+id+",'"+to+"',"+!there+')',say(s)),
      sw(t('wsend.wEvery'),wtwAuto(to),"wtEvery("+id+",'"+to+"',"+!wtwAuto(to)+')','')].concat(row||[]))+
      (notes.length?'<p class="sm muted">'+wtSay(notes.join(' '))+'</p>':'')+go+'</div>';
  };
  if(wtApple()){
    const s=wtAppleState(x), r=WT.res, notes=[];
    if(s.k==='wsend.wOn'){
      const lost=(r.lost[x.id]||[]).map(k=>t(WT_LOST[k]||WT_LOST.speed));
      if(lost.length)notes.push(t(r.named?'wsend.wLost':'wsend.wLostNo',{what:lost.join(', ')}));
      if(r.stairs[x.id])notes.push(t('wsend.wStairs'));
      notes.push(t('wsend.wWhere'));
    }
    out.push(group('Apple Watch','apple',s,notes));
  }
  if(garminHas())out.push(wtGarminReady()?group('Garmin','garmin',wtGarminState(x),[],cable()):
    '<div class="k-group wt-garmin"><div class="k-sec">Garmin</div><p class="sm muted">'+esc(t('wsend.gOff'))+'</p>'+uiList([cable()])+'</div>');
  return'<div id="wtbox" class="wt">'+uiStack(out.join(''))+'</div>';
}
function wtSheet(id){
  const x=calGet(id); if(!wtHere(x))return;
  WT.open=id;
  /* which workout this is about, in its sport's hue */
  sheet('<h3>'+esc(t('wsend.wRow'))+'</h3>'+sportIn(x.sport,'<div class="wt-what"><p class="sm"><b>'+esc(calName(x))+'</b> <span class="muted">'+esc(calDate(x.date,1))+'</span></p>'+calGraph(x,44)+'</div>'+wtBody(x)));
  if(wtApple()&&(!WT.res||WT.res.state!=='ok'))wtAppleSync();
  if(garminHas()&&!WT.gres)wtGarminSync({look:true});
}
/* Drawn only where it is open; the calendar's row follows on its own next drawing. */
function wtDraw(){
  const box=typeof document!=='undefined'&&document.getElementById('wtbox'), x=box&&WT.open?calGet(WT.open):null; if(!x)return;
  const c=box.closest('.sheetc'), had=c&&sheetFocusKey(c), top=box.closest('.sheet'), y=top?top.scrollTop:0;
  box.outerHTML=wtBody(x); if(top)top.scrollTop=y; if(c)sheetFocusBack(c,had);
}
/* Garmin is another company: the first time asks, in the words of what is sent (Developer Program Agreement 4.5). */
function wtGarminAsk(id,to,every){
  sheet('<h3>'+esc(t('garmin.sendAskT'))+'</h3><p class="sm muted">'+wtSay(t('wsend.gAsk'))+'</p>'+
    '<p class="sm"><a href="'+GARMIN_PRIVACY+'" target="_blank" rel="noopener">'+esc(t('garmin.sendPrivacy'))+'</a></p>'+
    uiStack(uiBtn(t('garmin.sendYes'),'wtGarminYes('+calArg(id)+','+every+')','primary'),uiBtn(t('garmin.sendNo'),'wtSheet('+calArg(id)+')','ghost')));
}
function wtGarminYes(id,every){ST.settings.garminSendRide=true;save();if(every)wtwAutoSet('garmin',true);else wtwSet(id,'garmin',true);wtSheet(id);wtGarminSync()}
function wtPut(id,to,on){
  if(to==='garmin'&&on&&ST.settings.garminSendRide!==true)return wtGarminAsk(id,to,false);
  wtwSet(id,to,on);wtGo(to,on);
}
function wtEvery(id,to,on){
  if(to==='garmin'&&on&&ST.settings.garminSendRide!==true)return wtGarminAsk(id,to,true);
  wtwAutoSet(to,on);wtGo(to,on);
}
function wtGo(to,on){if(to==='apple')wtAppleSync(on);else wtGarminSync()}
