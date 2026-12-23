/* OVERHUMAN — Wahoo, Polar, Hammerhead: new workouts brought to the phone (worker/links.js, docs/links.md)

   The server holds only the ids of waiting workouts. The phone fetches each .FIT and hands it to the importer a file
   picked by hand goes through (data/import-rides.js, importCommit): one reader, one check for the same workout from
   another source, one undo. A workout is told to the server as taken only after it is saved here.
   One that only might be a double is never merged silently (domain/act-merge.js): it waits in LINKHOLD for the person. */
let LINKSTAT=null, LINKLOAD=null, LINKBUSY=false;
let CONNS=[];                            // the services the account holds connected, as the server last said (here or claude/grants)
const LINKHOLD={}, LINKBAD={};           // service -> [{id, f}] to ask about; service -> how many files could not be read
const LINK_BATCH=20;                     // files read before they are written: memory, not a judgement
const linkOf=p=>((LINKSTAT&&LINKSTAT.links)||[]).find(x=>x.id===p)||null;
const linksShown=()=>((LINKSTAT&&LINKSTAT.links)||[]).filter(x=>x.ready||x.on||x.lost);

async function linksAsk(){
  if(!signedIn()){LINKSTAT={signedOut:true,links:[]};CONNS=[];return}
  try{LINKSTAT=await api('links/status');CONNS=LINKSTAT.services||[]}catch(e){LINKSTAT={error:e.message,links:[]};return}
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
  if(LINKBUSY||!signedIn()||(!force&&!ST.settings.linksOn))return 0;
  LINKBUSY=true; let n=0;
  try{
    await linksFetch();
    /* One service that is down does not keep the others waiting. */
    for(const x of linksShown().filter(x=>x.on)){try{n+=await linkBring(x.id)}catch(e){}}
  }finally{LINKBUSY=false}
  return n;
}
