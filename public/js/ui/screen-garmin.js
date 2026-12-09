/* OVERHUMAN — Garmin Connect: the screen and the sync (worker/garmin.js)

   The server receives Garmin's pushes and keeps them as records; the phone
   asks for what is new since it last asked and writes it into its own state
   the way an archive import does (ST.activities by Garmin id, ST.daily by
   date), with the device named. Nothing here decides whether a slot is free
   or who the owner is: the server answers that, and refuses what is not
   allowed whatever this screen shows. */
let GSTAT=null, GBUSY=false;
/* A product name, the same in every language. */
const GARMIN_NAME='Garmin Connect';
const garminSrc=dev=>dev?'Garmin · '+dev:'Garmin';
async function garminLoad(){
  if(!signedIn()){GSTAT={signedOut:true};return}
  try{GSTAT=await api('integrations/garmin/status')}catch(e){GSTAT={error:e.message};return}
  /* Remembered, so the phone asks for new data only while connected. */
  const on=!!GSTAT.connected||!!GSTAT.owner;
  if(!!ST.settings.garminOn!==on){ST.settings.garminOn=on;save()}
}
function garminOpen(){go('garmin');GSTAT=null;garminLoad().then(render)}
function garminRowSub(){
  if(!GSTAT)return'';
  return t(GSTAT.connected?'garmin.rowOn':GSTAT.waitlist?'garmin.rowWait':'garmin.rowOff');
}
const gWhen=ms=>ms?fmtDate(new Date(ms).toISOString().slice(0,10),{day:'numeric',month:'short'})+' '+new Date(ms).toTimeString().slice(0,5):'—';
function viewGarmin(){
  const s=GSTAT, p=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
  let body='';
  if(!s)body=uiWait(GARMIN_NAME);
  else if(s.signedOut)body=uiStack(p(t('garmin.intro')),p(t('garmin.signIn'),'sm muted'),uiBtn(tr('Увійти поштою'),'authSheet()','primary'));
  else if(s.error)body=uiStack(p(s.error,'sm muted'),uiBtn(t('food.retry'),'garminOpen()'));
  else{
    const parts=[];
    if(s.connected){
      parts.push('<div class="card" id="g_on">'+uiStack('<b class="sm">'+esc(t('garmin.connected'))+'</b>',
        s.connected.device?p(t('garmin.device',{name:s.connected.device}),'sm muted'):'',
        p(s.lastRecord?t('garmin.lastData',{when:gWhen(s.lastRecord)}):t('garmin.noData'),'tiny dim'))+'</div>');
      parts.push(uiBtn(t('garmin.syncNow'),'garminSyncNow(this)','primary'));
      parts.push(uiBtn(t('garmin.disconnect'),'garminDisconnectAsk()','ghost'));
    }else if(!s.available){
      parts.push(p(t('garmin.intro')),p(t('garmin.unavailable'),'sm muted'));
    }else if(s.waitlist&&s.waitlist.invited){
      parts.push('<div class="card" id="g_inv">'+uiStack('<b class="sm">'+esc(t('garmin.invitedT'))+'</b>',p(t('garmin.invitedBody'),'sm muted'))+'</div>',
        p(t('garmin.intro')),uiBtn(t('garmin.connect'),'garminConnect(this)','primary'));
    }else if(s.waitlist||s.full){
      parts.push('<div class="card" id="g_full">'+uiStack('<b class="sm">'+esc(t('garmin.fullT'))+'</b>',
        p(t('garmin.fullBody',{n:s.waitlist?s.waitlist.position:'—'}),'sm muted'))+'</div>',
        s.waitlist?uiBtn(t('garmin.leaveQueue'),'garminLeave(this)','ghost'):uiBtn(t('garmin.joinQueue'),'garminJoin(this)','primary'));
    }else{
      parts.push(p(t('garmin.intro')),p(t('garmin.privacy'),'tiny dim'),uiBtn(t('garmin.connect'),'garminConnect(this)','primary'));
    }
    if(s.owner)parts.push(garminOwnerCard(s.owner));
    body=uiStack.apply(null,parts);
  }
  return uiScreen({title:GARMIN_NAME,body:body});
}
/* Shown only when the server says this account is the owner; the server
   refuses these calls to anyone else regardless (403). */
