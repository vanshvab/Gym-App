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
/* A PDF's words, page by page, from its text layer only — the pictures in it
   are never decoded or sent. A bought guide is 20–100 pages of prose,
   photos and tables; its text runs to 30 000–80 000 characters, far past
   what one read takes, so the pages are kept apart here and read in parts
   (piParts). Past PI_PDF_PAGES the read is refused with the page count
   rather than cut short without a word. */
const PI_PDF_PAGES=60;
async function piPdfOpen(file,any){
  const lib=await loadScript(PI_PDF,'pdfjsLib');
  lib.GlobalWorkerOptions.workerSrc=PI_PDFW;
  const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  if(!any&&doc.numPages>PI_PDF_PAGES){if(doc.destroy)doc.destroy();throw new PiReadError('long',{pages:doc.numPages,max:PI_PDF_PAGES})}
  return doc;
}
async function piPdfText(doc,p){return(await piPdfPage(doc,p)).text}
/* One page: its words with their place (domain/import-tables.js reads the
   tables off them) and its text as lines. v: 0 upright, 1 turned to read
   upwards, -1 downwards (a day label printed sideways). */
async function piPdfPage(doc,p){
  const page=await doc.getPage(p), tc=await page.getTextContent();
  const items=tc.items.filter(it=>it.str&&it.str.trim()).map(it=>{const m=it.transform;
    return{s:it.str,x:m[4],y:m[5],w:it.width||0,h:it.height||Math.hypot(m[2],m[3])||10,v:Math.abs(m[1])>Math.abs(m[0])?(m[1]>0?1:-1):0}});
  /* pdf.js gives runs of text with positions, not lines: a line is the runs
     that share a baseline, read left to right. */
  const rows=new Map();
  tc.items.forEach(it=>{
    if(!it.str||!it.str.trim())return;
    const y=Math.round(it.transform[5]/3)*3, x=it.transform[4];
    if(!rows.has(y))rows.set(y,[]);
    rows.get(y).push({x,s:it.str});
  });
  if(page.cleanup)page.cleanup();
  return{items,text:[...rows.keys()].sort((a,b)=>b-a).map(y=>rows.get(y).sort((a,b)=>a.x-b.x).map(r=>r.s).join(' ')).join('\n')};
}
/* A page as a picture, for a scan: drawn by pdf.js at PI_IMG_EDGE on its
   long side and sent as JPEG, the same size a photo of a page is sent at. */
async function piPdfImage(doc,p){
  const page=await doc.getPage(p), v1=page.getViewport({scale:1});
  const k=PI_IMG_EDGE/Math.max(v1.width,v1.height), vp=page.getViewport({scale:k});
  const c=document.createElement('canvas'); c.width=Math.round(vp.width); c.height=Math.round(vp.height);
  const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height);
  await page.render({canvasContext:g,viewport:vp}).promise;
  if(page.cleanup)page.cleanup();
  return c.toDataURL('image/jpeg',PI_IMG_Q);
}
async function readPdfPages(file){
  const doc=await piPdfOpen(file), pages=[];
  try{for(let p=1;p<=doc.numPages;p++)pages.push(await piPdfText(doc,p))}
  finally{if(doc.destroy)doc.destroy()}
  return pages;
}
/* ---------- a long text in parts ----------
   One read is one model answer of at most IMP.maxTokens (worker/import-ai.js,
   6 000) and at most IS_LIMIT.days (14) days. A six-day program is ~4 000
   tokens of JSON and fits in ~4 000 characters of source, so a part is whole
   pages up to PI_PART characters — never a page cut in two unless one page
   alone is longer, then it is cut between lines. PI_PART stays well under
   the server's IMP.text (20 000), which test/pdf-long-import.test.js holds.
   Pages with no words (a photo, a cover, a scanned table) are not sent; they
   are returned so the person is told which pages held only pictures.
   Pure: pages in, parts out. Page numbers count from 1. */
