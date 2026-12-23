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
