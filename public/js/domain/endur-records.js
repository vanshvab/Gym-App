/* OVERHUMAN — the best power of a rider, and the curve through it
   Layer rule: files under domain/ never touch the DOM. Drawn by ui/screen-curve.js.

   A ride read from a file carries `best`: {seconds: the highest average watts held that long} (domain/import-rides.js).
   Only those measured bests are shown. No model fills the lengths nobody rode, and nothing here is stored: a ride
   deleted or corrected is gone from the curve the next time it is asked for.
   An e-bike's watts are the motor's too, so those rides are left out. */
const PWR_SPORT=a=>!!a&&actSport(a.type)==='bike'&&!loadEbike(a);
const pwrRides=()=>stMemo('pwrRides',[],function(){
  const seen={}, once=a=>{const k=a.ext?'e:'+a.ext:a.t?'t:'+a.date+a.t+a.type:'i:'+a.id;return seen[k]?false:seen[k]=true};   // a record stored twice is one ride, as in calDone
  return acts().filter(a=>PWR_SPORT(a)&&a.date&&pwrHas(a.best)&&once(a)).sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:(x.t||'')<(y.t||'')?-1:(x.t||'')>(y.t||'')?1:0);
});
const pwrHas=o=>!!o&&typeof o==='object'&&Object.keys(o).some(k=>+k>0&&+o[k]>0);
function pwrCurveOf(rides){
  const top={};
  rides.forEach(a=>Object.keys(a.best).forEach(function(k){
    const s=+k, w=+a.best[k]; if(!(s>0)||!(w>0)||(top[s]&&top[s].w>=w))return;      // the same watts again: the first time stands
    const kg=bwOn(a.date);
    top[s]={s:s,w:w,wkg:kg>0?w/kg:null,id:a.id,date:a.date,dev:a.dev||''};
  }));
  return Object.keys(top).map(Number).sort((a,b)=>a-b).map(s=>top[s]);
}
/* The curve of the days from…to, both included: [{s, w, wkg, id, date, dev}], shortest first; [] with no such ride.
   wkg by the weigh-in nearest that ride, null when there is none. */
const pwrCurve=(from,to)=>pwrCurveOf(pwrRides().filter(a=>a.date>=from&&a.date<=to));
/* Two spans side by side: [{s, a, b, d}], d — by how much of itself a is over b (0.05 is 5 %), null where one has none. */
function pwrCompare(a,b){
  const by={};
  a.forEach(x=>{by[x.s]={s:x.s,a:x,b:null,d:null}});
  b.forEach(x=>{const o=by[x.s]||(by[x.s]={s:x.s,a:null,b:null,d:null});o.b=x;if(o.a)o.d=o.a.w/x.w-1});
  return Object.keys(by).map(Number).sort((x,y)=>x-y).map(s=>by[s]);
}
/* What this ride beat: [{s, w, was, date, meter}] over every ride before it. The first ride with power beats nothing —
   there was nothing to beat — and neither does a length never ridden before. meter: true when the old best was read by
   another device, so the jump may be the device and not the legs. */
function pwrNew(id){
  const all=pwrRides(), i=all.findIndex(a=>a.id===id); if(i<1)return[];
  const now=all[i], was={}; pwrCurveOf(all.slice(0,i)).forEach(x=>{was[x.s]=x});
  return Object.keys(now.best).map(Number).sort((a,b)=>a-b).filter(s=>was[s]&&+now.best[s]>was[s].w)
    .map(s=>({s:s,w:+now.best[s],was:was[s].w,date:was[s].date,meter:!!now.dev&&!!was[s].dev&&now.dev!==was[s].dev}));
}

/* ---------- the fastest times of a runner and a swimmer ----------
   A run or a swim carries `fast`: {metres: the fewest seconds over that distance}, the fastest stretch inside it, counted
   from the file's own seconds when it was read (domain/import-rides.js, rideFast); a session of its own of that distance
   (within FAST_NEAR of it) counts with its whole time, so a record a watch sent with no trace still stands as what it was.
   Nothing is estimated: a distance nobody covered has no time, and nothing here is stored.
   The distances and FAST_NEAR are domain/import-rides.js's, which counts them off a file. */
const fastList=sp=>sp==='run'?RUN_FAST:sp==='swim'?SWIM_FAST:[];
const FAST_SPORT=(a,sp)=>!!a&&(sp==='run'?a.type==='run':sp==='swim'?a.type==='swim':false);
/* {metres: {sec, how}} of one session: 'trace' from its seconds, 'whole' from its own length and time. */
function fastOf(a,sp){
  const out={}, l=fastList(sp), f=a.fast&&typeof a.fast==='object'?a.fast:{};
  l.forEach(function(m){const s=+f[m];if(s>0)out[m]={sec:s,how:'trace'}});
  const km=+a.dist, sec=(+a.dur)*60;
  if(km>0&&sec>0)l.forEach(function(m){if(Math.abs(km*1000-m)<=m*FAST_NEAR&&!(out[m]&&out[m].sec<=sec))out[m]={sec:Math.round(sec),how:'whole'}});
  return out;
}
const fastActs=sp=>stMemo('fastActs',[sp],function(){
  const seen={}, once=a=>{const k=a.ext?'e:'+a.ext:a.t?'t:'+a.date+a.t+a.type:'i:'+a.id;return seen[k]?false:seen[k]=true};
  return acts().filter(a=>FAST_SPORT(a,sp)&&a.date&&Object.keys(fastOf(a,sp)).length&&once(a))
    .sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:(x.t||'')<(y.t||'')?-1:(x.t||'')>(y.t||'')?1:0);
});
function fastBestOf(l,sp){
  const top={};
  l.forEach(a=>{const o=fastOf(a,sp);Object.keys(o).forEach(function(k){const m=+k,x=o[k];if(top[m]&&top[m].sec<=x.sec)return;top[m]={m:m,sec:x.sec,how:x.how,id:a.id,date:a.date}})});
  return fastList(sp).filter(m=>top[m]).map(m=>top[m]);
}
/* The best of the days from…to, both included: [{m, sec, how, id, date}], shortest first; [] with none. */
const fastBest=(sp,from,to)=>fastBestOf(fastActs(sp).filter(a=>a.date>=from&&a.date<=to),sp);
/* What this session beat: [{m, sec, was, date}] over every session before it; the first one beats nothing. */
function fastNew(id){
  const a=acts().find(x=>x.id===id), sp=a&&(FAST_SPORT(a,'run')?'run':FAST_SPORT(a,'swim')?'swim':null); if(!sp)return[];
  const all=fastActs(sp), i=all.findIndex(x=>x.id===id); if(i<1)return[];
  const was={}; fastBestOf(all.slice(0,i),sp).forEach(x=>{was[x.m]=x});
  const now=fastOf(all[i],sp);
  return Object.keys(now).map(Number).sort((p,q)=>p-q).filter(m=>was[m]&&now[m].sec<was[m].sec).map(m=>({m:m,sec:now[m].sec,was:was[m].sec,date:was[m].date}));
}
/* The seasons: one calendar year each, newest first, [{y, best}] — only years with something in them. For the bike the
   best watts (pwrCurve), for a run or a swim the fastest times. */
function fastSeasons(sp){
  const l=sp==='bike'?pwrRides():fastActs(sp), ys={};
  l.forEach(a=>{ys[a.date.slice(0,4)]=1});
  return Object.keys(ys).sort().reverse().map(y=>({y:y,best:sp==='bike'?pwrCurve(y+'-01-01',y+'-12-31'):fastBest(sp,y+'-01-01',y+'-12-31')}));
}
