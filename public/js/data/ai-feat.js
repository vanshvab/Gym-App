/* OVERHUMAN — each AI feature on or off on its own.

   Ivan, 20 Dec: «Так само і AI, доступи до AI мають бути. Повинні бути
   категорії, підкатегорії, все дуже зручно і якісно розбито.» The account's
   `ai` consent (data/consent.js) still says whether anything goes to an AI at
   all; under it each feature can be turned off by itself.

   The decision: ST.settings.aiFeat[<feature>] = {on, at} — a value either way,
   off stored as on:false, never a missing field once answered; stamped, and a
   decision in SYNC_DECISIONS (data/sync.js), so the later answer wins on every
   device, off included. No record is the default: on, as it was before.

   Above them all, «Усі AI-функції» is the account's `ai` consent (aiAllOff below).

   Three places hold it, and they are kept together:
     - this phone skips the call: api() (data/api.js) answers a turned-off
       feature's request itself with {off:true, reason:'consent'} — the shape
       the Worker gives — so every screen already falls back to its rules;
     - the account holds a mirror (worker/consent.js, kind ai.<feature>), so
       the server refuses it too and not one request leaves;
     - aiFeatSync() at sign-in squares the two: whichever was decided later wins.
   The feature names are the kinds the Worker's aiAsk is called with.

   Reading programs with AI ('import') has one record, not two: the stamped
   ST.settings.aiImport = {v, at} that the program import asks for once and that
   Settings › Private switches (domain/imports.js aiImportOk, ui/screen-progimport.js
   aiImportSet). The Access screen's row reads and writes that same value through
   aiFeatRec / aiFeatWrite, so the two switches cannot disagree (coordinator's
   decision, 21 Dec: «one decision, two places»). */
const AI_FEATS=['explain','weekly','swap','draft','label','meal','voice','import','gear'];
/* Asked by its own question before its first use: off until the person said yes to this wording of it or a later one. A question
   that names a new recipient or a new kind of data gets the next number here and in worker/consent.js, and an older yes stops counting. */
const AI_ASKED_V={meal:2,voice:2,gear:1}, AI_ASKED=Object.keys(AI_ASKED_V);
/* The routes each feature is asked through (worker/index.js routes). */
const AI_FEAT_PATH=[[/^ai\/explain\b/,'explain'],[/^ai\/weekly$/,'weekly'],[/^ai\/swap\b/,'swap'],[/^ai\/draft\b/,'draft'],
  [/^food\/label\b/,'label'],[/^ai\/meal\b/,'meal'],[/^ai\/gear\b/,'gear'],[/^ai\/voice\b/,'voice'],[/^import\/(structure|suggest|vision)\b/,'import']];
/* The record, or null while never answered. A read only. */
function aiFeatRec(k){
  if(k==='import'){
    const v=ST.settings&&ST.settings.aiImport;
    if(typeof v==='boolean')return{on:v,at:1};   // the first version's bare answer (normalizeAiImport dates it where it arrives)
    return v&&typeof v==='object'&&typeof v.v==='boolean'?{on:v.v,at:+v.at||1}:null;
  }
  const m=ST.settings&&ST.settings.aiFeat, r=m&&typeof m==='object'?m[k]:null;
  return r&&typeof r==='object'&&typeof r.on==='boolean'?r:null;
}
/* The one place a feature's answer is written: import's goes to its own record. */
function aiFeatWrite(k,on,at,v){
  if(k==='import'){ST.settings.aiImport={v:!!on,at:at};return}
  if(!ST.settings.aiFeat||typeof ST.settings.aiFeat!=='object')ST.settings.aiFeat={};
  ST.settings.aiFeat[k]=AI_ASKED_V[k]?{on:!!on,at:at,v:v||AI_ASKED_V[k]}:{on:!!on,at:at};
}
function aiFeatOn(k){const r=aiFeatRec(k), v=AI_ASKED_V[k];return r?r.on&&(!v||+r.v>=v):!v}
/* A path's feature, or null for a request that is not an AI feature. */
function aiFeatOf(path){
  const p=String(path||'');
  for(const x of AI_FEAT_PATH)if(x[0].test(p))return x[1];
  return null;
}
/* Every route that reaches an AI model — the six features and the body-fat estimate.
   The weekly report's schedule (ai/weekly-prefs) only stores a weekday and an hour. */
const AI_ANY_PATH=/^(ai\/(?!weekly-prefs\b)|food\/label\b|import\/(structure|suggest|vision)\b)/;
/* «Усі AI-функції» is the account's `ai` consent (data/consent.js, worker/consent.js):
   the person's own decision, kept apart from the features' records, so turning it
   on again brings each feature back exactly as it was. Turned off, the server refuses
   every AI kind and the phone answers here, so nothing leaves. Only a no that is on
   record counts: an answer not read from the account yet (offline, before sign-in,
   a copy holding only the body-photo answer) is not a no — the server still holds
   the gate for a question never answered. */
function aiAllOff(){
  if(typeof consentOf!=='function')return false;
  const c=consentOf('ai');
  return !!(c&&c.granted===false);
}
/* api()'s gate: the answer for a turned-off feature, or null to send the request. */
function aiFeatGate(path){
  const p=String(path||'');
  if(AI_ANY_PATH.test(p)&&aiAllOff()){
    /* The body-fat estimate is refused the way its route refuses (worker/body-ai.js: 403 bodyai.consent). */
    if(/^ai\/bodyfat-photo\b/.test(p))return{raise:'bodyai.consent',status:403};
    return{off:true,reason:'consent',all:true};
  }
  const k=aiFeatOf(p);
  return k&&!aiFeatOn(k)?{off:true,reason:'consent',feat:k}:null;
}
/* The person's answer: stamped, saved, mirrored to the account. */
async function aiFeatSet(k,on){
  if(AI_FEATS.indexOf(k)<0)return;
  aiFeatWrite(k,on,Date.now());
  save();
  await aiFeatPush(k);
}
async function aiFeatPush(k){
  const r=aiFeatRec(k);
  if(!r||typeof signedIn!=='function'||!signedIn())return;
  try{await api('consents',{method:'POST',body:{kind:'ai.'+k,granted:r.on,v:String(r.v||1)}})}catch(e){/* offline: aiFeatSync sends it at the next start */}
}
/* At sign-in and start: the account's mirror and this phone's answers, the later
   of the two wins. A record the account does not hold yet is sent; one the
   account decided later (another phone without the copy) is taken. */
async function aiFeatSync(){
  if(typeof signedIn!=='function'||!signedIn())return;
  let srv;
  try{srv=await api('consents')}catch(e){return}
  if(!srv||typeof srv!=='object')return;
  let took=false;
  for(const k of AI_FEATS){
    const mine=aiFeatRec(k), s=srv['ai.'+k];
    const theirs=s&&typeof s==='object'&&typeof s.granted==='boolean'?s:null;
    const other=mine&&theirs&&(theirs.granted!==mine.on||!!AI_ASKED_V[k]&&(+theirs.v||1)!==(+mine.v||1));
    if(mine&&(!theirs||(other&&mine.at>(+theirs.at||0))))await aiFeatPush(k);
    else if(theirs&&(!mine||(other&&(+theirs.at||0)>mine.at))){
      aiFeatWrite(k,theirs.granted,+theirs.at||Date.now(),+theirs.v||1);took=true;
    }
  }
  if(took){save();if(typeof renderBg==='function')renderBg()}
}
/* Each start, signed in, app.js calls aiFeatSync once the consents and the first sync have had their turn. */
