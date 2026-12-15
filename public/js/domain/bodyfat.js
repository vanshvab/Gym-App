/* OVERHUMAN — body fat from the tape (the US Navy circumference method)

   An ESTIMATE, and the screen says so: two or three tape measurements and the
   height stand in for weighing a person under water. Against that weighing
   the method is off by about 3.5 percentage points either way for men and
   3.7 for women (one standard error — Hodgdon & Beckett 1984), so a reading
   of 18 % means "somewhere around 15–21 %". What it does well is the TREND:
   the same tape, the same sites and the same person, week after week.

   The equations, in centimetres, give body density; Siri's equation turns
   density into percent fat:

     men    D = 1.0324  − 0.19077 · log10(abdomen − neck)     + 0.15456 · log10(height)
     women  D = 1.29579 − 0.35004 · log10(waist + hip − neck) + 0.22100 · log10(height)
     %fat   = 495 / D − 450

   Sources:
     J.A. Hodgdon, M.B. Beckett. Prediction of percent body fat for U.S. Navy
       men from body circumferences and height. NHRC Report 84-11, 1984.
       https://apps.dtic.mil/sti/pdfs/ADA143890.pdf
     J.A. Hodgdon, M.B. Beckett. Prediction of percent body fat for U.S. Navy
       women from body circumferences and height. NHRC Report 84-29, 1984.
     W.E. Siri. Body composition from fluid spaces and density. 1961.
     The DoD version of the same model in inches (DoDI 1308.3; Hodgdon &
       Friedl, NHRC TD 99-2B, https://apps.dtic.mil/sti/pdfs/ADA370158.pdf)
       is what test/bodyfat.test.js checks this against, independently.

   Sites, as the method measures them: the neck just below the larynx; for men
   the abdomen at the navel (our `abdomen`, or `waist` when only that was
   taken); for women the waist at its narrowest and the hips at their widest.

   Layer rule: files under domain/ and core/ never touch the DOM.          */

const BF_ERR={m:3.5,f:3.7};               // one standard error, percentage points  @source S69
const BF_LOG=Math.log10;
const bfIn=(v,lo,hi)=>typeof v==='number'&&isFinite(v)&&v>=lo&&v<=hi;

/* Percent fat to one decimal, or null when the inputs cannot give one: no
   sex, a height or a tape reading outside what a human body measures, or a
   combination the logarithm cannot take (abdomen not larger than the neck). */
function navyBf(sex,height,waist,neck,hip){
  if(sex!=='m'&&sex!=='f')return null;
  if(!bfIn(height,120,230)||!bfIn(neck,20,70)||!bfIn(waist,40,220))return null;
  let d;
  if(sex==='m'){
    if(waist-neck<=0)return null;
    d=1.0324-0.19077*BF_LOG(waist-neck)+0.15456*BF_LOG(height);
  }else{
    if(!bfIn(hip,50,220)||waist+hip-neck<=0)return null;
    d=1.29579-0.35004*BF_LOG(waist+hip-neck)+0.22100*BF_LOG(height);
  }
  const bf=495/d-450;
  /* Outside 2–60 % the model is far past the bodies it was fitted on: it
     would be a number with nothing behind it, so there is none. */
  if(!(bf>=2&&bf<=60))return null;
  return Math.round(bf*10)/10;
}

/* The sites one day's tape gives the method, or null if one is missing. */
function bfSites(sex,row){
  if(!row)return null;
  const n=+row.neck, w=row.abdomen!=null?+row.abdomen:+row.waist;
  if(sex==='m')return row.neck!=null&&(row.abdomen!=null||row.waist!=null)?{waist:w,neck:n,hip:null}:null;
  if(sex==='f')return row.neck!=null&&row.waist!=null&&row.hips!=null?{waist:+row.waist,neck:n,hip:+row.hips}:null;
  return null;
}

/* Every day of tape that gives an estimate, newest first: [{date, bf}]. The
   height is today's; an adult's does not move enough to matter here. */
function bfSeries(sex,height,ms){
  const out=[];
  (ms||[]).forEach(function(r){
    const s=bfSites(sex,r); if(!s)return;
    const bf=navyBf(sex,height,s.waist,s.neck,s.hip);
    if(bf!=null)out.push({date:r.date,bf:bf});
  });
  return out.sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
}

/* What the screen says: the newest estimate, its error band, and the change
   since the first one (only with two or more). What is missing, if nothing
   can be estimated: 'sex', 'height' or 'tape' — so the screen can ask for
   that one thing rather than say nothing. */
