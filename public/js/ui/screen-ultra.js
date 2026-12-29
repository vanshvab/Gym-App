/* OVERHUMAN — race day and the recovery after an ultra or a start of several days (Ivan, 29 Dec: first the body's
   build-up, then the event, then rest and recovery)

     ultraDay {sc}      the week before, every day of the start (effort, stops, sleep, the night), when to stop and get help,
                        and the days after it with their dates
     splUltraRow(p)     the row on the plan's page that opens it; nothing for a start that is not an ultra

   Every figure is domain/ultra.js; here it is only drawn. The sport's hue marks the sport; the one `warn` mark is the list of
   signs to stop. */

const ulClock=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
/* a minute of a stage from its own midnight: the clock, and which later day it falls on */
const ulAt=m=>m<1440?ulClock(m):m<2880?t('ultra.nextDay',{t:ulClock(m)}):t('ultra.dayN',{n:Math.floor(m/1440)+1,t:ulClock(m)});
const ulH=h=>fmtNum(Math.round(h*2)/2);
function splUltraRow(p){
  const x=stpRace(p), u=x?ultraOf(x):stpUltra(p); if(!u||p.to<addDays(today(),-60))return'';
  return uiList([uiRow({raw:true,pic:uiPic('target'),label:esc(t('ultra.row')),sub:esc(u.multi?t('ultra.rowVn',{n:u.n}):t('ultra.rowV',{h:ulH(u.hours)})),chev:true,onclick:"go('ultraDay',{sc:'"+p.sports[0]+"'})"})]);
}
const ulCard=(h,body,cls)=>'<div class="card ul-c'+(cls?' '+cls:'')+'"><h3>'+h+'</h3>'+body+'</div>';
const ulP=s=>'<p class="spl-p">'+esc(s)+'</p>';
const ulLi=l=>'<ul class="ul-l">'+l.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
/* A stage as one bar from start to finish: the night shaded, each stop a tick, a planned sleep a block; hours under it. */
function ulBar(D,s){
  const W=322, H=58, P=6, x=m=>P+(m-s.t)/Math.max(1,s.dur)*(W-2*P), y=16, h=18;
  let g='<rect x="'+P+'" y="'+y+'" width="'+(W-2*P)+'" height="'+h+'" rx="5" fill="var(--sport)" opacity=".75"/>';
  s.night.forEach(n=>{g+='<rect x="'+x(n[0]).toFixed(1)+'" y="'+y+'" width="'+(x(n[1])-x(n[0])).toFixed(1)+'" height="'+h+'" fill="var(--fg)" opacity=".55"/>'});
  s.stops.forEach(z=>{g+='<rect x="'+(x(z.at)-1.5).toFixed(1)+'" y="'+(y-5)+'" width="3" height="'+(h+10)+'" rx="1" fill="var(--fg)"/>'});
  s.sleep.filter(z=>z.at!=null).forEach(z=>{g+='<rect x="'+x(z.at).toFixed(1)+'" y="'+(y-6)+'" width="'+Math.max(6,x(z.at+z.min[1])-x(z.at)).toFixed(1)+'" height="'+(h+12)+'" rx="3" fill="var(--bg)" stroke="var(--fg)" stroke-width="1.5"/>'});
  const lab=(m,a)=>'<text x="'+x(m).toFixed(1)+'" y="'+(H-4)+'" font-size="12" text-anchor="'+a+'" fill="var(--fg-2)">'+esc(ulClock(m))+'</text>';
  return'<svg class="ul-bar" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('ultra.stageSpan',{a:ulClock(s.t),b:ulAt(s.end)}))+'">'+g+lab(s.t,'start')+lab(s.end,'end')+'</svg>'+
    '<div class="spw-lg">'+'<span><i style="background:var(--sport)"></i>'+esc(t('ultra.lgDay'))+'</span>'+(s.night.length?'<span><i style="background:var(--fg);opacity:.55"></i>'+esc(t('ultra.nightT'))+'</span>':'')+(s.stops.length?'<span><i style="background:var(--fg);width:3px;height:12px"></i>'+esc(t('ultra.stopsT'))+'</span>':'')+'</div>';
}
/* The days after as one strip: rest, calm, back, each its share of the days, in shades of the sport. */
function ulStrip(tail){
  const W=322, P=2, n=tail.calm+tail.back, x=d=>P+d/n*(W-2*P), seg=(a,b,o)=>b>a?'<rect x="'+x(a).toFixed(1)+'" y="4" width="'+(x(b)-x(a)-2).toFixed(1)+'" height="16" rx="4" fill="var(--sport)" opacity="'+o+'"/>':'';
  return'<svg class="ul-bar" viewBox="0 0 '+W+' 24" aria-hidden="true">'+seg(0,tail.rest,.25)+seg(tail.rest,tail.calm,.55)+seg(tail.calm,n,.9)+'</svg>';
}
/* A row that opens: the name, a short value on the right, the explanation under it once tapped. */
const ulMore=(k,v,body)=>'<details class="ul-r"><summary><span>'+esc(k)+'</span>'+(v?'<b>'+esc(v)+'</b>':'')+icon('down',16)+'</summary><div class="ul-rb">'+body+'</div></details>';
const ulShort=d=>fmtDate(d,{day:'numeric',month:'short'});
function ulStage(D,s,i,many){
  const bike=D.sport==='bike', out=[];
  out.push('<div class="spl-f"><span>'+esc(t('ultra.startEnd'))+'</span><b>'+esc(t('ultra.stageSpan',{a:ulClock(s.t),b:ulAt(s.end)}))+'</b></div>'+ulBar(D,s));
  const rows=[];
  if(s.night.length)rows.push(ulMore(t('ultra.nightT'),t('ultra.stageSpan',{a:ulAt(s.night[0][0]),b:ulAt(s.night[s.night.length-1][1])}),ulP(t('ultra.nightOn',{a:ulAt(s.night[0][0]),b:ulAt(s.night[s.night.length-1][1])}))));
  const sl=s.sleep.map(z=>z.k==='nap'?t('ultra.sleepNap'):z.k==='naps'?t('ultra.sleepNaps',{t:ulAt(z.at)}):z.k==='long'?t('ultra.sleepLong',{t:ulAt(z.at)}):t('ultra.sleepStop',{t:ulAt(z.at)}));
  rows.push(ulMore(t('ultra.sleepT'),'',ulP(sl.length?sl.join(' '):many?t('ultra.bed',{n:D.bed}):t('ultra.sleepNone'))));
  rows.push(ulMore(t('ultra.stopsT'),bike&&s.stops.length?String(s.stops.length):'',bike?ulLi(s.stops.map(z=>t(z.k==='meal'?'ultra.stopMeal':'ultra.stopShort',{t:ulAt(z.at)}))):ulP(t('ultra.stopRun',{a:D.effort.stops[0],b:D.effort.stops[1]}))));
  return'<div class="ul-st">'+out.join('')+'<div class="ul-rs">'+rows.join('')+'</div></div>';
}
/* The way there and back as tiles, the one the person is in outlined: build-up, taper, the start, then the three parts of
   the recovery (domain/ultra.js ultraTail). */
