/* Throwaway prototype of the redesigned shell, injected into the running app (task T00).
   Nothing here is app code. Every existing block is drawn by its own function, unchanged;
   this file only composes them in new places and draws the NEW blocks and screens, each
   from kit primitives and in the markup of the card named as its model in docs/redesign/ia.md.
   Numbers on new blocks marked FIG are for the picture; in the app they come from domain/. */
window.PS={sport:'gym',food:'log',stats:'all',noPlan:false,noRecipes:false,fewData:false,scopeStyle:'fit'};
const L=(uk,en)=>(typeof LANGUAGE==='function'&&LANGUAGE()==='en')?en:uk;
const nf=n=>Number(n).toLocaleString(LOC(),{maximumFractionDigits:1});

/* ---------- the mode switch (uiScope, T01) ----------
   One row, each button as wide as its word: six modes fit an SE in both languages
   without a sideways strip (Q12). scopeStyle 'equal' draws the equal-width variant for comparison. */
function pScope(key,items){
  return'<div class="seg pscope'+(PS.scopeStyle==='equal'?' peq':'')+'" role="tablist" aria-label="'+L('Режим','Mode')+'">'+items.map(function(it){
    return'<button role="tab" aria-selected="'+(PS[key]===it[0])+'" aria-pressed="'+(PS[key]===it[0])+'" onclick="PS.'+key+'=\''+it[0]+'\';render();pAfter();window.scrollTo(0,0)">'+esc(it[1])+'</button>'}).join('')+'</div>';
}
const P_SPORT=()=>[['gym',L('Зал','Gym')],['bike',L('Вело','Bike')],['run',L('Біг','Run')],['swim',L('Плавання','Swim')],['other',L('Інше','Other')]];

/* ---------- tab bar: five tabs with captions (Ivan, 10 Dec) ---------- */
renderTabs=function(){
  const t=[['health',L('Здоровʼя','Health'),'heart'],['train',L('Спорт','Sport'),'train'],['food',L('Їжа','Food'),'food'],['prog',L('Аналітика','Analytics'),'prog'],['me',L('Інше','More'),'more']];
  const due=typeof msIsDue==='function'&&msIsDue();
  $('#tabbar').innerHTML=t.map(function(x){return'<button class="ptab" onclick="setTab(\''+x[0]+'\')" aria-label="'+x[1]+'" '+(TAB===x[0]?'aria-current="page"':'')+'>'+
    '<span class="pti">'+icon(x[2],24,0,TAB===x[0])+(x[0]==='health'&&due?'<i class="pdot" aria-hidden="true"></i>':'')+'</span><span class="ptl">'+x[1]+'</span></button>'}).join('');
};

/* ---------- Health ---------- */
/* The day strip (new; model: the Manage list, trainManage(): uiList + uiRow + uiPic). No new numbers:
   the session is the training tab's own hero, food is dayTotals() against dayTargets(). */
function pToday(){
  const rows=[], T=today();
  if(ST.draft){
    const min=Math.max(1,Math.round(elapsedSec(ST.draft.started,Date.now())/60));
    rows.push(uiRow({pic:uiPic('timer'),raw:true,label:L('Іде тренування','Workout in progress'),sub:esc(draftTitle(ST.draft)+' · '+min+' '+L('хв','min')),value:L('Відкрити','Open'),onclick:"openLog()",chev:true}));
  }else{
    const d=document.createElement('div');const was=TAB;TAB='train';d.innerHTML=viewTrain();TAB=was;
    const h=d.querySelector('.hero h3'), s=d.querySelector('.hero .tiny.dim'), b=d.querySelector('.hero .btn.primary');
    /* "Start" is the hero's own primary action, so starting from the strip is one tap (flows.md §2, #3) */
    const go_=b&&b.getAttribute('onclick')?b.getAttribute('onclick'):"setTab('train')";
    if(h)rows.push(uiRow({pic:uiPic('train'),raw:true,label:esc(h.textContent),sub:esc(s?s.textContent.split(' · ').slice(0,2).join(' · '):''),value:L('Почати','Start'),onclick:go_,chev:true}));
  }
  const tt=dayTotals(T), g=dayTargets(T);
  if(g&&g.kcal){const left=Math.round(g.kcal-(tt.kcal||0)), lp=Math.round((g.p||0)-(tt.p||0));
    rows.push(uiRow({pic:uiPic('food'),raw:true,label:L('Їжа','Food'),sub:(left>=0?L('Лишилось ','Left ')+nf(left)+' '+L('ккал','kcal'):L('Понад ціль на ','Over by ')+nf(-left)+' '+L('ккал','kcal'))+(lp>0?' · '+L('білка ','protein ')+lp+' '+L('г','g'):''),onclick:"setTab('food')",chev:true}))}
  const bw=(ST.profile&&ST.profile.bw)||[];
  if(!bw.length||bw[0].date!==T)rows.push(uiRow({pic:uiPic('weight'),raw:true,label:L('Вага','Weight'),sub:L('Сьогодні ще не записана','Not logged today'),value:L('Записати','Log'),onclick:"pTo('#pweight')",chev:true}));
  if(typeof checkInDue==='function'&&checkInDue())rows.push(uiRow({pic:uiPic('checkin'),raw:true,label:L('Чек-ін','Check-in'),sub:L('Час для щотижневого чек-іну','Time for the weekly check-in'),onclick:"checkInSheet()",chev:true}));
  return'<div class="sectitle">'+L('Сьогодні','Today')+'</div>'+uiList(rows.slice(0,4));
}
window.pTo=function(sel){const e=document.querySelector(sel);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-70);
  const f=sel==='#pweight'&&document.getElementById('bwin');if(f)f.focus({preventScroll:true})/* the row puts the cursor in the field (flows.md §1) */};
function pHealth(){
  const tmp=document.createElement('div');tmp.innerHTML=viewBody();const due=tmp.querySelector('.bdue');
  const cyc=(typeof cycleCard==='function'&&ST.profile&&ST.profile.cycle)?cycleCard():'';
  return uiTitle(L('Здоровʼя','Health'))+pToday()+(due?'<div class="bodyscr">'+due.outerHTML+'</div>':'')+
    '<div id="prec">'+recoverySection()+'</div>'+
    '<div class="bodyscr"><div id="pweight"></div>'+bodyWeight()+bodyTape()+bodyFat()+bodyPhotos()+'</div>'+cyc+'<div class="bodyscr">'+bodyRemind()+'</div>';
}

