/* OVERHUMAN — screen: bring a program over
   Pick where it comes from, the app reads it, the person checks what was read,
   and it opens in the plan builder. The check is not optional: a name read
   off a photo or a PDF is a guess until someone has looked at it.
   Layer rule: files under domain/ and core/ never touch the DOM.            */

let PIMP=null;   // {progs:[...], draft, busy, msg}

/* One way in. The person does not have to know what kind of thing they
   hold: a file is read by its type, and whatever is pasted is sorted into a
   link, an account key or plain text. Hevy is one app among many. */
function viewProgImport(){
  const chip=(ic,t)=>'<span>'+icon(ic,14)+t+'</span>';
  const hero=PIMP&&PIMP.read?piReadHtml():
    /* One card, two ways in: a file, or whatever was copied. The fanned
       tiles say "anything goes" before a word is read. */
    '<div class="pihero">'+
      '<div class="pifan" aria-hidden="true"><span>'+icon('camera',22)+'</span><span>'+icon('note',24)+'</span><span>'+icon('meso',22)+'</span></div>'+
      '<b>Фото, файл чи посилання</b>'+
      '<p>Розпізнаю дні, вправи, сети й повтори</p>'+
      '<button class="btn block primary" onclick="piPickFile()">'+icon('upload',18)+' Обрати файли</button>'+
      '<div class="pichips">'+chip('camera','Скриншот')+chip('note','PDF')+chip('meso','Excel · CSV')+'</div>'+
      '<div class="pisep"></div>'+
      /* the field's name is said out loud too, not only shown as a placeholder (audit D15) */
      '<div class="pipaste">'+
        '<textarea id="pi_in" rows="1" aria-label="'+esc(tr('Посилання чи текст'))+'" placeholder="'+esc(tr('Посилання чи текст'))+'" oninput="piSense(this.value)"></textarea>'+
        '<button class="pipbtn" id="pi_go" onclick="piPasteOrRead()">'+esc(tr('Вставити'))+'</button></div>'+
      '<span id="pi_kind" class="pikind" aria-live="polite"></span>'+
    '</div>';
  /* On the kit (audit V12): its own Back, title and spacing; the reading or
     failed state stands where the card was — same place, nothing jumps. */
  return uiScreen({title:'Перенести програму',body:uiStack(
    '<p class="muted sm">З будь-якого застосунку, від тренера чи з інтернету. Спершу покажу прочитане — ти перевіриш.</p>',
    hero,
    '<input type="file" id="pi_file" hidden accept="image/*,.pdf,.xlsx,.xls,.xlsm,.ods,.numbers,.csv,.tsv,.txt,.md,text/plain,text/csv,application/pdf" multiple onchange="piFile(this)">'+
    '<p class="piapps">'+esc(tr('Наприклад, з'))+' <b>Hevy</b>, <b>Strong</b>, <b>Fitbod</b> '+esc(tr('чи'))+' <b>Google Sheets</b></p>',
    uiList([uiRow({label:'Тренування, вага, заміри з файлів',cls:'wk-wrap',onclick:'importFilesSheet()',chev:true}),
            uiRow({label:'Відновити резервну копію',onclick:'importSheet()',chev:true})],'Не програма, а історія?'))});
}
/* Empty field: the button pastes from the clipboard. Something in it: the
   same button reads it. One control, never a dead one. */
async function piPasteOrRead(){
  const el=$('#pi_in'); if(!el)return;
  if(el.value.trim())return piPaste();
  try{const t=await navigator.clipboard.readText(); if(t){el.value=t;piSense(t);return}}catch(e){}
  el.focus();
}
const PI_KEY=/^[A-Za-z0-9]{8}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{12}$/;
/* The address inside a short message, which is what Hevy's Share button
   actually puts on the clipboard: "check out my routine folder on Hevy."
   and then the link. Only for a SHORT paste — a copied routine page carries
   the address too, at the end of thousands of characters, and that one is
   meant to be read as text. */
const PI_URL=/https?:\/\/[^\s<>"']+/i;
function piUrlIn(v){
  if(String(v).length>400)return'';
  const m=String(v||'').match(PI_URL);
  return m?m[0].replace(/[.,;)\]]+$/,''):'';
}
function piWhat(v){
  v=String(v||'').trim(); if(!v)return'';
  if(/^https?:\/\/\S+$/i.test(v))return'link';
  if(PI_KEY.test(v))return'key';
  if(piUrlIn(v))return'link';
  return'text';
}
function piSense(v){
  const k=piWhat(v), el=$('#pi_kind'), btn=$('#pi_go'), ta=$('#pi_in');
  if(btn)btn.textContent=tr(k?'Прочитати':'Вставити');
  if(btn&&btn.classList)btn.classList.toggle('on',!!k);
  if(ta){ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,180)+'px'}
  if(!el)return;
  el.textContent=k==='link'?tr('Посилання'):k==='key'?tr('Ключ API Hevy'):k==='text'?tr('Текст програми'):'';
}
function piPaste(){
  const v=(($('#pi_in')||{}).value||'').trim(), k=piWhat(v);
  if(!k){toast('Додай посилання чи текст');return}
  if(k==='link')return piLink(piUrlIn(v)||v);
  if(k==='key')return piHevy(v);
  piRun(step=>readProgramText(v,'auto',step));
}
function piPickFile(){const i=$('#pi_file');if(!i)return;i.value='';i.click()}
/* ---------- reading ----------
   One place on the import screen holds the reading: "reading…", then the
   result, or an honest "couldn't read it right now" with the reason and the
   two ways on — try again, or build the plan by hand. It occupies the same
   place in every state, so nothing jumps. */
