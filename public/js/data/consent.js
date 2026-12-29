/* OVERHUMAN — the two consents, as the account keeps them (worker/consent.js).

   The decision lives on the server, so it holds on every device and can be
   shown (GDPR Art. 7(1)); CL().consent is this device's copy of it, never
   synced (CL() is the session's own part of ST, SYNC_SKIP). Its shape:
     undefined            not read from the account yet (offline, or before sign-in)
     {sync, ai, bodyai, cycle}  each null (never asked) or {granted, at, v};
                          bodyai is the body-fat-from-photos switch
                          (ui/screen-bfai.js), cycle the cycle in the account
   Nothing is sent to the account's copy without `sync` (data/sync.js,
   syncAllowed), and the server refuses it too. Nothing goes to AI without
   `ai`: the server answers {off, reason:'consent'} and the feature uses its
   rules. The questions are asked by ui/screen-consent.js. */
/* Each question's wording version, recorded with the answer so a new wording
   can ask again. sync '2' (20 Dec): the copy's list no longer has the cycle,
   which stays on the phone until its own question, `cycle`, is answered yes
   (GDPR Art. 9 explicit consent; Ivan and the coordinator, 20 Dec —
   docs/legal-questions.md 5a). core/private.js privLocal reads the two.
   sync '3' (28 Dec): the list names every kind of data the copy holds (domain/copy-list.js), and a yes to '1' or '2' is
   asked again. `safety` is written with the version of its own text (ui/safety.js SAFETY_V). */
/* cycle '2' (28 Dec): the list names a pregnancy, marked by a file or switched on by the person. A yes to '1' did not
   name it, so it is asked once more before one is kept: at the start when a mark is already there, and at the tap
   that would write one (ui/screen-consent.js cyclePgAsk). Its no keeps the whole cycle on this phone only. */
const CONSENT_V={sync:'3',ai:'2',cycle:'2',gear:'1',live:'1'};     // live '1': the wording the Fable check confirmed, 29 Dec (data/strings/live.js live.c)
/* A yes to the copy given before the list named everything it holds: asked once more. The copy stays meanwhile;
   a no deletes it, as always. Raising CONSENT_V.sync is all it takes to ask again. */
function syncAskAgain(){const c=consentOf('sync');return!!(c&&c.granted&&!(+c.v>=+CONSENT_V.sync))}
function cycleAskAgain(){const c=consentOf('cycle');return!!(consentOk('sync')&&c&&c.granted&&!(+c.v>=+CONSENT_V.cycle))}
function consentOf(kind){const c=CL().consent;return c?c[kind]:undefined}
function consentOk(kind){const c=consentOf(kind);return !!(c&&c.granted)}
/* The account's answers, read into this device. A reply without both answers
   (a page that did not come from the Worker) changes nothing. */
async function consentLoad(){
  if(!signedIn())return;
  /* The account's age is read at the same moment (data/age.js): it is asked
     before the consents, and it decides what the app opens. */
  if(typeof ageLoad==='function')await ageLoad();
  await consentRead();
}
let CONSENTREAD=0;                       // when the answers were last read (ms)
/* The answers again before the sync sends or takes anything (data/sync.js), at most every
   few seconds: one given or withdrawn on another device holds here from that moment. */
const CONSENT_FRESH_MS=10000;
async function consentFresh(now){
  if(!now&&Date.now()-CONSENTREAD<CONSENT_FRESH_MS)return true;
  return consentRead();
}
/* True when the account answered. */
async function consentRead(){
  if(!signedIn())return false;
  try{
    const r=await api('consents');
    if(r&&Object.prototype.hasOwnProperty.call(r,'sync')&&Object.prototype.hasOwnProperty.call(r,'ai')){
      CONSENTREAD=Date.now();
      /* The copy was turned off on another device: this one starts from revision 0 if it is given again. */
      if(consentOk('sync')&&!(r.sync&&r.sync.granted)){CL().rev=0;CL().hash=null}
      CL().consent={sync:r.sync,ai:r.ai,bodyai:r.bodyai||null,cycle:r.cycle===undefined?null:r.cycle,gear:r.gear===undefined?null:r.gear,safety:r.safety||null};save();
      /* The photo estimate's own switch, answered on this phone while the
         account could not be reached: the later answer goes to the account. */
      if(typeof bfaiConsentSettle==='function')bfaiConsentSettle();
      if(typeof privSettle==='function')privSettle();   // the copy and the cycle's own answer decide where the cycle is kept
      if(typeof safetyTell==='function')safetyTell();
      return true;
    }
  }catch(e){/* offline: the copy this device already has stands */}
  return false;
}
/* Give or withdraw one consent. Withdrawing `sync` deletes the account's copy
   on the server; this device then starts from revision 0 if it is given again.
   Withdrawing `cycle` takes the cycle out of that copy (worker/consent.js). */
async function consentSet(kind,granted){
  const r=await api('consents',{method:'POST',body:{kind:kind,granted:!!granted,v:kind==='safety'?SAFETY_V:CONSENT_V[kind]||'1'}});
  const had=consentOk('sync');
  const c=Object.assign({sync:null,ai:null,bodyai:null,cycle:null,gear:null,safety:null,live:null},CL().consent||{});
  c[kind]={granted:!!r.granted,at:r.at,v:r.v};
  CL().consent=c;
  /* A yes said again keeps the copy that is there, and this phone's place in it: from revision 0 it would count as new
     to the account, whose older answers would then go over what was changed here and not sent yet. */
  if(kind==='sync'&&!(had&&r.granted)){CL().rev=0;CL().hash=null}
  save();
  /* Where the cycle is kept follows both answers: into the account's store
     with the cycle's yes, back onto the phone without it. */
  if((kind==='sync'||kind==='cycle')&&typeof privSettle==='function')privSettle();
  return r;
}