/* ---------- Sport · endurance root (viewEndur(scope), ia.md 3.2) ---------- */
const P_TYPES={bike:['bike','spin'],run:['run','treadmill'],swim:['swim'],other:['hike','walk','ski','snowboard','other']};
const P_NAME=sc=>({bike:L('Вело','Bike'),run:L('Біг','Run'),swim:L('Плавання','Swim'),other:L('Інше','Other')})[sc];
const pActs=sc=>acts().filter(function(a){return P_TYPES[sc].indexOf(a.type)>=0});
function pWeekSum(sc,from,to){/* real: the scope's activities in [from,to) */
  const l=pActs(sc).filter(function(a){return a.date>=from&&a.date<to});
  return{n:l.length,dur:sum(l.map(function(a){return a.dur||0})),dist:sum(l.map(function(a){return a.dist||0})),elev:sum(l.map(function(a){return a.elev||0}))};
}
const P_PLAN={/* FIG: the plan of the week (stage 6) */
  bike:[['Відновлення','Recovery','40 хв · зона 1','40 min · zone 1','done'],null,['Інтервали 5×5','Intervals 5×5','1 год · зона 4','1 h · zone 4','done'],null,null,['Темпова поїздка','Tempo ride','1 год 15 хв · зона 3','1 h 15 min · zone 3','next'],['Довга','Long ride','3 год · зона 2','3 h · zone 2','']],
  run:[null,['Інтервали 6×800','Intervals 6×800','50 хв · зона 4','50 min · zone 4','done'],null,['Темповий','Tempo run','40 хв · зона 3','40 min · zone 3','miss'],null,['Легкий біг','Easy run','45 хв · зона 2','45 min · zone 2','next'],['Довгий','Long run','1 год 40 хв · зона 2','1 h 40 min · zone 2','']],
  swim:[['Техніка','Technique','1 800 м','1,800 m','done'],null,null,['Пороговий темп','Threshold pace','2 400 м','2,400 m','done'],null,['Техніка й витривалість','Technique and endurance','2 000 м · басейн 25 м','2,000 m · 25 m pool','next'],null]};
function pHero(sc){
  if(sc==='other')return'<div class="hero"><h3 style="margin:0;font-size:22px">'+L('Записати активність','Log an activity')+'</h3><div class="tiny muted" style="margin-top:5px">'+
    L('Лижі, хайк, ходьба, йога та все інше — з годинника, з файла або вручну.','Skiing, hiking, walking, yoga and the rest — from a watch, a file or by hand.')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="go(\'pActNew\',{sc:\'other\'})">'+L('Записати','Log')+'</button></div>';
  const tdy=pActs(sc).find(function(a){return a.date===today()});
  if(tdy&&!PS.noPlan){const today_=tdy;
    return'<div class="hero"><div class="tiny dim">'+L('Сьогодні · з годинника','Today · from the watch')+'</div><h3 style="margin:4px 0 0;font-size:28px">'+esc(today_.name||tr((ACT[today_.type]||ACT.other).n))+'</h3>'+
      '<div class="tiny muted" style="margin-top:5px">'+(today_.dist?nf(today_.dist)+' '+L('км','km')+' · ':'')+actTime(today_.dur)+(paceOf(today_)?' · '+paceOf(today_):'')+'</div>'+
      '<button class="btn block" style="margin-top:14px" onclick="go(\'pAct\',{id:\''+today_.id+'\'})">'+L('Деталі','Details')+'</button></div>';
  }
  if(PS.noPlan)return'<div class="hero"><div class="tiny dim">'+L('Сьогодні','Today')+'</div><h3 style="margin:4px 0 0;font-size:24px">'+L('Нічого не заплановано','Nothing planned')+'</h3>'+
    '<div class="tiny muted" style="margin-top:5px">'+L('Тренування з годинника зʼявляться тут самі.','Workouts from the watch appear here by themselves.')+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="go(\'pActNew\',{sc:\''+sc+'\'})">'+L('Записати','Log')+'</button><button class="btn block ghost" style="margin-top:8px" onclick="go(\'pPlan\',{sc:\''+sc+'\'})">'+L('Запланувати','Plan')+'</button></div>';
  const p=P_PLAN[sc][5];
  return'<div class="hero"><div class="tiny dim">'+L('Сьогодні · за планом','Today · planned')+'</div><h3 style="margin:4px 0 0;font-size:28px">'+L(p[0],p[1])+'</h3>'+
    '<div class="tiny muted" style="margin-top:5px">'+L(p[2],p[3])+'</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="go(\'pActNew\',{sc:\''+sc+'\'})">'+L('Записати вручну','Log by hand')+'</button><button class="btn block ghost" style="margin-top:8px" onclick="go(\'pPlanEdit\',{sc:\''+sc+'\'})">'+L('Перенести','Move')+'</button></div>';
}
function pWeekDays(sc){
  const dn=L('Пн Вт Ср Чт Пт Сб Нд','Mon Tue Wed Thu Fri Sat Sun').split(' ');
  const ti=(new Date(today()+'T00:00:00').getDay()+6)%7;/* 'next' reads Today only on today's card */
  const pill={done:L('Готово','Done'),next:L('Далі','Next'),miss:L('Пропущено','Missed'),'':L('Заплановано','Planned')};
  return'<div class="sechead"><div class="sectitle">'+L('Тиждень','Week')+'</div></div><div class="stack">'+P_PLAN[sc].map(function(d,i){
    if(!d)return'<div class="prest"><span class="idx">'+dn[i]+'</span><span>'+L('Відпочинок','Rest')+'</span></div>';/* a rest day is a quiet line, not a card: the week fits on one SE screen */
    return'<button class="daycard '+(d[4]==='done'?'done':'')+(d[4]==='next'?' next':'')+'" onclick="go(\'pPlanEdit\',{sc:\''+sc+'\'})"><span class="idx">'+dn[i]+'</span><span class="grow"><span class="nm">'+L(d[0],d[1])+'</span><div class="tiny muted">'+L(d[2],d[3])+'</div></span><span class="pill'+(d[4]==='miss'?' warn':'')+'">'+(i===ti&&d[4]!=='done'?L('Сьогодні','Today'):pill[d[4]])+'</span></button>'}).join('')+'</div>';
}
function pWeekGrid(sc){/* real numbers, model: the activity week grid (.actgrid) */
  const ws=weekStart(today()), w=pWeekSum(sc,ws,addDays(ws,7)), p=pWeekSum(sc,addDays(ws,-7),ws);
  const c=function(l,v,u,s){return'<div><span class="tiny dim">'+l+'</span><b class="num">'+v+(u?'<i>'+u+'</i>':'')+'</b>'+(s?'<span class="tiny dim">'+s+'</span>':'')+'</div>'};
  const dv=function(a,b,u){const d=Math.round((a-b)*10)/10;return(d>0?'+':d<0?'−':'±')+nf(Math.abs(d))+' '+u+' '+L('до минулого','vs last')};
  const km=sc==='swim'?[w.dist*1000,'м','m']:[w.dist,'км','km'];
  return'<div class="sectitle">'+L('Цей тиждень','This week')+'</div><div class="card actgrid">'+c(L('Тренувань','Workouts'),w.n,'')+
    c(L('Час','Time'),nf(Math.round(w.dur/6)/10),L('год','h'),dv(w.dur/60,p.dur/60,L('год','h')))+
    (w.dist?c(L('Дистанція','Distance'),nf(Math.round(km[0]*10)/10),L(km[1],km[2])):'')+(w.elev&&sc!=='swim'?c(L('Набір','Climb'),nf(w.elev),L('м','m')):'')+'</div>';
}
function pManage(sc){
  const m=sc==='other'?[['heart','Активності','Activities','acts','Усі види разом','Every kind together'],['download','Garmin Connect','Garmin Connect','garmin','Підключено · Forerunner 965','Connected · Forerunner 965']]:
    [['calendar','План і календар','Plan and calendar','pPlan','3 тренування цього тижня','3 workouts this week'],
     ['sliders','Зони й пороги','Zones and thresholds','pZones',{bike:['Порогова потужність 245 Вт','Threshold power 245 W'],run:['Пороговий темп 4:35 /км','Threshold pace 4:35 /km'],swim:['Пороговий темп 1:42 /100 м','Threshold pace 1:42 /100 m']}[sc]],
     ['star','Рекорди','Records','pRecords',{bike:['20 хв · 262 Вт','20 min · 262 W'],run:['10 км · 44:12','10 km · 44:12'],swim:['400 м · 6:31','400 m · 6:31']}[sc]],
     ['flame','Старти','Races','pEvents',['Найближчий — 24 січня','Next — 24 January']],
     ['archive','Обладнання','Gear','pGear',sc==='swim'?['Окуляри, гідрокостюм','Goggles, wetsuit']:sc==='run'?['Кросівки · 412 км','Shoes · 412 km']:['Шосе · 4 210 км','Road bike · 4,210 km']],
     ['heart','Активності','Activities','acts',['Усі види разом','Every kind together']],
     ['download','Garmin Connect','Garmin Connect','garmin',['Підключено · Forerunner 965','Connected · Forerunner 965']]];
  return'<div class="sectitle">'+L('Керування','Manage')+'</div>'+uiList(m.map(function(r){const sub=Array.isArray(r[4])?L(r[4][0],r[4][1]):L(r[4],r[5]);
    return uiRow({pic:uiPic(r[0]),raw:true,label:L(r[1],r[2]),sub:sub,chev:true,onclick:r[3].charAt(0)==='p'?"go('"+r[3]+"',{sc:'"+sc+"'})":"go('"+r[3]+"')"})}));
}
function pEndur(sc){
  const list=pActs(sc);
  if(PS.empty||!list.length){/* empty state, model: the empty history of viewActs() */
    return pHero(sc)+'<div class="card" style="margin-top:12px"><p class="sm muted" style="margin:0">'+
      L('Тут ще немає жодного тренування. Підключи годинник — і заїзди, пробіжки чи запливи зʼявляться самі, або запиши перше вручну.','No workouts here yet. Connect a watch and rides, runs or swims appear by themselves, or log the first one by hand.')+'</p>'+
      '<div class="k-stack" style="margin-top:12px">'+uiBtn(L('Записати','Log'),"go('pActNew',{sc:'"+sc+"'})",'primary')+uiBtn(L('Підключити Garmin','Connect Garmin'),"go('garmin')")+'</div></div>'+pManage(sc);
  }
  let h=pHero(sc);
  if(sc!=='other'&&!PS.noPlan){
    h+='<div style="margin-top:12px">'+uiList([uiRow({pic:uiPic('flame'),raw:true,label:L('До старту 7 тижнів','7 weeks to the race'),sub:L('Voss Triathlon · олімпійська · 24 січня','Voss Triathlon · olympic · 24 January'),chev:true,onclick:"go('pEvents',{sc:'"+sc+"'})"})])+'</div>';
    h+='<div style="margin-top:12px">'+uiTiles([{label:L('Навантаження тижня','Load this week'),value:'312',sub:L('+8% до минулого','+8% vs last week')},{label:L('Форма','Form'),value:'−6',sub:L('робочий стан','productive')}])+'</div>';
    h+=pWeekDays(sc);
  }
  h+=pWeekGrid(sc);
  h+='<div class="sectitle">'+L('Останні тренування','Recent workouts')+'</div><div class="card actlist">'+list.slice(0,5).map(pActRow).join('')+
    '<button class="exmore" onclick="go(\'pHist\',{sc:\''+sc+'\'})">'+L('Уся історія','All history')+' · '+list.length+'</button></div>';
  return h+pManage(sc);
}
/* A recent row opens the new workout screen instead of the old sheet (C1). Same row, same function. */
function pActRow(a){return actRowHtml(a).replace(/onclick="actDetail\('([^']*)'\)"/,'onclick="go(\'pAct\',{id:\'$1\'})"')}

