/* OVERHUMAN — screen: first run, and choosing how to train
   Registration, then an offer to import, then the question of how to train.
   Theme, language, units, goal and integrations are not asked here; they live
   in the profile.
*/

/* ============================================================
   First run: account -> import -> how to train
   ============================================================ */
const OBSTEPS=['auth','import','train'];
function onboardStep(){
  const o=onboard();
  if(o.done)return null;
  if(!signedIn()&&!o.auth)return'auth';
  if(!o.imp)return'import';
  return'train';
}
function obSet(k){onboard()[k]=true;save();NAV=[];render();window.scrollTo(0,0)}
function viewOnboard(step){
  if(step==='auth')return obAuth();
  if(step==='import')return obImport();
  return obBack('imp')+viewHow(true);
}
function obBack(k){
  return'<button class="btn sm ghost" style="margin-bottom:12px" onclick="onboard().'+k+'=false;save();render()">‹ Назад</button>';
}

/* Step 1 — registration. Asked first; the app still works without it, so a
   phone with no signal or a letter that never arrives cannot lock anyone out. */
function obAuth(){
  const e=CL().email||'';
  return'<div class="empty" style="padding-bottom:18px">'+brandBlock()+'</div>'+
    '<h2 style="font-size:22px">Спочатку — акаунт</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Пароля немає: на пошту прийде код. Акаунт потрібен для друзів, стрічки та спільних тренувань. '+
    'Самі тренування зберігаються на цьому пристрої.</p>'+
    '<div class="card" style="margin-top:16px"><label class="field"><span>Пошта</span>'+
    '<input type="email" id="au_mail" inputmode="email" autocomplete="email" value="'+esc(e)+'" placeholder="you@example.com" '+
    'onkeydown="if(event.key===\'Enter\')authRequest()"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="authRequest()">Надіслати код</button>'+
    '<div id="au_msg" class="tiny muted center" style="margin-top:10px"></div></div>'+
    '<button class="btn block ghost" style="margin-top:12px" onclick="obSet(\'auth\')">Продовжити без акаунта</button>'+
    '<div class="center" style="margin-top:18px"><button class="btn ghost sm" onclick="seedDemo()">Заповнити демо-даними</button></div>';
}

/* Step 2 — progress made elsewhere. Only Hevy is real; Strava and Garmin are
   named as not built, never offered as if they worked. */
function obImport(){
  const n=ST.sessions.filter(s=>s.imp||s.hevy).length;
  let h=(signedIn()?'':obBack('auth'))+
    '<h2 style="font-size:22px">Є прогрес в інших застосунках?</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Перенесемо історію — тоді рекорди, графіки й підказки ваги працюють із першого дня, а не з нуля.</p>';
  /* With history already in, the step used to offer only "next" and "add
     another file". Both move forward. A file picked by mistake had no way
     back and no way past: the lifter was stuck with it. These three are the
     ways out, and the dangerous one asks first. */
  const last=typeof lastImport==='function'?lastImport('workouts'):null;
  if(n)h+='<div class="card" style="margin-top:16px"><div class="readout"><b class="num">'+n+'</b><span>тренувань перенесено</span></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="obSet(\'imp\')">Далі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="importFilesSheet()">Додати ще файл</button>'+
    (last?'<button class="btn block ghost sm" style="margin-top:8px" onclick="obRedoImport()">Обрати інший файл</button>'+
          '<button class="btn block ghost sm" style="margin-top:8px" onclick="obUndoImport()">Скасувати імпорт</button>':'')+
    '</div>'+
    '<button class="btn block ghost sm" style="margin-top:10px" onclick="obSet(\'imp\')">Зроблю пізніше</button>';
  else h+='<div class="stack" style="margin-top:16px">'+
    '<button class="card" style="width:100%;text-align:left" onclick="importFilesSheet()"><div class="spread"><div>'+
      '<b>Так, маю файли</b><div class="tiny muted" style="margin-top:4px">Hevy, MacroFactor чи будь-який інший експорт у CSV — один файл або кілька одразу: тренування, вага, заміри, їжа.</div></div>'+
      '<span class="dim">›</span></div></button>'+
    '<div class="card flat"><b class="sm">Strava · Garmin</b>'+
      '<div class="tiny muted" style="margin-top:4px">Напряму ще не підключаються. Файл експорту з них можна імпортувати вже зараз.</div></div>'+
    '<button class="btn block" onclick="obSet(\'imp\')">Ні, починаю з нуля</button></div>';
  return h;
}
/* Undoing is destructive and the numbers behind it are not visible from here,
   so it says what will go before it goes. */
