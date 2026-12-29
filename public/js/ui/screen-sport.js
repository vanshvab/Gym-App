/* OVERHUMAN — Sport, Food and Analytics with their switches: the new design (beta;
   redesign T08, T10, T11, ia.md § 3–5).

   Compositions. Gym is the training screen as it is; Food's Diary and Strategy
   are the two screens as they are; Analytics' Gym is Progress as it is. What is
   new — cycling, running, swimming and the rest — is drawn from the person's
   own workouts (domain/endur-stats.js). What the app cannot compute yet (a
   plan, zones, records, load and form) is named as coming, never shown with a
   made-up number.

   Layer rule: files under domain/ and core/ never touch the DOM. */

const SPORT_SCOPES=['gym','bike','run','swim','other'];
const FOOD_SCOPES=['log','strategy','recipes','shop'];   // shop: the shopping list (Ivan, 28 Dec: «за рецептами зверху в слайдері»)
const STATS_SCOPES=['all','gym','bike','run','swim','other'];
const SCOPE_LABEL={gym:()=>t('nd.gym'),bike:()=>t('nd.bike'),run:()=>t('nd.run'),swim:()=>t('nd.swim'),other:()=>t('nd.other'),
  all:()=>t('nd.all'),log:()=>t('nd.log'),strategy:()=>t('nd.strategy'),recipes:()=>t('nd.recipes'),shop:()=>t('nd.shop')};
/* each mode's icon (ui/icons.js) — the segmented switch draws an icon and a name in every item */
const SCOPE_ICON={gym:'gym',bike:'bike',run:'run',swim:'swim',other:'other',all:'overall',log:'diary',strategy:'strategy',recipes:'recipes',shop:'bag'};
const scopeItems=list=>list.map(k=>[k,SCOPE_LABEL[k]?SCOPE_LABEL[k]():smoName(k),SCOPE_ICON[k]||smoIc(k)]);
/* The person's own modes (domain/sport-modes.js, Ivan 21 Dec: «щоб щось можна ховати, щось можна додавати»):
   Gym first, then the ones they keep on. A hidden mode leaves the switch here and in Analytics; its workouts stay. */
const sportScopes=()=>smoShown(), statsScopes=()=>['all'].concat(smoShown());
/* The tab Sport opens on until one is chosen: the person's main sport, first in their order (Ivan, 29 Dec: «виносити першим не зал,
   а primary sport»; smoMain is domain/sport-modes.js, set on the first launch). Gym where nothing says otherwise. */
const sportMain=()=>{const m=typeof smoMain==='function'?smoMain():'';return sportScopes().indexOf(m)>=0?m:'gym'};
/* A built-in sport's workouts; «Other» keeps only what no added mode claims. */
const sportList=sc=>sc==='other'?smoActs('other'):sportActs(actsAll(),sc);
/* What a switch shows: the stored choice, or the default — never written while drawing. */
function scopeOf(key,list,def){const v=viewOf(key,def);return list.indexOf(v)>=0?v:def}

/* ---------- Sport ---------- */
function viewSport(){
  const sc=scopeOf('sport.scope',sportScopes(),sportMain());
  const bar=uiScope({key:'sport.scope',items:scopeItems(sportScopes()),cur:sc,label:t('nd.scSport'),fit:true});
  /* in edit mode the modes editor sits under the switch and Done is the bottom bar (ui/sport-modes.js) */
  const ed=smoEditBlock();
  return bar+(sc==='gym'?(ed?'<div class="smo-gym-ed">'+ed+'</div>':'')+viewTrain()+smoFoot():sportIn(sc,uiBlocks([ed].concat(ENDUR_SPORTS.indexOf(sc)>=0?viewEndur(sc).concat(smoFoot()):smoPage(sc)))))+cedBar('sport');
}
/* The line under the wordmark for a Sport mode other than Gym (the Gym's is its plan, in app.js):
   the mode's name and its week in one figure. null where the Gym's own line applies. */
