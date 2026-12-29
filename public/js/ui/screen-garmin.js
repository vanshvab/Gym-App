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
/* Garmin's API Brand Guidelines: data from the API is attributed as
   "Garmin [device model]", or as Garmin when the model is not known. */
const garminSrc=dev=>!dev?'Garmin':/^garmin\b/i.test(dev)?String(dev):'Garmin '+dev;
async function garminLoad(){
  if(!signedIn()){GSTAT={signedOut:true};return}
  try{GSTAT=await api('integrations/garmin/status')}catch(e){GSTAT={error:e.message};return}
  garminKnow(GSTAT);
  /* Remembered, so the phone asks for new data only while connected. */
  const on=!!GSTAT.connected||!!GSTAT.personal;
  if(!!ST.settings.garminOn!==on){ST.settings.garminOn=on;save()}
  garminPurge(GSTAT.purged);
}
/* Whether Garmin is offered: not where the server says it has no Garmin connection to give (Ivan, 24 Dec). Whoever is
   connected, waits in the queue or has the Personal API always sees it, and an answer that is not here hides nothing.
   GNONE: the server's last no; asked once for an account, by the first screen that would draw the row. */
let GNONE=false, GASKED=null;
function garminKnow(s){
  const was=GNONE;
  if(s&&typeof s.available==='boolean')GNONE=!s.available&&!s.connected&&!s.personal&&!s.waitlist;
  return GNONE!==was;
}
function garminOffered(){
  if(ST.settings.garminOn)return true;
  const tok=signedIn()?String(CL().token):null;
  if(!tok)return!GNONE;
  if(GASKED!==tok){
    GASKED=tok;GNONE=false;
    if(!garminKnow(GSTAT)&&!GSTAT)setTimeout(function(){api('integrations/garmin/status').then(function(s){if(GASKED===tok&&garminKnow(s))renderBg()},function(){})},0);
  }
  return!GNONE;
}
/* One status request at a time: the screen and its opener share it. */
let GLOAD=null;
function garminFetch(){
  if(!GLOAD)GLOAD=garminLoad().then(function(){GLOAD=null},function(){GLOAD=null});
  return GLOAD;
}
function garminOpen(){go('garmin');GSTAT=null;garminFetch().then(render)}
/* The screen drawn with no status: after iOS stopped the app, core/resume.js
   puts the screen back on the next start, but GSTAT lived only in the old
   page and garminOpen() is not what drew it — so the page sat on its spinner
   for ever. The draw itself only asks; the answer lands after the await and
   is drawn with renderBg(), never inside the read. */
function garminWant(){
  if(GSTAT||GLOAD)return;
  setTimeout(function(){
    if(GSTAT||GLOAD)return;
    garminFetch().then(function(){const top=NAV.length?NAV[NAV.length-1]:null;if(top&&top.screen==='garmin'&&typeof renderBg==='function')renderBg()});
  },0);
}
/* How fresh the connection is, for the row in the list and the card inside (Ivan, 22 Dec, approved with the
   mockup). A watch worn every day sends
   something daily and one missed day is a flat battery; two days of nothing is worth a word (our own choice). */
