/* OVERHUMAN — the account's age, as the server keeps it (worker/age.js).

   CL().age is this device's copy of the account's answer, never synced (CL()
   is the session's own part of ST, SYNC_SKIP):
     undefined                 not read from the account yet (offline, before sign-in)
     null                      the account has never answered
     {decl, born, bday, at, store, gate}  gate: what the server says of this account, '' (open), 'age.ask' or 'age.under18'
   The phone draws its screens from the date in the profile and this answer
   (domain/age-policy.js); the server decides for itself from its own record,
   which is the younger of what was sent and the account's stored profile. The
   date is asked by ui/screen-age.js, before the two consents.

   The store app (Ivan, 24 Dec: «теж виправляй», age in the US storefronts): the native shell may ask the phone for the age
   range its owner declared (docs/team/specs/store-shell.md, ageRange). What it says is kept as a class, `store`, and
   stops the app when it is under 18; it never opens it: the date of birth is asked all the same. Nothing said, declined, or no
   shell: the app asks as it always did. */

/* The phone's answer, {cls} or null. The system shows a sheet of its own, so it is asked once and then once a
   month for a birthday — but at every start while it says under 18, which the person can put right in the phone. */
const AGE_AGAIN_MS=30*864e5, AGE_WAIT_MS=120000;
let AGESEEN=false;                    // the phone was asked since the app started
let AGESTORE=null;                    // said, not yet with the account: goes with the answer to our question
async function ageStoreAsk(){
  const f=shellHas('ageRange'), a=CL().age, q=CL().ageAsk; if(!f)return null;
  if(AGESEEN)return null;
  if(q&&Date.now()-q<AGE_AGAIN_MS&&!(a&&(a.store==='under'||a.store==='minor')))return null;
  AGESEEN=true;
  try{
    const r=await Promise.race([f({gates:[AGE_MIN,AGE_ADULT]}),new Promise((_,no)=>setTimeout(()=>no(new Error('age: no answer')),AGE_WAIT_MS))]);
    if(r&&r.declined){CL().ageAsk=Date.now();save();return null}
    return ageStoreRead(r);
  }catch(e){return null}              // not available here: asked again at the next start
}

/* The account's answer, read into this device. Once at a time: a start asks the server several things, and each may be
   refused for the age and lead here (ageSaid). */
let AGELOAD=null;
function ageLoad(){return AGELOAD||(AGELOAD=ageRead().finally(()=>{AGELOAD=null}))}
async function ageRead(){
  if(typeof signedIn!=='function'||!signedIn())return;
  const was=ageClassNow();
  try{
    const r=await api('age');
    CL().age=r&&typeof r.decl==='boolean'?ageRec(r,0):null;
    save();
    /* The account never answered, but the profile has the date: the date IS the
       answer (Ivan, 15 Dec: asked with his birth date set). It is recorded once,
       here where the account's answer arrives; the server works out the age itself. */
    const st=await ageStoreAsk(); AGESTORE=st?st.cls:null;
    const dated=typeof BORN==='function'&&BORN(), a=CL().age;
    if(a===null){
      if(dated)await ageDeclare(true);
      else if(AGESTORE==='under')await ageDeclare(null);
    }else if(dated&&a.gate==='age.ask'&&(a.born==null||BDAY()))await ageDeclare(true);
    else if(st)await ageDeclare(null);
  }catch(e){/* offline: what this device already has stands */}
  if(ageClassNow()!==was)renderBg();     // what is open has changed, the age screen included
}
const ageRec=(r,at)=>({decl:!!r.decl,born:r.born==null?null:r.born,bday:r.bday||null,at:r.at||at,store:r.store||null,gate:r.gate||''});
/* The server refused a request for the age alone (worker/index.js ageNo): the app goes to its age screen, or asks the date. */
function ageSaid(code){
  const c=CL(), a=c.age; if(a&&a.gate===code)return;
  if(code==='age.ask'&&BORN()&&!a){ageLoad();return}
  c.age=a||code==='age.under18'?Object.assign({decl:true,born:null,bday:null,at:0,store:null},a||{},{gate:code}):null;
  save();renderBg();
}
/* The account's date into a profile that has none, once the account's copy is here. */
function ageFill(){
  const a=CL().age; if(!a||!a.bday||BDAY()||(BORN()&&BORN()!==+a.bday.slice(0,4)))return;
  ST.profile.born=+a.bday.slice(0,4);ST.profile.bday=a.bday;phaseAgeCheck();save();
}
/* The profile's date sent to the account, or `bday`, just given. null: only what the store says is sent. */
async function ageDeclare(decl,bday){
  const body={}; if(decl!==null)body.decl=!!decl;
  if(AGESTORE)body.store=AGESTORE;
  if(bday)body.bday=bday;
  else if(typeof BDAY==='function'&&BDAY())body.bday=BDAY();
  else if(typeof BORN==='function'&&BORN())body.born=BORN();
  const r=await api('age',{method:'POST',body:body});
  /* Only the Worker's record is an answer (worker/age.js always says decl). A reply without it — an
     older Worker, a page in between — would otherwise be read as "under 18" and shut an adult out. */
  if(!r||typeof r.decl!=='boolean')throw new Error('age: the reply carries no answer');
  CL().age=ageRec(r,Date.now());
  if(AGESTORE){AGESTORE=null;CL().ageAsk=Date.now()}
  phaseAgeCheck(); save();
  return r;
}
/* The profile's date changed (first run, profile): the account hears of it.
   Only once the account has answered — before that the question carries it. */
function ageSync(){
  if(typeof signedIn!=='function'||!signedIn())return Promise.resolve();
  const a=CL().age; if(!a)return Promise.resolve();
  const bd=typeof BDAY==='function'?BDAY():null, by=typeof BORN==='function'?BORN():null;
  if(!by||(a.bday===bd&&a.born===by))return Promise.resolve();
  return ageDeclare(a.decl!==false).catch(()=>{});
}