function sportBarSub(){
  const sc=scopeOf('sport.scope',sportScopes(),sportMain());
  if(sc==='gym')return null;
  const ws=weekStart(today()), w=smoSum(ENDUR_SPORTS.indexOf(sc)>=0?sportList(sc):sc==='meditate'?mindSorted():smoActs(sc),ws,addDays(ws,7));
  if(sc==='meditate')return w.n?t('smode.barMin',{s:smoName(sc),m:fmtNum(Math.round(w.dur))}):t('smode.barMinNone',{s:smoName(sc)});
  return w.n?t('nd.barWeek',{s:smoName(sc),h:fmtNum(Math.round(w.dur/6)/10)}):t('nd.barNone',{s:smoName(sc)});
}
/* The kind a new workout of the sport starts as, in the Activities form. */
const SPORT_FIRST={bike:'bike',run:'run',swim:'swim',other:'hike'};

function viewEndur(sc){
  const list=sportList(sc), T=today(), parts=[], pd=sportDay(sc), plan=sc==='other'?{now:'',next:'',facts:[]}:formToday(sc,pd);
  const td=list.find(a=>a.date===T&&plan.facts.indexOf(a.id)<0);
  /* no plan in force: today's card is one ready workout (sportFree, ui/sport-day-card.js), unless today is already done or planned */
  const day=pd||(!td&&!plan.now&&!sportPlanToday(sc)?sportFree(sc):null);
  const hero=!td?'':'<div class="hero"><div class="tiny dim">'+esc(t('nd.todayAct'))+'</div>'+
    '<h3 class="endname">'+esc(actCalled(td))+'</h3>'+
    '<div class="tiny muted">'+esc((td.dist?fmtNum(Math.round(td.dist*10)/10)+' '+t('nd.km')+' · ':'')+actTime(td.dur))+'</div>'+
    '<div class="k-stack endact">'+uiBtn(t('nd.details'),"actDetail('"+safeId(td.id)+"')",'')+'</div></div>';
  /* Today, planning ahead, the open week, the week in figures, the last ones (Ivan's order, 24 Dec); then the profile. */
  if(day)parts.push(day.html);
  /* Ivan, 29 Dec: «можна було б зробити простіше… з кращим флоу». What is done today stays together: the card with its Start, and
     right under it the quiet way to write down one already done; it stood under the programmes, half a page away. */
  if(day)parts.push(sportGo(sc,day));
  /* another day is better for this week's long one outside (ui/weather.js) */
  if(sc!=='other')parts.push(wxHint(sc));
  parts.push(plan.now?'<div class="fm-stack">'+plan.now+'</div>':'',hero);
  /* Form and Fitness stand right under what is done today, on every sport the same: under the card of a plan's day, else under Start
     (Ivan, 28 Dec, of the form and fatigue chart: «Воно має бути»; they stood under the history, 1500 px down). */
  const form=sc==='other'?'':formTiles(sc);
  if(day)parts.push(form,...day.more);
  const progs=day&&day.free?sportProgs(sc):'';
  if(progs)parts.push(progs);
  /* Ivan, 28 Dec: «Зроби їх такими, якими роблять їх найкращі застосунки». As Strava, Garmin Connect and Runna do: the one thing done now
     comes first (Start, with logging a finished one quiet under it), then planning ahead as rows to open, then the week. One primary button
     on the page; today's card of a plan has its own Start, and then the page's Start stands back. */
  parts.push(day?'':sportGo(sc,day),day?'':form,day||plan.now||sc==='other'?'':wxLine(sc,T),plan.next,sportPlan(sc,pd||progs),calBlock(sc));
  /* Nothing in this mode yet: say so and how it fills (a watch, or by hand). The action itself is the one row below. */
  if(!td&&!list.length)parts.push('<div class="card ndsoon ndempty"><p class="sm muted">'+esc(sc==='other'?t('nd.logOther'):t(connAny()?'nd.empty':'nd.emptyFile'))+'</p>'+
    (sc==='other'?'':'<div class="k-stack endact">'+connBtn('')+'</div>')+'</div>');
  if(list.length)parts.push(endurWeek(list,sc),'<div class="sectitle">'+esc(t('nd.recent'))+'</div><div class="card actlist">'+list.slice(0,5).map(actRowHtml).join('')+
      (list.length>5?'<button class="exmore" onclick="go(\'endurHist\',{sc:\''+sc+'\'})">'+esc(t('nd.allHist',{n:list.length}))+'</button>':'')+'</div>'+(sc==='other'?'':formSoonCard(sc)));
  /* the places of the workouts stand beside the workouts themselves, above the settings of the sport */
  const routes=routesEntry(sc); if(routes)parts.push(routes);      // real routes on a map (ui/screen-routes.js), off until Ivan has seen it
  if(typeof exploredRow==='function')parts.push(exploredRow(sc));                                    // My map (ui/screen-explored.js)
  /* The sport's profile and its settings sit behind one row (CLAUDE.md: «Settings and secondary information sit behind a tap»):
     thresholds, gear, weather, Garmin. An offer to update a threshold is a decision, so it stays on the page. */
  if(THR_MAIN[sc]){const offer=thrOfferCard(sc);if(offer)parts.push(offer)}
  parts.push(sportRaceRow(sc),sportSetRow(sc));
  /* All activities together live in Analytics · Overall (Ivan, 11 Dec): each mode has its own recent and history. */
  /* «Coming soon» left the page (29 Dec): records are being built in their own thread and will stand here with figures; a promise
     with nothing in it was one more card to read. */
  return parts.filter(Boolean);
}
/* The thresholds in figures for the row's line: «220 W · ≈ 164 bpm»; a threshold not known yet is left out. */
function thrBrief(sc){return[THR_MAIN[sc],'hr'].map(k=>{const n=thrNow(k,sc);return n.v?(n.est?'≈ ':'')+thrSay(k,n.v):''}).filter(Boolean).join(' · ')}
/* The next race of this sport stays on the page, a row above the settings: it is what the weeks lead to, not a setting. */
function sportRaceRow(sc){
  const R=calList().filter(x=>x.kind==='race'&&x.sport===sc&&!x.skip&&x.date>=today())[0]; if(!R)return'';
  const d=loadDiff(today(),R.date);
  return uiList([uiRow({pic:uiPic('calendar'),raw:true,label:esc(calName(R)+' · '+calDate(R.date)),sub:esc(d?t('zones.raceIn',{n:d}):t('cal.today')),chev:true,onclick:"go('calItem',{id:"+calArg(R.id)+"})"})]);
}
/* The row that opens the sport's profile and settings: what is behind it said in its line, the thresholds' figures first. */
function sportSetRow(sc){
  const sub=[THR_MAIN[sc]?thrBrief(sc)||t('nd.setThr'):'',GEAR_OPEN?t('nd.setGear'):'',wxRow(sc)?t('nd.setWx'):'',garminOffered()?GARMIN_NAME:''].filter(Boolean).join(' · ');
  return uiList([uiRow({pic:uiPic('sliders'),raw:true,label:esc(t('nd.setRow',{s:smoName(sc)})),sub:esc(sub),chev:true,onclick:"go('sportSet',{sc:'"+sc+"'})",attr:'id="sportset_row"'})]);
}
/* The sport's profile and settings, a screen of its own: the thresholds with their offer and the coming race, then what is managed. */
function viewSportSet(p){
  const sc=p&&ENDUR_SPORTS.indexOf(p.sc)>=0?p.sc:'other';
  const man=uiList([gearRow(sc),sc==='other'?'':wxRow(sc),
    !garminOffered()?'':uiRow({pic:uiPic('download'),raw:true,label:'<span translate="no">'+esc(GARMIN_NAME)+'</span>',sub:esc(typeof garminRowSub==='function'?garminRowSub():''),onclick:"go('garmin')",chev:true})].filter(Boolean));
  return uiScreen({title:t('nd.setRow',{s:smoName(sc)}),body:sportIn(sc,uiBlocks([thrProfile(sc),'<div class="k-group"><div class="sectitle">'+esc(t('nd.manage'))+'</div>'+man+'</div>']))});
}
/* The programmes right on the page while no plan is in force (Ivan, 29 Dec: «Одразу погоджую»): the same tabs and tiles as the
   programmes screen (ui/screen-start-set.js), so the first step to a plan is in sight, not behind a row. A tap that would begin a plan
   asks for room first, as splNew does; a tile that wants a typed distance opens the programmes screen, where its field is. */
