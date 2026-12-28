/* OVERHUMAN — screen: first run, and choosing what to train and how
   The first run itself is ui/screen-onboard-start.js (22 Dec, Ivan's A2). Here is what it and the rest of the app
   share: the sign-in form, the import offer, and the two questions asked wherever a plan is chosen: what is trained
   (a ready program or a plan of one's own), and how it is run from week to week (a mesocycle, or without a block).
*/

/* ============================================================
   Sign-in, import, what to train, how to run it
   ============================================================ */
/* Whether the first run is on; where in it the person is, is onboard().at. */
function onboardStep(){return onboard().done?null:'start'}
/* "Next" and "later" of the history import, and "without an account". */
function obSet(k){onboard()[k]=true;onboard().at='welcome';save();NAV=[];render();window.scrollTo(0,0)}
function viewOnboard(){
  if(typeof obnOn==='function'&&obnOn())return viewObNew();   // the concept behind its flag (ui/screen-onboard-new.js, T37)
  return viewStart();                                        // ui/screen-onboard-start.js
}

/* Registration. The app works without it, so a phone with no signal or a letter
   that never arrives cannot lock anyone out.
   own: the first run's own form (ui/screen-onboard-start.js), left with Back. */
function obAuth(own){
  const e=CL().email||'';
  return'<div class="empty" style="padding-bottom:18px">'+brandBlock()+'</div>'+
    (own?uiTitle(esc(t('start.authT')),{sub:esc(t('start.authS'))}):uiTitle(esc(tr('Спочатку — акаунт')),{sub:esc(tr('Пароля немає — на пошту прийде код. Потрібен лише для друзів і стрічки.'))}))+
    '<div class="card" style="margin-top:16px"><label class="field"><span>Пошта</span>'+
    '<input type="email" id="au_mail" inputmode="email" autocomplete="email" value="'+esc(e)+'" placeholder="'+esc(t('start.mailEx'))+'" '+
    'onkeydown="if(event.key===\'Enter\')authRequest()"></label>'+
    '<button class="btn block primary" id="au_go" style="margin-top:12px" onclick="authRequest()">Надіслати код</button>'+
    '<div id="au_msg" class="tiny muted center" style="margin-top:10px;min-height:2lh"></div>'+
    googleBtn()+'</div>'+
    (own?'':'<button class="btn block ghost" style="margin-top:12px" onclick="obSet(\'auth\')">Продовжити без акаунта</button>');
}

/* Progress made elsewhere. Only Hevy is real; Strava and Garmin are
   named as not built, never offered as if they worked. */
function obImport(){return lkHist()}   // one screen with the files (ui/screen-plan-look.js)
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
function viewHow(){
  const opt=(title,sub,fn)=>'<button class="card" style="width:100%;text-align:left" onclick="'+fn+'"><div class="spread"><div>'+
    '<b>'+title+'</b><div class="tiny muted" style="margin-top:4px">'+sub+'</div></div><span class="dim">›</span></div></button>';
  return'<button class="backlink" onclick="navBack()">‹ Назад</button>'+
    /* What happens afterwards is the same either way and will be obvious
       the first time it happens; it did not need forty words here, in front
       of a person who has not chosen anything yet. */
    uiTitle(esc(tr('Що тренуємо?')),{sub:esc(tr('Далі однаково: записуєш сети — наступний тиждень підлаштовується.'))})+
    /* The lifter's own programmes first: the one they are looking for is more
       often one they already have than a new one. */
    (planDirNow()?'<p class="sm muted" id="howdir">'+esc(t('plans.howDir',{name:planFolderById(planDirNow()).name}))+'</p>':plansEntry())+planDraftCard()+
    '<div class="stack">'+
    opt('Готова програма','Все тіло, верх/низ, штовхай/тягни/ноги — або фокус на одній зоні.',"go('lib')")+
    opt('Свій план','Свої дні, вправи, сети й повтори з нуля.',"mbQuick()")+
    opt('Перенести програму','З Hevy, PDF, фото, таблиці чи тексту.',"go('progImport')")+
    '</div>';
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
  if(s)s.textContent=lkWeeks();
  f.innerHTML=tr(forecastCard(rampForecast(RUN.days),planWeeks(RUN),true));
  if(w&&document.activeElement!==w)w.value=planWeeks(RUN);
  runKeep();
}
function viewRun(){
  if(!RUN&&mbResume())RUN=MB;
  if(!RUN)return uiBackRow()+
    '<div class="empty"><b>План не обрано</b><p class="sm">Спершу обери програму або склади свій план.</p>'+
    /* The way out is a button, not only a sentence (audit D6). */
    '<div class="k-stack" style="margin-top:12px">'+uiBtn(t('train.pickPlan'),"go('how')",'primary',' id="runpick"')+'</div></div>';
  return lkRun();
}
/* What each way is, behind its (i): what a mesocycle is for and why it is the advice, or what simply training keeps and
   gives up. */
