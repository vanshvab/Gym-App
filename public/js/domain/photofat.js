/* OVERHUMAN — reading an AI body-fat estimate from photos (worker/body-ai.js)

   What a reply may be, and what it means next to everything else the app
   knows. No DOM here.

     pfAllowed(sex, age)       the one thing that stops the feature, or null:
                               'sex', 'born', 'minor' (under 18)
     pfRecord(reply, meta)     a reply turned into the record that is kept —
                               numbers and codes only — or null if it is not
                               the shape the server promises. One record is
                               ONE check-in: `src` the day of the photos,
                               `poses` which of front/side/back were sent,
                               `prev` the earlier check-in compared with and
                               `key` a fingerprint of exactly those photos, so
                               the same set asked again is answered from here
     pfPoses(rec)              the poses a record was made from (older records
                               held one `pose`)

     pfRead(rec, sex, navy)    the reading: the middle of the range, whether it
                               is below the floor bodies usually stay healthy
                               at, and how far it is from the tape estimate

   The floors are the bottom of the "athletes" band of the American Council
   on Exercise categories (men 6–13 %, women 14–20 %; under that is essential
   fat, 2–5 % and 10–13 %). Below them the app sets no target and says so.
   Two estimates further apart than 5 points are both shown, never averaged:
   the tape method's error is about 3.5 points and a photo's 3–5, so a gap
   over 5 is more than either explains on its own.                         */

const PF_FLOOR={m:6,f:14};   // @source S62
const PF_GAP=5;   // @source S62
const PF_PROMPT=2;                                    // the version of the question put to the model (worker BODYAI.promptV): part of the cache key, so a better brief is asked once per set
const PF_POSES=['front','side','back'];
const PF_NOTES=['lighting_differs','pose_differs','distance_differs','clothing_differs','blurry','partial_body','heavy_clothing','pump_or_flex',
  'too_dark','harsh_light','too_close','tilted','busy_background'];

function pfAllowed(sex,age){
  if(sex!=='m'&&sex!=='f')return'sex';
  if(age==null)return'born';
  if(age<18)return'minor';
  return null;
}

function pfPoses(rec){
  if(rec&&Array.isArray(rec.poses))return PF_POSES.filter(p=>rec.poses.indexOf(p)>=0);
  return rec&&PF_POSES.indexOf(rec.pose)>=0?[rec.pose]:[];
}

function pfRecord(r,meta){
  if(!r||typeof r!=='object')return null;
  const m=meta||{};
  if(r.refuse!=null)return null;                       // a refusal is said, never kept
  const lo=r.lo, hi=r.hi;
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<3||hi>50||hi-lo<4||hi-lo>15)return null;
  if(['low','medium','high'].indexOf(r.confidence)<0)return null;
  const poses=pfPoses({poses:m.poses});
  if(!poses.length)return null;
  const pt=typeof r.pt==='number'&&r.pt>=lo&&r.pt<=hi?Math.round(r.pt*10)/10:(lo+hi)/2;
  const comparable=m.prev?r.comparable===true:null;
  const trend=m.prev?(comparable&&['leaner','same','fuller','unclear'].indexOf(r.trend)>=0?r.trend:'unclear'):null;
  return{id:m.id,date:m.date,src:m.src||null,poses:poses,prev:m.prev||null,key:m.key||null,lo:lo,hi:hi,pt:pt,conf:r.confidence,
    comparable:comparable,trend:trend,notes:(Array.isArray(r.notes)?r.notes:[]).filter(n=>PF_NOTES.indexOf(n)>=0),at:m.at};
}

/* The one number a photo reading stands for: the model's best guess (pt) when
   it gave one inside its own range, else the middle of the range (a record
   from before pt existed). The photo screen draws pt, and the body card, the
   calorie floor, lean-mass protein and the gap to the tape now use the same
   number — they used the midpoint, 15.0 beside a drawn 13.2 (audit N12; Ivan,
   15 Dec: «ок, напевно, треба професійно»). Why the guess and not the middle:
   the range is the model's doubt around its estimate, and a doubt need not be
   symmetric, so its middle is not an estimate anyone made. @source S62 */
function pfPoint(rec){
  return rec&&Number.isFinite(rec.pt)&&rec.pt>=rec.lo&&rec.pt<=rec.hi?rec.pt:(rec.lo+rec.hi)/2;
}
function pfRead(rec,sex,navy){
  const mid=pfPoint(rec);
  const floor=PF_FLOOR[sex]||null;
  const gap=typeof navy==='number'?Math.round(Math.abs(mid-navy)*10)/10:null;
  return{mid:mid,low:floor!=null&&mid<floor,floor:floor,gap:gap,apart:gap!=null&&gap>PF_GAP};
}