function sportProgs(sc){
  if(STP_SPORTS.indexOf(sc)<0||splShut(sc))return'';
  const tab=splProgTab(), own="sportProgOwn('"+sc+"')";
  let h=tab==='free'?splFree(sc):tab==='mine'?splMine(sc):splProgs(sc,splDraft(sc));
  h=h.replace(/onclick="(?:splOwnGo|stfOwnGo)\(\)"/g,'onclick="'+own+'"').replace(/onclick="([^"]*)"/g,(m,js)=>/^(sportProgOwn|splanOpen)/.test(js)?m:'onclick="sportRoom(\''+sc+'\')&amp;&amp;('+js+')"');
  /* On the page the programmes are one strip to swipe, the best fit first and «Own» last (Ivan, 29 Dec: «складно… перевантажено»;
     «слайдером якимось плитками»): one card high instead of a second page under the first. «All» opens the same ones as a grid. */
  if(tab!=='mine'){const cut=h.indexOf('<div class="card spl-own">');const own=cut<0?'':h.slice(cut);h='<div class="sp-strip">'+(cut<0?h:h.slice(0,cut))+'</div>'+own}
  return'<div class="k-group" id="sportprogs"><div class="spd-h"><h3>'+esc(t('spd.progs'))+'</h3><button type="button" class="linkbtn" id="sportprogs_all" onclick="splNew(\''+sc+'\')">'+esc(t('spd.progsAll'))+'</button></div>'+
    '<div class="spl k-stack"'+sportAttr(sc)+'>'+splProgTabs()+h+'</div></div>';
}
function sportRoom(sc){if(splRoom(sc))return true;proOpen('start');return false}
function sportProgOwn(sc){if(!sportRoom(sc))return;splNew(sc);splOwnGo()}
/* Planning ahead, on every sport, with workouts or without, under what is done now (Ivan, 24 Dec: «Скласти одне тренування вже можна,
   але воно заховане: зроби видимим і очевидним»). Vanshvab, 29 Dec: «Plan Ahead… незручний… візуально привабливішим», «може, слайдером
   якимось плитками»; of the picture variants-bike (plan-ahead-2026-12-29) he chose the slider, with «Скласти своє» in sight: «виглядає
   окей». The ready workouts stand as cards to swipe, each with its name, its time and its shape, as a workout library is in Runna or
   TrainerRoad; a tap opens the same choice of day the library gives. The strip ends on «Build your own». Under it, rows: building one's
   own first, then the saved ones, the calendar, a plan to a start, the trainer. «All» opens the whole library of the sport.
   day: today's card is up and leads to the plan itself. */
