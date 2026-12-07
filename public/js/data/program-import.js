/* OVERHUMAN — bringing a training program in from anywhere
   Six ways a plan arrives, one result: a draft the person checks and then
   opens in the plan builder, where it becomes an ordinary mesocycle.

     Hevy account   official API with the person's key, every folder and routine
     Hevy link      hevy.com/routine/… — the picture Hevy draws of it, read as a photo
     Picture        a screenshot, a photo of a sheet, "Save as image"
     PDF            its words
     Spreadsheet    .xlsx / .xls / .csv / .tsv — read here, exactly, by columns
     Text           pasted, or a .txt / .md file

   Pictures, PDFs and text are read by a model on the server
   (POST /api/import/structure, worker/import-ai.js): it copies what is on
   the page into a fixed JSON shape and nothing else. The shape is checked
   again here (domain/import-structure.js), every exercise is matched by the
   app's own rules (data/ex-match.js), and the person checks the result. With
   no model available — offline, over the day's limit — the read fails
   honestly and the person can try again or build the plan by hand; nothing
   weaker reads it behind their back. Spreadsheets and the Hevy API are
   already structured and need no model.

   pdf.js and SheetJS are vendored under js/vendor and loaded only when used. */

/* ---------- loading what each reader needs, once ---------- */
function loadScript(src,global){
  loadScript._p=loadScript._p||{};
  if(global&&window[global])return Promise.resolve(window[global]);
  if(!loadScript._p[src])loadScript._p[src]=new Promise((ok,no)=>{
    const s=document.createElement('script');s.src=src;
    s.onload=()=>(!global||window[global])?ok(window[global]):no(new Error('no global'));
    s.onerror=()=>{loadScript._p[src]=null;no(new Error('load failed'))};
    document.head.appendChild(s);
  });
  return loadScript._p[src];
}
const PI_PDF='js/vendor/pdfjs/pdf-3.11.174.min.js', PI_PDFW='js/vendor/pdfjs/pdf.worker-3.11.174.min.js';
const PI_XLSX='js/vendor/xlsx-0.18.5.min.js';

/* ---------- readers: a file in, a program out ---------- */
function piKind(file){
  const n=(file.name||'').toLowerCase(), t=(file.type||'').toLowerCase();
  if(/\.pdf$/.test(n)||t==='application/pdf')return'pdf';
  if(/\.(xlsx|xlsm|xls|ods|numbers)$/.test(n)||/spreadsheet|excel/.test(t))return'sheet';
  if(/\.(csv|tsv)$/.test(n)||t==='text/csv')return'csv';
  if(/^image\//.test(t)||/\.(png|jpe?g|heic|heif|webp)$/.test(n))return'image';
  return'text';
}
async function readPdfText(file){
  const lib=await loadScript(PI_PDF,'pdfjsLib');
  lib.GlobalWorkerOptions.workerSrc=PI_PDFW;
  const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  const lines=[];
  for(let p=1;p<=Math.min(doc.numPages,40);p++){
    const page=await doc.getPage(p), tc=await page.getTextContent();
    /* pdf.js gives runs of text with positions, not lines: a line is the runs
       that share a baseline, read left to right. */
    const rows=new Map();
    tc.items.forEach(it=>{
      if(!it.str||!it.str.trim())return;
      const y=Math.round(it.transform[5]/3)*3, x=it.transform[4];
      if(!rows.has(y))rows.set(y,[]);
      rows.get(y).push({x,s:it.str});
    });
    [...rows.keys()].sort((a,b)=>b-a).forEach(y=>lines.push(rows.get(y).sort((a,b)=>a.x-b.x).map(r=>r.s).join(' ')));
  }
  return lines.join('\n');
}
async function readSheetRows(file){
  const X=await loadScript(PI_XLSX,'XLSX');
  const wb=X.read(new Uint8Array(await file.arrayBuffer()),{type:'array'});
  /* Each sheet is read; a workbook with a sheet per day becomes a day per
     sheet when the sheet itself has no day column. */
  const out=[];
  wb.SheetNames.forEach(nm=>{
    const rows=X.utils.sheet_to_json(wb.Sheets[nm],{header:1,blankrows:false,defval:''});
    if(rows.length)out.push({name:nm,rows});
  });
  return out;
}
/* ---------- the model's reading ----------
   A phone photo is 3–8 MB; the reader needs none of that. Each picture is
   scaled to at most PI_IMG_EDGE on its long side and sent as JPEG, which
   keeps four pages well inside the server's limit and the text sharp. */
const PI_IMG_EDGE=1600, PI_IMG_Q=0.85;
async function piImageData(file){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
    const k=Math.min(1,PI_IMG_EDGE/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*k)); c.height=Math.max(1,Math.round(img.naturalHeight*k));
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',PI_IMG_Q);
  }finally{URL.revokeObjectURL(url)}
}
/* Why the last read failed, for the screen to say the true thing:
   offline · limit · unset · shape · down. */
