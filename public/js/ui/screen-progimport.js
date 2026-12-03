/* OVERHUMAN — screen: bring a program over
   Pick where it comes from, the app reads it, the person checks what was read,
   and it opens in the plan builder. The check is not optional: a name read
   off a photo or a PDF is a guess until someone has looked at it.
   Layer rule: files under domain/ and core/ never touch the DOM.            */

let PIMP=null;   // {progs:[...], draft, busy, msg}

const PI_SOURCES=[
  ['hevy','barbell','Акаунт Hevy','Усі папки й програми, з ключем API'],
  ['link','repeat','Посилання','Скопійоване посилання на програму чи папку Hevy'],
  ['image','camera','Фото чи скриншот','Збережене зображення програми'],
  ['pdf','note','PDF','Програма від тренера чи з інтернету'],
  ['sheet','meso','Таблиця','Excel, Numbers, Google Sheets, CSV'],
  ['text','edit','Текст','Вставити або файл .txt']
];
function viewProgImport(){
  let h='<button class="backlink" onclick="back()">‹ Назад</button>'+
    '<h2 class="ptitle" style="margin-top:4px">Перенести програму</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Звідки завгодно. Спершу покажу прочитане — ти перевіриш, і план відкриється в конструкторі.</p>'+
    '<div class="srcgrid">'+PI_SOURCES.map(([k,ic,t,d])=>
      '<button onclick="piSource(\''+k+'\')"><span class="iwell2">'+icon(ic,22)+'</span><b>'+t+'</b><span>'+d+'</span></button>').join('')+'</div>'+
    '<input type="file" id="pi_file" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" onchange="piFile(this)">'+
    '<div class="sectitle">Історія, а не програма?</div>'+
    '<div class="menu"><button onclick="importFilesSheet()"><span>Тренування, вага, заміри з файлів Hevy, MacroFactor, CSV</span><i>›</i></button>'+
    '<button onclick="importSheet()"><span>Відновити резервну копію OVERHUMAN</span><i>›</i></button></div>';
  return h;
}
const PI_ACCEPT={image:'image/*',pdf:'application/pdf,.pdf',sheet:'.xlsx,.xls,.xlsm,.ods,.numbers,.csv,.tsv,text/csv',text:'.txt,.md,text/plain'};
function piSource(k){
  if(k==='hevy')return sheet('<h3>Акаунт Hevy</h3>'+
    '<p class="muted sm">Hevy → Profile → Settings → Developer → API key. Ключ є в Hevy Pro. Він потрібен лише для цього читання і ніде не зберігається.</p>'+
    '<label class="field" style="margin-top:12px"><span>Ключ API</span><input type="text" id="pi_key" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"></label>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="piHevy()">Прочитати програми</button>');
  if(k==='link')return sheet('<h3>Посилання Hevy</h3>'+
    '<p class="muted sm">У Hevy: три крапки біля програми чи папки → Share → Copy Link.</p>'+
    '<label class="field" style="margin-top:12px"><span>Посилання</span><input type="text" id="pi_url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://hevy.com/routine/…"></label>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="piLink()">Прочитати</button>');
  if(k==='text')return sheet('<h3>Текст програми</h3>'+
    '<p class="muted sm">Дні з нового рядка, вправи під ними: «Жим лежачи 4x8-10», «Lat Pulldown 3 sets · 10-12 reps».</p>'+
    '<textarea id="pi_text" style="margin-top:12px;min-height:200px" placeholder="День 1 — Верх&#10;Жим лежачи 4x6-8&#10;Тяга верхнього блока 3x10-12"></textarea>'+
    '<div class="row" style="margin-top:12px"><button class="btn" onclick="piPickFile(\'text\')">Файл .txt</button>'+
    '<button class="btn primary" onclick="piText()">Прочитати</button></div>');
  piPickFile(k);
}
function piPickFile(k){const i=$('#pi_file');if(!i)return;i.accept=PI_ACCEPT[k]||'';i.value='';i.click()}
function piBusy(msg){sheet('<h3>'+esc(tr(msg))+'</h3><div class="pibar"><i id="pi_prog"></i></div><p class="tiny muted" style="margin-top:10px">'+
  esc(tr('Усе читається на телефоні.'))+'</p>')}
