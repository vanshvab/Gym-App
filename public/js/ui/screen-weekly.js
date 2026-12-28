/* OVERHUMAN — screen: the weekly report
   A screen of its own on the kit (rule 12), reached from the progress tab,
   from the weekly push (?open=weekly) and from the archive; left with Back.

   Top to bottom: in short (the AI's words when it has written this week,
   the rules' otherwise), weight and pace, food against its target, volume
   per muscle against MEV / MRV, lifts up / holding / down, sleep and
   recovery from the watch, the week's body photos, and the decisions for
   next week, each with Apply. Every part says "No data" when the records
   do not carry it. Each figure shows the week before under it, so any two
   weeks compare by opening one of them from the archive.

   The summary arrives once per week (aiWeekly) and replaces the rules'
   version in place; nothing else waits on the network. Text is by key
   (data/strings/weekly.js). */
const WEEKLY_UI={week:'',ai:null,state:'rule'};
const WEEKLY_DAYS=['weekly.d0','weekly.d1','weekly.d2','weekly.d3','weekly.d4','weekly.d5','weekly.d6'];
const WEEKLY_LIFT={up:'weekly.liftUp',flat:'weekly.liftFlat',down:'weekly.liftDown'};
const WEEKLY_HOURS=[6,8,10,12,14,16,18,20,21];

const wkSigned=(x,dg)=>(x>0?'+':(x<0?'−':''))+fmtNum(Math.abs(x),{maximumFractionDigits:dg==null?2:dg});
const wkTime=h=>String(h).padStart(2,'0')+':00';
const wkRange=f=>fmtDate(f.week)+' – '+fmtDate(f.to);
/* The report's own header names the weekdays too: its week runs from the day
   after one report to the day before the next (Friday to Thursday by
   default), not Monday to Sunday as the Food tab's week does, and the dates
   alone left that to be guessed (audit U11). */
const WK_DAY={weekday:'short',day:'numeric',month:'short'};
const wkRangeDays=f=>fmtDate(f.week,WK_DAY)+' – '+fmtDate(f.to,WK_DAY);
const wkNone=title=>wkSec(title,uiList([uiRow({label:esc(t('weekly.noData')),raw:true})]));
/* A figure row: the number is what the row is for, so it reads first — the
   label's size and colour, not the grey of a side value. */
const wkNum=(v,cls)=>'<span class="wk-num'+(cls?' wk-'+cls:'')+'">'+esc(v)+'</span>';
const wkRow=(label,value,sub,cls)=>uiRow({label:esc(label),end:wkNum(value,cls),sub:sub?esc(sub):'',raw:true,cls:'wk-wrap'});
const wkNames=l=>l.join(', ');
/* Muscles inside a sentence are common nouns: lower case after the first
   word of a line, all lower case after a colon ("+1 set: biceps, calves"). */
const wkLow=x=>x.charAt(0).toLocaleLowerCase(LOC())+x.slice(1);
const wkMus=(ids,low)=>wkNames(ids.map((k,i)=>{const n=tr(mn(k));return low||i?wkLow(n):n}));
const wkExs=ids=>wkNames(ids.map(exTitle));

