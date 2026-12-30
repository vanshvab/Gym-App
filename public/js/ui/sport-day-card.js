/* OVERHUMAN — today of a plan to a start, on the sport's own page: one card, what comes next, how the weeks grow
   (Ivan, 27 Dec, of the picture bih.png: «все виглядає гарно, мені подобається»; the same place the gym has its day card)

     sportDay(sc)    {html, id, start}: the card with the days ahead and the weeks; id: the calendar entry the card is about;
                     start: the card itself starts the run.
                     null with no plan in force, and the page is as it was
     spdChange(id)   another way today: on the treadmill, another day, a swap, left out, several days out

   What is planned and done is domain/calendar.js, the plan is domain/start-plan.js; here it is only drawn. An entry the
   person changed by hand is shown as they left it, never as the plan first had it. */

/* The sports whose card has Ivan's yes. */
const SPD_ON=['run','bike','swim'], SPD_ROWS=3, SPD_WEEKS=6;
/* Where the person runs, rides or swims: a standing choice per sport, kept with the other view choices. Indoors is the treadmill
   for a run and the trainer for a ride (Ivan, 28 Dec, of the picture bike-2026-12-28: «Все виглядає топ»); a swim is in a 25 m pool
   unless open water is chosen (the picture swim-2026-12-28). def: the place with no choice made, alt: the other one,
   k: the cardio kind each place starts (ui/cardio.js). */
const SPD_PL={run:{def:'out',alt:'treadmill',k:{out:'run',treadmill:'treadmill'}},bike:{def:'out',alt:'trainer',k:{out:'ride',trainer:'trainer'}},
  swim:{def:'pool',alt:'open',k:{pool:'pool',open:'openwater'}}};
const SPD_PLK={out:'spd.out',treadmill:'spd.tread',trainer:'spd.trainer',pool:'spd.pool',open:'spd.openW'};
const spdSc=sc=>SPD_PL[sc]?sc:'run';
const spdPlace=sc=>{sc=spdSc(sc);const P=SPD_PL[sc];return viewOf(sc+'.place',P.def)===P.alt?P.alt:P.def};
const spdT=(k,sc,o)=>t((SPD_W[sc]||{})[k]||k,o);
/* the ride's and the swim's own words beside the run's */
const SPD_W={bike:{'spd.where':'spd.where_bike','spd.whereSub':'spd.whereSub_bike','spd.noRun':'spd.noRun_bike','spd.nextOn':'spd.nextOn_bike','spd.nextTom':'spd.nextTom_bike','spd.seeNext':'spd.seeNext_bike','spd.clash':'spd.clash_bike','spd.swap':'spd.swap_bike','spd.onOut':'spd.onOut_bike'},
  swim:{'spd.where':'spd.where_swim','spd.whereSub':'spd.whereSub_swim','spd.noRun':'spd.noRun_swim','spd.nextOn':'spd.nextOn_swim','spd.nextTom':'spd.nextTom_swim','spd.seeNext':'spd.seeNext_swim','spd.clash':'spd.clash_swim','spd.swap':'spd.swap_swim'}};
/* what the row of the change sheet says that moves today to the other place, and the toast once it is moved */
const SPD_TO={out:'spd.onOut',treadmill:'spd.onTread',trainer:'spd.onTrainer',pool:'spd.onPool',open:'spd.onOpen'};
const SPD_SAID={run:{out:'spd.treadOff',treadmill:'spd.treadOn'},bike:{out:'spd.trainerOff',trainer:'spd.trainerOn'},swim:{pool:'spd.poolOn',open:'spd.openOn'}};
/* A distance of a workout: a swim's in metres, the rest in kilometres. */
const spdKmOf=(v,sp)=>sp==='swim'?t('splan.m',{n:fmtNum(Math.round(v*1000))}):splKm(v);