function sportPlan(sc,day){
  /* the one today's card already offers when there is no plan (sportFree, ui/sport-day-card.js) goes last, so the strip opens on another */
  const free=typeof spdFreeKey==='function'?spdFreeKey(sc):'', keys=calTplKeys(sc).sort((a,b)=>(a===free)-(b===free)), mine=stwList().filter(w=>w.sport===sc).length, ready=keys.length;
  const row=(ic,l,sub,go,id)=>uiRow({raw:true,pic:uiPic(ic),label:esc(l),sub:esc(sub),chev:true,onclick:go,attr:id?'id="'+id+'"':''});
  const all="go('calAdd',{sport:'"+sc+"',only:'ready'})", build="go('calEdit',{sport:'"+sc+"'})";
  return'<div class="k-group" id="sportplan"><div class="spd-h"><h3>'+esc(t('nd.planT'))+'</h3>'+
      (ready?'<button type="button" class="linkbtn" id="sportplan_all" aria-label="'+uiAttr(t('cal.ready'))+'" onclick="'+uiAttr(all)+'">'+esc(t('nd.planAll'))+'</button>':'')+'</div>'+
    (ready?sportPlanStrip(sc,keys,STW_METRICS[sc]?build:''):'')+
    uiList([STW_METRICS[sc]?row('edit',t('build.own'),t('build.ownSub'),build,'sport_build'):'',
      mine?row('star',t('cal.mine'),t('cal.mineSub',{n:mine}),"go('calAdd',{sport:'"+sc+"',only:'mine'})"):'',
      ready?'':row('calendar',t('cal.add'),t(STW_METRICS[sc]?'cal.addSubOwn':'cal.addSub'),"go('calAdd',{sport:'"+sc+"'})"),
      day?'':splanRow(sc),
      sc==='bike'?trnLink()?trnRow():uiRow({pic:uiPic('bike'),label:t('nd.connectTrainer'),sub:t('nd.trainerSoon'),onclick:'void(0)',attr:'disabled'}):''].filter(Boolean))+'</div>';
}
/* The ready workouts of the sport, one card each: what it is called, how long it takes, its shape (calGraph, in the sport's own hue). */
function sportPlanStrip(sc,keys,build){
  const time=m=>m<60?t('spd.min',{n:m}):t('spd.hours',{v:Math.floor(m/60)+':'+String(m%60).padStart(2,'0')});
  const cards=keys.map(function(k){
    const w=calTplOnce(k,sc), name=calTplName(k,sc), x={src:'stw',sport:sc,date:today(),steps:w.steps,name:name}, min=Math.round(calGraphSecs(x).reduce((a,v)=>a+v,0)/60);
    return'<button type="button" class="pa-c" onclick="'+uiAttr("sportPlanTpl('"+sc+"','"+k+"')")+'" aria-label="'+uiAttr(t('nd.planCard',{name:name,time:min>0?time(min):''}))+'"><b>'+esc(name)+'</b><small>'+esc(min>0?time(min):'')+'</small>'+calGraph(x,28)+'</button>';
  });
  if(build)cards.push('<button type="button" class="pa-c pa-add" onclick="'+uiAttr(build)+'"><i>'+icon('plus',22)+'</i><b>'+esc(t('build.own'))+'</b></button>');
  return'<div class="pa-strip"'+sportAttr(sc)+'>'+cards.join('')+'</div>';
}
/* A ready workout from the page: the library's own choice of day (calTplSheet, ui/screen-cal.js), read for this sport. */
function sportPlanTpl(sc,k){haptic('tap');calBlockNav().sport=sc;calTplSheet(k)}
/* What is done now, first on the page: Start with a clock (ui/cardio.js) and, quiet under it, a workout that is already over.
   Today's card of a plan has its own Start; then only the quiet one stays here. */
