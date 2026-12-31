/* OVERHUMAN — the training calendar on the screen: a week, plan against done; planning, moving, a pause
   The mockups Ivan said yes to on 23 Dec («починай, вони ок»), with rounded rectangles in place of every oval.
   Every number and state comes from domain/calendar.js; nothing is worked out here. Spec: docs/redesign/calendar.md 5. */

const CAL_SCOPES=()=>['all'].concat(smoShown().filter(k=>CAL_SPORTS.indexOf(k)>=0));
/* The words of a state, of a simple workout's kind and of a step. */
const CAL_ST={done:'cal.done',partial:'cal.partial',more:'cal.more',planned:'cal.planned',today:'cal.today',missed:'cal.missed',skipped:'cal.skipped',ask:'cal.ask',forecast:'cal.forecast'};
const CAL_KIND={easy:'cal.easy',long:'cal.long',tempo:'cal.tempo',int:'cal.int',rec:'cal.rec',test:'cal.test',race:'cal.race'};
const CAL_STEP={warm:'cal.warm',work:'cal.work',rest:'build.rest',cool:'cal.cool'};
const calTpl=x=>/^tpl:/.test(x.stw||'')?x.stw.slice(4):'';
const CAL_TPL_NAME={css:()=>t('cal.tplCss'),easy50:()=>t('cal.tplEasy'),endurance:()=>t('cal.tplEndurance'),recovery:()=>t('cal.tplRecovery'),sweetspot:()=>t('cal.tplSweetspot'),vo2:()=>t('cal.tplVo2'),
  threshold:sp=>t(sp==='run'?'cal.tplThresholdRun':sp==='swim'?'cal.tplThresholdSwim':'cal.tplThresholdBike')};