const GARMIN_QUIET=48*3600000;
function garminQuiet(){const c=GSTAT&&GSTAT.connected;return !!(c&&c.lastPush&&Date.now()-c.lastPush>GARMIN_QUIET)}
function garminBad(){return garminQuiet()||!!(GSTAT&&(GSTAT.error||GSTAT.personal&&GSTAT.personal.error))}
function garminRowSub(){
  if(!GSTAT)return'';
  if(GSTAT.error)return t('garmin.rowNoCheck');
  const last=GSTAT.connected&&GSTAT.connected.lastPush;
  if(last)return t(garminQuiet()?'garmin.rowQuiet':'garmin.rowFresh',{when:gWhen(last)});
  if(GSTAT.personal&&GSTAT.personal.error)return t('garmin.rowFailed');
  return t(GSTAT.connected?'garmin.rowOn':GSTAT.waitlist?'garmin.rowWait':'garmin.rowOff');
}
const gWhen=ms=>ms?fmtDate(iso(new Date(ms)),{day:'numeric',month:'short'})+' '+new Date(ms).toTimeString().slice(0,5):'—';
function viewGarmin(){
  const s=GSTAT, p=(x,cls)=>'<p class="'+(cls||'sm')+'" style="margin:0">'+esc(x)+'</p>';
  let body='';
  if(!s){body=uiWait(GARMIN_NAME);garminWant()}
  else if(s.signedOut)body=uiStack(p(t('garmin.intro')),p(t('garmin.signIn'),'sm muted'),uiBtn(tr('Увійти поштою'),'authSheet()','primary'));
  else if(s.error)body=uiStack(p(s.error,'sm muted'),uiBtn(t('food.retry'),'garminOpen()'));
  else{
    const parts=[];
    if(s.connected){
      /* No button to press: Garmin pushes as the watch syncs and the app
         fetches what is new whenever it opens. The card says when Garmin last
         sent something — or, before the first push, what to expect. */
      const last=s.connected.lastPush;
      parts.push('<div class="card" id="g_on">'+uiStack('<b class="sm">'+esc(t('garmin.connected'))+'</b>',
        s.connected.device?p(garminSrc(s.connected.device),'sm muted'):'',
        p(last?t('garmin.lastSync',{when:gWhen(last)}):t('garmin.waitFirst'),'sm'),
        garminQuiet()?p(t('garmin.quietHow'),'sm muted'):'',
        last?'':p(t('garmin.noHistory'),'tiny dim'))+'</div>');
      parts.push(uiBtn(t('garmin.disconnect'),'garminDisconnectAsk()','ghost'));
    }else if(!s.available){
      parts.push(p(t('garmin.intro')),p(t('garmin.unavailable'),'sm muted'));
    }else if(s.waitlist&&s.waitlist.invited){
      parts.push('<div class="card" id="g_inv">'+uiStack('<b class="sm">'+esc(t('garmin.invitedT'))+'</b>',p(t('garmin.invitedBody'),'sm muted'))+'</div>',
        p(t('garmin.intro')),uiBtn(t('garmin.connect'),'garminConnect(this)','primary'));
    }else if(s.waitlist||s.full){
      parts.push('<div class="card" id="g_full">'+uiStack('<b class="sm">'+esc(t('garmin.fullT'))+'</b>',
        p(s.waitlist?t('garmin.fullBody',{n:s.waitlist.position}):t('garmin.fullJoin'),'sm muted'))+'</div>',
        s.waitlist?uiBtn(t('garmin.leaveQueue'),'garminLeave(this)','ghost'):uiBtn(t('garmin.joinQueue'),'garminJoin(this)','primary'));
    }else{
      parts.push(p(t('garmin.intro')),p(t('garmin.privacy'),'tiny dim'),uiBtn(t('garmin.connect'),'garminConnect(this)','primary'));
    }
    if(s.personal)parts.push(garminPersonalCard(s.personal));
    body=uiStack.apply(null,parts);
  }
  return uiScreen({title:GARMIN_NAME,body:body});
}
/* Shown only when the server says this account is on the Personal API list;
   the server refuses these calls to anyone else regardless (403). */
function garminPersonalCard(o){
  const p=(x,cls)=>'<p class="'+(cls||'tiny dim')+'" style="margin:0">'+esc(x)+'</p>';
  return'<div class="card" id="g_personal">'+uiStack('<b class="sm">'+esc(t('garmin.persT'))+'</b>',p(t('garmin.persBody'),'sm muted'),
    o.ready?'':p(t('garmin.persUnset')),
    o.key?p(t('garmin.keyOn'),'sm'):'',
    '<label class="k-field"><span class="k-flabel">'+esc(t(o.key?'garmin.keyReplace':'garmin.keyLabel'))+'</span><input type="password" id="g_key" data-nodraft autocomplete="off"></label>',
    uiBtn(t('garmin.keySave'),'garminKeySave(this)'),
    o.key&&o.ready?uiBtn(t('garmin.pull'),'garminPull(this)','primary'):'',
    o.lastPull?p(t('garmin.lastPull',{when:gWhen(o.lastPull)})):'',
    o.backoffUntil&&o.backoffUntil>Date.now()?p(t('garmin.backoff',{when:gWhen(o.backoffUntil)})):'',
    o.error?p(t('garmin.pullErr',{why:o.error})):'',
    o.capacity?p(t('garmin.capacity',{used:o.capacity.used,cap:o.capacity.cap})):'',
    o.capture!=null?p(t('garmin.captured',{n:o.capture}),'sm muted'):'',
    o.capture?uiBtn(t('garmin.capDl'),'garminCapDl(this)'):'',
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
/* This account's own recorded pushes (GARMIN_CAPTURE=1), de-identified on the
   server, saved as one file for test/fixtures/garmin-push/ (its README). */
async function garminCapDl(btn){
  try{const r=await uiBusy(btn,()=>api('integrations/garmin/capture'));
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));
    a.download='garmin-push-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
  catch(e){toast(gErr(e),{kind:'bad'})}
}
async function garminKeySave(btn){
  const i=$('#g_key'), key=i?i.value.trim():''; if(!key)return;
  try{await uiBusy(btn,()=>api('integrations/garmin/personal/key',{method:'POST',body:{key:key}}));if(i)i.value='';toast(t('garmin.keySaved'),{kind:'ok'})}
  catch(e){toast(gErr(e),{kind:'bad'})}
  await garminLoad();render();
}
function garminKeyDel(){
  confirmSheet(t('garmin.keyDel'),t('garmin.persBody'),t('garmin.keyDel'),async function(){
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
    if(n&&!force)renderBg();
    await snowFiles();                                  // the runs of the days on snow that came with their totals alone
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
      const was=acts().find(function(a){return actExts(a).indexOf(d.ext)>=0});
      /* A workout that came as a file stays that file's record: Garmin's id is noted, so it is not
         added again, and none of the API's data goes in — withdrawing consent has nothing to take out of it. */
      if(was&&was.source==='file')return;
      const tw=was?null:actTwin(acts().filter(function(a){return a.source==='file'}),d);
      if(tw&&tw.how==='same'){tw.a.srcs=(tw.a.srcs||[]).concat({ext:d.ext,app:'Garmin'});return}
      if(was)Object.assign(was,d,{source:'garmin',via:via,dev:dev||was.dev||null});
      else acts().push(Object.assign({id:uid()},d,{source:'garmin',via:via,dev:dev}));
      return;
    }
    if(!r.date)return;
    const old=ST.daily[r.date]||{}, day=Object.assign({},old,r.data||{},{via:via},dev?{dev:dev}:{});
    /* Body Battery field by field: a push without the waking value must not
       wipe the one the archive gave the same date. */
    if(old.bb&&r.data&&r.data.bb)day.bb=Object.assign({},old.bb,r.data.bb);
    /* Which readings of the day came through Garmin's API, so withdrawing
       consent removes exactly those (garminPurge) and nothing typed or imported. */
    if(via==='garmin_starter')day.gk=Array.from(new Set([].concat(old.gk||[],Object.keys(r.data||{})))).sort();
    ST.daily[r.date]=day;
  });
  acts().sort(function(x,y){return x.date<y.date?1:-1});
  save();
}
/* ---------- consent withdrawn: this phone removes its copy ----------
   The server says when it last removed Garmin data of a kind (a permission
   taken back in Garmin Connect, Disconnect, deregistration). Each phone does
   the same to what it holds when it next sees that time — only what came
   through the Starter connection: an archive import or the Personal
   API is the person's own file and stays. Activities get their tombstone; a
   day keeps whatever did not come from Garmin and is stamped with the
   server's time, so every phone writes the same record and the merge takes
   it whole instead of joining the removed readings back. */
