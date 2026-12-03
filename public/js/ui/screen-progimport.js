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
  return'<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<h2 class="ptitle" style="margin-top:4px">Перенести програму</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">З будь-якого застосунку, від тренера чи з інтернету. Спершу покажу прочитане — ти перевіриш.</p>'+
    '<button class="pidrop" onclick="piPickFile()">'+
      '<span class="iwell2">'+icon('upload',24)+'</span>'+
      '<b>Обрати файл</b>'+
      '<span>Скриншот, фото, PDF, Excel, CSV чи текст</span></button>'+
    '<input type="file" id="pi_file" accept="image/*,.pdf,.xlsx,.xls,.xlsm,.ods,.numbers,.csv,.tsv,.txt,.md,text/plain,text/csv,application/pdf" '+
      'style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="piFile(this)">'+
    '<div class="pior"><span>або</span></div>'+
    '<div class="pipaste">'+
      '<textarea id="pi_in" rows="4" placeholder="'+esc(tr('Посилання або текст програми'))+'" oninput="piSense(this.value)"></textarea>'+
      '<div class="pipbar"><span id="pi_kind" class="tiny dim"></span>'+
      '<button class="btn sm primary" onclick="piPaste()">Прочитати</button></div></div>'+
    '<p class="tiny muted" style="margin:10px 2px 0">Наприклад, у Hevy: програма → Share → Copy Link чи Save as Image.</p>'+
    '<div class="sectitle">Не програма, а історія?</div>'+
    '<div class="menu"><button onclick="importFilesSheet()"><span>Тренування, вага, заміри з файлів</span><i>›</i></button>'+
    '<button onclick="importSheet()"><span>Відновити резервну копію</span><i>›</i></button></div>';
}
const PI_KEY=/^[A-Za-z0-9]{8}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{12}$/;
function piWhat(v){
  v=String(v||'').trim(); if(!v)return'';
  if(/^https?:\/\/\S+$/i.test(v))return'link';
  if(PI_KEY.test(v))return'key';
  return'text';
}
function piSense(v){
  const k=piWhat(v), el=$('#pi_kind'); if(!el)return;
  el.textContent=k==='link'?tr('Посилання'):k==='key'?tr('Ключ API Hevy'):k==='text'?tr('Текст програми'):'';
}
function piPaste(){
  const v=(($('#pi_in')||{}).value||'').trim(), k=piWhat(v);
  if(!k){toast('Додай посилання чи текст');return}
  if(k==='link')return piLink(v);
  if(k==='key')return piHevy(v);
  piGot([parseProgramText(v)]);
}
function piPickFile(){const i=$('#pi_file');if(!i)return;i.value='';i.click()}
function piBusy(msg){sheet('<h3>'+esc(tr(msg))+'</h3><div class="pibar"><i id="pi_prog"></i></div><p class="tiny muted" style="margin-top:10px">'+
  esc(tr('Усе читається на телефоні.'))+'</p>')}