/* ---------- new endurance screens (ia.md 3.2a) ---------- */
const pCell=function(l,v,u){return'<div><span class="tiny dim">'+l+'</span><b class="num">'+v+(u?'<i>'+u+'</i>':'')+'</b></div>'};
function pScr(title,body,opt){opt=opt||{};return uiScreen({title:title,body:body,bar:opt.bar,right:opt.right})}
function pZoneRows(z){/* model: the muscle-volume row "name — bar — number" (.vbar + .mbar) */
  const tot=sum(z)||1, nm=[L('1 · легка','1 · easy'),L('2 · спокійна','2 · steady'),L('3 · темпова','3 · tempo'),L('4 · порогова','4 · threshold'),L('5 · максимум','5 · max')];
  return'<div class="card stack" style="gap:10px">'+z.map(function(s,i){const p=Math.round(s/tot*100);
    return'<div class="vbar" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) 56px"><span>'+nm[i]+'</span><div class="mbar"><i style="width:'+p+'%"></i></div><span class="num" style="text-align:right">'+Math.round(s/60)+' '+L('хв','min')+'</span></div>'}).join('')+'</div>';
}
function vAct(p){
  const a=acts().find(function(x){return x.id===p.id})||acts()[0]; if(!a)return pScr('—','');
  const T=ACT[a.type]||ACT.other, pc=paceOf(a), bike=a.type==='bike'||a.type==='spin', swim=a.type==='swim';
  let g='';
  if(a.dist)g+=pCell(L('Дистанція','Distance'),swim?nf(a.dist*1000):nf(Math.round(a.dist*100)/100),swim?L('м','m'):L('км','km'));
  g+=pCell(L('Час','Time'),actTime(a.dur),'');
  if(pc){const pp=String(pc).split(' ');g+=pCell(bike?L('Швидкість','Speed'):L('Темп','Pace'),bike?nf(Math.round(a.dist/(a.dur/60)*10)/10):pp[0],bike?L('км/год','km/h'):pp.slice(1).join(' '))}
  if(a.hr)g+=pCell(L('Пульс','Heart rate'),a.hr,L('уд/хв','bpm'));
  if(a.hrMax)g+=pCell(L('Максимум','Max'),a.hrMax,L('уд/хв','bpm'));
  if(a.elev)g+=pCell(L('Набір висоти','Climb'),nf(a.elev),L('м','m'));
  let h='<div class="emhead"><span class="actic big">'+esc(T.u)+'</span><div><h3 style="margin:0">'+esc(a.name||tr(T.n))+'</h3><div class="tiny dim">'+fmtD(a.date)+(a.t?' · '+esc(a.t):'')+'</div><div class="tiny dim">'+esc(garminSrc(a.dev))+'</div></div></div>'+
    '<div class="actgrid" style="margin-top:12px">'+g+'</div>';
  if(a.zones)h+='<div class="sectitle">'+L('Час у зонах пульсу','Time in heart-rate zones')+'</div>'+pZoneRows(a.zones);
  if(bike&&a.pw)h+='<div class="sectitle">'+L('Потужність','Power')+'</div><div class="card actgrid">'+pCell(L('Середня','Average'),a.pw,L('Вт','W'))+pCell(L('Зважена середня','Weighted avg'),Math.round(a.pw*1.06),L('Вт','W'))+pCell(L('Каденс','Cadence'),86,L('об/хв','rpm'))+'</div>';
  if(a.type==='run'||a.type==='treadmill')h+='<div class="sectitle">'+L('Біг','Running')+'</div><div class="card actgrid">'+pCell(L('Каденс','Cadence'),174,L('кр/хв','spm'))+'</div>';
  if(swim)h+='<div class="sectitle">'+L('Плавання','Swimming')+'</div><div class="card actgrid">'+pCell('SWOLF',38,'')+pCell(L('Басейн','Pool'),25,L('м','m'))+'</div>';
  h+='<div class="sectitle">'+L('Навантаження','Load')+'</div><div class="card"><div class="actgrid">'+pCell(L('Цього тренування','This workout'),Math.round((a.dur||0)*1.2),'')+pCell(L('Ефект (Garmin)','Effect (Garmin)'),'3,4','')+'</div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+L('Пораховано з тривалості й часу в зонах. Ефект — число годинника.','Counted from the duration and the time in zones. Effect is the watch\'s own number.')+'</p></div>';
  h+='<div class="sectitle">'+L('Як було','How it felt')+'</div>'+uiList([uiRow({pic:uiPic('effort'),raw:true,label:L('Зусилля','Effort'),sub:L('7 з 10 · «ноги важкі після залу»','7 of 10 · “legs heavy after the gym”'),chev:true,onclick:"go('pActNew',{sc:'bike'})"}),
    uiRow({pic:uiPic('calendar'),raw:true,label:L('За планом','From the plan'),sub:L('Темпова поїздка · виконано 96%','Tempo ride · 96% done'),chev:true,onclick:"go('pPlanEdit',{sc:'bike'})"}),
    uiRow({pic:uiPic('archive'),raw:true,label:L('Обладнання','Gear'),sub:L('Шосе','Road bike'),chev:true,onclick:"go('pGear',{sc:'bike'})"})]);
  return pScr('',h,{right:delBtn(L('Видалити активність?','Delete this activity?'),L('Її не буде в історії, тижні й аналітиці.','It leaves the history, the week and the analytics.'),function(){back()})});
}
/* a chip choice counts as a change too: it shows the Save the same way uiDirty() does for a field */
window.pPick=function(b){[].forEach.call(b.parentNode.children,function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});
  const box=b.closest('.k-screen');if(box)[].forEach.call(box.querySelectorAll('[data-save]'),function(x){x.classList.remove('k-idle')})};
