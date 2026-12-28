/* OVERHUMAN — my strength for my body weight: the ratio, the level, the share of people who compete, and how it moved
   (Ivan, 28 Dec 2026: «сила відносно твоєї ваги»). The screen: ui/screen-strength.js.

   Nothing here measures strength again: "now" is sfLift's (liftBests, S16), the points are the ones it counted, the
   whole load of a pull-up or a dip is load.js's. Body weight is the log's (bwOn).

   WHO THE COMPARISON IS WITH. No open and trustworthy table of ordinary gym-goers was found, so the numbers are of
   people who compete in powerlifting: 156,577 lifters of the OpenPowerlifting data (public domain), men and women
   apart, by body weight and age. An ordinary strong person stands low among them, so the screen says who they are and
   leads with the level. No ranks, titles or national classes (Ivan, 28 Dec: «КМС і подібні штуки закрий»).

   WHY NOT ONE RATIO FOR ALL. A person twice as heavy is not twice as strong: strength grows about with body weight to
   the power 0.5 to 0.7. So a level is a weight in kg for that body weight, never one fixed ratio.

   Layer rule: files under domain/ never touch the DOM. Every function reads; none writes. */

/* The shares of lifters the columns stand for: 5 % lift less than the first figure, half less than the fourth. */
const SR_Q=[5,10,25,50,75,90,95];   // @source S561
const SR_PEOPLE=156577;   // @source S561
/* kg of the best competition lift, by body weight (rows, SR_BW) and share (columns, SR_Q), at 20–39 years. */
const SR_BW={m:[55,60,67,75,83,92,102,112,125,145],f:[45,50,55,61,67,75,83,92,105,120]};   // @source S561
const SR_KG={   // @source S561
  m:{
    squat:[[86,99,119,139,157,173,183],[97,111,132,151,172,189,200],[114,125,146,167,187,206,219],[128,141,161,182,203,223,235],[141,153,173,195,218,240,252],[151,164,185,208,232,254,268],[160,174,197,222,247,271,285],[161,177,202,229,256,281,296],[166,186,217,248,280,308,325],[167,189,225,260,298,329,344]],
    bench:[[61,68,79,91,104,116,122],[68,76,87,99,113,126,134],[77,85,96,109,124,137,145],[86,94,106,119,133,148,157],[93,101,113,128,143,158,167],[100,108,121,137,153,169,178],[105,114,129,146,164,181,190],[105,115,132,151,170,188,199],[111,122,142,165,185,205,217],[111,123,146,172,195,214,225]],
    deadlift:[[117,132,151,173,191,206,216],[126,142,165,185,205,224,234],[145,159,179,201,221,240,252],[160,173,193,214,235,256,269],[171,184,204,227,250,271,285],[182,196,216,238,261,284,299],[189,203,225,249,274,297,310],[189,204,228,251,278,302,316],[193,210,238,266,296,321,337],[194,210,238,269,299,327,345]]},
  f:{
    squat:[[57,63,73,88,103,117,125],[62,70,83,97,112,127,135],[68,76,90,105,121,136,145],[74,82,96,111,128,143,152],[78,86,100,117,134,150,161],[83,92,107,125,144,163,174],[83,93,110,130,150,169,182],[83,93,110,130,150,169,182],[84,95,116,140,163,185,196],[85,98,120,151,179,204,217]],
    bench:[[31,34,41,49,60,70,76],[35,38,45,54,63,74,80],[38,41,49,58,68,79,85],[41,45,52,61,72,83,90],[43,47,54,64,75,86,94],[45,49,57,67,80,92,100],[46,50,58,69,81,94,103],[46,50,58,69,81,94,103],[49,54,61,73,87,100,109],[50,54,65,78,93,110,118]],
    deadlift:[[74,83,96,113,129,144,152],[80,89,104,120,137,152,160],[87,96,112,128,145,161,170],[95,104,117,135,151,167,177],[100,108,123,140,157,174,185],[105,113,129,146,166,184,195],[107,115,131,150,170,189,201],[107,115,131,150,170,189,201],[109,118,137,156,176,193,203],[113,121,140,162,182,202,212]]}};
