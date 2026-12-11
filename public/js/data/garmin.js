/* OVERHUMAN — the Garmin export: from the zip, and into the store
   The archive is read on the phone (data/zip.js); only what domain/garmin.js
   keeps is taken out of it. For the 85 MB archive that was tested: about
   20 MB of JSON is read, ~130 FIT files of strength sessions are decoded out
   of 18 000, and what is stored is about 0.5 MB.

   Writing goes through the import ledger like every other file, so the whole
   archive can be taken back with one undo.
*/

/* FIT files smaller than this are device settings and minute monitoring;
   the smallest strength session in the tested archive was well above it. */
const GARMIN_FIT_MIN=8000, GARMIN_FIT_MAX=8*1024*1024;

/* step(stage, done, total) is told how far the reading has got:
   'json' while the summaries are read, 'fit' while strength sets are looked
   for. Returns the parcel (domain/garmin.js). */
async function garminReadZip(z,step){
  step=step||(()=>{});
  const src={acts:[],uds:[],sleep:[],health:[],ready:[],status:[],load:[],vo2:[]}, fitzips=[];
  const json=z.entries.filter(e=>{const k=garminFileKind(e.name);if(k==='fitzip')fitzips.push(e);return k&&k!=='fitzip'});
  for(let i=0;i<json.length;i++){
    const e=json[i], k=garminFileKind(e.name);
    step('json',i,json.length);
    let data; try{data=JSON.parse(await z.readText(e))}catch(err){continue}   // one unreadable file does not sink the archive
    if(k==='acts')gList(data).forEach(x=>(x&&x.summarizedActivitiesExport||[]).forEach(a=>src.acts.push(a)));
    else gList(data).forEach(x=>src[k].push(x));
  }
  /* strength sessions still waiting for their FIT file, by start second */
  const want=new Set();
  src.acts.forEach(a=>{if(a&&a.activityType==='strength_training'&&a.beginTimestamp)want.add(Math.round(a.beginTimestamp/1000))});
  const near=s=>{for(let d=0;d<=120;d++){if(want.has(s+d))return s+d;if(want.has(s-d))return s-d}return null};
  const fits=[]; let fitSkipped=0;
  for(const fz of fitzips){
    if(!want.size)break;
    if(fz.method!==0&&fz.size>ZIP_INNER_MAX){fitSkipped++;continue}
    let inner; try{inner=await z.open(fz)}catch(err){continue}
    const list=inner.entries.filter(e=>/\.fit$/i.test(e.name)&&e.size>=GARMIN_FIT_MIN&&e.size<=GARMIN_FIT_MAX);
    for(let i=0;i<list.length&&want.size;i++){
      if(i%100===0)step('fit',i,list.length);
      let f; try{f=fitRead(await inner.read(list[i]),{strengthOnly:true})}catch(err){continue}
      if(!fitIsStrength(f)||!f.start)continue;
      const k=near(f.start); if(k==null)continue;
      want.delete(k); fits.push(f);
    }
  }
  const p=garminParcel(src,fits);
  p.fitSkipped=fitSkipped;
  return p;
}

/* The import's file object for an archive: shaped like the ones
   importInspect() makes, so the preview and the ledger treat it alike. */
function garminImportFile(name,parcel){
  return{name:name,text:'',tbl:null,status:'ready',err:null,app:'Garmin',kind:'garmin',conf:1,
    adapter:{id:'garmin-export',app:'Garmin',kind:'garmin',level:'verified'},parcel:parcel,map:null,learn:null};
}
const garminView=()=>({activities:acts(),daily:ST.daily||{},gone:ST.extGone||[]});

/* Write one planned archive into the batch. */
function garminWrite(pf,batch){
  if(!ST.daily)ST.daily={};
  batch.acts=batch.acts||[]; batch.daily=batch.daily||[]; batch.was.daily=batch.was.daily||[];
  batch.claim={acts:(pf.claim||{}).acts||[],days:(pf.claim||{}).days||[]};
  bulkWrite(()=>{
    pf.acts.forEach(a=>{
      const id=uid();
      acts().push(Object.assign({id:id},a,{src:'Garmin',imp:batch.id}));
      batch.acts.push(id);
    });
    if((pf.fix||[]).length){
      const by={}; pf.fix.forEach(f=>by[f.ext]=f);
      acts().forEach(x=>{const f=x&&x.ext&&by[x.ext]; if(f){x.rpe=f.rpe;x.rpeRaw=f.rpeRaw;if('rpeWas' in x)x.rpeWas=null}});
    }
    acts().sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
    Object.keys(pf.days).forEach(d=>{
      const old=ST.daily[d];
      if(old)batch.was.daily.push(Object.assign({date:d},old));
      ST.daily[d]=Object.assign({},old||{},pf.days[d],{src:'Garmin',imp:batch.id});
      batch.daily.push(d);
    });
  });
  return{n:pf.n};
}

/* Undo's part for an archive. Called from undoImport(); a day another import
   has since rewritten is no longer this one's to remove. */
function garminUndo(b,out){
  /* what another, still standing archive also holds passes to it instead of
     being removed */
  const heir={acts:{},days:{}};
  (ST.imports||[]).forEach(o=>{if(o.id!==b.id&&o.claim){
    o.claim.acts.forEach(x=>{if(!heir.acts[x])heir.acts[x]=o});
    o.claim.days.forEach(x=>{if(!heir.days[x])heir.days[x]=o});
  }});
  const A={}; (b.acts||[]).forEach(x=>A[x]=1);
  if(ST.activities)ST.activities=ST.activities.filter(x=>{
    if(!A[x.id])return true;
    const o=x.ext&&heir.acts[x.ext];
    if(o){x.imp=o.id;(o.acts=o.acts||[]).push(x.id);return true}
    out.acts=(out.acts||0)+1; return false;
  });
  const daily=ST.daily||{};
  (b.daily||[]).forEach(d=>{
    if(!daily[d]||daily[d].imp!==b.id)return;
    const o=heir.days[d];
    if(o){daily[d].imp=o.id;(o.daily=o.daily||[]).push(d);return}
    delete daily[d];out.days=(out.days||0)+1;
  });
  ((b.was||{}).daily||[]).forEach(o=>{
    if(daily[o.date])return;
    const c=Object.assign({},o); delete c.date; daily[o.date]=c; out.back++;
  });
}