const calTplName=(k,sp)=>CAL_TPL_NAME[k]?CAL_TPL_NAME[k](sp):SCOPE_LABEL[sp]();
const calDate=(d,wd)=>fmtDate(d,Object.assign(wd?{weekday:'short'}:{},{day:'numeric',month:'short'})).replace(/\.(?=,|$)/g,'');
const calWd=d=>{const s=fmtDate(d,{weekday:'short'}).replace(/\.$/,'');return s[0].toUpperCase()+s.slice(1)};
const calHM=m=>{m=Math.round(m);return m<60?t('cal.min',{n:m}):Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
/* An id inside an onclick: a synced or restored state is not ours to trust, so nothing in it can close the quote. */
const calArg=id=>"decodeURIComponent('"+encodeURIComponent(String(id)).replace(/'/g,'%27')+"')";
/* What an entry is called. */
function calName(x){
  if(x.src==='meso'){
    const m=(ST.mesos||[]).find(y=>y.id===x.meso.id), d=m&&m.days[x.meso.d];
    return d?t('cal.gymDay',{n:x.meso.d+1,name:dayBare(d.name)}):t('nd.gym');
  }
  if(x.name)return x.name;
  if(x.prep&&x.prep.f&&SPL_FNAME[x.prep.f])return SCOPE_LABEL[x.sport]()+' · '+splFName(x.prep.f);      // hills, a fartlek (ui/screen-start-set.js)
  if(x.src==='stw'&&!x.prep)return calTplName(calTpl(x),x.sport);
  return(x.sub&&smoDef(x.sub)?smoName(x.sub):SCOPE_LABEL[x.sport]())+' · '+t(CAL_KIND[x.kind]||CAL_KIND.easy);
}
const calFactName=f=>f.k==='sess'?histName(f.rec):f.k==='mind'?mindName(f.rec):f.rec.type==='other'&&f.rec.name?f.rec.name:tr((ACT[f.rec.type]||ACT.other).n);
const calFactOpen=f=>f.k==='mind'?"go('smhist',{k:'meditate'})":f.k==='sess'?"histOpen('"+safeId(f.id)+"')":"actDetail('"+safeId(f.id)+"')";

/* What a tap on an entry of the week opens: the planned workout, or what was done with no plan. */
const calSee=i=>{const x=i.plan;return x?(x.est?"go('calItem',{m:'"+safeId(x.meso.id)+"',w:"+x.meso.w+",d:"+x.meso.d+",date:'"+x.date+"'})":"go('calItem',{id:"+calArg(x.id)+"})"):calFactOpen(i.fact)};

/* A state in a word, never in a colour alone. */
const CAL_TONE={done:'ok',partial:'warn',more:'warn',missed:'bad'};
function calChip(st){return'<span class="cal-st'+(CAL_TONE[st]?' '+CAL_TONE[st]:'')+'">'+(st==='done'?icon('check',13):'')+esc(t(CAL_ST[st]))+'</span>'}
/* The steps as bars: width is time, height the target; stronger is a higher zone. */
const CAL_ZOP=[.26,.42,.6,.8,1];
/* The width of every step in order, in seconds; 0 for one that is not drawn. A step until the Lap button has no length: it
   stands as long as the average one and fades out. */
function calGraphSecs(x){
  const f=stwFlat(x.steps), l=f.map(s=>stwSec(s,x.sport,x.date)), kn=l.filter(v=>v>0), avg=kn.length?kn.reduce((a,v)=>a+v,0)/kn.length:1;
  return f.map((s,i)=>s.dur.t==='lap'?avg:l[i]>0?l[i]:0);
}
function calGraph(x,h){
  const w=calGraphSecs(x), fl=stwFlat(x.steps).map((s,i)=>({s:s,sec:w[i],lap:s.dur.t==='lap'})).filter(o=>o.sec>0), T=fl.reduce((a,o)=>a+o.sec,0), W=320;
  if(!T)return'';
  let at=0;
  return'<svg class="cal-g" viewBox="0 0 '+W+' '+h+'" preserveAspectRatio="none" height="'+h+'" aria-hidden="true">'+fl.map(function(o){
    const g=o.s.tgt?stwDraw(o.s.tgt,x.steps,x.date):null, f=g?stwF(g):.4, z=stwZ(o.s.tgt,x.date)||1, b=o.sec/T*W, tall=q=>Math.max(4,Math.min(1,q/1.2)*h), H=tall(f), X=at; at+=b;
    if(g&&g.ramp){const e=stwEnds(g).map(p=>(h-tall(p/100)).toFixed(1)), l=(X+.6).toFixed(1), r=(X+.6+Math.max(1,b-1.2)).toFixed(1);return'<path d="M'+l+' '+e[0]+'L'+r+' '+e[1]+'V'+h+'H'+l+'z" fill="var(--sport,var(--acc))" opacity="'+CAL_ZOP[z-1]+'"/>'}
    if(o.lap)return[1,.7,.4,.15].map((k,i)=>'<rect x="'+(X+.6+i*b/4).toFixed(1)+'" y="'+(h-H).toFixed(1)+'" width="'+(b/4).toFixed(1)+'" height="'+H.toFixed(1)+'" fill="var(--sport,var(--acc))" opacity="'+(CAL_ZOP[z-1]*k).toFixed(2)+'"/>').join('');
    return'<rect x="'+(X+.6).toFixed(1)+'" y="'+(h-H).toFixed(1)+'" width="'+Math.max(1,b-1.2).toFixed(1)+'" height="'+H.toFixed(1)+'" rx="1.5" fill="var(--sport,var(--acc))" opacity="'+CAL_ZOP[z-1]+'"/>';
  }).join('')+'</svg>';
}
/* "1:10 / 1:10 · load 73 / 73": done against planned, only what is known. */
function calLine(x,f){
  const p=x?calPlan(x):{}, d=f?calFactSize(f):{}, out=[], n=v=>fmtNum(Math.round(v));
  if(d.min>0)out.push(calHM(d.min)+(p.min>0?' / '+calHM(p.min):'')); else if(p.min>0)out.push(calHM(p.min)); else if(p.from>0&&!f)out.push(t('build.fromV',{v:calHM(p.from)}));
  const dist=d.dist>0?d.dist:p.min>0?0:p.dist; if(dist>0)out.push(t('cal.km',{v:fmtNum(Math.round(dist*10)/10)}));
  if(d.load>0)out.push(p.load>0?t('cal.loadOf',{v:n(d.load),p:n(p.load)}):t('cal.load',{v:n(d.load)})); else if(p.load>0)out.push(t('cal.load',{v:n(p.load)}));
  return out.join(' · ');
}

/* ---------- the week ---------- */
function calItemHtml(i,all){
  const x=i.plan, sp=x?x.sport:i.fact.sport, name=x?calName(x):calFactName(i.fact), line=x&&x.est&&!i.fact?[t('cal.gymWk',{n:x.meso.w}),calLine(x)].filter(Boolean).join(' · '):calLine(x,i.fact);
  const go=calSee(i);
  return'<button type="button" class="cal-it"'+sportAttr(sp)+' onclick="'+go+'"><span class="cal-t">'+(all?'<span class="cal-ic" role="img" aria-label="'+esc(SCOPE_LABEL[sp]())+'">'+icon(smoIc(sp),16)+'</span>':'')+
    '<b>'+esc(name)+'</b>'+calChip(i.st)+'</span>'+(x&&x.src==='stw'?calGraph(x,22):'')+(line?'<small>'+esc(line)+'</small>':'')+'</button>';
}
function calDayHtml(d,items,all){
  const now=d===today(), add=d>=today()?'<button type="button" class="cal-plus" aria-label="'+esc(t('cal.addOn',{date:calDate(d,1)}))+'" onclick="go(\'calAdd\',{date:\''+d+'\'})">'+icon('plus',18)+'</button>':'';
  return'<div class="cal-day'+(now?' now':'')+(items.length?'':' rest')+'" data-d="'+d+'"'+(now?' aria-current="date"':'')+'><div class="cal-dd"><small>'+esc(calWd(d))+'</small><b>'+(+d.slice(8))+'</b></div>'+
    (items.length?'<div class="cal-its">'+items.map(i=>calItemHtml(i,all)).join('')+'</div>':'<span class="cal-rest">'+esc(t('cal.rest'))+'</span>')+add+'</div>';
}
/* Done of planned, with a bar. k: how much of the plan it fills, when that is not a/b. */
const calMeter=(l,a,b,f,k)=>'<div class="cal-m"><span>'+esc(l)+'</span><b>'+(a==null?'—':esc(f(a)))+(b>0?'<i>'+esc(t('cal.of',{v:f(b)}))+'</i>':'')+'</b>'+
    (b>0?'<span class="cal-tr" aria-hidden="true"><i style="width:'+Math.min(100,(k==null?a||0:k)/b*100).toFixed(1)+'%"></i></span>':'')+'</div>';
function calSum(ws,sc){
  const s=calWeekSummary(ws,sc), P=s.plan, D=s.done; if(!P.n&&!D.n)return'';
  const n=v=>fmtNum(Math.round(v)), end=addDays(ws,6), F=end<today()?loadSeries(end,end,sc==='all'?null:sc)[0]:ws<=today()?loadState(today(),sc==='all'?null:sc):loadForecast(end,sc==='all'?null:sc).rows.pop();
  const c=(v,l)=>'<div><b>'+esc(v)+'</b><small>'+esc(l)+'</small></div>';
  const four=[F&&F.fitness!=null?c(n(F.fitness),t('cal.fitness')):'',F&&F.fatigue!=null?c(n(F.fatigue),t('cal.fatigue')):'',F&&F.form!=null?c(uiSigned(F.form,0)||'0',t('cal.form')):'',
    D.dist>0?c(fmtNum(Math.round(D.dist*10)/10),t('nd.km')):''].filter(Boolean);
  return'<div class="card cal-sum"><b class="cal-sumt">'+esc(t('cal.week'))+'</b><div class="cal-two">'+calMeter(t('cal.time'),D.min,P.min,calHM,s.kept.min)+calMeter(t('cal.loadT'),s.unread&&!D.load?null:D.load,P.load,n,s.kept.load)+'</div>'+
    (four.length?'<div class="cal-four">'+four.join('')+'</div>':'')+(s.unknown?'<p class="tiny muted">'+esc(t('cal.unknown',{n:s.unknown}))+'</p>':'')+(s.unread?'<p class="tiny muted">'+esc(t('cal.unread',{n:s.unread}))+'</p>':'')+'</div>';
}
/* The sports as on Sport: its pinned glass switch with each sport's own colour (Ivan, 23 Dec: «У нас інший слайдер зверху. Кожна активність має свої кольори»). */
function viewCal(p){
  p=p||{}; const list=CAL_SCOPES(), sc=scopeOf('cal.scope',list,'all'), now=today(), v=p.mv?'m':calView(), at=calAt(p), ws=calDay(p.ws)?weekStart(p.ws):weekStart(at);
  const bar=uiScope({key:'cal.scope',label:t('nd.scSport'),cur:sc,fit:true,items:scopeItems(list).map(it=>it[0]==='all'?[it[0],t('cal.all'),it[2]]:it)});
  const ahead=calList().some(x=>x.date>=now&&!x.skip&&x.src!=='meso'), from=v==='w'?ws:at, addTo=from>now?from:now;
  const o=v==='w'?calWeekView(ws,sc):v==='m'?calMonthView(at,sc,p):calDayView(at,sc,p);
  const own=p.mv||sc==='gym'?'':uiList([STW_METRICS[sc]?uiRow({raw:true,pic:uiPic('edit'),label:esc(t('build.title')),chev:true,onclick:"go('calEdit',{sport:'"+sc+"',date:'"+addTo+"'})"})
    :uiRow({raw:true,pic:uiPic('edit'),label:esc(t('cal.add')),sub:esc(t('cal.addSub')),chev:true,onclick:"go('calAdd',{date:'"+addTo+"'})"})]);
  const body=uiSeg({id:'calview',label:t('cal.viewL'),cur:v,act:'calViewTo({v})',fit:true,items:[['d',t('cal.vDay')],['w',t('cal.vWeek')],['m',t('cal.vMonth')]]})+own+o.html+
    (o.likely?'<button type="button" class="cal-why" onclick="calEstInfo()">'+uiInfoGlyph()+'<span>'+esc(t('cal.estInfoT'))+'</span></button>':'')+
    (o.any||calList().length?'':'<div class="card cal-head"><p class="sm muted">'+esc(t('cal.emptyB'))+'</p>'+uiBtn(t('cal.add'),"go('calAdd',{date:'"+addTo+"'})",'primary')+'</div>')+
    (v==='w'?calSum(ws,sc):'')+(ahead&&!p.mv?uiList([uiRow({pic:uiPic('pause'),raw:true,label:esc(t('cal.pause')),sub:esc(t('cal.pauseSub')),chev:true,onclick:'calPauseSheet(3,"shift")'})]):'');
  const inner='<div class="k-stack cal">'+body+'</div>';
  return bar+uiScreen({title:t('cal.title'),right:'<button type="button" class="iconbtn" aria-label="'+esc(t('cal.add'))+'" onclick="go(\'calAdd\',{date:\''+addTo+'\'})">'+icon('plus',20)+'</button>',
    body:sc==='all'?inner:sportIn(sc,inner)});
}
function calWeekView(ws,sc){
  const end=addDays(ws,6), items=calItems(ws,end,sc), by=calByDay(items);
  return{any:items.length>0,likely:items.some(i=>i.st==='forecast'),
    html:calNavBar(esc(calDate(ws)+' – '+calDate(end)),'cal.prev','cal.next')+(ws!==weekStart(today())?uiBtn(t('cal.thisWeek'),"calWeek('')",'ghost'):'')+
      '<div class="cal-week">'+[0,1,2,3,4,5,6].map(k=>{const d=addDays(ws,k);return calDayHtml(d,by[d]||[],sc==='all')}).join('')+'</div>'};
}
/* The week on screen is a place, not a choice: it lives with the screen (NAV) and today's week is back next time. */
const calNav=()=>{const n=NAV[NAV.length-1];if(!n)return calBlockNav();if(!n.params)n.params={};return n.params};
function calWeek(ws){Object.assign(calNav(),{ws:ws,at:'',op:''});render()}
function calEstInfo(){sheet('<h3>'+esc(t('cal.estInfoT'))+'</h3><p class="anp">'+esc(t('cal.estInfo'))+'</p>')}
function calOpen(sc,p){if(CAL_SCOPES().indexOf(sc)>=0)viewSet('cal.scope',sc);go('cal',p)}

/* ---------- one planned workout ---------- */
function calAbs(s,sp,date){
  if(!s.tgt)return t('cal.free');
  const a=calAbsV(s.tgt,sp,date), z=a.v||s.tgt.ramp?0:stwZ(s.tgt,date);
  if(z)return t(SB_ZN[z-1])+' · '+t(SB_TALK[z]);                      // no threshold: words, as in the builder
  return[a.v,a.pct].filter(Boolean).join(' · ');
}
/* {v: the target in the person's own figures, '' with no threshold; pct: the same in per cent of it, '' for figures typed
   without one}. */
function calAbsV(tgt,sp,date){
  const s={tgt:tgt}, rel=stwRel(tgt,date), lo=rel?Math.round(rel.lo):0, hi=rel?Math.round(rel.hi):0, pct=rel?t('cal.ofThr',{v:lo===hi?lo:lo+'–'+hi}):'', a=stwAbs(s.tgt,sp,date), r=a?(a.lo===a.hi?a.lo:a.lo+'–'+a.hi):'';
  const m=sp==='swim'?100:1000, pace=v=>{const c=Math.round(m/v);return Math.floor(c/60)+':'+String(c%60).padStart(2,'0')};
  if(s.tgt.ramp){                                                     // from where to where: 150 → 250 W
    const way=(p,q)=>s.tgt.ramp==='up'?p+' → '+q:q+' → '+p, pc=rel?t('cal.ofThr',{v:way(lo,hi)}):'', n=a&&(a.unit==='m/s'?way(pace(a.lo),pace(a.hi)):way(a.lo,a.hi));
    return{v:a?t(a.unit==='m/s'?sp==='swim'?'cal.pace100':'cal.paceKm':a.unit==='W'?'cal.watts':'cal.bpm',{v:n}):'',pct:pc};
  }
  if(a&&a.unit==='m/s')return{v:t(sp==='swim'?'cal.pace100':'cal.paceKm',{v:a.lo===a.hi?pace(a.lo):pace(a.hi)+'–'+pace(a.lo)}),pct:pct};
  return{v:a&&s.tgt.m==='power'?t('cal.watts',{v:r}):a&&s.tgt.m==='hr'?t('cal.bpm',{v:r}):'',pct:pct};
}
function calSteps(x){
  const row=(s,ind)=>uiRow({raw:true,cls:ind?'cal-ind'+(ind>1?' two':''):'',pic:'<i class="cal-zc" style="opacity:'+CAL_ZOP[(stwZ(s.tgt,x.date)||1)-1]+'"></i>',
    label:esc(t(sbWord(x.sport,s))+' · '+(s.dur.t==='lap'?t('build.lap'):s.dur.t==='dist'?(s.dur.v%1000?t('build.m',{v:fmtNum(s.dur.v)}):t('cal.km',{v:fmtNum(s.dur.v/1000)})):s.dur.v%60?t('cal.sec',{n:s.dur.v}):t('cal.min',{n:s.dur.v/60}))),sub:esc(calAbs(s,x.sport,x.date)+(s.cad&&SB_CAD[x.sport]?' · '+t(SB_CAD[x.sport],{v:s.cad.lo===s.cad.hi?s.cad.lo:s.cad.lo+'–'+s.cad.hi}):''))});
  const walk=(l,ind)=>l.reduce((a,s)=>a.concat(s.k==='rep'?['<div class="cal-rep'+(ind?' in':'')+'">'+icon('repeat',16)+'<span>'+esc(t('cal.times',{n:s.n}))+'</span></div>'].concat(walk(s.steps,ind+1)):[s.dr&&SWD[s.dr]?swdRow(s,x,ind,plrLen(s)):row(s,ind)]),[]);
  /* a swim with drills says what is taken to the pool, and the kit is one tap away (ui/swim-drills.js) */
  return'<div class="k-group"><div class="k-sec">'+esc(t('cal.steps'))+'</div>'+uiList(walk(x.steps,0))+'</div>'+(x.sport==='swim'&&swdIn(x.steps)?uiList([swdKitRow()]):'');
}
/* What the screen is about: an entry, or a gym day that only has a likely date. */
function calSubject(p){
  if(p.id)return calGet(p.id);
  /* a day once put on a date and missed is offered again as likely: the tap was on that one, not on the missed one */
  const m=(ST.mesos||[]).find(y=>safeId(y.id)===p.m); if(!m||!m.days[p.d])return null;
  const f=calGymAhead(addDays(today(),365)).find(x=>x.meso.id===m.id&&x.meso.w===p.w&&x.meso.d===p.d);
  return f||calGet('m:'+m.id+':'+p.w+':'+p.d);
}
function viewCalItem(p){
  const x=calSubject(p||{}); if(!x)return uiScreen({title:t('cal.title'),body:'<div class="card"><p class="sm muted">'+esc(t('cal.gone'))+'</p></div>'});
  const l=x.est?null:calLink(x.date).by[x.id], st=x.est?'forecast':calStatus(x), f=l&&l.fact||null, line=calLine(x,f), ahead=['planned','today','forecast','missed'].indexOf(st)>=0, blocks=[];
  blocks.push('<div class="card cal-head"><div class="cal-t"><b>'+esc(calDate(x.date,1))+'</b>'+calChip(st)+'</div>'+(x.src==='stw'?calGraph(x,72):'')+(line?'<p class="sm muted">'+esc(line)+'</p>':'')+(ahead&&!f&&!x.est?wxLine(x.sport,x.date,x.id):'')+'</div>');
  const hurt=ahead?sportMarked(x.sport):''; if(hurt)blocks.push('<p class="sm muted">'+esc(t('avoid.sport',{area:tr(hurt)}))+'</p>');
  if(l&&l.ask)blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('cal.askT'))+'</div>'+uiList(l.ask.map(a=>uiRow({raw:true,pic:sportPic(a.sport),label:esc(calFactName(a)),sub:esc(calLine(null,a)),onclick:"calPick("+calArg(x.id)+",'"+a.k+"','"+safeId(a.id)+"')"}))
    .concat(uiRow({raw:true,label:esc(t(l.ask.length>1?'cal.askNone':'cal.other')),onclick:"calPick("+calArg(x.id)+")"})))+'</div>');
  if(f)blocks.push(uiList([uiRow({raw:true,pic:sportPic(f.sport),label:esc(t('cal.openDone')),sub:esc(calFactName(f)),chev:true,onclick:calFactOpen(f)}),
    x.src==='meso'?'':uiRow({raw:true,pic:uiPic('close'),label:esc(t('cal.other')),onclick:"calPick("+calArg(x.id)+")"})].filter(Boolean)));
  if(x.fact===false&&x.date<=today())blocks.push(uiList([uiRow({raw:true,pic:uiPic('undo'),label:esc(t('cal.again')),sub:esc(t('cal.againSub')),onclick:'calPick('+calArg(x.id)+',null)'})]));
  if(x.src==='stw')blocks.push(calSteps(x));
  if(x.kind==='race'&&ahead&&typeof rpcRow==='function')blocks.push(rpcRow(x));     // the pace of the race over its climbs (ui/screen-race-pace.js)
  if(x.kind==='race'&&ahead&&typeof rtcRow==='function')blocks.push(rtcRow(x));     // the race time forecast (ui/screen-race-time.js)
  if(x.src==='stw'&&!f&&ahead&&x.date>=today())blocks.push(uiList([uiRow({raw:true,pic:uiPic('edit'),label:esc(t('build.edit')),chev:true,onclick:'go(\'calEdit\',{cal:'+calArg(x.id)+'})'}),wtRow(x),wsRow(x)].filter(Boolean)));
  if(x.src==='meso'){
    const m=(ST.mesos||[]).find(y=>y.id===x.meso.id);
    if(m&&m.days[x.meso.d])blocks.push(uiList(m.days[x.meso.d].slots.map((s,k)=>uiRow({raw:true,pic:exPic(exById(s.exId),40,{fig:1}),label:esc(exTitle(s.exId)),sub:esc(t('cal.sets',{n:plannedSets(m,x.meso.d,k,x.meso.w)}))}))));
  }
  const key=x.est?'{m:'+calArg(x.meso.id)+',w:'+x.meso.w+',d:'+x.meso.d+'}':calArg(x.id), act=[];
  const m=x.src==='meso'?(ST.mesos||[]).find(y=>y.id===x.meso.id):null, start=m&&!f&&m.active&&mesoWeek(m)===x.meso.w&&ahead;
  if(ahead)act.push(uiRow({raw:true,pic:uiPic('calendar'),label:esc(t(x.est?'cal.pin':'cal.move')),chev:true,onclick:'calDays('+key+')'}));
  if(!x.est&&!f&&st!=='ask')act.push(uiRow({raw:true,pic:uiPic(x.skip?'undo':'pause'),label:esc(t(x.skip?'cal.restore':'cal.skip')),onclick:'calSkipDo('+key+','+!x.skip+')'}));
  if(!x.est)act.push(uiRow({raw:true,pic:uiPic('trash'),label:esc(t('cal.del')),onclick:'calDel('+key+')'}));
  const later=x.ser?calList().filter(y=>y.ser===x.ser&&y.date>x.date&&!y.skip).length:0;
  if(later)act.push(uiRow({raw:true,pic:uiPic('trash'),label:esc(t('cal.delSer')),sub:esc(t('cal.delSerSub',{n:later+1})),onclick:'calDel('+key+',1)'}));
  if(act.length)blocks.push(uiList(act));
  /* a ride, run or swim of today not done yet starts from its own page too, tied to it (28 Dec) */
  const go=!start&&!x.est&&!f&&!(l&&l.ask)&&!x.skip&&x.src!=='meso'&&x.date===today()&&CARDIO_MODE_GO[x.sport]&&plrCan(x), free=!smoRun();
  if(go&&!free)blocks.splice(1,0,calBusy(x.sport));
  return uiScreen({title:esc(calName(x)),body:sportIn(x.sport,uiBlocks(blocks)),bar:start?uiBtn(t('cal.start'),"startDay('"+safeId(m.id)+"',"+x.meso.d+','+x.meso.w+')','primary'):
    go&&free?uiBtn(t('cal.startNow'),"cardioOpen({mode:'"+(plrMode(x)||x.sport)+"',plan:"+calArg(x.id)+"})",'primary cd-go',sportAttr(x.sport)+' id="calitem_go"'):''});
}
function calPick(id,k,fid){
  const x=calGet(id), was=x.fact, f=k?calFacts(x.date,x.date).find(y=>y.k===k&&safeId(y.id)===fid):null;
  calFact(id,f?{k:f.k,id:f.id}:k===null?null:false);render();
  if(k!==null)toast(t(f?'cal.linked':'cal.unlinked'),{kind:'ok',action:{label:t('cal.undo'),fn(){calFact(id,was);render()}}});
}
function calSkipDo(id,on){
  calSkip(id,on);render();
  if(on)toast(t('cal.skippedT'),{kind:'ok',action:{label:t('cal.undo'),fn(){calSkip(id,false);render()}}});
}
function calDel(id,ser){confirmSheet(t(ser?'cal.delSerQ':'cal.delQ'),t('cal.delB'),t('cal.delOk'),function(){if(ser)calSerSet(id,{off:true});else calOff(id);closeSheet();back();toast(t('cal.removed'),{kind:'ok'})})}

