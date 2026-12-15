/* OVERHUMAN — screen: strategy
   What the plan is, where every number in it came from, and what the engine
   has learned since it was set.

   The app already measures all of this — expenditure from food and the trend
   of the scale, weekly sets against each muscle's landmarks, soreness and
   performance per muscle, sleep and how the days have felt. What it did not
   have was one place that says so. Every figure on this screen is read from
   the engine; nothing here computes a target of its own.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

function viewStrategy(){
  SXI=[];
  let h=uiTitle(esc(tr('Стратегія')),{sub:esc(tr('План, звідки він узявся і що модель уже вивчила'))});
  h+=stratShortcuts();
  h+=stratProgram();
  h+=stratTargets();
  h+=stratGoal();
  h+=stratDesign();
  h+=stratInputs();
  h+=(typeof cycleCard==='function'&&!ndOn()?cycleCard():'');     // the new design draws the cycle in Health
  h+=stratCheckins();
  return h;
}

/* ---------- the week as it is planned ----------
   Seven columns, each the day's target, each macro a block whose height is
   the energy it carries, so a column is the day's calories and the columns
   compare by eye. A dashed line is the daily goal: training days stand above
   it, rest days below, and the week averages out on it — the training plan
   showing up inside the nutrition plan.

   A tap on a column opens that day underneath: its calories against the
   goal, each macro in grams and share, and for a day still to come, a switch
   between training and rest. The extra carbohydrate moves with it, so the
   week's total never changes. */
