/* OVERHUMAN — cycling programs with no start, and a start in the mountains (Ivan, 30 Dec, of the picture velo-programy:
   «Так, будуй усі»; the numbers by research and coaches' practice)

   They stand on the running ones (domain/start-more.js): the same p.free 'base', p.mode and limits. Only what a cyclist
   needs of his own is here.
     p.mode    'lift'   raise the threshold: eight weeks that grow, under it first, then at it, a test at the end
               'climb'  stronger uphill: eight weeks that grow, a heavy gear first, then long pieces at the threshold
               'time'   so many hours a week and no more: two firm rides, the rest easy
               'form'   so many hours a week to keep the form, one firm ride
     p.amt     the hours a week of the last two; kilometres follow from the person's own speed, so hours stay hours
     p.where   where they ride: 'out', 'trainer', or 'mix': the firm rides on the trainer, the rest outside
   From nothing to regular rides is p.free 'c25k' as in running: minutes, by feel. A start with `up` is counted as the flat
   kilometres of the same effort (stfPer), and its hard rides are those of climbs.

     bkfHours(p)            the hours a week of a plan that holds them, else 0
     bkfHold(H, m, amt, n)  the biggest week and the longest ride of a program on n days
     bkfUsual()             the hours a week ridden now
     bkfKinds(BK, c)        the kinds of a hard ride in turn, the first that fits is taken; null: bike-plan.js has its own
     bkfDays(n)             n days of a week with room between them
     bkfSteady(q)           what the hard rides of a mountain start are for
     bkf0(from, days, w)    the weeks from nothing

   Layer rule: domain/ never touches the DOM. */

/* Weeks at a time; UP: how much bigger the biggest week and the longest ride are than the usual; HARD: the share of the
   week's time for firm work, where hours are few. @source S807 */
const BKF={lift:{WEEKS:8,UP:1.25,HARD:.16},climb:{WEEKS:8,UP:1.2,HARD:.16},time:{WEEKS:8,HARD:.2,PART:.35},form:{WEEKS:8,PART:.35}};
/* What the sliders offer: hours a week and rides a week. @source S807 */
const BKF_LIM={H:[2,12],N:[2,6]};
/* From nothing: minutes of three rides a week. @source S808 */
const BKF_ZERO={DAYS:3,KM:15,WEEKS:[[20,20,25],[20,25,30],[25,25,35],[25,30,40],[30,35,45],[35,40,50],[40,40,60],[45,45,60]]};
/* A mountain start: this many metres climbed weigh as one flat kilometre. @source S809 */
const BKF_PER=45;
const BKF_MODES=Object.keys(BKF);
Object.assign(STM_MODE,BKF);STM_MODES.push(...BKF_MODES);

const bkfIs=m=>BKF_MODES.indexOf(m)>=0, bkfTimed=m=>m==='time'||m==='form';
const bkfHr=v=>+v>0?clamp(Math.round(+v),BKF_LIM.H[0],BKF_LIM.H[1]):0;
const bkfHours=p=>p&&bkfTimed(p.mode)?bkfHr(p.amt):0;
const bkfWhere=v=>['trainer','mix'].indexOf(v)>=0?v:'out';
const bkfUsual=()=>{const B=stpBase('bike');return B.kmh>0?B.week/B.kmh:0};
/* Two firm rides are the person's own hours well spent, so three days are enough for them here (S807). */
const bkfFastMax=(level,pain,days)=>level==='new'||pain||days.length<3?1:2;
const bkfFast=(mode,level,pain,days)=>mode==='form'?1:mode==='time'?bkfFastMax(level,pain,days):stpFastMax(level,pain,days);
function bkfHold(H,mode,amt,n){
  const M=BKF[mode]; if(!bkfTimed(mode))return{week:stpR(H.week*M.UP),long:stpR(H.long*M.UP),runs:n};
  const v=stpBase('bike').kmh, week=(bkfHr(amt)||bkfHr(H.week/v)||BKF_LIM.H[0])*v, m=clamp(Math.floor(week/STP_DAY.MIN.bike+1e-6),Math.min(2,n),n);
  return{week:stpR(week),long:stpR(Math.max(week*M.PART,week/(1+STP_DAY.PART*(m-1)))),runs:m};
}
/* n days as far apart as a week lets them be, the weekend with its long ride among them. */
const bkfDays=n=>({2:[2,5],3:[1,3,5],4:[1,3,5,6],5:[1,2,3,5,6],6:[0,1,2,3,5,6]})[clamp(n,2,6)];

/* ---------- the hard rides of a program ---------- */
/* c is bkpKinds' own (domain/bike-plan.js); hi 0 is the week's key ride, hi 1 the second. A lighter week, one after pain and a
   beginner's are the same as in any plan. */
function bkfKinds(BK,c){
  if(!BK.mode||c.race||c.tap||c.light||c.soft)return null;
  const w=(c.w-1)%STP_LIGHT.EACH, late=(c.w-1)%8>=STP_LIGHT.EACH, key=c.hi%2===0, odd=c.w%2>0;
  if(BK.mode==='lift')return key?late?w===1?['ou','thr','ss']:['thr','ss']:['ss']:late?odd?['vo2','micro','ss']:['micro','vo2','ss']:odd?['force','ss']:['ss'];
  if(BK.mode==='climb')return key?late?w===1?['vo2','thr','ss']:['thr','ss']:w===2?['ss']:['force','ss']:late?['force','ss']:['ss'];
  if(BK.mode==='time')return key&&c.nh>1||c.nh<2&&odd?['micro','vo2','ss','thr']:c.w<3?['ss','thr']:['thr','ss'];
  if(BK.mode==='form')return odd?['thr','ss']:['micro','vo2','ss'];
  /* a mountain start: long pieces and a heavy gear; on flat land the heavy gear stands in for the climb more often */
  const flat=BK.mode==='flat';
  if(c.phase==='base')return key===odd||flat?['force','ss']:['ss'];
  return key?c.nh<2&&c.w%(flat?2:3)===0?['force','thr','ss']:c.nh<2&&c.w%STP_LIGHT.EACH===2?['vo2','thr','ss']:['thr','ss']:odd||flat?['force','ss']:['vo2','micro','ss'];
}
const bkfSteady=q=>q.sport==='bike'&&q.up>0?q.ground==='flat'?'flat':'mount':'';
/* The metres that weigh as one flat kilometre. */
const stfPer=sp=>sp==='bike'?BKF_PER:STF_TRAIL.PER;

/* ---------- from nothing ---------- */
function bkf0(from,d,w0){
  return BKF_ZERO.WEEKS.slice(w0-1).map((r,k)=>{const w=w0+k;return{w:w,from:addDays(from,7*k),phase:w<=3?'base':w<=6?'build':'peak',light:false,
    slots:d.map((day,i)=>({s:day,d:day,sp:'bike',k:i===2?'long':'easy',f:'start',min:r[i],km:0,zone:2,st:null,hard:0,run:r[i],top:r[i]}))}});
}
