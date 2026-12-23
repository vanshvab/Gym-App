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
const wkNone=title=>uiList([uiRow({label:esc(t('weekly.noData')),raw:true})],title);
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
  /* Sections go straight into the page body: its gap and the section title's
     own pull (kit) set every distance — title to card, card to next title. */
  const body=[
    weeklyNavHTML(f,isNow),
    '<div id="wkai" class="wk-flat">'+weeklyAiHTML(isNow)+'</div>',
    weeklySumHTML(f,decs),
    isNow?weeklyDecHTML(f,decs):'',
    weeklyWeightHTML(f,prev),weeklyFoodHTML(f,prev,isNow),weeklyVolumeHTML(f,prev),weeklyLiftsHTML(f),
    weeklyRecoveryHTML(f),weeklyPhotosHTML(f),
    uiList([
      isNow?uiRow({label:t('weekly.when',{day:t(WEEKLY_DAYS[weeklyPref().dow]),time:wkTime(weeklyPref().hour)}),chev:true,onclick:'weeklyWhen()'}):'',
      uiRow({label:t('weekly.archive'),chev:true,onclick:"go('weeklyArchive')"})]),
    '<p class="k-sub wk-src" id="wksrc">'+weeklySrcHtml(isNow)+'</p>',
    isNow&&!WEEKLY_UI.ai?proMark('weekly'):''].join('');
  setTimeout(function(){if(typeof hydratePhotos==='function')hydratePhotos()},0);
  return uiScreen({title:t('weekly.title'),body:body});
}