let PSEL=null;
function stratProgram(){
  const ph=curPhase(), g=foodState().goals;
  const ws=weekStart(today()), t0=today();
  const days=[];
  for(let i=0;i<7;i++){const d=addDays(ws,i),t=dayTargets(d);days.push({d:d,t:t,kcal:Math.round(t.kcal||((t.p||0)*4+(t.f||0)*9+(t.c||0)*4))})}
  let h='<div class="sectitle">Програма</div><div class="card pgcard">'+
    '<div class="pghead"><div><b>'+esc(DIET_KIND_N[ph.kind]||'')+'</b>'+
    '<span>'+(ph.start?fmtD(ph.start):esc(tr('початок не задано')))+(ph.weeks?' · '+ph.weeks+' '+esc(tr('тиж')):'')+'</span></div>'+
    (g.kcal>0?'<div class="pgavg"><b class="num">'+fmtNum(fnum(g.kcal))+'</b><span>'+esc(tr('ккал/день у середньому'))+'</span></div>':'')+'</div>';
  if(!(g.kcal>0))
    return h+'<p class="tiny muted" style="margin:12px 0 0">'+esc(nutT('food.stratNoWeek')+' '+nutT('food.stratLogIt')+' '+measureRuleText())+'</p>'+
      '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="phaseSheet()">Обрати ціль</button></div></div>';

  const flat=days.every(function(x){return x.t.kind==='flat'});
  const mx=Math.max(g.kcal,Math.max.apply(null,days.map(function(x){return x.kcal})))*1.06||1;
  const H=168, pct=function(k){return (k/mx*100).toFixed(2)};
  const sel=days.find(function(x){return x.d===PSEL})||days.find(function(x){return x.d===t0})||days[0];
  const wd=function(d,o){return new Date(d+'T00:00:00').toLocaleDateString(LOC(),o).replace(/\.$/,'')};

  h+='<div class="pgchart" style="height:'+H+'px">'+
    '<div class="pgline" style="bottom:'+pct(g.kcal)+'%"></div>';
  days.forEach(function(x){
    const t=x.t, on=x.d===sel.d, isT=t.kind==='train'||t.kind==='hard'||(t.kind==='deload'&&weekTrainPlan(ws)[x.d]);
    const seg=function(v,k,col){const e=(v||0)*k;return e>0?'<i style="flex:'+e+' 0 0;background:'+col+'"></i>':''};
    h+='<button class="pgcol'+(on?' on':'')+(x.d===t0?' today':'')+(x.d<t0?' past':'')+'" onclick="PSEL=\''+x.d+'\';render()" aria-label="'+esc(wd(x.d,{weekday:'long'}))+'">'+
      '<span class="pgk num">'+fmtNum(fnum(x.kcal))+'</span>'+
      '<span class="pgbar" style="height:'+pct(x.kcal)+'%">'+seg(t.p,4,'var(--mp)')+seg(t.f,9,'var(--mf)')+seg(t.c,4,'var(--mc)')+'</span>'+
      '</button>';
  });
  h+='</div><div class="pgdays">'+days.map(function(x){
    const isT=!!weekTrainPlan(ws)[x.d]&&!flat;
    return'<span class="'+(x.d===sel.d?'on':'')+(x.d===t0?' today':'')+'"><b>'+esc(wd(x.d,{weekday:'short'}))+'</b>'+
      '<em>'+(isT?icon('train',14):'')+'</em></span>';
  }).join('')+'</div>';

  /* the day underneath */
  const t=sel.t, d=sel.kcal-g.kcal, src=planSource(sel.d), isT=!!weekTrainPlan(ws)[sel.d];
  const kindN=flat?'':(t.kind==='deload'?'Делоад':(isT?'Тренування':'Відпочинок'));
  h+='<div class="pgday">'+
    '<div class="pgdh"><div><span class="pgdn">'+esc(wd(sel.d,{weekday:'long',day:'numeric',month:'long'}))+'</span>'+
      '<b class="num">'+fmtNum(fnum(sel.kcal))+'<small> '+esc(tr('ккал'))+'</small></b>'+
      (flat||!d?'':'<span class="pgdd '+(d>0?'up':'down')+'">'+(d>0?'+':'−')+fmtNum(fnum(Math.abs(d)))+' '+esc(tr('до середнього'))+'</span>')+'</div>'+
      (kindN?'<span class="pgkind'+(isT?' t':'')+'">'+(isT?icon('train',14):icon('sleep',14))+esc(tr(kindN))+'</span>':'')+'</div>';
  const tot=sel.kcal||1;
  [['p','Білок',4,'var(--mp)'],['f','Жири',9,'var(--mf)'],['c','Вуглеводи',4,'var(--mc)']].forEach(function(r){
    const v=t[r[0]]||0, e=v*r[2], sh=Math.round(e/tot*100), base=g[r[0]]||0, dv=v-base;
    h+='<div class="pgm"><span class="pgmd" style="background:'+r[3]+'"></span><span class="pgmn">'+esc(tr(r[1]))+'</span>'+
      '<span class="pgmb"><i style="width:'+sh+'%;background:'+r[3]+'"></i></span>'+
      '<b class="num">'+fmtNum(fnum(v))+'<small> '+esc(tr('г'))+'</small></b>'+
      /* grams against the average carry their unit: a bare "−39" in the share column read as −39 % (audit U9) */
      '<span class="pgms num">'+(dv&&!flat?esc(nutT('food.gDelta',{v:(dv>0?'+':'−')+fnum(Math.abs(dv))})):sh+'%')+'</span></div>';
  });
  if(!flat){
    if(src==='past'||src==='done')
      h+='<p class="tiny dim pgnote">'+esc(tr(src==='done'?'Тренування вже записане — день лишається тренувальним.':(isT?'Минулий день: тренування було.':'Минулий день: тренування не було.')))+'</p>';
    else
      h+='<div class="seg pgseg"><button aria-pressed="'+isT+'" onclick="planSet(\''+sel.d+'\',1)">'+icon('train',16)+esc(tr('Тренування'))+'</button>'+
        '<button aria-pressed="'+(!isT)+'" onclick="planSet(\''+sel.d+'\',0)">'+icon('sleep',16)+esc(tr('Відпочинок'))+'</button></div>'+
        '<p class="tiny dim pgnote">'+esc(tr(src==='set'?'Позначено вручну.':'Взято зі звички: дні, коли тренуєшся найчастіше.'))+
        (src==='set'?' <button class="linkbtn" onclick="planAuto(\''+sel.d+'\')">'+esc(tr('Повернути авто'))+'</button>':'')+'</p>';
  }
  h+='</div>';

  /* the week in one line */
  const nT=Object.keys(weekTrainPlan(ws)).filter(function(k){return weekTrainPlan(ws)[k]}).length;
  const wk=days.reduce(function(a,x){return a+x.kcal},0);
  h+='<div class="pgweek"><div><b class="num">'+fmtNum(fnum(wk))+'</b><span>'+esc(nutT('food.pgKcalWeek'))+'</span></div>'+
    '<div><b class="num">'+(flat?'—':nT)+'</b><span>'+esc(flat?nutT('food.pgTrainDaysNone'):nutT('food.pgTrainDays'))+'</span></div>'+
    '<div><b class="num">'+fmtNum(fnum(g.p))+'</b><span>'+esc(nutT('food.pgProtDaily'))+'</span></div></div>';
  /* "The week adds up the same" only when it does: a deload trims each day's
     carbohydrate (DELOAD_CARB) and a cut's floor can lift a day, so the week
     is said against seven days of the daily goal when it differs (audit N18). */
  const dWk=Math.round(wk-7*(+g.kcal||0)), dl=typeof weekDeload==='function'&&weekDeload(ws);
  h+='<p class="tiny dim" style="margin:10px 0 0">'+esc(flat?nutT('food.pgFlat')
      : Math.abs(dWk)<10?nutT('food.pgCycle')
      : nutT(dl?'food.pgCycleDeload':'food.pgCycleFloor',{n:fmtNum(Math.abs(dWk)),sign:dWk>0?'+':'−'}))+'</p>';
  /* Кнопка дії. Поки програми немає, складання з нуля — головне, що тут
     можна зробити. Щойно вона є, «Нова програма» головною бути перестає:
     найпомітніша кнопка на екрані, яка пропонує створити те, що вже
     створено, читається як «нічого не збереглося», і людина починає
     сумніватися, чи застосунок узагалі щось памʼятає. Тоді головне — чек-ін,
     а складання з нуля стає тим, чим воно є: рідкісною дією, яка стирає
     поточну програму. */
  /* curPhase() never comes back empty — it makes a default one when the goal
     changes — so its existence proves nothing. A phase the person actually
     started carries the day they started it; the auto-made one carries null.
     That is the honest test for "is there a program here". */
  const cph=curPhase(), got=!!(cph&&cph.start);
  if(!got){
    h+='<button class="btn block primary" style="margin-top:14px" onclick="wizStart()">Скласти програму</button>'+
       '<div class="row" style="margin-top:8px">'+
       '<button class="btn grow" onclick="phaseSheet()">Змінити ціль</button>'+
       '<button class="btn grow" onclick="checkInSheet()">Чек-ін</button></div>';
  }else{
    h+='<button class="btn block primary" style="margin-top:14px" onclick="checkInSheet()">Чек-ін</button>'+
       '<div class="row" style="margin-top:8px">'+
       '<button class="btn grow" onclick="phaseSheet()">Змінити ціль</button>'+
       '<button class="btn grow ghost" onclick="wizRestartAsk()">Почати заново</button></div>';
  }
  return h+'</div>';
}
function planSet(d,v){setPlanDay(d,!!v);save();render()}
function planAuto(d){clearPlanDay(d);save();render()}

