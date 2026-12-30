/* OVERHUMAN — a live Bluetooth session, and a trainer driven by a workout
   Layer rule: files under domain/ and core/ never touch the DOM.

   Readings arrive as {t (ms), hr, w, rpm} from the parsers in domain/ble.js,
   at whatever rate the sensors send them. Here they become one value per
   second of moving time — each second carries the reading at its end:
     · a pause (bleSessPause / Resume) is neither time nor readings;
     · a gap of more than BLE_GAP seconds (a strap or trainer lost, then
       found again) is time, with no readings in it — the ride went on, we
       just do not know how hard;
     · a field that is not a number is left out of that second.
   From the seconds: averages and maxima, time in heart-rate zones (percent
   of max: < 60 · 60–70 · 70–80 · 80–90 · ≥ 90, the watch's five zones whose
   mid-points B1's loadZones uses), the weighted power of spec 2.1 (30-s
   rolling mean, mean of 4th powers, 4th root), and an activity record in
   the app's own shape. Its load is then B1's loadOfAct, like any other.

   The trainer side turns a workout (domain/workout-build.js) into a list of
   timed steps with watts for the day, and sends a command only when the
   step changes, or again after the trainer was lost and found.
   The session lives in memory while it runs; only the finished activity is
   kept, through the same path as any other activity.                     */

const BLE_GAP=5;          /* seconds without a reading before it counts as a gap */

function bleSessNew(sport,t0){
  return{sport:sport,t0:t0,secs:[],last:null,pausedMs:0,pauseAt:null,gaps:0};
}
const bleNum=x=>typeof x==='number'&&isFinite(x)?x:null;
function bleSessAdd(s,r){
  if(!s||!r||s.pauseAt!=null||!isFinite(r.t))return s;
  const sec=Math.floor((r.t-s.t0-s.pausedMs)/1000);
  if(sec<0)return s;
  if(s.last==null){s.last=sec;return s}
  if(sec<=s.last)return s;
  const v={hr:bleNum(r.hr),w:bleNum(r.w),rpm:bleNum(r.rpm)}, gap=sec-s.last>BLE_GAP;
  if(gap)s.gaps++;
  for(let k=s.last+1;k<=sec;k++)s.secs[k-1]=gap?null:v;
  s.last=sec;
  return s;
}
function bleSessPause(s,t){if(s&&s.pauseAt==null)s.pauseAt=t;return s}
function bleSessResume(s,t){if(s&&s.pauseAt!=null){s.pausedMs+=Math.max(0,t-s.pauseAt);s.pauseAt=null}return s}

function bleZoneMax(hr,max){const p=hr/max;return p<0.6?1:p<0.7?2:p<0.8?3:p<0.9?4:5}
/* the 30-s rolling mean, then the 4th root of the mean of its 4th powers */
function bleNp(ws){
  if(ws.length<30)return null;
  let run=0, acc=0, n=0;
  for(let i=0;i<ws.length;i++){
    run+=ws[i]; if(i>=30)run-=ws[i-30];
    if(i>=29){acc+=Math.pow(run/30,4);n++}
  }
  return Math.pow(acc/n,0.25);
}
/* {sec, hr, hrMax, w, wMax, rpm, np, zones, paused, gaps}; P = {max} */
function bleSessSum(s,P){
  const col=k=>s.secs.filter(Boolean).map(x=>x[k]).filter(v=>v!=null);
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null, top=a=>a.length?Math.max.apply(null,a):null;
  const hr=col('hr'), w=col('w'), rpm=col('rpm'), zones=[0,0,0,0,0];
  if(P&&P.max>0)hr.forEach(h=>{zones[bleZoneMax(h,P.max)-1]++});
  return{sec:s.secs.length,hr:mean(hr),hrMax:top(hr),w:mean(w),wMax:top(w),rpm:mean(rpm),np:bleNp(w),
    zones:zones,paused:Math.round(s.pausedMs/1000),gaps:s.gaps};
}
const blePad=n=>(n<10?'0':'')+n;
/* The finished session as an activity record; null under a minute. */
function bleSessAct(s,P){
  const d=new Date(s.t0), date=d.getFullYear()+'-'+blePad(d.getMonth()+1)+'-'+blePad(d.getDate());
  if(!P)P={max:hrOn(date).max};
  const r=bleSessSum(s,P);
  if(r.sec<60)return null;
  const a={id:uid(),type:s.sport,date:date,t:blePad(d.getHours())+':'+blePad(d.getMinutes()),
    dur:Math.round(r.sec/6)/10,source:'ble',ext:'ble:'+s.t0};
  const put=(k,v)=>{if(v!=null)a[k]=Math.round(v)};
  put('hr',r.hr); put('hrMax',r.hrMax); put('pw',r.w); put('np',r.np); put('cad',r.rpm);
  if(r.zones.some(z=>z>0))a.zones=r.zones;
  return a;
}