function obUndoImport(){
  const b=lastImport('workouts'); if(!b)return;
  sheet('<h3>Скасувати імпорт?</h3>'+
    '<p class="muted sm" style="margin-top:8px">Приберу '+b.sessions.length+' тренувань і '+b.ex.length+
    ' своїх вправ, які додав саме цей файл. Усе інше лишиться.</p>'+
    '<button class="btn block" style="margin-top:14px" onclick="closeSheet()">Залишити</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportSheet(\''+b.id+'\')">Скасувати імпорт</button>');
}
/* Picking a different file means taking the wrong one back first, otherwise
   the second file lands on top of the first and both are stuck there. */
function obRedoImport(){
  const b=lastImport('workouts'); if(!b)return;
  undoImport(b.id);
  importFilesSheet();
}

/* ============================================================
   SCREEN: how to train — three ways to the same engine
   ============================================================ */
function viewHow(first){
  const opt=(title,sub,fn)=>'<button class="card" style="width:100%;text-align:left" onclick="'+fn+'"><div class="spread"><div>'+
    '<b>'+title+'</b><div class="tiny muted" style="margin-top:4px">'+sub+'</div></div><span class="dim">›</span></div></button>';
  return(first?'':'<button class="btn sm ghost" style="margin-bottom:12px" onclick="back()">‹ Назад</button>')+
    '<h2 style="font-size:22px">Як будемо тренуватися?</h2>'+
    '<p class="muted sm" style="margin:8px 0 0">Що б ти не обрав, далі однаково: записуєш сети, після тренування відповідаєш, як відновився, — і наступний тиждень підлаштовується.</p>'+
    '<div style="margin-top:16px"></div>'+planDraftCard()+
    '<div class="stack">'+
    opt('Готова програма','Все тіло, верх/низ, штовхай/тягни/ноги, спеціалізація на одній зоні. Обрав — і тренуєшся сьогодні.',"go('lib')")+
    opt('Свій план','Свої дні, вправи, сети й повтори з нуля.',"openBuilder('custom')")+
    opt('Блок за системою RP','Для тих, хто знає метод Renaissance Periodization: сам задаєш довжину блоку й запас до відмови по тижнях.',"openBuilder('rp')")+
    '</div>'+
    /* The way past. The first two steps each had one — "продовжити без
       акаунта", "ні, починаю з нуля" — and this one had none, so anybody who
       did not want to build a plan right now was held here with the tab bar
       hidden and no menu to escape to. The training tab already knows how to
       stand with no plan: it says so and offers to pick one. */
    (first?'<button class="btn block ghost sm" style="margin-top:12px" onclick="obSkipPlan()">Пізніше — покажи застосунок</button>':'');
}
/* Ends the first run with no plan. The training tab is built for exactly this
   state: it says no plan is chosen and offers to pick one. */
function obSkipPlan(){
  onboard().done=true;save();
  NAV=[];TAB='train';render();window.scrollTo(0,0);
}

/* ---------- library ----------
   The number of days is the lifter's, not the program's. Any program can be
   laid out over two to six days; the ones written for the chosen number are
   listed first and shown exactly as written. */
let LIBDAYS=0;
function libDays(n){LIBDAYS=LIBDAYS===n?0:n;render()}
function progPer(P){return LIBDAYS||P.per}
/* Sessions a week, over the muscles the library is written around. "Кожна"
   would be a lie about a rebuild that stopped training a muscle altogether,
   so a plan that dropped one says "решта груп" and the note below names them. */
