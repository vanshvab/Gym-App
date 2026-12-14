/* OVERHUMAN — the cycle, recorded and shown
   First day, pain, flow. Marks on the weight chart. The day of the cycle,
   and the length of the last one — which is what widens the measurement
   window, the one place this touches the engine.

   WHAT THIS DELIBERATELY DOES NOT DO: program by phase. Not because the
   cycle does not matter, but because no number worth assigning comes out of
   the evidence (SEX-AND-CYCLE.md §5: across 78 studies the effect of phase
   on performance is −0.06, interval −0.16 to +0.04; the one meta-analysis
   that found more has 95% heterogeneity and rates its own confidence low),
   and because the phase cannot be known from a calendar anyway. The engine
   already adapts to the real day: a rep that drops stops sets being added,
   whatever week of the cycle it is. That is the individual approach every
   one of those reviews asks for.

   What the cycle DOES change here:
     - it explains a dip, next to it, when pain or bad sleep was logged;
     - it explains the scale. Water peaks on day one — about a third to half
       a kilogram on average, over a kilogram in some women in some cycles —
       and the expenditure measurement reads half a kilogram of water over a
       fortnight as 275 kcal a day of fat. Marking the first day on the chart
       is how a reader can see that for themselves;
     - it sets the measurement window to the last cycle's length.

   Privacy: everything here lives in the separate store (core/private.js),
   never in a backup. Kept: first days, and per day what the person chose to
   log — flow, pain, energy, mood, sleep, symptoms. No temperature, no tests.
   See SECURITY.md.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Day of the cycle, counting the first day of the last period as day 1.
   Null when nothing has been recorded, or when the last record is further
   back than any plausible cycle — a stale number is worse than none. */
function cycleDay(){
  const ps=(PRIV.periods||[]).slice().sort();
  if(!ps.length)return null;
  const last=ps[ps.length-1], n=dayGap(last,today())+1;
  return (n>=1&&n<=90)?n:null;
}
/* The lengths of the cycles there is evidence for: the gap between one first
   day and the next. */
function cycleLens(){
  const ps=(PRIV.periods||[]).slice().sort(), out=[];
  for(let i=1;i<ps.length;i++){
    const n=dayGap(ps[i-1],ps[i]);
    if(n>=15&&n<=90)out.push({from:ps[i-1],to:ps[i],n:n});
  }
  return out;
}

/* The card. Only for someone who has said they have a cycle: the question is
   asked of those it can concern, and the answer is already intimate. */
function cycleCard(){
  if(typeof hasCycle!=='function'||!hasCycle())return'';
  const d=cycleDay(), lens=cycleLens();
  const avg=lens.length?Math.round(lens.reduce(function(a,x){return a+x.n},0)/lens.length):null;
  let h='<div class="sectitle">Цикл</div><div class="card">';
  h+='<div class="spread"><div class="readout"><b class="num">'+(d?'День '+d:'—')+'</b>'+
    '<span>'+(avg&&d?'цикл ~'+avg+' дн.':cyStale()?esc(t('cycle.staleCard',cyStale())):(PRIV.periods||[]).length?esc(t('cycle.lenLater')):'перший день ще не записано')+'</span></div>'+
    '<button class="btn sm" onclick="cycleSheet()">Записати</button></div>';
  /* The cycle as a strip: one cell a day from the last first day, the first
     days of bleeding filled. The strip draws no forecast, and its note says
     only what it shows: the forecast itself lives in cycleTile() and the
     weekly report, so "nothing is predicted" here was untrue. */
  if(d){
    const n=Math.max(d,avg||28);
    let cells='';
    for(let i=1;i<=Math.min(n,45);i++){
      const date=addDays((PRIV.periods||[]).slice().sort().pop(),i-1);
      const rec=privDay(date)||{};
      const o=cyOpen(), inP=o&&o.end&&date>=o.start&&date<=o.end;
      const bleed=rec.flow>0||inP;
      cells+='<span class="cc'+(bleed?' bleed':'')+(i===d?' now':'')+'" title="'+esc(date)+'"></span>';
    }
    h+='<div class="cstrip">'+cells+'</div>'+
       '<div class="tiny dim" style="margin-top:6px">'+esc(t('cycle.stripNote'))+'</div>';
  }
  /* The lengths, when there are two or more first days. */
  if(lens.length)
    h+='<div class="tiny dim" style="margin-top:10px">Останні цикли: '+
      lens.slice(-6).map(function(x){return x.n+' дн.'}).join(' · ')+'</div>';
  /* The one place it touches the engine, said with the engine's own numbers:
     the window loopWindow() (domain/nutrition.js) uses, which is the last
     cycle that fits CYCLE_MIN–CYCLE_MAX (core/private.js), against the base
     window DIET.LOOP.window. It once printed this card's average (43) and 14. */
  h+='<p class="tiny muted" style="margin:12px 0 0">'+esc(cycleWindowNote())+'</p>';
  h+='<p class="tiny dim" style="margin:8px 0 0">Сети, вагу й калорії за днем циклу застосунок не міняє: із доказів не виводиться число, яке можна було б призначити. Просідання повторів рушій бачить сам, у цієї людини й цього тижня.</p>';
  return h+'</div>';
}