function sportGo(sc,day){
  /* under today's card, which has its own Start, it is a quiet row: the card stays the one thing to do (29 Dec) */
  const own=day&&day.start||sportInCard(sc,day);
  return'<div class="k-stack" id="sportgo">'+(own?'':sportToday(sc)||cardioEntry(sc))+sportLogRow(sc,own)+'</div>';
}
/* Today's planned workout has its own card above (formToday, ui/screen-form.js): its Start stands in that card, as TrainerRoad's
   Load Workout and MySwimPro's Start Workout do (store screens, 28 Dec), and the page has no second Start under it. */
function sportInCard(sc,day){const x=sportPlanToday(sc);return!!x&&!smoRun()&&!(day&&day.id===x.id)}
/* A workout of this sport planned for today and not done yet: Start runs that one, named, so the run is the plan done (as the
   Today card of Runna or TrainerRoad does). One per day is offered; the calendar holds the rest. '' when there is none. */
function sportPlanToday(sc){
  const T=today();if(!CARDIO_MODE_GO[sc]||sc==='other')return null;
  const L=calLink(T).by;   // a finished one done, or waiting to be matched to it (ask): not a second start
  return calList().filter(x=>!x.off&&!x.skip&&!x.fact&&x.date===T&&x.sport===sc&&x.src!=='meso'&&!(L[x.id]||{}).fact&&!(L[x.id]||{}).ask).sort((a,b)=>(a.t==null?1e4:a.t)-(b.t==null?1e4:b.t))[0]||null;
}
/* One line on the smallest phone: the name is on the plan's own card above, so the button needs only its start. */
const sportShort=n=>{const a=Array.from(String(n||''));return a.length>22?a.slice(0,21).join('').trim()+'…':a.join('')};
function sportToday(sc){
  const x=sportPlanToday(sc), r=smoRun(); if(!x||r)return'';
  return'<div class="k-stack endact">'+sportStartBtn(sc,x)+'</div>';
}
function sportStartBtn(sc,x){
  return uiBtn(t('cal.startThis',{name:sportShort(calName(x))}),"cardioOpen({mode:'"+sc+"',plan:"+calArg(x.id)+"})",'primary cd-go',sportAttr(sc)+' id="cd_entry"');
}
/* The one place a workout is logged from, in the same place on every mode (Gym has its own logger). It writes down
   what is done, so it is the quiet button under Start. */