function bfSummary(sex,height,ms){
  if(sex!=='m'&&sex!=='f')return{need:'sex'};
  if(!bfIn(height,120,230))return{need:'height'};
  const s=bfSeries(sex,height,ms);
  if(!s.length)return{need:'tape'};
  const now=s[0], first=s[s.length-1];
  return{now:now.bf,date:now.date,err:BF_ERR[sex],series:s,
    delta:s.length>1?Math.round((now.bf-first.bf)*10)/10:null, since:s.length>1?first.date:null};
}

/* ---------- one estimate from everything there is ----------
   The tape and the photo are two independent looks at the same thing, each
   with its own error, and they were taken on different days while the
   weight kept moving. So each is first brought to the day asked about along
   the weight change, then the two are weighed by how much each can be
   trusted (inverse-variance weighting: the steadier one counts more, and
   together they are steadier than either).

   Carrying an estimate forward: of a change in weight, the share that is fat
   is FM / (FM + 10.4 kg) (Forbes 1987, "Lean body mass–body fat
   interrelationships in humans", Nutr Rev 45:225; the same form Hall 2007
   uses). A man at 20 kg of fat losing 2 kg loses about 1.3 kg of fat. That
   share is itself uncertain — a quarter either way is allowed for — so a
   reading carried across a big weight change counts for less.

   The errors, one standard error in percentage points: the tape 3.5 (men) /
   3.7 (women) (BF_ERR above); a photo 5 / 4 / 3.5 by the confidence the
   model gave (low / medium / high) — no better than the tape at its best,
   since visual estimates in studies land within about 3–5 points of DEXA.
   A reading older than six weeks is left out: too much has happened since.

   Only the newest reading of each kind is used. Two tape readings a week
   apart share the same bias (the same tape, the same hands), so counting
   both would claim a precision that is not there.                         */
const BF_PHOTO_SE={low:5,medium:4,high:3.5};   // @source S69
const BF_FORBES_C=10.4;          // kg  @source S69
/* A body-fat % from a smart scale or another app's file (profile.ms[].fat, typed in the
   check-in's "Fat, %" or imported), stored and read by nothing until audit B1 (15 Dec).
   Most of them are bioimpedance; against a four-compartment criterion such devices
   estimate a person's % with a standard error of about 3 to 7.5 points, so 4.5 — a
   little worse than the tape, as for a photo of middling confidence.
   @source S32 */
const BF_SCALE_SE=4.5;
const BF_CARRY_DAYS=42;
const BF_FRAC_ERR=0.25;          // ± share of the weight change that is fat
const BF_GAP=5;                  // points apart: said, never averaged silently

const bfDays=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
/* The weight a reading is carried along is the weight TREND on each of the
   two days (o.wt, a day → kg; the screen hands in the trend the app draws,
   trendSeries in domain/nutrition.js), never one weigh-in. A single weigh-in
   moves a kilo or two a day with water and food in the gut; read as a change
   in weight it moved the estimate with it — about half a point a kilo — so
   on the owner's card the number went 14.x → 15.1 % overnight with no new
   reading while the trend was falling 0.3 kg a week, and on a day with no
   weigh-in within three days it fell back to the reading as taken (Ivan,
   14 Dec). With no trend on either day nothing is carried. */
const bfKg=v=>typeof v==='number'&&isFinite(v)&&v>25?v:null;
/* A percentage measured at weight wThen, brought to weight wNow. */
function bfCarry(bf,wThen,wNow){
  const fm=bf/100*wThen, share=fm/(fm+BF_FORBES_C);
  return (fm+share*(wNow-wThen))/wNow*100;
}
/* Everything known on day `asOf`: o = {sex, height, ms, photos, entered, wt, asOf},
   wt(day) = the weight trend that day in kg, or null; entered = profile.bf.
   Returns null when there is no reading at all, else
   {bf, se, parts:[{kind:'tape'|'photo', date, v, se, at, carried}], gap, apart}
   where `v` is the reading as taken and `at` the reading brought to asOf. */
