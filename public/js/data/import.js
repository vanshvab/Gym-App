/* OVERHUMAN — import: the registry and the router
   One way in for every file from every app. A file is read, recognised,
   described — and written only after the person has agreed to what was found.

   AN ADAPTER is what the router knows a kind of file by:

     id      unique
     app     the name shown to the person and stored on every record written
     kind    'workouts' | 'body' | 'food' | 'mixed'
     level   'verified'    a real export was held and tested
             'unconfirmed' known from documented column names only: the
                           mapping is shown and confirmed field by field first
             'learned'     taught by this person through the mapper
     sniff(head, rows)     0..1, or null when the file is not its own. `head`
                           is the header lower-cased and trimmed, `rows` the
                           first twenty rows.
     read(table)           PURE. The file as a parcel of records in this app's
                           shapes (domain/imports.js), with the counts the
                           confirmation shows. Throws to refuse a file.
     run(text, batch, choices)
                           writes, and records everything it wrote into the
                           batch so that undo takes back exactly this file.
                           Returns a plain result for the screen.
     map                   the field mapping, when the adapter is a row of the
                           format table or a taught mapping

   Three places adapters come from, asked in this order:
     ST.importMaps           what this person taught the app
     IMPORT_FORMATS          the table in domain/import-formats.js — a new app
                             is a row there, not code here
     registerImporter(a)     code, for a file a table row cannot describe
*/

const IMPORTERS=[];
function registerImporter(a){
  if(!a||!a.id||!a.app||!a.kind||typeof a.sniff!=='function'||typeof a.read!=='function')
    throw new Error('importer: id, app, kind, sniff and read are required');
  if(!a.level)a.level='verified';
  if(typeof a.run!=='function')a.run=(text,batch,choices)=>importRunOne(a,text,batch,choices);
  IMPORTERS.push(a);
  return a;
}
/* A row of the format table, or a taught mapping, as an adapter. */
function tableAdapter(fmt){
  const map={cols:fmt.cols,order:fmt.order,wUnit:fmt.wUnit,eUnit:fmt.eUnit,basis:fmt.basis,dUnit:fmt.dUnit};
  const a={id:fmt.id,app:fmt.app,kind:fmt.kind,level:fmt.level,map:map,from:fmt.from||null,
    sniff:fmt.sig?(head=>tableSig(head)===fmt.sig?0.99:null):((head,rows)=>formatConfidence(fmt,head,rows)),
    read:fmt.kind==='workouts'?(tbl=>peekWorkouts(tbl,map,fmt.app)):(tbl=>readDays(tbl,map,fmt.app))};
  a.run=fmt.kind==='workouts'?((text,batch)=>workoutsRun(text,batch,a))
                             :((text,batch,choices)=>importRunOne(a,text,batch,choices));
  return a;
}
const learnedAdapter=m=>tableAdapter(Object.assign({},m,{id:'learned:'+m.sig,level:'learned'}));
function importAdapters(){
  return (ST.importMaps||[]).map(learnedAdapter).concat(IMPORT_FORMATS.map(tableAdapter)).concat(IMPORTERS);
}
const importAdapter=id=>importAdapters().find(a=>a.id===id)||null;

/* ---------- which adapter ----------
   Every adapter is asked; the surest answer at or above SNIFF_MIN wins. A
   mapping the person taught outranks the table: he has seen that file and
   said what it is. Nothing at or above the line: nobody claims the file, and
   it goes to the mapper rather than to the least unlikely guess. */
const SNIFF_MIN=0.6;
function importSniff(tbl){
  let best=null; const rows=tbl.rows.slice(0,20);
  importAdapters().forEach(a=>{
    let c=null; try{c=a.sniff(tbl.head,rows)}catch(e){c=null}
    if(c==null||!(c>=SNIFF_MIN))return;
    const rank=c+(a.level==='learned'?1:0);
    if(!best||rank>best.rank)best={adapter:a,conf:c,rank:rank};
  });
  return best;
}

