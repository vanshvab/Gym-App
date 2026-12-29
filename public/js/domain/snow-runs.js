/* OVERHUMAN — a day on snow: the runs down, the lifts up, and the line of the day (Ivan, 28 Dec: «воно автоматично має все
   заповнюватись з гарміна чи інших браслетів та годинників»).

   One record for every source. A watch's file, a file of another app, the phone's own GPS and what Garmin pushes all come to
   the same fields of the activity, and what one source lacks another fills (domain/act-merge.js):
     down         metres descended
     vmax         the highest speed, km/h
     runs         [{at: seconds from the start of the day, s: seconds, down: m, v: km/h, h: height of the top}]; [] = looked for, none there
     runsN        how many there were, when more than the record keeps
     rideT liftT  seconds on the runs and going up; own climb of a tour is no lift and has no liftT
     prof         the line of the day, {at: second it begins, st: seconds a point, h: [metres or null]}; heights only, never a place
   What a source does not know is not there: no zeros, nothing worked out from the climb.

   snowRuns finds the runs in heights and speeds alone. Going up is told from going down by the height, so a lift, a drag lift
   and a watch that sleeps on the lift all read the same. Nobody has published how such apps draw the line, so the four numbers
   are ours. Pure: no DOM, no storage. */

/* TURN: metres the height must change by before the way has turned; less is a dip, a bump or the noise of the height. EDGE: metres
   from the top and from the bottom where a run begins and ends, so waiting there is not riding. SMOOTH: seconds the height is
   averaged over. FAST: the least seconds a speed worked out from the way is measured over. TOP: a speed over this many km/h is a
   jump of the signal. GAP: seconds without a reading that are not averaged across. MAX: runs kept in a record. LINE: points of the line. */
const SNOW={TURN:30,EDGE:3,SMOOTH:10,FAST:5,TOP:130,GAP:30,MAX:80,LINE:180};      // @source S580
const SNOW_KEYS=['down','vmax','runs','runsN','rideT','liftT','prof'];

/* Downhill skiing and snowboarding, by the watch's own word; cross-country is another sport, a tour is snow whose climb is one's own. */
const snowKey=k=>/resort_|resort$|alpine_ski|downhill_ski|snowboard|backcountry(_ski|$)/.test(String(k||'').toLowerCase())&&!/cross_country/.test(String(k));
const snowTour=k=>/backcountry/.test(String(k||'').toLowerCase());
const snowIs=a=>!!a&&(a.type==='snowboard'||snowKey(a.gtype));

/* recs [{t: s, alt: m, v: km/h of the device, km: way so far}], in order. tour: going up is one's own climb.
   -> null with no heights, else {runs, down, vmax, rideT, liftT, prof, now}. now: what goes on at the last reading,
   {k: 'run' | 'lift' | '', at, s, down, v} — down counted so far. */