/* ---------- choosing a day: for a move, for a gym day, for a new workout ---------- */
let CALDAYS=null;
/* What is being moved, when it is a day of a program. */
function calKeyGym(key){const x=key&&typeof key==='string'?calGet(key):null;return key&&key.m?key:x&&x.src==='meso'?{m:x.meso.id,w:x.meso.w,d:x.meso.d}:null}
/* A program's weeks go forward only: a day of the next week is not offered before the last one of the week before it. */
function calMoveFrom(gym,span){
  const now=today(); if(!gym)return now;
  const last=calItems(now,addDays(now,span),'gym').filter(i=>i.plan&&i.plan.meso&&i.plan.meso.id===gym.m&&i.plan.meso.w===gym.w-1&&i.st!=='skipped').map(i=>i.date).pop();
  return last?addDays(last,1):now;
}
function calDays(key,n){
  n=n||14; CALDAYS=key;
  const x=key&&typeof key==='string'?calGet(key):null, gym=calKeyGym(key);
  let from=calMoveFrom(gym,n+60);
  const cur=x?x.date:key&&key.m||key&&(key.put||key.build)?'':calAddNow().date;   // a workout of the library has no day yet: none is ticked
  if(cur>addDays(from,n-1))from=addDays(cur,-6);
  const by={};calItems(from,addDays(from,n-1),'all').forEach(i=>{(by[i.date]=by[i.date]||[]).push(i)});
  const up=key&&key.put?calWBack(key.put):'';   // "‹ the workout": back to its own card (ui/nav.js reads the link as the parent)
  sheet(up+'<h3>'+esc(t('cal.moveT'))+'</h3>'+uiList(Array.from({length:n},(_,k)=>addDays(from,k)).map(d=>uiRow({raw:true,label:esc(calDate(d,1)),
      sub:esc((by[d]||[]).map(i=>i.plan?calName(i.plan):calFactName(i.fact)).join(' · ')||t('cal.dayFree')),end:d===cur?icon('check',18):'',onclick:"calDayPick('"+d+"')"})))+
    '<div class="k-stack endact">'+uiBtn(t('cal.moreDays'),'calDays(CALDAYS,'+(n+14)+')','')+'</div>');
}
function calDayPick(d){
  const key=CALDAYS;closeSheet();
  if(key&&key.build){sbSaveOn(d);return}                // the day a new workout of the builder was asked for
  if(key&&key.put){const w=calWOf(key.put[0],key.put[1]);if(!w){calWGone();return}calNav().date=d;calPutW(w);return}   // a ready or saved workout, looked at first (calWSheet)
  if(!key){calNav().date=d;if(NAV[NAV.length-1].screen==='calEdit')sbDayTo(d);else render();return}
  if(key.m){const r=calPut({date:d,meso:{id:key.m,w:key.w,d:key.d}});if(r&&NAV[NAV.length-1].screen==='calItem')NAV[NAV.length-1].params={id:r.id};render();
    toast(t('cal.moved',{date:calDate(d,1)}),{kind:'ok',action:{label:t('cal.undo'),fn(){if(r)calOff(r.id);NAV[NAV.length-1].screen==='calItem'&&(NAV[NAV.length-1].params={m:safeId(key.m),w:key.w,d:key.d});render()}}});return}
  const x=calGet(key), was=x&&x.date; if(!x||was===d)return;
  calSet(key,{date:d});render();
  toast(t('cal.moved',{date:calDate(d,1)}),{kind:'ok',action:{label:t('cal.undo'),fn(){calSet(key,{date:was});render()}}});
}