/* ---------- one file, looked at ----------
   status  'ready'    recognised and read: parcel holds what is in it
           'confirm'  an unconfirmed format: the mapping must be confirmed
           'guess'    nobody's format, but the column names say enough to
                      propose a mapping — the mapper opens pre-filled
           'unknown'  nothing recognised: the mapper opens empty
           'error'    not a table, or refused by its reader; err says why
   Nothing is written here. */
function importInspect(name,text){
  const table=typeof rideFromTable==='function'?rideFromTable(name,text):null; if(table)return table;      // TrainingPeaks: workouts, not sets
  const f={name:String(name||'файл'),text:text,tbl:null,status:'error',err:null,
           adapter:null,parcel:null,map:null,learn:null,app:'',kind:null,conf:0};
  let tbl; try{tbl=parseTable(text)}catch(e){f.err='файл не читається як таблиця';return f}
  f.tbl=tbl;
  if(!tbl.head.length||!tbl.rows.length){f.err='файл порожній або це не таблиця CSV';return f}
  if(tbl.head.indexOf('overhuman_summary')>=0){f.err=t('imp.ownSummary');return f}
  const hit=importSniff(tbl);
  if(hit){
    const a=hit.adapter;
    f.adapter=a; f.app=a.app; f.kind=a.kind; f.conf=hit.conf;
    if(a.level==='unconfirmed'){
      const cols={}; Object.keys(a.map.cols).forEach(k=>{if(tbl.head.indexOf(a.map.cols[k])>=0)cols[k]=a.map.cols[k]});
      f.map={app:a.app,cols:cols,order:a.map.order,wUnit:a.map.wUnit,eUnit:a.map.eUnit,basis:a.map.basis};
      f.status='confirm';
      return f;
    }
    return importRead(f);
  }
  const cols=guessMapping(tbl.head);
  f.map={app:'',cols:cols};
  f.status=Object.keys(cols).length?'guess':'unknown';
  return f;
}
/* A workbook read with the vendored SheetJS (`X`, js/vendor/xlsx-0.18.5.min.js,
   Apache-2.0): every sheet as rows of text, a date cell (Excel's day number
   under a date format) as YYYY-MM-DD, so parseDay reads it with no guessing. */
function xlsxSheets(X,bytes){
  const wb=X.read(bytes,{type:'array',dateNF:'yyyy-mm-dd'});
  return wb.SheetNames.map(nm=>({name:nm,
    rows:X.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:false,blankrows:false,defval:'',dateNF:'yyyy-mm-dd'})}));
}
/* A workbook's tables, each looked at like a picked file. What the workbook
   holds and is not taken rides on its first table (`left`), for the preview
   to say. */
function importWorkbookFiles(name,sheets){
  const w=workbookTables(name,sheets);
  const files=w.tables.map(tb=>importInspect(tb.name,tb.text));
  if(files.length&&w.left.length)files[0].left=w.left;
  return files;
}
/* A document: text with no table an adapter knows (a PDF, a Word or EPUB
   file, prose, JSON or XML with no list of records, a picture). It stays on
   the list, saying what it is, and the AI read is offered for it
   (ui/screen-import.js importDocCard). `text` is what was read out of it;
   `blob` the file itself, for the readers that take the file (PDF, picture). */
function importDoc(name,kind,text,o){
  o=o||{};
  return{name:String(name||''),text:'',tbl:null,status:'doc',err:null,adapter:null,parcel:null,map:null,learn:null,app:'',kind:null,conf:0,
    doc:{kind:kind,chars:String(text||'').length,pages:o.pages||0},docText:String(text||''),blob:o.blob||null};
}
/* A document's text: a table in it that an adapter recognises comes in like
   a file of its own; with none, the document is offered to the AI read. */
function importDocFiles(name,kind,text,o){
  const ready=docTables(text).map((tb,i,all)=>importInspect(all.length>1?name+' › '+(i+1):name,tb)).filter(f=>f.status==='ready');
  return ready.length?ready:[importDoc(name,kind,text,o)];
}
/* Text of any kind, by what it holds: JSON records and anything that splits
   into a table go to the adapters (and the column mapper); XML, HTML, prose
   and JSON with no records are documents. */