/* The window sentence: the length the expenditure measurement actually
   uses, or, before there is one, what it waits for. */
function cycleWindowNote(){
  const base=typeof DIET!=='undefined'&&DIET.LOOP?DIET.LOOP.window:null;
  const n=typeof lastCycleLen==='function'?lastCycleLen():null;
  return n?t('cycle.windowOn',{n:n,base:base}):t('cycle.windowOff',{n:base,min:CYCLE_MIN,max:CYCLE_MAX});
}
/* Periods logged, but the last first day is too old to count a day from
   (cycleDay() is null): what is known — the last period and how long ago —
   for the card and the sheet. null otherwise. */
function cyStale(){
  const ps=(PRIV.periods||[]).slice().sort();
  if(!ps.length||cycleDay()!=null)return null;
  const s=ps[ps.length-1], e=(PRIV.ends||{})[s]||null;
  return{range:cyRange(s,e),n:dayGap(s,today())};
}
/* A date for the cycle's lists: with its year when that is not this year. */
function cyDate(d){
  return d.slice(0,4)===today().slice(0,4)?fmtD(d):fmtDate(d,{day:'2-digit',month:'short',year:'numeric'});
}
/* A period as one range — "25–29 Apr" — written by the language's own range
   format; one date when no end was logged. */
function cyRange(s,e){
  if(!e||e===s)return cyDate(s);
  const o=s.slice(0,4)===today().slice(0,4)&&e.slice(0,4)===s.slice(0,4)?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'};
  const f=fmtDateOf(LOC(),o), a=new Date(s+'T00:00:00'), b=new Date(e+'T00:00:00');
  return typeof f.formatRange==='function'?f.formatRange(a,b):f.format(a)+' – '+f.format(b);
}
/* Settings says where the calendar is, in the design that is switched on. */
function cycleWhereNote(){
  return t('cycle.setWindow')+' '+(typeof ndOn==='function'&&ndOn()?t('cycle.whereNew',{tab:t('nd.tabHealth')}):t('cycle.whereOld'));
}

/* Record a day, the way Apple Health's cycle log does it: pick the day from
   the last week, mark it as a first day or not, then flow, pain, energy,
   mood, sleep and symptoms — each a row of labelled choices, never a bare
   0–3 that has to be decoded. */
let CYD=null;
const CY_FLOW=[['Немає',0],['Легка',1],['Помірна',2],['Сильна',3]];
const CY_PAIN=['Немає','Легкий','Помірний','Сильний'];
const CY_ENERGY=['Виснаження','Втома','Норма','Бадьорість','Повна сила'];
const CY_MOOD=[['calm','Спокійний'],['up','Піднесений'],['irritable','Дратівливий'],['anxious','Тривожний'],['low','Пригнічений'],['tearful','Плаксивий']];
/* Sleep's three answers are keys: through the old dictionary both "Нормально"
   and "Добре" became "OK", so English read Bad / OK / OK. */
const CY_SLEEP=['cycle.sleepBad','cycle.sleepOk','cycle.sleepGood'];
const CY_SYM=[['cramps','Спазми'],['back','Біль у спині'],['head','Головний біль'],['bloat','Здуття'],['breast','Чутливість грудей'],
  ['crave','Тяга до їжі'],['acne','Висипання'],['nausea','Нудота'],['insomnia','Безсоння']];
