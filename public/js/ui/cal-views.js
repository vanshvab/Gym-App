/* OVERHUMAN — the training calendar a day or a month at a time (the week and the workout itself: ui/screen-cal.js)
   Ivan, 23 Dec: «Повинно бути кілька варіантів вибору вигляду для календаря. Дні, тижні, місяці»; of a day with
   several workouts: «перший значок і +1, +2». Every state comes from domain/calendar.js; nothing is worked out here. */

const CAL_VIEWS=['d','w','m'];
/* v in the screen's own params: how this opening asked for it ("Full calendar" on Sport opens the month); the kept choice stays. */
const calView=()=>{const n=NAV[NAV.length-1], v=n&&n.screen==='cal'&&n.params&&n.params.v;return CAL_VIEWS.indexOf(v)>=0?v:scopeOf('cal.view',CAL_VIEWS,'w')};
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
function calNavBar(mid,prev,next,go){
  go=go||'calStep';
  return'<div class="vcweek cal-nav"><button type="button" class="iconbtn" aria-label="'+esc(t(prev))+'" onclick="'+go+'(-1)">'+icon('back',16)+'</button>'+
    '<b>'+mid+'</b><button type="button" class="iconbtn" aria-label="'+esc(t(next))+'" onclick="'+go+'(1)">'+icon('fwd',16)+'</button></div>';
}
function calTo(d,keep){Object.assign(calNav(),{at:d,ws:weekStart(d),op:''},keep?{}:{mv:null});render()}
function calViewTo(v){const p=calNav(), at=calAt(p);p.mv=null;p.v='';p.at=at;p.ws=weekStart(at);viewSet('cal.view',v);render()}
/* A month opens on today when today is in it, else on its first day. */
function calMonthStep(d,by){
  const x=new Date(+d.slice(0,4),+d.slice(5,7)-1+by,1), f=iso(x), now=today();
  return now.slice(0,7)===f.slice(0,7)?now:f;
}
function calStep(by){
  const p=calNav(), v=p.mv?'m':calView(), at=calAt(p);
  if(v==='w')calWeek(addDays(calDay(p.ws)?weekStart(p.ws):weekStart(at),7*by));
  else calTo(v==='m'?calMonthStep(at,by):addDays(at,by),true);
  calSlide(by);
}
function calSlide(by){
  const e=document.querySelector('#view .cal-page,#view .cal-week');
  if(e&&e.animate&&!ntCalm())e.animate([{transform:'translateX('+by*18+'px)',opacity:.3},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'});
}
/* A finger drawn sideways turns the page, as the arrows do; the strip of sports and the edge of the screen keep theirs. */
const SWIPE_MIN=60;      // px across before it is a swipe at all
const SWIPE_EDGE=28;     // px at either edge that belong to the browser
const SWIPE_SLOPE=1.7;   // how much more horizontal than vertical it must be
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
const calBack=at=>at===today()?'':uiBtn(t('cal.toToday'),"calTo('"+today()+"',true)",'primary');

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
    html:calNavBar(esc(calLong(at)),'cal.prevDay','cal.nextDay')+calBack(at)+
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
  const see=calSee(i);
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

/* ---------- the open week on Sport ----------
   Ivan, 24 Dec: «І календар зроби відкритим блоком для кожного спорту». One block for Gym, Bike, Run and Swim, in place of the row
   in Manage and of the strip of load it grew out of: seven days, what is done (solid) and what was planned (dashed) of this sport,
   and quietly, in their own colours, the other sports of the day, so a hard run is not put after heavy legs. A tap opens the
   workout; on an empty day ahead it builds one for that day. calBlock(sc) only reads and returns the html. */
let CALB={};      // the week looked at: a place, not a choice, as in the calendar itself; a new day begins on its own week
function calBlockNav(){if(CALB.on!==today())CALB={on:today()};return CALB}
function calBlockStep(by){const p=calBlockNav();p.ws=addDays(calDay(p.ws)?p.ws:weekStart(today()),7*by);render();calSlide(by)}
/* The Monday of the week looked at. */
function calBlockWeek(){return CALB.on===today()&&calDay(CALB.ws)?CALB.ws:weekStart(today())}
/* The whole calendar opens on the month: the week is already on the page. */
function calBlockAll(sc){calOpen(CAL_SCOPES().indexOf(sc)>=0?sc:'all',{v:'m',at:calAt({ws:calBlockWeek()})})}
const calNew=(sc,d)=>CAL_SPORTS.indexOf(sc)<0?"go('calAdd',{sport:'other',sub:'"+sc+"',date:'"+d+"'})":STW_METRICS[sc]?"go('calEdit',{sport:'"+sc+"',date:'"+d+"'})":"go('calAdd',{sport:'"+sc+"',date:'"+d+"'})";
/* A day's load: done, planned, and whether something done could not be counted. */
function calDayLoad(items){
  const seen={}, F=items.reduce((o,i)=>o.concat(i.fact?[i.fact]:i.ask||[]),[]).filter(f=>{const k=f.k+f.id;return seen[k]?false:seen[k]=true}).filter(f=>f.k!=='mind').map(f=>calFactSize(f).load);
  return{a:F.reduce((s,v)=>s+(v||0),0),q:F.some(v=>v==null),p:items.reduce((s,i)=>s+(i.plan&&calPlan(i.plan).load||0),0)};
}
function calBlockDay(d,items,other,max,any,sc){
  const L=calDayLoad(items), T=today(), ahead=d>=T, miss=items.some(i=>i.st==='missed'), done=!miss&&items.some(i=>i.st==='done'||i.st==='more')&&items.every(i=>!i.plan||i.fact||i.st==='done'||i.st==='more'),   /* a done day carries a tick, as TrainingPeaks, Runna and TrainerRoad mark theirs (store screens, 28 Dec) */ n=v=>fmtNum(Math.round(v)), h=v=>{const y=Math.round(Math.max(3,v/max*44));return y+'px'+(y<18?';border-radius:'+Math.floor(y/3)+'px':'')},   /* a low bar keeps the shape of a bar, not of a pill */ bare=items.length&&!L.a&&!L.p;
  const load=L.q&&!L.a?t('form.unk'):L.a||L.p?t('cal.load',{v:n(L.a||L.p)}):'', kinds=other.map(calModeOf).filter((k,i,l)=>l.indexOf(k)===i);
  const say=calLong(d)+': '+(items.map(i=>(i.plan?calName(i.plan):calFactName(i.fact))+', '+t(CAL_ST[i.st])).join('; ')||t('cal.dayFree'))+(load?'; '+load:'')+
    (kinds.length?'; '+t('cal.also',{list:kinds.map(k=>SCOPE_LABEL[k]?SCOPE_LABEL[k]():smoName(k)).join(', ')}):'')+(!items.length&&ahead&&sc!=='meditate'?'. '+t(STW_METRICS[sc]?'build.title':'cal.add'):'');
  const go=items.length>1?"calDaySheet('"+d+"','"+sc+"')":items.length?calSee(items[0]):ahead&&sc!=='meditate'?calNew(sc,d):'', tag=go?'button type="button" onclick="'+go+'"':'div role="img"';
  return'<'+tag+' class="calb-c'+(d===T?' now':'')+(done?' done':'')+(items.length?'':' none')+'" data-d="'+d+'"'+(d===T?' aria-current="date"':'')+' aria-label="'+esc(say)+'"><small>'+esc(calWd(d))+'</small><b>'+(+d.slice(8))+'</b>'+
    (max?'<span class="fm-bar">'+(L.p?'<i class="ou" style="height:'+h(L.p)+'"></i>':'')+(L.a?'<i class="dn" style="height:'+h(L.a)+'"></i>':'')+(bare?'<span class="cal-ic">'+icon(smoIc(sc),18)+'</span>':items.length?'':'<i class="no"></i>')+'</span>':
      items.length?'<span class="cal-ic">'+icon(smoIc(sc),18)+'</span>':'')+
    (max?'<span class="calb-n'+(miss?' miss':'')+'">'+(L.q&&!L.a?'?':L.a||L.p?n(L.a||L.p):'–')+(items.length>1?'<i>×'+items.length+'</i>':'')+'</span>':'')+
    (any?'<span class="calb-o">'+kinds.slice(0,2).map(k=>'<span class="cal-ic"'+sportAttr(k)+'>'+icon(smoIc(k),13)+'</span>').join('')+'</span>':'')+'</'+(go?'button':'div')+'>';
}
/* What the days hold, a skipped plan aside. Meditation's sessions are no training: they stand in its own calendar alone. */
const calBlockItems=(from,to,sc)=>calItems(from,to,'all').filter(i=>i.st!=='skipped').concat(sc==='meditate'?mindSorted().filter(r=>r.date>=from&&r.date<=to)
  .map(r=>({date:r.date,t:null,plan:null,st:'done',fact:{k:'mind',id:r.id,date:r.date,sport:'meditate',rec:r,t:null},ask:null})):[]);
/* The workouts of these days whose load nothing measured, each once. */
const calUnread=items=>{const s={};items.forEach(i=>(i.fact?[i.fact]:i.ask||[]).forEach(f=>{if(f.k!=='mind'&&calFactSize(f).load==null)s[f.k+f.id]=1}));return Object.keys(s).length};
/* Gym puts more into the same block (ui/activity-block.js): o.top under the title, o.body in place of the week, o.end after it. */
function calBlock(sc,o){
  o=o||{};
  const T=today(), cur=weekStart(T), ws=calBlockWeek(), end=addDays(ws,6), all=calBlockItems(ws,end,sc), mine=all.filter(i=>calModeOf(i)===sc);
  const by=calByDay(mine), oth=calByDay(all.filter(i=>mine.indexOf(i)<0)), days=[0,1,2,3,4,5,6].map(k=>addDays(ws,k)), L=days.map(d=>calDayLoad(by[d]||[]));
  const max=Math.max.apply(null,L.map(x=>Math.max(x.a,x.p))), any=Object.keys(oth).length>0, un=calUnread(mine), lg=(c,k)=>'<span>'+c+esc(k)+'</span>';
  const anyDone=days.some((d,k)=>{const it=by[d]||[];return!it.some(i=>i.st==='missed')&&it.some(i=>i.st==='done'||i.st==='more')&&it.every(i=>!i.plan||i.fact||i.st==='done'||i.st==='more')});
  const legend=[anyDone?lg('<b class="calb-dk"></b>',t('cal.done')):'',max&&L.some(x=>x.a)?lg('<i class="dn"></i>',t('form.done')):'',max&&L.some(x=>x.p)?lg('<i class="ou"></i>',t('form.planned')):'',max?lg('',t('cal.loadT').toLowerCase()):'',any?lg(icon('other',13),t('cal.others')):''].join('');
  return'<section class="k-stack cal calb" aria-label="'+esc(t('cal.title'))+'"'+sportAttr(sc)+'><div class="calb-h"><h3 class="sectitle">'+esc(t('cal.title'))+'</h3>'+uiBtn(t('cal.full'),"calBlockAll('"+sc+"')",'ghost')+'</div>'+(o.top||'')+
    (o.body!=null?o.body:calNavBar(esc(calDate(ws)+' – '+calDate(end)),'cal.prev','cal.next','calBlockStep')+
    '<div class="cal-page fm-week">'+days.map(d=>calBlockDay(d,by[d]||[],oth[d]||[],max,any,sc)).join('')+'</div>'+
    (legend?'<div class="fm-lg">'+legend+'</div>':'')+(un?'<p class="tiny muted calb-u">'+esc(t('cal.unread',{n:un}))+'</p>':'')+(ws===cur?'':uiBtn(t('cal.thisWeek'),"calWeek('')",'')))+(o.end||'')+'</section>';   // under the days, so walking the weeks does not move them
}
/* A day with several workouts of the sport: which one. */
function calDaySheet(d,sc){
  const items=calBlockItems(d,d,sc).filter(i=>calModeOf(i)===sc);
  sheet('<h3>'+esc(calLong(d))+'</h3>'+uiList(items.map(i=>uiRow({raw:true,cls:'zn-row',pic:sportPic(sc),label:esc(i.plan?calName(i.plan):calFactName(i.fact)),sub:esc([t(CAL_ST[i.st]),calLine(i.plan,i.fact)].filter(Boolean).join(' · ')),chev:true,onclick:'closeSheet();'+calSee(i)}))
    .concat(d>=today()&&sc!=='meditate'?uiRow({raw:true,pic:uiPic('plus'),label:esc(t(STW_METRICS[sc]?'build.title':'cal.add')),chev:true,onclick:'closeSheet();'+calNew(sc,d)}):'')));
}