function sportLogRow(sc,quiet){
  const go="actSheet('"+SPORT_FIRST[sc]+"')";
  /* under today's card it is a row on a surface, not a second big button nor a loose line of text */
  if(quiet)return'<div id="sportlog">'+uiList([uiRow({pic:uiPic('plus'),raw:true,label:esc(t('nd.logAct')),sub:esc(t('nd.logSub')),chev:true,onclick:go})])+'</div>';
  return'<div class="k-stack endact" id="sportlog">'+uiBtn(t('nd.logAct'),go,'')+'</div>';
}
/* This week of the sport: workouts, time, distance, climb; time against last week.
   A week with nothing in it says so and when the last one was; it does not compare nothing with nothing. */
function endurWeek(list,sc){
  const ws=weekStart(today()), w=endurSum(list,sc,ws,addDays(ws,7)), p=endurSum(list,sc,addDays(ws,-7),ws);
  const hrs=v=>Math.round(v/6)/10;
  if(!w.n){
    const last=list.reduce((m,a)=>a.date>m?a.date:m,'');
    return'<div class="sectitle">'+esc(t('nd.week'))+'</div><div class="card ndsoon ndweek0"><p class="sm muted">'+esc(t('nd.weekNone',{d:fmtD(last).replace(/ /g,'\u00a0')}))+'</p></div>';
  }
  const d=hrs(w.dur)-hrs(p.dur);
  const swim=sc==='swim';
  const tiles=[{label:t('nd.workouts'),value:String(w.n)},
    {label:t('nd.time'),value:fmtNum(hrs(w.dur))+' '+t('nd.h'),sub:d||p.dur?t('nd.vsLast',{d:fmtSigned(Math.round(d*10)/10,1)||'0',u:t('nd.h')}):''}];
  if(w.dist)tiles.push({label:t('nd.distance'),value:swim?fmtNum(Math.round(w.dist*1000))+' '+t('nd.m'):fmtNum(Math.round(w.dist*10)/10)+' '+t('nd.km')});
  if(w.elev&&!swim)tiles.push({label:t('nd.climb'),value:fmtNum(Math.round(w.elev))+' '+t('nd.m')});
  return'<div class="sectitle">'+esc(t('nd.week'))+'</div>'+uiTiles(tiles);
}
/* One sport's whole history, by month, with the same rows. */
function viewEndurHist(p){
  const sc=p&&ENDUR_SPORTS.indexOf(p.sc)>=0?p.sc:'other', list=sportList(sc);
  let h='',mo='',body='';
  list.forEach(function(a){
    const m=a.date.slice(0,7);
    if(m!==mo){if(body)h+=body+'</div>';mo=m;
      const dt=new Date(a.date+'T00:00:00');h+='<div class="actmo">'+esc(dt.toLocaleDateString(LOC(),{month:'long'})+' '+dt.getFullYear())+'</div>';body='<div class="card actlist">'}
    body+=actRowHtml(a);
  });
  if(body)h+=body+'</div>';
  return uiScreen({title:t('nd.'+sc)+' · '+t('nd.history'),body:sportIn(sc,'<div>'+h+'</div>')});
}
/* What is coming to a screen, said once, with no figure in it. Not in the store apps: a store takes no placeholders
   (Ivan, 24 Dec). */
