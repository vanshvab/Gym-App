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

/* ---------- body composition over a period (Ivan, 21 Dec: «Склад тіла», version 3) ----------
   What changed between two tape check-ins: the weight, the fat, the lean mass
   (muscle, water and glycogen together), the waist or abdomen, and strength,
   each as a best estimate with a 95 % band. A band that takes in zero is "not
   visible yet" — the change is smaller than the error of measuring it.

   The error of a CHANGE is not the error of one reading. The tape's 3.5
   points (BF_ERR) is mostly the body's build, the same in both readings of one
   person; what moves between two of them is the repeatability of the tape,
   the technical error of measurement (TEM, RC_TEM). Through the Navy equation
   (Hodgdon & Beckett, above) a site's error becomes points of fat by the
   equation's own slope: for a man at abdomen − neck 45 cm and 181 cm that is
   0.80 points per cm, so one reading moves by 0.80 · √(1² + 0.5²) = 0.90
   points and the difference of two by √2 · 0.90 = 1.27 — about 1.1 kg of fat
   at 85 kg.

   With three measurements or more the change is the slope of a straight line
   through all of them (least squares) times the span, not the last minus the
   first: every measurement counts, and one bad reading moves it less. Its
   error is the scatter about that line, never less than the TEM, through the
   slope's standard error: sd · span / √Σ(x − x̄)². With two points that is
   exactly √2 · TEM, the difference of two readings.

   Strength is the estimated one-rep max (e1RM, liftRowsAll — the app's one
   estimate, without the reserve so like is compared with like): for every
   lift trained at least twice in the first two weeks of the period and twice
   in the last two, the change of its mean estimate, in percent. The number is
   the median over the lifts; its band is ±1.96 · 1.4826 · MAD / √n, the
   robust standard error of a median of n changes. Three lifts at least. Only
   lifts whose load is the weight lifted: where the load holds bodyweight
   (a crunch, a dip) losing weight on a cut would read as losing strength.

   Nothing here is a measurement of muscle. "Lean mass" is the weight that is
   not fat by the tape; it holds water and glycogen as well.
   Layer rule: no DOM. */
const RC_TEM={waist:1,abdomen:1,neck:0.5,hips:1};   // cm, one standard deviation of a repeat  @source S171
const RC_Z=1.96;                                       // 95 % of a normal distribution  @source S172
const RC_STALL_PCT=0.1;                                // % of bodyweight a week: weight "steady" under it  @source S172
const RC_MIN_DAYS=21, RC_MIN_PER=28, RC_MAX_PER=84;    // days between the two tapes; the period's bounds  @source S172
const RC_W_MIN_N=4, RC_W_MIN_SPAN=14;                  // weigh-ins in the period for a weight line  @source S172
const RC_LIFT_MIN=3, RC_LIFT_EDGE=14, RC_LIFT_EDGE_N=2, RC_MAD_K=1.4826;   // @source S173
const RC_NEXT_MAX=8;                                   // how many check-ins ahead a forecast of "visible" looks  @source S172
const RC_PERIODS=['phase',4,6,12];                     // the period chip: the phase so far, or weeks  @source S172
/* Every signal the card can show, and the line of «How I calculate» that
   explains it (test/recomp.test.js: none is shown without one). */
const RC_SIGNALS={band:'body.rcInfoBand',zero:'body.rcInfoZero',weight:'body.rcInfoWeight',fat:'body.rcInfoFat',lean:'body.rcInfoLean',
  waist:'body.rcInfoWaist',abdomen:'body.rcInfoWaist',trend:'body.rcInfoTrend',strength:'body.rcInfoStrength',photo:'body.rcInfoPhoto',
  verdict:'body.rcInfoVerdict',low:'body.rcInfoLow',next:'body.rcInfoNext',cheer:'body.rcInfoCheer',tips:'body.rcInfoTips',
  why:'body.rcInfoWhy',forecast:'body.rcInfoForecast',wait:'body.rcInfoWait'};

/* A straight line through [{x, y}] by least squares, and the change it makes
   over [0, span] with its standard deviation (floor: the TEM of one reading). */