function cycleSheet(){
  if(!CYD||CYD>today())CYD=today();
  const rec=privDay(CYD)||{}, isStart=(PRIV.periods||[]).indexOf(CYD)>=0;
  const d=cycleDay(), lens=cycleLens(), avg=lens.length?Math.round(lens.reduce((a,x)=>a+x.n,0)/lens.length):28;
  const st=cyStale();
  /* The last seven days, today last: the day being logged is picked here. */
  let days='';
  for(let i=6;i>=0;i--){
    const dt=addDays(today(),-i), r=privDay(dt)||{}, st=(PRIV.periods||[]).indexOf(dt)>=0;
    const has=r.flow>0||r.pain>0||r.energy!=null||r.feel||r.sleep!=null||(r.sym&&r.sym.length);
    days+='<button class="cyday'+(dt===CYD?' on':'')+(st?' start':'')+'" onclick="CYD=\''+dt+'\';cycleSheet()">'+
      '<span>'+esc(new Date(dt+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,''))+'</span>'+
      '<b class="num">'+new Date(dt+'T00:00:00').getDate()+'</b><i class="'+(r.flow>0?'flow':has?'dot':'')+'"></i></button>';
  }
  const R=30,C=2*Math.PI*R,f=d?Math.min(1,d/avg):0;
  const seg=(items,cur,fn)=>'<div class="cyseg">'+items.map((t,i)=>'<button aria-pressed="'+(cur===i)+'" onclick="'+fn+'('+i+')">'+t+'</button>').join('')+'</div>';
  const drops=n=>{let x='';for(let i=0;i<3;i++)x+='<i class="'+(i<n?'f':'')+'">'+icon('drop',13,0,i<n)+'</i>';return'<span class="cydrops">'+x+'</span>'};
  const chip=(k,t,on,fn)=>'<button class="cychip" aria-pressed="'+on+'" onclick="'+fn+'(\''+k+'\')">'+esc(tr(t))+'</button>';
  let h='<h3>Цикл</h3>'+
    '<div class="cyhero"><span class="cyring"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="'+R+'" class="t"/>'+
      (d?'<circle cx="36" cy="36" r="'+R+'" class="a" style="stroke-dasharray:'+(C*f).toFixed(1)+' '+C.toFixed(1)+'"/>':'')+'</svg>'+
      '<b class="num">'+(d||'—')+'</b><small>'+esc(tr('день'))+'</small></span>'+
      '<div class="grow"><b>'+(d?esc(tr('День'))+' '+d+' '+esc(tr('циклу')):st?esc(t('cycle.staleHead',st)):esc(tr('Перший день ще не записано')))+'</b>'+
      '<span>'+(st?esc(t('cycle.staleGap',st)):lens.length?esc(tr('Середня довжина'))+' ~'+avg+' '+esc(tr('дн.')):esc(t('cycle.lenLater')))+'</span></div></div>'+
    '<div class="cydays">'+days+'</div>'+
    dtField('cy_d',{kind:'date',value:CYD,max:today(),label:'День',onpick:v=>{if(v&&v!==CYD){CYD=v;cycleSheet()}}})+
    cyPeriodBtns(isStart)+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Кровотеча'))+'</div><div class="cyseg">'+CY_FLOW.map(([t,n])=>
      '<button aria-pressed="'+((rec.flow||0)===n&&(n>0||rec.flow!=null))+'" onclick="cySet(\'flow\','+n+')">'+drops(n)+'<span>'+esc(tr(t))+'</span></button>').join('')+'</div></div>'+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Біль'))+'</div>'+seg(CY_PAIN.map(t=>esc(tr(t))),rec.pain,'cySetPain')+'</div>'+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Енергія'))+'<span>'+(rec.energy!=null?esc(tr(CY_ENERGY[rec.energy]||'')):'')+'</span></div>'+
      '<div class="cyen">'+CY_ENERGY.map((t,i)=>'<button aria-pressed="'+(rec.energy!=null&&i<=rec.energy)+'" aria-label="'+esc(tr(t))+'" onclick="cySet(\'energy\','+i+')"><i style="height:'+(30+i*14)+'%"></i></button>').join('')+'</div>'+
      '<div class="cyends"><span>'+esc(tr('Виснаження'))+'</span><span>'+esc(tr('Повна сила'))+'</span></div></div>'+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Настрій'))+'</div><div class="cychips">'+CY_MOOD.map(([k,t])=>chip(k,t,rec.feel===k,'cyMood')).join('')+'</div></div>'+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Сон'))+'</div>'+seg(CY_SLEEP.map(k=>esc(t(k))),rec.sleep==null?null:Math.round(rec.sleep/2),'cySetSleep')+'</div>'+
    '<div class="cyrow"><div class="cyl">'+esc(tr('Симптоми'))+'</div><div class="cychips">'+CY_SYM.map(([k,t])=>chip(k,t,(rec.sym||[]).indexOf(k)>=0,'cySym')).join('')+'</div></div>'+
    '<p class="tiny muted" style="margin:16px 2px 0">'+esc(tr('Усе це лежить в окремому сховищі на цьому телефоні й не потрапляє в резервну копію.'))+'</p>'+
    cycleList();
  sheet(h);
}
/* The period as two marks: its first day and its last. The last day is
   offered while a period is open — started within the last fortnight and not
   yet closed — and for any day after that start. */