const SR_AGE={   // @source S562
  m:{
    squat:[[94,94,95,95,95,95,95],[88,89,92,93,94,94,95],[81,84,87,90,91,91,92],[75,79,84,86,87,87,87],[69,73,77,81,84,84,84],[61,65,70,74,78,79,80],[51,55,63,69,71,74,76],[45,49,54,60,65,67,68]],
    bench:[[92,92,92,92,92,92,93],[94,95,97,98,98,98,98],[88,90,93,95,95,95,96],[85,89,90,91,91,91,91],[82,83,85,87,87,88,88],[73,74,77,80,81,83,84],[64,65,72,74,75,78,77],[57,59,63,67,70,72,72]],
    deadlift:[[94,94,94,95,95,95,95],[90,91,93,94,95,95,95],[84,87,88,91,91,92,91],[81,83,86,87,88,89,88],[76,78,81,84,85,86,86],[69,73,75,78,81,81,82],[62,64,70,75,78,79,78],[60,61,63,67,70,71,70]]},
  f:{
    squat:[[90,92,93,94,94,94,95],[88,91,92,92,94,93,93],[80,83,87,88,89,90,90],[78,79,81,84,85,85,85],[73,72,75,78,81,83,83],[57,65,71,73,76,76,77],[48,55,62,68,71,71,71],[43,46,56,59,63,65,71]],
    bench:[[88,90,91,93,93,93,92],[97,96,95,95,94,94,95],[92,92,93,93,93,91,91],[89,89,88,89,89,89,89],[84,85,85,84,83,84,84],[78,79,78,79,78,77,77],[75,75,73,73,74,74,73],[68,67,67,68,67,70,73]],
    deadlift:[[89,90,92,92,93,93,93],[95,96,95,95,96,95,96],[92,91,92,92,93,94,95],[89,89,90,89,90,90,90],[86,86,86,85,86,86,87],[70,77,82,83,83,84,83],[70,77,77,78,80,80,80],[70,70,70,75,76,77,78]]}};
/* The same at other ages, in percent of the figure at 20–39: a row for 18–19 and for the middle of 40–44, 45–49 … 65–69, 70–79. */
const SR_AT=[37,42.5,47.5,52.5,57.5,62.5,67.5,75], SR_YOUNG=20, SR_OLD=80;   // @source S562
/* The levels, by what they start at: half of what 75 % of the competing lifters reach, then the lift that
   95 % of them reach, 75 %, half, and one in ten. */
const SR_HALF=0.5, SR_LV=[0,2,3,5];   // @source S563
const SR_BWOLD=28, SR_MOVE=0.02;      // @source S564
/* Which movements the competition figures are about. A machine, a dumbbell, a press or a row has none: its ratio only. */
const SR_LIFT={s_back_squat:'squat',s_low_bar_squat:'squat',s_bench_press:'bench',s_deadlift:'deadlift',s_sumo_deadlift:'deadlift'};

/* A machine, a cable or a Smith machine is its maker's: 100 kg on one is not 100 kg on another. No ratio, own progress only. */
const srMachine=id=>{const e=exById(id);return !!e&&['machine','cable','smith'].indexOf(e.eq)>=0};

/* between two rows, by a straight line; past the ends, the end */
function srBetween(xs,x,at){
  let i=0; if(x<=xs[0])return at(0); while(i<xs.length-1&&x>xs[i+1])i++;
  if(i>=xs.length-1)return at(xs.length-1);
  const f=(x-xs[i])/(xs[i+1]-xs[i]);return at(i)*(1-f)+at(i+1)*f;
}
/* The seven figures (SR_Q) in kg for a sex, a body weight and an age. */
function srNorm(lift,sex,bw,age){
  const T=SR_KG[sex][lift], A=SR_AGE[sex][lift];
  return SR_Q.map((q,j)=>srBetween(SR_BW[sex],bw,i=>T[i][j])*(age<SR_YOUNG?A[0][j]/100:srBetween(SR_AT,age,i=>i?A[i][j]/100:1)));
}
/* {i: the level 0–5, at: where levels 1–5 start (kg), next: kg or null, pct: % of lifters under this lift, 5 or 95 at the ends,
   edge: -1 under the first, 1 over the last} */
function srLevel(kg,lift,sex,bw,age){
  const N=srNorm(lift,sex,bw,age), at=[N[2]*SR_HALF].concat(SR_LV.map(j=>N[j])), i=at.filter(v=>kg>=v-1e-9).length, n=SR_Q.length;
  const edge=kg<N[0]?-1:kg>=N[n-1]?1:0, pct=edge<0?SR_Q[0]:edge>0?SR_Q[n-1]:Math.floor(srBetween(N,kg,j=>SR_Q[j])+1e-9);
  return{i,at,next:i<at.length?at[i]:null,pct,edge};
}

