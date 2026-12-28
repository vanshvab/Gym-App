/* OVERHUMAN — when it is best to go outside: the forecast read for a ride, a run or a swim in open water.
   Layer rule: files under domain/ never touch the DOM.

   Ivan, 28 Dec: «погода клас» — which day is better for the long ride. One question, one shared answer:

     wxFor(sport,date,min)  null when nothing is known, else
       {date, kind:'hours'|'day', win, haz, lo, hi, rows, cost, upd, late}
         kind   'hours': the forecast goes by the hour, so there is a window; 'day': six-hour steps, only the day is told
         win    {from, to (ms), c, f, w, g, p, cost}: the best hours for a workout this long, null when every one has a hazard
         haz    [{k, spans:[[from,to]…]}], the most serious first; k: 'thunder' 'ice' 'wind' 'heat' 'cold' 'rain'
         late   the forecast should have been renewed by now and could not be
     wxBetter(x)            another day of the same week for a long workout, or null: {date, swap, cur, day}

   Read-only. Another part of the app that wants the weather reads wxFor, never the rows. A hazard that is not named here is
   not a promise that there is none: no text may say so. Days are the phone's own, walked by the forecast's own instants, so
   the day the clocks change is 23 or 25 hours long by itself. */

/* Bounds of a hazard. gust and wind in m/s, rain in mm an hour, heat and cold in °C as felt, thunder in %. @source S550 */
const WX_HAZ={GUST:{bike:13.9,run:17.2,swim:10.8},WIND:{bike:10.8,run:13.9,swim:8},RAIN:7.6,HEAT:32,HEAT_HIGH:39,COLD:-28,THUNDER:25};
/* Ice: frost now and any water that fell in the hours before; or frost in those hours, an air no warmer than NOW and enough
   water (mm) that a trace would not call a whole mild day icy. @source S551 */
const WX_ICE={BACK_H:12,FROST:0,NOW:3,WET:0.1,WET_MILD:0.5};
/* The order of the hours, not a verdict on them: degrees outside the band as felt, rain, wind, darkness. @source S552 */
const WX_COST={BAND:{run:[4,15],bike:[10,22],swim:[15,30]},RAIN:[[0.1,3],[1,6],[2.5,10]],WIND:{bike:[5,1.5],run:[8,1],swim:[5,1.5]},DARK:4};
/* Hours of the day looked at, how long a window may be, how far ahead, when a forecast is too old to show, and how much
   better another day has to be (BETTER; BETTER_HAZ when the day itself has a hazard). @source S553 */
const WX={FROM:6,TO:22,LEN:2,LEN_MAX:8,DAYS:5,OLD_H:18,LATE_H:1,FULL:8,BETTER:8,BETTER_HAZ:4,SPANS:2};
/* Where the sun stands, to about a hundredth of a degree. @source S554 */
const WX_SUN={J2000:2451545,EPOCH:2440587.5,L:[280.46,0.9856474],G:[357.528,0.9856003],C:[1.915,0.02],E:[23.439,-4e-7],ST:[280.4606184,360.9856473662862],UP:-0.833};
const WX_ORDER=['thunder','ice','wind','heat','cold','rain'], WX_H=3600e3;

/* Height of the sun over the horizon, degrees. */
function wxSunAlt(t,lat,lon){
  const r=Math.PI/180, S=WX_SUN, n=t/864e5+S.EPOCH-S.J2000, L=S.L[0]+S.L[1]*n, g=(S.G[0]+S.G[1]*n)*r, l=(L+S.C[0]*Math.sin(g)+S.C[1]*Math.sin(2*g))*r, e=(S.E[0]+S.E[1]*n)*r;
  const ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)), d=Math.asin(Math.sin(e)*Math.sin(l)), h=(S.ST[0]+S.ST[1]*n+lon)*r-ra;
  return Math.asin(Math.sin(lat*r)*Math.sin(d)+Math.cos(lat*r)*Math.cos(d)*Math.cos(h))/r;
}
const wxLight=(t,lat,lon)=>wxSunAlt(t,lat,lon)>WX_SUN.UP;
/* Sunrise and sunset of a local day to the minute: {rise, set}, either null when the sun does not cross the horizon that day; up: it is up at noon. */
function wxSun(date,lat,lon){
  const a=+new Date(date+'T00:00:00'), b=+new Date(addDays(date,1)+'T00:00:00'), o={rise:null,set:null,up:wxLight((a+b)/2,lat,lon)}, step=6e5;
  for(let t=a;t<b;t+=step){
    const x=wxLight(t,lat,lon), y=wxLight(t+step,lat,lon); if(x===y)continue;
    let p=t,q=t+step;while(q-p>3e4){const m=(p+q)/2;if(wxLight(m,lat,lon)===x)p=m;else q=m}
    o[y?'rise':'set']=q;
  }
  return o;
}