/* ---------- a new one ---------- */
const CAL_KINDS_UI=['easy','long','tempo','int','race'];
const calTplKeys=sp=>Object.keys(STW_TPL).filter(k=>STW_TPL[k].sports.indexOf(sp)>=0);
/* only: 'ready' | 'mine' — just those, for the one sport the person came from (Sport › Bike, Run, Swim). */
/* The added sport (padel, yoga, …) a workout is planned for from that sport's own page, or ''. */
const calSub=p=>p&&p.sub&&smoAdded(p.sub)&&CAL_SPORTS.indexOf(p.sub)<0?p.sub:'';
function viewCalAdd(p){
  p=p||{}; const only=STW_METRICS[p.sport]&&/^(ready|mine|pick)$/.test(p.only)?p.only:'', list=CAL_SCOPES().filter(k=>k!=='all'), at=scopeOf('cal.scope',CAL_SCOPES(),'all'), sub=calSub(p), sp=sub?'other':list.indexOf(p.sport)>=0?p.sport:at!=='all'?at:list.find(k=>k!=='gym')||list[0];
  const date=calDay(p.date)&&p.date>=today()?p.date:today(), rep=+p.rep||1, blocks=[];
  /* pick: opened from the start of a session, for the workout it should follow; it is today, so no day and no weeks */
  if(only==='pick'&&(NAV[NAV.length-2]||{params:{}}).params.put)blocks.push(uiList([uiRow({raw:true,pic:uiPic('timer'),label:esc(t('play.plain')),onclick:'plrTake({})',attr:'id="cd_plain"'})]));
  if(only!=='pick')blocks.push(uiStack(uiList([uiRow({raw:true,pic:uiPic('calendar'),label:esc(t('cal.day')),value:calDate(date,1),chev:true,onclick:'calDays(null)'})])));
  if(sp==='gym'){
    const m=(ST.mesos||[]).find(y=>y&&y.active&&!mesoFinished(y)), w=m?mesoWeek(m):0, open=m?openDays(m,w).filter(d=>!calGet('m:'+m.id+':'+w+':'+d)):[];
    blocks.push(open.length?'<div class="k-group"><div class="k-sec">'+esc(t('cal.fromProg'))+'</div>'+uiList(open.map(d=>{const x={src:'meso',sport:'gym',date:date,meso:{id:m.id,w:w,d:d}};
      return uiRow({raw:true,pic:sportPic('gym'),label:esc(calName(x)),sub:esc([t('cal.gymWk',{n:w}),t('cal.sets',{n:dayTotal(m,d,w)})].join(' · ')),onclick:"calPutGym('"+safeId(m.id)+"',"+w+','+d+')'})}))+'</div>'
      :'<div class="card cal-head"><p class="sm muted">'+esc(t(m?'cal.noProg':'cal.noProgOn'))+'</p>'+(m?'':uiBtn(t('cal.pickProg'),"go('how')",'primary'))+'</div>');
  }
  else{
    /* one's own stands above the weeks and the templates (Ivan, 24 Dec) */
    if(STW_METRICS[sp]&&only!=='ready'&&!sub)blocks.push(uiList([uiRow({raw:true,cls:'zn-row',pic:uiPic('edit'),label:esc(t('build.own')),sub:esc(t('build.ownSub')),chev:true,onclick:"go('calEdit',{sport:'"+sp+"'"+(only==='pick'?',pick:1':",date:'"+date+"',rep:"+rep)+"})"})]));
    if(only!=='pick')blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('cal.repeat'))+'</div>'+uiSeg({id:'caladdrep',label:t('cal.repeat'),cur:String(rep),act:'calAddRep({v})',items:[['1',t('cal.once')]].concat([4,8,12].map(n=>[String(n),t('cal.weeks',{n:n})]))})+'</div>');
    /* on: the day it next stands in the calendar, so the list says what is already planned (Ivan, 28 Dec: «Маркери, типу, то збережено, то додано»). */
    const row=(w,name,go,on)=>{const x={src:'stw',sport:sp,date:date,steps:w.steps,name:name}, line=calLine(x), d=calNextOf(on);return'<button type="button" class="cal-tpl" onclick="'+go+'"><span class="cal-t"><b>'+(w.name===name?usr(name):esc(name))+'</b></span>'+calGraph(x,26)+(line?'<small>'+esc(line)+'</small>':'')+
      (d?'<small class="cal-on">'+icon('check',13)+esc(t('cal.inCal',{date:calDate(d,1)}))+'</small>':'')+'</button>'};
    /* A tap looks at the workout first, always (31 Dec); a day already chosen is its first button there (calWSheet). */
    const mine=only==='ready'||sub?[]:stwList().filter(w=>w.sport===sp);
    if(only==='mine'&&!mine.length)blocks.push('<div class="card"><p class="sm muted">'+esc(t('cal.mineNone'))+'</p></div>');
    if(mine.length)blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('cal.mine'))+'</div><div class="cal-tpls">'+mine.map(w=>{const nm=w.name||calTplName(w.tpl,sp);return'<div class="sb-mine">'+row(w,nm,'calMineSheet'+"('"+safeId(w.id)+"')",w.id)+'<button type="button" class="iconbtn" aria-label="'+esc(t('build.editMine',{name:nm}))+'" onclick="go(\'calEdit\',{id:'+calArg(w.id)+'})">'+icon('edit',18)+'</button></div>'}).join('')+'</div></div>');
    const tpl=only==='mine'||sub?[]:calTplKeys(sp);
    if(tpl.length)blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('cal.ready'))+'</div><div class="cal-tpls">'+tpl.map(k=>row(calTplOnce(k,sp),calTplName(k,sp),'calTplSheet'+"('"+k+"')",'tpl:'+k)).join('')+'</div></div>');
    const kind=CAL_KINDS_UI.indexOf(p.kind)>=0?p.kind:'easy', dur=+p.dur||60;
    if(!only)blocks.push('<div class="k-group"><div class="k-sec">'+esc(t('cal.simple'))+'</div><div class="card cal-simple">'+uiSeg({id:'caladdkind',label:t('cal.simple'),cur:kind,act:'calAddKind({v})',items:CAL_KINDS_UI.map(k=>[k,t(CAL_KIND[k])])})+
      '<div class="cal-durr"><span>'+esc(t('cal.time'))+'</span><b class="num">'+esc(calHM(dur))+'</b><span class="istep"><button type="button" aria-label="'+esc(t('cal.shorter'))+'" onclick="calAddDur(-1)">'+icon('minus',18)+'</button><i></i><button type="button" aria-label="'+esc(t('cal.longer'))+'" onclick="calAddDur(1)">'+icon('plus',18)+'</button></span></div>'+
      uiBtn(t('cal.put'),'calPutFree()','primary')+'</div></div>');
  }
  if(only)return uiScreen({title:t(only==='mine'?'cal.mine':only==='pick'?'play.choose':'cal.ready'),body:sportIn(sp,uiBlocks(blocks))});
  if(sub)return uiScreen({title:smoName(sub),body:sportIn(sub,uiBlocks(blocks))});
  return uiScope({id:'caladdsp',label:t('nd.scSport'),cur:sp,act:'calAddSport({v})',fit:true,items:scopeItems(list)})+uiScreen({title:t('cal.addT'),body:sportIn(sp,uiBlocks(blocks))});
}
/* The steps of a template are the same every time; ids are made once, not on every draw. */
const CAL_TPLS={}, calTplOnce=(k,sp)=>CAL_TPLS[k+sp]||(CAL_TPLS[k+sp]=stwFromTpl(k,sp));
function calAddSet(k,v){calNav()[k]=v;render()}
function calAddSport(v){calAddSet('sport',v)}
function calAddRep(v){calAddSet('rep',+v)}
function calAddKind(v){calAddSet('kind',v)}
function calAddDur(by){const p=calNav(), d=+p.dur||60;calAddSet('dur',clamp(d+by*(d+by>90?15:5),10,600))}
/* The sport and the day the screen shows, read the way it reads them. */
function calAddNow(){
  const p=calNav(), list=CAL_SCOPES().filter(k=>k!=='all'), at=scopeOf('cal.scope',CAL_SCOPES(),'all');
  return{sub:calSub(p),sport:calSub(p)?'other':list.indexOf(p.sport)>=0?p.sport:at!=='all'?at:list.find(k=>k!=='gym')||list[0],date:calDay(p.date)&&p.date>=today()?p.date:today(),rep:+p.rep||1,kind:p.kind||'easy',dur:+p.dur||60};
}
/* The day in the middle of the screen, clear of the message at the bottom. */
function calShow(d){setTimeout(function(){const e=document.querySelector('.cal-day[data-d="'+d+'"]');if(e)e.scrollIntoView({block:'center'})},0)}
/* kept: it is in My workouts too, and the message says both places. */
function calAdded(list,kept){
  if(!list.length)return;
  const ids=list.map(x=>x.id);
  /* a workout of another sport than the one the calendar shows would be added and not seen */
  const at=scopeOf('cal.scope',CAL_SCOPES(),'all');if(at!=='all'&&at!==list[0].sport)viewSet('cal.scope','all');
  /* the calendar opens on that day, also for the one who came from Sport: the workout is seen where it stands, and Back leads to Sport */
  const to={ws:weekStart(list[0].date),at:list[0].date,op:''};
  calBlockNav().ws=to.ws;
  back();const top=NAV[NAV.length-1];if(top&&top.screen==='cal'){top.params=Object.assign({},top.params,to);render()}else go('cal',to);
  calShow(list[0].date);
  toast(list.length>1?t('cal.addedN',{n:list.length}):t('cal.added',{date:calDate(list[0].date,1)}),{kind:'ok',sub:kept?t('cal.keptToo'):'',action:{label:t('cal.undo'),fn(){ids.forEach(calOff);render()}}});
}
function calPutW(w){const a=calAddNow();calAdded(a.rep>1?calSeries({date:a.date},a.rep,w):[calPut({date:a.date},w)].filter(Boolean))}
function calPutStw(id){const w=stwList().find(x=>safeId(x.id)===id);if(w)calPutW(w)}
function calPutFree(){const a=calAddNow(),p={date:a.date,sport:a.sport,sub:a.sub,kind:a.kind,dur:a.dur};calAdded(a.rep>1?calSeries(p,a.rep):[calPut(p)].filter(Boolean))}
/* The next day a workout of the library stands in the calendar, from today: '' when none. stw: 'tpl:<key>' or a saved workout's id. */
function calNextOf(stw){const T=today();return stw?calList().filter(y=>!y.off&&!y.skip&&y.stw===stw&&y.date>=T).map(y=>y.date).sort()[0]||'':''}
/* ---------- a ready or a saved workout, looked at before it goes anywhere ----------
   As a workout library does it (Garmin Connect, Zwift, Runna): the workout with its shape and steps, then what to do with it —
   start it now, put it on today, tomorrow or another day, or change a copy. A popup: a short choice, no keyboard. */
