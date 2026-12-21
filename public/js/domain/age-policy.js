/* OVERHUMAN — who the app is for, by age (Ivan, 15 Dec 2026: «переводь на 16+»)

   The app opens at 16, the GDPR Art. 8 default age of digital consent and the
   ceiling no EEA state may go above (docs/legal/age-16-research.md, B1). Some
   things stay closed until 18 (the same file, section C, "Stays 18+"):

     bodyPhotoAI  a body photo sent to an AI for a body-fat estimate
     deficit      a calorie deficit (a minor who asks for a cut gets maintenance)
     offers       local offers, and any marketing later
     paid         anything that costs money (vergemålsloven § 9)
     coach        being a coach (the coach terms carry obligations)
     coachPhotos  body or progress photos shared with a coach
     claude       connecting one's own Claude account (claude.ai itself is 18+)

   AI requests go only to Anthropic, for everyone (Ivan, 20 Dec 2026), so there is no
   entry for an AI route elsewhere.

   Everything else is open at 16. The Worker holds the same two ages
   (worker/age.js) and decides for itself from the account's stored record,
   so a modified client cannot open what is closed here.

   ageClass(age)            'unknown' | 'under' (below 16) | 'minor' (16–17) | 'adult'
   ageAllows(what, age)     true when `what` is open at that age; an unknown age
                            opens only what is open at 16
   ageClassNow()            this person's class: the birth date in the profile,
                            and the account's own answer (CL().age) when it says
                            "under 16"
   ageBlocked()             under 16: the app shows its age screen and nothing else
   ageMinorNow()            known to be under 18 (16 or 17, or the age screen)
   ageAllowsNow(what)       ageAllows for this person now; an unknown age opens
                            only what is open at 16 */

const AGE_MIN=16;      // @source S26 — the youngest the app is for
const AGE_ADULT=18;    // @source S26 — what stays closed until this age
const AGE_ADULT_ONLY=['bodyPhotoAI','deficit','offers','paid','coach','coachPhotos','claude'];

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
function ageClassNow(){
  const rec=typeof CL==='function'&&CL()?CL().age:null;
  if(rec&&rec.decl===false)return'under';
  return ageClass(typeof ageNow==='function'?ageNow():null);
}
function ageBlocked(){return ageClassNow()==='under'}
function ageMinorNow(){const c=ageClassNow();return c==='minor'||c==='under'}
/* `what` for this person now. An unknown age is not 18: what is closed under 18
   stays closed until the profile has a birth date. */
function ageAllowsNow(what){
  const c=ageClassNow();
  if(c==='under')return false;
  if(AGE_ADULT_ONLY.indexOf(what)<0)return true;
  return c==='adult';
}