function importTextAny(name,text,blob){
  const s=String(text||'').replace(/^\uFEFF/,''), lead=s.trimStart().slice(0,1);
  if(lead==='{'||lead==='['){
    const csv=jsonTable(s);
    return csv?[importInspect(name,csv)]:[importDoc(name,'json',s,{blob:blob})];
  }
  if(lead==='<')return importDocFiles(name,/<html|<!doctype html/i.test(s.slice(0,400))?'html':'xml',htmlText(s),{blob:blob});
  if(looksTabular(s))return[importInspect(name,s)];
  return importDocFiles(name,'text',s,{blob:blob});
}
function importRead(f){
  try{f.parcel=f.adapter.read(f.tbl);f.status='ready';f.err=null}
  catch(e){f.parcel=null;f.status='error';f.err=(e&&e.message)||'не вдалося прочитати'}
  return f;
}
/* The person's answer to "which column is which". Returns the codes of what
   still stops it (domain/imports.js, checkMapping), or [] when the file is
   now read. The mapping is remembered only when the import it belongs to is
   accepted: a mapping that produced nonsense must not be what the next file
   of that shape is silently read by. */
function importUseMapping(f,map){
  const bad=checkMapping(map,f.tbl);
  if(!String(map.app||'').trim())bad.push('app');
  if(bad.length)return bad;
  const m=settleMapping(map,f.tbl).map, cols={};
  Object.keys(m.cols).forEach(k=>{if(m.cols[k])cols[k]=m.cols[k]});
  const rec={sig:tableSig(f.tbl.head),app:String(map.app).trim().slice(0,40),kind:mapKind(m),
             cols:cols,order:m.order||null,wUnit:m.wUnit||null,eUnit:m.eUnit||null,basis:m.basis||null,at:stampAt()};
  const was={status:f.status,adapter:f.adapter,app:f.app,kind:f.kind};
  f.adapter=learnedAdapter(rec); f.app=rec.app; f.kind=rec.kind;
  importRead(f);
  if(f.status==='error'){const e=f.err;Object.assign(f,was);f.err=null;return['read:'+e]}
  f.learn=rec;
  return[];
}
function learnMapping(rec){
  /* When it was taught. A format forgotten earlier left a tombstone, and a
     tombstone cannot be deleted — a delete does not travel between devices.
     This is what tells the merge that the person put this one back after
     that (syncSweepGone in data/sync.js). */
  rec.at=stampAt();
  ST.importMaps=[rec].concat((ST.importMaps||[]).filter(m=>m.sig!==rec.sig)).slice(0,40);
}
function forgetMapping(sig){
  /* The deletion is written down, or the other device teaches this one the
     same format again on the next merge. The signature is the id here. */
  dropRec('impmap',sig);
  ST.importMaps=(ST.importMaps||[]).filter(m=>m.sig!==sig);
  return save();
}

/* ---------- several files as one import ---------- */
/* By the day each begins, not by the order they were picked: the plan below
   applies them one after another, and "what is already there" should mean
   what came earlier in the person's life, not earlier in a file dialog. */
function importOrder(files){
  return files.filter(f=>f.status==='ready'&&f.parcel).map((f,i)=>[f,i])
    .sort((a,b)=>{const x=a[0].parcel.from||'9',y=b[0].parcel.from||'9';return x<y?-1:(x>y?1:a[1]-b[1])})
    .map(x=>x[0]);
}
const importView=()=>({bw:ST.profile.bw||[],ms:ST.profile.ms||[],food:ST.food.log,sessions:ST.sessions});
const planFiles=ordered=>ordered.map(f=>({name:f.name,app:f.app,kind:f.kind,parcel:f.parcel}));
/* What accepting these files would do. Writes nothing. */
/* A Garmin archive is not a table: it has its own plan (domain/garmin.js)
   and sits in plan.files at its own place in the order, so the preview and
   the commit read every file the same way by index. */