/* Складання з нуля поверх наявної програми. Питається, бо це не те саме, що
   «змінити ціль»: майстер перезадає фазу, темп і цілі, а поточна програма з
   її тижнями зникає. Дія, яку легко натиснути випадково, і важко відкотити. */
function wizRestartAsk(){
  const ph=curPhase();
  if(!ph)return wizStart();
  confirmSheet('Почати програму заново?',
    'Поточна програма — '+(DIET_KIND_N[ph.kind]||ph.kind)+' від '+fmtD(ph.start)+' — буде замінена. Записана їжа, вага й тренування лишаться.',
    'Почати заново',function(){closeSheet();wizStart()});
}

/* ---------- shortcuts ----------
   The things done on this tab, one tap away at the top instead of at the
   end of a long read: the weekly check-in, logging the cycle, changing the
   goal, setting targets by hand. */
function stratShortcuts(){
  /* Each tile draws its own state instead of carrying a generic glyph: the
     week to the check-in as seven days, the cycle as a ring, the goal as
     the rate it moves weight at, the targets as the day's macro split. */
  const tiles=[];
  { // check-in: the seven days since the last one
    const last=foodState().lastCheckIn, since=last?Math.min(7,dayGap(last,today())):7, due=checkInDue();
    let d='';for(let i=0;i<7;i++)d+='<i class="'+(i<since?'f':'')+'"></i>';
    tiles.push(['Чек-ін',due?(last?'Час для чек-іну':'Перший чек-ін'):tr('Через')+' '+(7-since)+' '+plural3(7-since,'день','дні','днів'),
      /* The seven bars are the days since the last check-in; the count beside
         them says so in figures (audit D8: the bars had no caption). */
      '<span class="vis vweek'+(due?' due':'')+'" aria-hidden="true">'+d+'<b class="num">'+since+'/7</b></span>','checkInSheet()',due]);
  }
  if(typeof hasCycle==='function'&&hasCycle()){ // cycle: a ring, today marked
    const d=typeof cycleDay==='function'?cycleDay():null, lens=typeof cycleLens==='function'?cycleLens():[];
    const avg=lens.length?Math.round(lens.reduce((a,x)=>a+x.n,0)/lens.length):28, R=17, C=2*Math.PI*R, f=d?Math.min(1,d/avg):0;
    tiles.push(['Цикл',d?tr('День')+' '+d+' '+tr('з')+' ~'+avg:'Записати перший день',
      '<span class="vis vcyc"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="'+R+'" class="t"/>'+
      (d?'<circle cx="22" cy="22" r="'+R+'" class="a" style="stroke-dasharray:'+(C*f).toFixed(1)+' '+C.toFixed(1)+'"/>':'')+
      '</svg><b class="num">'+(d||'—')+'</b></span>','cycleSheet()']);
  }
  { // goal: the weekly rate, with its direction
    const ph=curPhase(), pre=dietPreset(ph.kind,ph.preset), sign=dietSign(ph.kind);
    const ar=sign>0?'trendUp':sign<0?'trendDown':'minus';
    /* The rate is per week: said under the figure, where it has room on an SE
       (audit D8 — "+0.18%" alone did not say over what). */
    tiles.push(['Ціль',(DIET_KIND_N[ph.kind]||'')+(sign?' · '+tr('% ваги на тиждень'):''),
      '<span class="vis vgoal">'+icon(ar,22,0,true)+'<b class="num">'+(sign?(sign>0?'+':'−')+fmtNum(Math.round(pre.pct*100)/100)+'%':'±0')+'</b></span>','phaseSheet()']);
  }
  { // today: the program's target for this very day
    const g=dayTargets(today()), P=(g.p||0)*4, F=(g.f||0)*9, Cc=(g.c||0)*4, T=P+F+Cc;
    const seg=T?'<i style="flex:'+P+';background:var(--mp)"></i><i style="flex:'+F+';background:var(--mf)"></i><i style="flex:'+Cc+';background:var(--mc)"></i>'
      :'<i style="flex:1;background:var(--zone-0)"></i>';
    tiles.push(['Сьогодні',g.kcal>0?fmtNum(fnum(g.kcal))+' '+tr('ккал'):'Цілей ще немає',
      '<span class="vis vmac"><span class="bar">'+seg+'</span></span>','todaySheet()']);
  }
  return'<div class="stsc">'+tiles.map(([t,sub,vis,fn,hot])=>'<button class="stsct'+(hot?' hot':'')+'" onclick="'+fn+'">'+vis+
    '<b>'+esc(tr(t))+'</b><span>'+esc(tr(sub))+'</span></button>').join('')+'</div>';
}

