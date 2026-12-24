/* OVERHUMAN — one programme as it is shown on "My programs": the card of the one
   that is on, a row of the list, and the programme opened.

   One look for every kind — a block of weeks, days in turn with no end, a block
   with a record to peak for, a single workout done without a plan. Each line
   stands only when the programme has it: a goal, weeks, the next day, the last
   workout. Nothing is guessed: the goal is the lifter's own words (planLook) or
   the record they set out for (plan-peak.js).

   Ivan, 24 Dec, of the live mock-up «my-programs-live-2»: «Мені виглядає кльово…
   можеш запускати». The page these stand on is ui/screen-plans.js. */

/* The tile a folder or a programme is known by: its icon, in its colour. */
function planTile(ic,color){
  return'<span class="k-ic pltile"'+(color?' data-c="'+color+'"':'')+' aria-hidden="true">'+icon(ic,20)+'</span>';
}
/* A record being prepared for: set, not stopped, its test still ahead. */
function planPeakOn(m){const p=m.peak;return p&&!p.off&&!p.done&&(p.lifts||[]).length&&p.test>=today()?p:null}
const planPic=(m,look)=>planTile(look.icon||(planPeakOn(m)?'trendUp':m.plain?'repeat':'meso'),look.color);
function planGoalText(m){
  const own=planLook(m).goal, p=planPeakOn(m);
  return[own,p&&t('plans.goalPeak',{name:p.lifts.map(exTitle).join(', '),date:fmtDate(p.test,{day:'numeric',month:'long'})})].filter(Boolean).join(' · ');
}
/* The weeks as a bar: the ones done are full, the one it is in by its days. A plan with no end has none. */
function planBar(m,st,small){
  if(!st.weeks)return'';
  let h='';
  for(let i=1;i<=st.weeks;i++){
    const f=i<st.week||st.s==='done'||mesoFinished(m)?100:i===st.week?Math.round(st.day/Math.max(1,st.days)*100):0;
    h+='<i>'+(f?'<b style="width:'+f+'%"></b>':'')+'</i>';
  }
  return'<span class="plbar'+(small?' s':'')+'" aria-hidden="true">'+h+'</span>';
}
/* The lines under a programme's name, as text; the bar comes after them. */
function planLines(m,st){
  const out=[], goal=planGoalText(m), last=m.active?'':planLastDone(m), word=(k,c)=>'<span class="plst '+c+'">'+esc(t(k))+'</span>';
  const week=st.weeks&&!mesoFinished(m)?t('train.planAtWeek',{w:st.week,of:st.weeks}):'';
  if(goal)out.push(esc(goal));
  if(m.plain)out.push(esc([t('plans.inTurn',{n:m.days.length})].concat(m.days.length>1?[t('plans.nextIs',{n:Math.max(0,weekRecDay(m,st.week).day)+1})]:[]).join(' · ')));
  if(st.s==='active')out.push(word('plans.stActive','on')+(week?' · '+esc(week):''));
  else if(st.s==='stopped')out.push(word('plans.stStopped','warn')+' · '+esc(week));
  else if(st.s==='done')out.push(word('plans.stDone','')+' · '+esc(t('plans.weeksN',{n:st.weeks})));
  else if(st.weeks)out.push(esc(t('plans.perWeek',{n:m.days.length})+' · '+t('plans.weeksN',{n:st.weeks})));
  if(last)out.push(esc(t('plans.last',{date:fmtDate(last)})));
  return out.map(x=>'<span class="k-sub">'+x+'</span>').join('')+
    ((st.s==='active'||st.s==='stopped')&&(st.week>1||st.day)?planBar(m,st,true):'');
}
/* A row: the grip to drag it by, the programme itself — a tap opens it — and its actions. */
const planGrip=()=>'<span class="plgrip" aria-hidden="true">'+icon('drag',16)+'</span>';
function planRowBox(o){
  return'<div class="plrow'+(o.cls?' '+o.cls:'')+'" data-item="'+esc(o.id)+'"'+(o.attr||'')+'>'+planGrip()+
    '<button type="button" class="plgo" onclick="'+o.open+'">'+o.pic+'<span class="pltx"><b class="k-label">'+esc(o.name)+'</b>'+o.lines+'</span></button>'+
    '<button type="button" class="plmore" aria-label="'+esc(t('plans.itemMenu',{name:o.name}))+'" onclick="'+o.menu+'">'+icon('more',20)+'</button></div>';
}
function planRowHtml(m){
  const st=planStatus(m);
  return planRowBox({id:m.id,attr:' data-plan="'+esc(m.id)+'" data-st="'+st.s+'"',name:m.name,pic:planPic(m,planLook(m)),lines:planLines(m,st),
    open:"planOpen('"+m.id+"')",menu:"planSheet('"+m.id+"')"});
}
/* A workout done without a plan: what was in it is what tells it from another. */
function freeRowHtml(x,id){
  return planRowBox({id:id,cls:'plfrrow',attr:' data-free="'+esc(x.s.id)+'"',name:freeWorkoutName(x.s),pic:planTile('barbell',''),
    lines:'<span class="k-sub">'+esc((x.n>1?t('plans.freeTimes',{n:x.n})+' · ':'')+x.ex.map(exTitle).join(', '))+'</span>',
    open:"freeSheet('"+x.s.id+"')",menu:"freeSheet('"+x.s.id+"')"});
}
const planItemHtml=x=>x.m?planRowHtml(x.m):freeRowHtml(x.w,x.id);