function vActNew(p){
  const sc=p.sc||'bike';
  const f=[['Дата','Date','11 груд. 2026','11 Dec 2026'],['Тривалість','Duration','1:15','1:15'],['Дистанція, км','Distance, km','',''],['Набір висоти, м','Climb, m','',''],['Середній пульс','Average heart rate','','']];
  let h='<div class="k-chips">'+(P_TYPES[sc]).map(function(t,i){return'<button type="button" class="k-chip'+(i?'':' on')+'" aria-pressed="'+!i+'" onclick="pPick(this)">'+esc(tr(ACT[t].n))+'</button>'}).join('')+'</div>'+
    '<div class="k-stack" style="margin-top:12px">'+f.map(function(x,i){return uiField({id:'pf'+i,label:L(x[0],x[1]),value:L(x[2],x[3]),mode:'decimal',oninput:'uiDirty(this)'})}).join('')+'</div>'+
    '<div class="sectitle">'+L('Зусилля','Effort')+'</div><div class="k-chips">'+[1,2,3,4,5,6,7,8,9,10].map(function(n){return'<button type="button" class="k-chip'+(n===7?' on':'')+'" aria-pressed="'+(n===7)+'" onclick="pPick(this)">'+n+'</button>'}).join('')+'</div>'+
    '<div class="k-stack" style="margin-top:12px">'+uiField({id:'pfn',label:L('Нотатка','Note'),place:L('Як ноги, погода, траса','Legs, weather, route'),oninput:'uiDirty(this)'})+'</div>';
  return pScr(L('Записати тренування','Log a workout'),h,{bar:uiBtn(L('Зберегти','Save'),'back()','primary',' data-save').replace('class="k-btn primary"','class="k-btn primary k-idle"')});
}
/* the kind of a workout, for the history filters: from its type and what the source says of it */
function pSub(a){if(a.type==='spin')return a.virtual?'virtual':'indoor';if(a.type==='bike')return a.sub==='gravel'?'gravel':'road';
  if(a.type==='treadmill')return'tread';if(a.type==='run')return a.sub==='trail'?'trail':'road';if(a.type==='swim')return a.open?'open':'pool';return'other'}
