/* OVERHUMAN — screen: first run, and choosing what to train and how
   Registration, then an offer to import, then two questions asked in order:
   what is trained (a ready program or a plan of one's own), and how that plan
   is run from week to week (a mesocycle, or without a block).
   Theme, language, units, goal and integrations are not asked here; they live
   in the profile.
*/

/* ============================================================
   First run: account -> import -> what to train -> how to run it
   ============================================================ */
/* 'run' is never returned by onboardStep(): it is the screen the third step
   leads to, listed so that the bar can count it — "крок 4 із 4" — instead of
   calling two different questions one step. */
const OBSTEPS=['auth','you','import','train','run'];
function onboardStep(){
  const o=onboard();
  if(o.done)return null;
  if(!signedIn()&&!o.auth)return'auth';
  if(!o.you)return'you';
  if(!o.imp)return'import';
  return'train';
}
function obSet(k){onboard()[k]=true;save();NAV=[];render();window.scrollTo(0,0)}
function viewOnboard(step){
  if(typeof obnOn==='function'&&obnOn())return viewObNew();   // the new first run, behind its flag (ui/screen-onboard-new.js, T37)
  if(step==='auth')return obAuth();
  if(step==='you')return obYou();
  if(step==='import')return obImport();
  return obBack('imp')+viewHow(true);
}
function obBack(k){
  return'<button class="backlink" onclick="onboard().'+k+'=false;save();render()">‹ Назад</button>';
}

/* Step 1 — registration. Asked first; the app still works without it, so a
   phone with no signal or a letter that never arrives cannot lock anyone out. */
function obAuth(){
  const e=CL().email||'';
  return'<div class="empty" style="padding-bottom:18px">'+brandBlock()+'</div>'+
    uiTitle(esc(tr('Спочатку — акаунт')),{sub:esc(tr('Пароля немає — на пошту прийде код. Потрібен лише для друзів і стрічки.'))})+
    '<div class="card" style="margin-top:16px"><label class="field"><span>Пошта</span>'+
    '<input type="email" id="au_mail" inputmode="email" autocomplete="email" value="'+esc(e)+'" placeholder="you@example.com" '+
    'onkeydown="if(event.key===\'Enter\')authRequest()"></label>'+
    '<button class="btn block primary" id="au_go" style="margin-top:12px" onclick="authRequest()">Надіслати код</button>'+
    '<div id="au_msg" class="tiny muted center" style="margin-top:10px"></div>'+
    googleBtn()+'</div>'+
    '<button class="btn block ghost" style="margin-top:12px" onclick="obSet(\'auth\')">Продовжити без акаунта</button>';
}

/* Step 2 — who is using this.
   "A woman or a man" is really three questions and they must not be merged.
   This step asks the first, and only the first.

   What it is for, said on the screen rather than hidden: the lower calorie
   limit, the body-fat thresholds, the fibre minimum and the tape formula all
   differ, and the app had one set of numbers — the men's for three of them
   and, in the case of fibre, the women's applied silently to a man. There is
   a third answer, and it is a real state: with no sex stated the app takes the
   stricter calorie floor and shows no note that rests on a sex-dependent
   threshold, and it says so in words rather than quietly guessing.

   The year of birth is here too because it is the same kind of thing — a
   parameter, kept in ST, not an intimate record. A year and not an age:
   an age written down once starts lying on the next birthday.

   The second question (is there a cycle) and the third (keep it in the app)
   are NOT here. The second is already intimate data, it is only asked of
   someone it can concern, and it belongs after this answer exists. */
function obYou(){
  const p=ST.profile, sx=SEX(), yr=p.born||'';
  const opt=(v,label)=>'<button class="pill '+(sx===v?'acc':'')+'" style="padding:12px 18px" onclick="obSex(\''+v+'\')">'+label+'</button>';
  return (signedIn()?'':obBack('auth'))+
    /* The reasoning — that there is no evidence volume or frequency should
       differ — belongs in this comment, not on the screen. */
    uiTitle(esc(tr('Трохи про тебе')),{sub:esc(tr('Впливає лише на харчування. Програму тренувань не міняє.'))})+
    '<div class="card">'+
      '<div class="sectitle" style="margin:0 0 10px">Орієнтири для розрахунків</div>'+
      '<div class="row wrap">'+opt('f','Жіночі')+opt('m','Чоловічі')+opt('','Не вказувати')+'</div>'+
      '<p class="tiny muted" style="margin:10px 0 0">'+
        (sx===''?'Без відповіді беру суворішу межу калорій і не показую зауважень, що залежать від статі.':
         sx==='f'?'Калорії — від 35 ккал на кг безжирової маси. Жир 18 / 23 / 28 %, клітковина від 25 г.':
                  'Калорії — від 30 ккал на кг безжирової маси. Жир 10 / 15 / 20 %, клітковина від 35 г.')+
      '</p>'+
    '</div>'+
    '<div class="card" style="margin-top:12px">'+
      '<label class="field"><span>Рік народження</span>'+
      '<input type="number" inputmode="numeric" min="1920" max="2020" value="'+esc(yr)+'" placeholder="—" '+
      'oninput="obBorn(this.value)"></label>'+
      '<p class="tiny muted" style="margin:10px 0 0">Можна пропустити.</p>'+
    '</div>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="obSet(\'you\')">Далі</button>';
}
function obSex(v){ST.profile.sex=(v==='m'||v==='f')?v:'';save();render()}
function obBorn(v){const y=+v;ST.profile.born=(y>=1920&&y<=2020)?y:null;phaseAgeCheck();save()}