/* ---------- daily targets ----------
   Where the day's numbers are set, the way MacroFactor keeps them under
   Strategy rather than on the food log: the log is for eating, this is for
   deciding. The model's figures by default; a hand-set line overrides them
   until the next check-in offers its own. */
/* Each number says where it came from, on the number itself. "Set by hand"
   was one sentence under four figures and it could not say WHICH — on the
   shared style two of them are his and two are the engine's, and the
   sentence claimed all four either way. A mark per figure can be read
   without reading, which is what was asked for. */
/* Today, from the program: what to eat today and why it is that number —
   not a form. Setting targets by hand is a rare override and sits under it. */
function todaySheet(){
  const t=dayTargets(today()), g=foodState().goals, ph=curPhase(), src=goalSource();
  if(!(g.kcal>0))return goalsSheet();
  const isT=t.kind==='train'||t.kind==='hard', d=Math.round(t.kcal-g.kcal);
  const why=t.kind==='flat'?'Однаково щодня.':(isT?'День тренування: вуглеводи перенесено сюди з днів відпочинку.':(t.kind==='deload'?'Делоад: трохи менше палива.':'День відпочинку: частина вуглеводів переїхала на тренувальні дні.'));
  const from=goalsEstimated()?nutT('food.srcEst')+' '+measureRuleText():
    (src.kcal==='you'?nutT('food.srcYou'):'Виміряно на чек-іні з твоєї їжі й ваги.');
  sheet('<h3>'+esc(tr('Сьогодні'))+'</h3>'+
    '<div class="tdhead"><div><b class="num">'+fmtNum(fnum(t.kcal))+'<small> '+esc(tr('ккал'))+'</small></b>'+
      (d&&t.kind!=='flat'?'<span>'+(d>0?'+':'−')+fmtNum(fnum(Math.abs(d)))+' '+esc(tr('до середнього'))+' '+fmtNum(fnum(g.kcal))+'</span>':'')+'</div>'+
      (t.kind!=='flat'?'<span class="pgkind'+(isT?' t':'')+'">'+(isT?icon('train',14):icon('sleep',14))+esc(tr(isT?'Тренування':(t.kind==='deload'?'Делоад':'Відпочинок')))+'</span>':'')+'</div>'+
    '<div class="tdmac">'+[['p','Білок','var(--mp)'],['f','Жири','var(--mf)'],['c','Вуглеводи','var(--mc)']].map(r=>
      '<div><i style="background:'+r[2]+'"></i><b class="num">'+fmtNum(fnum(t[r[0]]))+'<small> '+esc(tr('г'))+'</small></b><span>'+esc(tr(r[1]))+'</span></div>').join('')+'</div>'+
    '<p class="sm" style="margin:14px 0 0;color:var(--fg-2)">'+esc(tr('З програми'))+' «'+esc(tr(DIET_KIND_N[ph.kind]||''))+'». '+esc(tr(why))+'</p>'+
    '<p class="tiny dim" style="margin:6px 0 0">'+esc(tr(from))+'</p>'+
    '<button class="btn block" style="margin-top:16px" onclick="closeSheet();stratGo(\'.pgcard\')">'+esc(tr('Увесь тиждень'))+'</button>'+
    '<button class="linkbtn" style="display:block;margin:14px auto 0" onclick="goalsSheet()">'+esc(tr('Задати цілі вручну'))+'</button>');
}
function stratGo(sel){const e=$(sel);if(e)window.scrollTo({top:e.getBoundingClientRect().top+scrollY-80,behavior:'smooth'})}
const SRC_MARK={
  you:{t:'Твоє',cls:'you'},
  measured:{t:'Виміряно',cls:'meas'},
  estimate:{t:'Оцінка',cls:'est'}
};
function stratTargets(){
  const g=foodState().goals, has=g.kcal>0;
  const src=goalSource();
  const cell=function(v,u,l,c,k){
    const m=SRC_MARK[src[k]]||SRC_MARK.estimate;
    return'<div class="sttc"><i style="background:'+c+'"></i>'+
      '<b class="num">'+(v>0?fmtNum(fnum(v))+'<small>'+u+'</small>':'—')+'</b>'+
      '<span>'+esc(tr(l))+'</span>'+
      (has?'<span class="srcm '+m.cls+'">'+esc(tr(m.t))+'</span>':'')+'</div>';
  };
  let h='<div class="sectitle">'+esc(tr('Цілі на день'))+'</div><div class="card">'+
    '<div class="sttg">'+cell(g.kcal,' '+tr('ккал'),'Калорії','var(--fg)','kcal')+
      cell(g.p,' '+tr('г'),'Білок','var(--mp)','p')+
      cell(g.f,' '+tr('г'),'Жири','var(--mf)','f')+
      cell(g.c,' '+tr('г'),'Вуглеводи','var(--mc)','c')+'</div>';
  if(!has)h+='<p class="tiny muted">'+esc(t('food.modelBelow'))+'</p>';
  else if(goalsEstimated())h+='<p class="tiny" style="margin:12px 0 0;color:var(--warn)">'+
    esc(tr('Поки що це оцінка, а не вимір. Записуй їжу й зважуйся — на чек-іні числа стануть твоїми власними.'))+'</p>';
  /* The gap between the plan and the week that actually happened. It is the
     only line here that pushes, and it stays quiet when there is nothing to
     push about. */
  const push=(typeof realPush==='function')?realPush(7):null;
  if(push)h+='<div class="pushrow '+(push.k==='ok'?'ok':'warn')+'">'+
    '<b class="sm">'+esc(push.t)+'</b>'+
    '<div class="tiny" style="margin-top:3px">'+esc(push.d)+'</div></div>';
  h+='<div class="row" style="margin-top:12px"><button class="btn grow" onclick="protSheet()">'+
    /* the ratio in force — target ÷ trend weight — not the level's floor (audit N6) */
    esc(tr('Білок'))+' · '+fmtFix(protInForce()||protPerKg(curPhase().kind),1)+' '+esc(tr('г/кг'))+'</button>'+
    '<button class="btn grow ghost" onclick="goalsSheet()">'+esc(tr('Вручну'))+'</button></div>';
  return h+'</div>';
}
/* The lifter's own choice of protein, with what each one actually buys. */
function protSheet(){
  const cur=protLevel(), kind=curPhase().kind;
  sheet('<h3>'+esc(tr('Скільки білка'))+'</h3>'+
    '<p class="tiny muted" style="margin:-10px 0 14px">'+esc(tr('Усі три — на тих самих даних. Вище за «ідеально» більше мʼязів не буде; буде менше місця для вуглеводів.'))+'</p>'+
    '<div class="stack" style="gap:8px">'+PROT_LEVELS.map(function(l){
      const g=dietKind(kind)==='cut'?l.cut:l.bw;
      return'<button class="choice" role="radio" aria-checked="'+(cur===l.id)+'" onclick="protPickS(\''+l.id+'\')">'+
        '<span class="dot"></span><span class="grow"><b>'+esc(t(l.n))+' · '+fmtFix(g,1)+' '+esc(tr('г/кг'))+'</b>'+
        '<span class="tiny dim" style="display:block;margin-top:3px">'+esc(t(l.d))+'</span></span></button>';
    }).join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">'+esc(tr('Готово'))+'</button>');
}
function protPickS(v){setProtLevel(v);protSheet();render()}

/* ---------- the goal ---------- */
function stratGoal(){
  const ph=curPhase(), w=trendAt(trendSeries(30),today());
  const pre=dietPreset(ph.kind,ph.preset);
  const sign=dietSign(ph.kind);
  const kg=w&&sign?(sign*pre.pct/100*w):null;
  /* Gaining or losing with no weigh-in in the last 30 days: the rate as a share
     of weight is known, its kilograms are not. "±0" there was a number nobody
     measured; it is "—" with the reason and the way to fix it. At maintenance
     the target really is ±0. */
  const unknown=!!sign&&!w;
  let h='<div class="sectitle">Ціль</div><div class="card"><div class="g3">'+
    '<div><b class="num">'+(w?fmtNum(fnum(w,1)):'—')+'</b><span>кг зараз</span></div>'+
    '<div><b class="num">'+(unknown?'—':kg==null?'±0':sgn(kg,2))+'</b><span>кг на тиждень</span></div>'+
    '<div><b class="num">'+(sign?sgn(sign*pre.pct,2)+'%':'±'+fmtNum(DIET.MAINT_BAND)+'%')+'</b><span>ваги на тиждень</span></div>'+
    '</div>';
  if(unknown)h+='<div class="stratnow"><p class="tiny muted">'+esc(t('food.stratNoWeight'))+'</p>'+
    '<button class="btn" onclick="go(\'body\')">'+esc(t('food.stratLogWeight'))+'</button></div>';
  /* Where the rate came from, and what it is a share of. */
  h+='<p class="tiny muted" style="margin:12px 0 0">'+esc(pre.n)+' — '+esc(ratePct(ph.kind,pre))+
    '. Темп задано часткою ваги, а не кілограмами: кілограми тут — це та частка від сьогоднішньої ваги за трендом.</p>';
  if(ph.weeks&&ph.start){
    const wk=phaseWeek(ph);
    h+='<div class="mtrack" style="margin-top:12px"><div class="mfill" style="width:'+
      Math.min(100,(wk||0)/ph.weeks*100)+'%;background:var(--hi)"></div></div>'+
      '<div class="tiny dim" style="margin-top:6px">Тиждень '+fmtNum(fnum(wk||0))+' з '+fmtNum(fnum(ph.weeks))+'</div>';
  }
  return h+'</div>';
}

/* ---------- explanations behind a tap ----------
   The reasoning stays, but out of the way: a tile shows the number, the
   sheet behind it says where it came from. A screen of paragraphs reads as
   complicated even when every sentence is right. */
let SXI=[];
function sx(title,value,body,src,extra){SXI.push({title:title,value:value,body:body,src:src,extra:extra||''});return SXI.length-1}
function stratInfo(i){
  const x=SXI[i]; if(!x)return;
  sheet('<h3>'+esc(tr(x.title))+'</h3>'+
    (x.value?'<div class="sxval num">'+esc(x.value)+'</div>':'')+
    (x.body?'<p class="sm" style="margin:10px 0 0;color:var(--fg-2)">'+esc(tr(x.body))+'</p>':'')+
    (x.src?'<p class="tiny dim" style="margin:10px 0 0">'+esc(x.src)+'</p>':'')+x.extra);
}

/* ---------- how the program was designed ----------
   The numbered reasoning, the way the reference lays it out: the measured
   expenditure, then the average target that the rate implies, then each
   macro. The text is the engine's own — checkIn() already builds the
   arithmetic and the source for every line, and this screen prints it
   instead of leaving it inside a sheet nobody opens. */
function stratStep(n,title,value,body,src){
  return'<div class="step"><span class="sn">'+n+'</span><div class="sbody">'+
    '<b class="sm">'+esc(title)+'</b>'+
    (value?'<div class="num" style="color:var(--hi);margin-top:2px">'+esc(value)+'</div>':'')+
    (body?'<p class="tiny muted" style="margin:6px 0 0">'+esc(body)+'</p>':'')+
    (src?'<div class="tiny dim" style="margin-top:4px">'+esc(src)+'</div>':'')+
    '</div></div>';
}
function stratDesign(){
  const f=foodState(), plan=f.plan, g=f.goals, c=checkIn();
  let h='<div class="sectitle">Як складено програму</div>';
  if(!(g.kcal>0)&&!plan)
    return h+'<div class="card"><p class="tiny muted" style="margin:0">Поки нема чого пояснювати: цілей ще немає. Вони зʼявляться з першим виміром витрат.</p></div>';
  const meas=plan&&plan.tdee>0?Math.round(plan.tdee):(c?c.measured.tdee:null);
  const est=!meas&&f.estTdee>0?f.estTdee:null, tdee=meas||est;
  const ph=curPhase();
  const i1=sx(meas?'Виміряні витрати':'Витрати — оцінка',tdee?fmtNum(fnum(tdee))+' ккал':'—',
    meas?'Пораховано з того, скільки ти зʼїв і як за цей час рухалася вага за трендом. Це вимір, а не формула: жодна формула не знає твого NEAT.'
        :(est?t('food.whyEstTdee')+' '+measureRuleText()
             :t('food.notMeasured')+' '+measureRuleText()),
    /* the window the figure shown was measured over: the plan's own (stored when
       it was accepted), or this check-in's when the figure is the check-in's;
       with neither, no window is claimed — not a made-up 14 (audit N3) */
    (function(){const n=plan&&plan.tdee>0?plan.days:(c?c.measured.days:0);return meas&&n>0?t('food.overDays',{n:n}):''})());
  const i2=sx('Середня ціль',g.kcal>0?fmtNum(fnum(g.kcal))+' ккал':'—',
    g.kcal>0?'Витрати мінус (або плюс) твій темп: '+ratePct(ph.kind,dietPreset(ph.kind,ph.preset))+'.':'','');
  let mx='';
  if(c&&c.macros&&c.macros.why){
    const y=c.macros.why;
    [['Білок',y.p,c.p+' г'],['Жири',y.f,c.f+' г'],['Вуглеводи',y.c,c.c+' г']].forEach(function(r){
      if(!r[1])return;
      mx+='<div class="sxrow"><b>'+esc(tr(r[0]))+' · '+esc(r[2])+'</b><p>'+esc(r[1].text&&r[1].text[0]?r[1].text[0]:'')+'</p>'+
        '<span>'+esc((r[1].calc||'')+(r[1].src&&r[1].src.length?' · '+r[1].src.map(function(k){return DIET_SRC[k]||''}).join(' · '):''))+'</span></div>';
    });
  }
  const i3=sx('Макроси',g.p?fmtNum(fnum(g.p))+' Б · '+fmtNum(fnum(g.f))+' Ж · '+fmtNum(fnum(g.c))+' В':'—',
    mx?'':'Білок від безжирової маси, жири часткою калорій, решта — вуглеводи. Повний розрахунок із джерелами показує чек-ін.','',mx);
  const tile=function(i,lab,val,sub){return'<button class="sxtile" onclick="stratInfo('+i+')"><span>'+esc(tr(lab))+'</span><b class="num">'+val+'</b><em>'+esc(tr(sub))+'</em></button>'};
  h+='<div class="sxflow">'+
    tile(i1,'Витрати',tdee?fmtNum(fnum(tdee)):'—',meas?'ккал · вимір':(est?'ккал · оцінка':'ще не виміряно'))+
    '<i>'+icon('fwd',14)+'</i>'+
    tile(i2,'Ціль',g.kcal>0?fmtNum(fnum(g.kcal)):'—','ккал · з темпом')+
    '<i>'+icon('fwd',14)+'</i>'+
    tile(i3,'Макроси',g.p?fmtNum(fnum(g.p))+'<small>Б</small>':'—',g.p?fmtNum(fnum(g.f))+' Ж · '+fmtNum(fnum(g.c))+' В':'')+
    '</div>';
  return h;
}

/* ---------- what feeds the model ----------
   One sentence on where the targets stand and what is left to do, the
   model's readiness as a bar, then each source as a row: how far it is to
   what the model needs, what it gives the model, and the one action that
   moves it. Sources already in place fold away under "Ready: …".
   The food and weigh-in thresholds are the engine's own (modelReadiness →
   measureNeeds in domain/nutrition.js); the old tiles had their own
   (10 of 14 days, 4 weigh-ins) that matched nothing the model checked.
   The first times, four cards explain the model; "Got it" keeps them away
   (ST.food.modelIntro, a value that syncs), and the (i) brings them back. */
let STRAT_INTRO=false;
function stratIntroToggle(){STRAT_INTRO=!STRAT_INTRO;render()}
function stratIntroDone(){ST.food.modelIntro=true;STRAT_INTRO=false;save();render()}
function stratIntro(){
  const kcal=Math.round(80*0.005*KCAL_PER_KG/7/10)*10;
  const cards=[[t('food.mi1T'),t('food.mi1')],[t('food.mi2T'),t('food.mi2')],
    [t('food.mi3T'),t('food.mi3',{kcal:kcal})],[t('food.mi4T'),t('food.mi4')]];
  return'<div class="hstrip mintro">'+cards.map(function(c,i){
    return'<div class="mcard"><span class="mstep num">'+(i+1)+' / 4</span><b>'+esc(c[0])+'</b>'+
      '<p>'+esc(c[1])+'</p>'+
      (i===3?uiBtn(t('food.modelGotIt'),'stratIntroDone()','primary'):'')+'</div>';
  }).join('')+'</div>';
}
function stratSrc(o){
  const pct=o.need>0?Math.min(100,Math.round(o.have/o.need*100)):(o.done?100:0);
  return'<div class="mrow'+(o.done?' done':'')+'"><div class="mrowh">'+(o.done?'<span class="mtick">'+icon('check',14)+'</span>':'')+
    '<b>'+esc(t(o.title))+'</b><span class="num">'+esc(o.val)+'</span></div>'+
    (o.need>0?'<div class="mbar" role="progressbar" aria-valuenow="'+o.have+'" aria-valuemax="'+o.need+'"><i style="width:'+pct+'%"></i></div>':'')+
    '<p>'+esc(o.why)+'</p>'+(o.go&&!o.done?uiBtn(t(o.goT),o.go):'')+'</div>';
}
function stratInputs(){
  const r=modelReadiness(), n=r.n, f=foodState(), plan=f.plan;
  const measured=!goalsEstimated()&&f.goals&&f.goals.kcal>0&&plan&&plan.tdee>0;
  /* the sentence on top */
  let line;
  if(measured)line=t('food.modelMeasured',{kcal:fmtNum(fnum(Math.round(plan.tdee)))});
  else if(r.ok)line=t('food.modelCheckin');
  else{
    const fl=r.food.left, wl=r.weigh.left;
    const what=fl&&wl?t('food.modelAnd',{a:t('food.modelMoreFood',{n:fl}),b:t('food.modelMoreWLc',{n:wl})})
      :(fl?t('food.modelMoreFood',{n:fl}):t('food.modelMoreW',{n:wl}));
    line=t('food.modelLeft',{what:what});
  }
  /* the sources */
  const src=[];
  src.push({title:'food.mFood',have:r.food.have,need:r.food.need,done:r.food.done,
    val:t('food.mFoodVal',{have:r.food.have,n:r.food.need}),why:t('food.mFoodWhy',{days:n.days}),go:'TAB=\'food\';NAV=[];render();addFoodSheet()',goT:'food.mFoodGo'});
  src.push({title:'food.mWeigh',have:r.weigh.have,need:r.weigh.need,done:r.weigh.done,
    val:t('food.mWeighVal',{have:r.weigh.have,need:r.weigh.need}),why:t('food.mWeighWhy',{per:n.needWeigh,days:n.days}),go:'bwSheet()',goT:'food.mWeighGo'});
  const plannedDays=dayTrainDays().length, done=weekSessions(weekStart(today())).length;
  if(plannedDays)src.push({title:'food.mTrain',have:Math.min(done,plannedDays),need:plannedDays,done:done>=plannedDays,
    val:t('food.mTrainVal',{have:done,n:plannedDays}),why:t('food.mTrainWhy'),go:'TAB=\'train\';NAV=[];render()',goT:'food.mTrainGo'});
  /* msRows is newest first; this read ms[length-1] and called the oldest
     check-in the last one. */
  const ms=msRows(), last=ms.length?ms[0]:null, every=(ST.settings.msEvery===2?2:1)*7;
  const fresh=!!last&&dayGap(last.date,today())<=every;
  src.push({title:'food.mTape',have:fresh?1:0,need:0,done:fresh,
    val:last?t('food.mTapeVal',{date:fmtD(last.date)}):t('food.mTapeNone'),why:t('food.mTapeWhy'),go:'msSheet()',goT:'food.mTapeGo'});
  if(typeof privDay==='function'&&asksWellbeing()){
    let k=0;for(let i=0;i<7;i++){const d=privDay(addDays(today(),-i));if(d&&typeof d.sleep==='number')k++}
    src.push({title:'food.mFeel',have:Math.min(k,4),need:4,done:k>=4,val:t('food.mFeelVal',{have:k,n:7}),why:t('food.mFeelWhy'),go:'feelSheet()',goT:'food.mFeelGo'});
  }
  const todo=src.filter(function(x){return !x.done}), ready=src.filter(function(x){return x.done});
  const intro=!measured&&(!f.modelIntro||STRAT_INTRO)||STRAT_INTRO;
  let h='<div class="sectitle mhead"><span>'+esc(t('food.modelTitle'))+'</span>'+
    '<button type="button" class="k-btn ghost micon" aria-label="'+esc(t('food.modelInfo'))+'" aria-pressed="'+intro+'" onclick="stratIntroToggle()">'+uiInfoGlyph()+'</button></div>';
  h+='<div class="mwrap">'+(intro?stratIntro():'');
  h+='<div class="card mcardm"><p class="mline">'+esc(line)+'</p>'+
    (measured?'':'<div class="mready"><div class="mbar big"><i style="width:'+r.pct+'%"></i></div><span class="tiny dim">'+esc(t('food.modelPct',{pct:r.pct}))+'</span></div>')+
    todo.map(stratSrc).join('')+
    (ready.length?'<details class="mdone"><summary>'+esc(t('food.modelDone',{list:ready.map(function(x){return t(x.title)}).join(', ')}))+'</summary>'+
      '<div class="mdoneb">'+ready.map(stratSrc).join('')+'</div></details>':'')+
    (!measured&&!r.ok?'<p class="tiny muted">'+esc(tr('Швидше: перенеси історію з MacroFactor чи Garmin у «Більше → Імпорт і дані» — тоді цілі будуть одразу. Або задай їх вручну.'))+'</p>':'')+
    '</div></div>';
  return h;
}

/* ---------- what has actually changed ----------
   Every check-in the engine has written, newest first, with what moved. A
   plan that never changes is not learning; this is the record that it did. */
function stratCheckins(){
  const hist=(foodState().checkins||[]).filter(function(x){return x.kcal>0});
  let h='<div class="sectitle">'+esc(t('food.ckTitle'))+'</div>';
  if(!hist.length)
    return h+'<div class="card"><p class="tiny muted" style="margin:0">'+esc(t('food.ckNone')+' '+measureRuleText())+'</p></div>';
  h+='<div class="card stack">';
  hist.slice(0,12).forEach(function(x,i){
    if(i===3)h+='<details class="ckmore"><summary>'+esc(t('food.ckEarlier',{n:Math.min(12,hist.length)-3}))+'</summary>';
    const prev=hist[i+1];
    const d=prev?x.kcal-prev.kcal:0;
    h+='<div class="lrow"><div class="grow"><b class="sm num">'+esc(t('food.kcalN',{n:fmtNum(fnum(x.kcal))}))+'</b>'+
      '<div class="tiny dim">'+fmtD(x.date)+(x.tdee?' · '+esc(t('food.ckTdee',{n:fmtNum(fnum(x.tdee))})):'')+'</div>'+
      (x.why?'<div class="tiny muted" style="margin-top:3px">'+esc(CK_WHY[x.why]?t(CK_WHY[x.why]):x.why)+'</div>':'')+
      '</div>'+(prev?'<b class="num tiny" style="color:'+(d?(d>0?'var(--warn)':'var(--hi)'):'var(--fg-3)')+'">'+
        (d?sgn(d):esc(t('food.ckSame')))+'</b>':'<span class="pill">'+esc(t('food.ckFirst'))+'</span>')+'</div>';
  });
  if(Math.min(12,hist.length)>3)h+='</details>';
  return h+'</div>';
}
/* The engine's own reasons, in words: keys (a reason with no key — 'manual'
   and 'prot' had none — used to print its bare code). */
const CK_WHY={estimate:'food.ckWhyEstimate',first:'food.ckWhyFirst',phase:'food.ckWhyPhase',believed:'food.ckWhyBelieved',
  part:'food.ckWhyPart',cap:'food.ckWhyCap',held:'food.ckWhyHeld',stale:'food.ckWhyStale',settling:'food.ckWhySettling',
  manual:'food.ckWhyManual',prot:'food.ckWhyProt'};

/* Today's sleep and how the day feels, answered from the model card — the
   same four questions as after a workout (wellBlock in screen-finish.js), so
   a rest day can be answered too. The taps redraw this sheet, not the page
   under it; "don't ask" closes it, and the row leaves the card with it. */
function feelSheet(){
  if(!asksWellbeing()){closeSheet();render();return}
  sheet('<div class="wellsh">'+wellBlock(today(),{set:'feelSet',off:'feelOff'})+'</div>');
}
function feelSet(d,k,v){wellSet(d,k,v);feelSheet()}
function feelOff(){setAskWellbeing(false);closeSheet();render()}