async function piFile(inp){
  const f=inp.files&&inp.files[0]; if(!f)return;
  const k=piKind(f);
  piBusy(k==='image'?'Читаю зображення…':k==='pdf'?'Читаю PDF…':'Читаю файл…');
  try{
    const p=await readProgramFile(f,v=>{const b=$('#pi_prog');if(b)b.style.width=Math.round(v*100)+'%'});
    /* A screenshot often catches the end of the routine above it: a lone
       exercise before the first real heading is not part of this program. */
    if(k==='image'&&p.days.length>1&&!p.days[0].name&&p.days[0].items.length<2)p.days.shift();
    p._file=f.name;
    piGot([p]);
  }catch(e){closeSheet();toast('Не вдалось прочитати файл',{sub:k==='image'?'Спробуй чіткіший скриншот':'Перевір формат файлу'})}
}
async function piHevy(k){
  piBusy('Читаю програми з Hevy…');
  try{piGot(await readHevyAccount(k))}
  catch(e){closeSheet();toast(e.status===401?'Ключ недійсний':'Немає звʼязку з Hevy',{sub:e.status===401?'Перевір ключ у налаштуваннях Hevy':'Спробуй пізніше'})}
}
async function piLink(u){
  if(!/hevy\.com\//i.test(u)){toast('Це посилання не відкривається',{kind:'warn',sub:'Збережи програму як файл чи скриншот'});return}
  piBusy('Відкриваю посилання…');
  try{
    const p=await readHevyLink(u);
    if(!p||!p.length){closeSheet();toast('За посиланням вправ не видно',{kind:'warn',sub:'Збережи програму як зображення і обери файл'});return}
    piGot(p);
  }catch(e){closeSheet();toast(e.message||'Не вдалось відкрити посилання')}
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
  progs=(progs||[]).filter(p=>p.days&&p.days.some(d=>d.items.length));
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
  const need=all.filter(it=>it.on&&it.how!=='exact').length;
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
      const st=!it.on?'off':it.how;
      const sub=!it.on?tr('не переноситься'):it.how==='exact'?'':ex?tr('Перевір')+' · '+tr('прочитано:')+' «'+it.name+'»':tr('Обери вправу')+' · «'+it.name+'»';
      h+='<button class="pirow '+st+'" onclick="piEdit('+di+','+ii+')">'+
        '<span class="grow"><b>'+esc(ex?exTitle(ex):it.name)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+
        '<span class="pirx num">'+it.sets+' × '+it.repLow+(it.repHigh>it.repLow?'–'+it.repHigh:'')+'</span><i>›</i></button>';
    });
    h+='</div>';
  });
  const ready=all.filter(it=>it.on&&it.exId).length, missing=all.filter(it=>it.on&&!it.exId).length;
  h+='<button class="btn block primary" style="margin-top:22px" '+(ready?'':'disabled')+' onclick="piBuild()">Відкрити в конструкторі</button>'+
    (missing?'<p class="tiny muted center" style="margin-top:8px">'+missing+' '+plural3(missing,'вправа','вправи','вправ')+' без відповідника не перенесеться</p>':'');
  return h;
}
function piItem(di,ii){return PIMP.draft.days[di].items[ii]}
function piEdit(di,ii){
  const it=piItem(di,ii), ex=it.exId?exById(it.exId):null;
  const step=(k,lo,hi)=>'<div class="pistep"><button class="iconbtn sm" aria-label="−" onclick="piStep('+di+','+ii+',\''+k+'\',-1)">'+icon('minus',16)+'</button>'+
    '<b class="num" id="pis_'+k+'">'+it[k]+'</b><button class="iconbtn sm" aria-label="+" onclick="piStep('+di+','+ii+',\''+k+'\',1)">'+icon('plus',16)+'</button></div>';
  sheet('<h3 style="padding-right:44px">'+esc(ex?exTitle(ex):it.name)+'</h3>'+
    (it.how!=='exact'||!ex?'<p class="muted sm" style="margin:4px 0 0">'+esc(tr('прочитано:'))+' «'+esc(it.name)+'»</p>':'')+
    '<div class="menu" style="margin-top:16px">'+
      (it.how==='guess'&&ex?'<button onclick="piConfirm('+di+','+ii+')"><span>'+esc(tr('Так, це вона'))+'</span>'+icon('check',18)+'</button>':'')+
      '<button onclick="closeSheet();piChoose('+di+','+ii+')"><span>'+esc(ex?tr('Замінити вправу'):tr('Обрати вправу'))+'</span><i>›</i></button></div>'+
    '<div class="menu" style="margin-top:12px">'+
      '<div class="pisrow"><span>Сети</span>'+step('sets')+'</div>'+
      '<div class="pisrow"><span>Повтори від</span>'+step('repLow')+'</div>'+
      '<div class="pisrow"><span>Повтори до</span>'+step('repHigh')+'</div></div>'+
    '<button class="btn block '+(it.on?'danger':'')+'" style="margin-top:16px" onclick="piToggle('+di+','+ii+');closeSheet()">'+(it.on?'Не переносити':'Переносити')+'</button>');
}
function piStep(di,ii,k,d){
  const it=piItem(di,ii), max={sets:10,repLow:50,repHigh:60}[k];
  it[k]=Math.max(1,Math.min(max,(it[k]||1)+d));
  if(k==='repLow'&&it.repHigh<it.repLow)it.repHigh=it.repLow;
  if(k==='repHigh'&&it.repHigh<it.repLow)it.repLow=it.repHigh;
  ['sets','repLow','repHigh'].forEach(x=>{const e=$('#pis_'+x);if(e)e.textContent=it[x]});
  render();
}
function piConfirm(di,ii){const it=piItem(di,ii);it.how='exact';it.on=true;closeSheet();render()}
function piChoose(di,ii){
  pickExercise(function(id){const it=piItem(di,ii);it.exId=id;it.how='exact';it.on=true;closeSheet();render()});
  const q=$('#pq'); if(q){q.value=piItem(di,ii).name.replace(/\(.*?\)/g,'').trim();q.dispatchEvent(new Event('input'))}
}
function piToggle(di,ii){const it=piItem(di,ii);it.on=!it.on;render()}
function piBuild(){
  const plan=draftToPlan(PIMP.draft);
  if(!plan.days.length){toast('Немає жодної вправи для переносу');return}
  PIMP=null;
  NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');
  openBuilder(plan);
}
