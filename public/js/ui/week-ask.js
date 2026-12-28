/* OVERHUMAN — what a plan says about the week as a whole (domain/one-week.js): another sport's long or hard one or its
   start on the same day, the week's Load in all sports, a hard cut, leg days that changed. The card of the plan page
   (ui/screen-start.js splAskCard) with the same parts as its other questions: what it is, what would change, a tap, and
   Undo in the toast. Nothing changes before the tap. */
const WKA_KINDS=['clash','total','cut','gym'];
function wkaCard(p,a){
  const sc=p.sports[0], b=(k,go,cls)=>uiBtn(t(k),"wkaDo('"+sc+"','"+go+"')",cls), day=d=>fmtDate(d,{weekday:'long',day:'numeric',month:'short'});
  const card=(h,say,btn)=>'<div class="card spl-ask" id="spl_week" role="status"><h3>'+esc(h)+'</h3>'+say.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+'<div class="spl-two">'+btn.join('')+'</div></div>';
  const keep=b('wko.keep','leave',a.a||a.k==='total'?'':'primary');
  if(a.k==='clash'){
    const race=a.other.kind==='race', sport=smoName(a.other.sport);
    return card(t(race?'wko.raceT':'wko.clashT'),[race?t('wko.clashRace',{sport:sport,day:day(a.start)}):t(a.kind==='long'?'wko.clashLong':'wko.clashHard',{day:day(a.date),sport:sport}),
      a.a?t('wko.clashGo'):t('wko.clashNo'),a.a&&a.add!=null?t('wko.clashAdd',{day:calWd(addDays(weekStart(today()),a.add))}):'',a.a&&a.free?t('wko.clashFree'):''],a.a?[keep,b('wko.apart','go','primary')]:[b('wko.days','days'),keep]);
  }
  if(a.k==='total')return card(t('wko.totalT'),[t('wko.total',{plan:fmtNum(Math.round(a.plan)),usual:fmtNum(Math.round(a.usual))}),t('wko.totalOut',{n:a.out.length,after:fmtNum(Math.round(a.after))})],[keep,b('wko.out','go','primary')]);
  if(a.k==='cut'){
    const top=w=>Math.max(...w.map(x=>stpKm(x)));
    return card(t('wko.cutT'),[a.atFloor&&!(a.pct>.75)?t('wko.cutFloor'):t('wko.cutRate',{pct:fmtNum(Math.round(a.pct*100)/100)}),t('wko.cutP',{to:splKm(top(a.a.patch.weeks)),from:splKm(top(p.weeks))})],[keep,b('wko.smaller','go','primary')]);
  }
  return card(t('wko.gymT'),[t('wko.gym',{n:a.n,days:a.legs.map(d=>calWd(addDays(weekStart(today()),d))).join(', ')}),t('wko.gymAfter',{after:a.after})],[keep,b('splan.recount','go','primary')]);
}
/* The answer to the question that stands now; one that is gone, by a sync or another day, does nothing. */
function wkaDo(sc,v){
  const p=stpOn(sc), a=p&&stpAsk(p); if(!a||WKA_KINDS.indexOf(a.k)<0)return render();
  if(v==='days'){go('splanDays',{sc:sc});return}
  if(v==='leave'){wkoLeave(a);haptic('tap');render();return}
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
