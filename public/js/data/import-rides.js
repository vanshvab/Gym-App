/* OVERHUMAN — workout files: read on the device, written through the import ledger
   Any number of .FIT, .TCX and .GPX files, picked one by one or in a zip
   (Strava's export of one's own data keeps them compressed as .gz), become one
   entry of the import: one card in the preview, one undo. Reading is
   domain/fit.js and domain/import-tracks.js; the records are
   domain/import-rides.js; the same workout from another source is
   domain/act-merge.js. A planned workout in a file goes to the builder
   (domain/workout-read.js), TrainingPeaks' table of done ones joins the rest
   (domain/import-summary.js). */

const RIDE_APP='FIT · TCX · GPX';       // where the file names no maker
const RIDE_FILE=/\.(fit|tcx|gpx|zwo|erg|mrc)(\.gz)?$/i;
/* An archive another app gave: its activities, not its tables. */
const isRideExport=names=>names.some(n=>/(^|\/)activities\.csv$/i.test(n))&&names.some(n=>RIDE_FILE.test(n));

async function gunzip(blob){
  if(typeof DecompressionStream==='undefined')throw new Error('gzip');
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
}
const rideMax=(date,type)=>hrOn(date,actmGroup({type:type})).max;
/* The bytes or the text of one file -> an entry the importer lists. Of the readings only the small
   trace is kept (at most 15 kB): hundreds of files must not stand in memory. */
function rideFile(name,o){
  const p=rideParcel([{name:name,o:o}],rideMax,exploring());
  return{name:name,text:'',tbl:null,status:'ready',err:null,app:(o&&o.dev)||RIDE_APP,kind:'rides',conf:1,
    adapter:{id:'ride-file',app:'',kind:'rides',level:'verified'},parcel:p,map:null,learn:null};
}
/* null when the bytes are not a FIT file. */
function rideFromBytes(name,u8){
  if(!fitIs(u8))return null;
  let plan=null; try{plan=wrdFit(u8,planThr)}catch(e){}
  if(plan)return planFileRead(name,plan);
  let o=null; try{o=fitActivity(u8)}catch(e){}
  return rideFile(name,o);
}
/* null when the text is neither a TCX nor a GPX file. */
function rideFromText(name,text){
  if(zwoIs(text)||ergIs(text)){
    let plan={err:'unread'}; try{plan=zwoIs(text)?wrdZwo(text):wrdErg(text,thrAt('power','bike',today())||null)}catch(e){}
    return planFileRead(name,plan);
  }
  const k=trackKind(text); if(!k)return null;
  let o=null; try{o=k==='gpx'?gpxActivity(text):tcxActivity(text)}catch(e){}
  return rideFile(name,o);
}
/* Every workout file of one pick becomes one entry. The richest reading of a
   workout stands first, so a .FIT and a .GPX of one ride meet in that order. */
function rideGather(files){
  files=planGather(files);
  const mine=files.filter(f=>f.kind==='rides'&&f.parcel), rest=files.filter(f=>mine.indexOf(f)<0);
  if(mine.length<2)return files;
  const acts=[], traces={}, snow={}, no={}, byType={}, apps={}, tracks={};
  const all=mine.reduce((s,f)=>s+f.parcel.n.files,0);
  mine.forEach(f=>{
    acts.push(...f.parcel.acts); apps[f.app]=1; Object.assign(tracks,f.parcel.tracks);
    Object.keys(f.parcel.traces||{}).forEach(k=>{if(!traces[k])traces[k]=f.parcel.traces[k]});
    Object.assign(snow,f.parcel.snow);
    Object.keys(f.parcel.no).forEach(k=>{no[k]=(no[k]||0)+f.parcel.no[k]});
    Object.keys(f.parcel.n.byType).forEach(k=>{byType[k]=(byType[k]||0)+f.parcel.n.byType[k]});
  });
  const size=a=>Object.keys(a).length+(a.laps||[]).length;
  acts.sort((x,y)=>size(y)-size(x));
  const dates=acts.map(a=>a.date).sort(), one=Object.keys(apps);
  const p={acts:acts,traces:traces,tracks:tracks,snow:snow,no:no,from:dates[0]||null,to:dates[dates.length-1]||null,n:{acts:acts.length,files:all,byType:byType,strength:byType.strength||0}};
  return rest.concat([Object.assign({},mine[0],{name:t('imp.ridesFiles',{n:all}),app:one.length===1?one[0]:apps.TrainingPeaks?'TrainingPeaks · '+RIDE_APP:RIDE_APP,parcel:p})]);
}

/* TrainingPeaks' table of workouts (domain/import-summary.js), or null when the table is another one. */
function rideFromTable(name,text){
  if(!/workoutday/i.test(String(text).slice(0,2000)))return null;
  let tbl=null; try{tbl=parseTable(text)}catch(e){}
  if(!tpsIs(tbl))return null;
  return Object.assign(rideFile(name,null),{app:'TrainingPeaks',parcel:tpsParcel(tbl)});
}

/* ---------- planned workouts: .ZWO, .ERG, .MRC, .FIT ----------
   They go to the saved workouts of the builder (ST.stw), from where the calendar takes them: such a file has no day. */
