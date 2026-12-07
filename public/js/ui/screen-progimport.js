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
  return'<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<h2 class="ptitle" style="margin-top:4px">Перенести програму</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">З будь-якого застосунку, від тренера чи з інтернету. Спершу покажу прочитане — ти перевіриш.</p>'+
    /* One card, two ways in: a file, or whatever was copied. The fanned
       tiles say "anything goes" before a word is read. */
    '<div class="pihero">'+
      '<div class="pifan" aria-hidden="true"><span>'+icon('camera',22)+'</span><span>'+icon('note',24)+'</span><span>'+icon('meso',22)+'</span></div>'+
      '<b>Фото, файл чи посилання</b>'+
      '<p>Розпізнаю дні, вправи, сети й повтори</p>'+
      '<button class="btn block primary" onclick="piPickFile()">'+icon('upload',18)+' Обрати файли</button>'+
      '<div class="pichips">'+chip('camera','Скриншот')+chip('note','PDF')+chip('meso','Excel · CSV')+'</div>'+
      '<div class="pisep"></div>'+
      '<div class="pipaste">'+
        '<textarea id="pi_in" rows="1" placeholder="'+esc(tr('Посилання чи текст'))+'" oninput="piSense(this.value)"></textarea>'+
        '<button class="pipbtn" id="pi_go" onclick="piPasteOrRead()">'+esc(tr('Вставити'))+'</button></div>'+
      '<span id="pi_kind" class="pikind"></span>'+
    '</div>'+
    '<input type="file" id="pi_file" accept="image/*,.pdf,.xlsx,.xls,.xlsm,.ods,.numbers,.csv,.tsv,.txt,.md,text/plain,text/csv,application/pdf" '+
      'multiple style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="piFile(this)">'+
    '<p class="piapps">'+esc(tr('Наприклад, з'))+' <b>Hevy</b>, <b>Strong</b>, <b>Fitbod</b> '+esc(tr('чи'))+' <b>Google Sheets</b></p>'+
    '<div class="sectitle">Не програма, а історія?</div>'+
    '<div class="menu"><button onclick="importFilesSheet()"><span>Тренування, вага, заміри з файлів</span><i>›</i></button>'+
    '<button onclick="importSheet()"><span>Відновити резервну копію</span><i>›</i></button></div>';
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
  piGot([parseProgramText(v)]);
}
function piPickFile(){const i=$('#pi_file');if(!i)return;i.value='';i.click()}
/* The wait while a program is read: the kit's progress (the bar moves with
   uiProgressSet('pi_prog',f), or breathes while the length is unknown). */
function piBusy(msg,f){sheet(uiProgress(f==null?null:f,msg,'pi_prog')+'<p class="tiny muted" style="margin-top:10px">'+
  esc(tr('Усе читається на телефоні.'))+'</p>')}
/* One file per day is how a phone actually holds a program: Hevy shows one
   routine per screen, so six days are six screenshots. Reading one at a time
   and dropping it on day 1 meant five days typed in by hand. They are read in
   the order they were picked and their days are laid end to end, which is the
   order the person saw them in. */