/* ---------- one planned workout ---------- */
/* The row of the plan an entry still is to the letter, or null: changed by hand, or not of this plan. */
function spdSlot(p,x){
  if(!x.prep||x.prep.id!==p.id)return null;
  const w=p.weeks.find(y=>y.w===x.prep.w), s=w&&(w.slots||[]).find(y=>y.s===x.prep.s); if(!s)return null;
  const flat=l=>JSON.stringify(stwFlat(l||[]).map(y=>[y.k,y.dur.t,y.dur.v,y.tgt?[y.tgt.m,y.tgt.lo,y.tgt.hi]:0])), e=prepEntry(p,w,s);
  return x.src===e.src&&x.kind===e.kind&&x.dist===e.dist&&x.dur===e.dur&&flat(x.steps)===flat(e.steps)?s:null;
}
/* A target in the person's own numbers; on the treadmill a pace is a speed. */
function spdAim(by,a,sp,date,at){
  if(by==='pace'&&sp==='run'&&(at||spdPlace())==='treadmill'){
    const r=stwAbs({m:'pace',lo:a[0],hi:a[1]},sp,date), v=m=>fmtNum(Math.round(m*36)/10);
    if(r)return t('spd.kmh',{v:v(r.lo)+'–'+v(r.hi)});
  }
  return splAim(by,a,sp,date);
}
/* {n, work, rest, warm, cool} of a tempo or interval workout, null for an easy one. */
function spdParts(s){
  if(!s.st||s.k==='easy'||s.k==='long')return null;
  const w=s.st[s.st.length-2], rep=Array.isArray(w[1])&&s.f!=='fart';
  return{n:rep?w[0]:1,work:rep?w[1][0]:s.f==='fart'?null:w,rest:rep?w[1][1]:null,warm:s.st[0],cool:s.st[s.st.length-1]};
}
/* {name, km, min, what: the goal in words, note, n, len}: what the card and the rows say of an entry. */
function spdOf(p,x,at){
  const sp=x.sport;
  if(x.kind==='race')return{name:t('splan.race'),km:x.dist||p.goal.km,min:null,what:p.goal.sec?t('spd.raceIn',{v:splClock(p.goal.sec)}):splWhat(p.goal.km),race:true};
  const s=spdSlot(p,x);
  if(!s){const c=calPlan(x);return{name:x.kind&&!x.name?splName(x.kind,sp):calName(x),km:c.dist,min:c.min,what:'',line:calLine(x)}}
  const by=(p.by||{})[sp], q=spdParts(s), o={name:splSlotName(s,sp),km:s.km,min:s.min,note:'',slot:s};
  if(s.f==='walk')return Object.assign(o,{km:0,what:stfWalkSub(s),note:t('sfree.walkNote')});
  if(s.f==='learn')return Object.assign(o,{name:t('sfree.learnName'),what:stfLearnSub(s),note:t('sfree.learnNote')});
  if(!q){
    const a=s.st&&by&&by!=='min'?spdAim(by,[s.st[0][2],s.st[0][3]],sp,x.date,at):'';
    return Object.assign(o,{what:s.k==='long'&&s.st&&s.st.length>1?splSub(p,s,x.date):a||t('splan.feelEasy'),note:a?t('spd.talk'):''});
  }
  if(!q.work)return Object.assign(o,{what:splSub(p,s,x.date),note:t('spd.parts1',{warm:splLen(q.warm),cool:splLen(q.cool)})});
  const len=splLen(q.work), a=q.work[2]==null?'':spdAim(by,[q.work[2],q.work[3]],sp,x.date,at);
  return Object.assign(o,{n:q.n,len:len,what:!a?splSub(p,s,x.date):q.n>1?t('splan.parts',{n:q.n,len:len,aim:a}):t('splan.part',{len:len,aim:a}),
    note:q.rest?t(sp==='swim'?'spd.partsN_swim':'spd.partsN',{warm:splLen(q.warm),rest:splLen(q.rest),cool:splLen(q.cool)}):t('spd.parts1',{warm:splLen(q.warm),cool:splLen(q.cool)})});
}

