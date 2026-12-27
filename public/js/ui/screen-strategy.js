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
  h+=weekAnCard();   // the week's analysis first (Ivan, 22 Dec)
  h+=stratShortcuts();
  h+=stratProgram();
  h+=yearRow();          // the plan for the year (ui/screen-year.js; Ivan, 25 Dec)
  h+=stratTargets();
  h+=stratGoal();
  h+=stratDesign();
  h+=stratInputs();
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
    return h+'<p class="tiny muted" style="margin:12px 0 0">'+esc(nutT('food.stratNoWeek')+' '+nutT('food.stratLogIt')+' '+measureRuleText())+'</p></div>';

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
  /* What can be done with the programme itself, and nothing the screen already offers above: the week's analysis is
     the card at the top and the goal is its tile (Ivan, 23 Dec: «нічого зайвого бути не має. Дублікатів також»).
     With no programme yet, making one is the main thing here. Once there is one, starting over is a rare step that
     replaces it, so it is the quiet button: a loud «new programme» beside a programme that exists read as
     «nothing was saved». */
  /* curPhase() never comes back empty — it makes a default one when the goal
     changes — so its existence proves nothing. A phase the person actually
     started carries the day they started it; the auto-made one carries null.
     That is the honest test for "is there a program here". */
  const cph=curPhase(), got=!!(cph&&cph.start);
  h+=got?'<button class="btn block ghost" style="margin-top:14px" onclick="wizRestartAsk()">'+esc(nutT('food.pgRestart'))+'</button>'
    :'<button class="btn block primary" style="margin-top:14px" onclick="wizStart()">'+esc(nutT('food.pgMake'))+'</button>';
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
   end of a long read: logging the cycle, changing the
   goal, setting targets by hand. */