const PI_PART=4000, PI_PARTS_MAX=16, PI_PART_PAR=3;
function piParts(pages,max,only){
  max=max||PI_PART;
  const parts=[], bare=[]; let cur=null;
  const flush=()=>{if(cur){parts.push(cur);cur=null}};
  (pages||[]).forEach((txt,i)=>{
    const n=i+1, t=String(txt||'').trim();
    if(only&&!only.has(n)){flush();return}     // a page read some other way: not sent, and no part runs across it
    if(!t){bare.push(n);return}
    if(t.length>max){
      flush();
      let chunk='';
      t.split('\n').forEach(line=>{
        while(line.length>max){if(chunk){parts.push(piOne(chunk,n));chunk=''}parts.push(piOne(line.slice(0,max),n));line=line.slice(max)}
        if(chunk&&chunk.length+1+line.length>max){parts.push(piOne(chunk,n));chunk=''}
        chunk=chunk?chunk+'\n'+line:line;
      });
      if(chunk)parts.push(piOne(chunk,n));
      return;
    }
    if(cur&&cur.text.length+2+t.length>max)flush();
    if(cur){cur.text+='\n\n'+t;cur.to=n;cur.pages.push({n,text:t})}else cur=piOne(t,n);
  });
  flush();
  return{parts,bare};
}
function piOne(text,n){return{text,from:n,to:n,pages:[{n,text}]}}
/* A part in two, for a second try with shorter answers: between its pages
   when it has several — a day's heading never parted from its rows — and
   between lines only when it is one page. */
function piHalves(p){
  const ps=p.pages||[{n:p.from,text:p.text}];
  const mk=list=>({text:list.map(x=>x.text).join('\n\n'),from:list[0].n,to:list[list.length-1].n,pages:list});
  if(ps.length>1){const m=Math.ceil(ps.length/2);return[mk(ps.slice(0,m)),mk(ps.slice(m))]}
  const mid=p.text.lastIndexOf('\n',Math.floor(p.text.length/2)), cut=mid>0?mid:Math.floor(p.text.length/2);
  return[piOne(p.text.slice(0,cut),p.from),piOne(p.text.slice(cut),p.from)];
}
/* Runs of page numbers as ranges: [3,4,5,9] → [{from:3,to:5},{from:9,to:9}]. */
function piRanges(nums){
  const out=[];
  nums.slice().sort((a,b)=>a-b).forEach(n=>{
    const last=out[out.length-1];
    if(last&&n<=last.to+1)last.to=Math.max(last.to,n);else out.push({from:n,to:n});
  });
  return out;
}
/* Reads that end the whole job at once: retrying the next part cannot help. */
const PI_FATAL=['offline','signin','limit','consent','unset','slow'];
/* The per-minute guard counts calls in the last 60 s: a part it refused waits
   that long and is read again, at most PI_PACE.bursts times in one job. */
const PI_PACE={burstWait:61000,bursts:4};
/* Every part read, PI_PART_PAR at a time. A part the reader garbled is read
   again as two halves (a shorter answer is the usual cure); a part that still
   fails, and the pages with no words, are reported by page — never dropped
   without a word. A part that holds no exercises (a foreword, a chapter on
   sleep) is simply nothing. One fatal answer stops the job with that reason.
   read(text) → a piReadResult or a PiReadError. onPart(done, of). */
async function piReadParts(split,read,onPart){
  const queue=split.parts.map((p,i)=>Object.assign({key:[i]},p)), got=[], failed=[];
  let done=0, of=queue.length, fatal=null, empties=0, bursts=0, pause=null;
  async function worker(){
    while(queue.length&&!fatal){
      if(pause){await pause;continue}   // the queue may have emptied meanwhile
      const p=queue.shift();
      try{const r=await read(p.text,p);got.push({p,r})}
      catch(e){
        const why=e&&e.why||'down';
        if(why==='burst'){
          queue.unshift(p);
          if(!pause){
            if(++bursts>PI_PACE.bursts){fatal=new PiReadError('limit');break}
            pause=new Promise(ok=>setTimeout(ok,PI_PACE.burstWait)).then(()=>{pause=null});
          }
          continue;
        }
        if(PI_FATAL.indexOf(why)>=0){fatal=fatal||e;break}
        if(why==='empty')empties++;
        else if((why==='shape'||why==='full')&&(p.half||0)<3&&p.text.length>400){
          const h=(p.half||0)+1;
          piHalves(p).forEach((x,i)=>queue.push(Object.assign(x,{half:h,key:p.key.concat(i)})));
          of+=2;
        }
        else failed.push({p,why:why==='full'?'shape':why});
      }
      done++; onPart&&onPart(done,of);
    }
  }
  const n=Math.max(1,Math.min(PI_PART_PAR,queue.length));
  await Promise.all(Array.from({length:n},worker));
  if(fatal)throw fatal;
  /* back in document order: a half after the part it was cut from */
  const order=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const x=a[i]==null?-1:a[i],y=b[i]==null?-1:b[i];if(x!==y)return x-y}return 0};
  return{got:got.sort((a,b)=>order(a.p.key,b.p.key)),failed,empties};
}
/* The parts' answers as one result, in page order. Programs: their days end
   to end, the first name the reader gave. Logged workouts: their sessions,
   with the flags renumbered (w0… are per answer). When parts disagree about
   what the document is, the kind most parts saw wins and the others' pages
   are named as not read. Nothing read at all → the reason most parts gave. */