function vHist(p){/* model: the gym history, viewHistory(): month title + rows */
  const sc=p.sc||'bike', list=pActs(sc);
  const subs=sc==='bike'?[['all','Усі','All'],['road','Шосе','Road'],['gravel','Гравел','Gravel'],['indoor','Тренажер','Indoor'],['virtual','Віртуальні','Virtual']]:sc==='run'?[['all','Усі','All'],['road','Дорога','Road'],['trail','Трейл','Trail'],['tread','Доріжка','Treadmill']]:[['all','Усі','All'],['pool','Басейн','Pool'],['open','Відкрита вода','Open water']];
  const cnt=function(k){return k==='all'?list.length:list.filter(function(a){return pSub(a)===k}).length};
  let h='<div class="k-chips">'+subs.filter(function(s){return cnt(s[0])>0}).map(function(s,i){return'<button type="button" class="k-chip'+(i?'':' on')+'" aria-pressed="'+!i+'">'+L(s[1],s[2])+' · '+cnt(s[0])+'</button>'}).join('')+'</div>', mo='';
  list.forEach(function(a){const m=a.date.slice(0,7);
    if(m!==mo){if(mo)h+='</div>';mo=m;const ml=list.filter(function(x){return x.date.slice(0,7)===m});
      const dt=new Date(a.date+'T00:00:00'),nm=dt.toLocaleDateString(LOC(),{month:'long'});
      h+='<div class="sectitle">'+esc(nm.charAt(0).toUpperCase()+nm.slice(1))+' <span class="tiny dim" style="font-weight:400">· '+ml.length+' · '+nf(Math.round(sum(ml.map(function(x){return x.dur}))/6)/10)+' '+L('год','h')+' · '+nf(Math.round(sum(ml.map(function(x){return x.dist||0}))))+' '+L('км','km')+'</span></div><div class="card actlist">'}
    h+=pActRow(a)});
  if(mo)h+='</div>';
  return pScr(P_NAME(sc)+' · '+L('історія','history'),h);
}
function vPlan(p){/* model: the activity calendar actCalendar() + day cards */
  const sc=p.sc||'bike';
  let h='<div class="card"><div class="tiny dim" style="display:grid;grid-template-columns:repeat(7,1fr);text-align:center;margin-bottom:6px">'+L('Пн Вт Ср Чт Пт Сб Нд','Mo Tu We Th Fr Sa Su').split(' ').map(function(d){return'<span>'+d+'</span>'}).join('')+'</div>'+
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">';
  for(let i=0;i<35;i++){const d=i-1, n=d+1, st=n>31||n<1?'':(n%7===2||n%7===4?'done':n%7===6?'plan':n===16?'miss':'');
    h+='<span class="num" style="display:grid;place-items:center;height:36px;border-radius:10px;font-size:13px;'+(n>31||n<1?'opacity:0;':'')+
      (st==='done'?'background:var(--fg);color:var(--bg);':st==='plan'?'box-shadow:inset 0 0 0 1.5px var(--fg-2);':st==='miss'?'box-shadow:inset 0 0 0 1.5px var(--warn);color:var(--warn);':'background:var(--zone-0);')+(n===11?'outline:2px solid var(--pick,#8B5CF6);outline-offset:1px;':'')+'">'+(n>31||n<1?'':n)+'</span>'}
  h+='</div><div class="row wrap tiny muted" style="gap:14px;margin-top:10px"><span>■ '+L('зроблено','done')+'</span><span>□ '+L('заплановано','planned')+'</span><span style="color:var(--warn)">□ '+L('пропущено','missed')+'</span></div></div>';
  h+=pWeekDays(sc==='other'?'bike':sc);
  return pScr(L('План і календар','Plan and calendar'),h,{right:'<button class="k-back" aria-label="'+L('Додати','Add')+'" onclick="go(\'pPlanEdit\',{sc:\''+sc+'\'})">'+icon('plus',22)+'</button>'});
}
function vPlanEdit(p){
  const kinds=[['Легке','Easy'],['Темпове','Tempo'],['Інтервали','Intervals'],['Довге','Long'],['Відновлення','Recovery'],['Тест','Test'],['Старт','Race']];
  let h='<div class="k-stack">'+uiField({id:'pe0',label:L('Дата','Date'),value:L('сб, 12 груд.','Sat, 12 Dec')})+'</div>'+
    '<div class="sectitle">'+L('Вид','Kind')+'</div><div class="k-chips">'+kinds.map(function(k,i){return'<button type="button" class="k-chip'+(i===1?' on':'')+'">'+L(k[0],k[1])+'</button>'}).join('')+'</div>'+
    '<div class="k-stack" style="margin-top:12px">'+uiField({id:'pe1',label:L('Тривалість','Duration'),value:'1:15'})+uiField({id:'pe2',label:L('Цільова зона','Target zone'),value:'3'})+uiField({id:'pe3',label:L('Нотатка','Note'),place:L('Що зробити','What to do')})+'</div>'+
    '<div class="card" style="margin-top:12px;padding:0 16px">'+switchRow(L('Щотижня','Every week'),true,'void')+'</div>'+
    '<div class="k-stack" style="margin-top:18px">'+uiBtn(L('Видалити','Delete'),'','danger')+'</div>';
  return pScr(L('Заплановане тренування','Planned workout'),h,{bar:uiBtn(L('Зберегти','Save'),'back()','primary')});
}
function vZones(p){/* model: My limits, viewLearn(): "value — explanation" rows, proposals "was → will be" */
  const sc=p.sc||'bike', bike=sc==='bike';
  const th=bike?['245',L('Вт','W'),L('Порогова потужність','Threshold power'),'FTP']:sc==='run'?['4:35','/'+L('км','km'),L('Пороговий темп','Threshold pace'),'']:['1:42','/100 '+L('м','m'),L('Пороговий темп плавання','Critical swim speed'),'CSS'];
  let h='<div class="card"><span class="tiny dim">'+th[2]+(th[3]?' · '+th[3]+' '+uiInfoGlyph():'')+'</span><b class="num" style="display:block;font-family:var(--font-display);font-size:34px;margin-top:4px">'+th[0]+'<i style="font-size:15px;font-style:normal;color:var(--fg-2)"> '+th[1]+'</i></b>'+
    '<span class="tiny dim">'+L('Тест 20 хвилин · 14 листопада','20-minute test · 14 November')+'</span></div>';
  h+='<div style="margin-top:12px">'+uiList([uiRow({label:L('Пульс максимальний','Max heart rate'),value:'186',raw:true}),uiRow({label:L('Пульс спокою','Resting heart rate'),value:'49',raw:true}),uiRow({label:L('Пороговий пульс','Threshold heart rate'),value:'168',raw:true})])+'</div>';
  const zn=bike?[['1 · легка','1 · easy','< 135 Вт','< 135 W','відновлення','recovery'],['2 · спокійна','2 · steady','135–185 Вт','135–185 W','база, довгі','base, long rides'],['3 · темпова','3 · tempo','186–220 Вт','186–220 W','темп','tempo'],['4 · порогова','4 · threshold','221–257 Вт','221–257 W','поріг','threshold'],['5 · максимум','5 · max','> 257 Вт','> 257 W','інтервали','intervals']]:
    [['1 · легка','1 · easy','< 132','< 132','відновлення','recovery'],['2 · спокійна','2 · steady','132–148','132–148','база','base'],['3 · темпова','3 · tempo','149–160','149–160','темп','tempo'],['4 · порогова','4 · threshold','161–172','161–172','поріг','threshold'],['5 · максимум','5 · max','> 172','> 172','інтервали','intervals']];
  h+='<div class="sectitle">'+L('Зони','Zones')+'</div>'+uiList(zn.map(function(z){return uiRow({raw:true,label:L(z[0],z[1]),sub:L(z[4],z[5]),value:L(z[2],z[3])})}));
  h+='<div class="k-stack" style="margin-top:12px">'+uiBtn(L('Визначити тестом','Find with a test'),"go('pZoneTest',{sc:'"+sc+"'})",'primary')+'</div>';
  h+='<div class="sectitle">'+L('Як змінювався поріг','How the threshold changed')+'</div><div class="card">'+lineChart([{d:'2026-08-20',v:226},{d:'2026-09-25',v:233},{d:'2026-10-18',v:238},{d:'2026-11-14',v:245}].map(function(x){return{l:fmtD(x.d),v:x.v,d:x.d}}))+'</div>';
  return pScr(L('Зони й пороги','Zones and thresholds')+' · '+P_NAME(sc).toLowerCase(),h);
}
function vZoneTest(p){/* model: a proposal card in My limits, lrnCard() */
  const sc=p.sc||'bike';
  const how={bike:L('Розімнись 15 хвилин. Потім 20 хвилин крути так сильно, як можеш рівно втримати до кінця. Порогова потужність — 95% середньої за ці 20 хвилин.','Warm up for 15 minutes. Then ride 20 minutes as hard as you can hold evenly to the end. Threshold power is 95% of the average of those 20 minutes.'),
    run:L('Розімнись 15 хвилин. Потім 30 хвилин біжи так швидко, як можеш рівно втримати. Пороговий темп — середній темп останніх 20 хвилин.','Warm up for 15 minutes. Then run 30 minutes as fast as you can hold evenly. Threshold pace is the average pace of the last 20 minutes.'),
    swim:L('Розімнись. Пропливи 400 м на максимум, відпочинь, потім 200 м на максимум. Пороговий темп — різниця дистанцій, поділена на різницю часу.','Warm up. Swim 400 m flat out, rest, then 200 m flat out. Threshold pace is the difference in distance divided by the difference in time.')}[sc];
  let h='<div class="card"><p class="sm" style="margin:0">'+how+'</p></div><div class="k-stack" style="margin-top:12px">'+
    uiField({id:'zt0',label:sc==='bike'?L('Середня потужність за 20 хв, Вт','Average power over 20 min, W'):sc==='run'?L('Середній темп останніх 20 хв','Average pace of the last 20 min'):L('Час 400 м','400 m time'),value:sc==='bike'?'262':sc==='run'?'4:33':'6:31',mode:'decimal'})+'</div>'+
    '<div class="card" style="margin-top:12px"><span class="tiny dim">'+L('Буде','Will be')+'</span><div class="row" style="gap:10px;align-items:baseline;margin-top:4px"><b class="num" style="font-size:22px;color:var(--fg-2)">245</b><span class="dim">→</span><b class="num" style="font-size:28px;font-family:var(--font-display)">249</b><span class="tiny dim">'+L('Вт','W')+'</span></div>'+
    '<p class="tiny muted" style="margin:8px 0 0">'+L('Зони перерахуються від нового порогу.','The zones are recounted from the new threshold.')+'</p></div>';
  return pScr(L('Тест порогу','Threshold test'),h,{bar:uiBtn(L('Прийняти','Accept'),'back()','primary')});
}
function vRecords(p){/* model: the Records section of the exercise screen, exRecords() (.exrecs / .exrec) */
  const sc=p.sc||'bike';
  const rec=function(l,v,u,d){return'<div class="exrec"><span class="tiny dim">'+l+'</span><b class="num">'+v+(u?'<i>'+u+'</i>':'')+'</b><span class="tiny dim">'+esc(fmtD(d))+'</span></div>'};
  const R={bike:[['5 с','5 s','812','W','2026-11-02'],['1 хв','1 min','486','W','2026-10-18'],['5 хв','5 min','318','W','2026-11-14'],['20 хв','20 min','262','W','2026-11-14'],['60 хв','60 min','231','W','2026-10-05'],['Найдовша','Longest','128','km','2026-09-21']],
    run:[['1 км','1 km','3:58','','2026-11-20'],['5 км','5 km','21:06','','2026-11-08'],['10 км','10 km','44:12','','2026-10-25'],['21,1 км','21.1 km','1:39:40','','2026-09-14'],['Найдовший','Longest','24','km','2026-09-14']],
    swim:[['100 м','100 m','1:31','','2026-11-27'],['400 м','400 m','6:31','','2026-11-27'],['1500 м','1500 m','26:48','','2026-10-30'],['Найдовше','Longest','3,2','km','2026-08-11']]}[sc==='other'?'bike':sc];
  const un={W:L('Вт','W'),km:L('км','km')};
  let h='<div class="k-chips"><button type="button" class="k-chip on">'+L('Увесь час','All time')+'</button><button type="button" class="k-chip">'+L('90 днів','90 days')+'</button></div>';
  if(sc==='bike')h+='<div class="sectitle">'+L('Крива потужності','Power curve')+'</div><div class="card">'+lineChart([['5 с',812],['1 хв',486],['5 хв',318],['20 хв',262],['60 хв',231]].map(function(x){return{l:x[0],v:x[1]}}))+'</div>';
  h+='<div class="sectitle">'+L('Рекорди','Records')+'</div><div class="exrecs">'+R.map(function(r){return rec(L(r[0],r[1]),r[2],un[r[3]]||'',r[4])}).join('')+'</div>';
  h+='<p class="tiny muted" style="margin-top:12px">'+L('Е-вело й віртуальні заїзди не входять у рекорди швидкості й потужності.','E-bike and virtual rides are not counted in speed and power records.')+'</p>';
  return pScr(L('Рекорди','Records')+' · '+P_NAME(sc).toLowerCase(),h);
}
function vEvents(){/* model: My programs, viewPlans(): rows with an action and a state */
  const E=[['Voss Triathlon','Voss Triathlon','24 січ. · олімпійська · A','24 Jan · olympic · A','7 тиж','7 wk'],['Bergen City Marathon — 10 км','Bergen City Marathon — 10 km','25 квіт. · 10 км · B','25 Apr · 10 km · B','20 тиж','20 wk'],['Hardangervidda Ultra','Hardangervidda Ultra','8 серп. · свій формат · C','8 Aug · custom · C','35 тиж','35 wk']];
  let h=uiList(E.map(function(e){return uiRow({pic:uiPic('flame'),raw:true,label:L(e[0],e[1]),sub:L(e[2],e[3]),value:L(e[4],e[5]),chev:true,onclick:"go('pTri')"})}),L('Найближчі','Upcoming'));
  h+='<div class="sectitle">'+L('Минулі','Past')+'</div>'+uiList([uiRow({pic:uiPic('check'),raw:true,label:L('Vossajazz Run — 10 км','Vossajazz Run — 10 km'),sub:L('28 бер. · 44:12 · ціль 45:00','28 Mar · 44:12 · goal 45:00'),chev:true,onclick:"go('pAct',{id:'pa4'})"})]);
  return pScr(L('Старти','Races'),h,{right:'<button class="k-back" aria-label="'+L('Додати старт','Add race')+'">'+icon('plus',22)+'</button>'});
}
function vGear(){
  let h=uiList([uiRow({pic:uiPic('archive'),raw:true,label:L('Шосе','Road bike'),sub:L('з березня 2024 · за замовчуванням для вело','since March 2024 · default for bike'),value:L('4 210 км','4,210 km')}),
    uiRow({pic:uiPic('archive'),raw:true,label:L('Кросівки для дороги','Road shoes'),sub:L('з липня · пора міняти на 700 км','since July · replace at 700 km'),value:L('412 км','412 km')}),
    uiRow({pic:uiPic('archive'),raw:true,label:L('Трейлові кросівки','Trail shoes'),sub:L('з вересня','since September'),value:L('96 км','96 km')})]);
  return pScr(L('Обладнання','Gear'),h,{right:'<button class="k-back" aria-label="'+L('Додати','Add')+'">'+icon('plus',22)+'</button>'});
}
function vTri(){/* ia.md 5.2a */
  const by={swim:pWeekSum('swim',addDays(today(),-90),addDays(today(),1)),bike:pWeekSum('bike',addDays(today(),-90),addDays(today(),1)),run:pWeekSum('run',addDays(today(),-90),addDays(today(),1))};
  let h=uiList([uiRow({pic:uiPic('flame'),raw:true,label:L('Voss Triathlon · 24 січня','Voss Triathlon · 24 January'),sub:L('олімпійська · 1,5 км · 40 км · 10 км','olympic · 1.5 km · 40 km · 10 km'),value:L('7 тиж','7 wk')})]);
  h+='<div class="k-chips" style="margin-top:12px"><button type="button" class="k-chip">'+L('Тиждень','Week')+'</button><button type="button" class="k-chip">'+L('4 тижні','4 weeks')+'</button><button type="button" class="k-chip on">'+L('90 днів','90 days')+'</button></div>';
  h+='<div class="card" style="margin-top:12px"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+[['swim','Плавання','Swim'],['bike','Вело','Bike'],['run','Біг','Run']].map(function(t){const s=by[t[0]];
    return'<div><div class="tiny dim">'+L(t[1],t[2])+'</div><b class="num" style="font-family:var(--font-display);font-size:22px">'+nf(Math.round(s.dist*10)/10)+'</b><span class="tiny dim"> '+L('км','km')+'</span><div class="tiny dim num">'+s.n+' · '+nf(Math.round(s.dur/6)/10)+' '+L('год','h')+'</div></div>'}).join('')+'</div></div>';
  h+='<div class="sectitle">'+L('Тиждень за тижнем, години','Week by week, hours')+'</div><div class="card">'+barChart([['02.11',6.1],['09.11',7.4],['16.11',5.2],['23.11',8.3],['30.11',7.0],['07.12',4.6]].map(function(x){return{l:x[0],v:x[1]}}))+'</div>';
  h+='<div class="sectitle">'+L('Готовність до дистанції','Ready for the distance')+'</div>'+uiList([
    uiRow({raw:true,label:L('Найдовше плавання','Longest swim'),sub:L('за 8 тижнів','in 8 weeks'),value:L('2 400 м з 1 500 м','2,400 m of 1,500 m')}),
    uiRow({raw:true,label:L('Найдовша поїздка','Longest ride'),sub:L('за 8 тижнів','in 8 weeks'),value:L('54 км з 40 км','54 km of 40 km')}),
    uiRow({raw:true,label:L('Найдовший забіг','Longest run'),sub:L('за 8 тижнів','in 8 weeks'),value:L('12,6 км з 10 км','12.6 km of 10 km')}),
    uiRow({raw:true,label:L('Біг одразу після вело','Run straight after a ride'),sub:L('за 90 днів','in 90 days'),value:'2'})]);
  h+=pLoadCard(L('Форма загалом','Form overall'))+'<p class="tiny muted" style="margin-top:8px">'+L('Прогноз форми на день старту з урахуванням запланованого: +8.','Form forecast for race day with the plan counted: +8.')+'</p>';
  return pScr(L('Тріатлон','Triathlon'),h);
}
const PV={pAct:vAct,pActNew:vActNew,pHist:vHist,pPlan:vPlan,pPlanEdit:vPlanEdit,pZones:vZones,pZoneTest:vZoneTest,pRecords:vRecords,pEvents:vEvents,pGear:vGear,pTri:vTri};