/* Step 3 — progress made elsewhere. Only Hevy is real; Strava and Garmin are
   named as not built, never offered as if they worked. */
function obImport(){
  const n=ST.sessions.filter(s=>s.imp||s.hevy).length;
  let h=(signedIn()?'':obBack('auth'))+
    uiTitle(esc(tr('Є прогрес в інших застосунках?')),{sub:esc(tr('Рекорди й підказки ваги працюватимуть з першого дня.'))});
  /* With history already in, the step used to offer only "next" and "add
     another file". Both move forward. A file picked by mistake had no way
     back and no way past: the lifter was stuck with it. These three are the
     ways out, and the dangerous one asks first. */
  const last=typeof lastImport==='function'?lastImport('workouts'):null;
  if(n)h+='<div class="card" style="margin-top:16px"><div class="readout"><b class="num">'+n+'</b><span>тренувань перенесено</span></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="obSet(\'imp\')">Далі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="importFilesSheet()">Додати ще файл</button>'+
    (last?'<button class="btn block ghost sm" style="margin-top:8px" onclick="obRedoImport()">Обрати інший файл</button>'+
          '<button class="btn block ghost sm" style="margin-top:8px" onclick="obUndoImport()">Скасувати цей імпорт</button>':'')+
    '</div>'+
    '<button class="btn block ghost sm" style="margin-top:10px" onclick="obSet(\'imp\')">Зроблю пізніше</button>';
  else h+='<div class="stack" style="margin-top:16px">'+
    '<button class="card" style="width:100%;text-align:left" onclick="importFilesSheet()"><div class="spread"><div>'+
      '<b>Так, маю файли</b><div class="tiny muted" style="margin-top:4px">Hevy, MacroFactor, будь-який CSV. Можна кілька одразу.</div></div>'+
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
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportAsk(\''+b.id+'\',0,\'closeSheet();render()\')">Скасувати цей імпорт</button>');
}
/* Picking a different file means taking the wrong one back first, otherwise
   the second file lands on top of the first and both are stuck there. */
function obRedoImport(){
  const b=lastImport('workouts'); if(!b)return;
  undoImport(b.id);
  importFilesSheet();
}

/* ============================================================
   SCREEN: what is trained — the first of two questions
   ============================================================
   This screen used to offer three siblings: a ready program, a plan of one's
   own, and "a block by the RP system". The third was not a third kind of
   plan. The first two answer WHAT is trained; a mesocycle answers HOW a plan
   is run over the weeks, and it can be laid over either of them. Set beside
   them as an equal it asked the lifter to choose between a thing and a way of
   doing it, and to make that choice before there was any plan to run.

   So the question is split. Here: what — two choices and nothing else. Then,
   with a plan the lifter can see (viewRun): how.

   Under the two there is a list of the plans already there. It is not a third
   choice of the same kind: it is the lifter's own earlier answer to this very
   question, offered so that a new start of the plan they are on does not mean
   building it again. Nobody on a first run has one, so there it is absent. */
function viewHow(first){
  const opt=(title,sub,fn)=>'<button class="card" style="width:100%;text-align:left" onclick="'+fn+'"><div class="spread"><div>'+
    '<b>'+title+'</b><div class="tiny muted" style="margin-top:4px">'+sub+'</div></div><span class="dim">›</span></div></button>';
  return(first?'':'<button class="backlink" onclick="navBack()">‹ Назад</button>')+
    /* What happens afterwards is the same either way and will be obvious
       the first time it happens; it did not need forty words here, in front
       of a person who has not chosen anything yet. */
    uiTitle(esc(tr('Що тренуємо?')),{sub:esc(tr('Далі однаково: записуєш сети — наступний тиждень підлаштовується.'))})+
    /* The lifter's own programmes first: the one they are looking for is more
       often one they already have than a new one. */
    (first?'':planDirNow()?'<p class="sm muted" id="howdir">'+esc(t('plans.howDir',{name:planFolderById(planDirNow()).name}))+'</p>':plansEntry())+planDraftCard()+
    '<div class="stack">'+
    opt('Готова програма','Все тіло, верх/низ, штовхай/тягни/ноги — або фокус на одній зоні.',"go('lib')")+
    opt('Свій план','Свої дні, вправи, сети й повтори з нуля.',"mbQuick()")+
    opt('Перенести програму','З Hevy, PDF, фото, таблиці чи тексту.',"go('progImport')")+
    '</div>'+
    /* The way past. The first two steps each had one — "продовжити без
       акаунта", "ні, починаю з нуля" — and this one had none, so anybody who
       did not want to build a plan right now was held here with the tab bar
       hidden and no menu to escape to. The training tab already knows how to
       stand with no plan: it says so and offers to pick one. */
    (first?'<button class="btn block ghost sm" style="margin-top:12px" onclick="obSkipPlan()">Пізніше — покажи застосунок</button>':'');
}
/* Ends the first run with no plan, on the app's first tab: Health in the new
   design, where there is something to see without a plan, while Sport would
   only say that no plan is chosen (Ivan, 15 Dec: «Згоден з тобою» — skipping
   the plan opens Health, starting one opens Sport, runStartNow below). There is
   one design since 15 Dec, so the first tab is always Health. The tab
   is set through setTab(), the tab bar's own way, which also empties the
   stack and closes a sheet. test/onboard-skip-tab.test.js. */