function planThr(sport){
  const d=today(), h=hrOn(d,sport), o={power:sport==='bike'?thrAt('power','bike',d):null,hr:h.thr,hrMax:h.max,
    speed:sport==='run'?thrAt('pace','run',d):sport==='swim'?thrAt('css','swim',d):null};
  return o;
}
function planFileRead(name,r){
  const base=String(name).split(/ › |\//).pop().replace(/\.gz$/i,''), ext=(/\.(\w+)$/.exec(base)||[])[1]||'';
  if(r.w&&!r.w.name)r.w.name=base.replace(/\.\w+$/,'').slice(0,80);
  return{name:name,text:'',tbl:null,status:'ready',err:null,app:ext?'.'+ext.toUpperCase():'',kind:'plans',conf:1,
    adapter:{id:'plan-file',app:'',kind:'plans',level:'verified'},parcel:{list:[Object.assign({file:base},r)],from:null},map:null,learn:null};
}
function planGather(files){
  const mine=files.filter(f=>f.kind==='plans'&&f.parcel); if(mine.length<2)return files;
  const apps=mine.map(f=>f.app).filter((x,i,l)=>x&&l.indexOf(x)===i);
  return files.filter(f=>mine.indexOf(f)<0).concat([Object.assign({},mine[0],{name:t('imp.ridesFiles',{n:mine.length}),app:apps.join(' · '),
    parcel:{list:[].concat(...mine.map(f=>f.parcel.list)),from:null}})]);
}
/* What writing would do: which are new, which are saved already or picked twice, which could not be read and why. */
function planPlanFile(f){
  const have={}, add=[], bad=[]; let same=0;
  stwList().forEach(w=>{have[wrdKey(w)]=1});
  f.parcel.list.forEach(x=>{
    if(!x.w){bad.push(x);return}
    const k=wrdKey(x.w); if(have[k]){same++;return}
    have[k]=1; add.push(x);
  });
  return{name:f.name,app:f.app,kind:'plans',add:add,bad:bad,partial:[],n:{plans:add.length,same:same,bad:bad.length}};
}
function planWrite(pf,batch){
  batch.stw=[];
  bulkWrite(()=>pf.add.forEach(x=>{const w=stwSave(Object.assign({},x.w,{id:uid(),imp:batch.id}));if(w)batch.stw.push(w.id)}));
  return{n:pf.n};
}
/* Taken back: switched off, as the builder's own delete does it. A copy already in the calendar stays there. */
function planUndo(b,out){
  (b.stw||[]).forEach(id=>{if(stwList().some(w=>w.id===id)){stwOff(id);out.plans=(out.plans||0)+1}});
}

/* The tracks of what is written, and of what the app already had: a file picked again gives its place too. */
function rideTracks(all,g){
  const want={}; g.acts.forEach(a=>{want[a.ext]=1}); g.fill.forEach(f=>{want[f.src.ext]=1}); g.claim.acts.forEach(x=>{want[x]=1});
  return Object.keys(all).filter(x=>want[x]).map(x=>all[x]);
}
function ridePlanFile(f,choices){
  const g=ridePlan(garminView(),f.parcel,{maybe:choices['rides:maybe'],sport:choices['rides:sport']}), T=f.parcel.traces||{};
  /* Workouts that are here already and have no chart on this phone: the file brings it. */
  g.n.charts=g.claim.acts.concat(g.fill.filter(x=>!Object.keys(x.f).length).map(x=>x.src.ext)).filter(x=>T[x]&&!TRACEHAVE[x]).length;
  return{traces:T,name:f.name,app:f.app,kind:'rides',acts:g.acts,fill:g.fill,claim:g.claim,own:g.own,link:g.link,maybe:g.maybe,partial:[],n:g.n,tracks:rideTracks(f.parcel.tracks||{},g)};
}
/* Undone by garminUndo (data/garmin.js), which reads the same three lists:
   acts, claim, filled. */
function rideWrite(pf,batch){
  /* the phone's own store, not the state: once the whole import stands, and only for a workout it left there */
  if(exploring())setTimeout(()=>{const on={};acts().forEach(a=>actExts(a).forEach(x=>{on[x]=1}));(pf.tracks||[]).forEach(r=>{if(on[r.id])trackPut(r).catch(()=>{})})});
  batch.acts=batch.acts||[]; batch.claim={acts:pf.claim.acts.slice(),days:[]};
  bulkWrite(()=>{
    pf.acts.forEach(a=>{
      const id=uid();
      acts().push(Object.assign({id:id},a,{imp:batch.id})); batch.acts.push(id);
    });
    pf.fill.forEach(f=>{
      const x=acts().find(a=>a.id===f.id); if(!x)return;
      const keys=Object.keys(f.f).filter(k=>x[k]===undefined||x[k]===null||x[k]==='');
      keys.forEach(k=>{x[k]=f.f[k]});
      /* The way of a watch in place of the phone's (domain/act-merge.js actTake): `was` keeps the phone's, for undo and for a service let go. */
      const was={}; Object.keys(f.take||{}).forEach(k=>{if(x[k]===f.was[k]){was[k]=x[k];x[k]=f.take[k];keys.push(k)}});
      const back=Object.keys(was).length?{was:was}:{};
      /* `keys`: what a connected service filled in, so exactly that can be taken out again (data/links.js linkPurge). */
      if(actExts(x).indexOf(f.src.ext)<0)x.srcs=(x.srcs||[]).concat(f.src.via?Object.assign({},f.src,{keys:keys},back):f.src);
      (batch.filled=batch.filled||[]).push(Object.assign({id:x.id,keys:keys,src:f.src.ext},back));
    });
    (pf.link||[]).forEach(f=>{
      const x=acts().find(a=>a.id===f.id); if(!x)return;
      Object.assign(x,f.f); (batch.filled=batch.filled||[]).push({id:x.id,keys:Object.keys(f.f)});      // no `src`: the file is this record's own
    });
    pf.own.forEach(id=>{const x=acts().find(a=>a.id===id);if(x)x.via=null});
    acts().sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
  });
  return{n:pf.n};
}