/* ---------- Analytics ---------- */
/* Load · Fitness · Fatigue · Form (new; model: the Dynamics card progTrendHTML(): period + barChart + note). FIG. */
function pLoadCard(title){
  return'<div class="sectitle">'+title+'</div><div class="card actgrid">'+pCell(L('Фітнес','Fitness'),'64','')+pCell(L('Втома','Fatigue'),'70','')+pCell(L('Форма','Form'),'−6','')+'</div>'+
    '<div class="card" style="margin-top:12px"><div class="k-chips"><button type="button" class="k-chip on">'+L('6 тижнів','6 weeks')+'</button><button type="button" class="k-chip">'+L('3 місяці','3 months')+'</button><button type="button" class="k-chip">'+L('Рік','Year')+'</button></div>'+
    '<div class="tiny dim" style="margin:10px 0 4px">'+L('Навантаження по тижнях','Load by week')+'</div>'+barChart([['27.10',260],['03.11',305],['10.11',220],['17.11',350],['24.11',415],['01.12',312]].map(function(x){return{l:x[0],v:x[1]}}))+
    '<p class="tiny muted" style="margin:10px 0 0">'+L('Робочий стан: втома трохи вища за фітнес — так і має бути в тиждень, коли ти навантажуєшся. Нижче −20 — час на легший тиждень.','Productive: fatigue is a little above fitness — as it should be in a loading week. Below −20 it is time for an easier week.')+'</p></div>';
}
function pAll(){return weeklyOpenRow()+actWeekCard()+pLoadCard(L('Навантаження · Фітнес · Втома · Форма','Load · Fitness · Fatigue · Form'))+triCard()}
function pStats(sc){
  const list=pActs(sc), from=addDays(today(),-42), l=list.filter(function(a){return a.date>=from});
  let h=weeklyOpenRow()+'<div class="k-chips" style="margin:12px 0 8px"><button type="button" class="k-chip on">'+L('6 тижнів','6 weeks')+'</button><button type="button" class="k-chip">'+L('3 місяці','3 months')+'</button><button type="button" class="k-chip">'+L('Рік','Year')+'</button></div>';
  if(PS.fewData||l.length<3){/* "few data" is progress with an action (improve.md, common rule 4) */
    const have=Math.min(l.length,2);
    return h+'<div class="card"><span class="tiny dim">'+L('Для аналізу потрібно 3 тренування за 6 тижнів','Analysis needs 3 workouts in 6 weeks')+'</span>'+
      '<b class="num" style="display:block;font-size:22px;margin-top:4px">'+have+' '+L('з','of')+' 3 · '+L('ще ','')+(3-have)+L('',' more')+'</b>'+
      '<div class="mbar" style="margin-top:8px" role="progressbar" aria-valuenow="'+have+'" aria-valuemax="3"><i style="width:'+Math.round(have/3*100)+'%"></i></div>'+
      '<div class="k-stack" style="margin-top:12px">'+uiBtn(L('Записати тренування','Log a workout'),"go('pActNew',{sc:'"+sc+"'})",'primary')+uiBtn(L('Підключити Garmin','Connect Garmin'),"go('garmin')")+'</div></div>';
  }
  const s=pWeekSum(sc,from,addDays(today(),1)), pv=pWeekSum(sc,addDays(from,-42),from);
  const pct=function(a,b){return b?((a>=b?'+':'−')+Math.abs(Math.round((a/b-1)*100))+'% '+L('до попередніх','vs previous')):''};
  h+=uiTiles([{label:L('Тренувань','Workouts'),value:String(s.n),sub:pct(s.n,pv.n)},{label:L('Час','Time'),value:nf(Math.round(s.dur/6)/10)+' '+L('год','h'),sub:pct(s.dur,pv.dur)},
    {label:L('Дистанція','Distance'),value:nf(Math.round(s.dist))+' '+L('км','km'),sub:pct(s.dist,pv.dist)}].concat(sc==='swim'?[]:[{label:L('Набір висоти','Climb'),value:nf(s.elev)+' '+L('м','m'),sub:''}]));
  const wk=[];for(let i=5;i>=0;i--){const a=addDays(weekStart(today()),-7*i),w=pWeekSum(sc,a,addDays(a,7));wk.push({l:fmtD(a).replace(/\s*\d{4}/,''),v:Math.round(w.dist*10)/10})}
  h+='<div class="sectitle">'+L('Обсяг по тижнях, км','Volume by week, km')+'</div><div class="card">'+barChart(wk)+'</div>';
  if(sc==='other')return h+'<div class="sectitle">'+L('Час у зонах пульсу','Time in heart-rate zones')+'</div>'+pZoneRows([3200,6900,3800,1500,300]);
  h+=pLoadCard(L('Навантаження · Фітнес · Втома · Форма','Load · Fitness · Fatigue · Form')+' · '+P_NAME(sc).toLowerCase());
  h+='<div class="sectitle">'+L('Час у зонах пульсу','Time in heart-rate zones')+'</div>'+pZoneRows([5200,14800,9100,4300,900]);
  h+='<div class="sectitle">'+L('Рекорди періоду','Records of the period')+'</div>'+uiList([uiRow({pic:uiPic('star'),raw:true,label:sc==='bike'?L('20 хв · 262 Вт','20 min · 262 W'):sc==='run'?L('10 км · 44:12','10 km · 44:12'):L('400 м · 6:31','400 m · 6:31'),sub:L('усі рекорди й крива','all records and the curve'),chev:true,onclick:"go('pRecords',{sc:'"+sc+"'})"})]);
  return h;
}

