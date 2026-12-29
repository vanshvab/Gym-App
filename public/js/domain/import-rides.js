/* OVERHUMAN — a workout file into an activity record
   In: what fitActivity (domain/fit.js), tcxActivity or gpxActivity
   (domain/import-tracks.js) read. Out: records in the shape every other
   activity has (ST.activities), so Load, the week, the sport's screens and the
   calories read them with no idea where they came from.

   The device's own totals are taken as they are; what a file lacks is counted
   from its trace: averages, the weighted power (bleNp), time in heart-rate
   zones of the app's own maximum (bleZoneMax), climb. The trace itself is not
   stored (architecture.md 6.2; this phone keeps a small copy, domain/ride-trace.js): only `laps` and `best`, the highest average
   watts held for 5 s to 1 h, which the power curve is drawn from.

   Pure: no DOM, no storage. */

const RIDE_GAP=10;        /* @source S271 — seconds between two readings that are still one stretch */
const RIDE_COVER=0.9;     /* @source S271 — share of the time a heart-rate trace must cover to stand for zones */
const RIDE_CLIMB=5;       /* @source S271 — metres up before it counts as climb, not noise of the height */
const RIDE_LAPS=60;       /* @source S271 — laps kept in a record */
const RIDE_BEST=[5,15,30,60,120,300,600,1200,1800,3600];   /* @source S271 — seconds */
const RIDE_MIN=60;        /* @source S271 — shorter than this is a button pressed by mistake */

/* One value a second between readings; null where the trace breaks off. A
   reading of a second is the one at its end, as in domain/ble-session.js. */
function rideSeconds(recs,k){
  const out=[];
  for(let i=1;i<recs.length;i++){
    const dt=Math.round(recs[i].t-recs[i-1].t); if(!(dt>0))continue;
    const v=recs[i][k];
    if(dt>RIDE_GAP||v==null||!isFinite(v)){if(out.length&&out[out.length-1]!==null)out.push(null);continue}
    for(let s=0;s<dt;s++)out.push(v);
  }
  return out;
}
/* {seconds: watts}, only for lengths ridden without a break. */
function rideBest(sec){
  const best={};
  let run=[];
  const close=()=>{
    const sum=[0]; run.forEach((w,i)=>sum.push(sum[i]+w));
    RIDE_BEST.forEach(n=>{
      let top=0; for(let i=n;i<sum.length;i++){const x=sum[i]-sum[i-n];if(x>top)top=x}
      const w=Math.round(top/n); if(w>0&&w>(best[n]||0))best[n]=w;
    });
    run=[];
  };
  sec.forEach(w=>{if(w===null)close();else run.push(w)}); close();
  return best;
}
function rideClimb(recs){
  let low=null,up=0;
  recs.forEach(r=>{
    if(r.alt==null)return;
    if(low==null||r.alt<low)low=r.alt;
    else if(r.alt-low>=RIDE_CLIMB){up+=r.alt-low;low=r.alt}
  });
  return up;
}
/* Garmin's words -> this app's kind (domain/activities.js ACT). null: not a
   workout (a transition, sleep, a drive). */
function rideType(key){
  if(!key)return'other';
  const s=sportOf(key); if(!s)return null;
  if(s.sport==='gym')return'strength';
  if(s.sport==='bike')return s.sub==='indoor'||s.sub==='virtual'?'spin':'bike';
  if(s.sport==='run')return s.sub==='treadmill'?'treadmill':'run';
  if(s.sport==='swim')return'swim';
  return /hik|mountaineer/.test(key)?'hike':/walk/.test(key)?'walk':/snowboard/.test(key)?'snowboard':/ski/.test(key)?'ski':'other';
}
/* Unix seconds -> the date and time as lived: by the file's own offset, else by this device's zone. */
function rideWhen(sec,off){
  const p=n=>(n<10?'0':'')+n;
  if(off!=null){const s=new Date((sec+off*60)*1000).toISOString();return{date:s.slice(0,10),t:s.slice(11,16)}}
  const d=new Date(sec*1000);
  return{date:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),t:p(d.getHours())+':'+p(d.getMinutes())};
}
/* One leg -> {rec} or {why}: 'skip' (not a workout), 'date' (no believable
   time: a route), 'short'. maxOf(date, type) -> the maximum heart rate. */