let PI_WHY='';
class PiReadError extends Error{constructor(why){super('read:'+why);this.why=why}}
/* Text or pictures → the checked shape, or a PiReadError. */
async function piStructure(kind,text,images){
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new PiReadError('offline');
  let r=null;
  try{r=await api('import/structure',{method:'POST',body:{kind:kind||'auto',text:text||'',images:images||[]}})}
  catch(e){throw new PiReadError(e&&e.status===401?'signin':'down')}
  if(!r||r.off||!r.ok)throw new PiReadError(r&&r.reason||'down');
  /* checked again here: the client trusts no shape it did not check */
  const c=r.value&&r.value.kind==='workouts'?checkWorkoutsStructure(r.value):checkProgramStructure(r.value);
  if(!c.ok)throw new PiReadError('shape');
  return{kind:c.value.kind,value:c.value,flags:c.flags,model:r.model||''};
}
/* The checked program → the program the draft is made from. Each row keeps
   what the review screen shows beside it: the words as written, what is
   doubtful, how sure the reader was. */
function piFromStructure(v,flags){
  return{name:v.name||'',days:v.days.map((d,di)=>({name:d.name||'',weekday:d.weekday,items:d.items.map((it,ii)=>({
    name:it.name,raw:it.raw,sets:it.sets,repLow:it.repLow,repHigh:it.repHigh,rest:it.rest,rir:it.rir,rpe:it.rpe,
    superset:it.superset,note:it.note,conf:it.conf,track:it.track,minutes:it.minutes,km:it.km,
    flags:(flags||{})['d'+di+'.i'+ii]||[],bare:it.sets==null&&!it.track}))})),unknownText:v.unknownText||[]};
}
/* One file → {kind:'program', prog} or {kind:'workouts', value, flags}.
   onStep(stage) says what is happening: 'prepare' · 'read'. */
async function readProgramFile(file,onStep,kind){
  const k=piKind(file); onStep=onStep||(()=>{});
  if(k==='csv'){const t=parseTable(await file.text());return{kind:'program',prog:parseProgramTable([t.raw].concat(t.rows))}}
  if(k==='sheet'){
    const sheets=await readSheetRows(file), prog={name:(file.name||'').replace(/\.[^.]+$/,''),days:[]};
    sheets.forEach(sh=>{
      const p=parseProgramTable(sh.rows);
      /* A sheet that produced one unnamed day is a day named after the sheet. */
      if(p.days.length===1&&!p.days[0].name&&sheets.length>1)p.days[0].name=sh.name;
      prog.days=prog.days.concat(p.days);
    });
    return{kind:'program',prog};
  }
  onStep('prepare');
  const text=k==='pdf'?await readPdfText(file):(k==='image'?'':await file.text());
  const images=k==='image'?[await piImageData(file)]:[];
  onStep('read');
  return piReadResult(await piStructure(kind,text,images));
}
/* Several pictures of one program (a day a screenshot) in one read: the
   model sees the pages together, in the order they were picked. */
async function readProgramImages(files,onStep,kind){
  onStep=onStep||(()=>{});
  onStep('prepare');
  const images=[]; for(const f of files)images.push(await piImageData(f));
  onStep('read');
  return piReadResult(await piStructure(kind,'',images));
}
async function readProgramText(text,kind){return piReadResult(await piStructure(kind,text,[]))}
function piReadResult(r){
  return r.kind==='workouts'?{kind:'workouts',value:r.value,flags:r.flags,model:r.model}
    :{kind:'program',prog:piFromStructure(r.value,r.flags),model:r.model};
}

/* ---------- Hevy ---------- */
/* Why the last link failed, so the sheet can say the true thing:
   limit — the edge browser's free quota for today; parse — it rendered and
   held nothing we could read; none — there is no browser configured. */