const wxFelt=r=>r.f==null?r.c:r.f, wxSnow=s=>/snow/.test(s);
/* Is there ice or snow on the ground at this step, as far as a forecast can tell. */
function wxIcy(rows,i){
  const r=rows[i], I=WX_ICE, c=r.lo==null?r.c:Math.min(r.c,r.lo);
  if(wxSnow(r.s)||/sleet/.test(r.s)&&c<=I.FROST)return true;
  if((r.n>1?c:r.c)>I.NOW)return false;
  let wet=r.p, frost=c<=I.FROST;
  const need=frost?I.WET:I.WET_MILD;
  for(let k=i-1;k>=0&&r.t-rows[k].t<=I.BACK_H*WX_H;k--){wet+=rows[k].p;frost=frost||rows[k].c<=I.FROST}
  return frost&&wet>=need-1e-9;
}
/* The hazards of one step for a sport. */
function wxHaz(rows,i,sport){
  const r=rows[i], H=WX_HAZ, f=wxFelt(r), hot=Math.max(f,r.c,r.n>1&&r.hi!=null?r.hi:-99), o=[];
  if(/thunder/.test(r.s)||r.th!=null&&r.th>=H.THUNDER)o.push('thunder');
  if(sport!=='swim'&&wxIcy(rows,i))o.push('ice');
  if(r.g!=null&&r.g>=H.GUST[sport]||r.w>=H.WIND[sport])o.push('wind');
  if(hot>=H.HEAT)o.push('heat');
  if(f<=H.COLD)o.push('cold');
  if(r.p/r.n>H.RAIN)o.push('rain');
  return o;
}
function wxCost(r,sport,dark){
  const C=WX_COST, b=C.BAND[sport], w=C.WIND[sport], f=wxFelt(r), p=r.p/r.n;
  return Math.max(0,b[0]-f,f-b[1])+C.RAIN.reduce((a,x)=>p>=x[0]?x[1]:a,0)+Math.max(0,r.w-w[0])*w[1]+(dark?C.DARK:0);
}
/* Neighbouring steps with the same hazard, joined. */
function wxSpans(list){
  const o=[];list.forEach(r=>{const l=o[o.length-1], e=r.t+r.n*WX_H;if(l&&l[1]===r.t)l[1]=e;else o.push([r.t,e])});return o;
}
/* One day read off the rows. now: hours already begun are not offered. */
function wxDay(rows,sport,date,min,lat,lon,now){
  const hr=t=>{const d=new Date(t);return d.getHours()+d.getMinutes()/60}, on=t=>iso(new Date(t))===date;
  const at=i=>{const r=rows[i];return Object.assign({},r,{hz:wxHaz(rows,i,sport),dark:!wxLight(r.t+r.n*WX_H/2,lat,lon)})};
  const len=clamp(Math.ceil((min>0?min:WX.LEN*60)/60),1,WX.LEN_MAX);
  const day=rows.map((r,i)=>i).filter(i=>on(rows[i].t)&&rows[i].t>=now), hours=day.filter(i=>rows[i].n===1&&hr(rows[i].t)>=WX.FROM&&hr(rows[i].t)+1<=WX.TO).map(at);
  const out={date:date,kind:'hours',win:null,haz:[],lo:null,hi:null,rows:hours,cost:null,len:len};
  /* by the hour as long as most of the day is; today, whatever is left of it */
  const left=iso(new Date(now))===date, tail=day.some(i=>rows[i].n>1&&hr(rows[i].t)<WX.TO-WX.FULL);
  if(hours.length<Math.min(len,WX.FULL)||!left&&hours.length<WX.FULL||tail&&hours.length<WX.FULL){
    /* the six-hour steps that touch the daytime, none of them before six in the morning by more than a third */
    const bl=rows.map((r,i)=>i).filter(i=>rows[i].t>=now&&on(rows[i].t)&&hr(rows[i].t)<WX.TO-3&&(rows[i].n===1?hr(rows[i].t)>=WX.FROM:hr(rows[i].t)>=WX.FROM-2)).map(at);
    if(!bl.some(r=>r.n>1))return null;
    out.kind='day';out.rows=bl;
  }
  const L=out.rows, temps=[].concat(...L.map(r=>[r.c,r.lo,r.hi])).filter(v=>v!=null);
  out.lo=Math.min(...temps);out.hi=Math.max(...temps);
  out.haz=WX_ORDER.map(k=>({k:k,spans:wxSpans(L.filter(r=>r.hz.indexOf(k)>=0))})).filter(h=>h.spans.length);
  if(out.kind==='day'){out.cost=L.reduce((a,r)=>a+wxCost(r,sport,r.dark),0)/L.length;out.p=L.reduce((a,r)=>a+r.p,0);out.w=Math.max(...L.map(r=>r.w));return out}
  for(let i=0;i+len<=L.length;i++){
    const w=L.slice(i,i+len); if(w.some((r,k)=>r.hz.length||r.t!==w[0].t+k*WX_H))continue;
    const cost=w.reduce((a,r)=>a+wxCost(r,sport,r.dark),0)/len; if(out.win&&cost>=out.win.cost-1e-9)continue;
    const g=w.filter(r=>r.g!=null).map(r=>r.g);
    out.win={from:w[0].t,to:w[0].t+len*WX_H,c:w.reduce((a,r)=>a+r.c,0)/len,f:w.reduce((a,r)=>a+wxFelt(r),0)/len,w:Math.max(...w.map(r=>r.w)),g:g.length?Math.max(...g):null,p:w.reduce((a,r)=>a+r.p,0),dark:w.some(r=>r.dark),cost:cost};
  }
  out.cost=out.win?out.win.cost:null;
  return out;
}