async function piFile(inp){
  const files=[].slice.call((inp&&inp.files)||[]); if(!files.length)return;
  const bar=function(v,i){
    uiProgressSet('pi_prog',(i+(v||0))/files.length);
  };
  const out=[], failed=[];
  for(let i=0;i<files.length;i++){
    const f=files[i], k=piKind(f);
    piBusy(files.length>1
      ? tr('Читаю')+' '+(i+1)+' '+tr('з')+' '+files.length+'…'
      : (k==='image'?'Читаю зображення…':k==='pdf'?'Читаю PDF…':'Читаю файл…'),i/files.length);
    try{
      const p=await readProgramFile(f,function(v){bar(v,i)});
      /* A screenshot often catches the end of the routine above it: a lone
         exercise before the first real heading is not part of this program. */
      if(k==='image'&&p.days.length>1&&!p.days[0].name&&p.days[0].items.length<2)p.days.shift();
      p._file=f.name;
      if(p.days&&p.days.some(function(d){return(d.items||[]).length}))out.push(p);
      else failed.push(f.name);
    }catch(e){failed.push(f.name)}
    bar(1,i);
  }
  if(!out.length){
    closeSheet();
    toast('Не вдалось прочитати файл',{sub:piKind(files[0])==='image'?'Спробуй чіткіший скриншот':'Перевір формат файлу'});
    return;
  }
  /* Several files are one program, not several: each is a day of it. A file
     that produced exactly one unnamed day is named after the file, because
     that is usually "Day 1.png" or "Upper A.jpg" and the person chose it. */
  if(out.length>1){
    const days=[];
    out.forEach(function(p){
      if(p.days.length===1&&!p.days[0].name)p.days[0].name=piDayName(p._file);
      p.days.forEach(function(d){days.push(d)});
    });
    out.length=1;
    out[0]={name:'',days:days,_file:files.length+' '+tr('файлів')};
  }
  /* Said plainly rather than silently: a file that gave nothing is a file the
     person will otherwise believe was imported. */
  if(failed.length)toast(tr('Не прочитано')+': '+failed.join(', '),
    {kind:'warn',sub:tr('Решту імпортовано')});
  piGot(out);
}
/* "D3 Upper Light.png" -> "D3 Upper Light". A name made of nothing but
   digits or a camera's own filename says nothing, so it is left off. */
