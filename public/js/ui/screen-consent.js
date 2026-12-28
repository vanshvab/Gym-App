/* OVERHUMAN — asking for the two consents, and changing them later
   (data/consent.js, worker/consent.js; legal R3, App Store 5.1.2(i)).

   Asked once each, right after sign-in or at the first start after this
   arrived, one question at a time in the same sheet: first whether the
   account keeps a copy, then whether AI may explain. Each is a choice between
   two buttons, nothing typed (a popup, CLAUDE.md "Search and sheets"). A
   sheet pulled away unanswered is asked again at the next start: no answer is
   not a yes. Settings → Private holds both as switches. */
let CONSENTQ=null;                    // the question on screen, or null
let CONSENTTRY=0;                     // waits for another sheet to close, a few times
function consentAsk(next0){
  if(!signedIn())return;
  const c=CL().consent; if(!c)return;                 // not read from the account yet
  /* Under 18 nothing more is asked, and the date of birth, when it is not known, is asked first, on a screen of its own
     that comes back here (ui/screen-age.js). */
  if(typeof ageBlocked==='function'&&(ageBlocked()||ageDue())){CONSENTQ=null;return}
  const ageAsk=false;
  /* Then, for whoever keeps a cycle: keep it with the account too, its own explicit yes
     (core/private.js, privAskDue — not again within 30 days of "not now"). */
  const next=ageAsk?'age':c.sync===null||syncAskAgain()?'sync':(c.ai===null?'ai':(typeof privAskDue==='function'&&privAskDue()||cyclePgDue()?'cycle':null));
  CONSENT_THEN=null;
  if(!next){CONSENTQ=null;if(next0&&SHEET)closeSheet();return}
  /* Another sheet is open (a link opened at sign-in, a friend request): the
     question waits for it rather than replacing it. Ours is known by what is on screen: a
     question of ours that was pulled away left CONSENTQ behind, and the next ask then took
     somebody else's sheet for its own. */
  const mine=CONSENTQ&&/data-consent=/.test(String(SHEET||''));
  if(SHEET&&!mine&&!next0){if(CONSENTTRY++<20)setTimeout(consentAsk,1500);return}
  CONSENTQ=next;
  sheet(consentHtml(next));
}
/* Each question's keys, written out whole (test/strings.test.js reads them). */
const CONSENT_K={
  sync:['consent.sync.title','consent.sync.lead','consent.sync.what','consent.sync.where','consent.sync.never','consent.sync.undo','consent.sync.yes','consent.sync.no'],
  cycle:['consent.cycle.title','consent.cycle.lead','consent.cycle.what','consent.sync.where','consent.cycle.never','consent.cycle.stay','consent.cycle.yes','consent.cycle.no'],
  gear:['consent.gear.title','consent.gear.lead','consent.gear.what','consent.sync.where','consent.gear.never','consent.gear.undo','consent.cycle.yes','consent.cycle.no'],
  ai:['consent.ai.title','consent.ai.lead','consent.ai.what','consent.ai.who','consent.ai.without',null,'consent.ai.yes','consent.ai.no']};
const CONSENT_COPY={train:['consent.copy.train','consent.copy.trainT'],injury:['consent.copy.injury','consent.copy.injuryT'],watch:['consent.copy.watch','consent.copy.watchT'],
  body:['consent.copy.body','consent.copy.bodyT'],food:['consent.copy.food','consent.copy.foodT'],prof:['consent.copy.prof','consent.copy.profT'],you:['consent.copy.you','consent.copy.youT']};
/* An icon in the hue of the area it belongs to (also ui/safety.js). */
const cnIcon=(ic,hue)=>'<span class="k-ic'+(hue?' cn-'+hue:'')+'" aria-hidden="true">'+icon(ic,20)+'</span>';
/* Everything the copy holds (domain/copy-list.js). Asked again: what the older list did not name comes first. */
function consentCopyList(again){
  const rows=f=>COPY_GROUPS.filter(f).map(function(g){const x=CONSENT_COPY[g.k];
    return uiRow({raw:true,cls:'wk-wrap',pic:cnIcon(g.ic,g.hue),label:esc(t(x[0])),sub:esc(t(x[1])),attr:'data-copy="'+g.k+'"'})});
  return again?uiList(rows(g=>g.fresh),t('consent.copy.new'))+uiList(rows(g=>!g.fresh),t('consent.copy.rest')):uiList(rows(()=>true),t('consent.sync.what'));
}
/* The cycle's question asked again for a pregnancy, in the shape of the permission sheets of 28 Dec (ui/screen-say.js
   sayAsk, the same classes): a title, one line, three short rows with their pictures, the rest behind "More". What the
   second button does to the whole cycle stands by it, always in sight. */
