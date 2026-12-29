/* OVERHUMAN — one workout in full: the numbers, against the plan, intervals, zones, best efforts, what it changes
   The sheet became a screen by Ivan's word of 10 Dec (C1); the look is the ride mockup he said yes to on 23 Dec.
   A strength record from a watch keeps its sheet (actDetail, ui/screen-activities.js): its exercises are linked there.
   What the record does not carry is not on the screen. Spec: docs/redesign/ia.md 3.2 (`act`), docs/team/specs/bike.md 4 (3, 9). */

const actGet=id=>acts().find(x=>safeId(x.id)===id);
const actSecs=s=>s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(Math.round(s%60)).padStart(2,'0'):thrMS(s);
const ACT_BY={power:'act.byPower',pace:'act.byPace',zones:'act.byHr',hr:'act.byHr',rpe:'act.byRpe'};
/* The unit is small beside its figure ("1 h 18 min", "31.7 km/h"), so three figures fit in a row on the smallest phone. */
const actFig=v=>esc(String(v)).replace(/\/.*$|[^\d\s.,:+−–-][^\d\s]*/g,'<i>$&</i>');
/* The numbers of the old sheet, every one of them, and what a ride file or a watch adds. */
/* The figures of a workout. put: what draws one; without it, a cell of the grid. */
function actCells(a,put){
  const cell=put||((l,v,info)=>'<div><span class="tiny dim">'+esc(l)+(info||'')+'</span><b class="num">'+actFig(v)+'</b></div>'), p=paceOf(a), n=v=>fmtNum(Math.round(v)); let g=snowCells(a,cell);
  if(a.dist)g+=cell(t('acts.dist'),a.type==='swim'?t('acts.m',{v:fmtNum(Math.round(a.dist*1000))}):t('acts.km',{v:fmtNum(fnum(Math.round(a.dist*100)/100,2))}));
  g+=cell(t('acts.time'),actTime(a.dur,1));
  /* A pace is time per distance; km/h is a speed and says so (audit F16). */
  if(p)g+=cell(t(paceKind(a)==='speed'?'acts.speed':'acts.pace'),p);
  if(a.elev)g+=cell(t('acts.elev'),t('acts.m',{v:a.elev}));
  if(a.pw)g+=cell(t('act.pw'),t('act.w',{v:n(a.pw)}));
  if(a.np)g+=cell(t('act.np'),t('act.w',{v:n(a.np)}),uiInfo({label:t('act.npT'),onclick:'actNpInfo()'}));
  if(a.hr)g+=cell(t('acts.hrAvg'),t('acts.bpm',{v:a.hr}));
  if(a.hrMax)g+=cell(t('act.hrMax'),t('acts.bpm',{v:a.hrMax}));
  if(a.cad&&actSport(a.type)==='bike')g+=cell(t('act.cad'),n(a.cad));      // of a run some files count both feet and some one: not shown until that is told apart
  if(a.pw&&actSport(a.type)==='bike')g+=cell(t('act.work'),t('act.kj',{v:n(a.pw*a.dur*60/1000)}));
  if(a.swolf)g+=cell(t('act.swolf'),a.swolf,uiInfo({label:t('act.swT'),onclick:'actSwInfo()'}));
  if(a.pool)g+=cell(t('act.pool'),t('acts.m',{v:fmtNum(a.pool)}));
  if(a.kcal)g+=cell(t('acts.kcal'),n(a.kcal));
  if(!a.kcal&&a.akcal)g+=cell(t('acts.akcal'),n(a.akcal));
  /* Garmin's own training load, named as Garmin's: the app's Load is another
     model (load-model.md 2.1, L12) and is never shown under Garmin's number. */
  if(a.load)g+=cell(t('garmin.loadCell'),a.load,uiInfo({label:t('acts.loadInfoT'),onclick:'actLoadInfo()'}));
  return g;
}
function actNpInfo(){sheet('<h3>'+esc(t('act.npT'))+'</h3><p class="anp">'+esc(t('act.np1'))+'</p><p class="anp">'+esc(t('act.np2'))+'</p>')}
function actSwInfo(){sheet('<h3>'+esc(t('act.swT'))+'</h3><p class="anp">'+esc(t('act.sw1'))+'</p><p class="anp">'+esc(t('act.sw2'))+'</p>')}
function actLoadWhat(){sheet('<h3>'+esc(t('act.loadT'))+'</h3>'+['act.load1','act.load2','act.load3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}
function actPlanCard(a,x){
  const l=calLink(x.date).by[x.id], p=calPlan(x), d=calFactSize(l.fact), n=v=>fmtNum(Math.round(v));
  return'<div class="card fm-card"><div class="cal-t"><b>'+esc(t('act.vs'))+'</b>'+calChip(calStatus(x))+'</div><div class="cal-two">'+(p.min>0?calMeter(t('cal.time'),d.min,p.min,calHM):p.dist>0?calMeter(t('acts.dist'),d.dist,p.dist,v=>t('cal.km',{v:fmtNum(Math.round(v*10)/10)})):'')+
    (p.load>0?calMeter(t('cal.loadT'),d.load>0?d.load:null,p.load,n):'')+'</div>'+uiBtn(t('act.plan'),"go('calItem',{id:"+calArg(x.id)+"})",'')+'</div>';
}
/* The laps are the steps of the plan when there are as many of them and each lasted what its step asks for: within a
   tenth, or 10 seconds. Otherwise they are only laps, with no names and no targets. */
function actLapSteps(a,x){
  if(!x||x.src!=='stw'||!a.laps)return null;
  const st=stwFlat(x.steps); if(st.length!==a.laps.length)return null;
  return st.every((s,k)=>{const sec=stwSec(s,x.sport,x.date);return sec>0&&Math.abs(a.laps[k].s-sec)<=Math.max(10,sec*.1)})?st:null;
}
/* The verdict on a plan done interval by interval, in one sentence, from the work intervals alone: how many went over
   their range and how many under, and a start too hard that faded — hard among the first half, easy among the second. */
function actLapVerdict(d){
  const hard=d.filter(v=>v>0).length, easy=d.filter(v=>v<0).length, h=Math.ceil(d.length/2);
  if(!hard&&!easy)return t('act.vAll');
  if(d.length>=3&&d.slice(0,h).some(v=>v>0)&&d.slice(h).some(v=>v<0))return t('act.vFade');
  return hard&&easy?t('act.vBoth',{h:hard,e:easy}):hard?t('act.vHard',{n:hard}):t('act.vEasy',{n:easy});
}
/* What a lap was against its step: watts, beats or speed, whichever the step asks for. {say, v, lo, hi} or null. A single
   value is a point to aim at, not a range: it is shown and not counted as hit or missed. */
function actLapAim(y,s,x){
  const g=s&&stwAbs(s.tgt,x.sport,x.date); if(!g)return null;
  const per=x.sport==='swim'?100:1000, f=g.unit==='m/s'?v=>thrMS(per/v):v=>fmtNum(v), v=g.unit==='W'?y.pw:g.unit==='bpm'?y.hr:y.km>0?y.km*1000/y.s:0;
  const a=g.unit==='m/s'?[g.hi,g.lo]:[g.lo,g.hi], say=g.lo===g.hi?f(g.lo):f(a[0])+'–'+f(a[1]);
  const on=v>0&&g.lo<g.hi?v>=g.lo&&v<=g.hi:null;
  return{say:say,on:on,dir:on===false?(v>g.hi?1:-1):0};       // 1: harder or faster than the step, -1: easier or slower
}
function actLaps(a,x){
  const l=(a.laps||[]).filter(y=>y&&y.s>0); if(l.length<2)return'';
  const sp=actSport(a.type), foot=sp==='run'||sp==='swim', st=actLapSteps(a,x), pw=l.some(y=>y.pw>0)&&!foot, hr=l.some(y=>y.hr>0), pace=foot&&l.some(y=>y.km>0), km=!pw&&!foot&&l.some(y=>y.km>0), c=v=>'<td>'+esc(v)+'</td>', q=v=>v>0?fmtNum(Math.round(v)):'—';
  const tg=l.map((y,k)=>st?actLapAim(y,st[k],x):null), aim=tg.some(Boolean), dirs=[]; let work=0, hits=0, of=0;
  const rows=l.map(function(y,k){
    const s=st&&st[k], g=tg[k], main=s&&s.k==='work'; if(main)work++;
    if(main&&g&&g.on!=null){of++;if(g.on)hits++;dirs.push(g.dir)}
    return'<tr'+(main?' class="on"':'')+'><td>'+esc(!s?String(k+1):main?t('act.lapN',{n:work}):t(CAL_STEP[s.k]||CAL_STEP.work))+'</td>'+c(actSecs(y.s))+(km?c(y.km>0?fmtNum(y.km,{minimumFractionDigits:2,maximumFractionDigits:2}):'—'):'')+(pace?'<td><b>'+esc(y.km>0?thrMS(y.s/y.km/(sp==='swim'?10:1)):'—')+'</b></td>':'')+(pw?'<td><b>'+q(y.pw)+'</b></td>':'')+(aim?c(g?g.say:'—'):'')+(hr?c(q(y.hr)):'')+'</tr>'}).join('');
  const h=k=>'<th>'+esc(t(k))+'</th>';
  return actSec(st?'act.laps':'act.rounds','<div class="card fm-card"><table class="cv-t"><thead><tr>'+h(st?'act.lap':'act.round')+h('act.time')+(km?h('act.km'):'')+(pace?h('act.pace'):'')+(pw?h('act.watts'):'')+(aim?h('act.target'):'')+(hr?h('act.hr'):'')+'</tr></thead><tbody>'+rows+'</tbody></table>'+
    (of?'<p class="sm muted">'+esc(t('act.hit',{in:hits,n:of})+' '+actLapVerdict(dirs))+'</p>':'')+(st?'':'<p class="tiny muted">'+esc(t(a.source==='manual'?'act.roundsOwn':x?'act.roundsPlan':'act.roundsBy'))+'</p>')+(a.lapsN>l.length?'<p class="tiny muted">'+esc(t('act.lapsMore',{n:l.length,all:a.lapsN}))+'</p>':'')+'</div>');
}
const actSec=(k,html)=>'<div class="k-group"><div class="sectitle">'+esc(t(k))+'</div>'+html+'</div>';
const ACT_ZN=['act.z1','act.z2','act.z3','act.z4','act.z5'];
/* Whose zones they are is said: a watch counts by the zones set in it, a file by the highest heart rate (import-rides.js). */
function actZones(a){
  const z=Array.isArray(a.zones)?a.zones:[], top=Math.max.apply(null,z.concat(0)); if(!(top>0))return a.hrCov>0?actSec('act.zones','<div class="card fm-card"><p class="sm muted">'+esc(t('act.zPart',{p:fmtNum(a.hrCov)}))+'</p></div>'):'';
  return actSec('act.zones','<div class="card fm-card">'+z.slice(0,5).map((s,k)=>'<div class="ac-z"><span>'+(k+1)+' · '+esc(t(ACT_ZN[k]))+'</span><span class="ac-b" aria-hidden="true"><i style="width:'+(s>0?Math.max(2,s/top*100):0).toFixed(1)+'%;opacity:'+CAL_ZOP[k]+'"></i></span><b>'+esc(s>0&&s<60?t('curve.sec',{n:Math.round(s)}):actTime(Math.round(s/60)))+'</b></div>').join('')+
    (a.source==='garmin'||a.source==='file'?'<p class="tiny muted">'+esc(t(a.source==='garmin'?'act.zGarmin':'act.zMax'))+'</p>':'')+'</div>');
}
function actBests(a){
  if(!PWR_SPORT(a)||!pwrHas(a.best))return'';
  const by={}; pwrCurve(addDays(a.date,-89),a.date).forEach(x=>{by[x.s]=x});
  const rows=[5,60,300,1200,3600].filter(s=>a.best[s]>0&&by[s]), nw=pwrNew(a.id), top=nw[nw.length-1]; if(!rows.length)return'';
  return actSec('act.best','<div class="card fm-card"><table class="cv-t"><thead><tr>'+['act.len','act.this','act.d90','act.share'].map(k=>'<th>'+esc(t(k))+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(s=>'<tr><td>'+esc(curveLen(s))+'</td><td><b>'+esc(t('act.w',{v:fmtNum(a.best[s])}))+'</b></td><td>'+esc(t('act.w',{v:fmtNum(by[s].w)}))+'</td><td>'+esc(t('act.pct',{v:fmtNum(Math.floor(a.best[s]*100/by[s].w))}))+'</td></tr>').join('')+'</tbody></table>'+
    (top?'<p class="sm muted">'+esc(t('act.newBest',{len:curveLen(top.s),w:fmtNum(top.w),was:fmtNum(top.was),date:dateY(top.date)})+(top.meter?' '+t('act.meter'):''))+'</p>':'')+uiBtn(t('curve.row'),"go('curve')",'')+'</div>');
}
/* Only while it is still ahead: hours of rest that have not passed, and tomorrow's Form after a workout of today. */
function actAfter(a){
  const rows=[], tired=cardioTired(), m=Object.keys(tired).find(k=>tired[k].act===a.id), sc=actSport(a.type);
  if(m){const d=new Date(tired[m].until), day=iso(d), hm=d.toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'}), when=!a.t?calDate(day):(day===today()?'':calDate(day)+', ')+hm;      // logged without a time of day: the hour would be made up
    rows.push(uiRow({pic:uiPic('gym'),raw:true,cls:'zn-row',label:esc(t(a.type==='swim'?'act.upper':'act.legs',{when:when})),sub:esc(t('act.restSub'))}))}
  if(a.date===today()&&THR_MAIN[sc]&&loadOfAct(a).load>0){
    const now=loadState(today(),sc), next=loadState(addDays(today(),1),sc), sg=v=>uiSigned(v,0)||'0';
    if(now.form!=null&&next.form!=null)rows.push(uiRow({pic:uiPic('trendUp'),raw:true,cls:'zn-row',label:esc(t('act.formT',{v:sg(next.form),w:formWord(next.word)})),sub:esc(t('act.formSub',{v:sg(now.form)})),chev:true,onclick:"go('form',{sc:'"+sc+"'})"}));
  }
  return rows.length?actSec('act.after',uiList(rows)):'';
}
function viewAct(p){
  const id=String((p||{}).id||''), a=actGet(id); if(!a)return uiScreen({title:t('nd.details'),body:'<div class="card"><p class="sm muted">'+esc(t('act.gone'))+'</p></div>'});
  const T=ACT[a.type]||ACT.other, kind=actCalled(a), x=calOfAct(a), L=loadOfAct(a), src=a.source==='garmin'?garminSrc(a.dev):a.source==='strava'?'Strava':a.source==='file'?actFileSrc(a):'', out=[];
  out.push('<div class="emhead ac-head"><span class="actic big"'+sportAttr(sportOfAct(a))+'>'+esc(actEmoji(a))+actImg(a)+'</span><div>'+(x?'<b>'+esc(kind)+'</b>':'')+'<span class="tiny dim">'+esc([calDate(a.date,1).replace(/,? *$/,'')+(a.date.slice(0,4)===today().slice(0,4)?'':' '+a.date.slice(0,4)),a.t].filter(Boolean).join(' · '))+(src?' · <span translate="no">'+esc(src)+'</span>':'')+'</span></div></div>');
  out.push(snowDayCard(a));                            // a day on snow (ui/snow.js)
  out.push(snowIs(a)?snowDayTiles(a):'<div class="card fm-card"><div class="actgrid">'+actCells(a)+'</div></div>');
  out.push(snowRunsCard(a,!!p.runs));
  if(x)out.push(actPlanCard(a,x));
  out.push(rideChart(a,x));
  out.push(typeof exGainCard==='function'?exGainCard(a):'');                             // the streets this one opened on My map (ui/screen-explored.js)
  if(L.load>0&&ACT_BY[L.src])out.push(uiList([uiRow({pic:uiPic('trendUp'),raw:true,cls:'zn-row',label:esc(t('act.load')),sub:esc(t(ACT_BY[L.src])+(L.est?'. '+t(thrRec('hr',sportOfAct(a),a.date)?'act.byEst2':'act.byEst'):'')),value:L.load<.5?t('act.loadLow'):(L.est?'≈ ':'')+fmtNum(Math.round(L.load)),end:uiInfo({label:t('act.loadT'),onclick:'actLoadWhat()'})})]));
  out.push(cardioDispCard(a));                          // what the machine's display said (ui/cardio.js)
  out.push(gearActRows(a));                            // what it was done on (ui/screen-gear.js)
  out.push(actLaps(a,x),ridePowerZones(a),actZones(a),actBests(a),actFast(a),actThrOffer(a),actAfter(a));
  out.push(rideMissing(a));
  if(a.note)out.push('<div class="card"><p class="sm muted" translate="no">'+esc(a.note)+'</p></div>');
  out.push('<button class="btn block ghost danger" onclick="actDelAsk(\''+safeId(a.id)+'\')">'+icon('trash',16)+' '+esc(t('act.del'))+'</button>');
  return uiScreen({title:x?calName(x):kind,body:sportIn(sportOfAct(a),uiBlocks(out.filter(Boolean)))});
}
