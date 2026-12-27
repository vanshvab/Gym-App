/* OVERHUMAN — who the app is for, by age (Ivan, 15 Dec 2026: «переводь на 16+»)

   The app opens at 16, the GDPR Art. 8 default age of digital consent and the
   ceiling no EEA state may go above (docs/legal/age-16-research.md, B1). Some
   things stay closed until 18 (the same file, section C, "Stays 18+"):

     bodyPhotoAI  a body photo sent to an AI for a body-fat estimate
     deficit      a calorie deficit as an adult has it. At 16–17 there is one narrow way (Ivan, 27 Dec: «лиши хоча б
                  обережний»): the cautious pace, up to 12 weeks, and only while the weight is over the normal range
                  for the height and age (teenOver, S421); asked for otherwise, a cut is maintenance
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

/* The body mass index that at each age and sex stands for 25 in an adult: from here a weight is over the normal range. */
const TEEN_BMI={m:[[16,23.90],[16.5,24.19],[17,24.46],[17.5,24.73],[18,25]],f:[[16,24.37],[16.5,24.54],[17,24.70],[17.5,24.85],[18,25]]};  // @source S421
/* What a cut at 16–17 is held to: kilograms a week at most, the deepest deficit as a share of what is burned, and the
   days without a cut before the next one (two thirds of 12 weeks); `fresh`: a cut begins on a weight no older than this. */
const TEEN={rate:0.45,share:0.2,rest:56,fresh:14};  // @source S422
/* Exact age in years; with only the year of birth known, the end of that year of life, which asks for more weight. */
function teenYears(bday,age,today){
  if(!bday)return age==null?null:age+1;
  const a=new Date(bday+'T00:00:00Z'), b=new Date(today+'T00:00:00Z');return(b-a)/86400000/365.25;
}
/* The line for an age between two of the table is on the straight line between them. Sex not stated takes the higher one. */
function teenBmi(years,sex){
  const l=TEEN_BMI[sex==='m'?'m':'f'], y=Math.max(l[0][0],Math.min(18,years));
  for(let i=1;i<l.length;i++)if(y<=l[i][0])return l[i-1][1]+(l[i][1]-l[i-1][1])*(y-l[i-1][0])/(l[i][0]-l[i-1][0]);
  return 25;
}
const teenOver=o=>o.kg>0&&o.cm>0&&o.years!=null&&o.kg/Math.pow(o.cm/100,2)>=teenBmi(o.years,o.sex);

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
