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
  /* the days on snow: their runs are in the file alone (domain/snow-runs.js) */
  const hills=new Set(), snow=[];
  src.acts.forEach(a=>{if(a&&a.beginTimestamp&&snowKey(a.activityType))hills.add(Math.round(a.beginTimestamp/1000))});
  const fits=[]; let fitSkipped=0;
  for(const fz of fitzips){
    if(!want.size&&!hills.size)break;
    if(fz.method!==0&&fz.size>ZIP_INNER_MAX){fitSkipped++;continue}
    let inner; try{inner=await z.open(fz)}catch(err){continue}
    const list=inner.entries.filter(e=>/\.fit$/i.test(e.name)&&e.size>=GARMIN_FIT_MIN&&e.size<=GARMIN_FIT_MAX);
    for(let i=0;i<list.length&&(want.size||hills.size);i++){
      if(i%100===0)step('fit',i,list.length);
      let f, u8; try{u8=await inner.read(list[i]);f=fitRead(u8,{strengthOnly:true})}catch(err){continue}
      if(f&&f.type===FIT_ACTIVITY&&snowKey(fitSportKey(f.sport,f.sub))){
        let o=null; try{o=fitActivity(u8)}catch(err){}
        const l=o&&o.legs.find(x=>x.start!=null), at=l&&[...hills].find(s=>Math.abs(s-l.start)<=120);
        if(at!=null){hills.delete(at);l.recs=l.recs.map(r=>({t:r.t,alt:r.alt,v:r.v,km:r.km}));snow.push(o)}
        continue;
      }
      if(!fitIsStrength(f)||!f.start)continue;
      const k=near(f.start); if(k==null)continue;
      want.delete(k); fits.push(f);
    }
  }
  const p=garminParcel(src,fits,snow);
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
    /* what an activity already here lacks, from the archive; written down so
       undo takes exactly that back off (audit G2) */
    if((pf.fill||[]).length){
      const by={}, twin={}, tk={}; pf.fill.forEach(f=>{by[f.ext]=f.f;if(f.src)twin[f.ext]=f.src;if(f.take)tk[f.ext]=f});
      batch.filled=batch.filled||[];
      acts().forEach(x=>{const f=x&&x.ext&&by[x.ext]; if(!f)return;
        const keys=Object.keys(f).filter(k=>x[k]===undefined||x[k]===null||x[k]==='');
        keys.forEach(k=>{x[k]=f[k]});
        /* the watch's way in place of the phone's: the phone's is kept for undo */
        const t=tk[x.ext], was={}; if(t)Object.keys(t.take).forEach(k=>{if(x[k]===t.was[k]){was[k]=x[k];x[k]=t.take[k];keys.push(k)}});
        const back=Object.keys(was).length?{was:was}:{};
        const src=twin[x.ext]; if(src&&actExts(x).indexOf(src)<0)x.srcs=(x.srcs||[]).concat({ext:src,app:'Garmin'});
        if(keys.length||src)batch.filled.push(Object.assign(src?{id:x.id,keys:keys,src:src}:{id:x.id,keys:keys},back));
      });
    }
    acts().sort((x,y)=>(x.date+(x.t||''))<(y.date+(y.t||''))?1:-1);
    Object.keys(pf.days).forEach(d=>{
      const old=ST.daily[d];
      if(old)batch.was.daily.push(Object.assign({date:d},old));
      ST.daily[d]=Object.assign({},old||{},pf.days[d],{src:'Garmin',imp:batch.id});
      batch.daily.push(d);
    });
    garminSessions(batch);
  });
  return{n:pf.n};
}

/* ---------- the watch's strength sets, as workouts (audit G3, 15 Dec) ----------
   The sets a watch logged in the years before Hevy sat on the activities, read by the activity
   card alone. Volume against MEV and MRV, records, e1RM and the exercise
   history read workouts, so for them that time was empty, and a lifter who
   logs only on a Garmin had no training history at all.

   A strength activity becomes a workout of its own (`src: 'Garmin'`, the
   activity's `ext`) when:
     - the day has no workout from Hevy, the logger or any other source:
       those were logged set by set and are the better record of the day
       (the same rule that counts the activity once, actsIn in
       domain/activities.js);
     - it has sets from the FIT file — the summary alone says "3 sets, 37
       reps, top 12 kg", which is not three sets anybody can count;
     - the watch's exercise is one of ours for certain (gxResolve exact: the
       person's own answer or Garmin's table). A row not yet named waits for
       the person and is left out, never guessed.
   It goes into this import's ledger, so undo takes it back with the archive.
   The activity stays as it is. */