function obSkipPlan(){
  onboard().done=true;save();
  RUN=null;setTab(TABS[0].id);
}

/* ============================================================
   SCREEN: how the plan is run — the second question
   ============================================================
   Reached from every way a plan comes to be: a library program taken as
   written, a plan built or edited in the builder, a plan the lifter already
   has. The plan is on the screen — its name, its days, its sets — and under
   it the choice: a mesocycle, or simply training.

   This is where the method is explained, and not a step earlier: what a
   mesocycle is and why a deload exists mean something next to a plan, and
   little as an abstract choice before one.

   The mesocycle is chosen when the screen opens, marked as the advice, and
   the reason is given in two sentences. The other choice is one tap away and
   says exactly what it keeps and what it gives up; it is a way to train, not
   a mistake the app lets the lifter make.

   RUN is the plan on this screen (planState, screen-meso.js). When it came
   through the builder it is the builder's own object, MB, so what is chosen
   here is kept in the same draft as the days. */
let RUN=null;
function runOpen(P){
  /* Where the screen below was scrolled to, for the way back. */
  const cur=NAV[NAV.length-1]; if(cur)cur.params.y=window.scrollY;
  RUN=P;go('run');window.scrollTo(0,0);
}
function runKeep(){if(RUN&&RUN===MB)mbKeep()}
/* Back is not a loss. To the builder: everything stays in the draft. To a
   program or a plan that was only looked at: there is nothing of the
   lifter's to keep, and no draft is left behind to be found later. */
function runBack(){
  if(RUN===MB)mbKeep();else RUN=null;
  back();
  const cur=NAV[NAV.length-1];
  window.scrollTo(0,(cur&&cur.params.y)||0);
}
function runPick(v){RUN.run=v==='plain'?'plain':'meso';runKeep();render()}
const weekWord=n=>n+(n===1?' тиждень':n>4?' тижнів':' тижні');
function runMesoSub(){
  /* The schedule is one thing and wraps as one: broken after its first
     number it reads as a stray "3" and a row of arrows. */
  return weekWord(planWeeks(RUN))+' росту і тиждень розвантаження. Запас до відмови (RIR) меншає щотижня: <span class="num" style="white-space:nowrap">'+
    rirSchedule(planWeeks(RUN),RUN.startRIR,RUN.endRIR).join(' → ')+'.</span>';
}
function runRirLine(){
  return'RIR по тижнях: <b class="num">'+rirSchedule(planWeeks(RUN),RUN.startRIR,RUN.endRIR).join(' → ')+'</b>, далі розвантаження.'+
    (RUN.weeks&&RUN.weeks!==blockWeeksRec(RUN.days).weeks?' <button class="tiny link" onclick="RUN.weeks=null;runKeep();render()">Повернути розрахункову довжину</button>':'');
}
/* What follows from the three fields, redrawn in place so that the field the
   lifter has just tapped into keeps its focus and its keyboard (the reason is
   told at mbDerived). */