function piMergeParts(res,bare){
  const progs=res.got.filter(x=>x.r.kind==='program'), wks=res.got.filter(x=>x.r.kind==='workouts');
  const asWk=wks.length>progs.length;
  const left=(asWk?progs:wks).map(x=>x.p);
  const unread=piRanges([].concat.apply([],res.failed.map(f=>f.p).concat(left).map(p=>{const a=[];for(let i=p.from;i<=p.to;i++)a.push(i);return a})));
  const pics=piRanges(bare||[]);
  if(asWk){
    const items=[], flags={};
    wks.forEach(x=>{
      const off=items.length;
      Object.keys(x.r.flags||{}).forEach(k=>{flags[k.replace(/^w(\d+)/,(m,d)=>'w'+(+d+off))]=x.r.flags[k]});
      x.r.value.items.forEach(w=>items.push(w));
    });
    return{kind:'workouts',value:{kind:'workouts',items},flags,model:wks[0].r.model,unread,pics};
  }
  if(!progs.length){
    const whys=res.failed.map(f=>f.why);
    const why=whys.length?whys.sort((a,b)=>whys.filter(w=>w===b).length-whys.filter(w=>w===a).length)[0]:'empty';
    throw new PiReadError(why);
  }
  const days=[], unknownText=[]; let name='';
  progs.forEach(x=>{if(!name&&x.r.prog.name)name=x.r.prog.name;x.r.prog.days.forEach(d=>days.push(d));(x.r.prog.unknownText||[]).forEach(u=>unknownText.push(u))});
  /* A block's title is printed once, over its first page: the parts after it
     do not see it. A day the reader gave a week but no block stands in the
     block of the day before it. */
  days.forEach((d,i)=>{if(i&&!d.block&&d.week!=null&&days[i-1].block)d.block=days[i-1].block});
  return{kind:'program',prog:{name,days,unknownText,unread,pics},model:progs[0].r.model};
}
/* One part of a long document. An answer cut at the reader's own limits
   (more than IS_LIMIT.days days or IS_LIMIT.items rows — the rest dropped by
   the check) is read again in halves, so no day falls off the end; past
   three halvings what was read is kept. */
