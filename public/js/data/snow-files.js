/* OVERHUMAN — the runs of a day on snow, brought by themselves (Ivan, 28 Dec: «можна підвантажувати, або воно автоматично має все
   заповнюватись з гарміна»).

   Garmin's list of activities says how long a day was, not its runs. An account with its own Garmin key (the Personal API,
   docs/GARMIN.md) may read the original file of each of its activities: the phone asks for it, reads the runs, the descent and the
   line of the day (domain/snow-runs.js) and writes only those into the record. The file is kept nowhere.
   The newest first, a few at each sync, so a season fills in some days and Garmin is never asked for all of it at once. */
const SNOW_FILES=4;              // days asked for at one sync: our own choice, a season fills in a week
let SNOWFAIL={};                 // this session's failures: not asked again until the app is opened anew
const snowGid=a=>{const x=actExts(a).find(e=>/^garmin:\d+$/.test(e));return x?x.slice(7):''};
/* Days with no answer about their runs yet, that this account may ask about. */
const snowWants=()=>acts().some(a=>a&&a.via==='garmin_personal')?actsSorted().filter(a=>snowIs(a)&&a.source==='garmin'&&a.via!=='garmin_starter'&&!Array.isArray(a.runs)&&snowGid(a)&&!SNOWFAIL[a.id]):[];
/* The one .FIT in the answer: a ZIP, as Garmin gives it, or the file itself. */
async function snowUnzip(blob){
  const u8=new Uint8Array(await blob.arrayBuffer()); if(fitIs(u8))return u8;
  const z=await zipOpen(blob), e=z.entries.find(x=>/\.fit$/i.test(x.name)); return e?z.read(e):null;
}
async function snowFiles(){
  let n=0;
  for(const a of snowWants().slice(0,SNOW_FILES)){
    try{
      const r=await fetch('/api/integrations/garmin/personal/file/'+snowGid(a),{headers:{authorization:'Bearer '+CL().token},signal:AbortSignal.timeout?AbortSignal.timeout(60000):undefined});
      if(r.status===429||r.status===409||r.status===403)break;            // asked to wait, no key any more, or not this account's to ask
      if(r.status!==404&&!r.ok){SNOWFAIL[a.id]=1;continue}
      const u8=r.ok?await snowUnzip(await r.blob()):null, o=u8&&fitActivity(u8), l=o&&o.legs.find(x=>snowKey(x.key)), x=acts().find(y=>y.id===a.id); if(!x)continue;
      const f=l?snowOf(l):{}; if(!f.runs)f.runs=[];                       // asked and answered: nothing there is an answer too
      const add=actFill(x,f); Object.assign(x,add); n++;
      /* on a day of the person's own archive these came with the key: said, so that an AI is not given them (worker/own-data.js) */
      if(x.via!=='garmin_personal')x.srcs=(x.srcs||[]).concat({ext:'garmin:'+snowGid(x),app:'Garmin',via:'garmin_personal',keys:Object.keys(add)});
    }catch(e){SNOWFAIL[a.id]=1}
  }
  if(n){save();renderBg()}
  return n;
}