function runWhat(meso){
  const para=(t,top)=>'<p class="muted sm" style="margin:'+(top==null?10:top)+'px 0 0">'+t+'</p>';
  return meso?para('Мезоцикл — не окремий вид плану, а спосіб вести цей: кілька тижнів, де навантаження росте, і тиждень розвантаження в кінці.',0)+
      para('Починаєш із запасом і з малого обʼєму. Щотижня запас до відмови меншає, а сети додаються — поки тіло встигає відновлюватись.')+
      para('Разом із навантаженням росте втома, і з часом саме вона, а не мʼяз, не дає повторити повтори минулого тижня. Тиждень розвантаження — половина сетів і повторів — знімає її, і наступний блок знову починається з малого обʼєму.')+
      para('<b style="color:var(--fg);font-weight:500">Чому радимо його.</b> Застосунок побудований на цьому методі — Renaissance Periodization Майка Ізраетеля. '+
        'Навантаження не може рости без кінця: підйом закінчує або план, або втома, — і в мезоциклі це робить план.')
    :para('Той самий план і той самий облік, але без блоку навколо: тижні йдуть один за одним, і план не закінчується, доки ти його не змінеш.',0)+
      para('<b style="color:var(--fg);font-weight:500">Що лишається.</b> Після тренування відповідаєш, як відновлюєшся, — і сети на наступний тиждень додаються або ні, окремо для кожної групи мʼязів. Вагу й повтори на наступний раз застосунок підказує так само.')+
      para('<b style="color:var(--fg);font-weight:500">Чого немає.</b> Запас до відмови не меншає з тижня в тиждень: ціль щоразу RIR '+PLAIN_RIR+'. Тижня розвантаження в розкладі немає — коли відпочити, вирішуєш ти.')+
      para('Одна страховка є: якщо група мʼязів двічі поспіль не повторить повтори минулого тижня, наступне її тренування буде легким — половина сетів, повторів і ваги, — і далі вона піде з меншим обʼємом.')+
      para('Мезоцикл на цьому плані можна почати будь-коли: «План і обʼєм» на вкладці тренувань.');
}
/* The weeks and the two ends of the RIR ramp by hand, with what follows from them. */
function runTuneHtml(){
  const P=RUN;
  return'<div class="sectitle">Тижні й RIR</div><div class="card"><div class="fieldrow">'+
        '<label class="field"><span>Тижнів росту</span><input type="number" inputmode="numeric" id="run_weeks" min="3" max="8" value="'+planWeeks(P)+'" oninput="RUN.weeks=clamp(+this.value||0,3,8)" onchange="this.value=planWeeks(RUN);runDerived()"></label>'+
        '<label class="field"><span>'+abbr('RIR')+' '+tr('на старті')+'</span><input type="number" inputmode="numeric" min="1" max="4" value="'+P.startRIR+'" oninput="RUN.startRIR=clamp(+this.value||0,0,4)" onchange="this.value=RUN.startRIR;runDerived()"></label>'+
        '<label class="field"><span>'+abbr('RIR')+' '+tr('у кінці')+'</span><input type="number" inputmode="numeric" min="0" max="2" value="'+P.endRIR+'" oninput="RUN.endRIR=clamp(+this.value||0,0,3)" onchange="this.value=RUN.endRIR;runDerived()"></label></div>'+
        '<p class="tiny muted" id="run_rirs" style="margin:10px 0 0">'+runRirLine()+'</p></div>'+
        '<div id="run_fc">'+forecastCard(rampForecast(P.days),planWeeks(P),true)+'</div>';
}
/* The one place a plan is started from the interface. The deciding is
   domain/meso.js (startPlan); this reads the screen, reports and moves on. */