function ulPath(p,x,tail){
  const tp=(p.weeks||[]).find(w=>w.phase==='taper'), end=calRaceEnd(x), a=tail&&tail.from, now=today();
  const l=[['ultra.phPrep',p.from,tp?addDays(tp.from,-1):addDays(x.date,-1)]].concat(tp?[['ultra.phTaper',tp.from,addDays(x.date,-1)]]:[],[['ultra.phRace',x.date,end?end.date:x.date]]);
  if(a){const r=tail.rest,c=tail.calm,b=tail.back;
    if(r>0)l.push(['ultra.restT',a,addDays(a,r-1)]);if(c>r)l.push(['ultra.calmT',addDays(a,r),addDays(a,c-1)]);if(b>0)l.push(['ultra.backT',addDays(a,c),addDays(a,c+b-1)])}
  return'<h3 class="ul-h">'+esc(t('ultra.pathT'))+'</h3><div class="ul-path">'+l.map(([k,f,u])=>'<div'+(now>=f&&now<=u?' class="on" aria-current="step"':'')+'><b>'+esc(t(k))+'</b><small>'+esc(ulShort(f))+'</small></div>').join('')+'</div>';
}
function ulHero(p,x,name,sum,sc){
  const n=dayGap(today(),x.date), w=p.weeks||[], i=Math.max(0,Math.min(w.length,stpWeekOf(p,today())+1)), pct=w.length?Math.round(Math.min(1,Math.max(0,dayGap(p.from,today())/Math.max(1,dayGap(p.from,x.date))))*100):0;
  return'<div class="card ul-hero"'+sportAttr(sc)+'><img src="'+sportBigSrc(sc)+'" alt="" decoding="async" width="150" height="184"><div class="ul-hi"><small>'+esc(splDate(x.date))+'</small><h2 translate="no">'+esc(name)+'</h2><p>'+esc(sum)+'</p>'+
    (n>0?'<b class="ul-big">'+n+'</b><p>'+esc(t('splan.days',{n}).replace(/^\d+\s*/,''))+'</p>':'<p class="ul-big2">'+esc(t(n?'splan.past':'splan.today'))+'</p>')+'</div>'+
    (w.length&&n>0?'<div class="ul-prog" role="img" aria-label="'+esc(t('ultra.heroWk',{i,n:w.length}))+'"><i style="width:'+pct+'%"></i></div><small class="ul-wk">'+esc(t('ultra.heroWk',{i,n:w.length}))+'</small>':'')+'</div>';
}
function viewUltraDay(q){
  const sc=q&&q.sc==='bike'?'bike':'run', p=stpOn(sc), x=p&&stpRace(p), D=x?ultraDay(x):null;
  if(!D)return uiScreen({title:t('ultra.title'),body:ulP(t('splan.emptyT'))});
  const bike=sc==='bike', E=D.effort, tail=ultraTail(x), many=D.stages.length>1, name=x.name||splWhat(+x.dist||0);
  const sum=many?t('ultra.sumMany',{n:D.stages.length,h:ulH(D.hours)}):t(bike?'ultra.sumOne_bike':'ultra.sumOne',{h:ulH(D.hours),from:ulClock(D.stages[0].t)});
  const dark=[].concat(...D.stages.map(s=>s.night)).reduce((a,n)=>a+n[1]-n[0],0);
  const k3=[[t('ultra.kTime'),t('ultra.rowV',{h:ulH(D.hours)}),many?t('ultra.rowVn',{n:D.stages.length}):t('ultra.kFrom',{t:ulClock(D.stages[0].t)})],
    [t('ultra.kDark'),dark?splHM(dark):'—',dark?t('ultra.kDarkS'):t('ultra.kLight')],
    [t('ultra.kBack'),tail?t('ultra.kDays',{n:tail.calm+tail.back}):'',tail?t('ultra.kBackS',{n:tail.rest}):'']];
  const head=ulHero(p,x,name,sum,sc)+'<div class="card spl-k3">'+k3.map(([k,v,s2])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b><small>'+esc(s2)+'</small></div>').join('')+'</div>'+ulPath(p,x,tail);
  /* when to stop: always in sight */
  const signs=[t('ultra.sNoUrine'),t('ultra.sConfused'),t('ultra.sChest'),t('ultra.sHot')].concat(bike?[t('ultra.sBike')]:[]);
  const stop=ulCard(icon('warn',18)+'<span>'+esc(t('ultra.stopNowT'))+'</span>',ulLi(signs)+ulP(t('ultra.pills')),'ul-warn');
  const stages=D.stages.map((s,i)=>ulCard(esc(many?t('ultra.stage',{n:i+1})+' · '+splDay(s.date):splDay(s.date)),ulStage(D,s,i,many))).join('');
  /* the day: effort, the week before, the first ultra, behind rows */
  const eff=bike?(E.watt?t('ultra.effortBike',{a:E.watt[0],b:E.watt[1],c:E.climb,p:Math.round(E.share[0]*100)+'–'+Math.round(E.share[1]*100)}):t('ultra.effortBikeF')):t('ultra.effortRun')+(E.hr?' '+t('ultra.effortHr',{a:E.hr[0],b:E.hr[1]}):'');
  const day=ulCard(esc(t('ultra.dayT')),'<div class="ul-rs">'+ulMore(t('ultra.effortT'),'',ulP(eff)+ulP(t(bike?'ultra.drowsy':'ultra.drowsyRun'))+ulP(t('ultra.drink')))+
    ulMore(t('ultra.beforeT'),'',ulLi([t('ultra.bank'),t('ultra.nothingNew'),t('ultra.ill')])+'<h4>'+esc(t('ultra.heatT'))+'</h4>'+ulLi([t('ultra.heat'),t('ultra.alt')]))+
    ulMore(t('ultra.firstT'),'',ulP(t('ultra.firstS'))+ulP(t('ultra.first'))+ulP(t('ultra.firstAge')))+'</div>');
  /* after: the strip, each part a row with its dates, the rest behind one row */
  let after='';
  if(tail&&tail.from){
    const a=tail.from, r=tail.rest, c=tail.calm, b=tail.back, span=(i,n)=>t('ultra.span',{a:ulShort(addDays(a,i)),b:ulShort(addDays(a,i+n-1))});
    const row=(k,s,i,n)=>n>0?ulMore(t(k),span(i,n),ulP(t(s,{n}))):'';
    after=ulCard(esc(t('ultra.afterT')),ulStrip(tail)+'<div class="ul-rs">'+row('ultra.restT','ultra.restS',0,r)+row('ultra.calmT','ultra.calmS',r,c-r)+row('ultra.backT','ultra.backS',c,b)+
      ulMore(t('ultra.othersT'),'',ulP(t('ultra.allSports'))+ulLi([t('ultra.food'),t('ultra.feverAfter')].concat(D.drive?[t('ultra.noDrive')]:[])))+
      ulMore(t('ultra.why'),'',ulP(t('ultra.whyS')))+'</div>');
  }
  return'<div class="spl"'+sportAttr(sc)+'>'+uiScreen({title:t('ultra.title'),compact:true,body:'<div class="ul">'+head+stop+stages+day+after+'</div>'})+'</div>';
}