/* ---------- the card ---------- */
/* A figure on its line, the number large. */
const spdFig=(text,v)=>'<div>'+esc(text).replace(esc(String(v)),'<b>'+esc(String(v))+'</b>')+'</div>';
const spdTime=m=>{m=Math.round(m);if(m<60)return spdFig(t('spd.min',{n:m}),m);const v=Math.floor(m/60)+':'+String(m%60).padStart(2,'0');return spdFig(t('spd.hours',{v:v}),v)};
function spdHero(p,cls,day,name,mid,act){
  return'<div class="hero dc dy spt '+cls+'" id="spdcard"'+sportAttr(p.sports[0])+'><div class="dy-pic" aria-hidden="true"><img src="'+sportBigSrc(p.sports[0])+'" alt="" decoding="async"></div><div class="dy-in"><div class="dy-n">'+esc(day)+'</div>'+
    dyName(name)+mid+'</div>'+act+'</div>';
}
const spdBtn=(label,go,cls,id)=>'<button type="button" class="btn '+(cls||'')+'"'+(id?' id="'+id+'"':'')+' onclick="'+uiAttr(go)+'">'+esc(label)+'</button>';
const spdGo=x=>"go('calItem',{id:"+calArg(x.id)+"})";
const spdDayN=p=>today()<p.from?t('spd.begins',{date:splDay(p.from)}):t('spd.weekOf',{n:p.weeks[splNow(p)].w,all:p.weeks[p.weeks.length-1].w});
function spdPin(sc){
  sc=spdSc(sc);
  return'<button type="button" class="gy-at" id="spdplace" onclick="spdPlaceSheet(\''+sc+'\')"><span class="gy-pin" aria-hidden="true">'+icon('pin',18)+'</span><b>'+esc(t(SPD_PLK[spdPlace(sc)]))+'</b>'+icon('fwd',14)+'</button>';
}
/* The same place on the sport's page with no plan's card on it, over its Start (ui/screen-sport.js sportGo): a planned ride of
   the calendar or a ride of one's own starts where it says. '' for a sport with no places, or while a session runs. */
function spdPinFree(sc){
  if(!SPD_PL[sc]||smoRun())return'';
  const k=cardioPicked(sc).k, v=spdPlaceOfK(sc,k);
  return'<button type="button" class="gy-at spd-pin" id="spdplace" onclick="cardioKindSheet(\''+sc+'\')"><span class="gy-pin" aria-hidden="true">'+icon('pin',18)+'</span><b>'+esc(v?t(SPD_PLK[v]):cardioName(k))+'</b>'+icon('fwd',14)+'</button>';
}
/* the place whose Start opens this kind, '' for a kind of no place (an air bike, a rower) */
const spdPlaceOfK=(sc,k)=>{const P=SPD_PL[spdSc(sc)];return Object.keys(P.k).find(x=>P.k[x]===k)||''};
/* Today's run is started here: the clock opens on the place chosen above and the result is tied to this very entry (cardioOpen,
   ui/cardio.js). A session that is running is opened, never started over. */
const spdStart=x=>{const sc=spdSc(x.sport);return"cardioOpen({k:'"+SPD_PL[sc].k[spdPlace(sc)]+"',plan:"+calArg(x.id)+"})"};
function spdRun(p,i){
  const x=i.plan, o=spdOf(p,x), done=!!i.fact, steps=x.src==='stw'&&stwFlat(x.steps).length>1;
  const figs=(o.km>0?x.sport==='swim'?spdFig(spdKmOf(o.km,'swim'),fmtNum(Math.round(o.km*1000))):spdFig(t('spd.km',{v:splN(o.km)}),splN(o.km)):'')+(o.min>0?spdTime(o.min):'')+(o.n>1?spdFig(t(o.slot.k==='int'?'spd.fast':'spd.firm',{n:o.n,len:o.len}),o.n):'');
  const box=done?formTwo(x,i.fact):(o.what?'<b>'+esc(o.race?o.what:t('spd.goal',{what:o.what}))+'</b>':'')+(steps?calGraph(x,40):'')+(o.note?'<small>'+esc(o.note)+'</small>':'');
  const act=done?spdBtn(t('form.open'),calFactOpen(i.fact))+(o.race?'':spdBtn(x.feel?t(SPL_FEEL[x.feel]):t('spown.feelQ'),"go('splanFeel',{id:"+calArg(x.id)+'})','','spdfeel')):(o.race?spdBtn(t('spd.open'),spdGo(x),'primary wkstart','spdopen'):spdBtn(smoRun()&&smoRun().c?cardioEntryOf(x.sport):t('cardio.begin'),spdStart(x),'primary wkstart','spdstart')+spdBtn(t('spd.change'),'spdChange('+calArg(x.id)+')','','spdchange'));
  return spdHero(p,done?'done':'',spdDayN(p),o.name,(i.st==='today'?'':'<div class="spd-st">'+calChip(i.st)+'</div>')+(o.race||done?'':spdPin(x.sport))+'<div class="dc-fig">'+figs+'</div>',
    (done||o.race?box?'<div class="spd-goal">'+box+'</div>':'':
      '<button type="button" class="spd-goal" id="spdgoal" onclick="'+uiAttr(spdGo(x))+'">'+(box||'<b>'+esc(o.line||t('spd.open'))+'</b>')+icon('fwd',16)+'</button>'+wxLine(x.sport,x.date,x.id))+'<div class="dy-act'+(o.race?' one':done?' two':'')+'">'+act+'</div>');
}
/* A day with no run in it: strength, a run left out, or nothing; and the run that comes. */
function spdRest(p,out,next){
  const T=today(), gym=calItems(T,T,'gym').some(i=>i.st!=='skipped'), o=next&&spdOf(p,next.plan), sc=p.sports[0];
  const n=next?'<div class="dy-next"><span>'+esc(next.date===addDays(T,1)?spdT('spd.nextTom',sc):spdT('spd.nextOn',sc,{day:calDate(next.date,1)}))+'</span><b>'+esc(o.km>0?t('spd.nextLine',{name:o.name,km:spdKmOf(o.km,sc)}):o.name)+'</b></div>':'<div class="dy-next">'+esc(t('spd.noNext'))+'</div>';
  const act=(out?spdBtn(t('cal.restore'),'calSkipDo('+calArg(out.id)+',false)','','spdback'):'')+(next?spdBtn(spdT('spd.seeNext',sc),spdGo(next.plan),'','spdnext'):'');
  return spdHero(p,'off',spdDayN(p),out?t('spd.leftOut'):gym?t('spd.gymDay'):spdT('spd.noRun',sc),n,act?'<div class="dy-act one">'+act+'</div>':'');
}