function viewWeekly(p){
  const cur=weeklyWindow(new Date()), from=p&&p.from||cur.from, isNow=from===cur.from;
  const f=weeklyFacts(from), prev=weeklyFacts(addDays(from,-7)), decs=isNow?weeklyDecShown(f):[];
  if(isNow&&WEEKLY_UI.week!==from)weeklyLoad(f,decs);
  /* The training week first, the way WHOOP's and Strava's weekly views open
     (Ivan, 28 Dec, of the picture beside them: «Виглядає ок, виглядає
     кльово»): three figures with the change from the week before, one
     sentence, the seven days, the weeks before; then what to change next
     week; then the muscles, lifts, sleep, and body and food as two tiles.
     Sections go straight into the page body: its gap sets every distance. */
  const body=[
    weeklyNavHTML(f,isNow),
    weeklyHeroHTML(f,prev,decs),
    '<div id="wkai" class="wk-flat">'+weeklyAiHTML(isNow)+'</div>',
    isNow?weeklyDecHTML(f,decs):'',
    weeklyFocusHTML(f,decs),
    weeklyVolumeHTML(f,prev),weeklyLiftsHTML(f),
    weeklyRecoveryHTML(f),weeklyBodyHTML(f,prev,isNow),weeklyPhotosHTML(f),
    uiList([
      isNow?uiRow({label:t('weekly.when',{day:t(WEEKLY_DAYS[weeklyPref().dow]),time:wkTime(weeklyPref().hour)}),chev:true,onclick:'weeklyWhen()'}):'',
      uiRow({label:t('weekly.archive'),chev:true,onclick:"go('weeklyArchive')"})]),
    '<p class="k-sub wk-src" id="wksrc">'+weeklySrcHtml(isNow)+'</p>',
    isNow&&!WEEKLY_UI.ai?proMark('weekly'):''].join('');
  setTimeout(function(){if(typeof hydratePhotos==='function')hydratePhotos()},0);
  return uiScreen({title:t('weekly.title'),body:body});
}
/* A section: its title a size up from the kit's, with a quiet note on the right. */
const wkSec=(title,inner,aside)=>'<div class="k-group"><div class="k-sec wk-h"><span>'+esc(title)+'</span>'+(aside?'<span class="wk-aside">'+esc(aside)+'</span>':'')+'</div>'+inner+'</div>';
const wkCard=(inner,cls)=>'<div class="k-list wk-card'+(cls?' '+cls:'')+'">'+inner+'</div>';
/* ✓ or ! in a rounded square, the line with its number first, the names under it. */
const wkLine=(ok,label,sub)=>'<div class="wk-li"><span class="wk-ic wk-'+(ok?'ok':'warn')+'" aria-hidden="true">'+(ok?icon('check',14):'!')+'</span>'+
  '<div class="wk-lt"><div class="wk-lh">'+esc(label)+'</div>'+(sub?'<div class="wk-ls">'+esc(sub)+'</div>':'')+'</div></div>';
/* The change under each figure, as Strava shows it — but against the average of
   the four weeks before, through cmpPeriod (domain/compare.js; the one rule for
   every comparison, Ivan 15 Dec). The report's week starts on the person's own
   day, so the days are moved to put its first day on a Monday and the rule's
   week columns are exactly the report's weeks. Sets and time take no colour. */
function wkCmp(f,key){
  const off=Math.round((new Date(f.week)-new Date(weekStart(f.week)))/864e5), mv=d=>addDays(d,-off);
  const series=[];
  for(let i=-28;i<=6;i++){const d=addDays(f.week,i), v=statsTotals(d,d)[key];if(v>0)series.push({date:mv(d),v:v})}
  const first=ST.sessions.reduce((m,x)=>x.date&&(!m||x.date<m)?x.date:m,'');
  const c=cmpPeriod({series:series,period:{by:'w',cols:6},unit:key==='minutes'?'time':'sets',today:mv(addDays(f.to,1)),since:first?mv(first):undefined});
  return c&&c.last&&c.last.from===mv(f.week)&&c.delta!=null?c:null;
}
function wkChip(c,fmt){
  if(!c)return'';
  const say=cmpSay(c,fmt).vs, d=Math.round(c.delta);
  const txt=c.dir==='same'||!d?t('weekly.chipSame'):(d>0?'+':'−')+fmt(Math.abs(d));
  return'<span class="wk-chip" aria-label="'+esc(say||'')+'">'+esc(txt)+'</span>';
}
const wkHm=m=>Math.floor(m/60)+':'+String(Math.round(m%60)).padStart(2,'0');