/* The last weigh-in up to a day: {kg, date}, or null. */
function srWeight(day){
  let b=null; ((ST.profile&&ST.profile.bw)||[]).forEach(x=>{if(x&&x.kg>0&&x.date<=day&&(!b||x.date>b.date))b=x}); return b&&{kg:b.kg,date:b.date};
}
/* A weigh-in close enough to a session to stand for that day, or 0. */
function srWeightNear(date){
  const l=(ST.profile&&ST.profile.bw)||[], t=sfDay(date);
  return l.some(x=>x&&x.kg>0&&Math.abs(sfDay(x.date)-t)<=SR_BWOLD)?bwOn(date):0;
}
/* A lift for the body weight, from sfLift's answer:
   {kg, on, old, load, bw, bwOn, bwStale, x (the ratio), lift, why, level…}
     null    there is no weight for one rep to speak of
     why     'machine' own progress only · 'bw' no weigh-in · 'sex' · 'age' not known · 'minor' under 18 · 'old' 80 or more · 'none' no figures for this
             movement · 'late' not done lately; with any of them there is no level
     push    whether a next level may be named at all: not with a marked place, after one, after a break, in pregnancy */
function srOf(r,asOf){
  const day=asOf||today(); if(!r||exAsst(r.id))return null;
  let kg=r.now, on=r.nowOn, old=false;
  if(!kg&&r.last){const e=liftBests(r.id,r.last).est;if(!e||e.reps>EST_MAX_REPS)return null;kg=e.kg;on=e.date;old=true}
  if(!kg)return null;
  if(srMachine(r.id))return{kg,on,old,lift:'',why:'machine'};
  const w=srWeight(day), out={kg,on,old,lift:SR_LIFT[r.id]||''}; if(!w)return Object.assign(out,{why:'bw'});
  const load=exBwf(r.id)?kg+exBwf(r.id)*w.kg:kg, age=ageNow(), sex=SEX();
  Object.assign(out,{load,bw:w.kg,bwOn:w.date,bwStale:sfDay(day)-sfDay(w.date)>SR_BWOLD,x:load/w.kg});
  const c=ageClassNow(), why=!out.lift?'none':old?'late':c==='minor'||c==='under'?'minor':age==null?'age':age>=SR_OLD?'old':!sex?'sex':'';
  if(why)return Object.assign(out,{why});
  return Object.assign(out,srLevel(kg,out.lift,sex,w.kg,age),{age,sex,push:['hurt','mend','back'].indexOf(r.state)<0&&!yrPregnant()});
}
/* The ratio over the counted sessions that have a weigh-in within SR_BWOLD days: [{date, v}]. */
function srPts(r){
  if(srMachine(r.id)||exAsst(r.id))return[];
  return r.pts.map(p=>{const w=srWeightNear(p.date);return w?{date:p.date,v:(p.v+(r.whole?0:exBwf(r.id)*w))/w}:null}).filter(Boolean);
}
/* What moved since the first counted session: {a:{date,kg,bw,x}, b:{kg,bw,x}, kind}, or null.
   The start is the line's, the end is today's figure; whether the bar moved is sfLift's verdict, and only a change of
   body weight or of the ratio past SR_MOVE is named.
     lighter  the bar stands, the body is lighter, the ratio is up      both   the bar and the ratio are up, the body lighter
     held     the bar is down, the body is lighter, the ratio is not    heavier the bar is up with the body, the ratio is not
     ''       just the figures */
function srMoved(r,s){
  if(!r.fit||r.whole||!s||s.x==null||s.old||s.bwStale)return null;
  const p=srPts(r)[0]; if(!p)return null;
  const bw=srWeightNear(p.date), kg=sfAt(r.fit,p.date), part=exBwf(r.id), a={date:p.date,kg,bw,x:(kg+part*bw)/bw}, b={kg:s.kg,bw:s.bw,x:s.x};
  const dw=(b.bw-a.bw)/a.bw, dx=(b.x-a.x)/a.x, thin=dw<=-SR_MOVE, up=dx>=SR_MOVE;
  const kind=thin&&up&&r.state==='flat'?'lighter':thin&&up&&r.state==='up'?'both':thin&&r.state==='down'&&dx>-SR_MOVE?'held':dw>=SR_MOVE&&r.state==='up'&&!up?'heavier':'';
  return{a,b,kind};
}