/* ‹ 28 Nov – 4 Dec ›: any earlier week, in place, without stacking screens. */
function weeklyNavHTML(f,isNow){
  const btn=(dir,lbl,ic,off)=>'<button type="button" class="k-icon wk-step" data-k="wk-step'+dir+'"'+(off?' disabled':'')+' aria-label="'+esc(t(lbl))+'"'+
    (off?'':' onclick="weeklyStep('+dir+',this)"')+'>'+icon(ic,20)+'</button>';
  return'<div class="wk-nav">'+btn(-1,'weekly.weekPrev','back',false)+'<span class="wk-range">'+esc(wkRangeDays(f))+'</span>'+
    btn(1,'weekly.weekNext','fwd',isNow)+'</div>';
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
/* The rules' lines, each naming what it counts. */
function weeklySumHTML(f,decs){
  const s=weeklySummary(f,decs);
  const names=x=>x.mus?wkMus(x.mus):(x.ex?wkExs(x.ex):'');
  const group=(key,items,cls)=>items.length?uiList(items.map(x=>uiRow({label:esc(t(x.k,x.p)),sub:esc(names(x)),raw:true,cls:'wk-wrap'})),t(key)):'';
  return group('weekly.good',s.good)+group('weekly.bad',s.bad)+
    (s.focus.length&&!(decs||[]).length?group('weekly.focus',s.focus):'');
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
function weeklyWeightHTML(f,prev){
  const w=f.weight, title=t('weekly.secWeight');
  if(!w)return wkNone(title);
  const rows=[];
  if(w.trend!=null)rows.push(wkRow(t('weekly.trend'),t('weekly.kg',{v:w.trend}),
    w.prev!=null?t('weekly.prev',{v:t('weekly.kg',{v:w.prev})}):''));
  if(w.pace!=null){
    /* The arrow says the direction, so the figure beside it carries no sign
       of its own: it read "↓ −0.24 kg/wk" (audit U26). */
    const st=weeklyPaceState(w), arrow=w.pace<0?'↓ ':(w.pace>0?'↑ ':'');
    /* The band reads from its slow edge to its fast one, as the phase does. */
    const band=w.lo!=null?(w.hi<=0?t('weekly.band',{a:wkSigned(w.hi),b:wkSigned(w.lo)}):t('weekly.band',{a:wkSigned(w.lo),b:wkSigned(w.hi)})):'';
    const sub=band||(w.target!=null?t('weekly.target',{v:wkSigned(w.target)}):
      (prev.weight&&prev.weight.pace!=null?t('weekly.prev',{v:t('weekly.perWeek',{v:wkSigned(prev.weight.pace)})}):''));
    rows.push(wkRow(t('weekly.pace'),arrow+t('weekly.perWeekS',{v:fmtNum(Math.abs(w.pace),{maximumFractionDigits:2})}),sub,st));
  }
  /* water days of the cycle in this week (ui/screen-cycle.js; rule E) */
  const cyn=typeof cycleWeekNote==='function'?cycleWeekNote(f.week,f.to):'';
  if(cyn)rows.push(uiRow({label:esc(cyn),raw:true,cls:'wk-wrap',onclick:"go('cycle')",chev:true,attr:'data-cycle="weekly"'}));
  return uiList(rows,title);
}
function weeklyFoodHTML(f,prev,isNow){
  const d=f.food, L=f.foodLog||{logged:0,counted:0,finished:0}, title=t('weekly.secFood');
  const add=isNow?uiRow({label:t('weekly.foodAdd'),chev:true,onclick:"setTab('food')"}):'';
  if(!d){
    /* Not enough for a verdict: say what there is, and what would make one. */
    const rows=[uiRow({label:esc(L.logged?t('weekly.foodFew',{n:L.logged,of:L.finished}):t('weekly.foodNone')),
      sub:esc(t('weekly.foodNeed')),raw:true,cls:'wk-wrap'})];
    if(L.logged>L.counted)rows.push(uiRow({label:esc(t('weekly.foodOff',{n:L.logged-L.counted})),raw:true,cls:'wk-wrap'}));
    if(add)rows.push(add);
    return uiList(rows,title);
  }
  const pv=prev.food;
  const sub=(goal,key,old)=>[goal?t('weekly.goal',{v:t(key,{v:goal})}):t('weekly.noGoal'),old!=null?t('weekly.prev',{v:t(key,{v:old})}):''].filter(Boolean).join(' · ');
  const near=(v,g)=>!g?'':(Math.abs(v-g)<=g*0.1?'ok':'warn');
  const rows=[
    wkRow(t('weekly.kcal'),t('weekly.kcalV',{v:d.kcal}),sub(d.goalKcal,'weekly.kcalV',pv&&pv.kcal),near(d.kcal,d.goalKcal)),
    wkRow(t('weekly.protein'),t('weekly.gV',{v:d.p}),sub(d.goalP,'weekly.gV',pv&&pv.p),d.goalP?(weeklyProtLow(d.p,d.goalP)?'warn':'ok'):''),
    uiRow({label:esc(t('weekly.foodDays',{n:d.days})),sub:L.logged>L.counted?esc(t('weekly.foodOff',{n:L.logged-L.counted})):'',raw:true,cls:'wk-wrap'})];
  return uiList(rows,title);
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
  return musVolWeekly(f,prev,title);
}
function weeklyLiftsHTML(f){
  const title=t('weekly.secLifts');
  if(!f.lifts.length)return wkNone(title);
  return uiList(f.lifts.map(x=>{
    const s=weeklyLiftState(x), cls=s==='up'?'ok':(s==='down'?'bad':'');
    return uiRow({pic:exPic(exById(x.ex),32,{place:'report'}),label:esc(exTitle(x.ex)),sub:'<span class="wk-'+cls+'">'+esc(t(WEEKLY_LIFT[s]))+'</span>',raw:true,
      end:wkNum(t('weekly.e1rm',{a:x.prev,b:x.now}))});
  }).concat([uiRow({label:esc(t('weekly.liftsNote')),raw:true,cls:'wk-wrap wk-note'})]),title);
}
function weeklyRecoveryHTML(f){
  const r=f.recovery, title=t('weekly.secRecovery');
  if(!r)return wkNone(title);
  const rows=[];
  if(r.sleep)rows.push(wkRow(t('weekly.sleep'),t('weekly.hours',{v:r.sleep.now}),t('weekly.usual',{v:t('weekly.hours',{v:r.sleep.norm})})));
  if(r.hrv)rows.push(wkRow(t('weekly.hrv'),t('weekly.ms',{v:r.hrv.now}),t('weekly.usual',{v:t('weekly.ms',{v:r.hrv.norm})})));
  if(r.rhr)rows.push(wkRow(t('weekly.rhr'),t('weekly.bpm',{v:r.rhr.now}),t('weekly.usual',{v:t('weekly.bpm',{v:r.rhr.norm})})));
  return uiList(rows,title);
}
function weeklyPhotosHTML(f){
  const title=t('weekly.secPhotos');
  if(!f.photos)return wkNone(title);
  const n=f.photos.reduce((a,r)=>a+r.poses.length,0);
  const pics=f.photos.map(r=>r.poses.map(p=>'<img class="wk-ph" alt="" data-photo="'+esc(bpId(r.date,p))+'">').join('')).join('');
  return uiList([uiRow({label:esc(t('weekly.photosN',{n:n})),raw:true,chev:true,onclick:"go('body')"}),'<div class="wk-phs">'+pics+'</div>'],title);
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
  return decs.map((d,i)=>{
    const r=rec[d.id], done=!!(r&&r.at&&!r.undone);
    const why=d.kind==='kcal'?t('weekly.decKcalWhy'):t(d.kind==='setsUp'?'weekly.decUpFrom':'weekly.decDownFrom',{w:d.from});
    const rows=[uiRow({label:esc(weeklyDecTitle(d)),sub:esc(why),raw:true,cls:'wk-wrap wk-dechead'})];
    if(d.kind!=='kcal')d.items.forEach(x=>{
      const v=f.volume.find(y=>y.m===x.m)||{};
      /* MEV / MRV get their (i) where they are read (audit U22). */
      rows.push(uiRow({label:esc(tr(mn(x.m))),sub:abbrMark(esc(d.kind==='setsUp'&&v.hold!=null?t('prio.weekHold',{v:v.v,n:v.hold}):t(d.kind==='setsUp'?'weekly.decItemUp':'weekly.decItemDown',{v:v.v,mev:v.mev,mrv:v.mrv}))),raw:true,
        end:wkNum(t('weekly.decSets',{was:x.was,to:x.to})),cls:'wk-wrap'}));   // wraps, so the (i) is never cut off
    });
    const act=done
      ?'<span class="wk-num wk-ok">'+esc(t('weekly.applied'))+'</span><button type="button" class="k-btn ghost wk-undo" onclick="weeklyUndoTap(\''+esc(d.id)+'\')">'+esc(t('weekly.undo'))+'</button>'
      :'<button type="button" class="k-btn primary wk-apply" onclick="weeklyApplyTap(\''+esc(d.id)+'\')">'+esc(t('weekly.apply'))+'</button>';
    rows.push('<div class="k-row wk-act">'+act+'</div>');
    return uiList(rows,i===0?t('weekly.focus'):'');
  }).join('');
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

/* The row on the progress tab that opens the report. */
function weeklyOpenRow(){
  return'<button class="card wkopen" onclick="go(\'weekly\')">'+icon('note',20)+'<span class="grow"><b>'+esc(t('weekly.title'))+'</b>'+
    '<small>'+esc(t('weekly.openSub'))+'</small></span>'+icon('fwd',16)+'</button>';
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
