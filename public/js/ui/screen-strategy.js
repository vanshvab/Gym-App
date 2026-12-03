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
  let h='<h2 class="ptitle">Стратегія</h2>'+
    '<div class="psub">План, звідки він узявся і що модель уже вивчила</div>';
  h+=stratShortcuts();
  h+=stratProgram();
  h+=stratTargets();
  h+=stratGoal();
  h+=stratDesign();
  h+=stratInputs();
  h+=(typeof cycleCard==='function'?cycleCard():'');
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
    (g.kcal>0?'<div class="pgavg"><b class="num">'+fnum(g.kcal)+'</b><span>'+esc(tr('ккал/день у середньому'))+'</span></div>':'')+'</div>';
  if(!(g.kcal>0))
    return h+'<p class="tiny muted" style="margin:12px 0 0">Тижня ще немає: поки рушій не виміряв витрати, розкладати нема чого. Записуй їжу і зважуйся — на це треба тиждень їжі й чотири зважування.</p>'+
      '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="phaseSheet()">Обрати ціль</button></div></div>';

  const flat=days.every(function(x){return x.t.kind==='flat'});
  const mx=Math.max(g.kcal,Math.max.apply(null,days.map(function(x){return x.kcal})))*1.06||1;
  const H=168, pct=function(k){return (k/mx*100).toFixed(2)};
  const sel=days.find(function(x){return x.d===PSEL})||days.find(function(x){return x.d===t0})||days[0];
  const wd=function(d,o){return new Date(d+'T00:00:00').toLocaleDateString(LOC(),o).replace(/\.$/,'')};

  h+='<div class="pgchart" style="height:'+H+'px">'+
    '<div class="pgline" style="bottom:'+pct(g.kcal)+'%"></div>';
  days.forEach(function(x){
    const t=x.t, on=x.d===sel.d, isT=t.kind==='train'||(t.kind==='deload'&&weekTrainPlan(ws)[x.d]);
    const seg=function(v,k,col){const e=(v||0)*k;return e>0?'<i style="flex:'+e+' 0 0;background:'+col+'"></i>':''};
    h+='<button class="pgcol'+(on?' on':'')+(x.d===t0?' today':'')+(x.d<t0?' past':'')+'" onclick="PSEL=\''+x.d+'\';render()" aria-label="'+esc(wd(x.d,{weekday:'long'}))+'">'+
      '<span class="pgk num">'+fnum(x.kcal)+'</span>'+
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
      '<b class="num">'+fnum(sel.kcal)+'<small> '+esc(tr('ккал'))+'</small></b>'+
      (flat||!d?'':'<span class="pgdd '+(d>0?'up':'down')+'">'+(d>0?'+':'−')+fnum(Math.abs(d))+' '+esc(tr('до середнього'))+'</span>')+'</div>'+
      (kindN?'<span class="pgkind'+(isT?' t':'')+'">'+(isT?icon('train',14):icon('sleep',14))+esc(tr(kindN))+'</span>':'')+'</div>';
  const tot=sel.kcal||1;
  [['p','Білок',4,'var(--mp)'],['f','Жири',9,'var(--mf)'],['c','Вуглеводи',4,'var(--mc)']].forEach(function(r){
    const v=t[r[0]]||0, e=v*r[2], sh=Math.round(e/tot*100), base=g[r[0]]||0, dv=v-base;
    h+='<div class="pgm"><span class="pgmd" style="background:'+r[3]+'"></span><span class="pgmn">'+esc(tr(r[1]))+'</span>'+
      '<span class="pgmb"><i style="width:'+sh+'%;background:'+r[3]+'"></i></span>'+
      '<b class="num">'+fnum(v)+'<small> '+esc(tr('г'))+'</small></b>'+
      '<span class="pgms num">'+(dv&&!flat?(dv>0?'+':'−')+fnum(Math.abs(dv)):sh+'%')+'</span></div>';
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
  h+='<div class="pgweek"><div><b class="num">'+fnum(wk)+'</b><span>'+esc(tr('ккал за тиждень'))+'</span></div>'+
    '<div><b class="num">'+(flat?'—':nT)+'</b><span>'+esc(tr('тренувальних днів'))+'</span></div>'+
    '<div><b class="num">'+fnum(g.p)+'</b><span>'+esc(tr('г білка щодня'))+'</span></div></div>';
  h+='<p class="tiny dim" style="margin:10px 0 0">'+esc(tr(flat
      ? 'Однаково щодня: циклювання вуглеводів вимкнено або тренувальних днів ще не видно.'
      : 'Вуглеводи переходять з днів відпочинку на тренувальні: білок і жири щодня ті самі, тиждень у сумі той самий.'))+'</p>';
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
      '<span class="vis vweek'+(due?' due':'')+'">'+d+'</span>','checkInSheet()',due]);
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
    tiles.push(['Ціль',DIET_KIND_N[ph.kind]||'',
      '<span class="vis vgoal">'+icon(ar,22,0,true)+'<b class="num">'+(sign?(sign>0?'+':'−')+(Math.round(pre.pct*100)/100)+'%':'±0')+'</b></span>','phaseSheet()']);
  }
  { // today: the program's target for this very day
    const g=dayTargets(today()), P=(g.p||0)*4, F=(g.f||0)*9, Cc=(g.c||0)*4, T=P+F+Cc;
    const seg=T?'<i style="flex:'+P+';background:var(--mp)"></i><i style="flex:'+F+';background:var(--mf)"></i><i style="flex:'+Cc+';background:var(--mc)"></i>'
      :'<i style="flex:1;background:var(--zone-0)"></i>';
    tiles.push(['Сьогодні',g.kcal>0?fnum(g.kcal)+' '+tr('ккал'):'Цілей ще немає',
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
  const isT=t.kind==='train', d=Math.round(t.kcal-g.kcal);
  const why=t.kind==='flat'?'Однаково щодня.':(isT?'День тренування: вуглеводи перенесено сюди з днів відпочинку.':(t.kind==='deload'?'Делоад: трохи менше палива.':'День відпочинку: частина вуглеводів переїхала на тренувальні дні.'));
  const from=goalsEstimated()?'Поки що це оцінка: справжні витрати модель виміряє за тиждень їжі й зважувань.':
    (src.kcal==='you'?'Задано вручну — до наступного чек-іну.':'Виміряно на чек-іні з твоєї їжі й ваги.');
  sheet('<h3>'+esc(tr('Сьогодні'))+'</h3>'+
    '<div class="tdhead"><div><b class="num">'+fnum(t.kcal)+'<small> '+esc(tr('ккал'))+'</small></b>'+
      (d&&t.kind!=='flat'?'<span>'+(d>0?'+':'−')+fnum(Math.abs(d))+' '+esc(tr('до середнього'))+' '+fnum(g.kcal)+'</span>':'')+'</div>'+
      (t.kind!=='flat'?'<span class="pgkind'+(isT?' t':'')+'">'+(isT?icon('train',14):icon('sleep',14))+esc(tr(isT?'Тренування':(t.kind==='deload'?'Делоад':'Відпочинок')))+'</span>':'')+'</div>'+
    '<div class="tdmac">'+[['p','Білок','var(--mp)'],['f','Жири','var(--mf)'],['c','Вуглеводи','var(--mc)']].map(r=>
      '<div><i style="background:'+r[2]+'"></i><b class="num">'+fnum(t[r[0]])+'<small> '+esc(tr('г'))+'</small></b><span>'+esc(tr(r[1]))+'</span></div>').join('')+'</div>'+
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
      '<b class="num">'+(v>0?fnum(v)+'<small>'+u+'</small>':'—')+'</b>'+
      '<span>'+esc(tr(l))+'</span>'+
      (has?'<span class="srcm '+m.cls+'">'+esc(tr(m.t))+'</span>':'')+'</div>';
  };
  let h='<div class="sectitle">'+esc(tr('Цілі на день'))+'</div><div class="card">'+
    '<div class="sttg">'+cell(g.kcal,' '+tr('ккал'),'Калорії','var(--fg)','kcal')+
      cell(g.p,' '+tr('г'),'Білок','var(--mp)','p')+
      cell(g.f,' '+tr('г'),'Жири','var(--mf)','f')+
      cell(g.c,' '+tr('г'),'Вуглеводи','var(--mc)','c')+'</div>';
  if(!has)h+=stratNeeds();
  else if(goalsEstimated())h+='<p class="tiny" style="margin:12px 0 0;color:var(--warn)">'+
    esc(tr('Поки що це оцінка, а не вимір. Записуй їжу й зважуйся — на чек-іні числа стануть твоїми власними.'))+'</p>';
  /* The gap between the plan and the week that actually happened. It is the
     only line here that pushes, and it stays quiet when there is nothing to
     push about. */
  const push=(typeof realPush==='function')?realPush(7):null;
  if(push)h+='<div class="pushrow '+(push.k==='ok'?'ok':'warn')+'">'+
    '<b class="sm">'+esc(tr(push.t))+'</b>'+
    '<div class="tiny" style="margin-top:3px">'+esc(tr(push.d))+'</div></div>';
  h+='<div class="row" style="margin-top:12px"><button class="btn grow" onclick="protSheet()">'+
    esc(tr('Білок'))+' · '+protPerKg(curPhase().kind).toFixed(1)+' '+esc(tr('г/кг'))+'</button>'+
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
        '<span class="dot"></span><span class="grow"><b>'+esc(tr(l.n))+' · '+g.toFixed(1)+' '+esc(tr('г/кг'))+'</b>'+
        '<span class="tiny dim" style="display:block;margin-top:3px">'+esc(tr(l.d))+'</span></span></button>';
    }).join('')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">'+esc(tr('Готово'))+'</button>');
}
function protPickS(v){setProtLevel(v);protSheet();render()}

/* What the model still needs before it can give a first target, counted
   live, so "not yet" comes with how far there is to go. The rule is the
   engine's own (measureNeeds): over the last 14 days, at least 7 days of
   food, two weigh-ins in each week, and one weigh-in before the window. */
function stratNeeds(){
  const n=measureNeeds(usableWindow());
  const row=(ok,t,v,of)=>'<div class="stnr'+(ok?' ok':'')+'"><span class="stnc">'+(ok?icon('check',14):'')+'</span>'+
    '<span class="grow">'+esc(tr(t))+'</span><b class="num">'+v+(of!=null?'<small> / '+of+'</small>':'')+'</b></div>';
  return'<p class="tiny muted" style="margin:14px 0 8px">'+esc(tr('Перші цілі зʼявляться самі, щойно буде все це:'))+'</p>'+
    row(n.food>=n.needFood,'Днів із записаною їжею за 2 тижні',n.food,n.needFood)+
    row(n.weighA>=2,'Зважувань у перший тиждень',n.weighA,2)+
    row(n.weighB>=2,'Зважувань у другий тиждень',n.weighB,2)+
    row(n.before,'Зважування до початку цих 2 тижнів',n.before?1:0,1)+
    '<p class="tiny muted" style="margin:10px 0 0">'+esc(tr('Швидше: перенеси історію з MacroFactor чи Garmin у «Більше → Імпорт і дані» — тоді цілі будуть одразу. Або задай їх вручну.'))+'</p>';
}

/* ---------- the goal ---------- */
function stratGoal(){
  const ph=curPhase(), w=trendAt(trendSeries(30),today());
  const pre=dietPreset(ph.kind,ph.preset);
  const sign=dietSign(ph.kind);
  const kg=w&&sign?(sign*pre.pct/100*w):null;
  let h='<div class="sectitle">Ціль</div><div class="card"><div class="g3">'+
    '<div><b class="num">'+(w?fnum(w,1):'—')+'</b><span>кг зараз</span></div>'+
    '<div><b class="num">'+(kg==null?'±0':sgn(kg,2))+'</b><span>кг на тиждень</span></div>'+
    '<div><b class="num">'+(sign?sgn(sign*pre.pct,2)+'%':'±'+DIET.MAINT_BAND+'%')+'</b><span>ваги на тиждень</span></div>'+
    '</div>';
  /* Where the rate came from, and what it is a share of. */
  h+='<p class="tiny muted" style="margin:12px 0 0">'+esc(pre.n)+' — '+esc(ratePct(ph.kind,pre))+
    '. Темп задано часткою ваги, а не кілограмами: кілограми тут — це та частка від сьогоднішньої ваги за трендом.</p>';
  if(ph.weeks&&ph.start){
    const wk=phaseWeek(ph);
    h+='<div class="mtrack" style="margin-top:12px"><div class="mfill" style="width:'+
      Math.min(100,(wk||0)/ph.weeks*100)+'%;background:var(--hi)"></div></div>'+
      '<div class="tiny dim" style="margin-top:6px">Тиждень '+fnum(wk||0)+' з '+fnum(ph.weeks)+'</div>';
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
  const i1=sx(meas?'Виміряні витрати':'Витрати — оцінка',tdee?fnum(tdee)+' ккал':'—',
    meas?'Пораховано з того, скільки ти зʼїв і як за цей час рухалася вага за трендом. Це вимір, а не формула: жодна формула не знає твого NEAT.'
        :(est?'Стартова оцінка з ваги, зросту, віку й статі (Mifflin–St Jeor × 1.55 — тренування кілька разів на тиждень і щоденна ходьба). Після тижня записаної їжі й чотирьох зважувань модель замінить її справжнім виміром.'
             :'Ще не виміряно. Треба тиждень записаної їжі й чотири зважування.'),
    meas?'за '+(c?c.measured.days:14)+' днів':'');
  const i2=sx('Середня ціль',g.kcal>0?fnum(g.kcal)+' ккал':'—',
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
  const i3=sx('Макроси',g.p?fnum(g.p)+' Б · '+fnum(g.f)+' Ж · '+fnum(g.c)+' В':'—',
    mx?'':'Білок від безжирової маси, жири часткою калорій, решта — вуглеводи. Повний розрахунок із джерелами показує чек-ін.','',mx);
  const tile=function(i,lab,val,sub){return'<button class="sxtile" onclick="stratInfo('+i+')"><span>'+esc(tr(lab))+'</span><b class="num">'+val+'</b><em>'+esc(tr(sub))+'</em></button>'};
  h+='<div class="sxflow">'+
    tile(i1,'Витрати',tdee?fnum(tdee):'—',meas?'ккал · вимір':(est?'ккал · оцінка':'ще не виміряно'))+
    '<i>'+icon('fwd',14)+'</i>'+
    tile(i2,'Ціль',g.kcal>0?fnum(g.kcal):'—','ккал · з темпом')+
    '<i>'+icon('fwd',14)+'</i>'+
    tile(i3,'Макроси',g.p?fnum(g.p)+'<small>Б</small>':'—',g.p?fnum(g.f)+' Ж · '+fnum(g.c)+' В':'')+
    '</div>';
  return h;
}

/* ---------- what feeds the model ----------
   The honest part. Four streams go into the plan, each is in a different
   state of readiness, and each changes something different. A row says what
   it has, and what it does — not "connected", which says nothing. */
let SXOK=[];
function stratRow(ok,title,value,what){
  SXOK.push(ok);
  const i=sx(title,value,what,'');
  return'<button class="sxin" onclick="stratInfo('+i+')"><span class="idot '+(ok===2?'on':(ok===1?'part':''))+'"></span>'+
    '<b>'+esc(tr(title))+'</b><em class="num">'+esc(tr(value))+'</em></button>';
}
function stratInputs(){
  SXOK=[];
  let h='<div class="sxgrid">';

  /* food */
  let fed=0; for(let i=0;i<14;i++){const d=addDays(today(),-i); if(dayFood(d).length&&dayCounted(d,dayTotals(d).kcal))fed++}
  h+=stratRow(fed>=10?2:(fed?1:0),'Їжа',fed+' з 14 днів записано',
    'Середнє спожите за ці дні — одна з двох цифр, з яких рахуються витрати. День, визнаний неповним, не береться.');

  /* the scale */
  const bw=(ST.profile.bw||[]).filter(function(x){return dayGap(x.date,today())<14});
  h+=stratRow(bw.length>=4?2:(bw.length?1:0),'Вага',bw.length+' зважувань за 14 днів',
    'Друга цифра. Береться не остання вага, а тренд: денні коливання води й вмісту кишківника більші за тижневу зміну жиру.');

  /* training */
  const ws=weekStart(today()), v=weeklyVol(ws), vi=weeklyInd(ws);
  let sets=0; Object.keys(MUS).forEach(function(k){sets+=(v[k]||0)+(vi[k]||0)*0.5});
  const m=ST.mesos.find(function(x){return x.active});
  h+=stratRow(sets>0?2:0,'Тренування',Math.round(sets)+' сетів цього тижня'+(m?' · тиждень '+fnum(mesoWeek(m)):''),
    'Тренувальні дні зсувають вуглеводи на себе, а обʼєм проти MEV/MAV/MRV веде свій власний план — сети на наступний тиждень рахуються з болю, пампу й зміни результату.');

  /* the tape */
  const ms=(ST.profile.ms||[]);
  const last=ms.length?ms[ms.length-1]:null;
  h+=stratRow(last?(dayGap(last.date,today())<30?2:1):0,'Заміри',
    last?fmtD(last.date)+(dayGap(last.date,today())>=30?' · давно':''):'ще немає',
    'Сантиметр ловить те, чого не бачить ваги: на масі талія, що росте швидше за груди, означає, що темп завеликий.');

  /* sleep and how the days have felt */
  if(typeof privDay==='function'&&asksWellbeing()){
    let n=0,sl=0,en=0;
    for(let i=0;i<7;i++){
      const r=privDay(addDays(today(),-i));
      if(r&&typeof r.sleep==='number'){n++;sl+=r.sleep;en+=(typeof r.energy==='number'?r.energy:0)}
    }
    h+=stratRow(n>=4?2:(n?1:0),'Сон і самопочуття',
      n?('сон '+(sl/n).toFixed(1)+' · енергія '+(en/n).toFixed(1)+' з 5, за '+n+' дн.'):'ще немає відповідей',
      'Падіння сну й енергії на тлі того самого обʼєму — перша ознака, що відновлення не встигає. Це не міняє калорій само собою: воно читається разом із результатом у залі, перш ніж додавати сети.');
  }
  const ready=SXOK.filter(function(x){return x===2}).length;
  return'<div class="sectitle">Що живить модель <span class="sxready">'+ready+' / '+SXOK.length+'</span></div>'+h+'</div>';
}

/* ---------- what has actually changed ----------
   Every check-in the engine has written, newest first, with what moved. A
   plan that never changes is not learning; this is the record that it did. */
function stratCheckins(){
  const hist=(foodState().checkins||[]).filter(function(x){return x.kcal>0});
  let h='<div class="sectitle">Чек-іни</div>';
  if(!hist.length)
    return h+'<div class="card"><p class="tiny muted" style="margin:0">Ще жодного. Перший буде, коли набереться тиждень їжі й чотири зважування — тоді модель уперше зможе порівняти план із тим, що сталось.</p></div>';
  h+='<div class="card stack">';
  hist.slice(0,12).forEach(function(x,i){
    if(i===3)h+='<details class="ckmore"><summary>'+esc(tr('Раніші чек-іни'))+' · '+(Math.min(12,hist.length)-3)+'</summary>';
    const prev=hist[i+1];
    const d=prev?x.kcal-prev.kcal:0;
    h+='<div class="lrow"><div class="grow"><b class="sm num">'+fnum(x.kcal)+' ккал</b>'+
      '<div class="tiny dim">'+fmtD(x.date)+(x.tdee?' · витрати '+fnum(x.tdee):'')+'</div>'+
      (x.why?'<div class="tiny muted" style="margin-top:3px">'+esc(CK_WHY[x.why]||x.why)+'</div>':'')+
      '</div>'+(prev?'<b class="num tiny" style="color:'+(d?(d>0?'var(--warn)':'var(--hi)'):'var(--fg-3)')+'">'+
        (d?sgn(d):'без змін')+'</b>':'<span class="pill">перший</span>')+'</div>';
  });
  if(Math.min(12,hist.length)>3)h+='</details>';
  return h+'</div>';
}
/* The engine's own reasons, in words. */
const CK_WHY={
  estimate:'стартова оцінка — до першого виміру',
  first:'перший вимір — беру як є',
  phase:'змінено фазу',
  believed:'розбіжність тримається — приймаю як нові витрати',
  part:'зсув обмеженим кроком',
  cap:'зсув уперся в стелю 4% за чек-ін',
  held:'план не чіпав: схоже на воду або на дірку в записах',
  stale:'давно не було вимірів',
  settling:'вимір ще не вкладається'
};