/* ---------- the trainer, step by step ---------- */
/* [{k, sec, w}] for the date: w is the step's mid-point in watts, null for
   a step with no power target (ridden free, resistance 0) or no threshold; watts typed
   without one are held as they are.
   A ramp has w where it starts and `to` where it ends; a step until the Lap
   button has lap and no sec. Cadence is the rider's own, no trainer holds it. */
function bleCtlPlan(w,date){
  return stwFlat(w&&w.steps).map(function(x){
    const sec=x.dur.t==='time'?x.dur.v:null;
    const ftp=x.tgt&&x.tgt.m==='power'?stwThr(x.tgt,date):null, e=ftp>0?stwEnds(x.tgt).map(p=>Math.round(ftp*p/100)):null;
    return Object.assign({k:x.k,sec:sec,w:e?e[0]:null},e&&e[1]!==e[0]?{to:e[1]}:{},x.dur.t==='lap'?{lap:true}:{});
  });
}
/* {i, left, w} at `el` seconds of riding, null once the plan is over.
   A step without a time (a distance on the bike) cannot be timed here and
   is passed over; one until the Lap button is held (left: null) until
   ends[i] says how long it took (bleCtlLap). */
function bleCtlAt(plan,el,ends){
  let cum=0;
  for(let i=0;i<plan.length;i++){
    const p=plan[i], sec=p.lap?(ends||{})[i]:p.sec;
    if(p.lap&&sec==null)return{i:i,left:null,w:p.w};
    if(!(sec>0))continue;
    if(el<cum+sec)return{i:i,left:cum+sec-el,w:p.to!=null&&p.w!=null?Math.round(p.w+(p.to-p.w)*(el-cum)/sec):p.w};
    cum+=sec;
  }
  return null;
}
function bleCtlNew(plan,t0){return{plan:plan,t0:t0,ends:{},pausedMs:0,pauseAt:null,sent:-1,lost:false,done:false}}
function bleCtlPause(c,t){if(c.pauseAt==null)c.pauseAt=t;return c}
function bleCtlResume(c,t){if(c.pauseAt!=null){c.pausedMs+=Math.max(0,t-c.pauseAt);c.pauseAt=null}return c}
function bleCtlLost(c){c.lost=true;return c}
/* The Lap button: a step that waits for it ends now. */
function bleCtlLap(c,t){
  const el=((c.pauseAt!=null?c.pauseAt:t)-c.t0-c.pausedMs)/1000, at=bleCtlAt(c.plan,el,c.ends);
  if(at&&c.plan[at.i].lap){let cum=0;for(let i=0;i<at.i;i++)cum+=(c.plan[i].lap?c.ends[i]:c.plan[i].sec)||0;c.ends[at.i]=Math.max(0,el-cum)}
  return c;
}
/* The bytes to write to the control point now, or null when nothing changed. */
function bleCtlTick(c,t){
  if(c.done||c.pauseAt!=null)return null;
  const at=bleCtlAt(c.plan,(t-c.t0-c.pausedMs)/1000,c.ends);
  if(!at){c.done=true;return null}
  if(at.i===c.sent&&at.w===c.w&&!c.lost)return null;
  c.sent=at.i; c.w=at.w; c.lost=false;
  return at.w!=null?bleCmd('power',at.w):bleCmd('resistance',0);
}