let HEVY_WHY='none';
/* What the link said about itself even when nothing could be imported: the
   routine's real title and how many movements it holds, read from the page's
   head. Free, and true on every link. */
let HEVY_META=null;
async function readHevyAccount(key){
  const r=await api('import/hevy',{method:'POST',body:{key:String(key||'').trim()}});
  return parseHevyRoutines(r.routines,r.folders);
}
async function readHevyLink(url,onProgress){
  const r=await api('import/hevy-link',{method:'POST',body:{url:String(url||'').trim()}});
  HEVY_META=r.meta||null;
  /* The picture Hevy draws of the routine for link previews. Read with the
     same OCR as an imported screenshot, which is why this works at all: the
     page itself is a shell, but Hevy renders that preview on their server. */
  /* The picture Hevy draws of the routine for link previews, read like a
     screenshot: the page itself is a shell, but the preview is rendered on
     Hevy's side and holds the exercises, sets and reps. */
  if(r.image){
    try{
      const blob=await (await fetch(r.image)).blob();
      onProgress&&onProgress('read');
      const got=await readProgramImages([new File([blob],'hevy.jpg',{type:blob.type||'image/jpeg'})],null,'program');
      const prog=got.prog;
      if(prog&&prog.days&&prog.days.some(function(d){return(d.items||[]).length})){
        /* One routine, one day: the link's own title names it better than
           anything read off the picture. */
        if(HEVY_META&&HEVY_META.title&&prog.days.length===1&&!prog.days[0].name)prog.days[0].name=HEVY_META.title;
        if(HEVY_META&&HEVY_META.title&&!prog.name)prog.name=HEVY_META.title;
        return[prog];
      }
    }catch(e){if(e instanceof PiReadError)PI_WHY=e.why}
  }
  if(r.unreadable){HEVY_WHY=r.limited?'limit':(r.rendered?'parse':(r.browser?'parse':'none'));return null}
  /* The page opened in a real browser on the edge, but its data was not in a
     shape the reader could pick apart — so the server sent the words on the
     page instead. That is exactly what a person who selected all and copied
     would have pasted, and it is read the same way. */
  if(r.text&&(!r.routines||!r.routines.length)){
    try{const got=await readProgramText(r.text,'program');const prog=got.prog;
      return prog&&prog.days&&prog.days.length?[prog]:null}
    catch(e){if(e instanceof PiReadError)PI_WHY=e.why;return null}
  }
  return parseHevyRoutines(r.routines,r.folders);
}

/* ---------- names to exercises ----------
   exact: the same exercise by Hevy's table or by name
   guess: the closest name in the catalogue, shown to the person to confirm
   none:  nothing close; they pick one or create it                         */
const PI_EQUIP=['barbell','dumbbell','cable','machine','smith machine','kettlebell','band','bodyweight','ez bar','trap bar'];
function piWords(s){return fold(String(s||'').replace(/[()\-–,/]/g,' ')).split(/\s+/).filter(w=>w.length>1)}
/* How well a catalogue entry fits a name: shared words over all words, with
   a small push for the shorter of two equally fitting names, so "Barbell
   Bench Press" lands on Bench Press and not on Incline Barbell Bench Press. */
function piFit(name,ex){
  const a=new Set(piWords(name)), names=[ex.name].concat(typeof EXN!=='undefined'&&EXN[ex.id]?EXN[ex.id]:[]);
  let best=0;
  names.forEach(n=>{const b=new Set(piWords(n));let hit=0;a.forEach(w=>{if(b.has(w))hit++});
    /* One bare word ("Присідання") says nothing about the variant: every
       name holding it ties and catalogue order picks the standard lift. */
    const sc=a.size===1?hit:hit/Math.max(a.size,b.size||1)-(b.size>a.size?(b.size-a.size)*0.02:0);if(sc>best)best=sc});
  return best;
}
/* The draft the review screen edits: every item with its match
   (data/ex-match.js). Only an exact match carries an exercise; a similar one
   carries candidates and waits for the person — nothing is substituted. */
