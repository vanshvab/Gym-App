/* OVERHUMAN — putting the web app on the phone: the card on Sport and the iPhone's steps (Ivan, 24 Dec 2026: «Роби»).

   The card is drawn when all of this is true: signed in, a phone's browser, not installed (`standalone()`,
   true in the phone apps as well), no workout running, a minute since the page opened, three workouts finished here, never closed before. It arrives
   with the next drawing after that minute; nothing is redrawn for it.
   The answer is one setting, `inst`: 'no' closed, 'yes' installed. It travels with the settings, so it is asked once.

   On an iPhone the Home Screen app has a storage of its own: it opens empty and signed out. So before the steps are shown
   everything waiting is sent to the account (data/sync.js syncLeave) and the steps are not shown until it is there. What
   never goes to the account is named, and photos can be saved to the phone. Safari erases a site's storage after seven days
   of use without a visit to it (webkit.org, "Full Third-Party Cookie Blocking and More", 24 March 2020). */
const INST_AFTER=60000, INST_WORKOUTS=3, INST_SHARE=30;
let INSTAT=Date.now();                             // when the page opened
let INSTP=null;                                    // Chrome's own offer, held until the button is tapped
let INSTPH=[], INSTPHAT=0;                         // photos ready to be handed over, and how many already were
/* Safari itself: other iPhone browsers and the ones inside apps have their own menus, or no such item at all. */
const instSafari=()=>{const u=navigator.userAgent;return isIOS()&&/Safari\//.test(u)&&!/(CriOS|FxiOS|EdgiOS|OPiOS|OPT|GSA|DuckDuckGo|YaBrowser|FBAN|FBAV|Instagram|Line)\b/.test(u)};
/* How this browser can be offered it: 'prompt' (Android), 'steps' (iPhone), '' not at all. */
function instWay(){
  if(standalone())return'';                         // on the Home Screen, installed, or an app of its own (data/pulse.js)
  if(storeApp())return'';                           // the App Store or Google Play app is installed already (core/store-app.js)
  if(instSafari())return'steps';
  return INSTP&&/Android/.test(navigator.userAgent)?'prompt':'';
}
function instDue(){
  return signedIn()&&!ST.settings.inst&&!ST.draft&&Date.now()-INSTAT>=INST_AFTER&&!!instWay()&&
    ST.sessions.filter(s=>!s.src&&!s.hevy).length>=INST_WORKOUTS;
}
function instCard(){
  if(!instDue())return'';
  const steps=instWay()==='steps';
  return'<div class="card pushnudge" id="instcard"><div class="pnrow"><span class="metic">'+icon('phoneUp',20)+'</span><div class="grow"><b class="sm">'+esc(t('inst.title'))+'</b>'+
    '<div class="tiny dim">'+esc(t('inst.sub'))+'</div></div>'+
    '<button class="iconbtn" aria-label="'+esc(t('inst.close'))+'" onclick="instClose()">'+icon('close',16)+'</button></div>'+
    '<button class="btn block" id="instgo" onclick="'+(steps?'instSteps(this)':'instAsk()')+'">'+esc(t(steps?'inst.how':'inst.install'))+'</button></div>';
}
function instSet(v){ST.settings.inst=v;save()}
function instClose(){instSet('no');render()}
async function instAsk(){
  const p=INSTP; if(!p)return;
  INSTP=null;                                      // an offer can be shown once
  try{await p.prompt();const r=await p.userChoice;instSet(r&&r.outcome==='accepted'?'yes':'no')}catch(e){}
  renderBg();
}

/* ---------- the iPhone ---------- */
const instMsg=(h,p,btn)=>sheet('<div class="instsheet">'+uiStack('<h3>'+esc(t(h))+'</h3>','<p class="sm muted">'+esc(t(p))+'</p>',btn)+'</div>');
/* `push`: opened from "Notifications", which on an iPhone need the same steps. */
async function instSteps(el,push){
  if(!signedIn()){authSheet();return}
  const go=async function(){const why=await syncLeave();return{why:why,stay:why?null:await instStays()}};
  const r=el&&el.isConnected?await uiBusy(el,go):await go();
  if(!r)return;
  if(r.why==='workout')return instMsg('inst.workT','inst.workS',uiBtn(t('inst.ok'),'closeSheet()','primary'));
  if(r.why==='onlyHere')return instMsg('inst.onlyT','inst.onlyS',uiBtn(t('inst.onlyB'),"instConsent('sync')",'primary'));
  if(r.why)return instMsg('inst.waitT','inst.waitS',uiBtn(t('inst.retry'),'instSteps(this,'+!!push+')','primary'));
  instShow(r.stay,push);
}
function instShow(stay,push){
  const li=(ic,k)=>'<li>'+icon(ic,18)+'<span>'+esc(t(k))+'</span></li>';
  sheet('<div class="instsheet">'+uiStack('<h3>'+esc(t(push?'inst.pushTitle':'inst.title'))+'</h3>',
    push?'<p class="sm muted">'+esc(t('inst.pushSub'))+'</p>':'',
    instStayHtml(stay),
    '<ol class="hsteps">'+li('share','inst.s1')+li('plus','inst.s2')+li('check','inst.s3')+(push?li('bell','inst.s4'):'')+'</ol>',
    '<p class="tiny dim">'+esc(t('inst.menu'))+'</p>',
    '<p class="sm muted">'+esc(t('inst.again'))+'</p>',
    uiBtn(t('inst.ok'),'closeSheet()'))+'</div>');
}
/* The consent's own question, word for word (ui/screen-consent.js). */
function instConsent(kind){CONSENTQ=kind;sheet(consentHtml(kind))}
/* What the account does not keep. A photo store that cannot be read is not taken for an empty one: null. */
async function instStays(){
  let keys=null;try{keys=await photoKeys()}catch(e){}
  INSTPH=[];INSTPHAT=0;
  const pics=(keys||[]).filter(k=>!/^(ava-|avabig-|ride:)/.test(k));
  for(const k of pics){const b=await photoGet(k);
    if(b instanceof Blob)INSTPH.push(new File([b],'overhuman-'+k.replace(/[^\w-]+/g,'-')+(b.type==='image/png'?'.png':'.jpg'),{type:b.type||'image/jpeg'}))}
  const spots=gymSpots();
  return{photos:keys?pics.length:null,rides:(keys||[]).some(k=>/^ride:/.test(k)),
    cycle:privLocal()&&hasPrivate(),gyms:Object.keys(spots).length>0};
}
const instCanShare=()=>{try{return !!(INSTPH.length&&navigator.canShare&&navigator.canShare({files:INSTPH.slice(0,1)}))}catch(e){return false}};
function instSaveLabel(){
  const n=INSTPH.length;
  return n<=INST_SHARE?t('inst.save'):t('inst.saveSome',{a:INSTPHAT+1,b:Math.min(n,INSTPHAT+INST_SHARE),n:n});
}
function instStayHtml(s){
  const rows=[];
  if(s.photos!==0)rows.push(uiRow({raw:true,label:esc(t('inst.photos')),sub:esc(t('inst.photosSub')),value:s.photos?fmtNum(s.photos):''}));
  if(s.cycle)rows.push(uiRow({raw:true,label:esc(t('inst.cycle')),sub:esc(t('inst.cycleSub')),chev:1,onclick:"instConsent('cycle')"}));
  if(s.rides)rows.push(uiRow({raw:true,label:esc(t('inst.rides')),sub:esc(t('inst.ridesSub'))}));
  if(s.gyms)rows.push(uiRow({raw:true,label:esc(t('inst.gyms')),sub:esc(t('inst.gymsSub'))}));
  if(!rows.length)return'';
  return'<div class="k-group" id="inststay"><div class="k-sec">'+esc(t('inst.stay'))+'</div>'+uiList(rows)+'<p class="sm muted">'+esc(t('inst.stayWhy'))+'</p>'+
    (instCanShare()?uiBtn(instSaveLabel(),'instSave(this)','primary',' id="instsave"'):'')+'</div>';
}
/* The phone's own share sheet, thirty at a time: "Save Images" is in it. Closed without a choice, the same ones are offered again. */
async function instSave(el){
  const part=INSTPH.slice(INSTPHAT,INSTPHAT+INST_SHARE); if(!part.length)return;
  try{await navigator.share({files:part})}catch(e){return}
  INSTPHAT+=part.length;
  if(INSTPHAT<INSTPH.length){el.textContent=instSaveLabel();return}
  INSTPHAT=0;el.textContent=instSaveLabel();toast(t('inst.saved'),{kind:'ok'});
}

/* ---------- wiring ---------- */
window.addEventListener('beforeinstallprompt',function(e){
  if(!/Android/.test(navigator.userAgent))return;  // a computer keeps the browser's own offer
  e.preventDefault();INSTP=e;
});
window.addEventListener('appinstalled',function(){INSTP=null;instSet('yes');renderBg()});
/* Opened from the Home Screen: installed, so the browser beside it stops offering, through the account. */
window.addEventListener('load',function(){setTimeout(function(){
  if(signedIn()&&standalone()&&ST.settings.inst!=='yes')instSet('yes')},8000)});