/* ---------- the one that is on ---------- */
/* Its next day: {d, name, ex, sets, when, est}, or null when the block is over. The day is the one Sport recommends;
   the date is the calendar's: planned by hand, or where it will likely fall. */
function planNext(m){
  const w=mesoWeek(m), d=mesoFinished(m)?-1:weekRecDay(m,w).day; if(d<0)return null;
  const day=m.days[d], bare=dayBare(day.name), n=t('train.dayN',{n:d+1}), now=today();
  const i=calItems(now,addDays(now,13),'gym').find(x=>x.plan&&x.plan.meso&&x.plan.meso.id===m.id&&x.plan.meso.w===w&&x.plan.meso.d===d&&['planned','today','forecast'].indexOf(x.st)>=0);
  let when='';
  if(i){
    const date=fmtDate(i.date,{weekday:'short',day:'numeric',month:'short'});
    when=i.date===now?t('plans.dayToday',{date:date}):i.date===addDays(now,1)?t('plans.dayTomorrow',{date:date}):date.charAt(0).toUpperCase()+date.slice(1);
    if(i.st==='forecast')when+=' · '+t('plans.est');
  }
  return{d:d,w:w,when:when,name:bare&&bare!==n&&tr(bare)!==n?t('plans.dayName',{n:d+1,name:tr(bare)}):n,ex:day.slots.length,sets:sum(day.slots.map((_,si)=>plannedSets(m,d,si,w)))};
}
function planActiveCard(m){
  const st=planStatus(m), f=planFolderById(planFolderOf(m)), goal=planGoalText(m), nx=planNext(m), id="'"+safeId(m.id)+"'", over=mesoFinished(m);
  const line=over?t('plans.actDone'):st.weeks?[goal,t(goal?'train.planAtWeek':'plans.weekOf',{w:st.week,of:st.weeks}),t('plans.daysDone',{done:st.day,days:st.days})].filter(Boolean).join(' · '):
    [goal,t('plans.inTurnLong',{n:m.days.length})].filter(Boolean).join(' · ');
  const btn=(bid,cls,label,fn)=>'<button type="button" class="btn '+cls+'" id="'+bid+'" onclick="'+fn+'">'+esc(label)+'</button>';
  return'<section class="plact" id="plact" data-plan-on="'+esc(m.id)+'"><div class="placta"><div class="placth"><div class="grow"><span class="plactk"><b>'+esc(t('plans.stActive'))+'</b>'+
      (f?' · '+esc(t('plans.inFolder',{name:f.name})):'')+'</span><h3'+(m.name.length>34?' class="lg"':'')+'>'+esc(m.name)+'</h3></div>'+
      '<button type="button" class="plmore" aria-label="'+esc(t('plans.itemMenu',{name:m.name}))+'" onclick="planSheet('+id+')">'+icon('more',20)+'</button></div>'+
      planBar(m,st)+'<p class="plactl">'+esc(line)+'</p></div>'+
    '<div class="plactb">'+(nx?'<div class="plnx">'+(nx.when?'<span>'+icon('calendar',15)+esc(nx.when)+'</span>':'')+'<b>'+esc(nx.name)+'</b><span>'+
        esc(t('plans.offDaySub',{n:nx.ex})+' · '+t('plans.setsN',{n:nx.sets}))+'</span></div>':'')+
      '<div class="pltwo">'+(nx?btn('plstart','primary wkstart',t('desk.startDay',{n:nx.d+1}),'startDay('+id+','+nx.d+','+nx.w+')'):
        btn('plstart','primary',t('plans.goAgain'),"planDo('restart',"+id+')'))+btn('plopen','',t('plans.open'),'planOpen('+id+')')+'</div></div></section>';
}