function garminSessions(batch){
  if(typeof gxResolve!=='function')return 0;
  const days={}, have={};
  ST.sessions.forEach(s=>{if(s.src==='Garmin'){if(s.ext)have[s.ext]=1}else days[s.date]=1});
  let n=0;
  acts().forEach(a=>{
    if(!a||a.type!=='strength'||!a.ext||have[a.ext]||days[a.date]||!Array.isArray(a.ex))return;
    const entries=[];
    a.ex.forEach(e=>{
      if(!e||!Array.isArray(e.s)||!e.s.length)return;
      const r=gxResolve(e); if(r.status!=='exact'||!exById(r.id))return;
      const sets=e.s.filter(x=>Array.isArray(x)&&(+x[0]>0||+x[1]>0))
        .map(x=>({w:+x[1]||0,reps:Math.round(+x[0]||0),rir:'',done:true,warm:false,fail:false}));
      if(!sets.length)return;
      entries.push({exId:r.id,v:null,sets:sets,note:'',rest:ST.settings.rest,fb:null,ss:null});
    });
    if(!entries.length)return;
    const id=uid(), started=new Date(a.date+'T'+(a.t||'00:00')+':00').getTime();
    ST.sessions.push({id:id,date:a.date,started:isFinite(started)?started:null,mesoId:null,week:0,dayIdx:0,
      dayName:a.name||'Garmin',durationMin:Math.round(+a.dur||0),entries:entries,
      src:'Garmin',ext:a.ext,imp:batch.id});
    (batch.sessions=batch.sessions||[]).push(id);
    have[a.ext]=1; n++;
  });
  if(n)ST.sessions.sort((x,y)=>x.date<y.date?1:-1);
  batch.gsess=n;
  return n;
}

/* Undo's part for an archive. Called from undoImport(); a day another import
   has since rewritten is no longer this one's to remove. */
function garminUndo(b,out){
  /* what another, still standing archive also holds passes to it instead of
     being removed */
  const heir={acts:{},days:{}};
  (ST.imports||[]).forEach(o=>{if(o.id!==b.id&&!o.undone&&o.claim){
    o.claim.acts.forEach(x=>{if(!heir.acts[x])heir.acts[x]=o});
    o.claim.days.forEach(x=>{if(!heir.days[x])heir.days[x]=o});
  }});
  const noTrack=ext=>{if(typeof trackDel==='function')trackDel(ext).catch(()=>{})};
  const A={}; (b.acts||[]).forEach(x=>A[x]=1);
  const gone=[];                     // files whose workout goes: their charts go too
  if(ST.activities)ST.activities=ST.activities.filter(x=>{
    if(!A[x.id])return true;
    const o=x.ext&&heir.acts[x.ext];
    if(o){x.imp=o.id;(o.acts=o.acts||[]).push(x.id);return true}
    /* a deletion, written down so the next sync does not join it back (audit G1);
       not ST.extGone, which would stop the same archive being imported again */
    if(x.ext)noTrack(x.ext);            // and where it went (data/map-store.js)
    gone.push(...actExts(x)); dropRec('act',x.id); out.acts=(out.acts||0)+1; return false;
  });
  const daily=ST.daily||{};
  (b.daily||[]).forEach(d=>{
    if(!daily[d]||daily[d].imp!==b.id)return;
    const o=heir.days[d];
    if(o){daily[d].imp=o.id;(o.daily=o.daily||[]).push(d);return}
    /* No id to name in a tombstone: the batch's own `undone` mark is the
       one, and the merge takes out any day still carrying its `imp`
       (syncSweepUndone in data/sync.js). */
    delete daily[d];out.days=(out.days||0)+1;
  });
  /* what this archive filled in on an activity that was here before it */
  (b.filled||[]).forEach(f=>{
    const x=(ST.activities||[]).find(a=>a.id===f.id); if(!x)return;
    f.keys.forEach(k=>{x[k]=f.was&&f.was[k]!=null?f.was[k]:null});      // what the phone had before a watch's way took its place
    if(f.src)noTrack(f.src);
    if(f.src){x.srcs=(x.srcs||[]).filter(s=>s&&s.ext!==f.src);gone.push(f.src)}
  });
  if(typeof traceDrop==='function')traceDrop(gone);
  ((b.was||{}).daily||[]).forEach(o=>{
    if(daily[o.date])return;
    const c=Object.assign({},o); delete c.date; daily[o.date]=c; out.back++;
  });
}