function piState(st){PIMP=Object.assign(PIMP||{progs:[]},{read:st});render()}
function piReadHtml(){
  const r=PIMP&&PIMP.read; if(!r)return'';
  if(r.state==='ask')return'<div class="pistate" role="status">'+icon('warn',22,0,true)+
    '<b>'+esc(t('imp.scanAskTitle'))+'</b><p>'+esc(t('imp.scanAskBody',{n:r.pages,free:r.free}))+'</p>'+
    uiStack(uiBtn(t('imp.scanAll',{n:r.pages}),'piScanPick(\'all\')','primary'),uiBtn(t('imp.scanFirst',{free:r.free}),'piScanPick(\'first\')',''),
      uiBtn(t('imp.scanNone'),'piScanPick(\'none\')',''))+'</div>';
  /* the kit's wait (spinner + words, a live status, still under reduce-motion) */
  if(r.state==='busy')return'<div class="pistate">'+
    (r.n&&r.pages?uiWait(t('imp.readingPage',{n:r.n,of:r.of})):r.n?uiWait(t('imp.readingN',{n:r.n,of:r.of})):uiWait(t(r.step==='prepare'?'imp.prepare':'imp.reading')))+
    '<p>'+esc(r.pages?t('imp.readingScan'):t(r.of>1&&r.parts?'imp.readingParts':'imp.readingSub'))+'</p></div>';
  /* Try again only where trying again can help: not for a file that will
     never fit, a scan, a switched-off consent or a server not set up. */
  const again=['empty','unset','long','longText','scan','consent'].indexOf(r.why)<0;
  return'<div class="pistate bad" role="alert">'+icon('warn',22,0,true)+
    '<b>'+esc(t('imp.failTitle'))+'</b><p>'+esc((PI_WHY_TXT[r.why]||PI_WHY_TXT.down)(r.info||{}))+'</p>'+
    uiStack(again?uiBtn(t('imp.retry'),'piRetry()','primary'):'',uiBtn(t('imp.byHand'),'piByHand()',''))+'</div>';
}
let PI_LAST=null;   // the last read, to try again
/* Why a read failed and what a flagged row is about, in words. Spelled out
   key by key so test/strings.test.js can see every key in use. */
const PI_WHY_TXT={offline:()=>t('imp.why_offline'),limit:()=>t('imp.why_limit'),unset:()=>t('imp.why_unset'),
  shape:()=>t('imp.why_shape'),down:()=>t('imp.why_down'),signin:()=>t('imp.why_signin'),empty:()=>t('imp.why_empty'),
  long:i=>i.pages?t('imp.why_long',{pages:i.pages,max:i.max}):t('imp.why_longText'),longText:()=>t('imp.why_longText'),
  scan:()=>t('imp.why_scan'),slow:()=>t('imp.why_slow'),consent:()=>t('imp.why_consent'),refused:()=>t('imp.why_refused')};
const PI_FLAG_TXT={sets:()=>t('imp.f_sets'),reps:()=>t('imp.f_reps'),'reps-order':()=>t('imp.f_reps-order'),
  rir:()=>t('imp.f_rir'),rpe:()=>t('imp.f_rpe'),rest:()=>t('imp.f_rest'),'low-conf':()=>t('imp.f_low-conf'),
  'no-sets':()=>t('imp.f_no-sets'),'not-a-number':()=>t('imp.f_not-a-number'),'raw-differs':()=>t('imp.f_raw-differs'),
  'rir-rpe':()=>t('imp.f_rir-rpe'),weight:()=>t('imp.f_weight'),lb:()=>t('imp.f_lb'),'no-date':()=>t('imp.f_no-date')};