/* ---------- Food · Recipes (ia.md 4.3; model: My programs list) ---------- */
function pRecipes(){
  const R=[['Курка з рисом і овочами','Chicken with rice and vegetables','4 порції · порція 380 г','4 servings · 380 g each','486 ккал · Б 42 · Ж 11 · В 52','486 kcal · P 42 · F 11 · C 52'],
    ['Вівсянка з бананом і горіхами','Oats with banana and nuts','1 порція · 420 г','1 serving · 420 g','512 ккал · Б 19 · Ж 17 · В 68','512 kcal · P 19 · F 17 · C 68'],
    ['Лосось із картоплею','Salmon with potatoes','2 порції · порція 410 г','2 servings · 410 g each','534 ккал · Б 36 · Ж 22 · В 44','534 kcal · P 36 · F 22 · C 44'],
    ['Сирники запечені','Baked cottage-cheese pancakes','6 порцій · порція 150 г','6 servings · 150 g each','238 ккал · Б 24 · Ж 7 · В 18','238 kcal · P 24 · F 7 · C 18']];
  let h=uiTitle(L('Рецепти','Recipes'),{sub:L('Твої страви: склад, порції, калорії та макроси на порцію','Your dishes: ingredients, servings, calories and macros per serving')})+
    '<div class="k-stack">'+uiBtn(L('+ Новий рецепт','+ New recipe'),"go('recipe')",'primary')+'</div>';
  if(PS.noRecipes)return h+'<div class="card" style="margin-top:12px"><p class="sm muted" style="margin:0">'+L('Збери страву зі складників — і додавай її одним тапом.','Build a dish from its ingredients — then add it with one tap.')+'</p></div>';
  return h+'<div class="sectitle">'+L('Мої страви','My dishes')+'</div>'+uiList(R.map(function(r){return uiRow({pic:uiPic('food'),raw:true,label:L(r[0],r[1]),sub:L(r[4],r[5])+'<br>'+L(r[2],r[3]),value:L('Додати','Add'),chev:true,onclick:''})}))+
    '<p class="tiny muted" style="margin-top:12px">'+L('Тап по страві — порція і запис у щоденник. Страви також знаходяться в пошуку їжі.','Tap a dish for the serving and the diary. Dishes are also found in food search.')+'</p>';
}