function importPlan(files,choices){
  choices=choices||{};
  const ordered=importOrder(files), tables=ordered.filter(f=>f.kind!=='garmin'&&f.kind!=='rides'&&f.kind!=='plans');
  const plan=planImport(importView(),planFiles(tables),choices), byFile=new Map();
  tables.forEach((f,i)=>byFile.set(f,plan.files[i]));
  const taken=[];
  plan.files=ordered.map(f=>{
    if(byFile.has(f))return byFile.get(f);
    if(f.kind==='rides')return ridePlanFile(f,choices);
    if(f.kind==='plans')return planPlanFile(f);
    const pf=garminPlanFile(f,choices,taken);
    pf.acts.forEach(a=>taken.push(a.ext));
    return pf;
  });
  plan.ordered=ordered;
  return plan;
}
function garminPlanFile(f,choices,taken){
  const want={acts:choices['garmin:acts']!=='off',days:choices['garmin:days']!=='off'};
  const g=garminPlan(garminView(),f.parcel,want,taken);
  return{name:f.name,app:f.app,kind:'garmin',acts:g.acts,days:g.days,claim:g.claim,fix:g.fix,fill:g.fill,want:want,partial:[],
    n:Object.assign({sess:0,sessSame:0,sessSameDay:0,bw:0,bwRep:0,bwSame:0,ms:0,food:0,foodRep:0,foodSame:0},g.n)};
}
const batchKind=k=>k==='body'?'measures':k;

/* Write one planned file. Everything goes through the same small functions a
   single entry uses, and into the batch. */
function importApply(pf,batch){
  const app=pf.app, was=batch.was;
  bulkWrite(()=>{
    pf.acts.bw.forEach(x=>{
      if(x.rep){const old=ST.profile.bw.find(b=>b.date===x.date);if(old)was.bw.push(Object.assign({},old))}
      addBW(x.kg,x.date);
      const rec=ST.profile.bw.find(b=>b.date===x.date);
      rec.src=app; rec.imp=batch.id; batch.bw.push(x.date);
    });
    const byDate={}; pf.acts.ms.forEach(x=>(byDate[x.date]=byDate[x.date]||[]).push(x));
    Object.keys(byDate).forEach(d=>{
      const had=(ST.profile.ms||[]).find(r=>r.date===d), rec={date:d};
      byDate[d].forEach(x=>{
        if(x.rep&&had&&had[x.k]!=null)
          was.ms.push({date:d,k:x.k,v:had[x.k],src:(had.src&&had.src[x.k])||null,imp:(had.imp&&had.imp[x.k])||null});
        rec[x.k]=x.v;
      });
      const row=addMeasure(rec);
      row.src=row.src||{}; row.imp=row.imp||{};
      byDate[d].forEach(x=>{row.src[x.k]=app;row.imp[x.k]=batch.id;batch.msf.push([d,x.k])});
      if(!had)batch.ms.push(d);
    });
    /* a day of food that lost to this file leaves whole, into the batch */
    if(pf.acts.foodDrop.length){
      const D={}; pf.acts.foodDrop.forEach(d=>D[d]=1);
      ST.food.log=ST.food.log.filter(x=>{if(D[x.date]){dropRec('food',x.id);was.food.push(x);return false}return true});
    }
    /* the shape addFood() writes, plus where it came from. Not through
       addFood itself: that puts a food first among the recently eaten, and a
       history from another app is not what was eaten last. Its foods stand
       after those (recentImported, once the files are in). */
    pf.acts.food.forEach(x=>{
      const id=uid();
      /* the clock as every entry carries it, minutes since midnight (audit N1);
         fibre and alcohol per 100 g where the file has them, as addFood keeps `nut` (N2) */
      const e={id:id,date:x.date,name:x.name,g:x.g,per:x.per,meal:x.meal||'Прийом',code:null,
               src:app,imp:batch.id,t:x.t?clockMin(x.t):null};
      if(x.nut&&Object.keys(x.nut).length)e.nut=x.nut;
      ST.food.log.push(e);
      batch.food.push(id);
    });
  });
  return{n:pf.n};
}
/* run() of an adapter that has only read(): one file, on its own. */
function importRunOne(a,text,batch,choices){
  const parcel=a.read(parseTable(text));           // refuses here, before anything is written
  const plan=planImport(importView(),[{name:batch.name,app:a.app,kind:a.kind,parcel:parcel}],choices);
  const res=importApply(plan.files[0],batch);
  recentImported(ST.food); judgeFoodDays(); save();
  res.bad=parcel.bad||0; res.overlaps=plan.overlaps; res.plan=plan.files[0];
  return res;
}
/* Accept: every ready file, in order, as one operation. Either all of it is
   written or none of it — whatever goes wrong half-way, the store is put back
   as it was and the error is the caller's to show. */
