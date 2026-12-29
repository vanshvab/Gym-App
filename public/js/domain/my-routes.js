/* OVERHUMAN — My routes: the tracks of My map as routes of one's own (Ivan, 29 Dec: «запам'ятовувати маршрути всі
   найдовші, найкоротші, найцікавіші … статистика … рік чи місяць … скільки відсотків нової території міста …
   гейміфікація … як робиться Strava»)

   The tracks are the ones My map keeps on this phone (data/map-store.js): run, ride and hike, from a file or recorded in the
   app from Start to Finish. What a track opened in a place is what domain/explored.js counted for it, new on its day.
   The interesting one is the one that opened most (Streets, CityStrides: new streets are the score). A climb is the
   workout's own height gain, when the workout says one.

   Numbers in, numbers out: no DOM, no network, no storage. */
const MYR_SHORT=1000;              /* @source S651 — m: under this a track is a walk to the car, not "the shortest route" */
const MYR_HIDE=200;                /* @source S652 — m cut off at each end of a route that is shared, so home is not on it */
const MYR_MARKS=[10,25,50,75,100]; /* @source S653 — the marks of a place, per cent of its streets */

/* Metres of a line of {lat, lon} */
function myrLen(pts){let m=0;for(let i=1;i<pts.length;i++)m+=locKm(pts[i-1].lat,pts[i-1].lon,pts[i].lat,pts[i].lon)*1000;return m}

/* One row per workout: {id, ids, k, at, m, up, newM, newN}. tracks [{id, k, at, pts}]; acts: the workouts (for the climb,
   and to know which tracks are one workout); gain: {id: {m, n}} of the place (K.gain).
   A run the phone recorded and the watch's file of the same run are one workout with two tracks (the phone's ext and the
   file's among its srcs). It counts once: the line of the device made for it, as the workout's own distance and the map take
   it (domain/act-merge.js actTake), so not the phone's while there is another; what either opened is added up, since each
   counted only what the other had not. ids holds every track of it, so deleting the route deletes them all. */
function myrRows(tracks,acts,gain){
  const up={},of={},phone={};
  (acts||[]).forEach(function(a,i){if(!a)return;const x=[a.ext].concat((a.srcs||[]).map(s=>s&&s.ext)).filter(Boolean),e=+a.elev;
    x.forEach(id=>{if(of[id]==null)of[id]=i;if(e>0)up[id]=e});
    if(a.ext&&a.source==='file'&&(a.phone===1||a.dev==='Bluetooth'))phone[a.ext]=1});
  const one=function(t){const g=(gain||{})[t.id]||{};return{id:t.id,k:t.k,at:String(t.at||''),m:myrLen(t.pts||[]),up:up[t.id]||0,newM:g.m||0,newN:g.n||0}};
  const by={},out=[];
  tracks.forEach(function(t){const r=one(t),w=of[t.id]!=null?'a'+of[t.id]:'t'+t.id;if(!by[w]){by[w]=[];out.push(by[w])}by[w].push(r)});
  const own=r=>{const a=(acts||[])[of[r.id]];return a&&a.ext===r.id};
  return out.map(function(g){
    const keep=g.slice().sort((a,b)=>(phone[a.id]?1:0)-(phone[b.id]?1:0)||(own(b)?1:0)-(own(a)?1:0)||b.m-a.m)[0];
    return Object.assign({},keep,{ids:g.map(r=>r.id),newM:g.reduce((s,r)=>s+r.newM,0),newN:g.reduce((s,r)=>s+r.newN,0)});
  });
}
/* The best four, each a row or null: the longest, the one that opened most, the biggest climb, the shortest of MYR_SHORT m
   or more. A tie goes to the earlier one: it got there first. */
function myrBest(rows){
  const pick=(f,ok,low)=>rows.filter(ok).reduce((b,r)=>!b||(low?f(r)<f(b):f(r)>f(b))||(f(r)===f(b)&&r.at<b.at)?r:b,null);
  return{long:pick(r=>r.m,r=>r.m>0),most:pick(r=>r.newN,r=>r.newN>0),climb:pick(r=>r.up,r=>r.up>0),short:pick(r=>r.m,r=>r.m>=MYR_SHORT,true)};
}
/* A month ('2026-12') or a year ('2026'): how many routes, how far, what was new, and the share of the place it added. */
function myrPeriod(rows,p,all){
  const in_=rows.filter(r=>r.at.slice(0,p.length)===p), newM=in_.reduce((s,r)=>s+r.newM,0);
  return{n:in_.length,m:in_.reduce((s,r)=>s+r.m,0),newN:in_.reduce((s,r)=>s+r.newN,0),newM:newM,add:all?newM/all:0};
}
/* When each mark of a place was reached: [{p, at}] with at '' for one still ahead. What a track opened adds up oldest first,
   so the day a mark was passed is the day of the track that took the sum over it. */
function myrMarks(rows,all){
  const by=rows.filter(r=>r.newM>0).slice().sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0); let m=0,i=0;
  return MYR_MARKS.map(function(p){
    const need=p/100*all; while(i<by.length&&m<need){m+=by[i].newM;i++}
    return{p:p,at:all&&m>=need&&i?by[i-1].at.slice(0,10):''};
  });
}
/* A line with MYR_HIDE metres taken off each end, for a route that leaves the phone. A route under twice that keeps nothing. */
function myrCut(pts,m){
  const cut=m==null?MYR_HIDE:m; if(myrLen(pts)<=2*cut)return[];
  const one=function(list){let d=0;for(let i=1;i<list.length;i++){const s=locKm(list[i-1].lat,list[i-1].lon,list[i].lat,list[i].lon)*1000;
    if(d+s>=cut){const f=(cut-d)/s,a=list[i-1],b=list[i];return[{lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f}].concat(list.slice(i))}d+=s}return[]};
  return one(one(pts).reverse()).reverse();
}
/* The line in a box of w by h with pad round it, north up, the same scale both ways → 'M x y L x y …' */
function myrShape(pts,w,h,pad){
  if(pts.length<2)return'';
  const lat=pts.reduce((s,p)=>s+p.lat,0)/pts.length, kx=Math.cos(lat*Math.PI/180);
  const X=pts.map(p=>p.lon*kx),Y=pts.map(p=>-p.lat), x0=Math.min.apply(null,X),x1=Math.max.apply(null,X),y0=Math.min.apply(null,Y),y1=Math.max.apply(null,Y);
  const s=Math.min((w-2*pad)/((x1-x0)||1e-9),(h-2*pad)/((y1-y0)||1e-9)), ox=(w-(x1-x0)*s)/2, oy=(h-(y1-y0)*s)/2;
  return X.map((x,i)=>(i?'L':'M')+((x-x0)*s+ox).toFixed(1)+' '+((Y[i]-y0)*s+oy).toFixed(1)).join(' ');
}