function rideRecord(o,l,maxOf){
  const type=rideType(l.key); if(!type)return{why:'skip'};
  const recs=l.recs||[];
  if(l.start==null||!(l.start>631152000)||l.start>Date.now()/1000+86400)return{why:'date'};    // before 1990, or tomorrow
  const secs=l.timer>0?l.timer:recs.length?rideSeconds(recs,'t').filter(x=>x!==null).length:0;
  if(!(secs>=RIDE_MIN))return{why:'short'};
  const w=rideWhen(l.start,o.off), r={type:type,date:w.date,t:w.t,ext:'file:'+Math.round(l.start),source:'file',dur:Math.round(secs/6)/10};
  if(l.key&&l.key!=='generic')r.gtype=l.key;          // 'generic' is the device saying it does not know
  if(o.dev)r.dev=o.dev;
  if(/e_bik/.test(l.key||''))r.ebike=true;
  const put=(k,v,d)=>{if(v!=null&&isFinite(v)&&v>0){const p=Math.pow(10,d||0),x=Math.round(v*p)/p;if(x>0)r[k]=x}};
  const col=k=>recs.map(x=>x[k]).filter(v=>v!=null&&isFinite(v)&&v>0);
  const hrS=rideSeconds(recs.map(x=>x.hr>0?x:Object.assign({},x,{hr:null})),'hr').filter(x=>x!==null), pwS=rideSeconds(recs,'pw'), pwN=pwS.filter(x=>x!==null);
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null, top=a=>a.length?a.reduce((x,y)=>x>y?x:y):null;
  const lapMax=top((l.laps||[]).map(x=>x.hrMax||0));
  if(type!=='strength')put('dist',l.km>0?l.km:top(col('km')),2);
  put('elev',l.up!=null?l.up:(type==='swim'||type==='strength'?null:rideClimb(recs)));
  put('hr',l.hr>0?l.hr:mean(hrS)); put('hrMax',l.hrMax>0?l.hrMax:Math.max(top(col('hr'))||0,lapMax||0));
  put('kcal',l.kcal); put('cad',l.cad>0?l.cad:mean(col('cad')));
  if(type==='swim')put('pool',l.pool,1);
  if(type==='bike'||type==='spin'||!r.gtype){            // no sport in the file: kept, the person may say it was a ride
    if(pwN.some(x=>x>0)||l.pw>0){
      put('pw',l.pw>0?l.pw:mean(pwN)); put('np',l.np>0?l.np:bleNp(pwN));
      const b=rideBest(pwS); if(Object.keys(b).length)r.best=b;
    }
  }
  if(snowIs(r))Object.assign(r,snowOf(l));             // the runs, the descent, the line of the day (domain/snow-runs.js)
  const max=maxOf?maxOf(w.date,type):null;
  if(hrS.length&&hrS.length<RIDE_COVER*secs)r.hrCov=Math.max(1,Math.floor(hrS.length/secs*100));      // the strap was lost for a part: said on the screen, no zones
  if(max>0&&hrS.length>=RIDE_COVER*secs){
    const z=[0,0,0,0,0]; hrS.forEach(h=>{z[bleZoneMax(h,max)-1]++}); r.zones=z;
  }
  const laps=(l.laps||[]).filter(x=>x.s>0);
  if(laps.length>1){
    r.laps=laps.slice(0,RIDE_LAPS).map(x=>{
      const y={s:Math.round(x.s)};
      [['km',2],['hr',0],['pw',0],['cad',0],['up',0]].forEach(([k,d])=>{const p=Math.pow(10,d),n=Math.round((+x[k]||0)*p)/p;if(n>0)y[k]=n});
      return y;
    });
    if(laps.length>RIDE_LAPS)r.lapsN=laps.length;
  }
  return{rec:r};
}