function ndSoon(text){
  if(storeApp())return'';
  return'<div class="card ndsoon"><b class="sm">'+esc(t('nd.soonT'))+'</b><p class="tiny muted">'+esc(text)+'</p></div>';
}

/* ---------- Food ---------- */
/* as: the mode to draw whatever the switch was left on, with Back above it: the `strategy` route, Strategy opened over
   another screen (ui/tabs.js TAB_PAGES). It writes nothing: Back finds the tab in the mode it was in. */
function viewFoodTab(as){
  const sc=as||scopeOf('food.scope',FOOD_SCOPES,'log');
  const bar=uiScope({key:'food.scope',items:scopeItems(FOOD_SCOPES),cur:sc,label:t('nd.scFood')});
  return bar+(as?uiBackRow():'')+(sc==='log'?viewFood():sc==='strategy'?viewStrategy():sc==='shop'?viewRcpShopTab():viewRcpCatalogue());
}
/* Under the catalogue (ui/screen-recipes.js): the person's own dishes (a saved food made of parts, ui/screen-food.js), each
   opening its recipe; a new one starts an empty recipe. */
function viewRecipes(){
  return'<div class="card ndsoon"><p class="sm muted">'+esc(t('nd.rcNone'))+'</p><div class="k-stack endact">'+uiBtn(t('nd.rcNew'),'openRecipe(null)','primary')+'</div></div>';
}

/* ---------- Analytics ---------- */
function viewAnalytics(){
  const sc=scopeOf('stats.scope',statsScopes(),endurAny(acts())?'all':'gym');
  const bar=uiScope({key:'stats.scope',items:scopeItems(statsScopes()),cur:sc,label:t('nd.scStats')});
  let h='';
  if(sc==='gym')h=viewProg();
  /* Overall is overall (Ivan, 11 Dec): the gym's volume block on top, the same function as in Gym */
  else if(sc==='all')h=uiBlocks([progVolBlock(),recapEntry(),progStrip('all'),activityCard(),actWeekCard(),formTiles('all'),triCard(),
    uiList([uiRow({pic:uiPic('heart'),raw:true,label:esc(t('nd.acts')),sub:esc(t('nd.actsSub')),onclick:"go('acts')",chev:true})])]);
  else h=sportIn(sc,uiBlocks(ENDUR_SPORTS.indexOf(sc)>=0?statsSport(sc):smoStats(sc)));
  /* the first-time tip (ui/guide.js): Analytics before the third workout */
  const tip=sc==='gym'||sc==='all'?guideTipProg():'';
  return bar+(tip?'<div class="gd-tipwrap">'+tip+'</div>':'')+h;
}
/* Time by week as columns: a scale on the left (0, half, top in hours), the hours written above each column, and a
   tap on a column — or the week's label — reads that week out underneath ("Week of 7 Dec · 1.7 h").
   Opens on this week. The readout is a reading, not a choice, so nothing is stored. */