function runDerived(){
  const a=$('#run_rirs'), f=$('#run_fc'), s=$('#run_msub'), w=$('#run_weeks');
  if(!RUN||!f){render();return}
  if(a)a.innerHTML=tr(runRirLine());
  if(s)s.innerHTML=tr(runMesoSub());
  f.innerHTML=tr(forecastCard(rampForecast(RUN.days),planWeeks(RUN),true));
  if(w&&document.activeElement!==w)w.value=planWeeks(RUN);
  runKeep();
}
function viewRun(){
  if(!RUN&&mbResume())RUN=MB;
  if(!RUN)return'<button class="backlink" onclick="navBack()">‹ Назад</button>'+
    '<div class="empty"><b>План не обрано</b><p class="sm">Спершу обери програму або склади свій план.</p>'+
    /* The way out is a button, not only a sentence (audit D6). */
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('train.pickPlan'),"go('how')",'primary',' id="runpick"')+'</div></div>';
  const P=RUN, meso=P.run!=='plain', first=!!onboardStep();
  const days=P.days.filter(d=>d.slots.length), setsOf=d=>sum(d.slots.map(s=>+s.sets||0));
  const choice=(v,title,tag,sub)=>'<button class="choice" role="radio" aria-checked="'+((v==='meso')===meso)+'" onclick="runPick(\''+v+'\')">'+
    '<span class="dot" aria-hidden="true"></span><span class="grow"><span class="spread"><b>'+title+'</b>'+
    (tag?'<span class="pill">'+tag+'</span>':'')+'</span>'+sub+'</span></button>';
  const para=(t,top)=>'<p class="muted sm" style="margin:'+(top==null?10:top)+'px 0 0">'+t+'</p>';

  let h='<button class="backlink" onclick="runBack()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">Як вести цей план?</h2>'+
    '<p class="muted sm" style="margin:8px 0 14px">Що тренуємо — вирішено. Лишилось одне: як вести план із тижня в тиждень.</p>';

  /* The plan itself, so the question is asked about something visible. */
  h+='<div class="card"><label class="field"><span>Назва</span>'+
    '<input type="text" id="run_name" value="'+esc(P.name)+'" placeholder="Мій план" oninput="RUN.name=this.value" onchange="runKeep()"></label>'+
    '<p class="tiny muted" style="margin:12px 0 2px">'+dayWord(days.length)+' · вправ: '+sum(days.map(d=>d.slots.length))+' · сетів на тиждень: <span class="num">'+sum(days.map(setsOf))+'</span></p>'+
    days.map((d,i)=>'<div class="lrow" style="padding:8px 0"><span class="tiny dim num" style="flex:0 0 26px">D'+(i+1)+'</span>'+
      '<span class="grow sm" style="overflow-wrap:anywhere">'+esc(d.name)+'</span>'+
      '<span class="tiny muted num" style="flex:0 0 auto">'+setsOf(d)+' сетів</span></div>').join('')+'</div>';

  h+='<div class="stack" role="radiogroup" aria-label="Як вести цей план?" style="margin-top:12px">'+
    choice('meso','Мезоцикл','Радимо','<span class="tiny muted" id="run_msub" style="display:block;margin-top:4px">'+runMesoSub()+'</span>')+
    choice('plain','Просто тренуватись','','<span class="tiny muted" style="display:block;margin-top:4px">Без блоку й без розвантаження за розкладом. '+
      'Запас до відмови щотижня той самий: RIR <span class="num">'+PLAIN_RIR+'</span>.</span>')+'</div>';

  if(meso){
    h+='<div class="sectitle">Що таке мезоцикл і навіщо розвантаження</div><div class="card">'+
      para('Мезоцикл — не окремий вид плану, а спосіб вести цей: кілька тижнів, де навантаження росте, і тиждень розвантаження в кінці.',0)+
      para('Починаєш із запасом і з малого обʼєму. Щотижня запас до відмови меншає, а сети додаються — поки тіло встигає відновлюватись.')+
      para('Разом із навантаженням росте втома, і з часом саме вона, а не мʼяз, не дає повторити повтори минулого тижня. Тиждень розвантаження — половина сетів і повторів — знімає її, і наступний блок знову починається з малого обʼєму.')+
      para('<b style="color:var(--fg);font-weight:500">Чому радимо його.</b> Застосунок побудований на цьому методі — Renaissance Periodization Майка Ізраетеля. '+
        'Навантаження не може рости без кінця: підйом закінчує або план, або втома, — і в мезоциклі це робить план.')+'</div>';
    if(P.tune){
      h+='<div class="sectitle">Тижні й RIR</div><div class="card"><div class="fieldrow">'+
        '<label class="field"><span>Тижнів росту</span><input type="number" inputmode="numeric" id="run_weeks" min="3" max="8" value="'+planWeeks(P)+'" oninput="RUN.weeks=clamp(+this.value||0,3,8)" onchange="this.value=planWeeks(RUN);runDerived()"></label>'+
        '<label class="field"><span>'+abbr('RIR')+' '+tr('на старті')+'</span><input type="number" inputmode="numeric" min="1" max="4" value="'+P.startRIR+'" oninput="RUN.startRIR=clamp(+this.value||0,0,4)" onchange="this.value=RUN.startRIR;runDerived()"></label>'+
        '<label class="field"><span>'+abbr('RIR')+' '+tr('у кінці')+'</span><input type="number" inputmode="numeric" min="0" max="2" value="'+P.endRIR+'" oninput="RUN.endRIR=clamp(+this.value||0,0,3)" onchange="this.value=RUN.endRIR;runDerived()"></label></div>'+
        '<p class="tiny muted" id="run_rirs" style="margin:10px 0 0">'+runRirLine()+'</p></div>'+
        '<div id="run_fc">'+forecastCard(rampForecast(P.days),planWeeks(P),true)+'</div>';
    } else h+='<button class="btn block ghost sm" style="margin-top:12px" onclick="RUN.tune=true;runKeep();render()">Задати тижні й RIR самому</button>';
  } else {
    h+='<div class="sectitle">Що означає «просто тренуватись»</div><div class="card">'+
      para('Той самий план і той самий облік, але без блоку навколо: тижні йдуть один за одним, і план не закінчується, доки ти його не змінеш.',0)+
      para('<b style="color:var(--fg);font-weight:500">Що лишається.</b> Після тренування відповідаєш, як відновлюєшся, — і сети на наступний тиждень додаються або ні, окремо для кожної групи мʼязів. Вагу й повтори на наступний раз застосунок підказує так само.')+
      para('<b style="color:var(--fg);font-weight:500">Чого немає.</b> Запас до відмови не меншає з тижня в тиждень: ціль щоразу RIR '+PLAIN_RIR+'. Тижня розвантаження в розкладі немає — коли відпочити, вирішуєш ти.')+
      para('Одна страховка є: якщо група мʼязів двічі поспіль не повторить повтори минулого тижня, наступне її тренування буде легким — половина сетів, повторів і ваги, — і далі вона піде з меншим обʼємом.')+
      para('Мезоцикл на цьому плані можна почати будь-коли: «План і обʼєм» на вкладці тренувань.')+'</div>';
  }

  h+='<button class="btn block primary" style="margin-top:16px" onclick="runStart()">'+(meso?'Почати мезоцикл':'Почати без блоку')+'</button>'+
    /* Made, filed and left for another day: whatever is on stays on. Not on
       the first run, where there is nothing else to train. */
    (first||P.onto?'':'<button class="btn block" id="runlater" style="margin-top:8px" onclick="runStartNow(true)">'+esc(t('plans.saveLater'))+'</button>')+
    /* The same way past as on the step before: nobody is held here. */
    (first?'<button class="btn block ghost sm" style="margin-top:12px" onclick="obSkipPlan()">Пізніше — покажи застосунок</button>':'');
  return h;
}
/* The one place a plan is started from the interface. The deciding is
   domain/meso.js (startPlan); this reads the screen, reports and moves on. */