function cyOpen(){
  const ps=(PRIV.periods||[]).slice().sort(), st=ps[ps.length-1];
  if(!st)return null;
  const ends=PRIV.ends||{};
  return{start:st,end:ends[st]||null};
}
function cyPeriodBtns(isStart){
  const o=cyOpen(), canEnd=o&&!isStart&&CYD>o.start&&dayGap(o.start,CYD)<=14;
  const isEnd=o&&o.end===CYD;
  let h='<div class="cybtns">'+
    '<button class="cystart'+(isStart?' on':'')+'" onclick="cyStart()">'+icon(isStart?'check':'drop',18)+
      '<span>'+esc(tr(isStart?'Перший день':'Почались'))+'</span></button>';
  if(canEnd||isEnd)h+='<button class="cystart end'+(isEnd?' on':'')+'" onclick="cyEnd()">'+icon(isEnd?'check':'close',18)+
      '<span>'+esc(tr(isEnd?'Останній день':'Закінчились'))+'</span></button>';
  h+='</div>';
  if(o&&o.end)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(tr('Останні місячні'))+': '+fmtD(o.start)+' – '+fmtD(o.end)+' · '+(dayGap(o.start,o.end)+1)+' '+esc(tr('дн.'))+'</p>';
  else if(o&&dayGap(o.start,today())<=14)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(tr('Тривають з'))+' '+fmtD(o.start)+' — '+esc(tr('обери день і натисни «Закінчились».'))+'</p>';
  return h;
}
function cyEnd(){
  const o=cyOpen(); if(!o)return;
  PRIV.ends=PRIV.ends||{};
  if(o.end===CYD)delete PRIV.ends[o.start];
  else{PRIV.ends[o.start]=CYD;
    /* the days after the end carry no flow */
    for(let d=addDays(CYD,1);d<=today();d=addDays(d,1)){const r=privDay(d);if(r&&r.flow>0)setPrivDay(d,{flow:0})}}
  setPrivDay(CYD,{});cycleSheet();render();
}
function cyStart(){
  if((PRIV.periods||[]).indexOf(CYD)>=0)removePeriod(CYD);
  else{addPeriod(CYD);setPrivDay(CYD,{flow:Math.max(1,(privDay(CYD)||{}).flow||1)})}
  cycleSheet();render();
}
function cySet(k,v){const r={};r[k]=((privDay(CYD)||{})[k]===v&&k!=='flow')?null:v;setPrivDay(CYD,r);cycleSheet();render()}
function cySetPain(i){cySet('pain',i)}
/* Sleep and energy share the five-step scale (0–4) of the questions after a
   workout (screen-finish.js), so either screen can write them and Strategy
   reads them the same. */