/* ---------- the training week ---------- */
function weeklyHeroHTML(f,prev,decs){
  const T=statsTotals(f.week,f.to);
  const fig=(label,value,unit,chip)=>'<div class="wk-fig"><div class="wk-fl">'+esc(label)+'</div><div class="wk-fv">'+esc(value)+(unit?'<small>'+esc(unit)+'</small>':'')+'</div>'+chip+'</div>';
  const plan=f.sessions.plan, cS=T.sets?wkCmp(f,'sets'):null;
  const figs='<div class="wk-figs">'+
    fig(t('weekly.figWorkouts'),String(T.workouts),plan?'/'+plan:'',T.workouts?wkChip(wkCmp(f,'workouts'),String):'')+
    fig(t('weekly.figTime'),T.minutes>0?wkHm(T.minutes):'—',T.minutes>0?t('weekly.hUnit'):'',T.minutes>0?wkChip(wkCmp(f,'minutes'),wkHm):'')+
    fig(t('weekly.figSets'),String(T.sets),'',wkChip(cS,String))+'</div>';
  /* One sentence, the number first (WHOOP: "Over this 7-day period…"), then what the rule allows to be said of it. */
  const vs=cS&&cmpSay(cS,v=>String(Math.round(v))).vs;
  const say=!T.sets?t('weekly.noWorkouts'):t('weekly.setsFirst',{n:T.sets})+(vs?' '+vs+'.':'');
  /* The seven days: sets each day, in the area's hue; a rest day a low grey step. */
  const days=[0,1,2,3,4,5,6].map(i=>{const d=addDays(f.week,i);return{d:d,n:statsTotals(d,d).sets}});
  const mx=Math.max(1,...days.map(x=>x.n));
  const bars='<div class="wk-bars" role="img" aria-label="'+esc(t('weekly.daysAria')+': '+days.map(x=>fmtDate(x.d,{weekday:'short'})+' '+x.n).join(', '))+'">'+
    days.map(x=>'<div class="wk-bc"><span class="wk-bv">'+(x.n?x.n:'')+'</span><span class="wk-b'+(x.n?'':' off')+'" style="--h:'+(x.n?Math.max(8,Math.round(x.n/mx*100)):4)+'%"></span><span class="wk-bl">'+esc(fmtDate(x.d,{weekday:'short'}))+'</span></div>').join('')+'</div>';
  /* The rules' lines: what worked with ✓, what did not with ! — each counts what it names. */
  const s=weeklySummary(f,decs), names=x=>x.mus?wkMus(x.mus):(x.ex?wkExs(x.ex):'');
  const lines=s.good.map(x=>wkLine(true,t(x.k,x.p),names(x))).concat(s.bad.map(x=>wkLine(false,t(x.k,x.p),names(x)))).join('');
  return wkSec(t('weekly.heroTitle'),wkCard(figs+'<p class="wk-say">'+esc(say)+'</p>'+bars+
    (lines?'<div class="wk-lines">'+lines+'</div>':'')+weeklyWeeksHTML(f)));
}
/* The weeks before, Strava's line: sets a week, this week marked, from the
   first week with any record (at most 12). Under four weeks it says nothing. */
function weeklyWeeksHTML(f){
  const vs=[];
  for(let i=11;i>=0;i--){const a=addDays(f.week,-7*i);vs.push(statsTotals(a,addDays(a,6)).sets)}
  while(vs.length>4&&!vs[0])vs.shift();
  if(vs.length<4||!vs.some(Boolean))return'';
  const N=vs.length, W=330, H=64, mx=Math.max(1,...vs);
  const pts=vs.map((v,i)=>[8+i/(N-1)*(W-16),H-8-v/mx*(H-20)]);
  const avg=Math.round(vs.slice(0,N-1).reduce((a,b)=>a+b,0)/(N-1));
  const dot=(p,last)=>{const r=last?5:3;return'<rect x="'+(p[0]-r).toFixed(1)+'" y="'+(p[1]-r).toFixed(1)+'" width="'+2*r+'" height="'+2*r+'" rx="2" class="wk-dot'+(last?' on':'')+'"/>'};
  return'<div class="wk-sep"></div><div class="wk-wkh"><span>'+esc(t('weekly.weeksT',{n:N}))+'</span><span>'+esc(t('weekly.weeksAvg',{v:avg}))+'</span></div>'+
    '<svg class="wk-spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="'+esc(t('weekly.weeksT',{n:N})+': '+vs.join(', '))+'">'+
    '<polyline class="wk-line" points="'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'"/>'+pts.map((p,i)=>dot(p,i===N-1)).join('')+'</svg>';
}
/* ‹ 28 Nov – 4 Dec ›: any earlier week, in place, without stacking screens. */
function weeklyNavHTML(f,isNow){
  const btn=(dir,lbl,ic,off)=>'<button type="button" class="k-icon wk-step" data-k="wk-step'+dir+'"'+(off?' disabled':'')+' aria-label="'+esc(t(lbl))+'"'+
    (off?'':' onclick="weeklyStep('+dir+',this)"')+'>'+icon(ic,20)+'</button>';
  return'<div class="wk-nav">'+btn(-1,'weekly.weekPrev','back',false)+'<span class="wk-range">'+esc(wkRangeDays(f))+'</span>'+
    btn(1,'weekly.weekNext','fwd',isNow||addDays(f.week,7)>weeklyWindow(new Date()).from)+'</div>';
}
function weeklyStep(dir,el){
  const top=NAV[NAV.length-1]; if(!top||top.screen!=='weekly')return;
  const cur=weeklyWindow(new Date()).from, from=addDays(top.params&&top.params.from||cur,7*dir);
  if(from>cur)return;
  top.params=from===cur?{}:{from:from};
  uiKeep(el,render);
}