function snowRuns(recs,tour){
  const p=(recs||[]).filter(r=>r&&r.t!=null&&isFinite(r.t)&&r.alt!=null&&isFinite(r.alt)), n=p.length; if(n<2)return null;
  const h=snowSmooth(p), v=snowSpeeds(p), t0=p[0].t, turns=[];
  /* a high or a low stands once the height has moved TURN metres away from it */
  let hi=0, lo=0, dir=0;
  for(let i=1;i<n;i++){
    if(h[i]>h[hi])hi=i; if(h[i]<h[lo])lo=i;
    if(dir>=0&&h[hi]-h[i]>=SNOW.TURN){turns.push(hi);dir=-1;lo=i}
    else if(dir<=0&&h[i]-h[lo]>=SNOW.TURN){turns.push(lo);dir=1;hi=i}
  }
  if(dir)turns.push(dir<0?lo:hi);
  const runs=[], out={runs:runs,down:0,rideT:0,liftT:0,vmax:null,prof:snowLine(p,h),now:{k:'',at:p[n-1].t-t0,s:0,down:0,v:null}}, top=(a,b)=>{let x=null;for(let i=a;i<=b;i++)if(v[i]!=null&&!(x>=v[i]))x=v[i];return x};
  for(let k=1;k<turns.length;k++){
    const a=turns[k-1], b=turns[k], d=h[a]-h[b], one=Math.sign(d); let i=a, j=b;
    for(let x=a;x<=b;x++)if((h[a]-h[x])*one<=SNOW.EDGE)i=x;                        // the last moment at the top (of a lift: at the bottom)
    for(let x=b;x>=i;x--)if((h[x]-h[b])*one<=SNOW.EDGE)j=x;                        // the first at the other end
    const s=p[j].t-p[i].t, x={at:Math.round(p[i].t-t0),s:Math.round(s),down:Math.round(d),v:d>0?top(i,j):null,h:Math.round(h[a])}, last=k===turns.length-1;
    if(d>0){runs.push(x);out.down+=d;out.rideT+=s}else if(!tour)out.liftT+=s;
    /* still at it, or standing at its end */
    if(last)out.now=Object.assign({},x,{k:d>0?'run':'lift',end:Math.abs(h[n-1]-h[b])<=SNOW.EDGE&&p[n-1].t-p[j].t>=SNOW.GAP});
  }
  out.down=Math.round(out.down); out.rideT=Math.round(out.rideT); out.liftT=Math.round(out.liftT);
  out.vmax=runs.reduce((m,r)=>r.v!=null&&!(m>=r.v)?r.v:m,null);
  return out;
}
/* The mean height of the seconds round each reading, never across a hole. */
function snowSmooth(p){
  const n=p.length, out=new Array(n), w=SNOW.SMOOTH/2; let a=0, b=0, sum=0;
  const edge=new Array(n).fill(0); for(let i=1;i<n;i++)edge[i]=p[i].t-p[i-1].t>SNOW.GAP?i:edge[i-1];
  for(let i=0;i<n;i++){
    while(b<n&&p[b].t<=p[i].t+w&&(b<=i||edge[b]===edge[i])){sum+=p[b].alt;b++}
    while(a<i&&(p[a].t<p[i].t-w||a<edge[i])){sum-=p[a].alt;a++}
    out[i]=sum/(b-a);
  }
  return out;
}
/* km/h at each reading: the device's own, else the way made over FAST seconds. */
function snowSpeeds(p){
  const own=p.some(r=>r.v!=null&&r.v>0), one=x=>x!=null&&isFinite(x)&&x>=0&&x<=SNOW.TOP?Math.round(x*10)/10:null; let a=0;
  return p.map((r,i)=>{
    if(own)return one(r.v);
    if(i&&r.t-p[i-1].t>SNOW.GAP)a=i;
    while(a<i&&r.t-p[a+1].t>=SNOW.FAST)a++;
    const s=r.t-p[a].t; return s>=SNOW.FAST&&r.km!=null&&p[a].km!=null?one((r.km-p[a].km)/s*3600):null;
  });
}
function snowLine(p,h){
  const n=p.length, span=p[n-1].t-p[0].t, st=Math.max(1,Math.ceil(span/SNOW.LINE)), l=new Array(Math.floor(span/st)+1).fill(null);
  for(let i=0;i<n;i++)l[Math.floor((p[i].t-p[0].t)/st)]=Math.round(h[i]);
  return{at:0,st:st,h:l};
}
/* What a leg of a file (domain/fit.js, domain/import-tracks.js) says of the day, in the record's fields. The device's own totals
   and its own runs go first; what it does not say comes from its heights. A run the watch wrote carries its own figures. */