function runStart(){
  const P=RUN; if(!P)return;
  /* Starting this plan switches the one that is on off; when that would leave
     a block unfinished the lifter is asked first (ui/plan-switch.js). A plan
     that replaces itself — a day added to it — is an edit, not a switch. */
  if(P.onto||!(P.days||[]).some(d=>d&&d.slots&&d.slots.length)){runStartNow();return}
  /* One program at a time in a mesocycle on the free plan; without one, or saved for later, it is never asked. */
  if(P.run!=='plain'&&proDoor('meso',P.from))return;
  planSwitch({off:planOffOfDays(String(P.name||'').trim()||P.src||'',P.days),go:runStartNow});
}
/* later — save it for later: the plan is made and filed, nothing is switched. */
function runStartNow(later){
  const P=RUN; if(!P)return;
  const r=startPlan({name:String(P.name||'').trim()||P.src||'Мій план',days:P.myo===true?obRunDays({days:P.days},true):P.days,run:P.run,idle:later===true,
    weeks:planWeeks(P),startRIR:P.startRIR,endRIR:P.endRIR,kind:P.kind,tpl:P.tpl,focus:P.focus,prio:P.prio,orig:P.orig});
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
    const n=startPlan({name:q.name,days:q.days,weeks:q.weeks,startRIR:q.startRIR,endRIR:q.endRIR,kind:'custom',idle:true,orig:P.orig});
    if(n.ok&&planFolderOf(r.meso))planMove(n.meso,planFolderOf(r.meso));
  });
  /* A plan that came through the builder was its draft; it is a plan now. */
  if(P===MB){ST.planDraft=null;MB=null;save()}
  RUN=null;VW=null;TAB='train';
  if(later===true){NAV=[{screen:'plans',params:{open:planFolderOf(r.meso)||''}}];   // its folder stands open, as it did (screen-plans.js plansOpenSet)
    toast(t('plans.savedLater'),{kind:'ok',sub:t('plans.waitsHere')});render();window.scrollTo(0,0);return}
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
function viewLib(){return lkLib()}   // ui/screen-plan-look.js
/* A line of the library was pressed: the program opens. */
function libPick(id,focus){
  if(focus)PFOCUS=focus;
  /* Where the library was scrolled to, so that "back" returns to the line that
     was pressed and not to the top of a two-screen list. */
  const cur=NAV[NAV.length-1]; if(cur&&cur.screen==='lib')cur.params.y=window.scrollY;
  go('prog',{id:id});window.scrollTo(0,0);
}
/* Back from a program to the library, at the place it was left. */
function libBack(){
  back();
  const cur=NAV[NAV.length-1];
  if(cur&&cur.screen==='lib'&&cur.params.y)window.scrollTo(0,cur.params.y);
}
let PFOCUS='necktraps';
function viewProgram(p){
  const P=progById(p.id); if(!P)return viewLib();
  return lkProgram(P);
}
/* Under a focus: too few visits, and what the neck asks for. */
function progFocusNote(focus,ff){
  return(ff.lo<3?'<p class="tiny" style="margin:6px 2px 0;color:var(--warn)">Спеціалізація — це 3–4 тренування зони на тиждень, а тут виходить менше. '+
      'Зона отримує більше обʼєму, ніж решта, але спеціалізацією це вже не є.</p>':'')+
    (focus==='necktraps'?'<p class="tiny muted" style="margin:10px 0 0">Шия стоїть у кінці тренувань: втомлена шия під штангою чи у важкій тязі — зайвий ризик. '+
      'Обʼєм на старті малий: нетренована шия дуже болить.</p>':'');
}
/* Why the week is laid out the way it is, with its source. */
const progWhy=(P,plan)=>(plan.same?P.why:'Частота після перебудови: '+freqLabel(plan)+'. Дві сесії на групу на тиждень — частота, нижче якої ріст у метааналізі був меншим (Schoenfeld та ін., 2016).')+(P.spec?' '+focusBaseLine(plan):'');
function progVolume(days,focus){
  const fc=rampForecast(days), fq=programFrequency(days), F=focus?FOCUS[focus].mus:[];
  return'<div class="sectitle">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 4px">'+
    (focus?'Обрана зона стартує між MEV і MAV, решта — на підтримці.':'Старт між MEV і MAV: є куди рости.')+
    (fc.rows.some(r=>MUS[r.k].prov)?' * Для шиї орієнтирів RP немає — це обережна стеля.':'')+'</p>'+
    volChart(Object.fromEntries(fc.rows.map(r=>[r.k,r.start])),{},fc.rows.slice().sort((a,b)=>(F.indexOf(b.k)>=0)-(F.indexOf(a.k)>=0)).map(r=>r.k),{all:Object.fromEntries(fc.rows.map(r=>[r.k,r.sets]))})+
    '<p class="tiny muted" style="margin:8px 0 0">Частота: '+fc.rows.map(r=>mn(r.k)+' '+fq[r.k]+'×').join(' · ')+'</p></div>';
}
function progDays(n){LIBDAYS=n;render()}
/* The minutes a session may take: a choice that has to survive iOS stopping
   the app, so it is a view choice, not a variable of this screen. */
function progMin(n){viewSet('libMin',viewOf('libMin',0)===n?0:n);render()}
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
  if(!progById(id)||proDoor())return;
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
function editProgram(id){if(proDoor())return;openBuilder(progSeed(id,'library'));window.scrollTo(0,0)}
/* A plan the lifter already has, started again: its days at week-1 sets, and
   the same question of how to run it. If it was run as a mesocycle, its own
   two ends of the RIR ramp are what the fields open on. */
function runFromPlan(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const P=planState({name:repeatMeso(m).name,src:m.name,days:weekOneDays(m),kind:m.kind,tpl:m.tpl,focus:m.focus,prio:m.prio,dir:planFolderOf(m),orig:m.orig||'',from:id});
  if(!m.plain){P.startRIR=m.startRIR;P.endRIR=m.endRIR}
  runOpen(P);
}