/* ---------- in short ---------- */
/* The AI's words, when it has written this week: one card on top. */
function weeklyAiHTML(isNow){
  const ai=isNow&&WEEKLY_UI.ai; if(!ai)return'';
  const text=[].concat(ai.good||[],ai.bad||[],ai.focus||[]).join(' ');
  return text?uiList([uiRow({label:esc(text),sub:esc(t('age.aiWeekly')),raw:true,cls:'wk-wrap'})],t('weekly.aiTitle')):'';
}
/* With no decision to take, the rules' focus lines stand where the plan would. */
function weeklyFocusHTML(f,decs){
  const s=weeklySummary(f,decs);
  if(!s.focus.length||(decs||[]).length)return'';
  return wkSec(t('weekly.focus'),wkCard('<div class="wk-lines">'+s.focus.map(x=>wkLine(true,t(x.k,x.p),x.mus?wkMus(x.mus):(x.ex?wkExs(x.ex):''))).join('')+'</div>'));
}
/* While the AI writes, the line says so with the kit's spinner. */
function weeklySrcHtml(isNow){
  const k=weeklySrcKey(isNow);
  if(k==='weekly.srcLimit')return esc(t(k,{why:aiLimitText(WEEKLY_UI.limit)}));
  return k==='weekly.srcAsking'?uiWaitIn(t('weekly.srcAsking')):esc(t(k));
}
function weeklySrcKey(isNow){
  if(isNow&&WEEKLY_UI.ai)return'weekly.srcAi';
  if(isNow&&WEEKLY_UI.state==='asking')return'weekly.srcAsking';
  if(isNow&&WEEKLY_UI.state==='limit')return'weekly.srcLimit';
  return'weekly.srcRule';
}

/* ---------- the parts ---------- */
/* Body and food: two tiles side by side, each opening its own screen; what
   the week's records cannot carry is said in the tile, never left blank. */