function runStart(){
  const P=RUN; if(!P)return;
  /* Starting this plan switches the one that is on off; when that would leave
     a block unfinished the lifter is asked first (ui/plan-switch.js). A plan
     that replaces itself — a day added to it — is an edit, not a switch. */
  if(P.onto||!(P.days||[]).some(d=>d&&d.slots&&d.slots.length)){runStartNow();return}
  planSwitch({off:planOffOfDays(String(P.name||'').trim()||P.src||'',P.days),go:runStartNow});
}
/* later — save it for later: the plan is made and filed, nothing is switched. */
function runStartNow(later){
  const P=RUN; if(!P)return;
  const r=startPlan({name:String(P.name||'').trim()||P.src||'Мій план',days:P.days,run:P.run,idle:later===true,
    weeks:planWeeks(P),startRIR:P.startRIR,endRIR:P.endRIR,kind:P.kind,tpl:P.tpl,focus:P.focus,prio:P.prio});
  if(!r.ok){toast('Додай хоча б одну вправу');return}
  /* A day added to a plan that was already running replaces it rather than
     standing beside it: two plans with the same name, one of them a day
     longer, is not what "add a day" means. The history stays — only the
     plan itself is swapped. */
  if(P.onto){
    dropRec('meso',P.onto);
    ST.mesos=(ST.mesos||[]).filter(function(m){return m.id!==P.onto});
    save();
  }
  /* A plan started from inside a folder, or brought over from an app whose
     plans are kept together, lands in that folder (domain/plan-folders.js). */
  if(P.dir&&planFolderById(P.dir))planMove(r.meso,P.dir);
  else if(P.dirName){const f=planFolderNamed(P.dirName);planMove(r.meso,f?f.id:planFolderAdd(P.dirName))}
  /* A program of several blocks: the later ones wait in the same folder, made
     now and switched off, each its own mesocycle (domain/program-format.js). */
  (P.queue||[]).forEach(function(q){
    const n=startPlan({name:q.name,days:q.days,weeks:q.weeks,startRIR:q.startRIR,endRIR:q.endRIR,kind:'custom',idle:true});
    if(n.ok&&planFolderOf(r.meso))planMove(n.meso,planFolderOf(r.meso));
  });
  /* A plan that came through the builder was its draft; it is a plan now. */
  if(P===MB){ST.planDraft=null;MB=null;save()}
  RUN=null;VW=null;TAB='train';
  if(later===true){NAV=[{screen:'plans',params:{}}];toast(t('plans.savedLater'),{kind:'ok',sub:t('plans.waitsHere')});render();window.scrollTo(0,0);return}
  NAV=[];
  toast(r.meso.plain?'План розпочато':'Мезоцикл розпочато');render();window.scrollTo(0,0);
}

/* ---------- library ----------
   The number of days is the lifter's, not the program's. Any program can be
   laid out over two to six days; the ones written for the chosen number are
   listed first and shown exactly as written.

   Two lists. The first is the programs that grow the whole body evenly. The
   second is the same thing with one zone put first — and each zone is its own
   line, because that is what a lifter looks for: "is there a program for
   arms". They used to sit behind one card called "specialization", seven
   chips deep, so from here the library looked as if it had none.

   Lines and not chips: on this screen the chips at the top are already the
   day count, a filter. A second row of chips under the cards reads as a
   second filter, not as seven programs. A line with a chevron is what a
   program looks like everywhere else in the app, and it leaves room to say
   what the focus does — how often the zone is trained — in the lifter's own
   number of days.

   The screen had a second face, "new mesocycle", in which a pick became the
   days of a block. It is gone with the question it answered: every program
   picked here is asked how it is run on the next screen but one (viewRun),
   so one face does what two did. What that face alone offered has moved:
   the lifter's own plans are on the "what" screen, the explanation of a
   mesocycle is on the "how" screen, and "from nothing" is still here, at the
   bottom, for whoever read the whole list and found nothing. */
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
/* How often the focus itself is trained, muscle by muscle. Counted from the
   plan in front of the lifter, not quoted from the method: on two days a
   week the answer is "twice", and the line says so. */
function focusFreq(k,days){
  const fq=programFrequency(days), mus=FOCUS[k].mus;
  return{text:mus.map(m=>mn(m)+' '+(fq[m]||0)+'×').join(' · ')+' на тиждень',
    lo:Math.min.apply(null,mus.map(m=>fq[m]||0))};
}
/* Which written week a focus stands on for this number of days. */
function focusBaseLine(r){
  return r.same?'Основа: '+progById(focusBase(r.n)).n.split(' · ')[0]+'.'
    :'Окремо на '+dayWord(r.n)+' не написано — перебудовано: було '+dayWord(r.from)+'.';
}
/* One line of the library. Shared by the gym list and the home list so the
   two cannot drift apart in what they show. */