const PI_FULL=/^(days\[|d\d+\.items\[|items\[)/;
function piPartReader(kind,job){
  return async function(text,p){
    const r=await piStructure(kind,text,[],job);
    if(r.full&&((p&&p.half)||0)<3)throw new PiReadError('full');
    return piReadResult(r);
  };
}
/* A PDF, read in parts. onStep('prepare') while its pages are read here,
   then onStep('read', done, of) as the parts come back. */
async function readPdfProgram(file,onStep,kind,ask){
  onStep('prepare');
  const doc=await piPdfOpen(file,true);
  try{
    const got=[]; for(let p=1;p<=doc.numPages;p++)got.push(await piPdfPage(doc,p));
    const pages=got.map(g=>g.text);
    /* tables first, by rule (T52): the model reads only the pages the rule could not */
    const rule=ptabReadPages(got);
    if(rule.rows.length)return await piReadRuled(rule,pages,kind,onStep);
    if(doc.numPages>PI_PDF_PAGES)throw new PiReadError('long',{pages:doc.numPages,max:PI_PDF_PAGES});
    const split=piParts(pages,PI_PART);
    /* nothing in the text layer: a scan, or pages saved as pictures — read page by page as pictures */
    if(!split.parts.length)return await piReadScan(doc,kind,onStep,ask);
    if(split.parts.length>PI_PARTS_MAX)throw new PiReadError('long',{pages:pages.length,max:PI_PDF_PAGES});
    const of=split.parts.length;
    onStep('read',of>1?1:0,of>1?of:0);
    const res=await piReadParts(split,piPartReader(kind,piJobId()),(done,all)=>{if(all>1)onStep('read',Math.min(done+1,all),all,true)});
    return piMergeParts(res,split.bare);
  }finally{if(doc.destroy)doc.destroy()}
}
/* ---------- tables read by rule (T52) ----------
   A guide printed as tables (domain/import-tables.js) is read cell by cell,
   with no model and no page limit. Pages that read like a program but hold no
   table the rule found (`loose`) — and only those — go to the model, as one
   job, within every AI_* limit; if the model cannot read them, the tables
   still come in and those pages are named. The check screen says how much
   came from where (`cover`). */
async function piReadRuled(rule,pages,kind,onStep){
  const prog=piFromRule(rule);
  const loose=rule.loose||[];
  prog.cover={rows:rule.rows.length,cells:prog.cellsUnread,rule:rule.read.length,ai:loose.length,pages:rule.pages};
  delete prog.cellsUnread;
  if(!loose.length)return{kind:'program',prog,model:''};
  const split=piParts(pages,PI_PART,new Set(loose));
  if(loose.length>PI_PDF_PAGES||split.parts.length>PI_PARTS_MAX)throw new PiReadError('long',{pages:loose.length,max:PI_PDF_PAGES});
  const of=split.parts.length;
  onStep('read',of>1?1:0,of>1?of:0);
  let res;
  try{res=await piReadParts(split,piPartReader(kind,piJobId()),(done,all)=>{if(all>1)onStep('read',Math.min(done+1,all),all,true)})}
  catch(e){res={got:[],failed:split.parts.map(p=>({p,why:e&&e.why||'down'}))}}
  const progs=res.got.filter(x=>x.r.kind==='program');
  const add=[]; progs.forEach(x=>x.r.prog.days.forEach(d=>add.push(Object.assign({},d,{page:x.p.from}))));
  prog.days=prog.days.concat(add).sort((a,b)=>a.page-b.page);
  const missed=res.failed.map(f=>f.p).concat(res.got.filter(x=>x.r.kind!=='program').map(x=>x.p));
  prog.unread=piRanges([].concat.apply([],missed.map(p=>{const a=[];for(let i=p.from;i<=p.to;i++)a.push(i);return a})));
  prog.cover.aiRead=progs.reduce((n,x)=>n+(x.p.to-x.p.from+1),0);
  return{kind:'program',prog,model:progs.length?progs[0].r.model:''};
}
/* The rule's raw rows → the program the draft is made from, in the same
   shape the model's reading takes (piFromStructure), so the check screen and
   the plan builder have one path. PROGF.normalize reads each cell; the
   numbers kept are what was written: a range of reps as its two ends, a
   written RPE range as its middle, rest as its middle in seconds. */
function piFromRule(raw){
  const p=PROGF.normalize(raw), days=[], mid=a=>a?(a[0]+a[1])/2:null;
  let k=0;
  p.blocks.forEach(b=>b.weeks.forEach(w=>w.days.forEach(d=>{
    const first=raw.rows[k];
    const items=d.rows.map(r=>{
      const src=raw.rows[k++], c=src.cells, R=r.reps, timed=!!R&&R.kind==='time';
      let lo=null,hi=null;
      if(R&&(R.kind==='range'||R.kind==='fixed')){lo=R.lo;hi=R.hi}
      else if(R&&R.kind==='list'){lo=Math.min.apply(null,R.list.map(x=>x[0]));hi=Math.max.apply(null,R.list.map(x=>x[1]))}
      else if(R&&R.kind==='parts'){lo=R.parts[0][0];hi=R.parts[0][1]}
      const none=x=>!x||/^\s*(n\/?a|none|-|—)\s*$/i.test(x);
      return{name:r.name,raw:Object.keys(c).filter(f=>f!=='exercise').map(f=>c[f]).join(' · '),
        sets:timed?1:r.sets,repLow:timed?null:lo,repHigh:timed?null:hi,rest:r.rest?Math.round(mid(r.rest)):null,rir:null,
        rpe:r.effort.early?mid(r.effort.early):null,rpeLast:r.effort.last?mid(r.effort.last):null,
        technique:none(c.technique)?'':c.technique,superset:r.group,note:none(c.note)?'':c.note,conf:1,
        track:timed?'dur':null,minutes:timed?R.lo/60:null,km:null,flags:[],bare:r.sets==null&&!timed};
    });
    days.push({name:d.name||'',weekday:null,block:b.name,week:w.n,deload:w.deload,restAfter:d.restAfter,items,page:first?first.page:0});
  })));
  return{name:'',days,unknownText:[],unread:[],pics:[],cellsUnread:p.unread.length};
}
/* ---------- a scan ----------
   A PDF with no text at all is pictures of pages (a scan, a photo export).
   Each page is drawn as a picture and read on its own through the same
   reader as a photo (worker/import-ai.js, the vision models, every limit and
   the cache: a page read before — the same picture — is not paid for again).
   All pages are one job (the per-minute guard counts them once). Up to
   PI_SCAN_ASK pages are read without asking; past that, `ask` puts the
   choice to the person — all of them, or the first PI_SCAN_ASK — since each
   page is one paid read (Ivan, 12 Dec). Pages not read are named. */
const PI_SCAN_ASK=12;
async function piReadScan(doc,kind,onStep,ask){
  const n=doc.numPages;
  let take=n;
  if(n>PI_SCAN_ASK){
    const how=ask?await ask({pages:n,free:PI_SCAN_ASK}):'first';
    if(how==='none')throw new PiReadError('scan',{pages:n});
    if(how!=='all')take=PI_SCAN_ASK;
  }
  const split={parts:Array.from({length:take},(_,i)=>({text:'',from:i+1,to:i+1,pages:[{n:i+1,text:''}]})),bare:[]};
  const job=piJobId();
  onStep('read',1,take,'page');
  const res=await piReadParts(split,async(t,p)=>piReadResult(await piStructure(kind,'',[await piPdfImage(doc,p.from)],job)),
    (done,all)=>onStep('read',Math.min(done+1,all),all,'page'));
  const r=piMergeParts(res,[]);
  if(take<n){const skip={from:take+1,to:n,free:take};
    if(r.prog)r.prog.skipped=[skip];else r.skipped=[skip]}
  return r;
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
class PiReadError extends Error{constructor(why,info){super('read:'+why);this.why=why;this.info=info||null}}
/* How long the phone waits for one read: the server may try two models, each
   with IMP.timeout (60 s, worker/import-ai.js), before it answers. The phone
   giving up first turned a slow but good read into "the reader didn't
   answer" (api()'s normal wait is 30 s). */
const PI_WAIT=2*60000+15000;
/* What the server or the network said → the reason the screen states.
   Every reason has its own sentence (ui/screen-progimport.js PI_WHY_TXT);
   'down' is only for a server that truly did not answer. */
function piWhyOf(e){
  if(!e)return'down';
  if(e.status===401)return'signin';
  if(e.code==='offline')return'offline';
  if(e.code==='timeout')return'slow';
  if(e.code==='import.too_long'||e.status===413)return'long';
  return'down';
}
function piWhyOff(r){
  const why=r&&r.reason;
  /* the per-minute guard (worker/ai-guard.js, AI_BURST_MIN): a long document
     read in parts can meet it; it passes in a minute, so the parts wait */
  if(why==='limit'&&r.limit==='burst')return'burst';
  return['limit','unset','shape','consent','refused','empty'].indexOf(why)>=0?why:'down';
}
/* Text or pictures → the checked shape, or a PiReadError. */
/* One import job, one id: the server's per-minute guard counts the parts of
   a job as one request (worker/ai-guard.js); every other limit counts each. */
const piJobId=()=>(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'j'+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
async function piStructure(kind,text,images,job){
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new PiReadError('offline');
  let r=null;
  const body={kind:kind||'auto',text:text||'',images:images||[]};
  if(job)body.job=job;
  try{r=await api('import/structure',{method:'POST',timeout:PI_WAIT,body})}
  catch(e){throw new PiReadError(piWhyOf(e))}
  if(!r||r.off||!r.ok)throw new PiReadError(piWhyOff(r));
  /* checked again here: the client trusts no shape it did not check */
  const c=r.value&&r.value.kind==='workouts'?checkWorkoutsStructure(r.value):checkProgramStructure(r.value);
  if(!c.ok)throw new PiReadError(c.reason==='empty'?'empty':'shape');
  return{kind:c.value.kind,value:c.value,flags:c.flags,model:r.model||'',full:(r.dropped||[]).concat(c.dropped||[]).some(d=>PI_FULL.test(d))};
}
/* The checked program → the program the draft is made from. Each row keeps
   what the review screen shows beside it: the words as written, what is
   doubtful, how sure the reader was. */
function piFromStructure(v,flags){
  return{name:v.name||'',days:v.days.map((d,di)=>({name:d.name||'',weekday:d.weekday,
    block:d.block||'',week:d.week==null?null:d.week,deload:d.deload||null,restAfter:d.restAfter||null,items:d.items.map((it,ii)=>({
    name:it.name,raw:it.raw,sets:it.sets,repLow:it.repLow,repHigh:it.repHigh,rest:it.rest,rir:it.rir,rpe:it.rpe,rpeLast:it.rpeLast,
    technique:it.technique||'',superset:it.superset,note:it.note,conf:it.conf,track:it.track,minutes:it.minutes,km:it.km,
    flags:(flags||{})['d'+di+'.i'+ii]||[],bare:it.sets==null&&!it.track}))})),unknownText:v.unknownText||[]};
}
/* One file → {kind:'program', prog} or {kind:'workouts', value, flags}.
   onStep(stage, done, of) says what is happening: 'prepare' · 'read', and
   for a document read in parts, how many of them are back. */
async function readProgramFile(file,onStep,kind,ask){
  const k=piKind(file); onStep=onStep||(()=>{});
  /* a table under an "Exercise" header is read the way a PDF's tables are (domain/import-tables.js); any other shape by parseProgramTable */
  if(k==='csv'){const t=parseTable(await file.text()), rows=[t.raw].concat(t.rows), r=ptabFromRows(rows);
    if(r){const prog=piFromRule(r);prog.cover={rows:r.rows.length,cells:prog.cellsUnread,rule:1,ai:0,pages:1};delete prog.cellsUnread;return{kind:'program',prog}}
    return{kind:'program',prog:parseProgramTable(rows)}}
  if(k==='sheet'){
    const sheets=await readSheetRows(file), prog={name:(file.name||'').replace(/\.[^.]+$/,''),days:[]};
    let cover=null;
    sheets.forEach(sh=>{
      const r=ptabFromRows(sh.rows);
      if(r){const q=piFromRule(r);q.days.forEach(d=>{if(!d.name)d.name=sh.name});prog.days=prog.days.concat(q.days);
        cover=cover||{rows:0,cells:0,rule:0,ai:0,pages:sheets.length};cover.rows+=r.rows.length;cover.cells+=q.cellsUnread;cover.rule++;return}
      const p=parseProgramTable(sh.rows);
      /* A sheet that produced one unnamed day is a day named after the sheet. */
      if(p.days.length===1&&!p.days[0].name&&sheets.length>1)p.days[0].name=sh.name;
      prog.days=prog.days.concat(p.days);
    });
    if(cover)prog.cover=cover;
    return{kind:'program',prog};
  }
  if(k==='pdf')return readPdfProgram(file,onStep,kind,ask);
  onStep('prepare');
  const text=k==='image'?'':await file.text();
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
/* Pasted text: one read, as it always was — unless it is longer than one
   read takes (a whole guide copied out), then in parts like a PDF, its
   paragraphs standing in for pages. */
const PI_TEXT_ONE=18000;
async function readProgramText(text,kind,onStep){
  if(String(text||'').length<=PI_TEXT_ONE)return piReadResult(await piStructure(kind,text,[]));
  const split=piParts(String(text).split(/\n\s*\n/),PI_PART);
  if(split.parts.length>PI_PARTS_MAX)throw new PiReadError('longText');
  const res=await piReadParts(split,piPartReader(kind,piJobId()),
    (done,all)=>{onStep&&onStep('read',Math.min(done+1,all),all,true)});
  const r=piMergeParts(res,[]);
  /* paragraphs are not pages: what failed is counted, not numbered */
  if(r.prog){r.prog.unread=[];r.prog.textUnread=res.failed.length}
  return r;
}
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
  return{name:prog.name||'',from:prog.source||'',days:(prog.days||[]).map((d,i)=>({name:d.name||('День '+(i+1)),
    /* where the day stands in a program written over weeks (PROGF.fromDays) */
    block:d.block||'',week:d.week||null,deload:d.deload||null,restAfter:d.restAfter||null,items:d.items.map(it=>{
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
      rir:it.rir==null?null:it.rir,rpe:it.rpe==null?null:it.rpe,rpeLast:it.rpeLast==null?null:it.rpeLast,
      technique:it.technique||'',superset:it.superset||null};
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
/* The draft as the program's shape (domain/program-format.js). Rows are
   named by the catalogue exercise they were settled to, so two weeks that
   name the same movement in different words still line up; a row left out
   or not settled is not part of the plan. */
function draftProgram(dr){
  return PROGF.fromDays((dr.days||[]).map(d=>Object.assign({},d,{items:d.items.filter(it=>it.on&&it.exId&&it.how!=='similar')
    .map(it=>Object.assign({},it,{name:it.exId,sets:it.setsKnown?it.sets:null}))})));
}
/* What the check screen states about the whole document — counted over
   every row read, settled or not. */
function draftShape(dr){
  return PROGF.summary(PROGF.fromDays(((dr&&dr.days)||[]).map(d=>Object.assign({},d,{items:d.items.map(it=>Object.assign({},it,{sets:it.setsKnown?it.sets:null}))}))));
}
const draftWeeks=dr=>(dr.days||[]).some(d=>d.week!=null);
/* One slot of the plan from a draft row. */
function draftSlot(it){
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
}
/* The reviewed draft as what the plan builder starts from.
   A program written over weeks is not a list of days to train in a row: each
   block becomes ONE mesocycle — the days of its first working week, the
   author's sets for every working week and for the deload (PROGF.blockPlan →
   newMeso's wk / dlw), its length the block's working weeks and its reserve
   the author's. Later blocks wait as plans of their own (queue). A block
   whose weeks change their movements is carried the same way for now — its
   first working week — and says so (`leads`), until the program can lead
   itself (T51). */
function draftToPlan(dr){
  /* A Hevy folder is a program here (its routines are the days), so it keeps
     the folder's name and lands in a folder of its own kind, "Hevy", beside
     whatever else came from there (ui/screen-onboard.js, runStartNow). */
  const base={name:dr.name||'',kind:'custom',src:'import',dirName:dr.from==='hevy'?'Hevy':''};
  if(!draftWeeks(dr))return Object.assign(base,{days:dr.days.map(d=>({name:d.name,
    slots:d.items.filter(it=>it.on&&it.exId&&it.how!=='similar').map(draftSlot)})).filter(d=>d.slots.length)});
  const prog=draftProgram(dr), shape=PROGF.compat(prog);
  /* the draft row behind a slot: the same day and place in the block's first working week */
  const plans=prog.blocks.map((b,bi)=>{
    const bp=PROGF.blockPlan(prog,bi);
    const first=b.weeks.find(w=>!w.deload)||b.weeks[0];
    const src=dr.days.filter(d=>(d.block||'')===b.name&&(d.week==null?1:d.week)===first.n);
    const days=bp.days.map((d,di)=>{
      const items=(src[di]?src[di].items:[]).filter(it=>it.on&&it.exId&&it.how!=='similar');
      return{name:d.name,slots:d.slots.map((sl,si)=>{
        const s=draftSlot(items[si]||{exId:sl.name,sets:sl.sets,repLow:sl.repLow,repHigh:sl.repHigh});
        if(bp.fits&&sl.wk&&s.sets===sl.wk[0]){s.wk=sl.wk.slice();if(sl.dlw)s.dlw=sl.dlw}
        return s;
      })};
    }).filter(d=>d.slots.length);
    const rir=v=>v==null?null:clamp(Math.round(v),0,4);
    return{name:(dr.name||'')+(prog.blocks.length>1?' · '+(b.name||String(bi+1)):''),days,
      weeks:bp.weeks,startRIR:rir(bp.startRIR),endRIR:rir(bp.endRIR),fits:bp.fits};
  }).filter(p=>p.days.length);
  if(!plans.length)return Object.assign(base,{days:[]});
  const one=plans[0];
  return Object.assign(base,{name:one.name,days:one.days,weeks:one.weeks,startRIR:one.startRIR,endRIR:one.endRIR,
    leads:shape.mode,dirName:base.dirName||(plans.length>1?(dr.name||one.name):''),queue:plans.slice(1)});
}
