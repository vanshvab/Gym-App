/* OVERHUMAN — bringing a training program in from anywhere
   Six ways a plan arrives, one result: a draft the person checks and then
   opens in the plan builder, where it becomes an ordinary mesocycle.

     Hevy account   official API with the person's key, every folder and routine
     Hevy link      hevy.com/routine/… or /folder/…, read where Hevy allows it
     Picture        a screenshot or "Save as image" — read on the phone (OCR)
     PDF            the text inside it
     Spreadsheet    .xlsx / .xls / .csv / .tsv
     Text           pasted, or a .txt / .md file

   Everything heavy is loaded only when used and kept by the service worker
   afterwards, the way the barcode reader is: pdf.js, SheetJS and Tesseract are
   vendored under js/vendor (Apache 2.0 / MIT, LICENSES.md) and nothing is
   fetched from a CDN. A picture is read on the device: it never leaves it.  */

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
const PI_OCR='js/vendor/tesseract/tesseract-5.1.1.min.js';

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
/* How many columns the last picture turned out to have, so the sheet can
   say what it did rather than silently re-ordering someone's page. */
let PI_COLS=1;
async function readImageText(file,onProgress,langs){
  const T=await loadScript(PI_OCR,'Tesseract');
  const base=new URL('js/vendor/tesseract/',location.href).href;
  const w=await T.createWorker(langs||['eng'],1,{
    workerPath:base+'worker-5.1.1.min.js',corePath:base+'core/',langPath:base+'lang/',gzip:true,
    workerBlobURL:false,logger:m=>{if(onProgress&&m.status==='recognizing text')onProgress(m.progress)}});
  try{
    /* Word boxes, not just the string: Tesseract builds its string by
       sweeping each band of the page left to right, which is the reading
       order of a one-column screenshot and nobody's reading order on a
       Hevy "save as image", where six days sit in three columns. The words
       are put back into reading order in domain/ocr-columns.js. */
    const r=await w.recognize(file,{},{text:true,blocks:true});
    const words=[];
    (r.data.blocks||[]).forEach(function(b){
      (b.paragraphs||[]).forEach(function(p){
        (p.lines||[]).forEach(function(l){
          (l.words||[]).forEach(function(x){
            const bb=x.bbox||{};
            if(x.text&&bb.x1>bb.x0)words.push({text:x.text,x0:bb.x0,x1:bb.x1,y0:bb.y0,y1:bb.y1,c:x.confidence});
          });
        });
      });
    });
    /* No boxes — an older core, or a picture it could not lay out — leaves
       the flat text, which is what this did before and is right for the
       single-column case either way. */
    if(words.length<2)return r.data.text||'';
    PI_COLS=ocrColumnCount(words);
    return ocrReadingOrder(words)||r.data.text||'';
  }
  finally{w.terminate()}
}
/* Whether a read is worth keeping. A picture that gave one exercise, or
   none, is a picture that was not read — not a program with one exercise in
   it. That is the only thing that decides whether the model is asked. */
function piThin(prog){
  if(!prog||!prog.days)return true;
  let n=0, sure=0;
  prog.days.forEach(function(d){(d.items||[]).forEach(function(i){n++;if(i.sets!=null)sure++})});
  return n<3||sure<2;
}
/* The model gets the picture only after the phone has tried and come back
   with little. It is a fallback, and it is allowed to lose: whatever it
   returns goes through the same reader as a paste, and the better of the two
   results is kept rather than the newer one. */