const GARMIN_HEALTH_KEYS=['rhr','steps','akcal','stress','im','sleep','hrv','bb'];
function garminPurge(p){
  if(!p||typeof p!=='object')return;
  const A=+p.activity||0, Hh=+p.health||0; let changed=false;
  if(A>(+ST.settings.garminPurgedA||0)){
    acts().filter(a=>a.via==='garmin_starter').forEach(a=>dropRec('act',a.id));
    ST.activities=acts().filter(a=>a.via!=='garmin_starter');
    ST.settings.garminPurgedA=A; changed=true;
  }
  if(Hh>(+ST.settings.garminPurgedH||0)){
    const daily=ST.daily&&typeof ST.daily==='object'?ST.daily:{};
    Object.keys(daily).forEach(function(d){
      const dd=daily[d]; if(!dd||(dd.via!=='garmin_starter'&&!dd.gk))return;
      const drop=new Set([].concat(dd.gk||GARMIN_HEALTH_KEYS,['gk','via','dev','at']));
      const kept={}; Object.keys(dd).forEach(k=>{if(!drop.has(k))kept[k]=dd[k]});
      if(dd.via!=='garmin_starter'){if(dd.via)kept.via=dd.via;if(dd.dev)kept.dev=dd.dev}
      kept.at=Hh; daily[d]=kept;
    });
    ST.settings.garminPurgedH=Hh; changed=true;
  }
  if(changed)save();
}
/* Back from Garmin's consent page: ?garmin=connected|full|denied|expired|taken|error. */
function garminBack(){
  const m=/[?&]garmin=([a-z]+)/.exec(location.search||''); if(!m)return;
  history.replaceState(null,'',location.pathname+location.hash);
  const k=m[1], known=['connected','full','denied','expired','taken','error'];
  const said={connected:t('garmin.back_connected'),full:t('garmin.back_full'),denied:t('garmin.back_denied'),expired:t('garmin.back_expired'),taken:t('garmin.back_taken'),error:t('garmin.back_error')};
  toast(said[known.indexOf(k)>=0?k:'error'],{kind:k==='connected'?'ok':k==='full'?'info':'bad'});
  TAB='me';NAV=[{screen:'garmin',params:{}}];GSTAT=null;
  garminFetch().then(function(){renderBg();if(k==='connected')garminSync(true)});
}
if(typeof window!=='undefined'){
  window.addEventListener('load',function(){setTimeout(function(){try{garminBack()}catch(e){}try{garminSync()}catch(e){}},800)});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)try{garminSync()}catch(e){}});
}