function weeklyBodyHTML(f,prev,isNow){
  const w=f.weight, d=f.food, L=f.foodLog||{logged:0,counted:0,finished:0};
  const tile=(o)=>'<'+(o.go?'button type="button"':'div')+' class="k-list wk-card wk-tile"'+(o.go?' onclick="'+o.go+'" aria-label="'+esc(o.aria)+'"':'')+'>'+
    '<div class="wk-fl">'+esc(o.label)+(o.go?' ›':'')+'</div><div class="wk-fv">'+o.value+'</div>'+(o.mid||'')+o.lines.filter(Boolean).map(x=>'<div class="wk-ts'+(x.cls?' wk-'+x.cls:'')+'">'+esc(x.t)+'</div>').join('')+'</'+(o.go?'button':'div')+'>';
  let wt;
  if(!w)wt=tile({label:t('weekly.secWeight'),value:esc(t('weekly.noData')),lines:[]});
  else{
    const st=weeklyPaceState(w), arrow=w.pace<0?'↓ ':(w.pace>0?'↑ ':'');
    const band=w.lo!=null?(w.hi<=0?t('weekly.band',{a:wkSigned(w.hi),b:wkSigned(w.lo)}):t('weekly.band',{a:wkSigned(w.lo),b:wkSigned(w.hi)})):'';
    const sub=band||(w.target!=null?t('weekly.target',{v:wkSigned(w.target)}):'');
    const s7=trendSeries(30).filter(x=>x.date<=f.to).slice(-21);
    let sp='';
    if(s7.length>2){const vs=s7.map(x=>x.trend),lo=Math.min(...vs),hi=Math.max(...vs),W=140,H=34;
      sp='<svg class="wk-mini" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+vs.map((v,i)=>(i/(vs.length-1)*W).toFixed(1)+','+(H-3-(hi===lo?.5:(v-lo)/(hi-lo))*(H-6)).toFixed(1)).join(' ')+'"/></svg>'}
    wt=tile({label:t('weekly.trend'),go:"go('foodAn',{k:'trend'})",aria:t('weekly.weightOpen'),
      value:w.trend!=null?esc(fmtNum(w.trend,{maximumFractionDigits:1}))+'<small>'+esc(t('weekly.kgU'))+'</small>':'—',mid:sp,
      lines:[w.pace!=null?{t:arrow+t('weekly.perWeek',{v:fmtNum(Math.abs(w.pace),{maximumFractionDigits:2})}),cls:st}:null,
        sub?{t:sub}:null,w.prev!=null?{t:t('weekly.prev',{v:t('weekly.kg',{v:w.prev})})}:null]});
  }
  const go=isNow?"setTab('food')":'', aria=t('weekly.foodAdd');
  let ft;
  if(!d){
    const dots='<div class="wk-dots" aria-hidden="true">'+[0,1,2,3,4,5,6].map(i=>'<i'+(dayTotals(addDays(f.week,i)).kcal>0?' class="on"':'')+'></i>').join('')+'</div>';
    ft=tile({label:t('weekly.foodDaysT'),go:go,aria:aria,value:esc(String(L.logged))+'<small>/7</small>',mid:dots,
      lines:[{t:t('weekly.foodNeedS'),cls:'warn'},
        L.logged>L.counted?{t:t('weekly.foodOff',{n:L.logged-L.counted})}:null]});
  }else{
    const pv=prev.food;
    const near=(v,g)=>!g?'':(Math.abs(v-g)<=g*0.1?'ok':'warn');
    const goal=(g,key,old)=>[g?t('weekly.goal',{v:t(key,{v:g})}):t('weekly.noGoal'),old!=null?t('weekly.prev',{v:t(key,{v:old})}):''].filter(Boolean).join(' · ');
    ft=tile({label:t('weekly.kcal'),go:go,aria:aria,value:esc(fmtNum(d.kcal))+'<small>'+esc(t('weekly.kcalU'))+'</small>',
      lines:[{t:goal(d.goalKcal,'weekly.kcalV',pv&&pv.kcal),cls:near(d.kcal,d.goalKcal)},
        {t:t('weekly.protein')+': '+t('weekly.gV',{v:d.p}),cls:d.goalP?(weeklyProtLow(d.p,d.goalP)?'warn':'ok'):''},
        {t:goal(d.goalP,'weekly.gV',pv&&pv.p)},{t:t('weekly.foodDays',{n:d.days})},
        L.logged>L.counted?{t:t('weekly.foodOff',{n:L.logged-L.counted})}:null]});
  }
  /* water days of the cycle in this week (ui/screen-cycle.js; rule E) */
  const cyn=typeof cycleWeekNote==='function'?cycleWeekNote(f.week,f.to):'';
  return wkSec(t('weekly.secBody'),'<div class="wk-two">'+wt+ft+'</div>'+
    (cyn?uiList([uiRow({label:esc(cyn),raw:true,cls:'wk-wrap',onclick:"go('cycle')",chev:true,attr:'data-cycle="weekly"'})]):''));
}
function weeklyVolumeHTML(f,prev){
  const title=t('dist.title');
  if(!f.volume.length)return wkNone(title);
  /* The radar and the list under it are one shared card (ui/radar.js), so
     the monthly report shows the same thing for a longer period and the two
     cannot drift apart. It carries the groups/detailed switch, the bars with
     each muscle's own range, and the balance lines when there is a real
     difference to report. */
  /* Columns, zone bars or radar, the person's pick (ui/charts.js musVolWeekly; Ivan, 14 Dec). */
  return wkSec(title,musVolWeekly(f,prev,'').replace('<div class="k-sec"></div>',''));
}
function weeklyLiftsHTML(f){
  const title=t('weekly.secLifts');
  if(!f.lifts.length)return wkNone(title);
  const n={up:0,flat:0,down:0}; f.lifts.forEach(x=>n[weeklyLiftState(x)]++);
  const aside=t('weekly.liftsCount',{u:n.up,f:n.flat,d:n.down});
  return wkSec(title,uiList(f.lifts.map(x=>{
    const st=weeklyLiftState(x), cls=st==='up'?'ok':(st==='down'?'bad':'');
    const dv=Math.round((x.now-x.prev)*10)/10;
    return uiRow({pic:exPic(exById(x.ex),36,{place:'report'}),label:esc(exTitle(x.ex)),
      sub:abbrMark(esc(t('weekly.e1rmL',{v:t('weekly.e1rm',{a:x.prev,b:x.now})}))),raw:true,cls:'wk-wrap',
      end:'<span class="wk-badge'+(cls?' wk-'+cls:'')+'" aria-label="'+esc(t(WEEKLY_LIFT[st]))+'">'+esc(dv?t('weekly.kg',{v:fmtSigned(dv,1)}):t('weekly.chipSame'))+'</span>'});
  }).concat([uiRow({label:esc(t('weekly.liftsNote')),raw:true,cls:'wk-wrap wk-note'})])),aside);
}
function weeklyRecoveryHTML(f){
  const r=f.recovery, title=t('weekly.secRecovery');
  if(!r)return wkNone(title);
  /* The figure first, its name under it, the usual under that — so three
     tiles line up on their numbers whatever their names' length. */
  const tile=(v,unit,label,usual,cls)=>'<div class="k-list wk-card wk-tile"><div class="wk-fv">'+esc(v)+(unit?'<small>'+esc(unit)+'</small>':'')+'</div>'+
    '<div class="wk-fl">'+label+'</div><div class="wk-ts'+(cls?' wk-'+cls:'')+'">'+esc(usual)+'</div></div>';
  const n1=v=>fmtNum(v,{maximumFractionDigits:1});
  const tiles=[];
  if(r.sleep)tiles.push(tile(n1(r.sleep.now),t('weekly.hUnit'),esc(t('weekly.sleep')),t('weekly.usual',{v:t('weekly.hours',{v:r.sleep.norm})})));
  if(r.hrv)tiles.push(tile(fmtNum(r.hrv.now),t('weekly.msU'),esc(t('weekly.hrv')),t('weekly.usual',{v:t('weekly.ms',{v:r.hrv.norm})})));
  if(r.rhr)tiles.push(tile(fmtNum(r.rhr.now),'',esc(t('weekly.rhr')),t('weekly.usual',{v:t('weekly.bpm',{v:r.rhr.norm})})));
  return wkSec(title,'<div class="wk-tiles wk-n'+tiles.length+'">'+tiles.join('')+'</div>',t('weekly.vsUsual'));
}
function weeklyPhotosHTML(f){
  const title=t('weekly.secPhotos');
  if(!f.photos)return wkNone(title);
  const n=f.photos.reduce((a,r)=>a+r.poses.length,0);
  const pics=f.photos.map(r=>r.poses.map(p=>'<img class="wk-ph" alt="" data-photo="'+esc(bpId(r.date,p))+'">').join('')).join('');
  return wkSec(title,uiList([uiRow({label:esc(t('weekly.photosN',{n:n})),raw:true,chev:true,onclick:"go('body')"}),'<div class="wk-phs">'+pics+'</div>']));
}

/* ---------- focus: the decisions for next week ----------
   One card a decision: what changes in one line, why, each muscle's sets a
   week before → after, and Apply — then Undo while it is the same week. */
function weeklyDecTitle(d){
  if(d.kind==='kcal')return t('weekly.decKcal',{was:d.was,to:d.to});
  const by={}; d.items.forEach(x=>(by[x.n]=by[x.n]||[]).push(x.m));
  const key=d.kind==='setsUp'?'weekly.decUpN':'weekly.decDownN';
  return Object.keys(by).sort((a,b)=>a-b).map(n=>t(key,{n:+n,list:wkMus(by[n],true)})).join(' · ');
}
function weeklyDecHTML(f,decs){
  if(!decs.length)return'';
  const rec=(ST.weekly&&ST.weekly[f.week]&&ST.weekly[f.week].applied)||{};
  const cards=decs.map(d=>{
    const r=rec[d.id], done=!!(r&&r.at&&!r.undone);
    const why=d.kind==='kcal'?t('weekly.decKcalWhy'):t(d.kind==='setsUp'?'weekly.decUpFrom':'weekly.decDownFrom',{w:d.from});
    let head=weeklyDecTitle(d), rows='';
    if(d.kind!=='kcal'){
      const sum=d.items.reduce((a,x)=>a+Math.abs(x.to-x.was),0);
      head=t(d.kind==='setsUp'?'weekly.decSumUp':'weekly.decSumDown',{n:d.items.length,s:sum});
      rows=d.items.map(x=>{
        const v=f.volume.find(y=>y.m===x.m)||{}, up=d.kind==='setsUp', edge=up?v.mev:v.mrv;
        const pct=Math.max(2,Math.min(100,Math.round((v.v||0)/Math.max(1,up?v.mev:v.mrv)*100)));
        /* MEV / MRV get their (i) where they are read (audit U22). */
        const bar=up&&v.hold!=null?'<div class="wk-bar">'+abbrMark(esc(t('prio.weekHold',{v:v.v,n:v.hold})))+'</div>':
          '<div class="wk-bar"><span>'+esc(t('weekly.barNow',{v:v.v}))+'</span><span class="wk-track"><span class="wk-fill wk-'+(up?'warn':'bad')+'" style="--w:'+pct+'%"></span></span><span>'+esc(t(up?'weekly.barMev':'weekly.barMrv',{v:edge}))+'</span>'+abbrInfo(up?'MEV':'MRV')+'</div>';
        return'<div class="wk-pr"><div class="wk-pn">'+esc(tr(mn(x.m)))+'</div><div class="wk-pv">'+esc(t('weekly.decSetsTo',{was:x.was,n:x.to}))+'</div>'+bar+'</div>';
      }).join('');
    }
    const act=done
      ?'<div class="wk-act"><span class="wk-num wk-ok">'+esc(t('weekly.applied'))+'</span><button type="button" class="k-btn ghost wk-undo" onclick="weeklyUndoTap(\''+esc(d.id)+'\')">'+esc(t('weekly.undo'))+'</button></div>'
      :'<button type="button" class="k-btn primary wk-apply" onclick="weeklyApplyTap(\''+esc(d.id)+'\')">'+esc(t('weekly.apply'))+'</button>';
    return wkCard('<div class="wk-dechead"><div class="k-label">'+esc(head)+'</div><div class="k-sub">'+abbrMark(esc(why))+'</div></div>'+
      (rows?'<div class="wk-plan">'+rows+'</div>':'')+act,'wk-dec');
  });
  return wkSec(t('weekly.weekNext'),cards.join(''),t('weekly.planChange'));
}
/* The decisions as the card shows them: one already applied stays as it was
   taken (the plan it changed would otherwise propose it again from the new
   base); one undone is worked out afresh. A reading does not write. */
function weeklyDecShown(f){
  const rec=(ST.weekly&&ST.weekly[f.week]&&ST.weekly[f.week].applied)||{};
  const kept=id=>{const r=rec[id];return r&&r.at&&!r.undone&&r.dec&&r.dec.id===id?r.dec:null};
  const out=weeklyDecisions(f).map(d=>kept(d.id)||d);
  ['setsDown','setsUp','kcal'].forEach(id=>{if(kept(id)&&!out.some(d=>d.id===id))out.push(kept(id))});
  const order={setsDown:0,setsUp:1,kcal:2};
  return out.sort((a,b)=>order[a.id]-order[b.id]);
}
function weeklyApplyTap(id){
  const w=weeklyWindow(new Date()), f=weeklyFacts(w.from), d=weeklyDecisions(f).find(x=>x.id===id);
  const undo=d?weeklyApply(d):null;
  if(!undo){toast(t('weekly.applyFail'),{kind:'warn'});render();return}
  const all=weeklyStore(), r=all[w.from]||(all[w.from]={});
  if(!r.applied||typeof r.applied!=='object')r.applied={};
  /* The decision as it was taken, so the card still shows it after the plan
     moved, and what it takes to put things back. */
  r.applied[id]={at:stampAt(),undone:false,dec:d,undo:undo};
  r.at=stampAt();
  save();
  toast(t('weekly.appliedToast'));
  render();
}
function weeklyUndoTap(id){
  const w=weeklyWindow(new Date()), all=weeklyStore(), r=all[w.from], a=r&&r.applied&&r.applied[id];
  if(!a||!weeklyUndo(a.undo)){toast(t('weekly.undoFail'),{kind:'warn'});render();return}
  r.applied[id]={at:stampAt(),undone:true,dec:a.dec,undo:null};
  r.at=stampAt();
  save();
  toast(t('weekly.undoneToast'));
  render();
}

/* ---------- when the report is due: a choice, in a popup ---------- */
function weeklyWhen(){
  const p=weeklyPref();
  const chips=(items,cur,fn)=>'<div class="k-chips">'+items.map(it=>'<button type="button" class="k-chip'+(it[0]===cur?' on':'')+'" aria-pressed="'+(it[0]===cur)+'" onclick="'+fn+'('+it[0]+')">'+esc(it[1])+'</button>').join('')+'</div>';
  sheet('<h3>'+esc(t('weekly.whenTitle'))+'</h3>'+uiStack(
    '<div class="k-sec">'+esc(t('weekly.day'))+'</div>'+chips(WEEKLY_DAYS.map((k,i)=>[i,t(k)]),p.dow,'weeklyWhenDay'),
    '<div class="k-sec">'+esc(t('weekly.time'))+'</div>'+chips(WEEKLY_HOURS.map(h=>[h,wkTime(h)]),p.hour,'weeklyWhenHour'),
    '<p class="k-sub">'+esc(t('weekly.whenNote'))+'</p>'));
}
function weeklyWhenSet(k,v){
  const p=weeklyPref();
  p[k]=v;
  ST.settings.weekly={dow:p.dow,hour:p.hour,at:stampAt()};
  save();
  weeklyPrefsSync(true);
  WEEKLY_UI.week='';
  weeklyWhen();             // the same popup, redrawn — never a second one
}
function weeklyWhenDay(i){weeklyWhenSet('dow',i)}
function weeklyWhenHour(h){weeklyWhenSet('hour',h)}

/* ---------- the AI's summary, once a week ---------- */
function weeklyLoad(f,decs){
  WEEKLY_UI.week=f.week;
  const kept=ST.weekly&&typeof ST.weekly==='object'?ST.weekly[f.week]:null;   // a reading does not write
  WEEKLY_UI.ai=kept&&kept.ai?kept.ai:null;
  WEEKLY_UI.state=WEEKLY_UI.ai?'ai':((signedIn()&&f.sessions.done)?'asking':'rule');
  if(WEEKLY_UI.state!=='asking')return;
  aiWeekly(f,decs).then(r=>{
    if(WEEKLY_UI.week!==f.week)return;
    if(r&&!r.off)WEEKLY_UI.ai=r;
    WEEKLY_UI.state=r&&r.off&&r.reason==='limit'?'limit':(WEEKLY_UI.ai?'ai':'rule');
    WEEKLY_UI.limit=WEEKLY_UI.state==='limit'?r:null;
    const b=document.getElementById('wkai'), src=document.getElementById('wksrc');
    if(b)b.innerHTML=tr(weeklyAiHTML(true));
    if(src)src.innerHTML=tr(weeklySrcHtml(true));
  });
}

/* ---------- the archive ---------- */
function viewWeeklyArchive(){
  const cur=weeklyWindow(new Date()).from, rows=[];
  for(let i=1;i<=12;i++){
    const from=addDays(cur,-7*i), f=weeklyFacts(from);
    if(!f.sessions.done&&!f.weight&&!f.food)continue;
    const sub=[f.weight&&f.weight.trend!=null?t('weekly.kg',{v:f.weight.trend}):'',f.food?t('weekly.kcalV',{v:f.food.kcal}):''].filter(Boolean).join(' · ');
    rows.push(uiRow({label:esc(wkRange(f)),sub:esc(sub),raw:true,chev:true,
      end:'<span class="k-value">'+esc(t('weekly.workouts',{n:f.sessions.done}))+'</span>',onclick:"go('weekly',{from:'"+from+"'})"}));
  }
  return uiScreen({title:t('weekly.archive'),body:rows.length?uiList(rows):uiList([uiRow({label:esc(t('weekly.archiveEmpty')),raw:true})])});
}