function libCard(p){
  const per=progPer(p), r=programPlan(p.id,null,per), own=r.same;
  return'<button class="card" style="width:100%;text-align:left" onclick="libPick(\''+p.id+'\')"><div class="spread"><div class="grow">'+
    '<b>'+p.n.split(' · ')[0]+' · '+dayWord(r.n)+'</b><div class="tiny muted" style="margin-top:4px">'+p.who+'</div>'+
    '<div class="row wrap tiny" style="margin-top:10px">'+
    (own?'':'<span class="pill cool">перебудовано: було '+dayWord(p.per)+'</span>')+
    '<span class="pill">'+timeRange(r.days)+' хв</span>'+
    '<span class="pill '+((own?p.weak:r.dropped.length)?'warn':'ok')+'">'+freqLabel(r)+'</span>'+
    (r.trimmed.length?'<span class="pill warn">обʼєм урізано</span>':'')+'</div>'+
    (p.cover?'<div class="tiny dim" style="margin-top:8px">'+p.cover+'</div>':'')+
    '</div><span class="dim">›</span></div></button>';
}
function viewLib(){
  const n=LIBDAYS, S=PROGRAMS.find(x=>x.spec);
  /* Split by equipment, not by split: what separates these from the rest is
     the gym, and a lifter without one should not have to read nine cards to
     find the four that apply to him. */
  const srt=(a,b)=>n?((b.per===n)-(a.per===n)):0;
  const list=PROGRAMS.filter(x=>!x.spec&&!x.home).sort(srt);
  const home=PROGRAMS.filter(x=>x.home).sort(srt);
  let h='<button class="backlink" onclick="navBack()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">Готові програми</h2>'+
    /* Or none of these: a week drafted from the lifter's own answers
       (screen-draft.js) — the library fitted by rules, or laid out by the AI
       and judged by the same rules. */
    '<button class="card wkopen" style="margin:8px 0 12px" onclick="go(\'mesoDraft\')">'+icon('sliders',20)+'<span class="grow"><b>'+esc(tr('Скласти під мене'))+'</b>'+
    '<small>'+esc(tr('Шість питань — і тиждень під твої дні, час, зал і пріоритети.'))+'</small></span>'+icon('fwd',16)+'</button>'+
    '<p class="muted sm">Скільки днів на тиждень ти реально маєш?</p>'+
    '<div style="margin:12px 0 6px">'+dayPills(n,0,'libDays')+'</div>'+
    /* Nothing is said until a number is picked: with the pills right above
       it, "programs are shown as they were written, pick a number and any of
       them is rebuilt around it" was a sentence explaining the control the
       reader was already looking at. */
    (n?'<p class="tiny muted" style="margin:0 2px">Написані під інше число днів перебудовано.</p>':'')+
    /* The focus programs start below the first screenful. This line is what
       says, before any scrolling, that they exist and which zones they are. */
    '<button class="tiny muted" style="display:block;text-align:left;margin:12px 2px 0;padding:0" onclick="libToFocus()">'+
    '<span style="text-decoration:underline;color:var(--fg)">Програми з фокусом — нижче</span>: '+Object.keys(FOCUS).map(k=>FOCUS[k].n).join(' · ')+'</button>';
  h+='<div class="sectitle">У залі</div><div class="stack">'+list.map(libCard).join('')+'</div>';

  /* Without a gym. The `cover` line is shown, not hidden behind the card:
     the honest thing about a bodyweight program is what it cannot train, and
     that belongs where the choice is made, not after it. */
  if(home.length)h+='<div class="sectitle">Вдома й на майданчику</div>'+
    '<p class="tiny muted" style="margin:0 2px 10px">Без залу. Під кожною програмою написано, що вона тренує і чого не тренує.</p>'+
    '<div class="stack">'+home.map(libCard).join('')+'</div>';

  /* The focus programs, on the lifter's number of days. */
  const fper=progPer(S), any=programPlan(S.id,null,fper);
  h+='<div class="sectitle" id="libfocus" style="scroll-margin-top:96px">З фокусом на одній зоні · '+dayWord(any.n)+'</div>'+
    '<p class="tiny muted" style="margin:0 2px 10px">'+S.who+' '+focusBaseLine(any)+'</p>'+
    '<div class="card" style="padding:4px 18px">'+Object.keys(FOCUS).map(k=>{
      const f=focusFreq(k,programPlan(S.id,k,fper).days);
      return'<button class="lrow" style="width:100%;text-align:left" onclick="libPick(\''+S.id+'\',\''+k+'\')">'+
        '<span class="grow"><b>'+FOCUS[k].n+'</b>'+
        '<span class="tiny'+(f.lo<3?'':' muted')+'" style="display:block;margin-top:3px'+(f.lo<3?';color:var(--warn)':'')+'">'+f.text+'</span></span>'+
        '<span class="dim">›</span></button>'}).join('')+'</div>';

  /* From nothing: still here, and plainly the exception. */
  h+='<div class="sectitle">Без програми</div>'+
    '<button class="btn block ghost" onclick="mbQuick()">Зібрати з нуля</button>'+
    '<p class="tiny muted" style="margin:8px 2px 0">Порожній план: дні, вправи й сети додаєш самостійно.</p>';
  return h;
}
/* A line of the library was pressed: the program opens. */
function libPick(id,focus){
  if(focus)PFOCUS=focus;
  /* Where the library was scrolled to, so that "back" returns to the line that
     was pressed and not to the top of a two-screen list. */
  const cur=NAV[NAV.length-1]; if(cur&&cur.screen==='lib')cur.params.y=window.scrollY;
  go('prog',{id:id});window.scrollTo(0,0);
}
function libToFocus(){const e=$('#libfocus');if(e)e.scrollIntoView()}
/* Back from a program to the library, at the place it was left. */
function libBack(){
  back();
  const cur=NAV[NAV.length-1];
  if(cur&&cur.screen==='lib'&&cur.params.y)window.scrollTo(0,cur.params.y);
}
let PFOCUS='necktraps';
function viewProgram(p){
  const P=progById(p.id); if(!P)return viewLib();
  const focus=P.spec?PFOCUS:null, per=progPer(P), plan=programPlan(P.id,focus,per);
  /* The minutes the lifter has for a session (T38): the week is fitted to them
     here, so every number below — sets, frequency, volume against MEV — is the
     fitted week's, not the written one's. */
  const TMIN=viewOf('libMin',0), fit=programFit(plan.days,TMIN), days=fit.days;
  const fc=rampForecast(days), fq=programFrequency(days);
  let h='<button class="backlink" onclick="libBack()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0 4px">'+programName(P.id,focus)+' · '+dayWord(plan.n)+'</h2>'+
    '<p class="muted sm">'+P.who+'</p>';
  /* A focus is written three times over — for three, four and six days — so
     no single number is "as written" and the pills carry no such mark; the
     line under them says which week this one stands on. */
  h+='<div class="sectitle">Днів на тиждень</div>'+dayPills(plan.n,P.spec?0:P.per,'progDays')+
    (P.spec&&plan.same?'<p class="tiny muted" style="margin:10px 2px 0">'+focusBaseLine(plan)+' На 3, 4 і 6 днів фокус написано окремо; на 2 і 5 — перебудовано.</p>':'')+
    rebuildNote(plan);
  h+='<div class="sectitle">'+esc(t('time.title'))+'</div>'+timePills(TMIN,'progMin')+
    '<p class="tiny muted" style="margin:10px 2px 0">'+(fit.scale.ok?esc(t('time.tuned',{n:fit.scale.n,x:fmtFix(fit.scale.scale,2)})):esc(t('time.hint')))+'</p>'+timeFitNote(fit,TMIN);
  if(P.spec){
    const ff=focusFreq(focus,days);
    h+='<div class="sectitle">Що ростимо</div><div class="row wrap">'+
      Object.keys(FOCUS).map(k=>'<button class="pill '+(PFOCUS===k?'acc':'')+'" aria-pressed="'+(PFOCUS===k)+'" onclick="PFOCUS=\''+k+'\';render()">'+FOCUS[k].n+'</button>').join('')+'</div>'+
      '<p class="tiny muted" style="margin:10px 2px 0">'+ff.text+'.</p>';
    /* The method is three visits a week or more. Two days cannot give that,
       and the screen says so instead of keeping the name and losing the thing. */
    if(ff.lo<3)h+='<p class="tiny" style="margin:6px 2px 0;color:var(--warn)">Спеціалізація — це 3–4 тренування зони на тиждень, а тут виходить менше. '+
      'Зона отримує більше обʼєму, ніж решта, але спеціалізацією це вже не є.</p>';
    if(focus==='necktraps')h+='<p class="tiny muted" style="margin:10px 0 0">Шия стоїть у кінці тренувань: втомлена шия під штангою чи у важкій тязі — зайвий ризик. '+
      'Обʼєм на старті малий: нетренована шия дуже болить.</p>';
  }
  /* Why the week is laid out the way it is. The length of a block used to be
     read out here; it is an answer to "how is it run", and is given where
     that is asked. */
  h+='<div class="card" style="margin-top:16px">'+
    '<p class="tiny muted" style="margin:0">'+(plan.same?P.why:'Частота після перебудови: '+freqLabel(plan)+'. Дві сесії на групу на тиждень — частота, нижче якої ріст у метааналізі був меншим (Schoenfeld та ін., 2016).')+'</p></div>';

  h+='<div class="sectitle">Тиждень</div>';
  days.forEach((d,i)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread"><b class="sm">D'+(i+1)+' · '+d.name+'</b>'+
      '<span class="tiny dim num">'+sum(d.slots.map(s=>s.sets))+' сетів · '+esc(t('time.dayLine',{n:Math.round(fit.minutes[i])}))+'</span></div>'+
      d.slots.map(s=>'<div class="lrow" style="padding:9px 0"><span class="grow">'+exLink(s.exId,'sm')+'</span>'+
        '<span class="num tiny muted">'+s.sets+' × '+s.repLow+'–'+s.repHigh+'</span></div>').join('')+'</div>';
  });

  const F=focus?FOCUS[focus].mus:[];
  h+='<div class="sectitle">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 4px">'+
    (focus?'Обрана зона стартує між MEV і MAV, решта — на підтримці.':'Старт між MEV і MAV: є куди рости.')+
    (fc.rows.some(r=>MUS[r.k].prov)?' * Для шиї орієнтирів RP немає — це обережна стеля.':'')+'</p>'+
    volChart(Object.fromEntries(fc.rows.map(r=>[r.k,r.start])),{},fc.rows.slice().sort((a,b)=>(F.indexOf(b.k)>=0)-(F.indexOf(a.k)>=0)).map(r=>r.k),{all:Object.fromEntries(fc.rows.map(r=>[r.k,r.sets]))})+
    '<p class="tiny muted" style="margin:8px 0 0">Частота: '+fc.rows.map(r=>mn(r.k)+' '+fq[r.k]+'×').join(' · ')+'</p></div>';

  /* The program is the "what". Taking it leads to the "how": a mesocycle of
     the forecast length is chosen there already, so the lifter who wants the
     program as written is two taps from training — this button and "почати".
     Weeks and RIR by hand used to be a third button here; they are a control
     on that screen now. */
  h+='<button class="btn block primary" style="margin-top:16px" onclick="startProgram(\''+P.id+'\')">Обрати цю програму</button>'+
     '<p class="tiny muted center" style="margin:8px 2px 0">Далі — як її вести: мезоциклом на '+weekWord(fc.weeks)+' росту з розвантаженням або без блоку.</p>'+
     '<button class="btn block ghost" style="margin-top:12px" onclick="editProgram(\''+P.id+'\')">Змінити вправи перед стартом</button>';
  return h;
}
function progDays(n){LIBDAYS=n;render()}
/* The minutes a session may take: a choice that has to survive iOS stopping
   the app, so it is a view choice, not a variable of this screen. */
