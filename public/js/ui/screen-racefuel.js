/* OVERHUMAN — food for a start: the screen (domain/race-fuel.js holds the rules and the numbers)

   Reached from the diet goal (the fourth choice, «Старт», ui/screen-food.js viewPhase). One screen, top to bottom in
   the order the person lives it: the race, before it, on the way hour by hour with the stops, what will be eaten,
   and the one button that writes the plan into that day's diary. Every change goes through rfEdit (one decision). */

const RF_SPORT={run:'rfuel.sport_run',bike:'rfuel.sport_bike',swim:'rfuel.sport_swim'};
function rfSportN(s){return t(RF_SPORT[s]||'rfuel.sport_other')}
function rfDurN(m){return m%60?t('rfuel.durH',{h:Math.floor(m/60),m:m%60}):t('rfuel.durHo',{h:m/60})}
function rfTime(m){const x=((m%1440)+1440)%1440;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')}
function rfDayN(d){return fmtDate(d,{weekday:'short',day:'numeric',month:'long'})}

function rfStepper(id,val,fnLess,fnMore,offL,offM){
  const b=(js,ic,lbl,off)=>'<button type="button" class="k-icon" aria-label="'+esc(t(lbl))+'"'+(off?' disabled':'')+' onclick="'+js+'">'+icon(ic,18)+'</button>';
  return'<span class="phstep">'+b(fnLess,'minus','rfuel.less',offL)+'<output class="num" id="'+id+'" aria-live="polite">'+esc(val)+'</output>'+b(fnMore,'plus','rfuel.more',offM)+'</span>';
}

function viewRaceFuel(){
  const races=rfRaces(), r=rfState();
  if(!races.length)return uiScreen({title:t('rfuel.title'),body:uiStack(
    '<div class="card rf-empty"><b>'+esc(t('rfuel.none'))+'</b><p class="sm muted">'+esc(t('rfuel.noneSub'))+'</p></div>',
    uiBtn(t('rfuel.toCal'),"go('cal')",'primary'))});
  const R=rfRace(), on=!!(r&&r.on&&R);
  let h='';
  /* which race, when there are several */
  if(races.length>1)h+=uiList([uiRow({label:t('rfuel.pick'),raw:true,value:'',end:'<span class="rf-chips">'+uiChips(races.map(x=>[x.id,x.name||rfDayN(x.date)]),R?R.id:'',"rfPickRace")+'</span>'})]);
  const X=R||Object.assign({},races[0],{dur:+races[0].dur>0?+races[0].dur:null,dist:+races[0].dist>0?+races[0].dist:null});
  h+='<div class="card rf-race"><b>'+esc(X.name||rfSportN(X.sport))+'</b>'+
    '<span class="sm muted">'+esc(X.dur?t('rfuel.raceLine',{date:rfDayN(X.date),sport:rfSportN(X.sport),dur:rfDurN(X.dur)}):rfSportN(X.sport))+'</span></div>';
  h+=uiList([uiRow({cls:'rf-wrap',label:t('rfuel.onLabel'),sub:t('rfuel.onSub'),rawSub:true,
    end:'<button type="button" class="pp-sw" id="rf_on" role="switch" aria-checked="'+on+'" aria-label="'+esc(t('rfuel.onLabel'))+'" onclick="rfFlip(\''+X.id+'\')"><i class="sw" aria-hidden="true"></i></button>'})]);
  if(!on)return uiScreen({title:t('rfuel.title'),body:h+rfWhy()});
  /* the time it takes and when it starts, where the calendar does not say */
  const x=calGet(R.id)||{};
  const durOwn=!(+x.dur>0), tOwn=!Number.isInteger(x.t);
  if(durOwn||tOwn){
    const rows=[];
    if(durOwn)rows.push('<div class="k-row"><span class="k-main"><span class="k-label">'+esc(t('rfuel.dur'))+'</span></span>'+
      rfStepper('rf_dur',R.dur?rfDurN(R.dur):t('rfuel.durNone'),'rfDur(-30)','rfDur(30)',!R.dur||R.dur<=60,R.dur>=72*60)+'</div>');
    if(tOwn)rows.push('<div class="k-row"><span class="k-main"><span class="k-label">'+esc(t('rfuel.startT'))+'</span></span>'+
      rfStepper('rf_t',rfTime(Number.isInteger(R.t)?R.t:540),'rfStart(-30)','rfStart(30)',false,false)+'</div>');
    h+=uiList(rows);
  }
  const P=rfPlanNow(), kg=rfKg();
  if(!P)return uiScreen({title:t('rfuel.title'),body:h+rfWhy()});
  /* the totals */
  const day=dayTargets(R.date);
  const tot=(v,l)=>'<div><b class="num">'+esc(v)+'</b><small>'+esc(l)+'</small></div>';
  h+='<div class="rf-tot'+(+day.kcal>0?'':' n3')+'">'+tot(t('rfuel.g',{n:fmtNum(P.tot.g)}),t('rfuel.totCarb'))+tot(t('rfuel.l',{n:fmtNum(Math.round(P.tot.ml/100)/10)}),t('rfuel.totFluid'))+
    tot(t('rfuel.g',{n:fmtNum(Math.round(P.tot.na/100)/10)}),t('rfuel.totNa'))+(+day.kcal>0?tot(fmtNum(Math.round(+day.kcal)),t('rfuel.totDay')):'')+'</div>';
  /* before */
  const G=rfGut(r.kit), L=rfLoadDays(R,kg), pre=P.rows.find(y=>y.k==='pre'), bef=[];
  bef.push(rfStep(t('rfuel.weeksBefore'),t('rfuel.gutT'),t('rfuel.gutSub',{g:P.gph}),G.long?t('rfuel.gutFed',{fed:G.fed,n:G.long}):t('rfuel.gutNone')));
  if(L.length)bef.push(rfStep(t('rfuel.dayBefore',{n:L.length}),t('rfuel.loadT'),
    kg?t('rfuel.loadSub',{lo:L[0].gkg[0],hi:L[0].gkg[1],g:fmtNum(L[0].g)}):t('rfuel.loadSubNoKg',{lo:L[0].gkg[0],hi:L[0].gkg[1]}),''));
  if(pre)bef.push(rfStep(t('rfuel.morning'),t('rfuel.preT',{time:rfTime(pre.t)}),t('rfuel.preSub',{h:Math.round((P.t0-pre.t)/60),g:fmtNum(pre.g)}),''));
  h+=uiList(bef,t('rfuel.before'));
  if(typeof rfMaint==='function'&&rfMaint())h+='<p class="tiny muted rf-note">'+esc(t('rfuel.calm',{from:rfDayN(addDays(R.date,-RFUEL.CALM_BEFORE)),to:rfDayN(addDays(R.date,RFUEL.CALM_AFTER))}))+'</p>';
  /* the stomach: what to do on which days so it holds on the way, for this start whatever its kind */
  h+=rfGutList(R,r,P);
  /* on the way: the two numbers the person moves, and the stomach */
  h+=uiList([
    '<div class="k-row rf-wrap"><span class="k-main"><span class="k-label">'+esc(t('rfuel.gph'))+'</span><span class="k-sub">'+esc(t('rfuel.gphRange',{lo:P.band.lo,hi:P.band.hi}))+'</span></span>'+
      rfStepper('rf_gph',t('rfuel.g',{n:P.gph}),'rfGph(-5)','rfGph(5)',P.gph<=P.band.lo,P.gph>=P.band.hi)+'</div>',
    '<div class="k-row rf-wrap"><span class="k-main"><span class="k-label">'+esc(t('rfuel.mlph'))+'</span><span class="k-sub">'+esc(t('rfuel.mlRange'))+'</span></span>'+
      rfStepper('rf_ml',t('rfuel.ml',{n:P.ml}),'rfMl(-50)','rfMl(50)',P.ml<=RFUEL.ML[0],P.ml>=RFUEL.ML[1])+'</div>',
    uiRow({cls:'rf-wrap',label:t('rfuel.gut'),sub:t('rfuel.gutOnSub'),rawSub:true,
      end:'<button type="button" class="pp-sw" id="rf_gut" role="switch" aria-checked="'+!!r.gut+'" aria-label="'+esc(t('rfuel.gut'))+'" onclick="rfGutFlip()"><i class="sw" aria-hidden="true"></i></button>'}),
    rfSwitch('rf_remind',t('rfuel.remind'),t('rfuel.remindSub',{n:RFGUT.EVERY}),rfRemindOn(),'rfRemindFlip()')
  ],t('rfuel.way'));
  h+='<div class="k-list rf-hours">'+P.rows.filter(y=>y.k!=='pre').map(rfHourRow).join('')+'</div>';
  /* what will be eaten */
  const kit=(r.kit||[]);
  h+=uiList(kit.map(function(k,i){
    const n=rfTested(k.n);
    return uiRow({label:k.n,sub:n?t('rfuel.tested',{n:n}):t('rfuel.untested'),rawSub:true,value:t('rfuel.g',{n:k.c}),
      end:'<button type="button" class="k-icon" aria-label="'+esc(t('rfuel.kitDel',{name:k.n}))+'" onclick="rfKitDel('+i+')">'+icon('trash',18)+'</button>'});
  }).concat([kit.length?'':'<p class="tiny muted rf-pad">'+esc(t('rfuel.kitEmpty'))+'</p>',
    '<div class="k-row rf-add">'+uiField({id:'rf_kn',aria:t('rfuel.kitName'),place:t('rfuel.kitName')})+
      uiField({id:'rf_kc',aria:t('rfuel.kitC'),place:t('rfuel.kitCs'),mode:'numeric'})+
      '<button type="button" class="k-icon" aria-label="'+esc(t('rfuel.kitAdd'))+'" onclick="rfKitAdd()">'+icon('plus',18)+'</button></div>'].filter(Boolean)),t('rfuel.kit'));
  /* the stops */
  const stops=(r.stops||[]);
  h+=uiList(R.dist?stops.map(function(s,i){
    return uiRow({label:t('rfuel.stopT',{n:i+1})+(s.n?' · '+s.n:''),raw:false,value:t('rfuel.km',{n:fmtNum(s.km)}),
      end:'<button type="button" class="k-icon" aria-label="'+esc(t('rfuel.stopDel',{km:fmtNum(s.km)}))+'" onclick="rfStopDel('+i+')">'+icon('trash',18)+'</button>'});
  }).concat(['<div class="k-row rf-add">'+uiField({id:'rf_sk',aria:t('rfuel.stopKm'),place:t('rfuel.stopKm'),mode:'decimal'})+
      uiField({id:'rf_sn',aria:t('rfuel.stopName'),place:t('rfuel.stopName')})+
      '<button type="button" class="k-icon" aria-label="'+esc(t('rfuel.stopAdd'))+'" onclick="rfStopAdd()">'+icon('plus',18)+'</button></div>']):
    ['<p class="tiny muted rf-pad">'+esc(t('rfuel.stopNeedKm'))+'</p>'],t('rfuel.stops'));
  h+=rfWhy();
  const n=rfWritten(R.id);
  setTimeout(function(){const c=NAV[NAV.length-1];if(c&&c.screen==='racefuel'&&document.getElementById('rf_kn'))uiFormDraft('rfkit:'+R.id,'.k-screen')},0);
  return uiScreen({title:t('rfuel.title'),body:h,
    bar:n?'<p class="sm muted rf-wrote">'+esc(t('rfuel.written',{n:n,date:rfDayN(R.date)}))+'</p>':uiBtn(t('rfuel.write',{date:rfDayN(R.date)}),'rfWriteNow(this)','primary rf-go')});
}
function rfSwitch(id,label,sub,on,js){
  return uiRow({cls:'rf-wrap',label:label,sub:sub,rawSub:true,
    end:'<button type="button" class="pp-sw" id="'+id+'" role="switch" aria-checked="'+!!on+'" aria-label="'+esc(label)+'" onclick="'+js+'"><i class="sw" aria-hidden="true"></i></button>'});
}
/* The stomach's days for start R (domain/race-fuel.js rfGutPlan): a dated row each, the switch for a stomach that often
   troubles on long sessions first, since it adds the days of fewer fermenting foods. */
function rfGutList(R,r,P){
  const untested=(r.kit||[]).filter(k=>k&&k.n&&!rfTested(k.n)).length;
  const rows=rfGutPlan(R,{trouble:!!r.trouble,untested:untested,gph:P.gph});
  const sd=d=>fmtDate(d,{day:'numeric',month:'short'});
  const when=x=>x.from&&x.from!==x.to?t('rfuel.gFromTo',{from:sd(x.from),to:sd(x.to)}):x.from?sd(x.from):t('rfuel.gBy',{date:sd(x.to)});
  const step=x=>{
    if(x.k==='test')return rfStep(when(x),t('rfuel.gTestT'),t('rfuel.gTestSub',{n:x.n}),'');
    if(x.k==='way')return rfStep(t('rfuel.gWayW'),t('rfuel.gWayT',{n:x.every}),t('rfuel.gWaySub',{g:P.gph}),'');
    if(x.k==='heat')return rfStep(t('rfuel.gHeatW'),t('rfuel.gHeatT'),t('rfuel.gHeatSub'),'');
    if(x.k==='sos')return rfStep(t('rfuel.gSosW'),t('rfuel.gSosT'),t('rfuel.gSosSub'),'');
    if(x.k==='pain')return rfStep(t('rfuel.gPainW'),t('rfuel.gPainT'),t('rfuel.gPainSub'),'');
    if(x.k==='morning')return rfStep(t('rfuel.morning'),t('rfuel.gMornT'),t('rfuel.gMornSub'),'');
    if(x.k==='low')return rfStep(when(x),t('rfuel.gLowT'),t('rfuel.gLowSub'),'');
    return rfStep(when(x),t('rfuel.gFibreT'),t('rfuel.gFibreSub'),'');
  };
  return uiList([rfSwitch('rf_trouble',t('rfuel.trouble'),t('rfuel.troubleSub'),!!r.trouble,'rfTroubleFlip()')].concat(rows.map(step)),t('rfuel.stomach'));
}
function rfStep(when,what,sub,end){
  return'<div class="k-row rf-step"><span class="rf-when">'+esc(when)+'</span><span class="k-main"><span class="k-label">'+esc(what)+'</span>'+
    '<span class="k-sub">'+esc(sub)+'</span>'+(end?'<span class="k-sub">'+esc(end)+'</span>':'')+'</span></div>';
}
function rfHourRow(y){
  if(y.k==='stop')return'<div class="k-row rf-stop"><span class="rf-when num">'+esc(rfTime(y.t))+'<small>'+esc(t('rfuel.km',{n:fmtNum(y.km)}))+'</small></span>'+
    '<span class="k-main"><span class="k-label">'+esc(t('rfuel.stopT',{n:y.i})+(y.n?' · '+y.n:''))+'</span><span class="k-sub">'+
    esc(t('rfuel.stopCarry',{g:fmtNum(y.carry.g),ml:fmtNum(y.carry.ml),h:fmtNum(y.carry.h)}))+'</span></span></div>';
  const what=y.items.length?y.items.map(i=>i.q>1?t('rfuel.itemQ',{n:i.q,name:i.n}):i.n).join(' + '):y.g>0?t('rfuel.hourCarb',{g:y.g}):t('rfuel.hourSips');
  return'<div class="k-row rf-hour"><span class="rf-when num">'+esc(rfTime(y.t))+'<small>'+esc(y.km!=null?(y.h?t('rfuel.km',{n:fmtNum(y.km)}):t('rfuel.start')):'')+'</small></span>'+
    '<span class="k-main"><span class="k-label">'+esc(what)+'</span><span class="k-sub">'+esc(t('rfuel.hourLine',{ml:fmtNum(y.ml),na:fmtNum(y.na)}))+'</span></span>'+
    '<span class="k-value num">'+esc(t('rfuel.g',{n:y.g}))+'</span></div>';
}
function rfWhy(){return uiList([uiRow({label:t('rfuel.why'),onclick:'rfWhySheet()',chev:true})])}
function rfWhySheet(){sheet('<h3>'+esc(t('rfuel.why'))+'</h3>'+['rfuel.why1','rfuel.why2','rfuel.why3','rfuel.why4','rfuel.why6','rfuel.why5'].map(k=>'<p class="sm muted">'+esc(t(k))+'</p>').join(''))}

/* ---------- what a tap does: every change is one rfEdit ---------- */
function rfFlip(id){const r=rfState();rfEdit({on:!(r&&r.on&&r.cal===id),cal:id});render()}
function rfPickRace(id){const r=rfState();rfEdit({cal:id,on:!!(r&&r.on),dur:null,t:null,stops:[],wrote:''});render()}
function rfDur(d){const R=rfRace();if(!R)return;rfEdit({dur:clamp((R.dur||240)+(R.dur?d:0),60,72*60)});render()}
function rfStart(d){const R=rfRace();if(!R)return;rfEdit({t:clamp((Number.isInteger(R.t)?R.t:540)+d,0,1410)});render()}
function rfGph(d){const P=rfPlanNow();if(!P)return;rfEdit({gph:clamp(P.gph+d,P.band.lo,P.band.hi)});render()}
function rfMl(d){const P=rfPlanNow();if(!P)return;rfEdit({ml:clamp(P.ml+d,RFUEL.ML[0],RFUEL.ML[1])});render()}
function rfTroubleFlip(){const r=rfState();rfEdit({trouble:!(r&&r.trouble)});render()}
function rfRemindFlip(){rfEdit({remind:!rfRemindOn()});render()}
function rfGutFlip(){const r=rfState();rfEdit({gut:!(r&&r.gut)});render()}
function rfKitAdd(){
  const n=String(($('#rf_kn')||{}).value||'').trim().slice(0,60), c=Math.round(decNum(($('#rf_kc')||{}).value));
  if(!n||!(c>0&&c<=200)){toast(t('rfuel.kitBad'),{kind:'warn'});return}
  const r=rfState();rfEdit({kit:(r.kit||[]).concat([{n:n,c:c}])});uiFormDone('rfkit:'+rfRace().id);render();
}
function rfKitDel(i){const r=rfState(), k=(r.kit||[]).slice();k.splice(i,1);rfEdit({kit:k});render()}
function rfStopAdd(){
  const R=rfRace(), km=decNum(($('#rf_sk')||{}).value), n=String(($('#rf_sn')||{}).value||'').trim().slice(0,40);
  if(!R||!R.dist||!(km>0&&km<R.dist)){toast(t('rfuel.stopBad'),{kind:'warn'});return}
  const r=rfState();rfEdit({stops:(r.stops||[]).concat([{km:Math.round(km*10)/10,n:n}]).sort((a,b)=>a.km-b.km)});uiFormDone('rfkit:'+R.id);render();
}
function rfStopDel(i){const r=rfState(), s=(r.stops||[]).slice();s.splice(i,1);rfEdit({stops:s});render()}
function rfWriteNow(b){
  const n=rfWrite({meal:t('rfuel.meal'),name:it=>it.n||t('rfuel.carbName')});
  if(n){haptic('success');toast(t('rfuel.wroteToast',{n:n}),{kind:'ok'})}
  render();
}

if(typeof uiFormDef==='function')uiFormDef('rfkit',{get title(){return t('rfuel.title')},open:function(){go('racefuel')}});
