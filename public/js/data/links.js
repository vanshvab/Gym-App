/* OVERHUMAN — Wahoo, Polar, Hammerhead: new workouts brought to the phone (worker/links.js, docs/links.md)

   The server holds only the ids of waiting workouts. The phone fetches each .FIT and hands it to the importer a file
   picked by hand goes through (data/import-rides.js, importCommit): one reader, one check for the same workout from
   another source, one undo. A workout is told to the server as taken only after it is saved here.
   One that only might be a double is never merged silently (domain/act-merge.js): it waits in LINKHOLD for the person. */
let LINKSTAT=null, LINKLOAD=null, LINKBUSY=false;
let CONNS=[];                            // the services the account holds connected, as the server last said (here or claude/grants)
const LINKHOLD={}, LINKBAD={};           // service -> [{id, f}] to ask about; service -> how many files could not be read
const LINK_BATCH=20;                     // files read before they are written: memory, not a judgement
/* Wahoo's agreement: when the person ends the link, what it brought is deleted (docs/legal/connection-terms.md). Ended on
   Wahoo's own side, it waits a week first: connecting again keeps it. */
const LINK_DROPS={wahoo:1}, LINK_LOST_KEEP=7*86400*1000;
const linkFrom=(a,p)=>!!a&&(a.via===p||(a.srcs||[]).some(s=>s&&s.via===p));
const linkActs=p=>(ST.activities||[]).filter(a=>linkFrom(a,p));
const linkHas=()=>Object.keys(LINK_DROPS).some(p=>linkActs(p).length>0);
/* Its workouts go, each with a tombstone; from a workout of another source only what the service filled in goes.
   Not in ST.extGone: connected again, they may come back. How many workouts went. */
function linkPurge(p){
  const mine=linkActs(p); if(!mine.length)return 0;
  const whole=mine.filter(a=>a.via===p), ids={}; whole.forEach(a=>{ids[a.id]=1;dropRec('act',a.id)});
  mine.forEach(a=>{if(ids[a.id])return;
    a.srcs.forEach(s=>{if(s&&s.via===p)(s.keys||[]).forEach(k=>{a[k]=null})}); a.srcs=a.srcs.filter(s=>!(s&&s.via===p))});
  ST.activities=ST.activities.filter(a=>!ids[a.id]); save();
  return whole.length;
}
const linkEnded=x=>!!x&&!x.on&&(!x.lost||(x.lostAt>0&&Date.now()-x.lostAt>=LINK_LOST_KEEP));
const linkOf=p=>((LINKSTAT&&LINKSTAT.links)||[]).find(x=>x.id===p)||null;
const linksShown=()=>((LINKSTAT&&LINKSTAT.links)||[]).filter(x=>x.ready||x.on||x.lost);

async function linksAsk(){
  if(!signedIn()){LINKSTAT={signedOut:true,links:[]};CONNS=[];return}
  try{LINKSTAT=await api('links/status');CONNS=LINKSTAT.services||[]}catch(e){LINKSTAT={error:e.message,links:[]};return}
  Object.keys(LINK_DROPS).forEach(p=>{if(linkEnded(linkOf(p)))linkPurge(p)});
  /* Remembered, so the phone asks for new workouts only while something is connected. */
  const on=LINKSTAT.links.some(x=>x.on);
  if(!!ST.settings.linksOn!==on){ST.settings.linksOn=on;save()}
}
function linksFetch(){
  if(!LINKLOAD)LINKLOAD=linksAsk().then(function(){LINKLOAD=null},function(){LINKLOAD=null});
  return LINKLOAD;
}
/* The bytes of one file; null when the service has no file for it (yet). */
async function linkBytes(p,id){
  const r=await fetch('/api/links/'+p+'/file/'+encodeURIComponent(id),{headers:{authorization:'Bearer '+CL().token},signal:AbortSignal.timeout?AbortSignal.timeout(60000):undefined});
  if(r.status===404)return null;
  if(!r.ok)throw new Error('links '+r.status);
  return new Uint8Array(await r.arrayBuffer());
}
const linkTaken=(p,ids)=>ids.length?api('links/'+p+'/taken',{method:'POST',body:{ids:ids}}):null;
/* One service: how many workouts were added. */
async function linkBring(p){
  const held=LINKHOLD[p]=LINKHOLD[p]||[], ids=(await api('links/'+p+'/waiting')).ids.filter(id=>!held.some(h=>h.id===id));
  let n=0;
  for(let i=0;i<ids.length;i+=LINK_BATCH){
    const files=[], done=[];
    for(const id of ids.slice(i,i+LINK_BATCH)){
      const u8=await linkBytes(p,id); if(!u8)continue;
      const f=rideFromBytes(linkOf(p).name+' '+id+'.fit',u8);
      if(!f||!f.parcel.acts.length){if(!f)LINKBAD[p]=(LINKBAD[p]||0)+1;done.push(id);continue}
      f.parcel.acts.forEach(a=>{a.via=p});            // where it came from: kept from AI (worker/mcp.js), removable as one
      if(ridePlanFile(f,{}).maybe.length){held.push({id:id,f:f});continue}
      files.push(f); done.push(id);
    }
    if(files.length){
      const all=rideGather(files), plan=ridePlanFile(all[0],{});
      if(plan.acts.length||plan.fill.length){importCommit(all,{});n+=plan.acts.length}
    }
    await linkTaken(p,done);
  }
  return n;
}
async function linksSync(force){
  if(LINKBUSY||!signedIn()||(!force&&!ST.settings.linksOn&&!linkHas()))return 0;
  LINKBUSY=true; let n=0;
  try{
    await linksFetch();
    /* One service that is down does not keep the others waiting. */
    for(const x of linksShown().filter(x=>x.on)){try{if(x.sends)await planFollow(x);else n+=await linkBring(x.id)}catch(e){}}
  }finally{LINKBUSY=false}
  return n;
}

/* ---------- the plan at a service that keeps a calendar (Intervals.icu) ----------
   The server remembers which entries are there and the `at` of the version sent (worker/links.js linkPlan). An entry
   changed here later than that goes again, one switched off here is taken away; one this phone has never heard of is
   another phone's and is left alone. */
const planB64=v=>{const u=typeof v==='string'?new TextEncoder().encode(v):v; let s=''; u.forEach(b=>{s+=String.fromCharCode(b)}); return btoa(s)};
/* The entry as a file: percent of threshold where the steps allow it, else a .FIT for the thresholds here. */
function planFile(x){
  const w={name:calName(x),sport:x.sport,steps:x.steps}, z=x.sport==='bike'?wofZwo(w):{err:'power'};
  return z.err?wofFit(w,x.date):z;
}
function planItem(x){
  const f=planFile(x); if(f.err)return null;
  return{id:x.id,at:x.at,date:x.date,sport:x.sport,name:calName(x).slice(0,200),file:f.file,data:planB64(f.text||f.bytes)};
}
async function planPost(l,body){const r=await api('links/'+l.id+'/plan',{method:'POST',body:body});l.sent=r.sent||{};return l.sent}
async function planFollow(l){
  const put=[], del=[], sent=l.sent||{};
  Object.keys(sent).forEach(id=>{
    const x=ST.cal&&ST.cal[id]; if(!x||!(x.at>sent[id]))return;
    if(x.off||x.skip){del.push({id:id,at:x.at});return}
    if(x.date<today())return;
    const it=x.steps&&planItem(x); if(it)put.push(it);
  });
  for(let i=0;i<Math.max(put.length,del.length);i+=30)await planPost(l,{put:put.slice(i,i+30),del:del.slice(i,i+30)});
}