function rcLine(pts,span,floorSd){
  const n=pts.length; if(n<2)return null;
  const mx=avg(pts.map(p=>p.x)), my=avg(pts.map(p=>p.y));
  const sxx=sum(pts.map(p=>(p.x-mx)*(p.x-mx))); if(!(sxx>0))return null;
  const b=sum(pts.map(p=>(p.x-mx)*(p.y-my)))/sxx;
  const s=n>2?Math.sqrt(sum(pts.map(p=>{const r=p.y-(my+b*(p.x-mx));return r*r}))/(n-2)):0;
  const sd=Math.max(s,floorSd||0)*span/Math.sqrt(sxx), d=b*span;
  return{n,b,d,sd,lo:d-RC_Z*sd,hi:d+RC_Z*sd,y0:my+b*(0-mx),y1:my+b*(span-mx),s,sxx,mx};
}
/* The Navy equation's slope: points of fat per cm of each site. */
function rcNavyGrad(sex,height,st){
  const x=sex==='m'?st.waist-st.neck:st.waist+st.hip-st.neck;
  const a=sex==='m'?0.19077:0.35004, c=sex==='m'?0.15456:0.22100, a0=sex==='m'?1.0324:1.29579;
  const D=a0-a*BF_LOG(x)+c*BF_LOG(height);
  return 495/(D*D)*a/(x*Math.LN10);
}
/* The error of one reading of percent fat from the tape's repeatability. */
function rcBfSd(sex,height,st){
  const k=rcNavyGrad(sex,height,st);
  const v=RC_TEM.abdomen*RC_TEM.abdomen+RC_TEM.neck*RC_TEM.neck+(sex==='f'?RC_TEM.hips*RC_TEM.hips:0);
  return k*Math.sqrt(v);
}
/* The two tape days the period runs between: the newest with the method's
   sites, and the one nearest to `days` before it, at least RC_MIN_DAYS
   earlier and at most RC_MAX_PER. null when there are no such two. */