/* Where a workout went, for My map (domain/explored.js): beside the record, never in it, because a record is synced, exported
   and read by the AI. Written only where the caller keeps tracks (exploring(), data/map-store.js). An indoor or virtual
   ride has no place, though its file may name one. A walk and a ski tour count as a hike. */
const RIDE_TRACK={run:'run',bike:'bike',hike:'hike',walk:'hike',ski:'hike'};
function rideTrack(out,rec,recs){
  const k=RIDE_TRACK[rec.type]; if(!k||/virtual|indoor/.test(rec.gtype||'')||out[rec.ext])return;
  const p=exploreKeep(recs||[]); if(p)out[rec.ext]={id:rec.ext,k:k,at:rec.date,p:p};
}
/* ---------- what was picked, as one parcel ----------
   files: [{name, o}] where o is what a reader returned, or null when the file
   could not be read. no: why files or legs were left out, counted; `cut` alone
   counts files that were taken, but only as far as they go. */
/* The legs of one .FIT are one event: `multi` its id, the same on each, `leg` its place from 1, `tr` the seconds of the
   transition before it, by the clock, which a pause does not stop. The transition itself is no workout.
   list: [{l, rec}] in the order of the file, rec null for a leg that is not one. One workout alone is no event. */
function rideLegs(list){
  const kept=list.filter(x=>x.rec); if(kept.length<2)return;
  let n=0, tr=0;
  list.forEach((x,i)=>{
    const next=list[i+1];
    if(x.rec){x.rec.multi='file:multi:'+Math.round(list[0].l.start);x.rec.leg=++n;if(tr>0)x.rec.tr=Math.round(tr);tr=0}
    else if(/transition/.test(x.l.key||'')&&next&&next.l.start>x.l.start)tr+=next.l.start-x.l.start;
    else tr=0;
  });
}
function rideParcel(files,maxOf,keep){
  const tracks={}, acts=[], traces={}, snow={}, no={unread:0,other:0,skip:0,date:0,short:0,cut:0};
  const rich={fit:0,tcx:1,gpx:2};
  files.slice().sort((a,b)=>(a.o?rich[a.o.fmt]:9)-(b.o?rich[b.o.fmt]:9)).forEach(f=>{
    if(!f.o){no.unread++;return}
    if(f.o.kind!=null&&f.o.kind!==FIT_ACTIVITY){no.other++;return}                    // a course, a planned workout, settings
    if(!f.o.legs.length){no.unread++;return}
    const had=acts.length, legs=[];
    f.o.legs.forEach(l=>{const x=rideRecord(f.o,l,maxOf);legs.push({l:l,rec:x.rec||null});if(!x.rec){no[x.why]++;return}acts.push(x.rec);if(keep)rideTrack(tracks,x.rec,l.recs);if(!x.rec.gtype)snow[x.rec.ext]=snowOf(l);const tr=rideTrace(l);if(tr&&!traces[x.rec.ext])traces[x.rec.ext]=tr});
    if(f.o.fmt==='fit')rideLegs(legs);
    if(f.o.cut&&acts.length>had)no.cut++;                                             // stops short: taken up to there, and said so
  });
  acts.sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
  const byType={}; acts.forEach(a=>byType[a.type]=(byType[a.type]||0)+1);
  return{acts:acts,traces:traces,tracks:tracks,snow:snow,no:no,from:acts.length?acts[acts.length-1].date:null,to:acts.length?acts[0].date:null,
    n:{acts:acts.length,files:files.length,byType:byType,strength:byType.strength||0}};
}
/* ---------- what writing it would do ----------
   view: {activities, gone}. maybe: what the person said about the unsure ones —
   'skip' (default), 'join', 'add'. sport: for records whose file does not name one.
   Nothing is written; the parcel is not changed. */
