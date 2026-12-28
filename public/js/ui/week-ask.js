/* OVERHUMAN — what a plan says about the week as a whole (domain/one-week.js): another sport's long or hard one or its
   start on the same day, the week's Load in all sports, a hard cut, leg days that changed. The card of the plan page
   (ui/screen-start.js splAskCard) with the same parts as its other questions: what it is, what would change, a tap, and
   Undo in the toast. Nothing changes before the tap. */
const WKA_KINDS=['clash','turns','total','cut','gym','pull'];
function wkaCard(p,a,from){
  const sc=p.sports[0], b=(k,go,cls)=>uiBtn(t(k),"wkaDo('"+sc+"','"+go+"'"+(from?",'"+a.k+"'":'')+')',cls), day=d=>fmtDate(d,{weekday:'long',day:'numeric',month:'short'});
  const card=(h,say,btn)=>'<div class="card spl-ask" id="'+(from?'spl_other':'spl_week')+'" role="status"><h3>'+esc(h)+'</h3>'+say.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+'<div class="spl-two">'+btn.join('')+'</div></div>';
  const keep=b('wko.keep','leave',a.a||a.k==='total'||a.k==='pull'?'':'primary');
  if(a.k==='clash'){
    const race=a.other.kind==='race', sport=smoName(a.other.sport);
    return card(t(race?'wko.raceT':'wko.clashT'),[from?t('wko.raceOther',{plan:smoName(sc),day:day(a.start)}):race?t('wko.clashRace',{sport:sport,day:day(a.start)}):t(a.kind==='long'?'wko.clashLong':'wko.clashHard',{day:day(a.date),sport:sport}),
      a.a?t('wko.clashGo'):t('wko.clashNo'),a.a&&a.add!=null?t('wko.clashAdd',{day:calWd(addDays(weekStart(today()),a.add))}):'',a.a&&a.free?t('wko.clashFree'):''],a.a?[keep,b('wko.apart','go','primary')]:[b('wko.days','days'),keep]);
  }
  if(a.k==='turns'){
    const k=Object.keys(a.was).sort((x,y)=>(y===a.dry)-(x===a.dry));
    return card(t('wko.turnsT'),[t('wko.turns',{n:a.n,plan:smoName(a.dry)}),t('wko.turnsWill',{a:smoName(k[0]),x:a.was[k[0]],x2:a.will[k[0]],b:smoName(k[1]),y:a.was[k[1]],y2:a.will[k[1]]})],[keep,b('wko.turnsGo','go','primary')]);
  }
  if(a.k==='total')return card(t('wko.totalT'),[t('wko.total',{plan:fmtNum(Math.round(a.plan)),usual:fmtNum(Math.round(a.usual))}),t('wko.totalOut',{n:a.out.length,after:fmtNum(Math.round(a.after))})],[keep,b('wko.out','go','primary')]);
  if(a.k==='pull')return card(t('wko.pullT'),[a.why==='last'?t('wko.pullLast',{n:a.weeks,date:fmtDate(a.date,{day:'numeric',month:'long'})}):t('wko.pullSize'),t('wko.pullP')],[keep,b('wko.pullGo','food','primary')]);
  if(a.k==='cut'){
    const top=w=>Math.max(...w.map(x=>stpKm(x)));
    return card(t('wko.cutT'),[a.low?t('wko.cutFloor',{n:fmtNum(a.low.intake),floor:fmtNum(a.low.floor)}):t('wko.cutRate',{pct:fmtNum(Math.round(a.pct*100)/100)}),t('wko.cutP',{to:splKm(top(a.a.patch.weeks)),from:splKm(top(p.weeks))})],[keep,b('wko.smaller','go','primary')]);
  }
  return card(t('wko.gymT'),[t('wko.gym',{n:a.n,days:a.legs.map(d=>calWd(addDays(weekStart(today()),d))).join(', ')}),t('wko.gymAfter',{after:a.after})],[keep,b('splan.recount','go','primary')]);
}
/* The answer to the question that stands now; one that is gone, by a sync or another day, does nothing. */
function wkaDo(sc,v,kind){
  const p=stpOn(sc), a=p&&(kind?wkoAsk(p,[kind]):stpAsk(p)); if(!a||WKA_KINDS.indexOf(a.k)<0)return render();
  if(v==='days'){go('splanDays',{sc:sc});return}
  if(v==='leave'){wkoLeave(a);haptic('tap');render();return}
  /* the way to the diet phase: the choice is made there, by the person (ui/screen-food.js) */
  if(v==='food'){wkoLeave(a);setTab('food');if(typeof phaseSheet==='function')phaseSheet();return}
  const u=a.k==='total'?wkoOut(a):wkoApply(p,a); if(!u)return render();
  haptic('ok');render();
  toast(t(a.k==='total'?'wko.outDone':'wko.done'),{kind:'ok',action:{label:t('cal.undo'),fn(){wkoUndo(u);render()}}});
}
/* A sign of a tired day that comes from the shared week: resting pulse, yesterday's hard day in another sport. */
const wkaSign=s=>s.k==='pulse'?t('wko.sPulse',{v:s.v,u:s.usual}):s.k==='legs'?t('wko.sLegs',{sport:smoName(s.sport)}):'';
/* The name of the other sport that holds a long or hard one, or a start, on that day. */
function wkaOther(sport,date){
  const r=wkoRows(date,addDays(date,1)).filter(y=>y.sport!==sport&&y.sport!=='gym'&&y.st!=='missed'&&(y.date===date&&(y.kind==='long'||y.kind==='hard')||y.kind==='race'))[0];
  return r?smoName(r.sport):'';
}