async function piFile(inp){
  const f=inp.files&&inp.files[0]; if(!f)return;
  const k=piKind(f);
  piBusy(k==='image'?'Читаю зображення…':k==='pdf'?'Читаю PDF…':'Читаю файл…');
  try{
    const p=await readProgramFile(f,v=>{const b=$('#pi_prog');if(b)b.style.width=Math.round(v*100)+'%'});
    if(!p.name)p.name=(f.name||'').replace(/\.[^.]+$/,'');
    piGot([p]);
  }catch(e){closeSheet();toast('Не вдалось прочитати файл',{sub:k==='image'?'Спробуй чіткіший скриншот':'Перевір формат файлу'})}
}
async function piHevy(){
  const k=($('#pi_key')||{}).value; if(!k||k.trim().length<20){toast('Введи ключ API');return}
  piBusy('Читаю програми з Hevy…');
  try{piGot(await readHevyAccount(k))}
  catch(e){closeSheet();toast(e.status===401?'Ключ недійсний':'Немає звʼязку з Hevy',{sub:e.status===401?'Перевір ключ у налаштуваннях Hevy':'Спробуй пізніше'})}
}
async function piLink(){
  const u=($('#pi_url')||{}).value; if(!u){toast('Додай посилання');return}
  piBusy('Відкриваю посилання…');
  try{
    const p=await readHevyLink(u);
    if(!p||!p.length){closeSheet();toast('Hevy не віддає вміст за посиланням',{kind:'warn',sub:'Збережи як зображення або скористайся ключем API'});return}
    piGot(p);
  }catch(e){closeSheet();toast(e.message||'Не вдалось відкрити посилання')}
}
function piText(){
  const t=($('#pi_text')||{}).value||''; if(!t.trim()){toast('Додай текст програми');return}
  piGot([parseProgramText(t)]);
}
function piGot(progs){
  progs=(progs||[]).filter(p=>p.days&&p.days.some(d=>d.items.length));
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
  dr.days.forEach((d,di)=>{
    h+='<div class="sectitle">'+esc(d.name)+'</div><div class="menu">';
    d.items.forEach((it,ii)=>{
      const ex=it.exId?exById(it.exId):null;
      const st=!it.on?'off':it.how;
      h+='<div class="pirow '+st+'">'+
        '<button class="pimain" onclick="piPick('+di+','+ii+')">'+
          '<span class="pidot"></span><span class="grow"><b>'+esc(ex?exTitle(ex):it.name)+'</b>'+
          '<span class="tiny dim">'+(it.how==='exact'?'':(ex?esc(tr('прочитано:'))+' «'+esc(it.name)+'»':esc(tr('не знайдено — обери вправу'))))+'</span></span></button>'+
        '<button class="pix" aria-label="'+(it.on?'Не переносити':'Переносити')+'" onclick="piToggle('+di+','+ii+')">'+icon(it.on?'close':'plus',16)+'</button>'+
        '<span class="pinums"><input type="number" inputmode="numeric" min="1" max="10" value="'+it.sets+'" aria-label="Сети" onchange="piNum('+di+','+ii+',\'sets\',this.value)">'+
          '<em>×</em><input type="number" inputmode="numeric" min="1" max="50" value="'+it.repLow+'" aria-label="Повтори від" onchange="piNum('+di+','+ii+',\'repLow\',this.value)">'+
          '<em>–</em><input type="number" inputmode="numeric" min="1" max="60" value="'+it.repHigh+'" aria-label="Повтори до" onchange="piNum('+di+','+ii+',\'repHigh\',this.value)"></span>'+
      '</div>';
    });
    h+='</div>';
  });
  const ready=all.filter(it=>it.on&&it.exId).length, missing=all.filter(it=>it.on&&!it.exId).length;
  h+='<button class="btn block primary" style="margin-top:22px" '+(ready?'':'disabled')+' onclick="piBuild()">Відкрити в конструкторі</button>'+
    (missing?'<p class="tiny muted center" style="margin-top:8px">'+missing+' '+plural3(missing,'вправа','вправи','вправ')+' без відповідника не перенесеться</p>':'');
  return h;
}
function piItem(di,ii){return PIMP.draft.days[di].items[ii]}
function piPick(di,ii){
  const it=piItem(di,ii);
  if(it.how==='guess'&&it.exId){
    const ex=exById(it.exId);
    return sheet('<h3>'+esc(it.name)+'</h3><p class="muted sm">Схоже на «'+esc(exTitle(ex))+'». Це вона?</p>'+
      '<div class="row" style="margin-top:16px"><button class="btn" onclick="closeSheet();piChoose('+di+','+ii+')">Інша вправа</button>'+
      '<button class="btn primary" onclick="piConfirm('+di+','+ii+')">Так, вона</button></div>');
  }
  piChoose(di,ii);
}
function piConfirm(di,ii){const it=piItem(di,ii);it.how='exact';it.on=true;closeSheet();render()}
function piChoose(di,ii){
  pickExercise(function(id){const it=piItem(di,ii);it.exId=id;it.how='exact';it.on=true;closeSheet();render()});
  const q=$('#pq'); if(q){q.value=piItem(di,ii).name.replace(/\(.*?\)/g,'').trim();q.dispatchEvent(new Event('input'))}
}
function piNum(di,ii,k,v){const it=piItem(di,ii);const n=parseInt(v,10);if(n>0)it[k]=n;if(it.repHigh<it.repLow)it.repHigh=it.repLow}
function piToggle(di,ii){const it=piItem(di,ii);it.on=!it.on;render()}
function piBuild(){
  const plan=draftToPlan(PIMP.draft);
  if(!plan.days.length){toast('Немає жодної вправи для переносу');return}
  PIMP=null;
  NAV=NAV.filter(x=>x.screen!=='progReview'&&x.screen!=='progImport');
  openBuilder(plan);
}
