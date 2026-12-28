/* OVERHUMAN — who the app is for, by age: people 18 and over (Ivan, 28 Dec 2026)

   An account is made only for a date of birth that says 18 or over, and one whose
   date says less is stopped: ageBlocked() here, the server's ageGate for real
   (worker/age.js). What follows, from when the app opened at 16 (15 Dec 2026,
   docs/legal/age-16-research.md), stays as a net under that: the calmer limits
   for anyone known to be under 18, and what is closed below 18 on its own:

     bodyPhotoAI  a body photo sent to an AI for a body-fat estimate
     deficit      a calorie deficit (a minor who asks for a cut gets maintenance)
     offers       local offers, and any marketing later
     paid         anything that costs money (vergemålsloven § 9)
     coach        being a coach (the coach terms carry obligations)
     coachPhotos  body or progress photos shared with a coach
     claude       connecting one's own Claude account (claude.ai itself is 18+)
     suppAdult    the adult figures of the supplement list, and the entry that has none below 18

   AI requests go only to Anthropic, for everyone (Ivan, 20 Dec 2026), so there is no
   entry for an AI route elsewhere.

   The Worker holds the same two ages
   (worker/age.js) and decides for itself from the account's stored record,
   so a modified client cannot open what is closed here.

   In the store app the phone's own answer counts too (data/age.js), and the younger
   of the two wins: it closes, it never opens.

   ageStoreRead(range)      a range {lower, upper} with the gates 16 and 18, as Apple
                            words it: `lower` the gate reached (null: below the first),
                            `upper` the first gate not reached (null: past the last).
                            A place with gates of its own may answer with those.
                            {cls}, or null when it says nothing about 18
   ageClass(age)            'unknown' | 'under' (below 16) | 'minor' (16–17) | 'adult'
   ageAllows(what, age)     true when `what` is open at that age; an unknown age
                            opens only what is open at 16
   ageClassNow()            this person's class: the birth date in the profile,
                            and the account's own answer (CL().age) when it says
                            "under 16"
   ageBlocked()             the app shows its age screen and nothing else: an account
                            under 18, or a phone where a new account was just refused
                            for the date given (ageStopped). A phone with no account
                            stays as it was: below 16 only
   ageDue()                 signed in, and the date of birth is not known: asked before
                            anything else (ui/screen-age.js)
   ageMinorNow()            known to be under 18 (16 or 17, or the age screen)
   ageAllowsNow(what)       ageAllows for this person now; an unknown age opens
                            only what is open at 16 */

const AGE_MIN=16;      // @source S26 — the youngest the calmer limits were written for
const AGE_ADULT=18;    // @source S26 — the app is for this age and over
const AGE_ADULT_ONLY=['bodyPhotoAI','deficit','offers','paid','coach','coachPhotos','claude','suppAdult'];

function ageClass(age){
  if(age==null||!isFinite(age))return'unknown';
  if(age<AGE_MIN)return'under';
  if(age<AGE_ADULT)return'minor';
  return'adult';
}
function ageAllows(what,age){
  const c=ageClass(age);
  if(c==='under')return false;
  if(AGE_ADULT_ONLY.indexOf(what)<0)return true;
  return c==='adult';
}
function ageStoreRead(r){
  const lo=r&&Number.isFinite(r.lower)?r.lower:null, up=r&&Number.isFinite(r.upper)?r.upper:null;
  if(lo==null&&up==null)return null;
  if(up!=null&&up<=AGE_MIN)return{cls:'under'};
  if(lo!=null&&lo>=AGE_ADULT)return{cls:'adult'};
  return up!=null&&up<=AGE_ADULT?{cls:'minor'}:null;      // a range on both sides of 18 says nothing: the date decides
}
function ageClassNow(){
  const rec=typeof CL==='function'&&CL()?CL().age:null, store=rec?rec.store:null;
  if(rec&&(rec.decl===false||store==='under'))return'under';
  const c=ageClass(typeof ageNow==='function'?ageNow():null);
  return store==='minor'&&c!=='under'?'minor':c;
}
/* The date (YYYY-MM-DD) a birthday makes 18: 29 February counts from 1 March in a year without one. */
const ageAdultOn=bday=>(+String(bday).slice(0,4)+AGE_ADULT)+String(bday).slice(4);
/* A new account was refused on this phone: until when. Only that day is kept, here and nowhere else. */
const ageStopped=()=>{const c=typeof CL==='function'?CL():null;return !!(c&&!c.token&&c.adultOn&&today()<c.adultOn)};
function ageBlocked(){
  const c=typeof CL==='function'?CL():null, k=ageClassNow();
  if(!c||!c.token)return k==='under'||(ageStopped()&&!AGE_HAVE);
  return k==='under'||k==='minor'||!!(c.age&&c.age.gate==='age.under18');
}
let AGE_HAVE=false;                  // on that phone: signing in to an account that exists already
function ageDue(){
  const c=typeof CL==='function'?CL():null;
  if(!c||!c.token||c.age===undefined||ageBlocked())return false;
  if(BDAY()||(c.age&&c.age.bday))return false;
  const a=ageNow();
  return a==null?!(c.age&&c.age.born):a===AGE_ADULT;      // the year alone may still be 17
}
function ageMinorNow(){const c=ageClassNow();return c==='minor'||c==='under'}
/* `what` for this person now. An unknown age is not 18: what is closed under 18
   stays closed until the profile has a birth date. */
function ageAllowsNow(what){
  const c=ageClassNow();
  if(c==='under')return false;
  if(AGE_ADULT_ONLY.indexOf(what)<0)return true;
  return c==='adult';
}
