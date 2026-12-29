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
function ulStage(D,s,i,many){
  const bike=D.sport==='bike', out=[];
  out.push('<div class="spl-f"><span>'+esc(t('ultra.startEnd'))+'</span><b>'+esc(t('ultra.stageSpan',{a:ulClock(s.t),b:ulAt(s.end)}))+'</b></div>'+ulBar(D,s));
  if(s.night.length)out.push(ulP(t('ultra.nightOn',{a:ulAt(s.night[0][0]),b:ulAt(s.night[s.night.length-1][1])})));
  /* sleep */
  const sl=s.sleep.map(z=>z.k==='nap'?t('ultra.sleepNap'):z.k==='naps'?t('ultra.sleepNaps',{t:ulAt(z.at)}):z.k==='long'?t('ultra.sleepLong',{t:ulAt(z.at)}):t('ultra.sleepStop',{t:ulAt(z.at)}));
  out.push('<h4>'+esc(t('ultra.sleepT'))+'</h4>'+ulP(sl.length?sl.join(' '):many?t('ultra.bed',{n:D.bed}):t('ultra.sleepNone')));
  /* stops */
  out.push('<h4>'+esc(t('ultra.stopsT'))+'</h4>'+(bike?ulLi(s.stops.map(z=>t(z.k==='meal'?'ultra.stopMeal':'ultra.stopShort',{t:ulAt(z.at)}))):ulP(t('ultra.stopRun',{a:D.effort.stops[0],b:D.effort.stops[1]}))));
  return'<div class="ul-st">'+out.join('')+'</div>';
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
  const head='<div class="ul-hd"'+sportAttr(sc)+'><small>'+esc(splDate(x.date))+'</small><h2 translate="no">'+esc(name)+'</h2><p>'+esc(sum)+'</p></div>'+
    '<div class="card spl-k3">'+k3.map(([k,v,s2])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b><small>'+esc(s2)+'</small></div>').join('')+'</div>';
  /* the week before */
  const before=ulCard(esc(t('ultra.beforeT')),ulLi([t('ultra.bank'),t('ultra.nothingNew'),t('ultra.ill')])+'<details class="ul-why"><summary>'+esc(t('ultra.heatT'))+'</summary>'+ulLi([t('ultra.heat'),t('ultra.alt')])+'</details>');
  /* effort */
  const eff=bike?(E.watt?t('ultra.effortBike',{a:E.watt[0],b:E.watt[1],c:E.climb,p:Math.round(E.share[0]*100)+'–'+Math.round(E.share[1]*100)}):t('ultra.effortBikeF')):t('ultra.effortRun')+(E.hr?' '+t('ultra.effortHr',{a:E.hr[0],b:E.hr[1]}):'');
  const day=ulCard(esc(t('ultra.effortT')),ulP(eff)+ulP(t(bike?'ultra.drowsy':'ultra.drowsyRun'))+ulP(t('ultra.drink')));
  const stages=D.stages.map((s,i)=>ulCard(esc(many?t('ultra.stage',{n:i+1})+' · '+splDay(s.date):splDay(s.date)),ulStage(D,s,i,many))).join('');
  /* when to stop */
  const signs=[t('ultra.sNoUrine'),t('ultra.sConfused'),t('ultra.sChest'),t('ultra.sHot')].concat(bike?[t('ultra.sBike')]:[]);
  const stop=ulCard(icon('warn',18)+'<span>'+esc(t('ultra.stopNowT'))+'</span>',ulLi(signs)+ulP(t('ultra.pills')),'ul-warn');
  /* after */
  let after='';
  if(tail&&tail.from){
    const a=tail.from, r=tail.rest, c=tail.calm, b=tail.back, span=(i,n)=>t('ultra.span',{a:splDay(addDays(a,i)),b:splDay(addDays(a,i+n-1))});
    const row=(k,s,i,n)=>n>0?'<div class="ul-ph"><div class="spl-f"><span>'+esc(t(k))+'</span><b>'+esc(span(i,n))+'</b></div>'+ulP(t(s,{n}))+'</div>':'';
    after=ulCard(esc(t('ultra.afterT')),ulStrip(tail)+row('ultra.restT','ultra.restS',0,r)+row('ultra.calmT','ultra.calmS',r,c-r)+row('ultra.backT','ultra.backS',c,b)+
      ulP(t('ultra.allSports'))+ulLi([t('ultra.food'),t('ultra.feverAfter')].concat(D.drive?[t('ultra.noDrive')]:[]))+
      '<details class="ul-why"><summary>'+esc(t('ultra.why'))+'</summary>'+ulP(t('ultra.whyS'))+'</details>');
  }
  const first=ulCard(esc(t('ultra.firstT')),'<details class="ul-why"><summary>'+esc(t('ultra.firstS'))+'</summary>'+ulP(t('ultra.first'))+ulP(t('ultra.firstAge'))+'</details>');
  return'<div class="spl"'+sportAttr(sc)+'>'+uiScreen({title:t('ultra.title'),compact:true,body:'<div class="ul">'+head+stages+day+stop+after+before+first+'</div>'})+'</div>';
}