function importCommit(files,choices){
  const plan=importPlan(files,choices), ordered=plan.ordered;
  if(!ordered.length)return null;
  const snap=JSON.stringify(ST), group='g'+uid(), results=[];
  try{
    bulkWrite(()=>{
      ordered.forEach((f,i)=>{
        const pf=plan.files[i];
        if(f.kind==='plans'&&!pf.n.plans)return;                    // every file refused: no empty line in the ledger
        const batch=newImportBatch(batchKind(f.kind),f.name,{app:f.app,group:group});
        const res=f.kind==='workouts'?f.adapter.run(f.text,batch)
          :(f.kind==='garmin'?garminWrite(pf,batch):f.kind==='rides'?rideWrite(pf,batch):f.kind==='plans'?planWrite(pf,batch):importApply(pf,batch));
        res.plan=pf; res.batch=batch.id; res.file=f.name; res.app=f.app; res.kind=f.kind;
        res.bad=f.parcel.bad||0; res.oddKg=f.parcel.oddKg||0; res.multiKg=f.parcel.multiKg||0;
        results.push(res);
        if(f.learn)learnMapping(f.learn);
      });
      recentImported(ST.food);
      judgeFoodDays();
    });
  }catch(e){
    ST=JSON.parse(snap); save();
    throw e;
  }
  /* bulkWrite's save can be refused — the browser's storage is full — and
     that does not throw. An import that lives only in memory is gone on the
     next reload while the screen said it was done, so it is put back and
     said so. */
  if(!save()){
    ST=JSON.parse(snap); save();
    throw new Error(typeof storeApp==='function'&&storeApp()?t('imp.fullApp'):'пам’ять браузера заповнена — імпорт не вміщається');
  }
  /* the days this import wrote that the store now holds as incomplete */
  const mine={}; results.forEach(r=>{mine[r.batch]=1});
  const days={}; ST.food.log.forEach(x=>{if(mine[x.imp])days[x.date]=1});
  const partial=excludedDays().filter(d=>days[d.date]);
  const frag=[]; results.forEach(r=>(r.frag||[]).forEach(x=>frag.push(x)));
  /* Sets whose numbers could not be believed. They are in the diary and out
     of every count until the lifter says otherwise, so the result screen has
     to show them — a mark nobody is shown is a mark that does nothing. */
  const odd=[]; results.forEach(r=>(r.odd||[]).forEach(x=>odd.push(x)));
  results.forEach(r=>{if(r.kind==='rides')traceSave(r.plan.traces)});      // only once the state itself is saved
  return{group:group,results:results,overlaps:plan.overlaps,partial:partial,frag:frag,odd:odd};
}
/* Sessions deleted outright — fragments the lifter did not want kept. */
function dropSessions(ids){
  const D={}; ids.forEach(id=>D[id]=1);
  const n=ST.sessions.length;
  ids.forEach(id=>dropRec('sess',id));
  ST.sessions=ST.sessions.filter(s=>!D[s.id]);
  save();
  return n-ST.sessions.length;
}
/* The lifter's word on one fragment: it is a session after all. */
function setSessionCounted(id,yes){
  const s=ST.sessions.find(x=>x.id===id); if(!s)return false;
  s.frag=Object.assign({},s.frag||{why:'sets'},{ok:!!yes,by:'me'});
  return save();
}