function rcWindow(sex,ms,asOf,days){
  const rows=msRows(ms).filter(r=>r.date<=asOf&&bfSites(sex,r));
  const end=rows[0]; if(!end||dayGap(end.date,asOf)>RC_MAX_PER)return null;
  const want=addDays(end.date,-days);
  let best=null;
  rows.forEach(r=>{const g=dayGap(r.date,end.date);if(g<RC_MIN_DAYS||g>RC_MAX_PER)return;
    if(!best||Math.abs(dayGap(want,r.date))<Math.abs(dayGap(want,best.date)))best=r});
  return best?{from:best.date,to:end.date,days:dayGap(best.date,end.date)}:null;
}
/* How long the chosen period is, in days: weeks, or the phase so far, held to the bounds. */
function rcPerDays(per,phaseStart,asOf){
  const d=per==='phase'&&phaseStart?dayGap(phaseStart,asOf):(+per||6)*7;
  return Math.max(RC_MIN_PER,Math.min(RC_MAX_PER,d));
}
/* Strength over [from, to]: {d, lo, hi, n, up, held, down} in percent, or null. */
function rcStrength(from,to){
  const ids={};
  (ST.sessions||[]).forEach(s=>{if(s&&s.date>=from&&s.date<=to)(s.entries||[]).forEach(e=>{if(e&&e.exId&&!e.rec)ids[e.exId]=1})});
  const ch=[], used=[];
  Object.keys(ids).forEach(id=>{
    const ex=exById(id); if(!ex||(typeof exCountsVolume==='function'&&!exCountsVolume(ex)))return;
    if(typeof liftSigned==='function'&&liftSigned(id))return;
    if(typeof bwPart==='function'&&bwPart(id,to)>0)return;   // the load holds bodyweight: a change of weight would read as strength
    const a=liftRowsAll(id,addDays(from,RC_LIFT_EDGE)).filter(r=>r.date>=from&&r.date<=addDays(from,RC_LIFT_EDGE)&&r.bare>0);
    const b=liftRowsAll(id,to).filter(r=>r.date>=addDays(to,-RC_LIFT_EDGE)&&r.date<=to&&r.bare>0);
    if(a.length<RC_LIFT_EDGE_N||b.length<RC_LIFT_EDGE_N)return;
    ch.push((avg(b.map(r=>r.bare))/avg(a.map(r=>r.bare))-1)*100); used.push(id);
  });
  if(ch.length<RC_LIFT_MIN)return null;
  const med=v=>{const s=v.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
  const d=med(ch), mad=med(ch.map(v=>Math.abs(v-d))), sd=RC_MAD_K*mad/Math.sqrt(ch.length);
  const st=used.map(id=>{const x=liftTrend(id,to);return x?x.state:null});
  const sh=typeof strengthHeld==='function'?strengthHeld(to):null;
  const down=!!(sh&&sh.down.some(x=>used.indexOf(x.exId)>=0));
  return{k:'strength',d,sd,lo:d-RC_Z*sd,hi:d+RC_Z*sd,n:ch.length,ids:used,
    up:st.filter(x=>x==='up').length,held:st.filter(x=>x==='up'||x==='flat').length,falling:st.filter(x=>x==='down').length,down};
}
/* When the waist would show, at the pace it is going: the number of further
   check-ins (every `every` weeks from `due`) after which its band would leave
   zero, and that day. null when it already shows, has no pace, or needs more
   than RC_NEXT_MAX. */
function rcNext(xs,b,sd1,due,from,every){
  if(!(Math.abs(b)>0)||!due)return null;
  const pts=xs.slice();
  for(let k=1;k<=RC_NEXT_MAX;k++){
    const day=addDays(due,(k-1)*7*(every||1)); pts.push(dayGap(from,day));
    const mx=avg(pts), sxx=sum(pts.map(x=>(x-mx)*(x-mx))), span=Math.max.apply(null,pts)-Math.min.apply(null,pts);
    if(Math.abs(b)*span>RC_Z*sd1*span/Math.sqrt(sxx))return{n:k,date:day};
  }
  return null;
}
/* R6, the only verdict: the weight steady, the waist's band wholly below zero,
   and strength measured and not falling (its band not wholly below zero, no
   key lift going down by strengthHeld). Anything missing is no verdict. */
function rcIsRecomp(wt,waist,str){
  return !!(wt&&wt.stall&&waist&&waist.hi<0&&str&&!(str.hi<0)&&!str.down);
}
/* The card's reading. o = {sex, height, ms, bw, asOf, per, phaseStart, photos,
   due, every}. null = silence (no two tape days far enough apart, or the
   sex or height the equation needs). */
function bfRecomp(o){
  const sex=o.sex, h=o.height, asOf=o.asOf||today();
  if((sex!=='m'&&sex!=='f')||!bfIn(h,120,230))return null;
  const w=rcWindow(sex,o.ms,asOf,rcPerDays(o.per,o.phaseStart,asOf)); if(!w)return null;
  const D=w.days, X=d=>dayGap(w.from,d), inP=d=>d>=w.from&&d<=w.to;
  const rows=msRows(o.ms).filter(r=>inP(r.date)), last=rows[0], first=rows[rows.length-1];
  /* the site: the method's own (a man's abdomen, a woman's waist), else the waist, measured on both days */
  const site=sex==='m'&&last.abdomen!=null&&first.abdomen!=null?'abdomen':'waist';
  const sp=rows.filter(r=>r[site]!=null&&isFinite(+r[site])).map(r=>({x:X(r.date),y:+r[site]}));
  const wl=rcLine(sp,D,RC_TEM[site]);
  const out={from:w.from,to:w.to,days:D,rows:[]};
  /* weight: a line through the weigh-ins of the period */
  const bw=(o.bw||[]).filter(b=>b&&inP(b.date)&&+b.kg>25).map(b=>({x:X(b.date),y:+b.kg}));
  let wt=null;
  if(bw.length>=RC_W_MIN_N&&Math.max.apply(null,bw.map(p=>p.x))-Math.min.apply(null,bw.map(p=>p.x))>=RC_W_MIN_SPAN){
    const n=bw.length, mx=avg(bw.map(p=>p.x)), my=avg(bw.map(p=>p.y)), sxx=sum(bw.map(p=>(p.x-mx)*(p.x-mx)));
    if(sxx>0){
      const b=sum(bw.map(p=>(p.x-mx)*(p.y-my)))/sxx, s=Math.sqrt(sum(bw.map(p=>{const r=p.y-(my+b*(p.x-mx));return r*r}))/(n-2));
      const d=b*D, sd=s*D/Math.sqrt(sxx), lo=d-RC_Z*sd, hi=d+RC_Z*sd;
      wt={k:'weight',d,sd,lo,hi,a:my+b*(0-mx),b:my+b*(D-mx),n,unit:'kg',stall:(lo<=0&&hi>=0)||Math.abs(b*7)/my*100<RC_STALL_PCT};
      wt.seen=!wt.stall;
    }
  }
  /* fat: the Navy reading on every tape day of the period, a line through them */
  const st0=bfSites(sex,first), st1=bfSites(sex,last);
  const bs=bfSeries(sex,h,rows).map(x=>({x:X(x.date),y:x.bf}));
  const sdBf=Math.max(rcBfSd(sex,h,st0),rcBfSd(sex,h,st1));
  const fl=rcLine(bs,D,sdBf);
  if(wt)out.rows.push(wt);
  let fat=null;
  if(fl){
    if(wt){
      const W=(wt.a+wt.b)/2, F=(fl.y0+fl.y1)/2/100;
      const d=fl.y1/100*wt.b-fl.y0/100*wt.a;
      const sdF=Math.sqrt(Math.pow(W*fl.sd/100,2)+Math.pow(F*wt.sd,2));
      fat={k:'fat',d,sd:sdF,lo:d-RC_Z*sdF,hi:d+RC_Z*sdF,a:fl.y0,b:fl.y1,n:fl.n,unit:'kg',pct:fl};
      const dl=(wt.b-wt.a)-d, sdL=Math.sqrt(Math.pow((1-F)*wt.sd,2)+Math.pow(W*fl.sd/100,2));
      out.rows.push(fat);
      out.rows.push({k:'lean',d:dl,sd:sdL,lo:dl-RC_Z*sdL,hi:dl+RC_Z*sdL,a:wt.a*(1-fl.y0/100),b:wt.b*(1-fl.y1/100),unit:'kg'});
    }else{
      fat={k:'fat',d:fl.d,sd:fl.sd,lo:fl.lo,hi:fl.hi,a:fl.y0,b:fl.y1,n:fl.n,unit:'pp',pct:fl};
      out.rows.push(fat);
    }
  }
  if(wl)out.rows.push({k:site,d:wl.d,sd:wl.sd,lo:wl.lo,hi:wl.hi,a:wl.y0,b:wl.y1,n:wl.n,unit:'cm',trend:wl.n>=3});
  const str=rcStrength(w.from,w.to); if(str)out.rows.push(str);
  out.rows.forEach(r=>{if(r.k!=='weight')r.seen=r.lo>0||r.hi<0});
  if(out.rows.length<2)return null;
  const waist=out.rows.find(r=>r.k===site);
  /* R6: weight steady, the waist down, strength not down — and only then a verdict */
  out.verdict=rcIsRecomp(wt,waist,str);
  out.low=!out.verdict&&!out.rows.some(r=>(r.k==='fat'||r.k==='lean'||r.k===site)&&r.seen);
  out.cheer=out.low&&str&&str.lo>0?{k:'strength',d:str.d,n:str.n}:null;
  out.next=out.low&&wl?rcNext(sp.map(p=>p.x),wl.b,Math.max(wl.s,RC_TEM[site]),o.due,w.from,o.every):null;
  /* photos: the newest reading that compared two days of this period (never a number, only its word) */
  const ph=(o.photos||[]).filter(r=>r&&r.comparable===true&&r.prev&&r.date&&r.date>=w.from&&r.prev<r.date&&r.date<=asOf)
    .sort((a,b)=>a.date<b.date?1:-1)[0];
  out.photo=ph?{from:ph.prev,to:ph.date,trend:ph.trend}:null;
  out.site=site;
  return out;
}
/* What two weeks of each choice would do to the weight, by the energy model
   as it stands (kcal a day against its expenditure, KCAL_PER_KG a kilogram),
   with the 95 % range of the expenditure. Nothing in the model changes. */
const RC_AHEAD=14;   // days a choice is looked ahead  @source S174
function rcAhead(kcal,tdee,tdeeSe){
  if(!(kcal>0)||!(tdee>0))return null;
  const k=RC_AHEAD/KCAL_PER_KG, d=(kcal-tdee)*k, e=RC_Z*(tdeeSe||0)*k;
  return{d,lo:d-e,hi:d+e};
}
/* A cause for a weight that stands still on a cut, named only when the
   person's own data shows it: more carbohydrate in the last three logged
   days than in the two weeks before (glycogen holds water), or a sleep week
   below their own norm (recoveryWeek). 'cycle' is said by the screen, which
   knows the cycle. null: the general line about water. */
const RC_CARB_JUMP=0.25, RC_CARB_RECENT=3, RC_CARB_BASE=14;   // @source S174
function rcStallCause(asOf){
  const end=asOf||today(), rec=[], base=[];
  for(let i=1;i<=RC_CARB_RECENT+RC_CARB_BASE;i++){
    const d=addDays(end,-i), t=typeof dayTotals==='function'?dayTotals(d):null;
    if(!t||!(t.kcal>0))continue;
    (i<=RC_CARB_RECENT?rec:base).push(t.c||0);
  }
  if(rec.length>=RC_CARB_RECENT&&base.length>=RC_CARB_RECENT&&avg(base)>0&&avg(rec)>=avg(base)*(1+RC_CARB_JUMP))
    return{k:'carbs',was:Math.round(avg(base)),now:Math.round(avg(rec))};
  const rw=typeof recoveryWeek==='function'?recoveryWeek(end):null;
  if(rw&&rw.worse.some(x=>x.k==='sleep'))return{k:'sleep'};
  return null;
}