function piRetry(){if(PI_LAST)piRun(PI_LAST)}
function piByHand(){PIMP=null;NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');openBuilder({name:'',kind:'custom',src:'hand',days:[]})}
/* Sending a picture or text to the reader is the person's choice, asked
   once and kept (settings.aiImport, a dated decision: domain/imports.js);
   Settings → Private turns it off and on again (aiImportS). */
function piConsent(then){
  if(aiImportOk())return then();
  window.__piThen=then;
  sheet('<h3>'+esc(t('imp.consentTitle'))+'</h3><p class="muted sm">'+esc(t('imp.consentBody'))+'</p>'+
    uiStack(uiBtn(t('imp.consentYes'),'piConsentYes()','primary'),uiBtn(t('imp.consentNo'),'closeSheet()','ghost')));
}
function aiImportSet(on){ST.settings.aiImport={v:!!on,at:Date.now()};save()}
function piConsentYes(){aiImportSet(true);closeSheet();const f=window.__piThen;window.__piThen=null;if(f)f()}
/* job(onStep) → {kind:'program',prog} | {kind:'workouts',…}. */
function piRun(job){
  PI_LAST=job;
  piConsent(async function(){
    if(!NAV.length||NAV[NAV.length-1].screen!=='progImport')go('progImport');
    piState({state:'busy',step:'prepare'});
    try{
      const r=await job(function(step,n,of,parts){piState({state:'busy',step:step,n:n,of:of,parts:!!parts,pages:parts==='page'})});
      if(r.kind==='workouts'){piState(null);return piGotWorkouts(r)}
      piState(null); piGot([r.prog]);
    }catch(e){
      piState({state:'error',why:e&&e.why||'down',info:e&&e.info||null});
    }
  });
}
/* A scan longer than PI_SCAN_ASK pages: each page is one paid read, so the
   person chooses — all of them or the first ones — before anything is sent.
   The question stands in the reading card itself, where the wait and the
   error stand (rule 9): no sheet that could be swiped away and leave the
   import waiting for an answer that never comes. */
let PI_SCAN_PICK=null;
function piScanAsk(o){
  return new Promise(function(done){
    PI_SCAN_PICK=function(how){PI_SCAN_PICK=null;piState({state:'busy',step:'read'});done(how)};
    piState({state:'ask',pages:o.pages,free:o.free});
  });
}
function piScanPick(how){if(PI_SCAN_PICK)PI_SCAN_PICK(how)}
/* Several pictures are one program: a day a screenshot is how a phone holds
   it. They are read together, in the order they were picked. Spreadsheets
   and documents are read one by one and their days laid end to end. */
async function piFile(inp){
  const files=[].slice.call((inp&&inp.files)||[]); if(!files.length)return;
  const imgs=files.filter(f=>piKind(f)==='image'), rest=files.filter(f=>piKind(f)!=='image');
  const needsAi=imgs.length||rest.some(f=>piKind(f)==='pdf'||piKind(f)==='text');
  const job=async function(step){
    const progs=[]; let wk=null;
    for(let i=0;i<imgs.length;i+=4){
      const r=await readProgramImages(imgs.slice(i,i+4),(st)=>step(st,imgs.length>4?Math.floor(i/4)+1:0,Math.ceil(imgs.length/4)),'auto');
      if(r.kind==='workouts')wk=r; else progs.push(r.prog);
    }
    for(let i=0;i<rest.length;i++){
      /* one file: its own parts' progress; several: which file is being read */
      const f=rest[i], r=await readProgramFile(f,(st,pn,pof,unit)=>rest.length>1?step(st,i+1,rest.length):step(st,pn||0,pof||0,unit==='page'?'page':(pof||0)>1),'auto',piScanAsk);
      if(r.kind==='workouts')wk=r; else{if(r.prog.days.length===1&&!r.prog.days[0].name)r.prog.days[0].name=piDayName(f.name);progs.push(r.prog)}
    }
    if(wk&&!progs.length)return wk;
    const days=[]; progs.forEach(p=>p.days.forEach(d=>days.push(d)));
    if(!days.some(d=>d.items.length)){const e=new Error('empty');e.why='empty';throw e}
    return{kind:'program',prog:{name:progs.length===1?progs[0].name:'',days:days,unknownText:[].concat.apply([],progs.map(p=>p.unknownText||[])),
      unread:[].concat.apply([],progs.map(p=>p.unread||[])),skipped:[].concat.apply([],progs.map(p=>p.skipped||[])),pics:[].concat.apply([],progs.map(p=>p.pics||[])),cover:progs.length===1?progs[0].cover||null:null,_file:files[0].name}};
  };
  if(needsAi)return piRun(job);
  /* tables only: read here, no model, no consent needed */
  try{const r=await job(()=>{});piGot([r.prog])}catch(e){piState({state:'error',why:e.why||'empty'})}
}
/* "D3 Upper Light.png" -> "D3 Upper Light". A name made of nothing but
   digits or a camera's own filename says nothing, so it is left off. */
function piDayName(file){
  const n=String(file||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();
  if(!n||/^(?:img|image|photo|screenshot|фото|знімок)?[\s\d.,:]*$/i.test(n))return '';
  return n.slice(0,60);
}
async function piHevy(k){
  piState({state:'busy',step:'read'});
  try{const r=await readHevyAccount(k);piState(null);piGot(r)}
  catch(e){piState(null);toast(e.status===401?'Ключ недійсний':'Немає звʼязку з Hevy',{sub:e.status===401?'Перевір ключ у налаштуваннях Hevy':'Спробуй пізніше'})}
}
async function piLink(u){
  if(!/hevy\.com\//i.test(u)){toast('Це посилання не відкривається',{kind:'warn',sub:'Збережи програму як файл чи скриншот'});return}
  piConsent(async function(){
    piState({state:'busy',step:'prepare'});
    let p=null;
    try{p=await readHevyLink(u,function(st){piState({state:'busy',step:st})})}catch(e){}
    piState(null);
    if(p&&p.length)return piGot(p);
    piLinkHelp(u);
  });
}
/* What is left when the link cannot be read. The order is how likely each
   one is to work RIGHT NOW, which is not the order they were in: copying a
   page's text is five steps on a phone and was first, while a screenshot is
   two taps and reads in about a second, and it was last.

   The screenshot path needs nothing installed and no Hevy Pro. So it leads,
   with the button that opens the picker right in the row. */
function piLinkHelp(u){
  sheet('<h3>'+esc(tr('Посилання напряму не читається'))+'</h3>'+
    '<p class="muted sm" style="margin:-10px 0 16px">'+esc(tr(
      HEVY_WHY==='limit'?'На сьогодні вичерпано браузерний час на читання посилань. Спробуй за хвилину або один із цих способів:'
      :HEVY_WHY==='parse'?'Сторінку відкрито, але вправ у ній не вийшло розібрати. Найшвидше так:'
      :'Сервер не може відкрити цю сторінку. Найшвидше так:'))+'</p>'+
    /* What the link did say about itself. The head of the page carries the
       routine's real title and how many movements it holds even when
       nothing could be imported, and saying that is the difference between
       "we read your link and could not get the exercises out" and "we have
       no idea what you sent us". */
    (HEVY_META&&(HEVY_META.title||HEVY_META.count)
      ? '<div class="card" style="margin:-6px 0 16px;padding:12px 14px">'+
        (HEVY_META.title?'<b class="sm">'+usr(HEVY_META.title)+'</b>':'')+
        (HEVY_META.count?'<div class="tiny dim" style="margin-top:3px">'+HEVY_META.count+' '+esc(tr('вправ у програмі'))+'</div>':'')+
        '</div>':'')+
    '<div class="pihelp"><b>1</b><div><strong>'+esc(tr('Скриншот — два дотики'))+'</strong>'+
      '<span>'+esc(t('imp.shotHow'))+'</span>'+
      '<button class="btn sm primary" onclick="closeSheet();piPickFile()">'+esc(tr('Обрати файл'))+'</button></div></div>'+
    '<div class="pihelp"><b>2</b><div><strong>'+esc(tr('Скопіюй текст сторінки'))+'</strong>'+
      '<span>'+esc(tr('Відкрий посилання, дочекайся вправ, виділи все й скопіюй. Потім натисни «Вставити» тут.'))+'</span>'+
      '<button class="btn sm" onclick="window.open(\'' + "'+esc(u).replace(/'/g,'%27')+'" + '\',\'_blank\')">'+esc(tr('Відкрити посилання'))+'</button></div></div>'+
    '<div class="pihelp"><b>3</b><div><strong>'+esc(tr('Ключ API Hevy'))+'</strong>'+
      '<span>'+esc(tr('Усі папки й програми за раз. Hevy → Settings → Developer, потрібен Hevy Pro. Ключ — у те саме поле.'))+'</span></div></div>'+
    '<button class="btn block" style="margin-top:18px" onclick="closeSheet();var e=$(\'#pi_in\');if(e){e.value=\'\';piSense(\'\');e.focus()}">'+esc(tr('Зрозуміло'))+'</button>');
}
/* What a folder gives, and where the exercises actually live. */
function piFolderHelp(){
  sheet('<h3>'+esc(tr('Це папка, а не програма'))+'</h3>'+
    '<p class="muted sm" style="margin:-10px 0 16px">'+esc(tr('Тут є назви днів і скільки в кожному вправ — самих вправ Hevy на сторінці папки не показує. Звідки їх узяти:'))+'</p>'+
    '<div class="pihelp"><b>1</b><div><strong>'+esc(tr('Скриншот кожної програми окремо'))+'</strong>'+
      '<span>'+esc(tr('Відкрий у Hevy один день — там видно вправи, сети й повтори. Скриншот кожного дня, по одному. Їх можна додавати один за одним.'))+'</span>'+
      '<button class="btn sm primary" onclick="closeSheet();piPickFile()">'+esc(tr('Обрати файл'))+'</button></div></div>'+
    '<div class="pihelp"><b>2</b><div><strong>'+esc(tr('Ключ API Hevy'))+'</strong>'+
      '<span>'+esc(tr('Уся папка за раз, з усіма вправами. Hevy → Settings → Developer, потрібен Hevy Pro.'))+'</span></div></div>'+
    '<button class="btn block" style="margin-top:18px" onclick="closeSheet()">'+esc(tr('Зрозуміло'))+'</button>');
}
/* File names like "IMG_0082" or "program" are not program names. */
function piName(read,file,p){
  const junk=/^(img|image|scan|screenshot|photo|program|programme|routine|workout|hevy[-_ ]?routine|untitled|document|sheet\d*|аркуш\d*|\d+)[\s_-]*\d*$/i;
  const n=String(read||'').trim(); if(n&&!junk.test(n))return n;
  const f=String(file||'').replace(/\.[^.]+$/,'').trim();
  if(f&&!junk.test(f))return f;
  return p.days.length===1&&p.days[0].name?p.days[0].name:tr('Імпортована програма');
}
function piGot(progs){
  /* A folder, not a program. Hevy's folder page and the image it saves list
     the days and how many movements each holds — "11 exercises" — and never
     the movements themselves. There is nothing to import from that, and
     saying "no exercises found" sends the reader back to try the same thing
     again. Say what it actually was, and what does hold the exercises. */
  const folder=(progs||[]).some(p=>p&&p.counts>0&&p.days&&p.days.length&&!p.days.some(d=>d.items.length));
  progs=(progs||[]).filter(p=>p.days&&p.days.some(d=>d.items.length));
  if(!progs.length&&folder)return piFolderHelp();
  progs.forEach(p=>{p.name=piName(p.name,p._file,p);delete p._file});
  if(!progs.length){closeSheet();toast('Вправ не знайдено',{kind:'warn',sub:'Перевір, що в джерелі є назви вправ, сети й повтори'});return}
  PIMP={progs};
  if(progs.length===1)return piOpen(0);
  /* A Hevy account usually holds several folders: one is the program. */
  sheet('<h3>Яку програму перенести?</h3><div class="menu">'+progs.map((p,i)=>
    '<button class="foodrow" onclick="piOpen('+i+')"><span class="grow"><span class="nm">'+esc(p.name||tr('Без папки'))+'</span>'+
    '<span class="tiny dim" style="display:block">'+dayWord(p.days.length)+' · вправ: '+sum(p.days.map(d=>d.items.length))+'</span></span><i>›</i></button>').join('')+'</div>');
}
function piOpen(i){
  PIMP.draft=programDraft(PIMP.progs[i]);
  PIMP.draft.unknownText=PIMP.progs[i].unknownText||[];
  /* pages of a long document the reader could not make out, or that hold only
     pictures: named on the check so nothing is lost without a word */
  PIMP.draft.unread=PIMP.progs[i].unread||[];
  PIMP.draft.pics=PIMP.progs[i].pics||[];
  PIMP.draft.textUnread=PIMP.progs[i].textUnread||0;
  PIMP.draft.skipped=PIMP.progs[i].skipped||[];
  PIMP.draft.cover=PIMP.progs[i].cover||null;
  piKeep();
  closeSheet();
  if(NAV.length&&NAV[NAV.length-1].screen==='progReview')render();else go('progReview');
}

/* ---------- the check ----------
   Every row shows what was read beside what it became: the exercise it
   matched (or the question, when it is not certain), the prescription, and
   the words as they were written whenever they differ or something about
   them is doubtful. A counter at the top says how many rows wait; the plan
   cannot be opened until none does. The draft is kept in the store as it is
   edited (ST.impDraft), so leaving and coming back loses nothing. */
/* Cleared as a stamped value, never null: null loses the merge to another
   device's older draft (data/sync.js), and the finished import would come
   back to be checked again. */
function piKeep(){
  ST.impDraft={at:Date.now(),draft:PIMP&&PIMP.draft||null,wdraft:PIMP&&!PIMP.draft&&PIMP.wdraft||null};
  save();
}
function piDraftNow(){
  if(PIMP&&PIMP.draft)return PIMP.draft;
  const k=ST.impDraft; return k&&k.draft?k.draft:null;   // a read: nothing is written here
}
function piRowSub(it,ex){
  if(!it.on)return t('imp.off');
  const bits=[];
  const sugg=!ex&&it.how==='similar'&&it.cands&&it.cands[0]?exById(it.cands[0]):null;
  if(sugg)bits.push(t('imp.looksLike',{name:exTitle(sugg)}));
  else if(!ex&&it.prop){
    const pv=it.prop.value, mus=pv.pri.length?pv.pri.map(mn).join(', '):t('imp.noMuscle');
    bits.push(t(it.prop.ok?'imp.newExOk':'imp.newEx',{mus:mus}));
  }
  (it.flags||[]).forEach(f=>{const k=PI_FLAG_TXT[String(f).split(':')[0]];if(k)bits.push(k())});
  if(it.raw&&(ex&&exTitle(ex)!==it.raw||(it.flags||[]).length))bits.push(t('imp.readAs',{raw:it.raw}));
  return bits.join(' · ');
}
function piRowValue(it){
  if(it.track)return it.minutes?t('imp.rowMin',{n:it.minutes}):t('imp.rowBlock');
  return t('imp.rowSets',{sets:it.sets,reps:it.repLow+(it.repHigh>it.repLow?'–'+it.repHigh:'')});
}
function piRowState(it,ex){
  if(!it.on)return'off';
  if(it.how==='similar'&&!ex||it.how==='none'&&!(it.prop&&it.prop.ok))return'warn';
  return(it.flags||[]).length?'warn':'ok';
}
function viewProgReview(){
  const kept=ST.impDraft&&ST.impDraft.wdraft;
  if(PIMP&&PIMP.wdraft||!PIMP&&kept)return viewWorkoutReview();
  const dr=piDraftNow();
  if(!dr)return uiScreen({title:t('imp.reviewTitle'),body:'<p class="muted">'+esc(t('imp.why_empty'))+'</p>'});
  if(!PIMP||!PIMP.draft)PIMP={progs:[],draft:dr};
  const need=draftUnsettled(dr).length, flagged=[].concat.apply([],dr.days.map(d=>d.items)).filter(it=>it.on&&(it.flags||[]).length).length;
  const rows=n=>n?t('imp.toCheck',{n:n}):t('imp.allClear');
  const parts=[
    uiField({id:'pi_name',label:t('imp.name'),value:dr.name,oninput:'PIMP.draft.name=this.value;piKeepSoon()'}),
    '<div class="pisum '+(need+flagged?'warn':'ok')+'" role="status">'+icon(need+flagged?'warn':'check',18,0,true)+'<span>'+esc(rows(need+flagged))+'</span></div>'
  ];
  /* A program written over weeks: how much came across and what it becomes,
     before the days themselves (domain/program-format.js). */
  if(dr.days.some(d=>d.week!=null))parts.push(piShapeCard(dr));
  if(dr.cover)parts.push(piCoverCard(dr.cover));
  dr.days.forEach((d,di)=>{
    const where=d.week!=null?(d.block?d.block+' · ':'')+t('imp.weekN',{n:d.week})+(d.deload?' · '+t('imp.deloadMark'):'')+' · ':'';
    parts.push(uiList(d.items.map((it,ii)=>{
      const ex=it.exId?exById(it.exId):null;
      return uiRow({raw:true,cls:'pirow2 '+piRowState(it,ex),onclick:'piEdit('+di+','+ii+')',
        label:esc(ex?exTitle(ex):it.name),sub:esc(piRowSub(it,ex)),value:piRowValue(it),chev:true});
    }),where+(d.name||'')));
  });
  if((dr.unknownText||[]).length)parts.push(uiList(dr.unknownText.map(x=>uiRow({raw:true,label:esc(x)})),t('imp.notPlaced')));
  const pages=(dr.unread||[]).map(g=>g.from===g.to?t('imp.unreadPage',{n:g.from}):t('imp.unreadPages',g))
    .concat((dr.pics||[]).map(g=>g.from===g.to?t('imp.picPage',{n:g.from}):t('imp.picPages',g)))
    .concat((dr.skipped||[]).map(g=>t('imp.skipPages',g)))
    .concat(dr.textUnread?[t('imp.unreadText',{n:dr.textUnread})]:[]);
  if(pages.length)parts.push(uiList(pages.map(x=>uiRow({raw:true,cls:'wk-wrap',label:esc(x)})),t('imp.unreadTitle')));
  const bar=uiBtn(need?t('imp.createN',{n:need}):t('imp.create'),'piBuild()','primary',need?' disabled':'');
  return uiScreen({title:t('imp.reviewTitle'),body:uiStack.apply(null,parts),bar:bar});
}
/* The document in numbers: weeks (and how many are written differently, and
   deloads), trainings, exercises read, and the mesocycles it becomes. */
function piShapeCard(dr){
  const sh=draftShape(dr), plan=draftToPlan(dr);
  const n=1+((plan.queue||[]).length);
  const weekSub=[sh.distinct<sh.weeks?t('imp.shapeDistinct',{n:sh.distinct}):'',sh.deloads?t('imp.shapeDeloads',{n:sh.deloads}):''].filter(Boolean).join(' · ');
  const lead=sh.mode==='meso'?t('imp.lead_meso'):plan.days.some(d=>d.slots.some(s=>s.wk))?t('imp.lead_fits'):t('imp.lead_moves');
  return uiList([
    uiRow({label:t('imp.shapeWeeks'),sub:weekSub,value:String(sh.weeks)}),
    uiRow({label:t('imp.shapeTrain'),value:String(sh.trainings)}),
    uiRow({label:t('imp.shapeRows'),sub:sh.unread?t('imp.shapeNotRead',{n:sh.unread}):t('imp.shapeAllRead'),value:String(sh.rows)}),
    uiRow({label:t('imp.shapeBecomes'),cls:'wk-wrap',sub:lead,value:t('imp.shapeMesos',{n:n})})
  ],t('imp.shapeTitle'));
}
/* How the document was read (T52): rows taken from its tables by rule, the
   cells the rule could not make out, and the pages sent to the reader. */
function piCoverCard(c){
  const rows=[uiRow({label:t('imp.coverTable'),sub:t('imp.coverOnPages',{n:c.rule}),value:String(c.rows)}),
    uiRow({label:t('imp.coverCells'),value:String(c.cells)})];
  if(c.ai)rows.push(uiRow({label:t('imp.coverModel'),sub:t('imp.coverModelSub',{n:c.ai,read:c.aiRead||0}),value:String(c.aiRead||0)}));
  return uiList(rows,t('imp.coverTitle'));
}
let PI_KEEPT=null;
function piKeepSoon(){clearTimeout(PI_KEEPT);PI_KEEPT=setTimeout(piKeep,400)}
function piItem(di,ii){return PIMP.draft.days[di].items[ii]}
/* One row. A sheet with no typing: the candidates, the swap (a full-screen
   search), the numbers on steppers, and the switch to leave it out. */
function piEdit(di,ii){
  const it=piItem(di,ii), ex=it.exId?exById(it.exId):null;
  const cands=!ex&&it.how==='similar'?(it.cands||[]).map(id=>exById(id)).filter(Boolean):[];
  const step=(k,label)=>'<div class="pisrow"><span>'+esc(label)+'</span><b class="num" id="pis_'+k+'">'+(it[k]==null?'—':it[k])+'</b>'+
    '<span class="istep"><button aria-label="−" onclick="piStep('+di+','+ii+',\''+k+'\',-1)">'+icon('minus',18)+'</button><i></i>'+
    '<button aria-label="+" onclick="piStep('+di+','+ii+',\''+k+'\',1)">'+icon('plus',18)+'</button></span></div>';
  const head='<div class="pihead"><b>'+esc(ex?exTitle(ex):it.name)+'</b>'+(it.raw?'<span>'+esc(t('imp.readAs',{raw:it.raw}))+'</span>':'')+'</div>';
  const pick=uiList(cands.map(c=>uiRow({raw:true,label:esc(t('imp.looksLike',{name:exTitle(c)}).replace(/ — .*$/,'')),onclick:'piSettle('+di+','+ii+',\''+c.id+'\')',chev:true}))
    .concat(ex?[uiRow({raw:true,label:esc(t('imp.card')),onclick:'openEx(\''+ex.id+'\')',chev:true})]:[])
    .concat([uiRow({raw:true,label:esc(t(ex?'imp.replace':'imp.choose')),onclick:'closeSheet();piChoose('+di+','+ii+')',chev:true})]));
  const nums=it.track?'<div class="menu">'+step('minutes',t('imp.minutes'))+'</div>'
    :'<div class="menu">'+step('sets',t('imp.sets'))+step('repLow',t('imp.repFrom'))+step('repHigh',t('imp.repTo'))+'</div>';
  const act=ex?uiBtn(t(it.how==='similar'?'imp.confirm':'imp.done'),'piDone('+di+','+ii+')','primary')
    :(it.prop?'<p class="muted sm">'+esc(piPropLine(it.prop))+'</p>'+uiBtn(t('imp.addMine'),'piNew('+di+','+ii+')','primary'):'');
  sheet(uiStack(head,pick,nums,act,uiBtn(t(it.on?'imp.skip':'imp.unskip'),'piToggle('+di+','+ii+');closeSheet()','ghost')));
}
function piDone(di,ii){const it=piItem(di,ii);if(it.exId)draftSettle(it,it.exId);it.flags=[];piKeep();closeSheet();render()}
/* One line: what the new exercise would be. */
function piPropLine(p){
  const v=p.value;
  return [v.uk||v.en,v.pri.length?v.pri.map(mn).join(', '):t('imp.noMuscle'),
    v.sec.length?'+ '+v.sec.map(mn).join(', '):'',eqLabel(v.eq),tr(v.t==='compound'?'Базова':'Ізоляція')].filter(Boolean).join(' · ');
}
function piNew(di,ii){draftConfirmNew(piItem(di,ii));piKeep();closeSheet();render()}
function piSettle(di,ii,id){const it=piItem(di,ii);draftSettle(it,id);it.flags=[];piKeep();closeSheet();render()}
function piStep(di,ii,k,d){
  const it=piItem(di,ii), max={sets:10,repLow:50,repHigh:60,minutes:240}[k];
  it[k]=Math.max(1,Math.min(max,(it[k]||(k==='minutes'?9:1))+d));
  if(k==='repLow'&&it.repHigh<it.repLow)it.repHigh=it.repLow;
  if(k==='repHigh'&&it.repHigh<it.repLow)it.repLow=it.repHigh;
  ['sets','repLow','repHigh','minutes'].forEach(x=>{const e=$('#pis_'+x);if(e)e.textContent=it[x]==null?'—':it[x]});
  piKeep(); render();
}
function piChoose(di,ii){
  pickExercise(function(id){const it=piItem(di,ii);draftSettle(it,id);it.flags=[];piKeep();closeSheet();render()});
  const q=$('#sq'); if(q){q.value=piItem(di,ii).name.replace(/\(.*?\)/g,'').trim();q.dispatchEvent(new Event('input'))}
}
function piToggle(di,ii){const it=piItem(di,ii);it.on=!it.on;piKeep();render()}
function piBuild(){
  const made=piMakeMissing(PIMP.draft);
  const plan=draftToPlan(PIMP.draft);
  if(made.length)toast(t('imp.added',{n:made.length}),{kind:'ok',sub:made.map(e=>e.name).slice(0,3).join(', ')});
  if(!plan.days.length){toast(t('imp.why_empty'));return}
  PIMP=null; piKeep();
  NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');
  openBuilder(plan);
}

/* ---------- logged workouts ----------
   The same check for a page of workouts that were done: each workout under
   its day, each exercise with its sets, the question of the date asked once
   for every workout that has none, and a workout already in the history
   shown and left out. data/workout-import.js writes it. */
function piGotWorkouts(r){
  PIMP={progs:[],wdraft:workoutsDraft(r.value,r.flags)};
  piKeep();
  if(NAV.length&&NAV[NAV.length-1].screen==='progReview')render();else go('progReview');
}
function viewWorkoutReview(){
  if(!PIMP||!PIMP.wdraft)PIMP={progs:[],wdraft:ST.impDraft.wdraft};
  const dr=PIMP.wdraft, need=workoutsUnsettled(dr).length;
  const undated=dr.items.filter(w=>!w.date).length;
  const parts=[];
  parts.push('<div class="pisum '+(need?'warn':'ok')+'" role="status">'+icon(need?'warn':'check',18,0,true)+'<span>'+esc(need?t('imp.toCheck',{n:need}):t('imp.allClear'))+'</span></div>');
  if(undated)parts.push(uiStack('<p class="muted sm">'+esc(t('imp.wkDateSub',{n:undated}))+'</p>',
    uiField({id:'wk_date',type:'date',label:t('imp.wkDateAsk'),value:dr.date||'',oninput:'piWkDate(this.value)'})));
  dr.items.forEach((w,wi)=>{
    const day=workoutDay(dr,w);
    const rows=w.exercises.map((e,ei)=>{
      const ex=e.exId?exById(e.exId):null, warm=e.sets.filter(x=>x.type==='warmup').length, work=e.sets.length-warm;
      return uiRow({raw:true,cls:'pirow2 '+piRowState(e,ex),onclick:'piWkEdit('+wi+','+ei+')',
        label:esc(ex?exTitle(ex):e.name),sub:esc(piRowSub(e,ex)),
        value:piWkValue(e,work,warm),chev:true});
    });
    if(w.dupe)rows.unshift(uiRow({raw:true,cls:'pirow2 dupe',label:esc(t('imp.wkDupe')),
      end:uiBtn(t(w.on?'imp.wkExclude':'imp.wkInclude'),'piWkToggle('+wi+')','ghost')}));
    parts.push(uiList(rows,(day?fmtD(day):t('imp.f_no-date'))+(w.title?' · '+w.title:'')));
  });
  const n=dr.items.filter(w=>w.on).length;
  const bar=uiBtn(need?t('imp.createN',{n:need}):t('imp.wkAdd',{n:n}),'piWkWrite()','primary',need||!n?' disabled':'');
  return uiScreen({title:t('imp.wkTitle'),body:uiStack.apply(null,parts),bar:bar});
}
function piWkValue(e,work,warm){
  if(e.track)return e.minutes>0?t('imp.rowMin',{n:fnum(e.minutes,1)})+(e.km>0?' · '+t('imp.rowKm',{n:fnum(e.km,2)}):''):t('imp.rowBlock');
  return t('imp.wkSets',{n:work})+(warm?' · '+t('imp.wkWarm',{n:warm}):'');
}
function piWkDate(v){const dr=PIMP.wdraft;dr.date=/^\d{4}-\d\d-\d\d$/.test(v)?v:null;workoutsMarkDupes(dr);piKeepSoon();render()}
function piWkToggle(wi){const w=PIMP.wdraft.items[wi];w.on=!w.on;piKeep();render()}
function piWkItem(wi,ei){return PIMP.wdraft.items[wi].exercises[ei]}
function piWkEdit(wi,ei){
  const e=piWkItem(wi,ei), ex=e.exId?exById(e.exId):null;
  const cands=!ex&&e.how==='similar'?(e.cands||[]).map(id=>exById(id)).filter(Boolean):[];
  const head='<div class="pihead"><b>'+esc(ex?exTitle(ex):e.name)+'</b>'+(e.raw?'<span>'+esc(t('imp.readAs',{raw:e.raw}))+'</span>':'')+'</div>';
  const sets=e.track?'':'<p class="muted sm num">'+esc(e.sets.map(x=>(x.w?fmtNum(fnum(x.w,2))+'×':'')+(x.reps||'')+(x.type==='warmup'?' W':'')).join(', '))+'</p>';
  const pick=uiList(cands.map(c=>uiRow({raw:true,label:esc(exTitle(c)),onclick:'piWkSettle('+wi+','+ei+',\''+c.id+'\')',chev:true}))
    .concat([uiRow({raw:true,label:esc(t(ex?'imp.replace':'imp.choose')),onclick:'closeSheet();piWkChoose('+wi+','+ei+')',chev:true})]));
  const act=ex?uiBtn(t(e.how==='similar'?'imp.confirm':'imp.done'),'piWkSettle('+wi+','+ei+',\''+ex.id+'\')','primary')
    :(e.prop?'<p class="muted sm">'+esc(piPropLine(e.prop))+'</p>'+uiBtn(t('imp.addMine'),'piWkNew('+wi+','+ei+')','primary'):'');
  sheet(uiStack(head,sets,pick,act,uiBtn(t(e.on?'imp.skip':'imp.unskip'),'piWkSkip('+wi+','+ei+');closeSheet()','ghost')));
}
function piWkSettle(wi,ei,id){const e=piWkItem(wi,ei);draftSettle(e,id);e.flags=[];workoutsMarkDupes(PIMP.wdraft);piKeep();closeSheet();render()}
function piWkNew(wi,ei){draftConfirmNew(piWkItem(wi,ei));piKeep();closeSheet();render()}
function piWkSkip(wi,ei){const e=piWkItem(wi,ei);e.on=!e.on;piKeep();render()}
function piWkChoose(wi,ei){pickExercise(function(id){piWkSettle(wi,ei,id)})}
function piWkWrite(){
  const r=workoutsWrite(PIMP.wdraft); if(!r)return;
  PIMP=null; piKeep();
  toast(t('imp.wkAdded',{n:r.added}),{kind:'ok',sub:r.made.length?t('imp.added',{n:r.made.length}):''});
  NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');
  render();
}