function programDraft(prog){
  /* `from` — the app the program came from, when the reader knows it: a
     program brought over from Hevy is filed with the others from there
     (draftToPlan, dirName). */
  return{name:prog.name||'',from:prog.source||'',days:(prog.days||[]).map((d,i)=>({name:d.name||('День '+(i+1)),items:d.items.map(it=>{
    let r=matchExercise(it.name,{aiIds:it.aiIds});
    /* nothing in the catalogue: a new exercise is proposed — or, when one of
       the person's own already has this name, that one is offered instead */
    let prop=null;
    if(r.status==='none'){
      prop=proposeNewExercise(it.name,it.aiNew||null); prop.ok=false;
      if(prop.twin){r={status:'similar',ex:null,cands:[prop.twin]};prop=null}
    }
    /* a warm-up or a cardio machine is one block of time, not sets */
    const timed=it.track==='dur'||it.track==='dist'?it.track:null;
    return{name:it.name,exId:r.status==='exact'?r.ex.id:null,how:r.status,cands:r.cands.map(e=>e.id),prop:prop,
      on:!(it.bare&&r.status!=='exact'),track:timed,minutes:timed?(it.minutes||null):null,km:timed==='dist'?(it.km||null):null,
      sets:timed?1:(it.sets||3),repLow:it.repLow||8,repHigh:it.repHigh||it.repLow||12,rest:it.rest||null,setsKnown:!!it.sets||!!timed,
      note:it.note||'',raw:it.raw||'',flags:(it.flags||[]).slice(),conf:it.conf==null?null:it.conf,
      rir:it.rir==null?null:it.rir,superset:it.superset||null};
  })}))};
}
/* Rows that still wait for the person: a similar match nobody has settled. */
function draftUnsettled(dr){
  const out=[];
  (dr&&dr.days||[]).forEach((d,di)=>d.items.forEach((it,ii)=>{
    if(!it.on||it.exId)return;
    if(it.how==='similar'||it.how==='none'&&!(it.prop&&it.prop.ok))out.push([di,ii]);
  }));
  return out;
}
/* The person confirmed the proposed new exercise for a row. */
function draftConfirmNew(it){
  if(!it||!it.prop)return false;
  it.prop.ok=true; it.on=true;
  return true;
}
/* The person settled a row with this exercise: the row is exact, and the
   name is theirs for every later import. */
function draftSettle(it,exId){
  if(!it||!exId)return false;
  it.exId=exId; it.how='exact'; it.on=true;
  rememberExAlias(it.name,exId);
  return true;
}
/* The reviewed draft as what the plan builder starts from. */
/* A movement the catalogue does not have becomes the lifter's own exercise
   rather than falling out of the program: the same path the Hevy history
   import uses (hevy.js), which also reuses one made earlier under the same
   name and guesses the muscle from the words. Returns how many were made. */
function piMakeMissing(dr){
  const made=[];
  dr.days.forEach(d=>d.items.forEach(it=>{
    if(!it.on||it.exId||it.how!=='none'||!(it.prop&&it.prop.ok))return;   // made only once the person confirmed it
    const ex=makeConfirmedExercise(it.prop,made);
    if(ex){it.exId=ex.id;it.how='new';rememberExAlias(it.name,ex.id)}
  }));
  if(made.length)save();
  return made;
}
function draftToPlan(dr){
  /* A Hevy folder is a program here (its routines are the days), so it keeps
     the folder's name and lands in a folder of its own kind, "Hevy", beside
     whatever else came from there (ui/screen-onboard.js, runStartNow). */
  return{name:dr.name||'',kind:'custom',src:'import',dirName:dr.from==='hevy'?'Hevy':'',
    days:dr.days.map(d=>({name:d.name,slots:d.items.filter(it=>it.on&&it.exId&&it.how!=='similar').map(it=>{
      const ex=exById(it.exId), tk=ex?exTrack(ex):'wr';
      /* a block of time keeps its minutes as written, or the kind's default */
      if(tk==='dur'||tk==='dist'){
        const ts=trackSlot(tk), s={exId:it.exId,sets:1,repLow:1,repHigh:1,sec:it.minutes>0?Math.round(it.minutes*60):ts.sec};
        if(tk==='dist'&&it.km>0)s.km=it.km;
        return s;
      }
      const s={exId:it.exId,sets:clamp(it.sets,1,10),repLow:clamp(it.repLow,1,50),repHigh:clamp(Math.max(it.repHigh,it.repLow),1,60)};
      if(it.rest)s.rest=it.rest;
      if(it.note)s.note=String(it.note).slice(0,200);
      return s;
    })})).filter(d=>d.slots.length)};
}