function progMin(n){viewSet('libMin',viewOf('libMin',0)===n?0:n);render()}
function timePills(cur,fn){
  return'<div class="row wrap">'+[0].concat(TIME_CHOICES).map(n=>
    '<button class="pill '+(cur===n?'acc':'')+'" aria-pressed="'+(cur===n)+'" onclick="'+fn+'('+n+')">'+esc(n?t('time.min',{n:n}):t('time.none'))+'</button>').join('')+'</div>';
}
/* What fitting took out, and what that left below MEV — with the numbers. */
function timeFitNote(fit,min){
  if(!min)return'';
  const lines=[];
  if(fit.removedSets)lines.push('<p class="tiny muted" style="margin:0">'+esc(t('time.removedSets',{n:fit.removedSets}))+'</p>');
  if(fit.removedSlots.length)lines.push('<p class="tiny muted" style="margin:0">'+abbrMark(esc(t('time.removedEx',{n:fit.removedSlots.length})))+'</p>');
  if(fit.over.length)lines.push('<p class="tiny" style="margin:0;color:var(--warn)">'+esc(t('time.over',{n:min}))+'</p>');
  if(fit.below.length)lines.push('<b class="sm">'+abbrMark(esc(t('time.belowTitle')))+'</b>'+
    fit.below.map(b=>'<p class="tiny" style="margin:0;color:var(--warn)">'+esc(t('time.belowRow',{m:mn(b.k),sets:b.after,mev:b.mev,missing:b.missing,min:b.minutes}))+'</p>').join('')+
    '<p class="tiny muted" style="margin:0">'+abbrMark(esc(t('time.belowHint')))+'</p>');
  return lines.length?'<div class="card" style="margin-top:12px;display:grid;gap:8px">'+lines.join('')+'</div>':'';
}
/* The library's "start this program": the program exactly as shown — focus
   and number of days included — goes to the run screen. No draft is made:
   nothing has been built yet, and a plan half built elsewhere stays as it is. */