function cySetSleep(i){cySet('sleep',[0,2,4][i])}
function cyMood(k){setPrivDay(CYD,{feel:(privDay(CYD)||{}).feel===k?null:k});cycleSheet()}
function cySym(k){const s=((privDay(CYD)||{}).sym||[]).slice(),i=s.indexOf(k);if(i>=0)s.splice(i,1);else s.push(k);setPrivDay(CYD,{sym:s});cycleSheet()}
function cycleList(){
  const ps=(PRIV.periods||[]).slice().sort().reverse(), ends=PRIV.ends||{};
  if(!ps.length)return'';
  /* Each period with its start and end; a tap opens that day to change it. */
  return'<div class="sectitle" style="margin-top:22px">'+esc(tr('Місячні'))+'</div><div class="menu">'+
    ps.slice(0,12).map(function(d,i){
      const e=ends[d];
      /* No logged end: the open period says so; an older one shows the cycle
         that followed it (the import carries few ends, and eleven rows of
         "end not marked" said nothing). The year is written when it is not
         this year's. */
      const nx=i>0?ps[i-1]:null, gap=nx?dayGap(d,nx):0;
      const sub=e?(dayGap(d,e)+1)+' '+esc(tr('дн.')):!nx?esc(tr('кінець не позначено')):gap>=CYC.MIN_GAP&&gap<=CYC.MAX_GAP?esc(t('cycle.cycleLen',{n:gap})):'';
      return'<div class="cyper"><button class="grow" onclick="CYD=\''+d+'\';cycleSheet()"><b>'+esc(cyRange(d,e))+'</b>'+
        (sub?'<span>'+sub+'</span>':'')+'</button>'+
        delBtn('Прибрати ці місячні?','Перший і останній день буде видалено.',function(){removePeriod(d);if(PRIV.ends){delete PRIV.ends[d]}setPrivDay(d,{});cycleSheet();render()})+'</div>';
    }).join('')+'</div>';
}
function cycleFirstDay(){
  addPeriod(today());
  setPrivDay(today(),{flow:Math.max(1,(privDay(today())||{}).flow||1)});
  cycleSheet();render();
}
function cycleSet(k,v){
  const r={}; r[k]=v; setPrivDay(today(),r);
  cycleSheet();render();
}

/* ---------- the cycle in the rest of the app (rule E) ----------
   Everything below reads PRIV through the forecast (domain/cycle.js) and
   hands back a mark, a card or a sentence — never a date to a module that
   stores or sends anything. Only for someone who said she has a cycle. */
function cycleModelNow(){
  if(typeof hasCycle!=='function'||!hasCycle()||!(PRIV.periods||[]).length)return null;
  const ends=PRIV.ends||{};
  return cycModel(PRIV.periods.map(function(s){return{start:s,end:ends[s]||null}}));
}
function cycleNow(){
  const m=cycleModelNow(); if(!m)return null;
  const p=cycPredict(m,today());
  return{m:m,p:p,water:cycWaterSpans(m,p)};
}
/* The marks for the weight chart: a red line on a recorded first day, a
   grey one on a weigh-in taken in the days that carry water (5 before a
   period and its first 2), so a bump can be seen landing on them. */
function cycleMarks(pts){
  const c=cycleNow(); if(!c)return[];
  const ps=PRIV.periods||[], out=[];
  pts.forEach(function(p,i){
    if(!p.date)return;
    if(ps.indexOf(p.date)>=0)out.push({i:i});
    else if(cycWaterOn(c.water,p.date))out.push({i:i,c:'var(--fg-3)'});
  });
  return out;
}
/* The Cycle tile for Today's tile grid (docs/team/specs/day-status-placement.md:
   🎨B renders it, 🌸 fills it). Figure = the cycle day the cycle screen shows,
   the line = the next period as a range of days from the forecast (never one
   date the data does not hold), the ring = day / usual length. null without
   tracking or without a logged period. */
function cycleTile(){
  const c=cycleNow(); if(!c||!c.p||c.p.stale)return null;
  const p=c.p, tn=cycNum(today()), lo=cycNum(p.next.lo)-tn, hi=cycNum(p.next.hi)-tn;
  const sub=p.phase==='period'?t('cycle.onPeriod'):p.late>0?t('cycle.late',{n:p.late}):
    hi<=0?t('cycle.dueToday'):lo<=0?t('cycle.inUpTo',{n:hi}):t('cycle.inRange',{a:lo,n:hi});
  return{id:'cycle',title:t('cycle.title'),value:t('cycle.day',{n:p.day}),sub:sub,
    viz:{ring:Math.max(0,Math.min(1,p.day/p.len))},go:'cycleSheet()'};
}
/* For the diet check-in and the pace (domain/nutrition.js, owner A2): is
   this day one that carries cycle water? A yes/no, never a date. */
function cycleIsWaterDay(date){const c=cycleNow();return!!(c&&cycWaterOn(c.water,date||today()))}
/* A tape check-in taken on a water day says so, under its date. */
function cycleTapeNote(date){
  const c=cycleNow(); return c&&cycWaterOn(c.water,date)?t('cycle.tapeWater'):'';
}
/* The weekly report's line: only when the week held water days. */
function cycleWeekNote(from,to){
  const c=cycleNow(); if(!c)return'';
  const w=cycWeekContext(c.m,c.p,from,to);
  return w.water>0?t('cycle.weekWater',{n:w.water}):'';
}
