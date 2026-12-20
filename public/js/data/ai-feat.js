/* OVERHUMAN — each AI feature on or off on its own.

   Ivan, 20 Dec: «Так само і AI, доступи до AI мають бути. Повинні бути
   категорії, підкатегорії, все дуже зручно і якісно розбито.» The account's
   `ai` consent (data/consent.js) still says whether anything goes to an AI at
   all; under it each feature can be turned off by itself.

   The decision: ST.settings.aiFeat[<feature>] = {on, at} — a value either way,
   off stored as on:false, never a missing field once answered; stamped, and a
   decision in SYNC_DECISIONS (data/sync.js), so the later answer wins on every
   device, off included. No record is the default: on, as it was before.

   Three places hold it, and they are kept together:
     - this phone skips the call: api() (data/api.js) answers a turned-off
       feature's request itself with {off:true, reason:'consent'} — the shape
       the Worker gives — so every screen already falls back to its rules;
     - the account holds a mirror (worker/consent.js, kind ai.<feature>), so
       the server refuses it too and not one request leaves;
     - aiFeatSync() at sign-in squares the two: whichever was decided later wins.
   The feature names are the kinds the Worker's aiAsk is called with. */
const AI_FEATS=['explain','weekly','swap','draft','label','supp','import'];
/* The routes each feature is asked through (worker/index.js routes). */
const AI_FEAT_PATH=[[/^ai\/explain\b/,'explain'],[/^ai\/weekly$/,'weekly'],[/^ai\/swap\b/,'swap'],[/^ai\/draft\b/,'draft'],
  [/^food\/label\b/,'label'],[/^ai\/supp-lookup\b/,'supp'],[/^import\/(structure|suggest|vision)\b/,'import']];
/* The record, or null while never answered. A read only. */
function aiFeatRec(k){
  const m=ST.settings&&ST.settings.aiFeat, r=m&&typeof m==='object'?m[k]:null;
  return r&&typeof r==='object'&&typeof r.on==='boolean'?r:null;
}
function aiFeatOn(k){const r=aiFeatRec(k);return r?r.on:true}
/* A path's feature, or null for a request that is not an AI feature. */
function aiFeatOf(path){
  const p=String(path||'');
  for(const x of AI_FEAT_PATH)if(x[0].test(p))return x[1];
  return null;
}
/* api()'s gate: the answer for a turned-off feature, or null to send the request. */
function aiFeatGate(path){
  const k=aiFeatOf(path);
  return k&&!aiFeatOn(k)?{off:true,reason:'consent',feat:k}:null;
}
/* The person's answer: stamped, saved, mirrored to the account. */
async function aiFeatSet(k,on){
  if(AI_FEATS.indexOf(k)<0)return;
  if(!ST.settings.aiFeat||typeof ST.settings.aiFeat!=='object')ST.settings.aiFeat={};
  ST.settings.aiFeat[k]={on:!!on,at:Date.now()};
  save();
  await aiFeatPush(k);
}
async function aiFeatPush(k){
  const r=aiFeatRec(k);
  if(!r||typeof signedIn!=='function'||!signedIn())return;
  try{await api('consents',{method:'POST',body:{kind:'ai.'+k,granted:r.on,v:'1'}})}catch(e){/* offline: aiFeatSync sends it at the next start */}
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
    if(mine&&(!theirs||(theirs.granted!==mine.on&&mine.at>(+theirs.at||0))))await aiFeatPush(k);
    else if(theirs&&(!mine||(mine.on!==theirs.granted&&(+theirs.at||0)>mine.at))){
      if(!ST.settings.aiFeat||typeof ST.settings.aiFeat!=='object')ST.settings.aiFeat={};
      ST.settings.aiFeat[k]={on:theirs.granted,at:+theirs.at||Date.now()};took=true;
    }
  }
  if(took){save();if(typeof renderBg==='function')renderBg()}
}
/* Each start, signed in: after the consents and the first sync have had their turn. */
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('load',()=>{setTimeout(()=>{try{aiFeatSync()}catch(e){}},5000)});
