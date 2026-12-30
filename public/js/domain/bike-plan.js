/* OVERHUMAN — the hard rides of a cycling plan (Ivan, 30 Dec: «Програма вело теж пріоритет. Треба зробити її якісною»;
   the numbers by research and coaches' practice: «орієнтуватися на дуже потужну базу»)

   domain/start-plan.js counts the weeks of every sport: how much, on which days, how many hard ones. A run's kinds of hard
   work do not make a cyclist, so what a hard RIDE is made of is worked out here, and only for the bike:

     ss      sweet spot, just under the threshold        thr     at the threshold
     ou      over-unders: under and over it by turns     vo2     3 to 5 minutes well over it
     micro   30 seconds hard, 15 easy, in sets           force   a low cadence under it, as on a climb
     open    a short sharp ride in the week of the start test   20 minutes flat out: the threshold measured

   Each kind is a ladder: every next time one rung more, as far as the week's share of hard work and the length of the ride
   allow. The base is sweet spot; the build takes turns at the threshold and over it; before the start both together. In some
   weeks the long ride has firm blocks late in it. None of the limits of start-plan.js moves: 20 % of the week, no two hard
   days running, no longer ride than a tenth over the last month's longest.

     bkpSlot(BK, c)        one hard ride as a slot, or null when the ride is too short for any: then start-plan.js makes its own
     bkpLong(BK, slots, c) the week's long ride with firm blocks, when the week has room
     bkpNew(level, weeks)  how far each ladder has come in the weeks behind
     bkpRaceMax(top)       the longest ordinary ride in the week of the start

   A slot has the plan's own shape {k, f, min, km, st, hard}, f one of the kinds above. Layer rule: no DOM. */

/* Percent of the threshold: power, and heart rate where there is no meter. null: by feel, the heart is too slow to say. @source S801 */
const BKP_AIM={
  watt:{ss:[88,93],thr:[95,100],under:[88,92],over:[102,106],vo2:[106,115],micro:[115,122],force:[80,88],open:[102,108],blow:[105,110],test:[100,110],far:[76,84],easy:[56,70],rest:[45,55],mrest:[50,60]},
  pulse:{ss:[90,94],thr:[95,99],under:[90,94],over:[99,102],vo2:[99,103],micro:null,force:[84,90],open:null,blow:null,test:null,far:[84,90],easy:[76,86],rest:[70,80],mrest:null}};
/* The ladders, in minutes: [pieces, minutes, rest]; ou [pieces, turns of 2 under and 1 over, rest]; micro [sets, pieces of
   30 s with 15 s easy, rest]. @source S802 */
const BKP_RUNG={
  ss:[[2,8,3],[2,10,4],[2,12,4],[3,10,4],[3,12,5],[2,20,5],[3,15,5],[3,20,5]],
  thr:[[2,8,3],[3,8,4],[3,10,4],[4,8,4],[3,12,5],[2,20,5],[3,15,5]],
  ou:[[2,3,5],[3,3,5],[4,3,5],[3,4,5],[4,4,5]],
  vo2:[[4,3,3],[5,3,3],[4,4,3],[5,4,3],[6,4,3],[5,5,3]],
  micro:[[2,8,3],[2,10,3],[3,8,3],[3,10,3],[3,13,3]],
  force:[[3,5,3],[4,5,3],[5,5,3],[4,8,4],[5,8,4]],
  open:[[3,3,3]],test:[[1,20,0]]};
const BKP_CAD=[55,65];          // the low cadence, turns a minute  @source S803
/* The long ride's firm blocks [pieces, minutes, rest]: from two hours, with a week's hard work under this share. @source S804 */
const BKP_FAR={RUNG:[[2,10,5],[3,10,5],[3,12,5],[2,20,5],[3,20,5]],MIN:120,SHARE:.18,AFTER:.7};
/* Easy minutes before and after the hard part; the rung a level starts on; how far up the taper goes; the longest ordinary
   ride of the start's week as a share of the longest of the plan; a test every so many weeks and not nearer the start. @source S805 */