/* ---------- the programme opened ----------
   On a phone a screen of its own; on a computer it stands beside the list (ui/desk-pages.js). */
function planOpen(id){
  if(document.body.classList.contains('dkp')){viewSet('plans.pick',id);deskCols();return}
  go('plan',{id:id});
}
function planDetailHtml(m,desk){
  const st=planStatus(m), w=st.week, id="'"+safeId(m.id)+"'", look=planLook(m), goal=planGoalText(m), nx=m.active?planNext(m):null, over=mesoFinished(m);
  const btn=(i,l,f,c)=>'<button type="button" class="k-btn'+(c?' '+c:'')+'" id="'+i+'" onclick="'+f+'">'+esc(l)+'</button>';
  const go=nx?btn('dkgo',t('desk.startDay',{n:nx.d+1}),'startDay('+id+','+nx.d+','+nx.w+')','primary'):over?btn('dkgo',t('plans.goAgain'),"planDo('restart',"+id+')','primary'):
    btn('dkgo',st.s==='stopped'?t('plans.goWeek',{w:w}):planLastDone(m)?t('plans.goOn'):t('plans.goStart'),"planDo('resume',"+id+')','primary');
  const word=st.s==='active'?t('plans.stActive'):st.s==='stopped'?t('plans.stStopped'):st.s==='done'?t('plans.stDone'):'';
  const how=m.plain?t('plans.inTurnLong',{n:m.days.length}):(over?t('plans.weeksN',{n:st.weeks}):t('plans.weekOf',{w:w,of:st.weeks}))+' · '+t('plans.perWeek',{n:m.days.length});
  return'<div class="dkplan"><div class="dkhd"><div class="k-main"><h3 class="k-title">'+esc(m.name)+'</h3>'+(goal?'<p class="plgoal">'+esc(goal)+'</p>':'')+
      '<span class="muted sm">'+esc([word,how].filter(Boolean).join(' · '))+'</span>'+(look.note?'<p class="muted sm plnote">'+esc(look.note)+'</p>':'')+'</div>'+
    (desk?'<button type="button" class="k-icon" id="dkmore" aria-label="'+esc(t('plans.itemMenu',{name:m.name}))+'" onclick="planSheet('+id+')">'+icon('more',20)+'</button>':'')+'</div>'+
    weekStrip(m,w)+'<div class="dkbtns pltwo">'+go+btn('dkedit',t('train.planEdit'),"planDo('edit',"+id+')')+'</div>'+
    '<div class="dkdays">'+m.days.map((d,i)=>{
      const n=d.slots.reduce((a,_,si)=>a+plannedSets(m,i,si,w),0), bare=dayBare(d.name), num=t('train.dayN',{n:i+1});
      return'<section class="card"><div class="dkhd"><div class="k-main"><h4>'+esc(num)+'</h4>'+(tr(bare)!==num?'<span class="muted sm">'+esc(bare)+'</span>':'')+'</div><span class="muted sm num">'+
          (nx&&nx.d===i?'<b class="plnext">'+esc(t('plans.nextTag'))+'</b> · ':'')+esc(t('plans.setsN',{n:n}))+'</span></div>'+
        (d.slots.length?d.slots.map((s,si)=>'<div class="dkslot">'+uiExBtn({id:s.exId,size:36,onclick:"go('ex',{id:'"+s.exId+"'})"})+'<span class="muted num">'+plannedSets(m,i,si,w)+'</span></div>').join(''):'<p class="muted sm">'+esc(t('desk.dayEmpty'))+'</p>')+'</section>'}).join('')+'</div></div>';
}
function viewPlan(p){
  const m=ST.mesos.find(x=>x.id===(p&&p.id)); if(!m)return uiScreen({body:''});
  return uiScreen({body:planDetailHtml(m),right:'<button type="button" class="iconbtn plain" id="plpagemore" aria-label="'+esc(t('plans.itemMenu',{name:m.name}))+'" onclick="planSheet(\''+safeId(m.id)+'\')">'+icon('more',20)+'</button>'});
}