function garminOwnerCard(o){
  const p=(x,cls)=>'<p class="'+(cls||'tiny dim')+'" style="margin:0">'+esc(x)+'</p>';
  return'<div class="card" id="g_owner">'+uiStack('<b class="sm">'+esc(t('garmin.ownerT'))+'</b>',p(t('garmin.ownerBody'),'sm muted'),
    o.ready?'':p(t('garmin.ownerUnset')),
    o.key?p(t('garmin.keyOn'),'sm'):'',
    '<label class="k-field"><span class="k-flabel">'+esc(t(o.key?'garmin.keyReplace':'garmin.keyLabel'))+'</span><input type="password" id="g_key" data-nodraft autocomplete="off"></label>',
    uiBtn(t('garmin.keySave'),'garminKeySave(this)'),
    o.key&&o.ready?uiBtn(t('garmin.pull'),'garminPull(this)','primary'):'',
    o.lastPull?p(t('garmin.lastPull',{when:gWhen(o.lastPull)})):'',
    o.backoffUntil&&o.backoffUntil>Date.now()?p(t('garmin.backoff',{when:gWhen(o.backoffUntil)})):'',
    o.error?p(t('garmin.pullErr',{why:o.error})):'',
    o.capacity?p(t('garmin.capacity',{used:o.capacity.used,cap:o.capacity.cap})):'',
    o.key?uiBtn(t('garmin.keyDel'),'garminKeyDel()','ghost'):'')+'</div>';
}
const gErr=e=>{const k=e&&e.message||'';return /garmin\.unset/.test(k)?t('garmin.err_unset'):k};
async function garminConnect(btn){
  try{const r=await uiBusy(btn,()=>api('integrations/garmin/connect',{method:'POST',body:{}}));location.href=r.url}
  catch(e){await garminLoad();render();if(!(GSTAT&&GSTAT.waitlist))toast(gErr(e),{kind:'bad'})}
}
async function garminJoin(btn){try{await uiBusy(btn,()=>api('integrations/garmin/waitlist',{method:'POST',body:{}}))}catch(e){toast(gErr(e),{kind:'bad'})}await garminLoad();render()}
async function garminLeave(btn){try{await uiBusy(btn,()=>api('integrations/garmin/waitlist',{method:'DELETE',body:{}}))}catch(e){toast(gErr(e),{kind:'bad'})}await garminLoad();render()}
function garminDisconnectAsk(){
  confirmSheet(t('garmin.discQ'),t('garmin.discBody'),t('garmin.disconnect'),async function(){
    try{await api('integrations/garmin/disconnect',{method:'POST',body:{}});toast(t('garmin.discDone'),{kind:'ok'})}
    catch(e){toast(gErr(e),{kind:'bad'})}
    await garminLoad();render();
  });
}
async function garminKeySave(btn){
  const i=$('#g_key'), key=i?i.value.trim():''; if(!key)return;
  try{await uiBusy(btn,()=>api('integrations/garmin/personal/key',{method:'POST',body:{key:key}}));if(i)i.value='';toast(t('garmin.keySaved'),{kind:'ok'})}
  catch(e){toast(gErr(e),{kind:'bad'})}
  await garminLoad();render();
}
function garminKeyDel(){
  confirmSheet(t('garmin.keyDel'),t('garmin.ownerBody'),t('garmin.keyDel'),async function(){
    try{await api('integrations/garmin/personal/key',{method:'DELETE',body:{}});toast(t('garmin.keyGone'),{kind:'ok'})}catch(e){toast(gErr(e),{kind:'bad'})}
    await garminLoad();render();
  });
}
async function garminPull(btn){
  try{const r=await uiBusy(btn,()=>api('integrations/garmin/personal/pull',{method:'POST',body:{days:7}}));
    toast(t('garmin.pulled',{n:r.records||0}),{kind:'ok'});await garminSync(true)}
  catch(e){toast(gErr(e),{kind:'bad'})}
  await garminLoad();render();
}
async function garminSyncNow(btn){
  try{const n=await uiBusy(btn,()=>garminSync(true));toast(n?t('garmin.synced',{n:n}):t('garmin.upToDate'),{kind:'ok'})}
  catch(e){toast(gErr(e),{kind:'bad'})}
  await garminLoad();render();
}

/* ---------- the sync: what is new since the last ask ---------- */
async function garminSync(force){
  if(GBUSY||!signedIn()||(!force&&!ST.settings.garminOn))return 0;
  GBUSY=true; let n=0;
  try{
    let since=+ST.settings.garminAt||0, more=true, rounds=0;
    while(more&&rounds++<10){
      const r=await api('integrations/garmin/data?since='+since);
      if(r.records&&r.records.length){garminApply(r.records);n+=r.records.length}
      since=r.next||since; more=!!r.more;
    }
    if(since!==(+ST.settings.garminAt||0)){ST.settings.garminAt=since;save()}
    if(n&&!force)render();
  }finally{GBUSY=false}
  return n;
}
/* Records into the state the way an archive import writes them: an activity
   by its Garmin id (one deleted here stays deleted: ST.extGone), a day's
   readings merged into ST.daily, with where they came from. */
function garminApply(records){
  const gone={}; (ST.extGone||[]).forEach(function(x){gone[x]=1});
  if(!ST.daily||typeof ST.daily!=='object')ST.daily={};
  records.forEach(function(r){
    const via=r.source==='garmin_personal'?'garmin_personal':'garmin_starter', dev=r.device||null;
    if(r.kind==='activity'){
      const d=r.data||{}; if(!d.ext||gone[d.ext])return;
      const was=acts().find(function(a){return a.ext===d.ext});
      if(was)Object.assign(was,d,{source:'garmin',via:via,dev:dev||was.dev||null});
      else acts().push(Object.assign({id:uid()},d,{source:'garmin',via:via,dev:dev}));
      return;
    }
    if(!r.date)return;
    ST.daily[r.date]=Object.assign({},ST.daily[r.date]||{},r.data||{},{via:via},dev?{dev:dev}:{});
  });
  acts().sort(function(x,y){return x.date<y.date?1:-1});
  save();
}
/* Back from Garmin's consent page: ?garmin=connected|full|denied|expired|taken|error. */
function garminBack(){
  const m=/[?&]garmin=([a-z]+)/.exec(location.search||''); if(!m)return;
  history.replaceState(null,'',location.pathname+location.hash);
  const k=m[1], known=['connected','full','denied','expired','taken','error'];
  const said={connected:t('garmin.back_connected'),full:t('garmin.back_full'),denied:t('garmin.back_denied'),expired:t('garmin.back_expired'),taken:t('garmin.back_taken'),error:t('garmin.back_error')};
  toast(said[known.indexOf(k)>=0?k:'error'],{kind:k==='connected'?'ok':k==='full'?'info':'bad'});
  TAB='me';NAV=[{screen:'garmin',params:{}}];GSTAT=null;
  garminLoad().then(function(){render();if(k==='connected')garminSync(true)});
}
if(typeof window!=='undefined'){
  window.addEventListener('load',function(){setTimeout(function(){try{garminBack()}catch(e){}try{garminSync()}catch(e){}},800)});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)try{garminSync()}catch(e){}});
}