function snowOf(l){
  const recs=(l&&l.recs||[]).filter(r=>r.t!=null), tour=snowTour(l.key), x=snowRuns(recs,tour), f={}, put=(k,v,d)=>{const m=Math.pow(10,d||0),y=v!=null&&isFinite(v)?Math.round(v*m)/m:0;if(y>0)f[k]=y};
  const own=(l.splits||[]).filter(s=>s.k==='run'&&s.at!=null&&s.s>0), lift=(l.splits||[]).filter(s=>s.k==='lift'&&s.s>0);
  const runs=own.length?own.map(s=>{const p=recs.find(y=>y.alt!=null&&y.t>=s.at);return{at:Math.max(0,Math.round(s.at-l.start)),s:Math.round(s.s),down:Math.round(s.down||0),v:s.v>0?Math.round(s.v*10)/10:null,h:p?Math.round(p.alt):null}}):x?x.runs.map(r=>Object.assign({},r,{at:Math.max(0,r.at+Math.round(recs.find(y=>y.alt!=null).t-l.start))})):null;
  const sum=k=>runs.reduce((s,r)=>s+(r[k]||0),0);
  put('down',l.down>0?l.down:runs?sum('down'):null); put('vmax',l.vmax>0?l.vmax:runs&&runs.length?Math.max(...runs.map(r=>r.v||0)):null,1);
  if(runs){
    f.runs=runs.slice(0,SNOW.MAX).map(r=>{const y={at:r.at,s:r.s,down:r.down};if(r.v!=null)y.v=r.v;if(r.h!=null)y.h=r.h;return y});
    if(runs.length>SNOW.MAX)f.runsN=runs.length;
    put('rideT',sum('s')); if(!tour)put('liftT',lift.length?lift.reduce((s,y)=>s+y.s,0):x?x.liftT:null);
  }
  if(x&&x.prof.h.length>2)f.prof=Object.assign({},x.prof,{at:Math.max(0,Math.round(recs.find(r=>r.alt!=null).t-l.start))});
  return f;
}

/* ---------- reading it ---------- */
const snowN=a=>Array.isArray(a&&a.runs)&&a.runs.length?a.runsN||a.runs.length:0;
/* Days of a season in order, one row a day: two halves of one day, or a day with a break, are one day. null: the record does not say. */
function snowDays(list){
  const by={}, add=(o,k,v)=>{if(v>0)o[k]=(o[k]||0)+v};
  (list||[]).filter(a=>a&&a.date).forEach(a=>{
    const o=by[a.date]||(by[a.date]={date:a.date,down:null,vmax:null,n:null,rideT:null});
    add(o,'down',+a.down); add(o,'n',snowN(a)); add(o,'rideT',+a.rideT); if(a.vmax>0&&!(o.vmax>=a.vmax))o.vmax=+a.vmax;
  });
  return Object.keys(by).sort().map(d=>by[d]);
}
/* {down, n, vmax, rideT: over the season or null, dDown, dRuns, dMax: on how many of its days each is known, best: the day of the
   most metres, most: the day of the most runs, days}. */
function snowSeason(list){
  const l=snowDays(list), has=k=>l.filter(d=>d[k]>0), sum=k=>has(k).length?has(k).reduce((s,d)=>s+d[k],0):null, top=k=>has(k).reduce((m,d)=>!m||d[k]>m[k]?d:m,null);
  return{days:l,nDays:l.length,down:sum('down'),n:sum('n'),rideT:sum('rideT'),vmax:(top('vmax')||{}).vmax||null,dDown:has('down').length,dRuns:has('n').length,dMax:has('vmax').length,best:top('down'),most:top('n'),fast:top('vmax')};
}

/* ---------- the phone's own recording ---------- */
/* The seconds of a running session (domain/trainer.js) as readings; asked again at every draw, worked out once for each new second. */
let SNOWMEMO={k:'',x:null};
function snowLive(rows,tour){
  const l=rows&&rows.length, k=l?l+'|'+rows[0][0]+'|'+rows[l-1][0]:''; if(!l)return null;
  if(SNOWMEMO.k!==k)SNOWMEMO={k:k,x:snowRuns(rows.map(x=>({t:x[0],alt:x[7],v:x[4]>=0?x[4]:null})),tour)};
  return SNOWMEMO.x;
}