function consentPgHtml(){
  const row=(ic,k)=>'<li>'+icon(ic,22)+'<span>'+esc(t(k))+'</span></li>';
  return'<div class="cnsheet syas" data-consent="cycle" data-again><h3>'+esc(t('consent.cycle.pgTitle'))+'</h3>'+
    '<p class="cnpgl">'+esc(t('consent.cycle.pgLead'))+'</p>'+
    '<ul>'+row('calendar','consent.cycle.pg1')+row('crew','consent.cycle.pg2')+row('lock','consent.cycle.pg3')+'</ul>'+
    '<details class="symore"><summary>'+esc(t('consent.cycle.pgMoreT'))+icon('down',16)+'</summary><p>'+esc(t('consent.cycle.pgMore'))+'</p>'+
      '<a class="tiny cnlink" href="/privacy.html" target="_blank" rel="noopener">'+esc(t('consent.privacy'))+'</a></details>'+
    uiStack(uiBtn(t('consent.cycle.yes'),"consentAnswer('cycle',true,this)",'primary',' data-yes'),
      uiBtn(t('consent.cycle.pgNo'),"consentAnswer('cycle',false,this)",'',' data-no'),
      '<p class="cnpgn">'+esc(t('consent.cycle.pgStay'))+'</p>')+'</div>';
}
function consentHtml(kind){
  const sync=kind==='sync', again=sync&&syncAskAgain(), pg=kind==='cycle'&&cycleAskAgain();
  if(pg)return consentPgHtml();
  const k=CONSENT_K[kind];
  return'<div class="cnsheet" data-consent="'+kind+'"'+(again?' data-again':'')+'>'+uiStack(
    '<h3>'+esc(t(again?'consent.sync.againTitle':k[0]))+'</h3>',
    '<p class="sm">'+esc(t(again?'consent.sync.again':k[1]))+'</p>',
    sync?consentCopyList(again):'<p class="sm cnfact">'+esc(t(k[2]))+'</p>',
    '<p class="sm cnfact">'+esc(t(k[3]))+'</p>',
    '<p class="tiny dim">'+esc(t(k[4]))+'</p>',
    k[5]?'<p class="tiny dim">'+esc(t(k[5]))+'</p>':'',
    '<a class="tiny cnlink" href="/privacy.html" target="_blank" rel="noopener">'+esc(t('consent.privacy'))+'</a>')+
    '<div class="cnacts">'+uiBtn(t(k[6]),"consentAnswer('"+kind+"',true,this)",'primary',' data-yes')+
    uiBtn(t(k[7]),"consentAnswer('"+kind+"',false,this)",'',' data-no')+'</div></div>';
}
/* A no that takes back a yes deletes the account's copy, so the phone first takes whatever of it is not here yet: a phone
   just signed in may hold nothing. False when that could not be done, and then nothing is deleted. */
async function consentCopyHere(){
  if(!consentOk('sync'))return true;
  await syncNow(true);
  if(!consentOk('sync'))return true;          // withdrawn on another device meanwhile
  const r=await api('state');
  return !(r&&r.rev)||r.rev===CL().rev;
}
async function consentAnswer(kind,yes,el){
  /* "Not now" to the cycle is not a withdrawal of the copy: only its date is kept, on this phone. */
  /* Asked again for a pregnancy (cycle '2'), its no is an answer: the cycle leaves the account and stays on this phone. */
  if(kind==='cycle'&&!yes&&!cycleAskAgain()){privAskLater();CONSENTQ=null;closeSheet();return}
  if(kind==='sync'&&!yes){
    let here=false; try{here=await uiBusy(el,consentCopyHere)}catch(e){}
    if(!here){toast(t('consent.sync.wait'),{kind:'warn'});return}
  }
  try{await uiBusy(el,()=>consentSet(kind,yes))}
  catch(e){toast(t('consent.fail'),{kind:'warn'});return}
  CONSENTQ=null;
  if((kind==='sync'||kind==='cycle'||kind==='gear')&&yes)syncNow(true);
  /* The next question, if one is due, goes into the same sheet: after the copy
     and AI, the cycle's own (core/private.js privAskDue). */
  if(kind!=='cycle'&&kind!=='gear')consentAsk(true);else closeSheet();
  if(kind==='cycle'){const f=CONSENT_THEN;CONSENT_THEN=null;if(f)f()}
}
/* A pregnancy is about to be written into the cycle records (the switch, «This is not right», a file's mark) by someone
   whose yes to the cycle in the account did not name one: the question first, then `then` whichever way it is answered.
   A sheet pulled away is no answer and nothing is written. Everyone else: `then` at once. */
