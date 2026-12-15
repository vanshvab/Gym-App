/* OVERHUMAN — the account's age, as the server keeps it (worker/age.js).

   CL().age is this device's copy of the account's answer, never synced (CL()
   is the session's own part of ST, SYNC_SKIP):
     undefined                 not read from the account yet (offline, before sign-in)
     null                      the account has never answered
     {decl, born, bday, at}    decl true = "I am 16 or over", false = "under 16"
   The phone draws its screens from the date in the profile and this answer
   (domain/age-policy.js); the server decides for itself from its own record,
   which is the younger of what was sent and the account's stored profile. The
   question is asked by ui/screen-age.js, before the two consents. */

/* The account's answer, read into this device. */
async function ageLoad(){
  if(typeof signedIn!=='function'||!signedIn())return;
  try{
    const r=await api('age');
    CL().age=r&&typeof r.decl==='boolean'?{decl:r.decl,born:r.born==null?null:r.born,bday:r.bday||null,at:r.at||0}:null;
    save();
    /* The account never answered, but the profile has the date: the date IS the
       answer (Ivan, 15 Dec: asked "16 or over?" with his birth date set). It is
       recorded once, here where the account's answer arrives; the server works
       out 16+ from the date itself. */
    if(CL().age===null&&typeof BORN==='function'&&BORN())await ageDeclare(true);
  }catch(e){/* offline: what this device already has stands */}
}
/* Answer the question, with the profile's date when there is one. */
async function ageDeclare(decl){
  const body={decl:!!decl};
  if(typeof BDAY==='function'&&BDAY())body.bday=BDAY();
  else if(typeof BORN==='function'&&BORN())body.born=BORN();
  const r=await api('age',{method:'POST',body:body});
  /* Only the Worker's record is an answer (worker/age.js always says decl). A reply without it — an
     older Worker, a page in between — would otherwise be read as "under 16" and shut an adult out. */
  if(!r||typeof r.decl!=='boolean')throw new Error('age: the reply carries no answer');
  CL().age={decl:!!r.decl,born:r.born==null?null:r.born,bday:r.bday||null,at:r.at||Date.now()};
  save();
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
