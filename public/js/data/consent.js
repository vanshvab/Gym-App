/* OVERHUMAN — the two consents, as the account keeps them (worker/consent.js).

   The decision lives on the server, so it holds on every device and can be
   shown (GDPR Art. 7(1)); CL().consent is this device's copy of it, never
   synced (CL() is the session's own part of ST, SYNC_SKIP). Its shape:
     undefined            not read from the account yet (offline, or before sign-in)
     {sync, ai, bodyai}   each null (never asked) or {granted, at, v}; bodyai is
                          the body-fat-from-photos switch (ui/screen-bfai.js)
   Nothing is sent to the account's copy without `sync` (data/sync.js,
   syncAllowed), and the server refuses it too. Nothing goes to AI without
   `ai`: the server answers {off, reason:'consent'} and the feature uses its
   rules. The questions are asked by ui/screen-consent.js. */
const CONSENT_V='1';                  // the wording's version: a new one may ask again
function consentOf(kind){const c=CL().consent;return c?c[kind]:undefined}
function consentOk(kind){const c=consentOf(kind);return !!(c&&c.granted)}
/* The account's answers, read into this device. A reply without both answers
   (a page that did not come from the Worker) changes nothing. */
async function consentLoad(){
  if(!signedIn())return;
  /* The account's age is read at the same moment (data/age.js): it is asked
     before the consents, and it decides what the app opens. */
  if(typeof ageLoad==='function')await ageLoad();
  try{
    const r=await api('consents');
    if(r&&Object.prototype.hasOwnProperty.call(r,'sync')&&Object.prototype.hasOwnProperty.call(r,'ai')){
      CL().consent={sync:r.sync,ai:r.ai,bodyai:r.bodyai||null};save();
      /* The photo estimate's own switch, answered on this phone while the
         account could not be reached: the later answer goes to the account. */
      if(typeof bfaiConsentSettle==='function')bfaiConsentSettle();
    }
  }catch(e){/* offline: the copy this device already has stands */}
}
/* Give or withdraw one consent. Withdrawing `sync` deletes the account's copy
   on the server; this device then starts from revision 0 if it is given again. */
async function consentSet(kind,granted){
  const r=await api('consents',{method:'POST',body:{kind:kind,granted:!!granted,v:CONSENT_V}});
  const c=Object.assign({sync:null,ai:null,bodyai:null},CL().consent||{});
  c[kind]={granted:!!r.granted,at:r.at,v:r.v};
  CL().consent=c;
  if(kind==='sync'){CL().rev=0;CL().hash=null}
  save();
  return r;
}