const BKP={ENDS:[10,5],FROM:{new:0,mid:1,adv:2},TAPER:1,RACE:.75,TEST:{EACH:8,LEFT:4,WARM:15,BLOW:5,EASY:5}};
const BKP_KINDS=Object.keys(BKP_RUNG), bkpIs=s=>!!(s&&s.sp==='bike'&&BKP_KINDS.indexOf(s.f)>=0);

/* ---------- a rung ---------- */
/* Minutes of hard work of a rung, and of the whole hard part with its rests. */
const bkpHard=(f,r)=>f==='ou'?r[0]*r[1]*3:f==='micro'?r[0]*r[1]/2:r[0]*r[1];
const bkpPart=(f,r)=>r[0]*((f==='micro'?r[1]*.75:f==='ou'?r[1]*3:r[1])+r[2]);
/* The highest rung not over `top` that fits `want` minutes of hard work and `room` minutes of ride; null when none does. */
function bkpRung(f,top,want,room){
  const L=BKP_RUNG[f]; for(let i=Math.min(top,L.length-1);i>=0;i--)if(bkpHard(f,L[i])<=want+.5&&bkpPart(f,L[i])<=room)return{i:i,r:L[i]};
  return null;
}
/* The steps of the hard part and its hard seconds. */
function bkpSteps(f,r,A){
  const t=(k,sec,a,x)=>{const s=a?[k,sec,a[0],a[1]]:[k,sec,null,null];if(x)s.push(null,x);return s}, rest=t('rest',r[2]*60,A.rest);
  if(f==='ou')return[r[0],[[r[1],[t('work',120,A.under),t('work',60,A.over)]],rest]];
  if(f==='micro')return[r[0],[[r[1],[t('work',30,A.micro),t('rest',15,A.mrest)]],rest]];
  return[r[0],[t('work',r[1]*60,A[f],f==='force'?{cad:{lo:BKP_CAD[0],hi:BKP_CAD[1]}}:null),rest]];
}

/* ---------- which kind ---------- */
/* c: {phase, light, tap, race, soft, hi: which hard ride of the week, nh: how many, w, left, by, adult}. The first that fits is
   taken. A beginner and a year with pain in it stay under the threshold and do not push a low cadence. */
function bkpKinds(BK,c){
  const own=bkfKinds(BK,c); if(own)return own;       // a program of its own (domain/bike-free.js)
  const n=BK.n, turn=(a,b)=>(n[a]||0)<=(n[b]||0)?[a,b]:[b,a], over=turn('vo2','micro'), at=turn('thr','ou');
  if(c.race)return c.soft?['ss']:['open'];
  if(c.tap)return c.soft?['ss']:c.w%2?['thr','ss']:['vo2','micro'];
  if(c.light)return bkpTest(c)?['test','ss']:['ss'];
  if(c.soft)return c.phase==='base'||c.w%2?['ss']:['thr','ss'];
  if(c.phase==='base')return c.hi%2?['force','ss']:['ss'];
  const first=c.nh>1?c.hi%2===0:c.w%2>0;
  return first?at.concat('ss'):over.concat('ss');
}
/* A ride to measure the threshold: in every second lighter week, with a meter to measure it by. */
const bkpTest=c=>c.by==='watt'&&!c.soft&&c.hi===0&&c.adult&&c.w%BKP.TEST.EACH===0&&c.left>=BKP.TEST.LEFT;