function calWOf(kind,key){const sp=calAddNow().sport;return kind==='tpl'?stwFromTpl(key,sp):stwList().find(x=>safeId(x.id)===key)||null}
const calWStw=(kind,key,w)=>kind==='tpl'?'tpl:'+key:w?w.id:'';
/* The entry of today this workout already is, not yet done: Start now runs that one, never a second copy. */
function calTodayOf(stw){const T=today();const x=stw?calList().find(y=>!y.off&&!y.skip&&y.stw===stw&&y.date===T&&!y.fact):null;return x?x.id:''}
function calTplSheet(k){const w=calWOf('tpl',k);if(w)calWSheet(w,calTplName(k,w.sport),'tpl',k);else calWGone()}
function calMineSheet(id){const w=calWOf('mine',id);if(w)calWSheet(w,w.name||calTplName(w.tpl,w.sport),'mine',safeId(w.id));else calWGone()}
/* A saved workout removed meanwhile (another phone): the sheet goes and says so, never a dead tap. */
function calWGone(){closeSheet();toast(t('cal.wGone'),{kind:'warn'})}
function calWBack(put){
  const w=calWOf(put[0],put[1]); if(!w)return'';
  return'<button class="backlink" onclick="'+(put[0]==='tpl'?'calTplSheet':'calMineSheet')+'(\''+put[1]+'\')">‹ '+(put[0]==='mine'&&w.name?usr(w.name):esc(w.name||calTplName(put[0]==='tpl'?put[1]:w.tpl,w.sport)))+'</button>';
}
/* Start is not there while another session is open: that is said, and the row leads to it. */
const calBusy=sp=>CARDIO_MODE_GO[sp]&&smoRun()?uiList([uiRow({raw:true,pic:uiPic('timer'),label:esc(t('cal.busy')),sub:esc(t('cal.busySub')),chev:true,attr:'id="cal_busy"',onclick:'closeSheet();cardioOpen({})'})]):'';
function calWSheet(w,name,kind,key){
  const a=calAddNow(), T=today(), tom=addDays(T,1), picked=!!calNav().date, x={src:'stw',sport:w.sport,date:T,steps:w.steps,name:name}, line=calLine(x), on=calNextOf(calWStw(kind,key,w));
  const go=when=>"calWDo('"+kind+"','"+key+"','"+when+"')", stw=calWStw(kind,key,w),
    /* a day it already stands on says so in place and opens that workout, as a button that became its state; no second copy */
    has=d=>calList().find(y=>!y.off&&!y.skip&&y.stw===stw&&y.date===d),
    day=(when,l,d)=>{const y=has(d);return uiRow({raw:true,pic:uiPic('calendar'),label:esc(l),sub:esc(calDate(d,1)),
      end:y?'<span class="cal-on">'+icon('check',14)+esc(t('cal.onDay'))+'</span>':'',attr:'id="calw_'+when+'"',onclick:y?"closeSheet();go('calItem',{id:"+calArg(y.id)+"})":go(when)})};
  const now=CARDIO_MODE_GO[w.sport]&&!smoRun()?uiBtn(t('cal.startNow'),go('now'),picked?'':'primary cd-go',sportAttr(w.sport)+' id="calw_now"'):'';
  /* the weeks chosen on the list are said once, above every way it can go: Start now begins them today too */
  sheet('<h3>'+(kind==='mine'?usr(name):esc(name))+'</h3>'+sportIn(w.sport,uiStack('<div class="card cal-head">'+calGraph(x,40)+(line?'<p class="sm muted">'+esc(line)+'</p>':'')+
      (on?'<p class="sm cal-on">'+icon('check',14)+esc(t('cal.inCal',{date:calDate(on,1)}))+'</p>':'')+(a.rep>1?'<p class="sm muted" id="calw_rep">'+esc(t('cal.repN',{n:a.rep}))+'</p>':'')+'</div>',
    !picked?'':has(a.date)?uiList([day('day',t('cal.day'),a.date)]):uiBtn(t('cal.putOn',{date:calDate(a.date,1)}),go('day'),'primary',' id="calw_day"'),
    now,calBusy(w.sport),
    '<div class="k-group"><div class="k-sec">'+esc(t('cal.put'))+'</div>'+uiList([picked?'':day('today',t('cal.today'),T),picked?'':day('tom',t('cal.tomorrow'),tom),
      uiRow({raw:true,pic:uiPic('calendar'),label:esc(t('cal.moveT')),chev:true,onclick:go('pick'),attr:'id="calw_pick"'})])+'</div>',
    uiList([uiRow({raw:true,pic:uiPic('edit'),label:esc(t(kind==='mine'?'build.edit':'cal.editCopy')),chev:true,onclick:go('edit')})]),
    calSteps(x))));
}
function calWDo(kind,key,when){
  const w=calWOf(kind,key); if(!w){calWGone();return}
  if(when==='pick'){calDays({put:[kind,key]});return}
  const a=calAddNow(); closeSheet();
  if(when==='edit'){go('calEdit',kind==='tpl'?Object.assign({sport:w.sport,tpl:key,rep:a.rep},calNav().date?{date:a.date}:{},calNav().only==='pick'?{pick:1}:{}):{id:w.id});return}
  /* Start now: nothing is written until the clock starts (calPutNow, from cardioBegin); a copy already on today is the one run */
  if(when==='now'){if(smoRun()){cardioOpen({});return}const on=calTodayOf(calWStw(kind,key,w)), o=on?{plan:on}:{put:[kind,key,w.sport,a.rep].join('|')};
    if(calNav().only==='pick'&&plrTake(o))return;        // chosen from a start: that start takes it
    cardioOpen(Object.assign({mode:w.sport},o));return}
  if(when!=='day')calNav().date=when==='tom'?addDays(today(),1):today();calPutW(w);
}
/* {w, kind, key, rep} of what Start now carries, null when it has been removed meanwhile. */
function calPutOf(put){
  const p=String(put||'').split('|'); if(p[0]==='raw')return calRawOf(p);
  const w=p[0]==='tpl'?stwFromTpl(p[1],p[2]):stwList().find(x=>safeId(x.id)===p[1]);
  return w?{w:w,kind:p[0],key:p[1],rep:+p[3]||1}:null;
}
/* One just built (sbStart, ui/screen-build.js) travels whole; what is no workout any more is none. */
function calRawOf(p){
  try{
    const o=JSON.parse(decodeURIComponent(p[1])), w={id:uid(),name:String(o.n||''),sport:p[2],tpl:'',steps:o.s};
    return stwCheck(w).length?null:{w:w,kind:'raw',key:'',rep:+p[3]||1,keep:!!o.k,draft:String(o.d||'')};
  }catch(e){return null}
}
/* The workout Start now carried, put on today the moment its clock starts: 'kind|key|sport|weeks'. -> the entry's id, or ''. */
function calPutNow(put){
  const q=calPutOf(put); if(!q)return'';
  const w=q.w, kind=q.kind, key=q.key, rep=q.rep;
  if(kind==='raw')sbStarted(q);
  const on=calTodayOf(calWStw(kind,key,w)); if(on)return on;
  const e=rep>1?calSeries({date:today()},rep,w)[0]:calPut({date:today()},w); return e?e.id:'';
}
function calPutGym(id,w,d){const m=(ST.mesos||[]).find(y=>safeId(y.id)===id);if(m)calAdded([calPut({date:calAddNow().date,meso:{id:m.id,w:w,d:d}})].filter(Boolean))}