function weeksChart(wk){
  const W=340,H=176,L=30,R=6,T=18,B=24,n=wk.length,hs=wk.map(x=>Math.round(x.dur/6)/10);
  let top=Math.max(1,Math.ceil(Math.max.apply(null,hs)*1.1));
  if(top>2&&top%2)top++;                                   // the half-way line lands on a whole number
  const step=(W-L-R)/n, bw=Math.min(step*.64,18), y0=H-B, span=y0-T, Y=v=>y0-v/top*span;
  const read=i=>t('nd.wkRead',{d:fmtD(wk[i].from),h:fmtNum(hs[i])});
  let g='';
  [0,.5,1].forEach(f=>{const v=top*f,y=Y(v).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity="'+(f?'.14':'.28')+'"/>'+
      '<text x="'+(L-6)+'" y="'+(+y+4)+'" font-size="11" text-anchor="end" fill="currentColor" opacity=".7">'+fmtNum(v)+'</text>'});
  g+=wk.map((x,i)=>{
    const h=hs[i],bh=h>0?Math.max(2,h/top*span):0,cx=L+i*step+step/2,last=i===n-1;
    const lab=h>0?'<text x="'+cx.toFixed(1)+'" y="'+(y0-bh-4).toFixed(1)+'" font-size="10.5" text-anchor="middle" fill="currentColor" opacity=".9">'+fmtNum(h>=10?Math.round(h):h)+'</text>':'';
    const dl=(n-1-i)%3===0?'<text x="'+(i===0?L:i===n-1?W-R:cx).toFixed(1)+'" y="'+(H-7)+'" font-size="11" text-anchor="'+(i===0?'start':i===n-1?'end':'middle')+'" fill="var(--fg-3)">'+esc(fmtD(x.from))+'</text>':'';
    return'<rect class="wkb" x="'+(cx-bw/2).toFixed(1)+'" y="'+(y0-bh).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="3" fill="'+(last?'var(--hi)':'color-mix(in srgb,var(--hi) 55%,transparent)')+'"'+'/>'+lab+dl+
      '<rect class="wkhit" x="'+(L+i*step).toFixed(1)+'" y="0" width="'+step.toFixed(1)+'" height="'+H+'" fill="transparent" role="button" tabindex="0" data-r="'+esc(read(i))+'" aria-label="'+esc(read(i))+'" onclick="sportWkPick(this)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();sportWkPick(this)}"/>';
  }).join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" aria-label="'+esc(t('nd.weeks12'))+'" style="color:var(--fg-2)">'+g+'</svg>'+
    '<p class="sm muted wkread" role="status" aria-live="polite">'+esc(read(n-1))+'</p>';
}
function sportWkPick(el){
  const svg=el.ownerSVGElement, hits=[].slice.call(svg.querySelectorAll('.wkhit')), bars=svg.querySelectorAll('.wkb'), i=hits.indexOf(el);
  bars.forEach((b,j)=>b.setAttribute('fill',j===i?'var(--hi)':'color-mix(in srgb,var(--hi) 55%,transparent)'));
  const out=svg.parentNode.querySelector('.wkread');if(out)out.textContent=el.getAttribute('data-r');
}
/* One sport: the last four weeks, and its time by week over twelve. */
function statsSport(sc){
  const list=sportList(sc), T=today(), parts=[recapEntry(),progStrip(sc)].filter(Boolean);
  if(!list.length)return parts.concat('<div class="card ndsoon"><p class="sm muted">'+esc(t('nd.empty'))+'</p><div class="k-stack endact">'+uiBtn(t('nd.logIt'),"actSheet('"+SPORT_FIRST[sc]+"')",'primary')+'</div></div>');
  /* The last 28 days, today included, under a title that says so (audit F14:
     "Last 4 weeks" were three weeks and the days of this one). */
  const s4=endurSum(list,sc,addDays(T,-27),addDays(T,1));
  const tiles=[{label:t('nd.workouts'),value:String(s4.n)},{label:t('nd.time'),value:fmtNum(Math.round(s4.dur/6)/10)+' '+t('nd.h')}];
  if(s4.dist)tiles.push({label:t('nd.distance'),value:sc==='swim'?fmtNum(Math.round(s4.dist*1000))+' '+t('nd.m'):fmtNum(Math.round(s4.dist*10)/10)+' '+t('nd.km')});
  parts.push('<div class="sectitle">'+esc(t('nd.sum4'))+'</div>'+uiTiles(tiles));
  const wk=endurWeeks(list,sc,12,T);
  parts.push('<div class="sectitle">'+esc(t('nd.weeks12'))+'</div><div class="card">'+weeksChart(wk)+'</div>');
  return parts.concat(sc!=='other'&&formTiles(sc)||ndSoon(t('nd.soonStats')));
}