/* One hard ride: c has also {v: km/h, d, km, want: minutes of hard work, all: minutes the week may hold at most}. */
function bkpSlot(BK,c){
  const min=Math.round(c.km/c.v*60), A=BKP_AIM[c.by]||{}, s={s:c.d,d:c.d,sp:'bike',k:'tempo',min:min,km:c.km,zone:null,st:null,hard:0}, E=A.easy, room=min-BKP.ENDS[0]-BKP.ENDS[1];
  const end=(k,m)=>E?[k,m*60,E[0],E[1]]:[k,m*60,null,null];
  for(const f of bkpKinds(BK,c)){
    if(f==='test'){
      const T=BKP.TEST, cool=min-T.WARM-T.BLOW-T.EASY-20; if(cool<BKP.ENDS[1]||c.all<20+T.BLOW)continue;
      s.st=[end('warm',T.WARM),['work',T.BLOW*60,A.blow[0],A.blow[1]],['rest',T.EASY*60,A.rest[0],A.rest[1]],['work',1200,A.test[0],A.test[1]],end('cool',cool)];
      return Object.assign(s,{k:'int',f:f,hard:(20+T.BLOW)*60});
    }
    const top=f==='open'?0:c.tap?BKP.TAPER:(BK.n[f]||0)+BKP.FROM[BK.level], x=bkpRung(f,top,f==='open'?c.all:c.want,room); if(!x)continue;
    const part=bkpPart(f,x.r), left=min-part, warm=Math.max(BKP.ENDS[0],Math.round(left*.6));
    s.st=[end('warm',warm),bkpSteps(f,x.r,A),end('cool',left-warm)];
    s.st.forEach(y=>{if(!Array.isArray(y[1]))y[1]=Math.round(y[1])});
    if(!c.tap&&!c.light)BK.n[f]=(BK.n[f]||0)+1;
    return Object.assign(s,{k:f==='vo2'||f==='micro'||f==='open'?'int':'tempo',f:f,hard:Math.round(bkpHard(f,x.r)*60)});
  }
  return null;
}

/* ---------- the long ride ---------- */
/* c: {phase, light, tap, soft, adult, w, nh, next: the day after it is hard}. Changes the long slot in place: steady to seven
   tenths of what is easy in it, then the blocks, as the end of a long start is ridden on tired legs. */
function bkpLong(BK,slots,c){
  const s=slots.find(x=>x.k==='long'&&!x.b2b), A=BKP_AIM[c.by]||{};
  if(!s||s.min<BKP_FAR.MIN||s.hard||c.light||c.tap||c.soft||!c.adult||c.next||c.phase!=='build'&&c.phase!=='peak'||c.w%2)return;
  const all=slots.reduce((a,x)=>a+x.min,0), spare=BKP_FAR.SHARE*all-slots.reduce((a,x)=>a+x.hard,0)/60, L=BKP_FAR.RUNG;
  let i=Math.min(BK.n.far||0,L.length-1); while(i>=0&&L[i][0]*L[i][1]>spare)i--; if(i<0)return;
  const r=L[i], a=x=>x||[null,null], easy=s.min-r[0]*(r[1]+r[2]), first=Math.round(easy*BKP_FAR.AFTER);
  s.st=[['work',first*60].concat(a(A.easy)),[r[0],[['work',r[1]*60].concat(a(A.far)),['rest',r[2]*60].concat(a(A.easy))]],['cool',(easy-first)*60].concat(a(A.easy))];
  s.f='tempo';s.zone=null;s.hard=r[0]*r[1]*60;BK.n.far=(BK.n.far||0)+1;
}

/* ---------- on the way ---------- */
/* {level, n:{kind: how many times}} from the weeks behind that were held: a ladder goes on where it stood when a plan is
   counted again. */
function bkpNew(level,weeks){
  const n={};
  (weeks||[]).forEach(w=>{if(!w.light&&w.phase!=='taper')(w.slots||[]).forEach(s=>{const f=s.k==='long'?s.hard?'far':'':bkpIs(s)?s.f:'';if(f&&!s.soft)n[f]=(n[f]||0)+1})});
  return{level:level,n:n};
}
const bkpRaceMax=top=>top>0?top*BKP.RACE:Infinity;