function freqLabel(r){
  const f=['chest','back','quads','hams','sdelt','biceps','triceps','calves'].map(k=>r.freq[k]&&r.freq[k][1]).filter(Boolean);
  if(!f.length)return'';
  const lo=Math.min.apply(null,f),hi=Math.max.apply(null,f);
  return(r.dropped&&r.dropped.length?'решта груп ':'кожна група ')+(lo===hi?lo:lo+'–'+hi)+'× на тиждень';
}
function viewLib(){
  const n=LIBDAYS, list=PROGRAMS.slice().sort((a,b)=>n?((b.per===n)-(a.per===n)):0);
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">Готові програми</h2>'+
    '<p class="muted sm">Скільки днів на тиждень ти реально маєш?</p>'+
    '<div style="margin:12px 0 6px">'+dayPills(n,0,'libDays')+'</div>'+
    '<p class="tiny muted" style="margin:0 2px 16px">'+(n?'Кожну програму показано на '+dayWord(n)+'. Написані під інше число днів перебудовано: обʼєм на групу той самий, розклад інший.':'Програми показано так, як вони написані. Обери число — і будь-яку буде перебудовано під нього.')+'</p>';
  h+='<div class="stack">'+list.map(p=>{
    const per=progPer(p), r=programPlan(p.id,p.spec?PFOCUS:null,per), own=r.same;
    return'<button class="card" style="width:100%;text-align:left" onclick="go(\'prog\',{id:\''+p.id+'\'})"><div class="spread"><div class="grow">'+
    '<b>'+p.n.split(' · ')[0]+' · '+dayWord(r.n)+'</b><div class="tiny muted" style="margin-top:4px">'+p.who+'</div>'+
    '<div class="row wrap tiny" style="margin-top:10px">'+
    (own?'':'<span class="pill cool">перебудовано: було '+dayWord(p.per)+'</span>')+
    '<span class="pill">'+(own?p.time:sessionTime(r.perDay))+' хв</span>'+
    '<span class="pill '+((own?p.weak:r.dropped.length)?'warn':'ok')+'">'+freqLabel(r)+'</span>'+
    (r.trimmed.length?'<span class="pill warn">обʼєм урізано</span>':'')+'</div></div>'+
    '<span class="dim">›</span></div></button>'}).join('')+'</div>';
  return h;
}
let PFOCUS='necktraps';
function viewProgram(p){
  const P=progById(p.id); if(!P)return viewLib();
  const focus=P.spec?PFOCUS:null, per=progPer(P), plan=programPlan(P.id,focus,per);
  const days=plan.days, fc=rampForecast(days), fq=programFrequency(days);
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">'+P.n.split(' · ')[0]+' · '+dayWord(plan.n)+'</h2>'+
    '<p class="muted sm">'+P.who+'</p>';
  h+='<div class="sectitle" style="margin-top:16px">Днів на тиждень</div>'+dayPills(plan.n,P.per,'progDays')+rebuildNote(plan);
  if(P.spec){
    h+='<div class="sectitle" style="margin-top:16px">Що ростимо</div><div class="row wrap">'+
      Object.keys(FOCUS).map(k=>'<button class="pill '+(PFOCUS===k?'acc':'')+'" onclick="PFOCUS=\''+k+'\';render()">'+FOCUS[k].n+'</button>').join('')+'</div>';
    if(focus==='necktraps')h+='<p class="tiny muted" style="margin:10px 0 0">Шия стоїть у кінці тренувань: втомлена шия під штангою чи у важкій тязі — зайвий ризик. '+
      'Обʼєм на старті малий: нетренована шия дуже болить.</p>';
  }
  h+='<div class="card" style="margin-top:16px"><div class="readout"><b class="num">'+fc.weeks+'</b><span>тижнів росту + тиждень розвантаження</span></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+(plan.same?P.why:'Частота після перебудови: '+freqLabel(plan)+'. Дві сесії на групу на тиждень — частота, нижче якої ріст у метааналізі був меншим (Schoenfeld та ін., 2016).')+'</p></div>';

  h+='<div class="sectitle" style="margin-top:18px">Тиждень</div>';
  days.forEach((d,i)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">D'+(i+1)+' · '+d.name+'</b>'+
      '<span class="tiny dim num">'+sum(d.slots.map(s=>s.sets))+' сетів</span></div>'+
      d.slots.map(s=>'<div class="lrow" style="padding:9px 0"><span class="grow sm">'+esc(exTitle(s.exId))+'</span>'+
        '<span class="num tiny muted">'+s.sets+' × '+s.repLow+'–'+s.repHigh+'</span></div>').join('')+'</div>';
  });

  const F=focus?FOCUS[focus].mus:[];
  h+='<div class="sectitle" style="margin-top:18px">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 10px">Прямі сети на тиждень; риски: MEV · MAV · MRV. '+
    (focus?'Обрана зона стартує між MEV і MAV, решта — на підтримці.':'Старт між MEV і MAV: є куди рости.')+
    (fc.rows.some(r=>MUS[r.k].prov)?' * Для шиї орієнтирів RP немає — це обережна стеля.':'')+'</p>'+
    fc.rows.slice().sort((a,b)=>(F.indexOf(b.k)>=0)-(F.indexOf(a.k)>=0)).map(r=>volBar(r.k,r.start)).join('')+
    '<p class="tiny muted" style="margin:8px 0 0">Частота: '+fc.rows.map(r=>mn(r.k)+' '+fq[r.k]+'×').join(' · ')+'</p></div>';

  h+='<button class="btn block primary" style="margin-top:16px" onclick="startProgram(\''+P.id+'\')">Почати програму</button>'+
     '<button class="btn block ghost" style="margin-top:8px" onclick="editProgram(\''+P.id+'\')">Змінити вправи перед стартом</button>';
  return h;
}
function progDays(n){LIBDAYS=n;render()}
function startProgram(id){
  const P=progById(id), m=programMeso(id,P&&P.spec?PFOCUS:null,P?progPer(P):0); if(!m)return;
  activateMeso(m);onboard().done=true;save();
  VW=null;NAV=[];TAB='train';toast('Програму розпочато');render();window.scrollTo(0,0);
}
function editProgram(id){
  const P=progById(id), f=P.spec?PFOCUS:null;
  openBuilder('custom',{name:P.n.split(' · ')[0]+(f?' · '+FOCUS[f].n:''),days:programDays(id,f,progPer(P)),kind:'library',tpl:id,focus:f});
}