/* Before the plan is made: where its longest stands when the day it would have had is taken by another plan, one tap to a
   free weekend day not chosen before, and both on one day as the person's own clear choice (a triathlete). Plain text and
   the kit's buttons; the answer goes into the draft of the questions, so it is kept like every other answer. */
function wkaLong(sc,D){
  if(D.free==='base')return'';
  const L=wkoLongAt(sc,D.days,D.date); if(!L)return'';
  const day=d=>{const x=fmtDate(addDays('2026-01-05',d),{weekday:'long'});return x[0].toUpperCase()+x.slice(1)}, mine=D.longOn===L.was;
  return'<div class="card spl-ask"><p>'+esc(mine?t('wko.longBoth',{day:day(L.was)}):t(L.hit==='long'?'wko.longAt':'wko.longAtHard',{day:day(L.on),was:day(L.was)}))+'</p>'+uiStack(
    (mine?uiBtn(t('wko.longApart'),"wkaLongTo('"+sc+"','')"):
      (L.add!=null?uiBtn(t('wko.longAdd',{day:day(L.add)}),"wkaLongTo('"+sc+"',"+L.add+",1)"):'')+uiBtn(t('wko.longSame',{day:day(L.was)}),"wkaLongTo('"+sc+"',"+L.was+')')))+'</div>';
}
function wkaLongTo(sc,d,add){
  const D=splDraft(sc), days=add&&D.days.indexOf(d)<0?D.days.concat(d).sort((a,b)=>a-b):D.days;
  splPut(sc,{days:days.join(','),longOn:d});haptic('tap');render();
}

/* A start was added in this sport: the plans of the other sports that have a long or hard one on its day or the day
   before are asked on this very page, in the same step, not on a page the person may not open for a week (coordinator's
   call for Ivan, 28 Dec). The same card and the same answers, said about the other plan. */
function wkaOthers(p){
  const sc=p.sports[0];
  return prepList().filter(q=>q.id!==p.id&&prepLive(q)&&q.sports[0]!==sc).map(function(q){
    const a=wkoAsk(q,['clash']);return a&&a.other.kind==='race'&&a.other.sport===sc?wkaCard(q,a,true):'';
  }).join('');
}
