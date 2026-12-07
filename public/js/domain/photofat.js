/* OVERHUMAN — reading an AI body-fat estimate from photos (worker/body-ai.js)

   What a reply may be, and what it means next to everything else the app
   knows. No DOM here.

     pfAllowed(sex, age)       the one thing that stops the feature, or null:
                               'sex', 'born', 'minor' (under 18)
     pfRecord(reply, meta)     a reply turned into the record that is kept —
                               numbers and codes only — or null if it is not
                               the shape the server promises
     pfRead(rec, sex, navy)    the reading: the middle of the range, whether it
                               is below the floor bodies usually stay healthy
                               at, and how far it is from the tape estimate

   The floors are the bottom of the "athletes" band of the American Council
   on Exercise categories (men 6–13 %, women 14–20 %; under that is essential
   fat, 2–5 % and 10–13 %). Below them the app sets no target and says so.
   Two estimates further apart than 5 points are both shown, never averaged:
   the tape method's error is about 3.5 points and a photo's 3–5, so a gap
   over 5 is more than either explains on its own.                         */

const PF_FLOOR={m:6,f:14};
const PF_GAP=5;
const PF_NOTES=['lighting_differs','pose_differs','distance_differs','clothing_differs','blurry','partial_body','heavy_clothing','pump_or_flex'];

function pfAllowed(sex,age){
  if(sex!=='m'&&sex!=='f')return'sex';
  if(age==null)return'born';
  if(age<18)return'minor';
  return null;
}

function pfRecord(r,meta){
  if(!r||typeof r!=='object')return null;
  const m=meta||{};
  if(r.refuse!=null)return null;                       // a refusal is said, never kept
  const lo=r.lo, hi=r.hi;
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<3||hi>50||hi-lo<4||hi-lo>15)return null;
  if(['low','medium','high'].indexOf(r.confidence)<0)return null;
  const comparable=m.prev?r.comparable===true:null;
  const trend=m.prev?(comparable&&['leaner','same','fuller','unclear'].indexOf(r.trend)>=0?r.trend:'unclear'):null;
  return{id:m.id,date:m.date,pose:m.pose,prev:m.prev||null,lo:lo,hi:hi,conf:r.confidence,
    comparable:comparable,trend:trend,notes:(Array.isArray(r.notes)?r.notes:[]).filter(n=>PF_NOTES.indexOf(n)>=0),at:m.at};
}

function pfRead(rec,sex,navy){
  const mid=(rec.lo+rec.hi)/2;
  const floor=PF_FLOOR[sex]||null;
  const gap=typeof navy==='number'?Math.round(Math.abs(mid-navy)*10)/10:null;
  return{mid:mid,low:floor!=null&&mid<floor,floor:floor,gap:gap,apart:gap!=null&&gap>PF_GAP};
}
