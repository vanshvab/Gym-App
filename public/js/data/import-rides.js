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
/* The bytes or the text of one file -> an entry the importer lists. The
   trace is dropped at once: hundreds of files must not stand in memory. */
function rideFile(name,o){
  const p=rideParcel([{name:name,o:o}],rideMax,EXPLORED_KEEP);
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
  const acts=[], no={}, byType={}, apps={}, tracks={};
  mine.forEach(f=>{
    acts.push(...f.parcel.acts); apps[f.app]=1; Object.assign(tracks,f.parcel.tracks);
    Object.keys(f.parcel.no).forEach(k=>{no[k]=(no[k]||0)+f.parcel.no[k]});
    Object.keys(f.parcel.n.byType).forEach(k=>{byType[k]=(byType[k]||0)+f.parcel.n.byType[k]});
  });
  const size=a=>Object.keys(a).length+(a.laps||[]).length;
  acts.sort((x,y)=>size(y)-size(x));
  const dates=acts.map(a=>a.date).sort(), one=Object.keys(apps);
  const p={acts:acts,tracks:tracks,no:no,from:dates[0]||null,to:dates[dates.length-1]||null,n:{acts:acts.length,files:mine.length,byType:byType,strength:byType.strength||0}};
  return rest.concat([Object.assign({},mine[0],{name:t('imp.ridesFiles',{n:mine.length}),app:one.length===1?one[0]:RIDE_APP,parcel:p})]);
}

/* The tracks of what is written, and of what the app already had: a file picked again gives its place too. */
function rideTracks(all,g){
  const want={}; g.acts.forEach(a=>{want[a.ext]=1}); g.fill.forEach(f=>{want[f.src.ext]=1}); g.claim.acts.forEach(x=>{want[x]=1});
  return Object.keys(all).filter(x=>want[x]).map(x=>all[x]);
}
function ridePlanFile(f,choices){
  const g=ridePlan(garminView(),f.parcel,{maybe:choices['rides:maybe'],sport:choices['rides:sport']});
  return{name:f.name,app:f.app,kind:'rides',acts:g.acts,fill:g.fill,claim:g.claim,maybe:g.maybe,partial:[],n:g.n,tracks:rideTracks(f.parcel.tracks||{},g)};
}
/* Undone by garminUndo (data/garmin.js), which reads the same three lists:
   acts, claim, filled. */
function rideWrite(pf,batch){
  /* the phone's own store, not the state: once the whole import stands, and only for a workout it left there */
  if(EXPLORED_KEEP)setTimeout(()=>{const on={};acts().forEach(a=>actExts(a).forEach(x=>{on[x]=1}));(pf.tracks||[]).forEach(r=>{if(on[r.id])trackPut(r).catch(()=>{})})});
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
      if(actExts(x).indexOf(f.src.ext)<0)x.srcs=(x.srcs||[]).concat(f.src);
      (batch.filled=batch.filled||[]).push({id:x.id,keys:keys,src:f.src.ext});
    });
    acts().sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
  });
  return{n:pf.n};
}