/* ---------- what comes, and how the weeks grow ---------- */
function spdAhead(p,runs){
  const T=today(), rows=runs.map(function(i){
    const x=i.plan, o=spdOf(p,x), bars=o.race?[[1,31]]:o.slot?splProf(o.slot):[[1,16]];
    return{date:i.date,html:splRow({date:i.date,num:1,pic:splBars(bars,'var(--sport)'),name:o.name,sub:o.race?splWhat(p.goal.km):o.what||o.line,v:o.km>0?spdKmOf(o.km,p.sports[0]):o.min>0?splHM(o.min):'',v2:o.km>0&&o.min>0?splHM(o.min):'',go:spdGo(x)})};
  }).concat(splGym({from:addDays(T,1)},1)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).slice(0,SPD_ROWS);
  return rows.length?'<div class="k-group" id="spdahead"><div class="spd-h"><h3>'+esc(t('spd.ahead'))+'</h3></div><div class="card spl-wk">'+rows.map(r=>r.html).join('')+'</div></div>':'';
}
/* Six weeks around this one. A week behind shows what was done in it, this one and those ahead what is planned. */
function spdWeeks(p){
  const sp=p.sports[0], T=today(), now=splNow(p), n=p.weeks.length, a=clamp(now-2,0,Math.max(0,n-SPD_WEEKS)), c=stfIs(p,'c25k')&&sp!=='swim', v=x=>c?t('sfree.minS',{n:fmtNum(x)}):spdKmOf(x,sp);
  const l=p.weeks.slice(a,a+SPD_WEEKS).map((w,k)=>{const i=a+k, end=addDays(w.from,6), past=end<T;return{i:i,w:w.w,past:past,km:c?stfTop(w):past?stpDone(sp,w.from,end):splWkKm(p,i)}}), top=Math.max(1,...l.map(r=>r.km));
  return'<div class="k-group" id="spdprog"><div class="spd-h"><h3>'+esc(t(c?'sfree.chart':'spd.prog'))+'</h3><span>'+esc(c?t('sfree.chartSub'):t('spd.progSub'))+'</span></div><div class="spd-ws">'+l.map(r=>
    '<button type="button" class="spd-w'+(r.past?' past':'')+'"'+(r.i===now?' aria-current="true"':'')+' aria-label="'+esc(t(r.past?'spd.wkDone':'spd.wkPlan',{n:r.w,km:v(r.km)}))+'" onclick="go(\'splan\',{sc:\''+sp+'\',w:'+r.i+'})"><small>'+esc(t('spd.wk',{n:r.w}))+'</small>'+
    '<span class="b"><i style="height:'+Math.max(r.km>0?8:0,Math.round(r.km/top*100))+'%"></i></span><b>'+esc(splN(r.km))+'</b></button>').join('')+'</div>'+
    (!c&&l.some(r=>r.past)?'<p class="spl-note">'+esc(t('spd.key'))+'</p>':'')+
    uiList([uiRow({raw:true,pic:uiPic('target'),label:esc(splPlanName(p)),sub:esc(t('spd.goalSub',{date:splDay(p.to),left:splLeft(p)})),chev:true,onclick:"splanOpen('"+sp+"')"})])+'</div>';
}