function bfCombine(o){
  const asOf=o.asOf, wt=typeof o.wt==='function'?o.wt:()=>null, wNow=bfKg(wt(asOf)), parts=[];
  const within=d=>d<=asOf&&bfDays(d,asOf)<=BF_CARRY_DAYS;
  const tape=bfSeries(o.sex,o.height,o.ms).find(x=>within(x.date));
  if(tape)parts.push({kind:'tape',date:tape.date,v:tape.bf,se:BF_ERR[o.sex]});
  const ph=(o.photos||[]).filter(r=>r&&within(r.date)&&Number.isFinite(r.lo)&&Number.isFinite(r.hi))
    .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0)[0];
  const sc=(o.ms||[]).filter(r=>r&&typeof r.date==='string'&&within(r.date)&&+r.fat>=3&&+r.fat<=60)
    .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0)[0];
  if(sc)parts.push({kind:'scale',date:sc.date,v:+sc.fat,se:BF_SCALE_SE});
  /* the photo's own best guess, the number its screen draws (pfPoint in photofat.js, audit N12) */
  if(ph)parts.push({kind:'photo',date:ph.date,v:Number.isFinite(ph.pt)&&ph.pt>=ph.lo&&ph.pt<=ph.hi?ph.pt:(ph.lo+ph.hi)/2,lo:ph.lo,hi:ph.hi,se:BF_PHOTO_SE[ph.conf]||5});
  /* A figure the person typed (profile.bf: from a scan, a coach, the card itself) is their own
     decision. It is never averaged in — it may be this very card's number copied, and counting
     it again would shrink the ± for nothing. When it is newer than every reading here it stands
     alone, carried along the trend like any reading, with the tape's error: its method is not
     known, and no better than the tape is assumed (convention). Older, the readings decide. */
  const en=(o.entered||[]).filter(b=>b&&within(b.date)&&b.pct>=3&&b.pct<=60)
    .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0)[0];
  if(en&&parts.every(p=>p.date<en.date))parts.splice(0,parts.length,{kind:'entered',date:en.date,v:+en.pct,se:BF_ERR[o.sex]||BF_ERR.m});
  if(!parts.length)return null;
  parts.forEach(function(p){
    const wThen=bfKg(wt(p.date));
    if(wNow&&wThen&&p.date!==asOf){
      p.at=bfCarry(p.v,wThen,wNow); p.carried=true;
      const e=BF_FRAC_ERR*Math.abs(wNow-wThen)/wNow*100;
      p.seAt=Math.sqrt(p.se*p.se+e*e);
    }else{p.at=p.v;p.carried=false;p.seAt=p.se}
  });
  let sw=0,sv=0;
  parts.forEach(p=>{const w=1/(p.seAt*p.seAt);sw+=w;sv+=w*p.at});
  /* The ± of the combined number. Two independent readings narrow it:
     √(1/Σ 1/se²) — 3.5 and 4 give 2.6. But the photo estimate is asked with
     the newest tape row beside it (bfaiContext, screen-bfai.js), so a photo
     taken on or after the tape day was read against that very tape: its error
     is not independent of the tape's, and nobody has measured by how much.
     Then the ± is taken as if the two were fully correlated, the upper bound:
     the error of a weighted average w₁x₁ + w₂x₂ with correlation 1 is
     w₁se₁ + w₂se₂ (Var = ΣΣ wᵢwⱼρsᵢsⱼ, ρ = 1) — 3.5 and 4 give 3.7, never
     better than the best single reading. A tape newer than the photo was not
     in its context, and the two narrow each other as before (Ivan, 14 Dec). */
  const tp=parts.find(p=>p.kind==='tape'), pp=parts.find(p=>p.kind==='photo');
  const dep=!!(tp&&pp&&tp.date<=pp.date);
  const se=dep?parts.reduce((a,p)=>a+(1/(p.seAt*p.seAt))/sw*p.seAt,0):Math.sqrt(1/sw);
  const r1=v=>Math.round(v*10)/10;
  const gap=parts.length>1?r1(Math.abs(parts[0].at-parts[1].at)):null;
  parts.forEach(p=>{p.at=r1(p.at);p.seAt=r1(p.seAt)});
  return{bf:r1(sv/sw),se:r1(se),dep:dep,parts:parts,gap:gap,apart:gap!=null&&gap>BF_GAP};
}
/* The three lines for the chart, oldest first: each reading on its own day,
   and the combined estimate on every day either was taken and on `asOf`, so
   the line ends on the number the card shows — the same bfCombine, the same
   trend. */
function bfLines(o){
  const tape=bfSeries(o.sex,o.height,o.ms).map(x=>({date:x.date,v:x.bf})).reverse();
  const photo=(o.photos||[]).filter(r=>Number.isFinite(r.lo)&&Number.isFinite(r.hi)).map(r=>({date:r.date,v:(r.lo+r.hi)/2}))
    .sort((a,b)=>a.date<b.date?-1:1);
  const days=Array.from(new Set(tape.concat(photo).map(x=>x.date))).sort();
  if(o.asOf&&days.length&&o.asOf>days[days.length-1])days.push(o.asOf);
  const comb=days.map(d=>{const c=bfCombine(Object.assign({},o,{asOf:d}));return c?{date:d,v:c.bf}:null}).filter(Boolean);
  return{tape,photo,comb};
}