function startProgram(id){
  if(!progById(id))return;
  runOpen(planState(progSeed(id,'library')));
}
/* What the builder is handed when it starts from the library. `lib` marks the
   days as the library's own, so that a new number of days is answered by the
   library again (mbDays) for as long as the lifter has not changed them. */
/* A library program, adapted to the gym and the body it is going into.
   The substitutions are reported on the plan rather than made silently: a
   plan that quietly differs from the one that was chosen is a plan nobody
   trusts, and the person has to be able to see that the leg press became a
   squat because they said their gym has no leg press. */
function progSeed(id,kind){
  const P=progById(id), f=P.spec?PFOCUS:null, name=programName(id,f);
  const r=fixPlan(programDays(id,f,progPer(P))), fit=programFit(r.days,viewOf('libMin',0));
  return{name:name,src:name,days:fit.days,kind:kind,tpl:id,focus:f,lib:true,fixes:r.notes};
}
function editProgram(id){openBuilder(progSeed(id,'library'));window.scrollTo(0,0)}
/* A plan the lifter already has, started again: its days at week-1 sets, and
   the same question of how to run it. If it was run as a mesocycle, its own
   two ends of the RIR ramp are what the fields open on. */
function runFromPlan(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const P=planState({name:repeatMeso(m).name,src:m.name,days:weekOneDays(m),kind:m.kind,tpl:m.tpl,focus:m.focus,prio:m.prio,dir:planFolderOf(m)});
  if(!m.plain){P.startRIR=m.startRIR;P.endRIR=m.endRIR}
  runOpen(P);
}
