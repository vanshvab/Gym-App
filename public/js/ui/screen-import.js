/* OVERHUMAN — screen: import
   The one way in for files from other apps: pick, see what was found, answer
   what the app cannot know, agree — and only then is anything written.
   The reading and the merging are domain/imports.js and data/import.js; this
   file asks and shows. Every string that came out of a file — a file name, a
   column name, a value, a food — is escaped before it reaches the page
   (SECURITY.md): a CSV is somebody else's text.
*/

let IMP=null;        // the import in progress: {files, choices}
let IMPDONE=null;    // the last finished one, while its summary is open

/* ---------- words ---------- */
const KIND_N={workouts:'тренування',body:'вага й заміри',food:'харчування',mixed:'вага й харчування',garmin:'активності, сон і відновлення'};
const srcName=s=>s===SRC_HERE?'OVERHUMAN':s;
/* 1 день, 2 дні, 5 днів — and in English 1 day, 21 days. The Ukrainian rule
   picks the singular for 21, which in English is plural, so the English form
   is chosen here and not left to the dictionary: one word cannot be both. */
const enUI=()=>typeof LANGUAGE==='function'&&LANGUAGE()==='en';
function pl(n,one,few,many){
  n=Math.abs(n); const a=n%10, b=n%100;
  return a===1&&b!==11?one:(a>=2&&a<=4&&(b<12||b>14)?few:many);
}
const nDays=n=>n+' '+(enUI()?(Math.abs(n)===1?'day':'days'):pl(n,'день','дні','днів'));
const nSessions=n=>n+' '+(enUI()?(Math.abs(n)===1?'workout':'workouts'):pl(n,'тренування','тренування','тренувань'));
function fmtLong(d,year){
  const o={day:'numeric',month:'long'}; if(year)o.year='numeric';
  return new Date(d+'T00:00:00').toLocaleDateString(LOC(),o).replace(/\s*р\.$/,'');
}
function fmtSpan(a,b){
  if(!a||!b)return'';
  if(a===b)return fmtLong(a,true);
  /* "з" and "по" are too short to be dictionary keys: they would match inside
     every other sentence. Said in the language directly instead. */
  const en=enUI();
  return(en?'from ':'з ')+fmtLong(a,a.slice(0,4)!==b.slice(0,4))+(en?' to ':' по ')+fmtLong(b,true);
}
const fmtShort=d=>new Date(d+'T00:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'short',year:'2-digit'}).replace(/\s*р\.$/,'');
const bigNum=(l,n)=>'<div><div class="tiny dim">'+l+'</div><b class="num" style="font-family:var(--font-display);font-size:28px">'+n+'</b></div>';
/* A sheet redrawn in place keeps its scroll: the mapper is long, and jumping
   to the top after every answer loses the question that was just answered. */
function resheet(html){
  const el=document.querySelector('#scrim .sheet'), y=el?el.scrollTop:0;
  sheet(html);
  const now=document.querySelector('#scrim .sheet'); if(now)now.scrollTop=y;
}

/* ============================================================
   1. Pick
   ============================================================ */
function importFilesSheet(){
  IMP=null; IMPDONE=null;
  const maps=ST.importMaps||[];
  sheet('<h3>Імпорт з інших застосунків</h3>'+
    '<p class="muted sm">Вибери один файл або кілька одразу — тренування, вага, заміри, їжа, з будь-яких застосунків і за будь-які роки. '+
    'Спершу покажу, що в них є і де джерела перетинаються. Нічого не запишеться, доки не погодишся.</p>'+
    /* The browser's own file control is a small grey box labelled in English
       that does not look like a button. On a phone it reads as nothing at
       all. It stays, because it is the only thing that can open the picker,
       but it is hidden behind a real one. */
    /* No accept= filter (Ivan, 21 Dec: «Excel та всі інші типи документів повинні приймати»):
       iOS greys out whatever a filter leaves out. What a file is, is read from its content. */
    '<input type="file" multiple id="imp_f" '+
      'style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="importPicked(this)">'+
    '<button class="btn block primary" style="margin-top:16px" onclick="importPick()">Обрати файли</button>'+
    '<div id="imp_msg" class="tiny muted" style="margin-top:12px"></div>'+
    '<p class="tiny dim" style="margin-top:12px">Потрібні файли CSV. Hevy: Profile → Settings → Export Data — надійдуть два файли, тренування й заміри. '+
    'Файл, якого я не впізнаю, покажу по стовпцях і спитаю, що в якому, — і наступного разу такий самий упізнаю.</p>'+
    '<p class="tiny dim" style="margin-top:8px">Архіви zip теж: розпакую прямо на телефоні. '+
    'Garmin: garmin.com → Акаунт → Керування даними → Експорт даних. Прийде лист із посиланням на архів — обирай його тут як є, розпаковувати не треба. '+
    'Візьму активності з підходами силових, сон, HRV, пульс спокою, Body Battery, готовність і навантаження. Решту архіву не читаю.</p>'+
    '<p class="tiny dim" style="margin-top:8px">'+importQuote(t('imp.bookHint'),{path:IMP_MF_MENU})+'</p>'+
    '<p class="tiny dim" style="margin-top:8px">'+esc(t('imp.ridesHint'))+'</p>'+
    '<p class="tiny dim" style="margin-top:8px">'+esc(t('imp.anyHint'))+'</p>'+
    (maps.length?'<div class="sectitle">Формати, які я вже знаю</div><div class="card">'+
      maps.map((m,i)=>'<div class="lrow"><div class="grow"><span class="nm sm">'+esc(m.app)+'</span>'+
        '<div class="tiny dim">'+esc(KIND_N[m.kind]||'')+' · стовпців у відповідності: '+Object.keys(m.cols||{}).length+'</div></div>'+
        '<button class="btn sm ghost" onclick="importForget('+i+')">Забути</button></div>').join('')+'</div>':'')+
    (importsLive().length?'<button class="btn block ghost sm" style="margin-top:14px" onclick="coverageSheet()">Що вже імпортовано</button>':'')+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="closeSheet()">Скасувати</button>');
}
/* Opening the picker from our own button. */
function importPick(){const i=$('#imp_f'); if(i)i.click()}

function importForget(i){
  const m=(ST.importMaps||[])[i]; if(!m)return;
  forgetMapping(m.sig); importFilesSheet();
}
async function importPicked(inp){
  const list=Array.prototype.slice.call(inp.files||[]); if(!list.length)return;
  /* Every step of the reading is a wait: the kit's spinner line. */
  const msg=$('#imp_msg'), say=s=>{const m=$('#imp_msg');if(m)m.innerHTML=uiWaitIn(s)};
  say('Читаю файли…');
  /* A big archive takes a minute on a phone; the screen going dark would
     suspend the page halfway. */
  let lock=null; try{if(navigator.wakeLock)lock=await navigator.wakeLock.request('screen')}catch(e){}
  const files=[];
  try{
    for(const f of list){
      (await importAnyBlob(f,f.name,say,0)).forEach(x=>files.push(x));
    }
  }catch(e){
    files.push(importRefused(list[0].name,'не вдалося прочитати: '+String((e&&e.message)||e)));
  }finally{try{if(lock)lock.release()}catch(e){}}
  IMP={choices:{},files:rideGather(files)};
  importNext();
}
const importRefused=(name,why)=>{const x=importInspect(name,'');x.err=why;return x};
/* A zip: a Garmin export is read as one; any other archive gives up its
   tables, each to be recognised like a picked file, and a zip inside it is
   opened in turn — people zip their exports again. */
async function importZip(blob,name,say,depth){
  if(!zipSupported())return[importRefused(name,'цей браузер не вміє розпаковувати zip — онови iOS або браузер')];
  let z; try{z=await zipOpen(blob)}catch(e){return[importRefused(name,'архів пошкоджений або це не zip')]}
  const names=z.entries.map(e=>e.name);
  if(isGarminExport(names)){
    try{
      const parcel=await garminReadZip(z,(stage,done,total)=>say(stage==='json'
        ?tr('Garmin: читаю підсумки')+' '+(done+1)+' / '+total
        :tr('Garmin: шукаю підходи силових')+' '+done+' / '+total));
      if(!parcel.n.acts&&!parcel.n.days)return[importRefused(name,'в архіві Garmin не знайшлось ні активностей, ні днів')];
      return[garminImportFile(name,parcel)];
    }catch(e){return[importRefused(name,'архів Garmin не вдалося прочитати')]}
  }
  /* a workbook, a Word, OpenDocument or EPUB file is a zip too, whatever it is called */
  const mt=z.entries.find(e=>e.name==='mimetype'&&e.size<200);
  let mime=''; try{if(mt)mime=await z.readText(mt)}catch(e){}
  const zk=zipKindOf(names,mime);
  if(zk==='book'||zk==='numbers')return importWorkbook(blob,name,say,zk==='numbers'?t('imp.numbersBad'):null);
  if(zk==='docx'||zk==='odt'||zk==='epub'){
    say(t('imp.docReading',{name:name}));
    try{return importDocFiles(name,zk,await zipDocText(z,zk),{blob:blob})}
    catch(e){return[importRefused(name,t('imp.docBad'))]}
  }
  const out=[], rides=isRideExport(names);          // another app's archive: its workouts, not its dozens of tables
  const usable=z.entries.filter(e=>!/(^|\/)(__MACOSX|\.)/.test(e.name)&&(!rides||RIDE_FILE.test(e.name)));
  for(const e of usable){
    const label=name+' › '+e.base;
    if(/\.(csv|tsv|txt)$/i.test(e.base)){
      say(tr('Розпаковую')+' '+e.base);
      if(e.size>25*1024*1024){out.push(importRefused(label,'файл більший за 25 МБ'));continue}
      try{out.push(importInspect(label,await z.readText(e)))}
      catch(err){out.push(importRefused(label,'файл в архіві не вдалося розпакувати'))}
    }else if((IMP_INNER.test(e.base)||RIDE_FILE.test(e.base))&&depth<2){
      /* a workbook, a document or JSON inside the archive: looked at like a picked file */
      if(e.size>25*1024*1024){out.push(importRefused(label,t('imp.tooBig')));continue}
      try{(await importAnyBlob(new Blob([await z.read(e)]),label,say,depth+1)).forEach(x=>out.push(x))}
      catch(err){out.push(importRefused(label,t('imp.docBad')))}
    }else if(/\.zip$/i.test(e.base)&&depth<2){
      if(e.method!==0&&e.size>ZIP_INNER_MAX){out.push(importRefused(label,'архів в архіві завеликий, щоб розпакувати його на телефоні — розпакуй зовнішній і обери цей окремо'));continue}
      try{(await importZip(e.method===0?await zipSlice(z.blob,e):new Blob([await z.read(e)]),label,say,depth+1)).forEach(x=>out.push(x))}
      catch(err){out.push(importRefused(label,'архів в архіві не вдалося розпакувати'))}
    }
  }
  return out.length?out:[importRefused(name,'в архіві немає файлів, які я вмію читати')];
}
/* A workbook: MacroFactor's export is one (Ivan, 21 Dec — the picker took
   only CSV, so nothing of it came in). Read with the vendored SheetJS, then
   each table goes through the same adapters as a picked file. */
const IMP_BOOK=/\.(xlsx|xlsm|xls|ods)$/i;
async function importWorkbook(blob,name,say,bad){
  say(t('imp.bookReading',{name:name}));
  let sheets;
  try{sheets=xlsxSheets(await loadScript(PI_XLSX,'XLSX'),new Uint8Array(await blob.arrayBuffer()))}
  catch(e){return[importRefused(name,bad||t('imp.bookBad'))]}
  const files=importWorkbookFiles(name,sheets);
  return files.length?files:[importRefused(name,t('imp.bookEmpty'))];
}
/* Another app's own words — its menu, its sheet and column names — are quoted as
   they are, in any language: each {name} in the text is put in as a translate="no"
   span, so the person finds the same words in that app. */
const IMP_MF_MENU='More → Data Management → Data Export';
function importQuote(text,quoted){
  return esc(text).replace(/\{(\w+)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(quoted,k)?'<span translate="no">'+esc(quoted[k])+'</span>':m);
}
const IMP_LEFT={micro:'imp.left_micro',tape:'imp.left_tape',trend:'imp.left_trend',tdee:'imp.left_tdee',steps:'imp.left_steps'};
/* Any file, by its first bytes (domain/imports.js fileMagic): an archive, a
   workbook (an old .xls too), a PDF, a picture, or text of any kind. Returns
   the files the preview lists: read, to be asked about, refused with a
   reason, or a document offered to the AI read. Never nothing. */
const IMP_INNER=/\.(xlsx|xlsm|xls|ods|numbers|json|xml|html?|pdf|docx|odt|epub)$/i;
async function importAnyBlob(blob,name,say,depth){
  let head=[]; try{head=Array.from(new Uint8Array(await blob.slice(0,14).arrayBuffer()))}catch(e){}
  const kind=fileMagic(head);
  if(kind==='zip')return importZip(blob,name,say,depth);
  if(kind==='gzip')try{return await importAnyBlob(await gunzip(blob),name.replace(/\.gz$/i,''),say,depth+1)}catch(e){return[importRefused(name,t('imp.docBad'))]}
  if(fitIs(head)){if(depth)say(t('imp.ridesReading',{name:name.split('/').pop()}));return[rideFromBytes(name,new Uint8Array(await blob.arrayBuffer()))]}
  if(kind==='ole')return importWorkbook(blob,name,say,t('imp.oleBad'));
  if(kind==='pdf')return importPdf(blob,name,say);
  if(kind==='media')return /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(name)||head[0]===0xff||head[0]===0x89
    ?[importDoc(name,'image','',{blob:blob})]:[importRefused(name,t('imp.mediaNo'))];
  if(blob.size>25*1024*1024)return[importRefused(name,t('imp.tooBig'))];
  let text; try{text=await blob.text()}catch(e){return[importRefused(name,t('imp.docBad'))]}
  if(!String(text).trim())return[importRefused(name,t('imp.empty'))];
  if(looksBinary(text))return[importRefused(name,t('imp.binaryNo'))];
  const ride=rideFromText(name,text); if(ride)return[ride];
  return importTextAny(name,text,blob);
}
/* What a zip is, by the names inside it and its `mimetype` entry. Kept beside
   zipDocText, which opens the same parts. */
function zipKindOf(names,mimetype){
  const has=n=>names.indexOf(n)>=0, m=String(mimetype||'').trim();
  if(has('xl/workbook.xml')||m==='application/vnd.oasis.opendocument.spreadsheet')return'book';
  if(has('Index/Document.iwa'))return'numbers';
  if(has('word/document.xml'))return'docx';
  if(m==='application/epub+zip'||has('META-INF/container.xml'))return'epub';
  if(m==='application/vnd.oasis.opendocument.text')return'odt';
  return'zip';
}
/* The text of a Word, OpenDocument or EPUB file, read here with the zip
   reader (data/zip.js): its paragraphs as lines, its table rows as cells
   joined by tabs (domain/imports.js docxText, htmlText). */
async function zipDocText(z,kind){
  const at=n=>z.entries.find(e=>e.name===n);
  if(kind==='docx')return docxText(await z.readText(at('word/document.xml')));
  if(kind==='odt')return docxText(await z.readText(at('content.xml')));
  const root=epubRoot(await z.readText(at('META-INF/container.xml')));
  const spine=epubSpine(await z.readText(at(root)),root), out=[];
  for(const n of spine){const e=at(n);if(e)out.push(htmlText(await z.readText(e)))}
  return out.join('\n');
}
/* A PDF: its pages counted and its words read here (pdf.js, vendored), the
   same reader the program import uses. Its tables are read by rule there. */
async function importPdf(blob,name,say){
  say(t('imp.docReading',{name:name}));
  try{
    const doc=await piPdfOpen(blob,true), n=doc.numPages, lines=[];
    for(let p=1;p<=Math.min(n,PI_PDF_PAGES);p++)lines.push(await piPdfText(doc,p));
    if(doc.destroy)doc.destroy();
    return[importDoc(name,'pdf',lines.join('\n'),{blob:blob,pages:n})];
  }catch(e){return[importRefused(name,t('imp.docBad'))]}
}
const IMP_DOC_FOUND={pdf:'imp.docFound_pdf',docx:'imp.docFound_docx',odt:'imp.docFound_odt',epub:'imp.docFound_epub',text:'imp.docFound_text',
  json:'imp.docFound_json',xml:'imp.docFound_xml',html:'imp.docFound_html',image:'imp.docFound_image'};
/* A document no adapter reads: what it is, what the AI read can take from it,
   and what is read without AI (Ivan, 21 Dec: «на розпізнання повинна йти
   ШІ… Воно завжди повинно бути»). The AI read asks for consent in place
   (piConsent) when it has not been given; nothing is sent without it. */
function importDocCard(f,i){
  const d=f.doc, found=t(IMP_DOC_FOUND[d.kind]||'imp.docFound_text',{n:d.pages});
  return '<div class="card imp-doc" data-kind="'+esc(d.kind)+'" style="margin-top:12px">'+
    '<div class="sm" style="overflow-wrap:anywhere">'+esc(f.name)+'</div>'+
    '<div class="tiny muted" style="margin-top:4px">'+esc(found)+'</div>'+
    '<div class="tiny muted" style="margin-top:6px">'+esc(t('imp.docAiWhat'))+'</div>'+
    '<div class="tiny dim" style="margin-top:6px">'+importQuote(t('imp.docSupported'),{apps:'Garmin, Hevy, MacroFactor, Strong, CSV, Excel'})+'</div>'+
    '<button class="btn block ghost" style="margin-top:12px" onclick="importDocAi('+i+')">'+esc(t('imp.docAi'))+'</button></div>';
}
/* Hand the document to the program reader (ui/screen-progimport.js): a PDF
   or a picture as the file, which has its own readers; anything else as the
   text read out of it. */
function importDocAi(i){
  const f=IMP&&IMP.files[i]; if(!f||f.status!=='doc')return;
  IMP=null; closeSheet();
  const base=String(f.name).split(' › ').pop();
  if(f.doc.kind==='pdf'||f.doc.kind==='image'){
    const file=f.blob instanceof File?f.blob:new File([f.blob],base,{type:f.doc.kind==='pdf'?'application/pdf':(f.blob&&f.blob.type)||'image/jpeg'});
    return piFile({files:[file]});
  }
  const text=f.docText;
  piRun(function(step){return readProgramText(text,'auto',function(st,n,of,parts){step(st,n,of,parts)})});
}
/* What a workbook holds and is not taken, sheet by sheet: said, not dropped. */
function importLeftHtml(f){
  const base=String(f.name).split(' › ')[0];
  return '<div class="card flat" style="margin-top:12px"><div class="sm" style="overflow-wrap:anywhere">'+esc(t('imp.leftTitle',{name:base}))+'</div>'+
    f.left.filter(x=>IMP_LEFT[x.why]).map(x=>'<div class="tiny muted" style="margin-top:6px">'+
      importQuote(t(IMP_LEFT[x.why],{n:x.n}),{sheet:x.sheet,cols:(x.cols||[]).join(', ')})+'</div>').join('')+'</div>';
}
/* The next thing the person has to be asked, or the confirmation. */
function importNext(){
  if(!IMP)return;
  const i=IMP.files.findIndex(f=>!f.skip&&(f.status==='confirm'||f.status==='guess'||f.status==='unknown'));
  if(i>=0){mapOpen(i);return}
  importPreviewSheet();
}
function importCancel(){IMP=null;closeSheet()}

/* ============================================================
   2. Ask — the mapper
   For a file nobody recognises, and for one recognised only from a
   description: the columns, what each seems to be, the file's own values
   beside it. What the file cannot say — which of 03/04 is the month, kilograms
   or pounds, kilocalories or kilojoules — is asked in words, with the values
   in front of the person so the answer is obvious. Works with no AI at all;
   aiSuggestMapping() (data/api.js) only ever pre-fills what is asked here.
   ============================================================ */
const MAP_GROUPS=[['body','Вага'],['food','Харчування'],['train','Тренування'],['tape','Обхвати']];
function mapFields(group){
  if(group==='tape')return MEASURE.map(m=>[m[0],'tape',m[1]]);
  return IMPORT_FIELDS.filter(f=>f[1]===group);
}
const mapLabel=k=>IMPORT_FIELD_LABEL[k]||mLabel(k);
function mapOpen(i){
  const f=IMP.files[i], m=f.map;
  IMP.at=i;
  if(!m.sure)m.sure={};
  if(!m.group){
    const k=mapKind(m);
    m.group=k==='workouts'?'train':(k==='food'||k==='mixed'?'food':(MEASURE_KEYS.some(x=>m.cols[x])&&!m.cols.kg?'tape':'body'));
  }
  m.proposed=Object.assign({},m.cols);
  mapSheet();
  /* The seam for the assistant. Null today — no key is configured — and the
     questions below stand on their own. */
  if(f.status!=='confirm'&&typeof aiSuggestMapping==='function'){
    aiSuggestMapping(f.tbl.raw,f.tbl.rows.slice(0,3)).then(s=>{
      if(!s||!IMP||IMP.at!==i||IMP.files[i]!==f)return;
      Object.keys(s.cols||{}).forEach(k=>{
        const col=normHead(s.cols[k]);
        if(!m.cols[k]&&f.tbl.head.indexOf(col)>=0){m.cols[k]=col;m.proposed[k]=col}
      });
      if(s.app&&!m.app)m.app=String(s.app).slice(0,40);
      m.ai=String(s.why||'').slice(0,400);
      mapSheet();
    }).catch(()=>{});
  }
}
function mapKeep(){
  const f=IMP&&IMP.files[IMP.at]; if(!f)return null;
  const e=$('#mp_app'); if(e)f.map.app=e.value;
  return f;
}
function mapSet(k,v){
  const f=mapKeep(); if(!f)return;
  const m=f.map, ix=parseInt(v,10);
  if(v===''||isNaN(ix))delete m.cols[k]; else m.cols[k]=f.tbl.head[ix];
  m.sure[k]=1;                               // chosen by hand: nothing left to confirm
  if(k==='date')delete m.order;
  if(k==='kg'||k==='w')delete m.wUnit;
  if(k==='kcal')delete m.eUnit;
  m.err=null; mapSheet();
}
function mapSure(k){const f=mapKeep();if(!f)return;f.map.sure[k]=1;f.map.err=null;mapSheet()}
function mapAnswer(q,v){const f=mapKeep();if(!f)return;f.map[q]=v;f.map.err=null;mapSheet()}
function mapGroup(g){const f=mapKeep();if(!f)return;f.map.group=g;mapSheet()}
function mapSkip(){const f=mapKeep();if(!f)return;f.skip=true;importNext()}
const MAP_ERR={
  date:'Не вказано, у якому стовпці дата.',
  nothing:'Не вказано жодного стовпця з даними: ваги, калорій чи обхвату.',
  reps:'Для тренувань потрібні і вправа, і повтори.',
  twice:'Один стовпець вказано для двох різних полів.',
  order:'Не вибрано, як записано дату.',
  wUnit:'Не вибрано, у чому вага — у кілограмах чи фунтах.',
  eUnit:'Не вибрано, у чому енергія — у кілокалоріях чи кілоджоулях.',
  basis:'Не вибрано, до чого стосуються калорії — до зʼїденого чи до 100 г.',
  app:'Напиши, з якого застосунку цей файл: так він буде підписаний в історії.'
};
function mapDone(){
  const f=mapKeep(); if(!f)return;
  const m=f.map, left=Object.keys(m.cols).filter(k=>m.cols[k]&&m.proposed[k]===m.cols[k]&&!m.sure[k]);
  if(left.length){m.err=['Підтвердь кожне поле, заповнене мною. Лишилось: '+left.map(mapLabel).join(', ')+'.'];mapSheet();return}
  const bad=importUseMapping(f,{app:m.app,cols:Object.assign({},m.cols),order:m.order,wUnit:m.wUnit,eUnit:m.eUnit,basis:m.basis});
  if(bad.length){
    const seen={};
    m.err=bad.filter(c=>!seen[c]&&(seen[c]=1)).map(c=>c.indexOf('read:')===0?'Із цими стовпцями файл не читається: '+c.slice(5)+'.':(MAP_ERR[c]||c));
    mapSheet();return;
  }
  importNext();
}
function mapQuestions(f){
  const m=f.map, tbl=f.tbl, out=[];
  /* what the file settles by itself is not asked */
  const auto=settleMapping({cols:m.cols},tbl);
  const pills=(q,opts)=>'<div class="row wrap" style="margin-top:8px">'+opts.map(o=>
    '<button class="pill '+(m[q]===o[0]?'acc':'')+'" onclick="mapAnswer(\''+q+'\',\''+o[0]+'\')">'+o[1]+'</button>').join('')+'</div>';
  const vals=k=>colSamples(tbl,m.cols[k],3).map(esc).join(' · ');
  if(auto.open.indexOf('order')>=0){
    const s=colSamples(tbl,m.cols.date,1)[0]||'';
    const a=parseDay(s,'dmy'), b=parseDay(s,'mdy');
    out.push('<div class="coach warn" style="margin-top:14px"><b>Як записано дату?</b><p>У файлі стоїть «'+esc(s)+'». З самих чисел не видно, що тут день, а що місяць.</p>'+
      pills('order',[['dmy',a?fmtLong(a,true):'день, місяць, рік'],['mdy',b?fmtLong(b,true):'місяць, день, рік']])+'</div>');
  }
  if(auto.open.indexOf('wUnit')>=0)
    out.push('<div class="coach warn" style="margin-top:14px"><b>У чому вага?</b><p>У файлі: '+vals(m.cols.kg?'kg':'w')+'. Назва стовпця одиниці не каже.</p>'+
      pills('wUnit',[['kg','Кілограми'],['lb','Фунти']])+'</div>');
  if(auto.open.indexOf('eUnit')>=0)
    out.push('<div class="coach warn" style="margin-top:14px"><b>У чому енергія?</b><p>У файлі: '+vals('kcal')+'. Кілоджоулів учетверо більше, ніж кілокалорій: день у 2500 ккал — це близько 10 500 кДж.</p>'+
      pills('eUnit',[['kcal','Кілокалорії'],['kj','Кілоджоулі']])+'</div>');
  if(auto.open.indexOf('basis')>=0)
    out.push('<div class="coach warn" style="margin-top:14px"><b>До чого стосуються калорії в рядку?</b><p>Кількість: '+vals('g')+'; калорії: '+vals('kcal')+'. '+
      'Це калорії зʼїденої кількості чи ста грамів продукту?</p>'+
      pills('basis',[['row','Зʼїденої кількості'],['100g','Ста грамів']])+'</div>');
  return out.join('');
}
function mapSheet(){
  const f=IMP.files[IMP.at], m=f.map, tbl=f.tbl, confirm=f.status==='confirm';
  let h=confirm
    ?'<h3>Схоже на '+esc(f.app)+' — '+KIND_N[f.kind]+'</h3>'+
     '<div class="coach warn"><b>Справжнього файла з цього застосунку в мене ще не було</b>'+
     '<p>Формат узято з опису, а не з перевіреного експорту. Нижче — як розкладено стовпці. Перевір і підтвердь кожне поле; доки не підтвердиш, нічого не запишеться.</p></div>'
    :(f.status==='guess'
      ?'<h3>Не знаю, з якого це застосунку</h3>'+
       '<p class="muted sm">Але назви стовпців зрозумілі, тож стовпці розкладено за назвами. Перевір кожне поле: вгадане — не знане.</p>'
      :'<h3>Не впізнаю цей файл</h3>'+
       '<p class="muted sm">Покажи, що в якому стовпці, — і я його прочитаю. Достатньо дати й хоча б одного стовпця з даними.</p>');
  h+='<div class="tiny dim" style="margin-top:8px">'+esc(f.name)+' · рядків: '+tbl.rows.length+' · стовпців: '+tbl.head.length+'</div>';
  if(m.ai)h+='<div class="coach cool" style="margin-top:12px"><b>Пропозиція помічника</b><p>'+esc(m.ai)+'</p></div>';
  h+='<label class="field" style="margin-top:14px"><span>З якого застосунку цей файл</span>'+
     '<input type="text" id="mp_app" maxlength="40" placeholder="Garmin, Yazio…" value="'+esc(m.app||'')+'"></label>';
  h+='<div class="row wrap" style="margin-top:14px">'+MAP_GROUPS.map(g=>
     '<button class="pill '+(m.group===g[0]?'acc':'')+'" onclick="mapGroup(\''+g[0]+'\')">'+g[1]+'</button>').join('')+'</div>';

  /* the fields of the chosen group, and whatever is mapped outside it */
  const shown=[['date','any','Дата'],['time','any','Час']].concat(mapFields(m.group)), have={};
  shown.forEach(x=>have[x[0]]=1);
  Object.keys(m.cols).forEach(k=>{if(m.cols[k]&&!have[k]){shown.push([k,'',mapLabel(k)]);have[k]=1}});
  h+='<div class="card" style="margin-top:10px">'+shown.map(x=>{
    const k=x[0], cur=m.cols[k]||'', mine=cur&&m.proposed[k]===cur&&!m.sure[k];
    const samples=cur?colSamples(tbl,cur,3):[];
    return'<div class="lrow" style="flex-wrap:wrap"><div class="grow" style="min-width:120px"><span class="nm sm">'+x[2]+'</span>'+
      (cur?'<div class="tiny dim" style="overflow-wrap:anywhere">'+(samples.length?samples.map(esc).join(' · '):'у перших рядках порожньо')+'</div>':'')+'</div>'+
      '<select onchange="mapSet(\''+k+'\',this.value)" style="width:auto;max-width:190px">'+
      '<option value="">— немає —</option>'+tbl.raw.map((c,i)=>'<option value="'+i+'"'+(tbl.head[i]===cur?' selected':'')+'>'+esc(c||('стовпець '+(i+1)))+'</option>').join('')+
      '</select>'+
      (mine?'<button class="pill" onclick="mapSure(\''+k+'\')">Так, це воно</button>':(cur&&m.proposed[k]===cur?'<span class="pill ok">підтверджено</span>':''))+
      '</div>';
  }).join('')+'</div>';
  h+=mapQuestions(f);
  if(m.err&&m.err.length)h+='<div class="coach bad" style="margin-top:12px">'+m.err.map(e=>'<p>'+esc(e)+'</p>').join('')+'</div>';
  h+='<p class="tiny dim" style="margin-top:12px">Відповідність запамʼятаю, щойно імпорт буде прийнято: наступний файл із такими самими стовпцями впізнаю вже автоматично.</p>'+
     '<button class="btn block primary" style="margin-top:12px" onclick="mapDone()">Далі</button>'+
     '<button class="btn block ghost sm" style="margin-top:8px" onclick="mapSkip()">Пропустити цей файл</button>'+
     '<button class="btn block ghost sm" style="margin-top:8px" onclick="importCancel()">Скасувати імпорт</button>';
  resheet(h);
}

/* ============================================================
   3. Show what was found — and what overlaps — before writing
   ============================================================ */
function fileLine(f){
  const p=f.parcel, n=p.n||{};
  if(f.kind==='garmin'){
    const bits=[];
    if(n.byType)Object.keys(n.byType).sort((a,b)=>n.byType[b]-n.byType[a]).forEach(k=>bits.push((ACT[k]||ACT.other).n+': '+n.byType[k]));
    return{head:'Схоже на <b>Garmin</b> — експорт даних, '+fmtSpan(p.from,p.to)+'.',
      det:bits.join(' · ')};
  }
  const what=f.kind==='workouts'?nSessions(n.sessions)
    :(f.kind==='food'?nDays(n.food):nDays(p.days));
  let det='';
  if(f.kind==='workouts')det='Сетів: '+n.sets+' · вправ: '+n.ex;
  else{
    const bits=[];
    if(n.bw)bits.push('днів ваги: '+n.bw);
    if(n.ms)bits.push('днів із замірами тіла: '+n.ms);
    if(n.items)bits.push('записів їжі: '+n.items);
    det=bits.join(' · ');
  }
  return{head:(f.adapter.level==='learned'?'Формат, який я вже знаю: ':'Схоже на ')+'<b>'+esc(f.app)+'</b> — '+KIND_N[f.kind]+', '+what+', '+fmtSpan(p.from,p.to)+'.',det:det};
}
function overlapText(o){
  const old=esc(srcName(o.old)), neu=esc(srcName(o.neu)), win=o.choice==='new'?neu:old, lose=o.choice==='new'?old:neu;
  let h='';
  if(o.kind==='bw'){
    h='<b>'+nDays(o.n)+' ваги є і в '+old+', і в '+neu+'</b><p>Числа різняться, в середньому на '+fnumI(o.diff,1)+' кг. За день вага одна, тож лишиться одне з двох. ';
    if(o.why==='denser')h+='Зважувань за цей період: '+neu+' — '+o.b.n+', '+old+' — '+o.a.n+'. Де зважувались частіше, тим і користувались щодня, тому раджу взяти '+(o.def==='new'?neu:old)+'.';
    else if(o.why==='sameapp')h+='Це той самий застосунок, два файли: різниця — правка, зроблена після першого експорту. Раджу взяти новий файл.';
    else h+='Зважувань порівну, і котре число правильне — я не знаю. Без підстав нічого не міняю: лишається '+old+'. Якщо точно знаєш, яке число правильне, — перемкни.';
  }else if(o.kind==='food'){
    h='<b>'+nDays(o.n)+' їжі є і в '+old+', і в '+neu+'</b><p>Скласти їх не можна: два записи одного дня разом — це день, якого ніхто не їв. День лишається за одним джерелом. ';
    if(o.why==='fuller')h+='У ці дні в середньому: '+neu+' — '+o.b.kcal+' ккал, '+old+' — '+o.a.kcal+'. Забути можна лише записати, тож повніший запис ближчий до зʼїденого, і раджу взяти '+(o.def==='new'?neu:old)+'.';
    else if(o.why==='sameapp')h+='Це той самий застосунок, два файли: різниця — правка після першого експорту. Раджу взяти новий файл.';
    else h+='Обидва записи майже однакові за калоріями ('+o.b.kcal+' і '+o.a.kcal+' ккал), і котрий точніший — я не знаю. Лишається '+old+'.';
  }else{
    h='<b>Заміри тіла за '+nDays(o.n)+' є і в '+old+', і в '+neu+'</b><p>Значень, що різняться: '+o.a.n+'. ';
    if(o.why==='sameapp')h+='Це той самий застосунок, два файли: раджу взяти новий.';
    else h+='Дві стрічки не порівняєш, і котра точніша — я не знаю. Лишається '+old+'.';
  }
  h+='</p><div class="row wrap" style="margin-top:8px">'+
    '<button class="pill '+(o.choice==='new'?'acc':'')+'" onclick="importChoose(\''+o.idx+'\',\'new\')">Взяти '+neu+'</button>'+
    '<button class="pill '+(o.choice==='old'?'acc':'')+'" onclick="importChoose(\''+o.idx+'\',\'old\')">Лишити '+old+'</button></div>'+
    '<p class="tiny" style="margin-top:6px">Зараз: '+win+'. Дані з '+lose+' за ці дні '+(o.choice==='new'?'поступляться, але повернуться, якщо цей імпорт скасувати.':'з цього файла записані не будуть.')+'</p>';
  return'<div class="coach '+(o.unsure?'warn':'cool')+'" style="margin-top:12px">'+h+'</div>';
}
const fnumI=(n,d)=>{n=+n;if(!isFinite(n))n=0;return fmtFix(n,d||0)};
function importChoose(idx,v){
  if(!IMP||!IMP.plan)return;
  const o=IMP.plan.overlaps[+idx]; if(!o)return;
  IMP.choices[o.key]=v; importPreviewSheet();
}
function importPreviewSheet(){
  if(!IMP)return;
  const plan=importPlan(IMP.files,IMP.choices); IMP.plan=plan;
  const ready=plan.ordered, rest=IMP.files.filter(f=>ready.indexOf(f)<0);
  let h='<h3>Що знайдено</h3>', news=0, offAll=false, anyOff=false, anySwitch=false;
  ready.forEach((f,i)=>{
    const pf=plan.files[i], n=pf.n, L=f.kind==='rides'?null:fileLine(f), p=f.parcel;
    if(f.kind==='garmin'){
      news+=n.acts+n.days+(n.fixed||0);   // a repaired effort is a write too
      /* "Everything is switched off" is about what this archive actually
         holds. Asking it of both categories was wrong the moment one of
         them was empty: its switch is not drawn, its `want` stays at the
         default true, and an archive of nothing but sleep with the sleep
         turned off fell through to "already imported" — the very sentence
         this was written to stop. */
      const hasA=f.parcel.n.acts>0, hasD=f.parcel.n.days>0;
      if(hasA||hasD){
        anySwitch=true;
        if((!hasA||!pf.want.acts)&&(!hasD||!pf.want.days))anyOff=true;
      }
      h+=garminPreviewCard(f,pf,L);return;
    }
    if(f.kind==='rides'){news+=ridesNews(n);h+=ridesPreviewCard(f,pf);return}
    const add=[], had=[];
    if(n.sess)add.push('тренувань: '+n.sess); if(n.sessSame)had.push('тренувань: '+n.sessSame);
    if(n.bw+n.bwRep)add.push('днів ваги: '+(n.bw+n.bwRep)); if(n.bwSame)had.push('днів ваги: '+n.bwSame);
    if(n.ms)add.push('днів із замірами тіла: '+n.ms);
    if(n.food+n.foodRep)add.push('днів їжі: '+(n.food+n.foodRep)); if(n.foodSame)had.push('днів їжі: '+n.foodSame);
    news+=n.sess+n.bw+n.bwRep+n.ms+n.food+n.foodRep;
    h+='<div class="card" style="margin-top:12px"><div class="sm">'+L.head+'</div>'+
      '<div class="tiny dim" style="margin-top:4px;overflow-wrap:anywhere">'+esc(f.name)+(L.det?' · '+L.det:'')+'</div>'+
      '<div class="tiny muted" style="margin-top:8px">'+(add.length?'Запишу — '+add.join(', ')+'.':'Нового тут немає.')+
      (had.length?' Уже є й лишиться як є — '+had.join(', ')+'.':'')+'</div>'+
      (pf.partial.length?'<div class="tiny muted" style="margin-top:6px">Днів, схожих на неповні: '+pf.partial.length+
        '. Запишу їх, але в розрахунки вони не підуть. Список покажу після імпорту — там кожен можна повернути або видалити.</div>':'')+
      (n.sessSameDay?'<div class="tiny muted" style="margin-top:6px">Тренувань у дні, де вже є тренування з іншого джерела: '+n.sessSameDay+
        '. Лишу обидва: це може бути одне тренування, записане двічі, а може — два різних, і злити їх без помилки неможливо.</div>':'')+
      (p.bad?'<div class="tiny muted" style="margin-top:6px">Рядків з нечитабельною датою: '+p.bad+'. Пропущу.</div>':'')+
      (p.oddKg?'<div class="tiny muted" style="margin-top:6px">Значень, не схожих на вагу тіла (поза 20–400 кг): '+p.oddKg+'. Пропущу.</div>':'')+
      (p.multiKg?'<div class="tiny muted" style="margin-top:6px">Зважувань понад одне на день: '+p.multiKg+'. Беру найраніше за день.</div>':'')+
      '</div>';
  });
  const docs=rest.filter(f=>f.status==='doc');
  docs.forEach(f=>{h+=importDocCard(f,IMP.files.indexOf(f))});
  rest.filter(f=>f.status!=='doc').forEach(f=>{
    h+='<div class="card flat" style="margin-top:12px"><div class="sm" style="overflow-wrap:anywhere">'+esc(f.name)+'</div>'+
      '<div class="tiny muted" style="margin-top:4px">'+(f.skip?'Пропущено на твоє прохання.':'Не імпортую: '+esc(f.err||'не вдалося прочитати')+'.')+'</div></div>';
  });
  IMP.files.filter(f=>f.left&&f.left.length).forEach(f=>{h+=importLeftHtml(f)});
  if(plan.overlaps.length){
    h+='<div class="sectitle">Де джерела перетинаються</div>';
    plan.overlaps.forEach((o,i)=>{o.idx=i;h+=overlapText(o)});
  }
  offAll=anySwitch&&anyOff;
  if(!ready.length&&docs.length){/* a document's card carries its own way on */}
  else if(!ready.length)
    h+='<p class="muted sm" style="margin-top:14px">Жодного файла прочитати не вдалося, тож і записувати нічого.</p>'+
       '<button class="btn block primary" style="margin-top:14px" onclick="importFilesSheet()">Обрати інші файли</button>';
  /* Nothing to write has two quite different reasons, and the app used to
     give the wrong one. With every switch off it told Ivan the archive was
     already imported — of 938 nights, none of which it held. */
  else if(!news&&offAll)
    /* No button of its own: every branch already ends with Скасувати below,
       and a second one beside it was two ways out of a sheet whose whole
       problem was that it offered the wrong way out. */
    h+='<p class="muted sm" style="margin-top:14px">Усе вимкнено, тому записувати нічого. Увімкни те, що треба взяти.</p>';
  else if(!news)
    h+='<p class="muted sm" style="margin-top:14px">Усе, що є в '+(ready.length>1?'цих файлах':'цьому файлі')+', уже імпортовано. Записувати нічого.</p>'+
       '<button class="btn block primary" style="margin-top:14px" onclick="importCancel()">Добре</button>';
  else
    h+='<p class="sm" style="margin-top:16px"><b>Імпортувати?</b> <span class="muted">Поки що нічого не записано.</span></p>'+
       '<button class="btn block primary" style="margin-top:10px" onclick="importGo()">Імпортувати</button>';
  h+='<button class="btn block ghost sm" style="margin-top:8px" onclick="importCancel()">Скасувати</button>';
  resheet(h);
}
function importGo(){
  if(!IMP)return;
  let res;
  try{res=importCommit(IMP.files,IMP.choices)}
  catch(e){
    sheet('<h3>Імпорт не вдався</h3><p class="muted sm">Нічого не записано: усе повернуто до стану перед імпортом.</p>'+
      '<p class="tiny dim" style="margin-top:8px">'+esc(String((e&&e.message)||e))+'</p>'+
      '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Добре</button>');
    IMP=null;return;
  }
  IMP=null; IMPDONE=res;
  importDoneSheet();
  render();
}

/* ============================================================
   4. What happened, in numbers that can be checked
   ============================================================ */
const WHY_DAY={low:'записано замало для повного дня',one:'усе записано за один раз, і менше, ніж зазвичай'};
function partialRows(list,limit){
  return list.slice(0,limit).map(d=>
    '<div class="lrow"><div class="grow"><span class="nm sm num">'+fmtShort(d.date)+' · '+fnumI(d.kcal)+' ккал</span>'+
    '<div class="tiny dim">'+(d.by==='me'?'позначено вручну':
      (d.ref?'звичний повний день тоді — близько '+fnumI(d.ref)+' ккал; ':'')+(WHY_DAY[d.why]||''))+'</div></div>'+
    '<button class="btn sm ghost" onclick="dayBack(\''+safeId(d.date)+'\')">Рахувати</button></div>').join('')+
    (list.length>limit?'<div class="tiny dim" style="margin-top:8px">…і ще '+(list.length-limit)+'. Усі — у «Що вже імпортовано».</div>':'');
}
/* The rule and its error, said on the screen and not only in a comment. */
const PARTIAL_NOTE='Ці дні записані, але не беруть участі в жодному розрахунку — ні у витратах, ні в середніх. '+
  'Це оцінка, а не факт: я порівнюю день із тим, скільки зазвичай записано в сусідні тижні, і виключаю той, де записано менше ніж 60% від цього, '+
  'або де все внесено за один раз і вийшло менше ніж 85%. Так само виглядає день, коли справді мало їси: через хворобу, дорогу чи навмисне голодування. '+
  'Такий день поверни кнопкою «Рахувати». А день, де бракує одного прийому з чотирьох, я, навпаки, не помічу.';
function importDoneSheet(){
  const R=IMPDONE; if(!R){closeSheet();return}
  let h='<h3>Імпорт завершено</h3>';
  R.results.forEach(r=>{
    h+='<div class="sectitle" style="overflow-wrap:anywhere">'+esc(r.app)+' · '+KIND_N[r.kind]+'</div>';
    if(r.kind==='garmin')h+=garminResultHtml(r);
    else if(r.kind==='rides')h+=ridesResultHtml(r);
    else if(r.kind==='workouts')h+=workoutsResultHtml(r);
    else{
      const n=r.n, cells=[];
      if(n.bw+n.bwRep+n.bwSame+n.bwLost)cells.push(bigNum('Днів ваги',n.bw+n.bwRep));
      if(n.ms+n.msSame)cells.push(bigNum('Днів із замірами',n.ms));
      if(n.food+n.foodRep+n.foodSame+n.foodLost){cells.push(bigNum('Днів їжі',n.food+n.foodRep));cells.push(bigNum('Записів',n.items))}
      cells.push(bigNum('Вже було',n.bwSame+n.foodSame));
      h+='<div class="card" style="margin-top:12px"><div class="row wrap" style="gap:20px">'+cells.join('')+'</div></div>';
      const lost=[];
      if(n.bwLost)lost.push('днів ваги: '+n.bwLost); if(n.msLost)lost.push('замірів тіла: '+n.msLost); if(n.foodLost)lost.push('днів їжі: '+n.foodLost);
      if(lost.length)h+='<p class="muted sm" style="margin-top:10px">Не записано, бо за ці дні лишилось інше джерело, — '+lost.join(', ')+'.</p>';
      const bits=[];
      if(r.bad)bits.push('рядків з нечитабельною датою: '+r.bad);
      if(r.oddKg)bits.push('значень, не схожих на вагу: '+r.oddKg);
      if(bits.length)h+='<p class="muted sm" style="margin-top:10px">Пропущено — '+bits.join(', ')+'.</p>';
    }
  });
  if(R.overlaps.length){
    h+='<div class="sectitle">Де джерела перетнулись</div><div class="card tiny">'+R.overlaps.map(o=>{
      const what=o.kind==='bw'?nDays(o.n)+' ваги є і в ':(o.kind==='food'?nDays(o.n)+' їжі є і в ':'заміри тіла за '+nDays(o.n)+' є і в ');
      return'<div class="lrow"><span class="grow">'+what+esc(srcName(o.old))+', і в '+esc(srcName(o.neu))+'; '+
        (o.choice==='new'?'взято ':'залишено ')+'<b>'+esc(srcName(o.choice==='new'?o.neu:o.old))+'</b>'+
        (o.choice!==o.def?' — за твоїм вибором':'')+'</span></div>'}).join('')+'</div>';
  }
  const part=R.partial.filter(d=>!dayCounted(d.date));
  if(part.length){
    const items=ST.food.log.filter(x=>part.some(d=>d.date===x.date)).length;
    h+='<div class="sectitle">Дні, схожі на неповні: '+part.length+'</div>'+
      '<p class="muted sm">'+PARTIAL_NOTE+'</p>'+
      '<div class="card" style="margin-top:10px">'+partialRows(part,12)+'</div>'+
      '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="partialDropAsk(1)">Видалити ці '+nDays(part.length)+' — записів їжі: '+items+'</button>';
  }
  const frag=R.frag.filter(x=>ST.sessions.some(s=>s.id===x.id&&!sessionCounted(s)));
  if(frag.length){
    h+='<div class="sectitle">Тренування, схожі на уривки: '+frag.length+'</div>'+
      '<p class="muted sm">Менше трьох робочих сетів — це радше початок тренування, ніж тренування. Сети лишаються в історії вправ і в обʼємі, '+
      'але в кількість тренувань ці записи не йдуть. Якщо то був один важкий підхід і це справді все тренування — поверни його.</p>'+
      '<div class="card" style="margin-top:10px">'+frag.slice(0,12).map(x=>
        '<div class="lrow"><div class="grow"><span class="nm sm">'+fmtShort(x.date)+' · '+esc(x.name)+'</span>'+
        '<div class="tiny dim">робочих сетів: '+x.n+'</div></div>'+
        '<button class="btn sm ghost" onclick="fragBack(\''+safeId(x.id)+'\')">Рахувати</button></div>').join('')+'</div>'+
      '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="fragDropAsk()">Видалити ці тренування: '+frag.length+'</button>';
  }
  /* Sets the app could not believe. They are already out of every count; the
     lifter is the only one who can say which way it goes, so both answers are
     one tap and neither is preselected. */
  const odd=(R.odd||[]).filter(x=>impOddStill(x));
  if(odd.length){
    h+='<div class="sectitle">Сети з дивними числами: '+odd.length+'</div>'+
      '<p class="muted sm">Такі числа не бувають або не бувають у людей. Сети лишаються в щоденнику, '+
      'але поки що не йдуть ні в рекорди, ні в обʼєм, ні в розрахунок навантажень — інакше один зіпсований '+
      'рядок у файлі став би вічним рекордом. Якщо число справжнє — підтверди, і все стане на місце.</p>'+
      '<div class="card" style="margin-top:10px">'+odd.slice(0,12).map(function(x,i){
        return'<div class="lrow"><div class="grow"><span class="nm sm">'+fmtShort(x.date)+' · '+esc(x.ex)+'</span>'+
        '<div class="tiny dim">'+kgStr(x.w)+' кг × '+x.reps+' — '+esc(tr(ODD_WORD[x.why]||''))+'</div></div>'+
        '<button class="btn sm ghost" onclick="impOddKeep('+i+')">Вірно</button></div>';
      }).join('')+'</div>'+
      '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="impOddDropAsk()">Видалити ці сети: '+odd.length+'</button>';
  }
  if(R.results.some(r=>r.kind!=='workouts'&&r.kind!=='food'&&r.kind!=='garmin'&&r.kind!=='rides'))h+=bodyOddHtml();
  h+='<button class="btn block primary" style="margin-top:16px" onclick="IMPDONE=null;closeSheet();render()">Готово</button>'+
     '<button class="btn block ghost sm" style="margin-top:8px" onclick="coverageSheet()">Що звідки: покриття по датах</button>';
  R.results.forEach(r=>{
    /* The file name can be a 40-character UUID: it goes on its own small
       line, cut with an ellipsis, so it never runs out of the button. */
    h+='<button class="btn block ghost sm" style="margin-top:8px;flex-direction:column;gap:2px;min-width:0;height:auto;padding-top:10px;padding-bottom:10px" onclick="undoImportAsk(\''+r.batch+'\',0,\'importDoneSheet()\')">'+
      '<span>'+esc(tr('Скасувати імпорт'))+'</span>'+
      '<span style="display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--fs-xs);font-weight:500;color:var(--fg-3)">'+esc(r.file)+'</span></button>';
  });
  if(R.results.length>1)h+='<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportAsk(\''+R.group+'\',1,\'importDoneSheet()\')">Скасувати весь цей імпорт</button>';
  resheet(h);
}
/* One marked set, and what can be done about it.

   `impOddStill` asks whether the mark is still there: once the lifter confirms
   a number, or deletes the set, the row drops off the list by itself instead
   of being tracked separately.

   Finding it by its numbers rather than by an index is deliberate: the list
   is rebuilt after every answer, and an index into a list that reorders is
   how the wrong row gets deleted. */
function impOddFind(x){
  const s=ST.sessions.find(function(s){return s.id===x.id});
  if(!s)return null;
  for(const en of (s.entries||[])){
    const st=(en.sets||[]).find(function(t){return t.odd===x.why&&t.w===x.w&&t.reps===x.reps});
    if(st)return{sess:s,en:en,set:st};
  }
  return null;
}
const impOddStill=x=>!!impOddFind(x);
/* The lifter's word: the number is real. The set rejoins the counts, and
   every record and volume figure is worked out from the log, so nothing has
   to be recomputed by hand. */
function impOddKeep(i){
  const list=(IMPDONE&&IMPDONE.odd||[]).filter(impOddStill), x=list[i];
  if(!x)return;
  const hit=impOddFind(x); if(!hit)return;
  delete hit.set.odd;
  save(); importDoneSheet(); render();
}
function impOddDropAsk(){
  const list=(IMPDONE&&IMPDONE.odd||[]).filter(impOddStill);
  if(!list.length)return;
  confirmSheet(tr('Видалити ці сети?'),
    tr('Зникне сетів: ')+list.length+tr('. Самі тренування лишаться. Повернути можна буде лише новим імпортом.'),
    'Видалити',function(){
      list.forEach(function(x){
        const hit=impOddFind(x); if(!hit)return;
        hit.en.sets=hit.en.sets.filter(function(t){return t!==hit.set});
      });
      save(); importDoneSheet(); render();
    });
}

/* The person was there; the judgement was ours. */
function dayBack(d){
  setDayCounted(d,true);
  if(IMPDONE)importDoneSheet(); else partialDaysSheet();
  render();
}
function fragBack(id){
  setSessionCounted(id,true);
  if(IMPDONE)importDoneSheet();
  render();
}
/* Deleting is offered, never done for him, and says what goes. */
function partialDropAsk(fromDone){
  const list=(fromDone&&IMPDONE?IMPDONE.partial:excludedDays()).filter(d=>!dayCounted(d.date));
  if(!list.length)return;
  const items=ST.food.log.filter(x=>list.some(d=>d.date===x.date)).length;
  window.__drop=list.map(d=>d.date);
  sheet('<h3>Видалити неповні дні?</h3>'+
    '<p class="muted sm">Зі щоденника їжі зникне '+nDays(list.length)+' цілком — записів: '+items+'. Повернути їх можна буде лише новим імпортом того самого файла. '+
    'На розрахунки це не вплине: ці дні в них і так не входять.</p>'+
    '<button class="btn block" style="margin-top:14px" onclick="'+(fromDone?'importDoneSheet()':'partialDaysSheet()')+'">Лишити виключеними</button>'+
    '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="partialDrop('+(fromDone?1:0)+')">Видалити '+nDays(list.length)+'</button>');
}
function partialDrop(fromDone){
  const r=dropFoodDays(window.__drop||[]); window.__drop=null;
  toast('Видалено днів: '+r.days+', записів: '+r.items);
  if(fromDone&&IMPDONE)importDoneSheet(); else partialDaysSheet();
  render();
}
function fragDropAsk(){
  const frag=(IMPDONE?IMPDONE.frag:[]).filter(x=>ST.sessions.some(s=>s.id===x.id&&!sessionCounted(s)));
  if(!frag.length)return;
  window.__drop=frag.map(x=>x.id);
  sheet('<h3>Видалити уривки тренувань?</h3>'+
    '<p class="muted sm">Зникне тренувань: '+frag.length+', разом із сетами в них. Повернути можна буде лише новим імпортом.</p>'+
    '<button class="btn block" style="margin-top:14px" onclick="importDoneSheet()">Лишити</button>'+
    '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="dropSessions(window.__drop||[]);window.__drop=null;importDoneSheet();render()">Видалити</button>');
}
/* Every day that is out of the statistics, wherever it came from. */
function partialDaysSheet(){
  IMPDONE=null;
  const list=excludedDays(), m=ST.food.days||{};
  const kept=Object.keys(m).filter(d=>m[d].by==='me'&&m[d].ok).sort().reverse();
  let h='<h3>Неповні дні</h3><p class="muted sm">'+PARTIAL_NOTE+'</p>';
  h+=list.length?'<div class="card" style="margin-top:12px">'+partialRows(list,60)+'</div>'+
      '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="partialDropAsk(0)">Видалити всі '+nDays(list.length)+'</button>'
    :'<div class="card flat" style="margin-top:12px"><span class="sm muted">Зараз таких днів немає.</span></div>';
  if(kept.length)h+='<div class="sectitle">Повернуто в розрахунки</div><div class="card">'+kept.slice(0,40).map(d=>
    '<div class="lrow"><span class="grow sm num">'+fmtShort(d)+' · '+fnumI(dayTotals(d).kcal)+' ккал</span>'+
    '<button class="btn sm ghost" onclick="clearDayMark(\''+safeId(d)+'\');partialDaysSheet();render()">Повернути оцінку</button></div>').join('')+'</div>';
  h+='<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>';
  resheet(h);
}

/* ============================================================
   5. Coverage — which source covers which stretch
   ============================================================ */
const COVER_N={workouts:'Тренування',bw:'Вага',ms:'Обхвати й жир тіла',food:'Харчування'};
function coverageSheet(){
  IMPDONE=null;
  const c=importCoverage();
  let h='<h3>Що звідки</h3>';
  if(!c.from&&!importsLive().length){
    sheet(h+'<p class="muted sm">Поки що тут порожньо: ні імпортованого, ні записаного.</p>'+
      '<button class="btn block primary" style="margin-top:14px" onclick="importFilesSheet()">Імпортувати файли</button>'+
      '<button class="btn block ghost sm" style="margin-top:8px" onclick="closeSheet()">Закрити</button>');
    return;
  }
  const a=c.from?dayNum(c.from):0, span=c.from?Math.max(1,dayNum(c.to)-a+1):1;
  const pos=d=>((dayNum(d)-a)/span*100);
  if(c.from)h+='<p class="muted sm">Рядок — одне джерело. Смуга показує, які дні воно покриває між '+fmtShort(c.from)+' і '+fmtShort(c.to)+'; порожнє місце — прогалина.</p>';
  const excl=excludedDays().length;
  c.kinds.forEach(k=>{
    if(!k.rows.length)return;
    h+='<div class="sectitle">'+COVER_N[k.kind]+'</div><div class="card">';
    k.rows.forEach(r=>{
      h+='<div style="padding:8px 0"><div class="spread"><span class="nm sm">'+esc(srcName(r.src))+'</span>'+
        '<span class="tiny dim num">'+fmtShort(r.from)+' — '+fmtShort(r.to)+' · '+r.n+' дн.</span></div>'+
        '<div style="position:relative;height:8px;border-radius:4px;background:var(--tile-2);margin-top:7px;overflow:hidden">'+
        r.spans.map(s=>'<span style="position:absolute;top:0;bottom:0;left:'+pos(s.from).toFixed(2)+'%;width:'+
          Math.max(0.6,(dayNum(s.to)-dayNum(s.from)+1)/span*100).toFixed(2)+'%;background:var(--fg);border-radius:2px"></span>').join('')+
        '</div></div>';
    });
    if(k.gaps.length)h+='<div class="tiny muted" style="margin-top:8px">Найдовші прогалини: '+
      k.gaps.map(g=>fmtShort(g.from)+' — '+fmtShort(g.to)+' ('+g.days+' дн.)').join('; ')+'.</div>';
    if(k.kind==='food'&&excl)h+='<div class="spread" style="margin-top:10px"><span class="tiny muted">Із записаних днів неповних: '+excl+'. У розрахунки вони не йдуть.</span>'+
      '<button class="btn sm ghost" onclick="partialDaysSheet()">Показати</button></div>';
    h+='</div>';
  });
  const imps=importsLive();
  if(imps.length){
    h+='<div class="sectitle">Імпортовані файли</div><div class="card">'+imps.map(b=>
      '<div class="lrow"><div class="grow"><span class="nm sm" style="overflow-wrap:anywhere">'+esc(b.name)+'</span>'+
      '<div class="tiny dim">'+esc(b.app||'')+(b.app?' · ':'')+new Date(importWhen(b)).toLocaleDateString(LOC(),{day:'numeric',month:'short',year:'numeric'})+'</div></div>'+
      '<button class="btn sm ghost" onclick="undoImportAsk(\''+safeId(b.id)+'\',0,\'coverageSheet()\')">Скасувати</button></div>').join('')+'</div>';
  }
  h+='<button class="btn block primary" style="margin-top:16px" onclick="closeSheet();render()">Готово</button>'+
     '<button class="btn block ghost sm" style="margin-top:8px" onclick="importFilesSheet()">Імпортувати ще файли</button>';
  resheet(h);
}
/* Undoing from the list is destructive and the numbers behind it are not on
   the screen, so it says what will go before it goes. */
/* What one import batch put in, in words. */
function undoBatchBits(b){
  const bits=[];
  /* The word and its colon are one phrase in the dictionary, so they are
     kept together here rather than joined later: splitting them left the
     bare nouns on an English screen. */
  if(b.sessions.length)bits.push(['тренувань: ',b.sessions.length]);
  if(b.bw.length)bits.push(['днів ваги: ',b.bw.length]);
  if((b.msf||b.ms).length)bits.push(['днів із замірами тіла: ',(b.msf?Object.keys(b.msf.reduce((o,x)=>{o[x[0]]=1;return o},{})).length:b.ms.length)]);
  if((b.food||[]).length)bits.push(['записів їжі: ',b.food.length]);
  if((b.acts||[]).length)bits.push(['активностей: ',b.acts.length]);
  if((b.daily||[]).length)bits.push(['днів сну й відновлення: ',b.daily.length]);
  return bits;
}
/* Undoing an import throws away everything a file brought, and it used to
   happen on the tap: undoImportSheet() did the work on its first line and
   announced it afterwards. Six buttons led there and exactly one asked
   first — including "Скасувати імпорт: <файл>" at the foot of the result
   screen, one stray tap from 938 nights of sleep.

   They all come through here now. It says what will go, counted the same
   way the import counted it going in, and the safe answer is the solid
   button while undoing is the quiet one beneath it.

   `back` is where "Залишити" returns to, so the question never strands
   anybody on a screen they did not come from. */
function undoImportAsk(id,group,back){
  const all=importsLive();
  const list=group?all.filter(function(x){return x.group===id}):all.filter(function(x){return x.id===id});
  if(!list.length)return;
  const sum={}, order=[];
  list.forEach(function(b){undoBatchBits(b).forEach(function(x){
    if(sum[x[0]]==null){sum[x[0]]=0;order.push(x[0])}
    sum[x[0]]+=x[1];
  })});
  const bits=order.map(function(k){return k+sum[k]});
  const what=group?'усе з цього імпорту':'те, що з файла «'+esc(list[0].name)+'»';
  sheet('<h3>Скасувати імпорт?</h3>'+
    '<p class="muted sm" style="margin-top:8px;overflow-wrap:anywhere">Приберу '+what+' — '+
    (bits.join(', ')||'записів уже немає')+
    '. Усе інше лишиться; те, що цей файл замінив своїм, повернеться.</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="'+(back||'closeSheet()')+'">Залишити</button>'+
    '<button class="btn block ghost sm danger" style="margin-top:8px" onclick="undoImportSheet(\''+safeId(id)+'\''+(group?',1':'')+')">Скасувати цей імпорт</button>');
}

/* ============================================================
   A Garmin archive: what is in it, and two switches for what to take
   ============================================================ */
function garminPreviewCard(f,pf,L){
  const n=pf.n, p=f.parcel, sk=p.skipped||{}, skN=Object.keys(sk).reduce((a,k)=>a+sk[k],0);
  /* This was a pill reading "Беру" / "Не беру" — a label of the current
     state, in the first person, shaped like a button. Ivan read "Беру" as
     "take this", tapped both to choose them, and turned both OFF: 770
     activities and 938 nights of sleep went from "Запишу" to "Нового тут
     немає" and he imported nothing at all. It is the app's own switch now,
     which nobody mistakes for a command, and the label says what the thing
     is rather than what the app is about to do with it. */
  const sw=(key,on,label,sub)=>switchRow(label,on,'garminToggle'+key.charAt(0).toUpperCase()+key.slice(1),{sub:sub});
  const add=[];
  if(n.acts)add.push('активностей: '+n.acts);
  if(n.days)add.push('днів сну й відновлення: '+n.days);
  const had=[];
  if(n.actsSame)had.push('активностей: '+n.actsSame);
  if(n.daysSame)had.push('днів: '+n.daysSame);
  return'<div class="card" style="margin-top:12px"><div class="sm">'+L.head+'</div>'+
    '<div class="tiny dim" style="margin-top:4px;overflow-wrap:anywhere">'+esc(f.name)+(L.det?' · '+L.det:'')+'</div>'+
    '<div style="margin-top:10px">'+
    /* A switch for a category the archive does not contain is a question
       with one answer. Only what is in there is offered. */
    /* Zeros in the detail line read as something missing: "770 · силових 0,
       з них із підходами 0" says nothing except that two counts exist. Only
       what is actually in the archive is mentioned. */
    (p.n.acts?sw('acts',pf.want.acts,'Активності',p.n.acts+
      (p.n.strength?' · силових '+p.n.strength+(p.n.sets?', з них із підходами '+p.n.sets:''):'')):'')+
    (p.n.days?sw('days',pf.want.days,'Сон і відновлення',nDays(p.n.days)+' · сон, HRV, пульс спокою, Body Battery, готовність, навантаження'):'')+
    '</div>'+
    '<div class="tiny muted" style="margin-top:8px">'+(add.length?'Запишу — '+add.join(', ')+'.':'Нового тут немає.')+
    (had.length?' Уже є й лишиться як є — '+had.join(', ')+'.':'')+'</div>'+
    (n.fixed?'<div class="tiny muted" style="margin-top:6px">'+tr('Виправлю оцінку зусилля (RPE) у вже записаних: ')+n.fixed+'.</div>':'')+
    (n.actsGone?'<div class="tiny muted" style="margin-top:6px">Видалені раніше вручну, тож не повертаю: '+n.actsGone+'.</div>':'')+
    (skN?'<div class="tiny muted" style="margin-top:6px">Не тренування, тож не беру: '+skN+' (польоти, дихальні вправи, переходи тріатлону).</div>':'')+
    (p.fitSkipped?'<div class="tiny muted" style="margin-top:6px">Частину архіву з файлами тренувань пропущено: вона завелика, щоб розпакувати її на телефоні. Підходи силових з неї не взято.</div>':'')+
    (p.n.strength&&p.n.sets<p.n.strength?'<div class="tiny muted" style="margin-top:6px">Силових без файла з підходами: '+(p.n.strength-p.n.sets)+
      '. Для них лишаю те, що дав підсумок Garmin: вправа, сети, повтори, найбільша вага.</div>':'')+
    '</div>';
}
function garminToggle(k){
  if(!IMP)return;
  const key='garmin:'+k; IMP.choices[key]=IMP.choices[key]==='off'?'on':'off';
  importPreviewSheet();
}
/* switchRow says which way it was moved, rather than asking for a flip: a
   toggle that flips on every call cannot be told apart from a double tap. */
function garminSet(k,v){
  if(!IMP)return;
  IMP.choices['garmin:'+k]=(v==='1')?'on':'off';
  importPreviewSheet();
}
function garminToggleActs(v){garminSet('acts',v)}
function garminToggleDays(v){garminSet('days',v)}
function garminResultHtml(r){
  const n=r.n;
  return'<div class="card" style="margin-top:12px"><div class="row wrap" style="gap:20px">'+
    bigNum('Активностей',n.acts)+bigNum('З підходами',n.sets)+bigNum('Днів відновлення',n.days)+bigNum('Вже було',n.actsSame+n.daysSame)+
    '</div></div><p class="muted sm" style="margin-top:10px">Активності — на екрані «Активності», там само картка відновлення.</p>';
}