function stratShortcuts(){
  /* Each tile draws its own state instead of carrying a generic glyph: the
     cycle as a ring, the goal as the rate it moves weight at, the targets as
     the day's macro split. */
  const tiles=[];
  if(typeof hasCycle==='function'&&hasCycle()){ // cycle: the day over its phase line
    /* The cycle zone's badge and its one length (the forecast's, cycModel):
       the ring broke Ivan's no-circles rule (14 Dec) and its "~43" was a
       plain mean of every gap, not the 41 the Cycle screen shows (cycle
       audit C8, C14; edited by the cycle owner on the coordinator's call). */
    const s=cyState(), on=s.kind==='day'||s.kind==='period';
    tiles.push([t('cycle.title'),on?t('cycle.dayOf',{n:s.day,m:Math.round(s.len)}):t('cycle.rowFirst'),
      '<span class="vis vcyc">'+(on?cyBadge(s):'<b class="num">—</b>')+'</span>','cycleSheet()',0,on?cyBadgeKey(s):'']);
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
  return'<div class="stsc">'+tiles.map(([t,sub,vis,fn,hot,key])=>'<button class="stsct'+(hot?' hot':'')+'" onclick="'+fn+'">'+vis+
    '<b>'+esc(tr(t))+'</b><span>'+esc(tr(sub))+'</span>'+(key||'')+'</button>').join('')+'</div>';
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
    (src.kcal==='you'?nutT('food.srcYou'):nutT('food.srcMeas'));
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
    esc(t('food.estYet'))+'</p>';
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
    mx?'':t('food.macHow'),'',mx);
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
   Every weekly analysis the engine has written, newest first, with what moved. A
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

/* ---------- Suggested changes, on Food (domain suggList, Ivan 21 Dec) ----------
   Variant A as Ivan chose it («A — на екрані Їжі»): on the check-in day, a
   head card and one card per change, each with what the days showed, the
   person's number against the suggested one, where it comes from (i), and
   Not now / Apply. An applied change says so and offers to take it back.
   Between check-ins, one line says when the next one is. Targets the app
   works out itself (auto) have the check-in instead, so nothing shows. */
function suggCard(d){
  if(d!==today())return'';
  return yearDueCard()+bridgeCard()+cutCards()+suggCardInner();
}
/* The limit of a cut (domain/nutrition.js cutRun): the week that was no cut, the last week before maintenance, and
   maintenance after it until a new cut may begin. */
function cutCards(){
  const day=x=>fmtDate(x,{day:'numeric',month:'long'}), max=cutCap(curPhase().preset);
  const note=(id,h,p)=>'<div class="card" id="'+id+'" style="margin-top:12px"><b class="sm">'+esc(h)+'</b><p class="tiny muted" style="margin:6px 0 0">'+esc(p)+'</p>';
  const r=cutRestNow(); if(r)return note('cutrest',t('food.ccRestT'),r.advised>r.from?t('food.ccRestP',{from:day(r.from),best:day(r.advised)}):t('food.ccRestTeen',{from:day(r.from)}))+'</div>';
  const ph=curPhase();
  if(cutMinor()&&ph.next&&dietKind(ph.next.kind)==='cut'&&ph.next.start<=today()&&teenCutWhy()==='weight')return note('cutweigh',t('food.tcWaitT'),t('food.tcWeight'))+'</div>';
  if(ph.kind==='maintain'&&ph.normal===true&&isDay(ph.start)&&dayGap(ph.start,today())<14)return note('cutnormal',t('food.tcDoneT'),t('food.tcDoneP'))+'</div>';
  const o=cutWeekOff(), c=cutCapNow(); let h='';
  if(o)h+=note('cutweek',t('food.cwT'),t('food.cwP',{intake:fnum(o.intake),tdee:fnum(o.tdee),max:max}))+
    (o.goal&&o.intake>o.goal?'<p class="tiny muted" style="margin:6px 0 0">'+esc(t('food.cwGoal',{goal:fnum(o.goal),d:fnum(o.intake-o.goal)}))+'</p>':'')+
    (o.add?'<p class="tiny muted" style="margin:6px 0 0">'+esc(t('food.cwNext'))+'</p>':'')+
    '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="cutWeekDo(false)">'+esc(t(o.add?'food.cwKeep':'food.cwOk'))+'</button>'+
    (o.add?'<button class="btn grow sm primary" onclick="cutWeekDo(true)">'+esc(t('food.cwAdd'))+'</button>':'')+'</div></div>';
  if(c&&c.said&&c.left<=1)h+=note('cutsoon',t('food.ccSoonT',{date:day(c.end)}),t('food.ccSoonP',{max:c.max,n:Math.round(cutRest()/7)}))+'</div>';
  return h;
}
function cutWeekDo(add){
  if(!cutWeekAnswer(add))return;
  render();if(add)toast(t('food.cwAdded',{n:curPhase().weeks}),{kind:'info'});
}
/* The maintenance bridge between two goals, every day it runs. */
function bridgeCard(){
  const b=bridgeNow(); if(!b)return'';
  const nx=gkName(b.next);
  return'<div class="card" id="suggbridge" style="margin-top:12px"><b class="sm">'+esc(t('food.brTitle',{i:b.week,n:b.weeks,next:nx}))+'</b>'+
    '<div class="tiny muted" style="margin-top:3px">'+esc(t('food.brSub',{last:fmtDate(b.last,{day:'numeric',month:'short'}),start:fmtDate(b.start,{day:'numeric',month:'short'}),next:nx}))+'</div></div>';
}
function suggCardInner(){
  const auto=dietStyle()==='auto';
  const list=suggList(), done=suggApplied();
  if(!suggRoundOpen()){
    if(auto)return'';                 // the app's own targets: the check-in card says when
    return'<div class="card" id="suggnext" style="margin-top:12px"><b class="sm">'+esc(t('food.suggNext',{date:fmtDate(suggNextDay(),{weekday:'short',day:'numeric',month:'short'})}))+'</b>'+
      '<div class="tiny muted" style="margin-top:3px">'+esc(t('food.suggNextP'))+'</div></div>';
  }
  if(!list.length&&!done.length)return'';
  let h='<div id="sugg"><div class="card" style="margin-top:12px;border-color:var(--hi)"><div class="spread"><div>'+
    '<b class="sm">'+esc(t('food.suggTitle',{day:fmtDate(today(),{weekday:'long'})}))+'</b>'+
    '<div class="tiny muted" style="margin-top:3px">'+esc(t(list.length?(auto?'food.suggSubAuto':'food.suggSub'):'food.suggSubNone',{n:list.length}))+'</div></div>'+
    (list.length?'<span class="pill acc">'+list.length+'</span>':'')+'</div></div>';
  done.forEach(function(a){h+=suggDoneCard(a)});
  list.forEach(function(s){h+=suggOne(s)});
  return h+'</div>';
}
function suggOne(s){
  let title, why=[], chL, ch, src, sub='';
  if(s.kind==='break'){
    return'<div class="card" id="sugg-break" style="margin-top:10px"><b class="sm">'+esc(t('food.dbT'))+'</b>'+
      '<p class="tiny muted" style="margin:6px 0 0">'+esc(t('food.dbWhy',{n:s.weeksIn}))+'</p>'+
      '<p class="tiny muted" style="margin:6px 0 0">'+esc(t('food.dbWhy2'))+'</p>'+
      '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--ctl)"><div class="tiny dim">'+esc(t('food.dbChL'))+'</div>'+
      '<b class="sm">'+esc(t('food.dbCh'))+'</b></div>'+
      '<p class="tiny dim" style="margin:8px 0 0">'+esc(t('food.suggGoalSrc'))+'</p>'+
      '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="suggNotNow(\'break\');render()">'+esc(t('food.suggNo'))+'</button>'+
      '<button class="btn grow sm primary" onclick="breakConfirm()">'+esc(t('food.dbOk'))+'</button></div></div>';
  }
  if(s.kind==='strength')return cutSlowCard(s);   // its card lives with its logic (ui/screen-learn.js)
  if(s.kind==='goal'){
    title=t('food.suggGoalT');
    why.push(t('food.suggGoalWhy',{w:fmtFix(s.w,1),gw:fmtFix(s.gw,1)}));
    why.push(t(s.from==='cut'?'food.suggGoalCut':'food.suggGoalBulk'));
    return'<div class="card" id="sugg-goal" style="margin-top:10px"><b class="sm">'+esc(title)+'</b>'+
      why.map(function(x){return'<p class="tiny muted" style="margin:6px 0 0">'+esc(x)+'</p>'}).join('')+
      '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--ctl)"><div class="tiny dim">'+esc(t('food.suggGoalChL'))+'</div>'+
      '<b class="sm">'+esc(t('food.gcArrow',{from:gkName(s.from),to:gkName(s.to)}))+'</b></div>'+
      '<p class="tiny dim" style="margin:8px 0 0">'+esc(t('food.suggGoalSrc'))+'</p>'+
      '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="suggNotNow(\'goal\');render()">'+esc(t('food.suggNo'))+'</button>'+
      '<button class="btn grow sm primary" onclick="goalConfirm(\''+s.to+'\')">'+esc(t('food.gcOk'))+'</button></div></div>';
  }
  if(s.kind==='kcal'){
    const r=s.review, pc=r.pace;
    title=t('food.suggKcalT');
    why.push(t('food.revPace',{got:sgn(pc.got,2),lo:sgn(pc.lo,2),hi:sgn(pc.hi,2)}));
    why.push(t('food.suggKcalWhy',{d:sgn(s.to-s.from,0),i:s.step,n:s.steps}));
    if(s.goalWeeks)why.push(t('food.suggGoalWk',{n:s.goalWeeks,gw:fmtFix(+ST.profile.goalW,1)}));
    if(r.lifts.down.length)why.push(t('food.revLifts',{n:r.lifts.down.length,names:r.lifts.down.slice(0,3).map(function(x){return exName(x.id)+' '+sgn(x.d,1)+'%'}).join(', ')}));
    why.push(t('food.suggBurn',{tdee:fnum(r.tdee)}));
    chL=t('food.suggYours');
    if(s.weeks>1){ch=t('food.suggKcalWk',{from:fnum(s.from),to:fnum(s.to)});sub=t('food.suggKcalRest',{full:fnum(s.full),n:s.weeks})}
    else ch=t('food.suggKcalCh',{from:fnum(s.from),to:fnum(s.to)});
    src=t('food.suggKcalSrc');
  }else{
    title=t('food.suggCarbT');
    why.push(t('food.suggCarbWhy',{n:s.days,c:fnum(s.c)}));
    why.push(t('food.suggCarbWhy2'));
    chL=t('food.suggCarbChL'); ch=t('food.suggCarbCh',{hi:fnum(s.hi),lo:fnum(s.lo)}); src=t('food.suggCarbSrc');
  }
  return'<div class="card" id="sugg-'+s.kind+'" style="margin-top:10px"><div class="spread"><b class="sm">'+esc(title)+'</b>'+
    uiInfo({label:t('food.suggInfoL'),onclick:"suggInfo('"+s.kind+"')"})+'</div>'+
    why.map(function(x){return'<p class="tiny muted" style="margin:6px 0 0">'+esc(x)+'</p>'}).join('')+
    '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--ctl)"><div class="tiny dim">'+esc(chL)+'</div><b class="sm num">'+esc(ch)+'</b>'+(sub?'<div class="tiny muted" style="margin-top:3px">'+esc(sub)+'</div>':'')+'</div>'+
    '<p class="tiny dim" style="margin:8px 0 0">'+esc(src)+'</p>'+
    '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="suggNotNow(\''+s.kind+'\');render()">'+esc(t('food.suggNo'))+'</button>'+
    '<button class="btn grow sm primary" onclick="fSuggApply(\''+s.kind+'\')">'+esc(t('food.suggApply'))+'</button></div></div>';
}
function suggDoneCard(a){
  const kc=a.kind==='kcal';
  return'<div class="card" id="suggdone-'+a.kind+'" style="margin-top:10px"><div class="coach ok"><b>'+
    esc(kc?t('food.suggKcalDone',{kcal:fnum(a.to)}):t('food.suggCarbDone'))+'</b>'+
    '<p>'+esc(t(kc?'food.suggKcalDoneP':'food.suggCarbDoneP'))+'</p></div>'+
    '<div class="row" style="margin-top:10px"><button class="btn grow sm" onclick="fSuggUndo(\''+a.kind+'\')">'+
    esc(kc?t('food.suggUndoKcal',{kcal:fnum(a.back)}):t('food.suggUndoCarb'))+'</button></div></div>';
}
function fSuggApply(kind){
  if(!suggApply(kind))return;
  haptic('ok');render();
  toast(kind==='kcal'?t('food.revApplied',{kcal:fnum(foodState().goals.kcal)}):t('food.suggCarbDone'),{kind:'info'});
}
function fSuggUndo(kind){
  if(!suggUndo(kind))return;
  render();toast(t('food.suggUndone'),{kind:'info'});
}
function suggInfo(kind){
  sheet('<h3>'+esc(t(kind==='kcal'?'food.suggKcalT':'food.suggCarbT'))+'</h3>'+
    '<p class="sm muted">'+esc(t(kind==='kcal'?'food.suggInfoKcal':'food.suggInfoCarb'))+'</p>'+
    (kind==='kcal'?'<p class="sm muted" style="margin-top:8px">'+esc(t('food.suggKcalCap'))+'</p>':'')+
    '<p class="tiny dim" style="margin-top:10px">'+esc(t(kind==='kcal'?'food.suggKcalSrc':'food.suggCarbSrc'))+'</p>');
}

/* ---------- the change of goal, confirmed (Ivan, 21 Dec) ----------
   «людина має бути свідомою, і розуміти, що вона її змінює». A popup with a
   choice and no typing: it names the goal now and the goal after, what the
   daily calories become, and nothing changes until "Change goal". From the
   Suggested changes card it switches the goal (switchGoal, which writes the
   phase journal). From a screen that saves the phase itself (the phase
   editor, the quick plan) `then` runs instead, once confirmed. */
/* The goal's name, lower case, for a sentence: «схуднення → підтримка». */
function gkName(k){return k==='cut'?t('food.gk_cut'):k==='bulk'?t('food.gk_bulk'):t('food.gk_maintain')}
let GOALCF=null;
function goalConfirm(kind,then,preset){
  if(ageCutAsk(kind,function(){goalConfirm(kind,then,preset)}))return;   // no deficit before the age is known
  const v=goalPreview(kind,preset);
  if(v.minor&&v.same&&!then)return teenCutSheet();
  if(v.same){if(then)then();return}
  const wait=v.to==='cut'?cutWait():null; if(wait)return cutWaitSheet(wait,preset);
  const br=bridgeOffer(v.from,v.to);
  GOALCF={kind:kind,then:then||null,preset:preset,bridge:br?br.rec:0};
  goalDraw();
}
/* A cut asked for at 16–17 where it is not open (domain/nutrition.js teenCutWhy): why, and what is missing. */
function teenCutSheet(){
  const w=teenCutWhy(), need=w==='height'||w==='weight';
  sheet('<h3 id="teencut">'+esc(t(need?'food.tcNeedT':'food.tcT'))+'</h3><p class="sm">'+esc(t(w==='height'?'food.tcHeight':w==='weight'?'food.tcWeight':'food.tcNormal'))+'</p>'+
    '<div class="row" style="margin-top:16px"><button class="btn grow primary" onclick="closeSheet()">'+esc(t('food.cwOk'))+'</button></div>');
}
/* A new cut asked for too soon after one that reached its limit: it can be planned for its first free day. */
let CUTWAIT=null;
function cutWaitSheet(from,preset){
  CUTWAIT={from:from,preset:preset};
  sheet('<h3 id="cutwait">'+esc(t('food.ccWaitT',{from:fmtDate(from,{day:'numeric',month:'long'})}))+'</h3><p class="sm">'+esc(t('food.ccWaitP',{n:Math.round(cutRest()/7)}))+'</p>'+
    '<div class="row" style="margin-top:16px"><button class="btn grow" onclick="closeSheet()">'+esc(t('food.gcCancel'))+'</button>'+
    '<button class="btn grow primary" onclick="cutWaitDo()">'+esc(t('food.ccWaitOk'))+'</button></div>');
}
function cutWaitDo(){
  const c=CUTWAIT; CUTWAIT=null; closeSheet(); if(!c)return;
  const n=planPhase({kind:'cut',preset:c.preset,start:c.from}); if(!n)return;
  if(NAV.length&&NAV[NAV.length-1].screen==='phase')back();      // the phase editor asked: it closes as its Save would
  render();toast(t('food.phPlanned',{kind:tr(DIET_KIND_N.cut),date:fmtDate(n.start,{day:'numeric',month:'long'})}),{kind:'info'});
}
function goalPick(w){if(!GOALCF)return;GOALCF.bridge=+w||0;goalDraw()}
function goalDraw(){
  const c=GOALCF, v=goalPreview(c.kind,c.preset), br=bridgeOffer(v.from,v.to);
  const fromN=gkName(v.from), toN=gkName(v.to), a=fnum(v.kcalFrom||0);
  const day=x=>fmtDate(x,{day:'numeric',month:'short'});
  let kc='', stepped=false;
  if(v.mine)kc=t('food.gcMine',{a:a});
  else if(br&&c.bridge){
    const m=goalPreview('maintain');
    kc=t('food.gcKcalBr',{a:a,s:fnum(m.kcalStep||m.kcalTo||0),m:fnum(m.kcalTo||0),b:fnum(v.kcalTo||0),to:toN});
    stepped=true;
  }
  else if(v.weeks>1){kc=t('food.gcKcalStep',{a:a,s:fnum(v.kcalStep),b:fnum(v.kcalTo),n:v.weeks});stepped=true}
  else if(v.kcalTo&&v.kcalFrom&&v.kcalTo!==v.kcalFrom)kc=t('food.gcKcal',{a:a,b:fnum(v.kcalTo)});
  else if(v.kcalFrom)kc=t('food.gcKcalSame',{a:a});
  let opts='';
  if(br){
    const one=function(w,label,sub){
      const on=c.bridge===w;
      return'<button class="lrow" role="radio" aria-checked="'+on+'" style="width:100%;text-align:left;min-height:44px;padding:10px 12px;border-radius:12px;margin-top:8px;background:var(--ctl);border:1.5px solid '+(on?'var(--fg)':'transparent')+'" onclick="goalPick('+w+')">'+
        '<div class="grow"><b class="sm">'+esc(label)+'</b>'+(w===br.rec?' <span class="pill" style="font-size:11px">'+esc(t('food.brRec'))+'</span>':'')+
        '<div class="tiny muted" style="margin-top:3px">'+esc(sub)+'</div></div></button>';
    };
    opts='<div role="radiogroup" aria-label="'+esc(t('food.brAsk'))+'" style="margin-top:12px"><b class="sm">'+esc(t('food.brAsk'))+'</b>'+
      br.weeks.map(function(w){return one(w,t('food.brWeeks',{n:w}),t('food.brWeeksSub',{last:day(addDays(today(),7*w-1)),start:day(addDays(today(),7*w)),to:toN}))}).join('')+
      one(0,t('food.brNone'),t('food.brNoneSub',{to:toN}))+
      '<p class="tiny dim" style="margin:8px 0 0">'+esc(t('food.brWhy'))+'</p></div>';
  }
  sheet('<h3 id="goalcf">'+esc(t('food.gcTitle',{from:fromN,to:toN}))+'</h3>'+
    (v.minor?'<p class="sm muted">'+esc(t('food.gcMinor'))+'</p>':'')+
    opts+
    (kc?'<p class="sm" style="margin-top:12px"><b>'+esc(kc)+'</b></p>':'')+
    (stepped?'<p class="tiny muted" style="margin-top:4px">'+esc(t('food.gcStepNote'))+'</p>':'')+
    '<p class="sm muted" style="margin-top:8px">'+esc(t(br&&c.bridge?'food.gcPhaseBr':'food.gcPhase'))+'</p>'+
    '<div class="row" style="margin-top:16px"><button class="btn grow" onclick="goalCancel()">'+esc(t('food.gcCancel'))+'</button>'+
    '<button class="btn grow primary" onclick="goalDo()">'+esc(t('food.gcOk'))+'</button></div>');
}
function goalCancel(){GOALCF=null;closeSheet()}
function goalDo(){
  const c=GOALCF; GOALCF=null; if(!c)return closeSheet();
  closeSheet();
  /* A bridge is a plan of two phases, so it is written here even when the
     screen that asked saves a phase itself; without one that screen saves. */
  if(c.then&&!(c.bridge&&bridgeOffer(curPhase().kind,phaseKindFor(c.kind)))){GOALOK=phaseKindFor(c.kind);c.then();GOALOK=null;return}
  const ph=goalChange(c.kind,c.bridge,c.preset);
  if(c.then&&typeof back==='function')back();         // the phase editor asked: it closes as its Save would
  const b=bridgeNow();
  render();toast(b?t('food.gcDoneBr',{n:b.weeks,next:gkName(b.next)}):t('food.gcDone',{to:gkName(ph.kind)}),{kind:'info'});
}
/* For a screen that saves a phase itself: true when it has to wait for the
   confirmation (which calls it again), false when it may go on. */
let GOALOK=null;
function goalAsk(kind,then,preset){
  if(ageCutAsk(kind,then))return true;
  const to=phaseKindFor(kind);
  if(to===curPhase().kind||GOALOK===to)return false;
  goalConfirm(kind,then,preset);
  return true;
}
/* The quick plan asks "what are we doing with weight?" — the answer is
   offered as a change of goal once the plan builder is open, not made. */
function goalAskLater(kind){
  if(phaseKindFor(kind)===curPhase().kind&&(dietKind(kind)!=='cut'||curPhase().kind==='cut'||ageMinorNow()))return;
  setTimeout(function(){goalConfirm(kind)},0);
}

/* The diet break, confirmed: 1 or 2 weeks at maintenance, then the same cut. */
let BREAKCF=0;
function breakConfirm(){const o=breakOffer(); if(!o)return; BREAKCF=o.rec; breakDraw()}
function breakPick(w){BREAKCF=+w||0;breakDraw()}
function breakDraw(){
  const o=breakOffer(); if(!o)return closeSheet();
  const g=foodState().goals||{}, m=goalPreview('maintain'), day=x=>fmtDate(x,{day:'numeric',month:'short'});
  const opt=function(w){
    const on=BREAKCF===w;
    return'<button class="lrow" role="radio" aria-checked="'+on+'" style="width:100%;text-align:left;min-height:44px;padding:10px 12px;border-radius:12px;margin-top:8px;background:var(--ctl);border:1.5px solid '+(on?'var(--fg)':'transparent')+'" onclick="breakPick('+w+')">'+
      '<div class="grow"><b class="sm">'+esc(t('food.brWeeks',{n:w}))+'</b>'+(w===o.rec?' <span class="pill" style="font-size:11px">'+esc(t('food.brRec'))+'</span>':'')+
      '<div class="tiny muted" style="margin-top:3px">'+esc(t('food.dbSub',{last:day(addDays(today(),7*w-1)),start:day(addDays(today(),7*w))}))+'</div></div></button>';
  };
  const kc=m.mine?t('food.gcMine',{a:fnum(g.kcal||0)}):(m.kcalTo&&g.kcal&&m.kcalTo!==g.kcal?t('food.dbKcal',{a:fnum(g.kcal),m:fnum(m.kcalTo)}):'');
  sheet('<h3 id="breakcf">'+esc(t('food.dbTitle'))+'</h3>'+
    '<div role="radiogroup" aria-label="'+esc(t('food.dbTitle'))+'" style="margin-top:4px">'+o.weeks.map(opt).join('')+'</div>'+
    (kc?'<p class="sm" style="margin-top:12px"><b>'+esc(kc)+'</b></p>':'')+
    '<p class="tiny dim" style="margin:8px 0 0">'+esc(t('food.dbAdvice'))+'</p>'+
    '<div class="row" style="margin-top:16px"><button class="btn grow" onclick="closeSheet()">'+esc(t('food.gcCancel'))+'</button>'+
    '<button class="btn grow primary" onclick="breakDo()">'+esc(t('food.dbOk'))+'</button></div>');
}
function breakDo(){
  const w=BREAKCF; BREAKCF=0; closeSheet();
  if(!dietBreak(w))return;
  render();toast(t('food.gcDoneBr',{n:w,next:t('food.gk_cut')}),{kind:'info'});
}