let CONSENT_THEN=null;
const cycPgMark=()=>!!(PRIV.pg||Object.keys(PRIV.preg||{}).some(d=>PRIV.preg[d]===true));
const cyclePgDue=()=>cycleAskAgain()&&cycPgMark();
function cyclePgAsk(then){
  if(!signedIn()||!cycleAskAgain()){then();return}
  CONSENTQ='cycle';sheet(consentHtml('cycle'));CONSENT_THEN=then;
}
/* The gear's own question, on the first look at Gear and nowhere else (ui/screen-gear.js): only who has something to keep
   there is asked. A sheet pulled away is no answer: asked at the next look, and until then the gear stays on this phone. */
function consentAskGear(){
  if(!signedIn()||SHEET||!gearAskDue())return;
  CONSENTQ='gear';sheet(consentHtml('gear'));
}
/* Its switch in Settings, once Gear is open and there is gear or an answer. */
function consentGearRow(){
  return GEAR_OPEN&&consentOk('sync')&&(consentOf('gear')||gearAny(ST.gear))?switchRow(t('consent.row.gear'),consentOk('gear'),'consentGearS',{sub:t('consent.row.gearSub')}):'';
}
function consentGearS(v){
  if(v==='1'){consentSwitch('gear',true);return}
  confirmSheet(t('consent.gearOff.q'),t('consent.gearOff.body'),t('consent.gearOff.ok'),function(){consentSwitch('gear',false)});
}

/* ---------- Settings → Private ---------- */
function consentRows(){
  if(!signedIn())return'';
  return switchRow(t('consent.row.sync'),consentOk('sync'),'consentSyncS',{sub:t('consent.row.syncSub')})+
    /* The cycle's own consent, once there is a copy and a cycle to keep in it (or it was given). */
    (consentOk('sync')&&(consentOk('cycle')||(typeof hasPrivate==='function'&&hasPrivate()))?
      switchRow(t('consent.row.cycle'),consentOk('cycle'),'consentCycleS',{sub:t('consent.row.cycleSub')}):'')+consentGearRow()+
    switchRow(t('consent.row.ai'),consentOk('ai'),'consentAiS',{sub:t('consent.row.aiSub')})+
    /* The program import's own yes (ui/screen-progimport.js piConsent): asked
       there once, changed here. Kept in the synced state, not on the server. */
    (typeof aiImportOk==='function'?switchRow(t('consent.row.aiImport'),aiImportOk(),'consentAiImportS',{sub:t('consent.row.aiImportSub')}):'');
}
function consentAiImportS(v){aiImportSet(v==='1');toast(t('consent.saved'),{kind:'ok'});if(typeof setSheet==='function')setSheet()}
function consentCycleS(v){
  if(v==='1'){consentSwitch('cycle',true);return}
  /* Off takes the cycle out of the account: asked first, said plainly. */
  confirmSheet(t('consent.cycleOff.q'),t('consent.cycleOff.body'),t('consent.cycleOff.ok'),function(){consentSwitch('cycle',false)});
}
function consentSyncS(v){
  if(v==='1'){consentSwitch('sync',true);return}
  /* Off deletes the account's copy: asked first, said plainly. */
  confirmSheet(t('consent.off.q'),t('consent.off.body'),t('consent.off.ok'),function(){consentSwitch('sync',false)});
}
function consentAiS(v){consentSwitch('ai',v==='1')}
async function consentSwitch(kind,on){
  try{
    await consentSet(kind,on);
    toast(t('consent.saved'),{kind:'ok'});
    if((kind==='sync'||kind==='cycle')&&on||kind==='gear')syncNow(true);      // the gear off: the copy goes again without it
  }catch(e){toast(t('consent.fail'),{kind:'warn'})}
  if(typeof setSheet==='function')setSheet();
}
