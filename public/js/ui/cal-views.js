/* OVERHUMAN — the training calendar a day or a month at a time (the week and the workout itself: ui/screen-cal.js)
   Ivan, 23 Dec: «Повинно бути кілька варіантів вибору вигляду для календаря. Дні, тижні, місяці»; of a day with
   several workouts: «перший значок і +1, +2». Every state comes from domain/calendar.js; nothing is worked out here. */

const CAL_VIEWS=['d','w','m'];
const calView=()=>scopeOf('cal.view',CAL_VIEWS,'w');
/* The day the screen stands on: the one tapped, else today when the week on screen is this one, else that week's first. */
function calAt(p){
  if(calDay(p.at))return p.at;
  const ws=calDay(p.ws)?weekStart(p.ws):''; return ws&&ws!==weekStart(today())?ws:today();
}
const calCap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const calLong=d=>{const s=fmtDate(d,{weekday:'long',day:'numeric',month:'long'});return d===today()?t('cal.todayD',{date:fmtDate(d,{day:'numeric',month:'long'})}):calCap(s)};
const calMonthName=d=>calCap(fmtDate(d,{month:'long',year:'numeric'}).replace(/\s*р\.$/,''));   // cyr-ok the "р." Ukrainian puts after a year
const calByDay=items=>items.reduce((o,i)=>{(o[i.date]=o[i.date]||[]).push(i);return o},{});
const CAL_AHEAD=['planned','today','forecast'];
const calCanMove=i=>!!i.plan&&(CAL_AHEAD.indexOf(i.st)>=0||i.st==='missed');