/* ---------- a pause ---------- */
let CALPAUSE={n:3,how:'shift'};
function calPauseSheet(n,how){
  CALPAUSE={n:n,how:how};
  const s=calPause(today(),n,'shift'), k=calPause(today(),n,'skip'), p=how==='shift'?s:k, first=s.move[0], fx=first&&calGet(first.id), race=s.race&&calGet(s.race),
    gym=calItems(today(),addDays(today(),n-1),'gym').filter(i=>i.plan&&i.plan.meso&&!i.fact&&i.st!=='skipped');
  const opt=(v,l,sub)=>uiRow({raw:true,label:esc(l),sub:esc(sub),attr:'role="radio" aria-checked="'+(how===v)+'"',cls:'cal-wrap',end:how===v?icon('check',18):'',onclick:'calPauseSheet('+n+',"'+v+'")'});
  sheet('<h3>'+esc(t('cal.pause'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('cal.pauseQ'))+'</p>',uiSeg({id:'calpause',label:t('cal.pause'),cur:String(n),act:'calPauseN({v})',items:[2,3,7,14].map(d=>[String(d),t('cal.days',{n:d})])}),
    '<div role="radiogroup" aria-label="'+esc(t('cal.pause'))+'">'+uiList([opt('shift',t('cal.shift',{n:n}),fx?t('cal.shiftSub',{name:calName(fx),from:calDate(first.from,1),to:calDate(first.to,1)}):t(s.drop.length?'cal.shiftDrop':k.drop.length||race?'cal.shiftNone':'cal.dropNone')),
      opt('skip',t('cal.drop'),k.drop.length?t('cal.dropSub',{n:k.drop.length}):t('cal.dropNone'))])+'</div>',
    '<p class="sm muted">'+esc([race?t('cal.raceStays',{date:calDate(race.date)}):'',how==='shift'&&s.drop.length?t('cal.raceDrop',{n:s.drop.length}):'',gym.some(i=>i.st==='forecast')?t('cal.gymOwn'):'',gym.some(i=>i.st!=='forecast')?t('cal.gymPin'):''].filter(Boolean).join(' '))+'</p>',
    p.move.length||p.drop.length?uiBtn(t(p.move.length?'cal.doShift':'cal.doDrop'),'calPauseGo()','primary'):''));
}
function calPauseN(v){calPauseSheet(+v,CALPAUSE.how)}
function calPauseGo(){
  const how=CALPAUSE.how, plan=calPause(today(),CALPAUSE.n,how), moved=plan.move.length, was=calPauseDo(plan);closeSheet();render();
  if(was.length)toast(t(moved?'cal.shifted':'cal.dropped'),{kind:'ok',action:{label:t('cal.undo'),fn(){calUndo(was);render()}}});
}
