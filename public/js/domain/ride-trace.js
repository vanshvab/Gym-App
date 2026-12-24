/* OVERHUMAN — the second-by-second record of a ride, for its chart
   In: one leg as domain/fit.js or domain/import-tracks.js read it. Out: a small
   record of numbers that stays on this phone (data/ride-traces.js), never in the
   state: Ivan, 23 Dec, phone only at first. What every device needs — totals,
   laps, best watts — is in the activity itself (domain/import-rides.js).

   A second with nothing recorded is a hole, never a zero: 0 W is coasting, and a
   hole is a pause or a lost sensor. The two kinds of hole are counted apart, so
   the screen can say which it was. Pure: no DOM, no storage. */

const TRACE_MAX=3600;      /* @source S289 — values kept of one ride; a longer one keeps averages of 2, 3 … seconds */
const TRACE_SPAN=172800;   /* @source S289 — seconds; readings further apart than two days are a broken clock, not a ride */
const TRACE_POINTS=150;    /* @source S289 — points of a line on a phone's width */

/* -> null, or {v, step, hr, pw, at, stop, noHr, noPw, hist}
   hr, pw   averages of every `step` seconds from the first reading, −1 where there is none; absent when never recorded
   at       seconds from the first reading to the start of each lap
   stop     seconds between readings further apart than RIDE_GAP: a pause, or nothing was recorded at all
   noHr, noPw  seconds that were recorded without this one reading
   hist     seconds at each whole watt, for the time in zones, counted before any averaging */
function rideTrace(l){
  const recs=(l&&l.recs||[]).filter(r=>r.t!=null&&isFinite(r.t)); if(recs.length<2)return null;
  const t0=recs[0].t, span=Math.round(recs[recs.length-1].t-t0);
  if(!(span>0)||span>TRACE_SPAN)return null;
  const step=Math.ceil(span/TRACE_MAX), n=Math.ceil(span/step), sum={hr:new Float64Array(n),pw:new Float64Array(n)}, cnt={hr:new Uint16Array(n),pw:new Uint16Array(n)};
  const val={hr:r=>r.hr>0?r.hr:null,pw:r=>r.pw!=null&&isFinite(r.pw)&&r.pw>=0?r.pw:null}, miss={hr:0,pw:0}, any={hr:false,pw:false}, hist=[];
  let stop=0, last=t0;
  for(let i=1;i<recs.length;i++){
    const dt=Math.round(recs[i].t-last); if(!(dt>0))continue;
    const from=Math.round(last-t0); last=recs[i].t;
    if(dt>RIDE_GAP){stop+=dt;continue}
    ['hr','pw'].forEach(k=>{
      const v=val[k](recs[i]); if(v==null){miss[k]+=dt;return}
      any[k]=any[k]||v>0;
      for(let s=0;s<dt;s++){const b=Math.min(n-1,Math.floor((from+s)/step));sum[k][b]+=v;cnt[k][b]++}
      if(k==='pw'){const w=Math.round(v);hist[w]=(hist[w]||0)+dt}
    });
  }
  if(!any.hr&&!any.pw)return null;
  const out={v:1,step:step,stop:stop}, col=k=>Int16Array.from({length:n},(_,i)=>cnt[k][i]?Math.round(sum[k][i]/cnt[k][i]):-1);
  if(any.hr){out.hr=col('hr');out.noHr=miss.hr}
  if(any.pw){out.pw=col('pw');out.noPw=miss.pw;out.hist=Uint32Array.from({length:hist.length},(_,i)=>hist[i]||0)}
  const at=(l.laps||[]).filter(x=>x.s>0).slice(0,RIDE_LAPS).map(x=>x.at==null?null:Math.round(x.at-t0));
  if(at.length>1&&at.every(x=>x!=null))out.at=at;
  return out;
}
/* A line for the chart: [{t, v}] by equal pieces of time, v null in a hole. */
function traceLine(tr,k){
  const a=tr&&tr[k]; if(!a)return[];
  const m=Math.max(1,Math.ceil(a.length/TRACE_POINTS)), out=[];
  for(let i=0;i<a.length;i+=m){
    let s=0,c=0; for(let j=i;j<Math.min(a.length,i+m);j++)if(a[j]>=0){s+=a[j];c++}
    out.push({t:i*tr.step,v:c?s/c:null});
  }
  return out;
}
const traceSpan=tr=>((tr.pw||tr.hr||[]).length)*tr.step;
const tracePoint=tr=>Math.max(1,Math.ceil(((tr.pw||tr.hr||[]).length)/TRACE_POINTS))*tr.step;      // seconds one point stands for
/* Seconds in each of the five power zones of a threshold. */
function tracePowerZones(tr,thr){
  if(!tr||!tr.hist||!(thr>0))return null;
  const z=[0,0,0,0,0]; tr.hist.forEach((s,w)=>{if(s)z[zoneOf('power',w/thr)-1]+=s}); return z;
}
