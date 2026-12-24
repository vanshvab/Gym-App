/* OVERHUMAN — workout files: read on the device, written through the import ledger
   Any number of .FIT, .TCX and .GPX files, picked one by one or in a zip
   (Strava's export of one's own data keeps them compressed as .gz), become one
   entry of the import: one card in the preview, one undo. Reading is
   domain/fit.js and domain/import-tracks.js; the records are
   domain/import-rides.js; the same workout from another source is
   domain/act-merge.js. */

const RIDE_APP='FIT · TCX · GPX';       // where the file names no maker
const RIDE_FILE=/\.(fit|tcx|gpx)(\.gz)?$/i;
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
  const p=rideParcel([{name:name,o:o}],rideMax);
  return{name:name,text:'',tbl:null,status:'ready',err:null,app:(o&&o.dev)||RIDE_APP,kind:'rides',conf:1,
    adapter:{id:'ride-file',app:'',kind:'rides',level:'verified'},parcel:p,map:null,learn:null};
}
/* null when the bytes are not a FIT file. */
function rideFromBytes(name,u8){
  if(!fitIs(u8))return null;
  let o=null; try{o=fitActivity(u8)}catch(e){}
  return rideFile(name,o);
}
/* null when the text is neither a TCX nor a GPX file. */
function rideFromText(name,text){
  const k=trackKind(text); if(!k)return null;
  let o=null; try{o=k==='gpx'?gpxActivity(text):tcxActivity(text)}catch(e){}
  return rideFile(name,o);
}
/* Every workout file of one pick becomes one entry. The richest reading of a
   workout stands first, so a .FIT and a .GPX of one ride meet in that order. */
function rideGather(files){
  const mine=files.filter(f=>f.kind==='rides'&&f.parcel), rest=files.filter(f=>mine.indexOf(f)<0);
  if(mine.length<2)return files;
  const acts=[], traces={}, no={}, byType={}, apps={};
  mine.forEach(f=>{
    acts.push(...f.parcel.acts); apps[f.app]=1;
    Object.keys(f.parcel.traces||{}).forEach(k=>{if(!traces[k])traces[k]=f.parcel.traces[k]});
    Object.keys(f.parcel.no).forEach(k=>{no[k]=(no[k]||0)+f.parcel.no[k]});
    Object.keys(f.parcel.n.byType).forEach(k=>{byType[k]=(byType[k]||0)+f.parcel.n.byType[k]});
  });
  const size=a=>Object.keys(a).length+(a.laps||[]).length;
  acts.sort((x,y)=>size(y)-size(x));
  const dates=acts.map(a=>a.date).sort(), one=Object.keys(apps);
  const p={acts:acts,traces:traces,no:no,from:dates[0]||null,to:dates[dates.length-1]||null,n:{acts:acts.length,files:mine.length,byType:byType,strength:byType.strength||0}};
  return rest.concat([Object.assign({},mine[0],{name:t('imp.ridesFiles',{n:mine.length}),app:one.length===1?one[0]:RIDE_APP,parcel:p})]);
}

function ridePlanFile(f,choices){
  const g=ridePlan(garminView(),f.parcel,{maybe:choices['rides:maybe'],sport:choices['rides:sport']}), T=f.parcel.traces||{};
  /* Workouts that are here already and have no chart on this phone: the file brings it. */
  g.n.charts=g.claim.acts.concat(g.fill.filter(x=>!Object.keys(x.f).length).map(x=>x.src.ext)).filter(x=>T[x]&&!TRACEHAVE[x]).length;
  return{traces:T,name:f.name,app:f.app,kind:'rides',acts:g.acts,fill:g.fill,claim:g.claim,own:g.own,maybe:g.maybe,partial:[],n:g.n};
}
/* Undone by garminUndo (data/garmin.js), which reads the same three lists:
   acts, claim, filled. */
function rideWrite(pf,batch){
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
      /* `keys`: what a connected service filled in, so exactly that can be taken out again (data/links.js linkPurge). */
      if(actExts(x).indexOf(f.src.ext)<0)x.srcs=(x.srcs||[]).concat(f.src.via?Object.assign({},f.src,{keys:keys}):f.src);
      (batch.filled=batch.filled||[]).push({id:x.id,keys:keys,src:f.src.ext});
    });
    pf.own.forEach(id=>{const x=acts().find(a=>a.id===id);if(x)x.via=null});
    acts().sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
  });
  return{n:pf.n};
}