function sportDay(sc){
  if(SPD_ON.indexOf(sc)<0)return null;
  const p=stpOn(sc), T=today(); if(!p||p.to<T)return null;
  const own=i=>i.plan&&(i.plan.prep&&i.plan.prep.id===p.id||i.plan.id===String(p.race||'').slice(2));
  const all=calItems(T,p.to,sc).filter(own), day=all.filter(i=>i.date===T), ahead=all.filter(i=>i.date>T&&i.st!=='skipped');
  /* the run still to be done stands before one already done, and a run left out is the last to speak */
  const cur=day.find(i=>i.st==='today'||i.st==='ask')||day.find(i=>i.st!=='skipped'), out=cur?null:(day[0]||{}).plan||null, ask=splAskCard(p);
  return{id:cur?cur.plan.id:'',start:!!cur&&!cur.fact&&cur.plan.kind!=='race',html:'<div class="k-stack spd">'+(ask?'<div class="spl">'+ask+'</div>':'')+(cur?spdRun(p,cur):spdRest(p,out,ahead[0]))+'</div>',
    more:[spdAhead(p,ahead),spdWeeks(p)]};
}

/* ---------- no plan yet: one ready workout for today ----------
   Ivan, 29 Dec, of the picture bike-no-plan-new (sport-path-2026-12-28): «Одразу погоджую». Without a plan the page still opens on
   a card of today, as Runna and TrainerRoad do: one of our ready workouts (STW_TPL, domain/workout-build.js) with its shape, the place,
   Start and Another. Someone with no ride, run or swim in the last four weeks is offered the easy short one where the sport has one;
   everyone else the steady one. Nothing is written until its clock starts (cardioOpen put, ui/screen-cal.js). */
const SPD_FREE_DAYS=27;
function spdFreeKey(sc){
  const from=addDays(today(),-SPD_FREE_DAYS), back=sportList(sc).some(a=>a.date>=from);
  return!back&&STW_TPL.recovery&&STW_TPL.recovery.sports.indexOf(sc)>=0?'recovery':'endurance';
}
function sportFree(sc){
  if(SPD_ON.indexOf(sc)<0)return null;
  const k=spdFreeKey(sc), w=stwFromTpl(k,sc); if(!w)return null;
  const x={src:'stw',sport:sc,date:today(),steps:w.steps,name:calTplName(k,sc)}, min=Math.round(calGraphSecs(x).reduce((a,v)=>a+v,0)/60), r=smoRun(), on=r&&r.c;
  const go=on?'cardioOpen({})':"cardioOpen({k:'"+SPD_PL[sc].k[spdPlace(sc)]+"',put:'tpl|"+k+"|"+sc+"|1'})";
  const act=spdBtn(on?cardioEntryOf(sc):t('cardio.begin'),go,'primary wkstart','spdstart').replace('<button ','<button aria-label="'+esc(cardioEntryOf(sc))+'" ')+spdBtn(t('spd.other'),"go('calAdd',{sport:'"+sc+"',only:'ready'})",'','spdother');
  return{id:'',start:true,free:true,more:[],
    html:'<div class="k-stack spd">'+spdHero({sports:[sc]},'free',t('spd.free'),x.name,spdPin(sc)+'<div class="dc-fig">'+(min>0?spdTime(min):'')+'</div>',
      '<div class="spd-goal">'+(stwFlat(w.steps).length>1?calGraph(x,40):'<b>'+esc(t('spd.freeEasy'))+'</b>')+'<small>'+esc(t(sc==='swim'?'spd.freeEasy_swim':'spd.talk'))+'</small></div>'+wxLine(sc,today())+'<div class="dy-act">'+act+'</div>')+'</div>'};
}

/* ---------- another way today ---------- */
/* The place and the kind Start opens are one answer: the place picked here is the kind the start screen and the tiles open
   (cardioPicked, ui/cardio.js), and a kind of a place picked there moves the place here (cardioPick). Ivan, 29 Dec: «я не можу
   змінити, де я його треную». */