/* How much of a read is usable: exercises that came with a set count. */
function piScore(prog){let n=0;(prog&&prog.days||[]).forEach(function(d){(d.items||[]).forEach(function(i){if(i.sets!=null)n++})});return n}
async function readImageSmart(file,onProgress){
  /* English first. Reading with the Ukrainian model alongside turned
     "3 sets" into "зеїв" and "2 sets" into "герб" on an English screenshot —
     the digit read as a Cyrillic letter — and every such line stopped being
     a set count. A picture that is in Ukrainian comes back thin from the
     English pass, and only then is it read again with both. */
  let ocrText=await readImageText(file,onProgress,['eng']);
  let own=parseProgramText(ocrText);
  if(piThin(own)){
    try{
      const t2=await readImageText(file,onProgress,['ukr','eng']), p2=parseProgramText(t2);
      if(piScore(p2)>piScore(own)){ocrText=t2;own=p2}
    }catch(e){}
  }
  if(!piThin(own))return own;
  try{
    const b64=await new Promise(function(res,rej){
      const r=new FileReader();r.onload=function(){res(r.result)};r.onerror=rej;r.readAsDataURL(file);
    });
    const r=await api('import/vision',{method:'POST',body:{image:b64}});
    if(r&&r.off&&r.reason==='limit'&&typeof toast==='function')
      toast('Ліміт помічника на сьогодні вичерпано',
        {kind:'info',sub:'Читаю на телефоні — трохи гірше, але працює'});
    if(r&&r.text){
      /* Not "the better of two" but one made of both: structure from the
         model, words from the reader. An exercise the OCR never saw does
         not enter the program — see domain/read-merge.js. */
      const m=mergeReads(ocrText,own,parseProgramText(r.text));
      if(m.dropped&&typeof toast==='function')
        toast(tr('Пропущено назв, яких немає на картинці')+': '+m.dropped,
          {kind:'info',sub:tr('Решту звірено з тим, що видно')});
      return m.prog;
    }
  }catch(e){}
  return own;
}
async function readProgramFile(file,onProgress){
  const k=piKind(file);
  if(k==='pdf')return parseProgramText(await readPdfText(file));
  if(k==='image')return readImageSmart(file,onProgress);
  if(k==='csv'){const t=parseTable(await file.text());return parseProgramTable([t.raw].concat(t.rows))}
  if(k==='sheet'){
    const sheets=await readSheetRows(file), prog={name:(file.name||'').replace(/\.[^.]+$/,''),days:[]};
    sheets.forEach(sh=>{
      const p=parseProgramTable(sh.rows);
      /* A sheet that produced one unnamed day is a day named after the sheet. */
      if(p.days.length===1&&!p.days[0].name&&sheets.length>1)p.days[0].name=sh.name;
      prog.days=prog.days.concat(p.days);
    });
    return prog;
  }
  return parseProgramText(await file.text());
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
  if(r.image){
    try{
      const blob=await (await fetch(r.image)).blob();
      const prog=parseProgramText(await readImageText(new File([blob],'hevy.jpg',{type:'image/jpeg'}),onProgress));
      if(prog&&prog.days&&prog.days.length&&prog.days.some(function(d){return(d.items||[]).length})){
        /* One routine, one day: the link's own title names it better than
           anything read off the picture. */
        if(HEVY_META&&HEVY_META.title&&prog.days.length===1&&!prog.days[0].name)
          prog.days[0].name=HEVY_META.title;
        if(HEVY_META&&HEVY_META.title&&!prog.name)prog.name=HEVY_META.title;
        return[prog];
      }
    }catch(e){}
  }
  if(r.unreadable){HEVY_WHY=r.limited?'limit':(r.rendered?'parse':(r.browser?'parse':'none'));return null}
  /* The page opened in a real browser on the edge, but its data was not in a
     shape the reader could pick apart — so the server sent the words on the
     page instead. That is exactly what a person who selected all and copied
     would have pasted, and the program reader already handles it. */
  if(r.text&&(!r.routines||!r.routines.length)){
    const prog=parseProgramText(r.text);
    return prog&&prog.days&&prog.days.length?[prog]:null;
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
  return{name:prog.name||'',days:(prog.days||[]).map((d,i)=>({name:d.name||('День '+(i+1)),items:d.items.map(it=>{
    let r=matchExercise(it.name,{aiIds:it.aiIds});
    /* nothing in the catalogue: a new exercise is proposed — or, when one of
       the person's own already has this name, that one is offered instead */
    let prop=null;
    if(r.status==='none'){
      prop=proposeNewExercise(it.name,it.aiNew||null); prop.ok=false;
      if(prop.twin){r={status:'similar',ex:null,cands:[prop.twin]};prop=null}
    }
    return{name:it.name,exId:r.status==='exact'?r.ex.id:null,how:r.status,cands:r.cands.map(e=>e.id),prop:prop,
      on:!(it.bare&&r.status!=='exact'),
      sets:it.sets||3,repLow:it.repLow||8,repHigh:it.repHigh||it.repLow||12,rest:it.rest||null,setsKnown:!!it.sets,note:it.note||''};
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
  return{name:dr.name||'',kind:'custom',src:'import',
    days:dr.days.map(d=>({name:d.name,slots:d.items.filter(it=>it.on&&it.exId&&it.how!=='similar').map(it=>{
      const s={exId:it.exId,sets:clamp(it.sets,1,10),repLow:clamp(it.repLow,1,50),repHigh:clamp(Math.max(it.repHigh,it.repLow),1,60)};
      if(it.rest)s.rest=it.rest;
      return s;
    })})).filter(d=>d.slots.length)};
}