function piDayName(file){
  const n=String(file||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();
  if(!n||/^(?:img|image|photo|screenshot|фото|знімок)?[\s\d.,:]*$/i.test(n))return '';
  return n.slice(0,60);
}
async function piHevy(k){
  piBusy('Читаю програми з Hevy…');
  try{piGot(await readHevyAccount(k))}
  catch(e){closeSheet();toast(e.status===401?'Ключ недійсний':'Немає звʼязку з Hevy',{sub:e.status===401?'Перевір ключ у налаштуваннях Hevy':'Спробуй пізніше'})}
}
async function piLink(u){
  if(!/hevy\.com\//i.test(u)){toast('Це посилання не відкривається',{kind:'warn',sub:'Збережи програму як файл чи скриншот'});return}
  piBusy('Відкриваю посилання…');   // length unknown until the picture arrives
  let p=null;
  /* Reading the preview picture is OCR on the phone and takes a few seconds,
     so the wait says what it is doing rather than sitting on one line. */
  let reading=false;
  try{p=await readHevyLink(u,function(f){
    if(!reading){reading=true;piBusy('Читаю програму з посилання…',f)}else uiProgressSet('pi_prog',f);
  })}catch(e){}
  if(p&&p.length)return piGot(p);
  piLinkHelp(u);
}
/* What is left when the link cannot be read. The order is how likely each
   one is to work RIGHT NOW, which is not the order they were in: copying a
   page's text is five steps on a phone and was first, while a screenshot is
   two taps and reads in about a second, and it was last.

   The screenshot path needs nothing configured, nothing installed and no
   Hevy Pro — the reader runs on the phone. So it leads, with the button that
   opens the picker right in the row. */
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
      '<span>'+esc(tr('Зроби скриншот програми в Hevy (або Share → Save as Image) і дай його сюди. Читається на телефоні за секунду, нічого налаштовувати не треба.'))+'</span>'+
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
  closeSheet();
  if(NAV.length&&NAV[NAV.length-1].screen==='progReview')render();else go('progReview');
}

/* ---------- the check ---------- */
function viewProgReview(){
  const dr=PIMP&&PIMP.draft;
  if(!dr)return'<button class="backlink" onclick="back()">‹ Назад</button><div class="empty"><b>Нічого не прочитано</b></div>';
  const all=[].concat.apply([],dr.days.map(d=>d.items));
  const need=draftUnsettled(dr).length;
  let h='<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<h2 class="ptitle" style="margin-top:4px">Перевір програму</h2>'+
    '<label class="field" style="margin-top:14px"><span>Назва</span><input type="text" value="'+esc(dr.name)+'" oninput="PIMP.draft.name=this.value"></label>'+
    (need?'<div class="pinote">'+icon('warn',18,0,true)+'<span>'+need+' '+plural3(need,'вправу','вправи','вправ')+
      ' знайдено не напевно. Натисни, щоб підтвердити або обрати іншу.</span></div>':'');
  /* One line per exercise, like a routine in Hevy: the name, what was read
     under it when it is not certain, and the prescription on the right. A tap
     opens everything that can be changed about it. */
  dr.days.forEach((d,di)=>{
    /* A one-day program named after its day needs no second heading. */
    if(!(dr.days.length===1&&d.name===dr.name))h+='<div class="pidayh"><b>'+esc(d.name)+'</b><span>'+d.items.filter(x=>x.on).length+'</span></div>';
    else h+='<div style="height:18px"></div>';
    h+='<div class="menu">';
    d.items.forEach((it,ii)=>{
      const ex=it.exId?exById(it.exId):null;
      const sugg=!ex&&it.how==='similar'&&it.cands&&it.cands[0]?exById(it.cands[0]):null;
      const st=!it.on?'off':(it.how==='similar'?'guess':it.how);
      const pv=it.prop&&it.prop.value, mus=pv&&pv.pri.length?pv.pri.map(mn).join(', '):tr('мʼяз не визначено');
      const sub=!it.on?tr('не переноситься'):it.how==='exact'?'':sugg?tr('Перевір')+' · '+tr('схоже на')+' '+exTitle(sugg):
        (it.prop&&it.prop.ok?tr('Нова вправа — додам як твою'):tr('Нова вправа?'))+' · '+mus;
      h+='<button class="pirow '+st+'" onclick="piEdit('+di+','+ii+')">'+
        '<span class="grow"><b>'+esc(ex?exTitle(ex):it.name)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+
        '<span class="pirx num">'+it.sets+' × '+it.repLow+(it.repHigh>it.repLow?'–'+it.repHigh:'')+'</span><i>›</i></button>';
    });
    h+='</div>';
  });
  const ready=all.filter(it=>it.on).length, missing=all.filter(it=>it.on&&!it.exId&&it.how==='none'&&it.prop&&it.prop.ok).length;
  h+='<button class="btn block primary" style="margin-top:22px" '+(ready&&!need?'':'disabled')+' onclick="piBuild()">Відкрити в конструкторі</button>'+
    (missing?'<p class="tiny muted center" style="margin-top:8px">'+missing+' '+plural3(missing,'вправу','вправи','вправ')+' немає в каталозі — додам як твої власні</p>':'');
  return h;
}
function piItem(di,ii){return PIMP.draft.days[di].items[ii]}
/* Edit one exercise. Laid out like an iOS settings sheet: what it is at the
   top, the swap as a row, each number with its value and a native-style
   − | + stepper on the right, and one clear way out. "Готово" also confirms
   a guessed match — leaving the sheet as it is means "yes, this one". */
function piEdit(di,ii){
  const it=piItem(di,ii), ex=it.exId?exById(it.exId):null;
  const cands=!ex&&it.how==='similar'?(it.cands||[]).map(id=>exById(id)).filter(Boolean):[];
  const step=(k,label)=>'<div class="pisrow"><span>'+label+'</span><b class="num" id="pis_'+k+'">'+it[k]+'</b>'+
    '<span class="istep"><button aria-label="−" onclick="piStep('+di+','+ii+',\''+k+'\',-1)">'+icon('minus',18)+'</button><i></i>'+
    '<button aria-label="+" onclick="piStep('+di+','+ii+',\''+k+'\',1)">'+icon('plus',18)+'</button></span></div>';
  sheet('<div class="pihead"><b>'+esc(ex?exTitle(ex):it.name)+'</b>'+
      (it.how!=='exact'||!ex?'<span>'+esc(tr('прочитано:'))+' «'+esc(it.name)+'»</span>':'')+'</div>'+
    '<div class="menu">'+cands.map(c=>'<button onclick="piSettle('+di+','+ii+',\''+c.id+'\')"><span>'+esc(tr('схоже на'))+' '+esc(exTitle(c))+'</span><i>›</i></button>').join('')+(ex?'<button onclick="openEx(\''+ex.id+'\')"><span>'+esc(tr('Картка вправи'))+'</span><i>›</i></button>':'')+
      '<button onclick="closeSheet();piChoose('+di+','+ii+')"><span>'+esc(ex?tr('Замінити вправу'):tr('Обрати вправу'))+'</span><i>›</i></button></div>'+
    '<div class="menu" style="margin-top:12px">'+step('sets','Сети')+step('repLow','Повтори від')+step('repHigh','Повтори до')+'</div>'+
    (ex?'<button class="btn block primary" style="margin-top:20px" onclick="piDone('+di+','+ii+')">Готово</button>':'')+
    (!ex&&it.prop?'<div class="pinote">'+esc(piPropLine(it.prop))+'</div>'+
      '<button class="btn block primary" style="margin-top:12px" onclick="piNew('+di+','+ii+')">'+esc(tr('Додати як мою вправу'))+'</button>':'')+
    '<button class="pioff" onclick="piToggle('+di+','+ii+');closeSheet()">'+(it.on?'Не переносити цю вправу':'Переносити цю вправу')+'</button>');
}
function piDone(di,ii){const it=piItem(di,ii);if(it.exId)draftSettle(it,it.exId);closeSheet();render()}
/* One line: what the new exercise would be. */
function piPropLine(p){
  const v=p.value;
  return [v.uk||v.en,v.pri.length?v.pri.map(mn).join(', '):tr('мʼяз не визначено'),
    v.sec.length?'+ '+v.sec.map(mn).join(', '):'',eqLabel(v.eq),v.t==='compound'?'Базова':'Ізоляція',v.uni?'однобічна':''].filter(Boolean).join(' · ');
}
function piNew(di,ii){draftConfirmNew(piItem(di,ii));closeSheet();render()}
function piSettle(di,ii,id){draftSettle(piItem(di,ii),id);closeSheet();render()}
function piStep(di,ii,k,d){
  const it=piItem(di,ii), max={sets:10,repLow:50,repHigh:60}[k];
  it[k]=Math.max(1,Math.min(max,(it[k]||1)+d));
  if(k==='repLow'&&it.repHigh<it.repLow)it.repHigh=it.repLow;
  if(k==='repHigh'&&it.repHigh<it.repLow)it.repLow=it.repHigh;
  ['sets','repLow','repHigh'].forEach(x=>{const e=$('#pis_'+x);if(e)e.textContent=it[x]});
  render();
}
function piChoose(di,ii){
  pickExercise(function(id){draftSettle(piItem(di,ii),id);closeSheet();render()});
  const q=$('#sq'); if(q){q.value=piItem(di,ii).name.replace(/\(.*?\)/g,'').trim();q.dispatchEvent(new Event('input'))}
}
function piToggle(di,ii){const it=piItem(di,ii);it.on=!it.on;render()}
function piBuild(){
  const made=piMakeMissing(PIMP.draft);
  const plan=draftToPlan(PIMP.draft);
  if(made.length)toast(tr('Додано нових вправ')+': '+made.length,{kind:'ok',sub:made.map(e=>e.name).slice(0,3).join(', ')});
  if(!plan.days.length){toast('Немає жодної вправи для переносу');return}
  PIMP=null;
  NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');
  openBuilder(plan);
}