function spdPlaceTo(v,sc){
  sc=spdSc(sc);viewSet(sc+'.place',v);viewSet(cardioPickKey(sc),SPD_PL[sc].k[v]);closeSheet();haptic('tap');render();
  toast(t(SPD_SAID[sc][v]||SPD_SAID[sc][SPD_PL[sc].def]),{kind:'ok'});
}
/* free: from the page with no plan's card, where Start opens whatever kind was picked last; there the other kinds of the sport
   (an air bike, a stationary bike) are one more row away, and a kind of no place shows as picked. */
function spdPlaceSheet(sc,free){
  sc=spdSc(sc);
  const P=SPD_PL[sc], k=free?cardioPicked(sc).k:'', cur=free?spdPlaceOfK(sc,k):spdPlace(sc),
    row=(v,l)=>uiRow({raw:true,label:esc(t(l)),attr:'role="radio" aria-checked="'+(cur===v)+'"',end:cur===v?icon('check',18):'',onclick:"spdPlaceTo('"+v+"','"+sc+"')"}),
    more=free&&cardioOf(sc).length>2?uiRow({raw:true,label:esc(cur?t('spd.otherKind'):cardioName(k)),sub:cur?'':esc(t('spd.otherKind')),attr:cur?'':'role="radio" aria-checked="true"',end:cur?'':icon('check',18),chev:!!cur,onclick:"closeSheet();go('cstart',{mode:'"+sc+"'})"}):'';
  sheet('<h3>'+esc(spdT('spd.where',sc))+'</h3><p class="muted sm">'+esc(spdT('spd.whereSub',sc))+'</p><div role="radiogroup" aria-label="'+esc(spdT('spd.where',sc))+'">'+uiList([row(P.def,SPD_PLK[P.def]),row(P.alt,SPD_PLK[P.alt]),more].filter(Boolean))+'</div>');
}
function spdChange(id){
  const x=calGet(id), p=x&&stpOn(x.sport); if(!p)return;
  const sc=spdSc(x.sport), o=spdOf(p,x), a=calArg(id), P=SPD_PL[sc], to=spdPlace(sc)===P.alt?P.def:P.alt, row=(ic,l,s,go)=>uiRow({raw:true,cls:'wk-wrap',pic:uiPic(ic),label:esc(t(l)),sub:esc(s),chev:true,onclick:go});
  sheet('<h3>'+esc(t('spd.changeT',{what:o.km>0?t('spd.nextLine',{name:o.name,km:spdKmOf(o.km,sc)}):o.name}))+'</h3>'+uiList([
    row(sc,(SPD_W[sc]||{})[SPD_TO[to]]||SPD_TO[to],spdOf(p,x,to).what,"spdPlaceTo('"+to+"','"+sc+"')"),
    row('calendar','spd.move',t('spd.moveSub'),'calDays('+a+')'),
    stpSwaps(p,x).length?row('repeat',(SPD_W[sc]||{})['spd.swap']||'spd.swap',t('spd.swapSub'),'spdSwapSheet('+a+')'):'',
    row('pause','spd.skip',t('spd.skipSub'),'closeSheet();calSkipDo('+a+',true)'),
    row('warn','spd.hurt',t('spd.hurtSub'),"calPauseSheet(3,'skip')")].filter(Boolean)));
}
function spdSwapSheet(id){
  const x=calGet(id), p=x&&stpOn(x.sport); if(!p)return;
  sheet('<h3>'+esc(t('spd.swapT'))+'</h3>'+uiList(stpSwaps(p,x).map(r=>{const o=spdOf(p,r.x), km=o.km>0?spdKmOf(o.km,x.sport):'';
    return uiRow({raw:true,cls:'wk-wrap',label:esc(calDate(r.x.date,1)+' · '+o.name),sub:[km,r.clash?spdT('spd.clash',x.sport):'',WKO_ON.why&&r.meets?t(r.meets.kind==='race'?'wko.meetsRace':r.meets.near?'wko.meetsNear':'wko.meets',{day:calWd(r.meets.date),sport:wkaOther(x.sport,r.meets.date)}):''].filter(Boolean).map(esc).join('<br>'),chev:true,onclick:'spdSwapDo('+calArg(id)+','+calArg(r.x.id)+')'})})));
}
function spdSwapDo(a,b){
  const was=stpSwap(a,b);closeSheet();render(); if(!was.length)return;
  toast(t('spd.swapped'),{kind:'ok',action:{label:t('cal.undo'),fn(){calUndo(was);render()}}});
}