/* ---------- walking ---------- */
function calNavBar(mid,prev,next){
  return'<div class="vcweek cal-nav"><button type="button" class="iconbtn" aria-label="'+esc(t(prev))+'" onclick="calStep(-1)">'+icon('back',16)+'</button>'+
    '<b>'+mid+'</b><button type="button" class="iconbtn" aria-label="'+esc(t(next))+'" onclick="calStep(1)">'+icon('fwd',16)+'</button></div>';
}
function calTo(d,keep){Object.assign(calNav(),{at:d,ws:weekStart(d),op:''},keep?{}:{mv:null});render()}
function calViewTo(v){const p=calNav(), at=calAt(p);p.mv=null;p.at=at;p.ws=weekStart(at);viewSet('cal.view',v);render()}
/* A month opens on today when today is in it, else on its first day. */
function calMonthStep(d,by){
  const x=new Date(+d.slice(0,4),+d.slice(5,7)-1+by,1), f=iso(x), now=today();
  return now.slice(0,7)===f.slice(0,7)?now:f;
}
function calStep(by){
  const p=calNav(), v=p.mv?'m':calView(), at=calAt(p);
  if(v==='w')calWeek(addDays(calDay(p.ws)?weekStart(p.ws):weekStart(at),7*by));
  else calTo(v==='m'?calMonthStep(at,by):addDays(at,by),true);
  const e=document.querySelector('#view .cal-page,#view .cal-week');
  if(e&&e.animate&&!ntCalm())e.animate([{transform:'translateX('+by*18+'px)',opacity:.3},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'});
}
/* A finger drawn sideways turns the page, as the arrows do; the strip of sports and the edge of the screen keep theirs. */
let CAL_SW=null, CAL_SWT=0;
function calGestures(){
  document.addEventListener('touchstart',function(e){
    CAL_SW=null; const top=NAV[NAV.length-1], c=e.touches&&e.touches.length===1?e.touches[0]:null;
    if(!c||!top||top.screen!=='cal'||$('#scrim')||!e.target.closest||!e.target.closest('#view .cal')||e.target.closest('.k-seg'))return;
    if(c.clientX<SWIPE_EDGE||c.clientX>window.innerWidth-SWIPE_EDGE)return;
    CAL_SW={x:c.clientX,y:c.clientY,t:Date.now()};
  },{passive:true});
  document.addEventListener('touchend',function(e){
    const s=CAL_SW, c=e.changedTouches&&e.changedTouches[0]; CAL_SW=null; if(!s||!c)return;
    const dx=c.clientX-s.x, dy=c.clientY-s.y;
    if(Math.abs(dx)<SWIPE_MIN||Math.abs(dx)<Math.abs(dy)*SWIPE_SLOPE||Date.now()-s.t>800)return;
    CAL_SWT=Date.now();calStep(dx<0?1:-1);
  },{passive:true});
}
if(typeof document!=='undefined'&&document.addEventListener)calGestures();

/* ---------- the days as cells ---------- */
const calHeads=ws=>'<div class="cal-grid cal-heads" aria-hidden="true">'+[0,1,2,3,4,5,6].map(k=>'<span>'+esc(calWd(addDays(ws,k)))+'</span>').join('')+'</div>';
/* The first workout's icon and how many more; bright is done, pale is ahead, red is missed. The words are in its name. */
function calCell(d,items,o){
  const on=items.filter(i=>i.st!=='skipped'), one=on[0], sp=one&&(one.plan?one.plan.sport:one.fact.sport), now=d===today();
  const off=o.mv&&!(d>=o.from), free=o.mv&&!off&&d!==o.at&&!on.length;
  const names=on.map(i=>(i.plan?calName(i.plan):calFactName(i.fact))+', '+t(CAL_ST[i.st])).join('; ')||t('cal.dayFree');
  return'<button type="button" class="cal-c'+(d===o.at?' sel':'')+(now?' now':'')+(o.out?' out':'')+(one?'':' none')+(free?' free':'')+'" data-d="'+d+'"'+(d===o.at?' aria-pressed="true"':'')+(now?' aria-current="date"':'')+(off?' disabled':'')+
    ' aria-label="'+esc(calLong(d)+': '+names)+'" onclick="calCellTap(\''+d+'\')"><b>'+(+d.slice(8))+'</b><span class="cal-ci">'+
    (one?'<span class="cal-ic'+(one.st==='missed'?' miss':CAL_AHEAD.indexOf(one.st)>=0?' pale':'')+'"'+sportAttr(sp)+'>'+icon(smoIc(sp),17)+'</span>'+(on.length>1?'<i>+'+(on.length-1)+'</i>':''):'')+'</span></button>';
}
function calCellTap(d){
  if(Date.now()-CAL_SWT<350)return;
  const p=calNav(), key=p.mv; if(!key){calTo(d);return}
  p.mv=null;p.at=d;p.ws=weekStart(d);p.op='';CALDAYS=key;calDayPick(d);
}
const calBack=at=>at.slice(0,7)===today().slice(0,7)?'':uiBtn(t('cal.toToday'),"calTo('"+today()+"',true)",'ghost');

function calMonthView(at,sc,p){
  const ym=at.slice(0,7), first=ym+'-01', gs=weekStart(first), last=addDays(calMonthStep1(first),-1), n=(loadDiff(gs,weekStart(last))/7+1)*7;
  const items=calItems(gs,addDays(gs,n-1),sc), by=calByDay(items), mine=items.filter(i=>i.date>=first&&i.date<=last), c=l=>mine.filter(i=>l.indexOf(i.st)>=0).length;
  const dn=c(['done','partial','more']), ah=c(CAL_AHEAD), ms=c(['missed']);
  const sub=[dn?esc(t('cal.nDone',{n:dn})):'',ah?esc(t('cal.nAhead',{n:ah})):'',ms?'<span class="cal-ms">'+esc(t('cal.nMissed',{n:ms}))+'</span>':''].filter(Boolean).join(' · ');
  const o={at:at,mv:p.mv,from:p.mv?calMoveFrom(calKeyGym(p.mv),74):''};
  const grid=calHeads(gs)+'<div class="cal-grid">'+Array.from({length:n},(_,k)=>addDays(gs,k)).map(d=>calCell(d,by[d]||[],Object.assign({out:d<first||d>last},o))).join('')+'</div>';
  return{any:items.length>0,likely:!p.mv&&(by[at]||[]).some(i=>i.st==='forecast'),
    html:calNavBar(esc(calMonthName(first))+(sub?'<small>'+sub+'</small>':''),'cal.prevMonth','cal.nextMonth')+calBack(at)+'<div class="cal-page">'+grid+'</div>'+
      (p.mv?calMoving(p.mv):'<div class="cal-of"><h3>'+esc(calLong(at))+'</h3>'+calPanel(at,by[at]||[],p)+'</div>')};
}
const calMonthStep1=first=>iso(new Date(+first.slice(0,4),+first.slice(5,7),1));
function calDayView(at,sc,p){
  const ws=weekStart(at), items=calItems(ws,addDays(ws,6),sc), by=calByDay(items), mine=by[at]||[];
  return{any:items.length>0,likely:mine.some(i=>i.st==='forecast'),
    html:calNavBar(esc(calLong(at)),'cal.prevDay','cal.nextDay')+(at===today()?'':uiBtn(t('cal.toToday'),"calTo('"+today()+"',true)",'ghost'))+
      '<div class="cal-page">'+calHeads(ws)+'<div class="cal-grid">'+[0,1,2,3,4,5,6].map(k=>{const d=addDays(ws,k);return calCell(d,by[d]||[],{at:at})}).join('')+'</div></div>'+calPanel(at,mine,p,true)};
}

/* ---------- the workouts of the day ---------- */
const calKey=i=>i.plan?i.plan.id:i.fact.k+':'+i.fact.id;
/* The first one not done yet stands open with its buttons; a tap opens another. full: with its exercises or steps. */
function calPanel(d,items,p,full){
  if(!items.length)return'<div class="card cal-head"><p class="sm muted">'+esc(t(d<today()?'cal.rest':'cal.dayFree'))+'</p>'+(d>=today()?uiBtn(t('cal.add'),"go('calAdd',{date:'"+d+"'})",''):'')+'</div>';
  const can=items.filter(calCanMove), open=can.find(i=>encodeURIComponent(calKey(i))===p.op)||can[0];
  return'<div class="card cal-pn">'+items.map(i=>calPanelItem(i,i===open,full)).join('')+'</div>';
}
function calGymOf(x){const m=x&&x.src==='meso'?(ST.mesos||[]).find(y=>y.id===x.meso.id):null;return m&&m.days[x.meso.d]?m:null}
function calPanelLine(i){
  const x=i.plan, m=i.fact?null:calGymOf(x); if(!m)return calLine(x,i.fact);
  const slots=m.days[x.meso.d].slots.map((s,k)=>Object.assign({},s,{sets:plannedSets(m,x.meso.d,k,x.meso.w)})), sets=slots.reduce((a,s)=>a+(s.sets||0),0), min=sets?timeRange([{slots:slots}],timeScale(ST.sessions).scale):'';
  return[t('train.figEx',{n:slots.length}),t('train.figSets',{n:sets}),min?t('train.figMin',{n:min}):''].filter(Boolean).join(' · ');
}
/* Reps, or seconds of a hold, as the plan keeps them. */
const calReps=s=>!trackHasReps(exTrack(exById(s.exId)))?fmtLen(slotSec(s)):s.repLow?s.repLow+(s.repHigh>s.repLow?'–'+s.repHigh:''):'';
function calPanelItem(i,open,full){
  const x=i.plan, sp=x?x.sport:i.fact.sport, m=calGymOf(x), line=calPanelLine(i), can=calCanMove(i);
  const see=x?(x.est?"go('calItem',{m:'"+safeId(x.meso.id)+"',w:"+x.meso.w+",d:"+x.meso.d+",date:'"+x.date+"'})":"go('calItem',{id:"+calArg(x.id)+"})"):calFactOpen(i.fact);
  const row='<button type="button" class="cal-pr"'+(can&&!open?' aria-expanded="false"':'')+' onclick="'+(can&&!open?"calUnfold('"+encodeURIComponent(calKey(i)).replace(/'/g,'%27')+"')":see)+'"><span class="cal-ic" role="img" aria-label="'+esc(SCOPE_LABEL[sp]())+'">'+icon(smoIc(sp),22)+'</span>'+
    '<span class="cal-pt"><b>'+esc(x?calName(x):calFactName(i.fact))+'</b>'+(line?'<small>'+esc(line)+'</small>':'')+'</span>'+(open&&i.st!=='missed'?'':calChip(i.st))+icon(can&&!open?'down':'fwd',16)+'</button>';
  if(!open)return'<div class="cal-pi"'+sportAttr(sp)+'>'+row+'</div>';
  const go=m&&m.active&&mesoWeek(m)===x.meso.w, key=x.est?'{m:'+calArg(x.meso.id)+',w:'+x.meso.w+',d:'+x.meso.d+'}':calArg(x.id);
  const ex=full&&m?'<div class="cal-xs">'+m.days[x.meso.d].slots.map((s,k)=>'<div><span>'+esc(exTitle(s.exId))+'</span><b>'+esc([plannedSets(m,x.meso.d,k,x.meso.w),calReps(s)].filter(Boolean).join(' × '))+'</b></div>').join('')+'</div>':full&&x.src==='stw'?calGraph(x,56):'';
  return'<div class="cal-pi"'+sportAttr(sp)+'>'+row+ex+'<div class="cal-pb">'+(go?uiBtn(t('cal.start'),"startDay('"+safeId(m.id)+"',"+x.meso.d+','+x.meso.w+')','primary'):uiBtn(t('cal.openIt'),see,'primary'))+
    uiBtn(t('cal.move'),'calMoveOn('+key+')','')+'</div></div>';
}
function calUnfold(k){calNav().op=k;render()}
function calMoveOn(key){calNav().mv=key;render()}
function calMoving(key){
  const x=calSubject(typeof key==='string'?{id:key}:key);
  return'<div class="card cal-pn cal-mv"'+(x?sportAttr(x.sport):'')+'><h3>'+esc(t('cal.whereT'))+'</h3><p class="sm muted">'+esc(t('cal.whereB',{name:x?calName(x):''}))+'</p>'+uiBtn(t('cal.stay'),'calMoveOn(null)','')+'</div>';
}
