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

const BF_ERR={m:3.5,f:3.7};               // one standard error, percentage points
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