function ridePlan(view,parcel,o){
  o=o||{};
  const have=(view.activities||[]).slice(), by={}, gone={};
  have.forEach(a=>actExts(a).forEach(x=>{by[x]=a}));
  (view.gone||[]).forEach(x=>gone[x]=1);
  const met=new Set();                             // records a row with no hour has been matched to: each stands for one row
  const out={acts:[],fill:[],claim:{acts:[],days:[]},maybe:[],own:[],link:[],n:{acts:0,same:0,filled:0,twice:0,maybe:0,gone:0,nosport:0}};
  parcel.acts.forEach(p=>{
    const a=Object.assign({},p);
    if(gone[a.ext]){out.n.gone++;return}
    if(!a.gtype){out.n.nosport++;if(o.sport&&ACT[o.sport]){a.type=o.sport;if(o.sport==='ski'||o.sport==='snowboard')Object.assign(a,(parcel.snow||{})[a.ext],o.sport==='ski'?{gtype:'alpine_skiing'}:{})}}
    if(by[a.ext]){
      const was=by[a.ext];
      /* The person's own file of a workout a service brought: from now on it is theirs, not the service's (data/links.js). */
      /* The legs of an event that came in before the link between them was kept: the same file brings it. */
      const link={}; if(was.id&&a.leg&&!was.leg&&!a.via)['multi','leg','tr'].forEach(k=>{if(a[k]&&!was[k])link[k]=a[k]});
      /* A day on snow that came in before its runs were read: the same file brings them. */
      if(was.id&&snowIs(was)&&!snowN(was)&&snowN(a)){const f=actFill(was,a);SNOW_KEYS.forEach(k=>{if(f[k]!=null)link[k]=f[k]})}
      const more=Object.keys(link).length>0&&(!!link.leg||!!link.runs); if(more)out.link.push({id:was.id,f:link});
      if(was.id){out.n[more?'filled':'same']++;out.claim.acts.push(a.ext);if(was.via&&!a.via&&was.ext===a.ext)out.own.push(was.id)}else out.n.twice++;
      return;
    }
    /* Legs of one event are never copies of each other, even where a watch's own times overlap. */
    let tw=actTwin(a.multi?have.filter(x=>x.multi!==a.multi):have,a);
    if(!a.t&&tw){
      /* Two rides to work are two rows and one of them may be new: a record answers for one row, a second alike is asked about. */
      const free=actTwin(have.filter(x=>!met.has(x)),a);
      if(tw.how==='same'&&(met.has(tw.a)||!tw.a.t))tw=free&&free.a.t?free:{a:tw.a,how:'maybe'};
      if(tw.how==='same')met.add(tw.a);
    }
    const say=tw&&tw.how==='maybe'?o.maybe||'skip':null;
    if(say){out.maybe.push({a:a,was:tw.a});out.n.maybe++;if(say==='skip')return}
    if(tw&&(tw.how==='same'||say==='join')){
      const f=actFill(tw.a,a), src=Object.assign({ext:a.ext,app:a.dev||''},a.via?{via:a.via}:{});
      by[a.ext]=tw.a;
      if(tw.a.id&&out.fill.some(x=>x.id===tw.a.id)){out.fill.push({id:tw.a.id,f:f,src:src});out.n.twice++}      // a table and a file about one workout already here
      else if(tw.a.id){
        /* the phone's GPS gives way to the device made for it (domain/act-merge.js actTake) */
        const tk=actTake(tw.a,a), e=Object.assign({id:tw.a.id,f:f,src:src},tk?{take:tk.f,was:tk.was}:{});
        out.fill.push(e);if(Object.keys(f).length||tk)out.n.filled++;else out.n.same++;
      }
      else{Object.assign(tw.a,f);tw.a.srcs=(tw.a.srcs||[]).concat(src);out.n.twice++}      // a twin from this same pick, not written yet
      return;
    }
    out.acts.push(a); have.push(a); by[a.ext]=a; out.n.acts++;
  });
  return out;
}