/* ---------- the shared answer ---------- */
const WX_SPORTS=['bike','run','swim'];
/* A forecast that may still be shown. */
function wxFc(now){
  const m=typeof wxOn==='function'&&wxOn()?wxMine():null, fc=m&&m.fc; if(!fc||!Array.isArray(fc.rows)||!fc.rows.length)return null;
  return now-(fc.upd||fc.at)>WX.OLD_H*WX_H?null:fc;
}
const wxInRange=(date,T)=>{const g=dayGap(T||today(),date);return g>=0&&g<=WX.DAYS};
function wxFor(sport,date,min){
  const now=Date.now(), fc=wxFc(now), m=fc&&wxMine(); if(!fc||WX_SPORTS.indexOf(sport)<0||!wxInRange(date))return null;
  const d=wxDay(fc.rows,sport,date,min,m.lat,m.lon,now); if(!d)return null;
  return Object.assign(d,{upd:fc.upd||fc.at,late:now-fc.exp>WX.LATE_H*WX_H});
}

/* ---------- another day for the long one ---------- */
const wxLong=x=>calHard(x)==='long'||x.kind==='long'||calPlan(x).min>=FUEL.END_HARD;
/* May x stand on this day by the plan's own rules: {swap} or null. Hard and long days apart, not on leg day or the day
   after it, not on a day marked as rest, nothing around a race. */
function wxMayMove(x,date){
  if(planMark(date)===false||stpLeg(wdOf(date),stpGym().legs))return null;
  const all=calItems(addDays(date,-1),addDays(date,1)).filter(i=>i.st!=='skipped'&&!(i.plan&&i.plan.id===x.id)), hard=i=>i.plan?!!(i.plan.kind==='race'||i.plan.sport!=='gym'&&calHard(i.plan)!=='easy'):calFactSize(i.fact).min>=FUEL.END_HARD;
  const here=all.filter(i=>i.date===date), same=here.filter(i=>i.plan&&i.plan.sport===x.sport);
  if(here.some(i=>i.fact))return null;
  let swap=null;
  if(same.length){
    const p=stpOn(x.sport), s=p&&same.length===1?stpSwaps(p,x).find(r=>r.x.id===same[0].plan.id&&!r.clash):null; if(!s)return null;
    swap=s.x.id;
  }
  else if(typeof wkoBusy==='function'&&wkoBusy(x.sport,date,date)[date])return null;
  return all.some(i=>!(i.plan&&i.plan.id===swap)&&hard(i))?null:{swap:swap};
}
function wxBetter(x){
  if(!x||x.fact||x.skip||x.kind==='race'||WX_SPORTS.indexOf(x.sport)<0||x.date<today()||calLink(x.date).by[x.id]&&calLink(x.date).by[x.id].fact||!wxLong(x))return null;
  const min=calPlan(x).min, cur=wxFor(x.sport,x.date,min); if(!cur)return null;
  const need=cur.haz.length?WX.BETTER_HAZ:WX.BETTER, was=cur.kind==='hours'?cur.cost:cur.haz.length?null:cur.cost, ws=weekStart(x.date), out=[];
  if(was!=null&&was<need)return null;
  for(let i=0;i<7;i++){
    const d=addDays(ws,i); if(d===x.date||d<today())continue;
    const w=wxFor(x.sport,d,min); if(!w||w.cost==null||w.kind==='day'&&w.haz.length)continue;
    if(was!=null&&was-w.cost<need)continue;
    const ok=wxMayMove(x,d);if(ok)out.push({date:d,swap:ok.swap,cur:cur,day:w});
  }
  return out.sort((a,b)=>a.day.cost-b.day.cost||(a.date<b.date?-1:1))[0]||null;
}