/* ---------- routing ---------- */
const _vf=viewFor;
viewFor=function(cur){
  if(cur&&PV[cur.screen])return PV[cur.screen](cur.params||{});
  if(cur)return _vf(cur);
  if(TAB==='health')return pHealth();
  if(TAB==='train')return pScope('sport',P_SPORT())+(PS.sport==='gym'?_vf(null):pEndur(PS.sport));
  if(TAB==='food')return pScope('food',[['log',L('Щоденник','Diary')],['strategy',L('Стратегія','Strategy')],['recipes',L('Рецепти','Recipes')]])+(PS.food==='log'?viewFood():PS.food==='strategy'?viewStrategy():pRecipes());
  if(TAB==='prog')return pScope('stats',[['all',L('Загальна','Overall')]].concat(P_SPORT()))+(PS.stats==='gym'?viewProg():PS.stats==='all'?pAll():pStats(PS.stats));
  return _vf(null);
};
/* After a draw: the moves that need the DOM. In the app each is a change of the composing view* function
   (architecture.md 3); here the block is taken whole from where it is drawn now. */
/* the folded blocks open whole on a screen of their own, drawn by their own functions */
PV.pRecPat=function(){const P=recoveryPeriod(RECP.mode,RECP.off);return pScr(L('Закономірності','Patterns'),'<div>'+(P?recPatternsHtml(P).replace(/^<div class="sectitle">[^<]*<\/div>/,''):'')+'</div>')};/* one child: the kit body's gap must not open the cards apart */
PV.pRecHow=function(){const P=recoveryPeriod(RECP.mode,RECP.off);return pScr(L('Як покращити','How to improve'),'<div>'+(P?recImproveHtml(P).replace(/^<div class="sectitle">[^<]*<\/div>/,''):'')+'</div>')};
window.pAfter=function(){
  const bar=document.querySelector('header.appbar');
  if(bar)bar.style.display=(TAB==='train'&&PS.sport==='gym'&&!NAV.length)?'':'none';
  const v=document.getElementById('view');
  if(!NAV.length&&TAB==='train'&&PS.sport==='gym'){
    const man=v.querySelector('#trainmanage');
    if(man&&!v.querySelector('#hstrip')){const was=TAB;TAB='me';const d=document.createElement('div');d.innerHTML=tr(viewMe());TAB=was;
      const sh=d.querySelector('.sechead'),hs=d.querySelector('#hstrip');if(sh&&hs){sh.dataset.moved=hs.dataset.moved='1';man.insertAdjacentElement('beforebegin',sh);man.insertAdjacentElement('beforebegin',hs)}}
  }
  if(!NAV.length&&TAB==='me'){['.mechart','#hstrip'].forEach(function(s){const e=v.querySelector(s);if(e){if(s==='#hstrip'&&e.previousElementSibling&&e.previousElementSibling.classList.contains('sechead'))e.previousElementSibling.remove();
      const p=e.previousElementSibling;if(s==='.mechart'&&p&&p.classList.contains('sectitle'))p.remove();e.remove()}});
    v.querySelectorAll('.metiles > *').forEach(function(b){if(/Тіло|Вправи|Body|Exercises/.test(b.textContent))b.remove()})}
  if(!NAV.length&&TAB==='prog'&&PS.stats==='gym'){
    const tr2=v.querySelector('#progtrend');
    if(tr2&&!v.querySelector('.mechart')){const was=TAB;TAB='me';const d=document.createElement('div');d.innerHTML=tr(viewMe());TAB=was;const mc=d.querySelector('.mechart');
      if(mc){mc.querySelectorAll('button').forEach(function(b){if(/Вага|Weight/.test(b.textContent))b.remove()});
        const st=document.createElement('div');st.className='sectitle';st.textContent=L('12 тижнів','12 weeks');tr2.insertAdjacentElement('afterend',mc);tr2.insertAdjacentElement('afterend',st)}}
  }
  if(!NAV.length&&TAB==='health'){/* Patterns and How to improve: folded to one summary row each (ia.md 2) */
    const rec=v.querySelector('#prec');
    if(rec){const rows=[];let first=null;
      /* the summary lines are the blocks' own data: how many findings, and the weakest metric */
      const P=recoveryPeriod(RECP.mode,RECP.off), F=P?recoveryPatterns(RECP.mode,RECP.off):[], W=P?recoveryFocus(P.to):[];
      const weak=W[0]?(W[0].score>=2?L('Найслабше зараз — ','Weakest now — '):L('Почни з: ','Start with: '))+tr(REC_N[W[0].k]).toLowerCase():L('Даних поки замало','Not enough data yet');/* the block's own first entry */
      [['Закономірності','Patterns',F.length?L('Знахідок: ','Findings: ')+F.length:L('Даних поки замало','Not enough data yet'),'prog','pRecPat'],['Як покращити','How to improve',weak,'sleep','pRecHow']].forEach(function(p){
        const t=[...rec.querySelectorAll('.sectitle')].find(function(e){const x=e.textContent.trim();return x.indexOf(p[0])===0||x.indexOf(p[1])===0});if(!t)return;
        let n=t.nextElementSibling;while(n&&!n.classList.contains('sectitle')){const x=n.nextElementSibling;n.remove();n=x}
        rows.push(uiRow({pic:uiPic(p[3]),raw:true,label:L(p[0],p[1]),sub:esc(p[2]),chev:true,onclick:"go('"+p[4]+"')"}));
        if(!first)first=t;else t.remove()});
      if(first){const w=document.createElement('div');w.style.marginTop='12px';w.innerHTML=uiList(rows);first.replaceWith(w)}}
  }
};
const _render=render;render=function(){_render.apply(this,arguments);try{pAfter()}catch(e){}};
