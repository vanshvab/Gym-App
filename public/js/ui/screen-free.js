/* OVERHUMAN — running with no start, and a start on a trail (Ivan, 28 Dec, of the picture nostart-trail-2026-12-28:
   «Так, напевно, роби професійно»)

     splFree(sc)        the tab "No race" of the running programs: from zero to 5 km, a run of one's own, running regularly,
                        one's own goal
     splTrailTile(sc)   the trail among the programs to a race
     splPlanName(p)     what a plan is called wherever it stands
     stfWalkSub(s)      a run of runs and walks in one line
     viewStfC25k(p)     the plan from nothing: its weeks by the minutes of running in a row
     stfTrailTiles(p)   the three figures of a trail plan
   The steps of a new plan are ui/screen-start.js (splanSet); here are the parts that are only these plans'. What is counted is
   domain/start-free.js. The sport's colour marks the sport, never a verdict. */

/* ---------- names ---------- */
function splPlanName(p){
  if(!p||!p.goal)return'';
  const sp=p.sports[0];
  if(p.free==='c25k')return t(splS(sp,'sfree.c25k','bkfree.zero','sfree.swim0'));
  if(stmMode(p))return stmName(p.mode);
  if(p.free==='base')return t(splS(sp,'sfree.base','sfree.base_bike','sfree.base_swim'));
  if(p.goal.up>0)return t(sp==='bike'?'bkfree.mountN':'sfree.trailN',{km:splKm(p.goal.km)});
  if(p.free==='solo')return t(splS(sp,'sfree.solo','sfree.solo_bike','sfree.solo_swim'),{what:splWhat(p.goal.km)});
  return splWhat(p.goal.km);
}
/* Minutes of a step as people say them: 1, 1:30, 20. */
const stfMin=sec=>t('sfree.minS',{n:sec%60?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):fmtNum(sec/60)});
function stfWalkSub(s){
  const st=(s.st||[]).slice(1,-1), rep=st.find(x=>Array.isArray(x[1]));
  if(rep){const w=rep[1], extra=st.filter(x=>!Array.isArray(x[1])&&x[0]==='work').length;return t('sfree.reps',{run:stfMin(w[0][1]),walk:stfMin(w[1][1]),n:rep[0]+extra})}
  if(st.length===1)return t('sfree.cont',{run:stfMin(st[0][1])});
  return t('sfree.mixed',{list:st.map(x=>fmtNum(Math.round(x[1]/6)/10)).join(' · ')});
}

/* A pool session of the swim from nothing in words: 8 × 25 m, 40 s rest; 1000 m without stopping. Its main set, not the
   warm-up or the technique drill before it (swdFirst). */
function stfLearnSub(s){
  const x=(s.st||[]).find(y=>y[0]!=='warm'&&!(Array.isArray(y[1])&&(y[1][0][5]||{}).dr)); if(!x)return'';
  return Array.isArray(x[1])?t('sfree.learnReps',{n:x[0],m:fmtNum(x[1][0][1]),rest:x[1][1][1]}):t('sfree.learnCont',{m:fmtNum(x[1])});
}

/* ---------- the programs ---------- */
/* the fewest weeks a run, ride or swim of one's own usually takes: run 5 / 10 km, ride 50 / 100 km, swim 1 / 2 km */
const stfWks=(km,sc)=>sc==='bike'?(km<=50?8:km<=100?10:12):sc==='swim'?(km<=1?8:km<=2?10:12):km<=5?8:km<=10?10:12, STF_SOLO={run:[5,10],bike:[50,100],swim:[1,2]};
function splFree(sc){
  const B=stpBase(sc), few=!!stpStop(sc), go=f=>uiAttr(f);
  const bk=sc==='bike', sw=sc==='swim', swLead=sw&&!few, lead=bk?bkfLead():swLead?swfLead():'<button type="button" class="card spw-top" id="stfc25k" onclick="'+go("stfGo('"+sc+"','c25k')")+'"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async">'+
    (few||B.level==='new'?'<span class="spw-tag">'+esc(t(sw?'sfree.swim0Tag':'sfree.c25kTag'))+'</span>':'')+'<h3>'+esc(t(sw?'sfree.swim0':'sfree.c25k'))+'</h3><p>'+esc(t(sw?'sfree.swim0Sub':'sfree.c25kSub'))+'<br>'+esc(t(sw?'sfree.swim0Sub2':'sfree.c25kSub2'))+'</p></button>';
  const tile=(h,s,tag,on,id)=>'<button type="button" class="spw-p"'+(id?' id="'+id+'"':'')+' onclick="'+go(on)+'"><b>'+esc(h)+'</b><small>'+esc(s)+'</small>'+(tag?'<span class="spw-tag">'+esc(tag)+'</span>':'')+'</button>';
  const solo=km=>{const r=splProg(sc,km);return tile(t(splS(sc,'sfree.solo','sfree.solo_bike','sfree.solo_swim'),{what:splWhat(km).replace(' ','\u00a0')}),t('sfree.soloSub',{n:stfWks(km,sc)}),!r||r.need?'':t('spown.ready'),"stfSolo('"+sc+"',"+km+')')};
  /* someone who already runs is offered to keep the form first (ui/screen-more.js); from nothing stands among the others */
  const keep=stmLeads(sc,few);
  return(keep?stmLead(sc):lead)+'<div class="spw-g2">'+stmTiles(sc,few)+(swLead?tile(t('sfree.swim0'),t('sfree.swim0Sub'),t('sfree.swim0Tag'),"stfGo('swim','c25k')",'stfc25k'):keep?tile(t('sfree.c25k'),t('sfree.c25kSub'),t('sfree.c25kTag'),"stfGo('"+sc+"','c25k')",'stfc25k'):'')+STF_SOLO[STF_SOLO[sc]?sc:'run'].map(solo).join('')+tile(t(splS(sc,'sfree.base','sfree.base_bike','sfree.base_swim')),t('sfree.baseSub'),few?t('sfree.baseFew'):'',"stfGo('"+sc+"','base')",'stfbase')+
    '<button type="button" class="spw-p" onclick="stfOwnGo()"><b>'+esc(t('sfree.own'))+'</b><small>'+esc(t('sfree.ownSub'))+'</small><span class="add">'+icon('plus',24)+'</span></button></div>'+
    '<div class="card spl-own">'+uiField({id:'sp_km',label:t('sfree.ownKm'),mode:'decimal',value:''})+uiBtn(t('splan.next'),"stfOwn('"+sc+"')")+'</div>';
}
function splTrailTile(sc){
  if(sc==='bike')return bkfMountTile();
  if(sc!=='run')return'';
  return'<button type="button" class="spw-p" id="stftrail" onclick="stfGo(\'run\',\'trail\')"><span class="stf-pic" aria-hidden="true">'+sportImg(SPORT_IMG.indexOf('trail')>=0?'trail':'run')+'</span><b>'+esc(t('sfree.trail'))+'</b><small>'+esc(t('sfree.trailSub'))+'</small></button>';
}
function stfOwnGo(){const e=document.getElementById('sp_km');if(e){e.scrollIntoView({block:'center'});e.focus()}}
/* Each way in clears what another way left in the draft. */
function stfGo(sc,k){
  haptic('tap');
  if(STM_MODES.indexOf(k)>=0){splPut(sc,Object.assign({free:'base',mode:k,fk:'',amt:'',km:'',date:'',race:'',up:'',size:''},sc==='bike'?{days:bkfDaysFor().join(',')}:sc==='swim'?{tech:'',sty:'',where:'',pain:''}:{}));splStep(sc,splOne(k)?'size':'days');return}
  if(k==='c25k'){splPut(sc,{free:'c25k',mode:'',km:sc==='swim'?STF_SWIM0.KM:sc==='bike'?BKF_ZERO.KM:5,date:'',race:'',up:'',size:''});splStep(sc,'days');return}
  if(k==='base'){splPut(sc,{free:'base',mode:'',km:'',date:'',race:'',up:'',size:''});splStep(sc,'days');return}
  if(k==='trail'){splPut(sc,{free:'',race:'',size:''});splStep(sc,'trail')}
}
function stfSolo(sc,km){splPut(sc,{free:'solo',km:km,race:'',up:'',date:'',size:''});haptic('tap');splStep(sc,'date')}
function stfOwn(sc){const v=decNum((document.getElementById('sp_km')||{}).value);if(!(v>0))return;stfSolo(sc,v)}
/* The day a run of one's own is first offered: the fewest weeks it usually takes, on the weekend. */
const stfSoloDay=(km,sc)=>addDays(stpFrom(),7*stfWks(km,sc)-1);
function stfTrailGo(sc){
  const km=decNum((document.getElementById('sp_km')||{}).value), up=decNum((document.getElementById('sp_up')||{}).value);
  if(!(km>0)||!(up>=0)){toast(t('sfree.trailBad'),{kind:'warn'});return}
  splPut(sc,{km:km,up:Math.round(up),free:''});splStep(sc,'date');
}
/* The trail question: distance and climb, and what they weigh together. */
function stfTrailBody(D){
  const km=D.km||'', up=D.up||'', eff=km>0&&up>=0?stfEff(+km,+up):0;
  return'<div class="card spl-form">'+uiField({id:'sp_km',label:t('sfree.trailKm'),mode:'decimal',value:km})+stmScale('km','sp_km','smore.slideKm',km)+uiField({id:'sp_up',label:t('sfree.trailUp'),mode:'numeric',value:up})+stmScale('up','sp_up','smore.slideUp',up)+'</div>'+
    '<div class="card stf-eff" id="stfeff">'+stmCourseSvg(+km||0,+up||0)+'<b>'+esc(t('sfree.effT',{km:splN(eff||0)}))+'</b><p class="spl-p">'+esc(t('sfree.effP',{a:splN(+km||0),up:fmtNum(+up||0)}))+'</p><p class="spl-p" id="stmtime">'+esc(stmTimeOf(eff))+'</p></div>'+stmGroundTiles(D.ground,"stmPut('run',{ground:{v}})");
}
/* What the two fields weigh, said as they are typed. */
function stfEffLive(){
  const b=document.getElementById('stfeff'); if(!b)return;
  const km=decNum((document.getElementById('sp_km')||{}).value)||0, up=decNum((document.getElementById('sp_up')||{}).value)||0;
  b.querySelector('b').textContent=t('sfree.effT',{km:splN(stfEff(km,up))});b.querySelector('p').textContent=t('sfree.effP',{a:splN(km),up:fmtNum(up)});stmLive(km,up);
}
document.addEventListener('input',e=>{if(e.target&&(e.target.id==='sp_up'||e.target.id==='sp_km')&&document.getElementById('stfeff'))stfEffLive()});
function stfMakeC25k(sc){
  if(!splRoom(sc)){proOpen('start');return}
  splPut(sc,{});const D=splDraft(sc);
  if(!splRoom(sc,stfWeeksOf(sc).length)){proOpen('start');return}   // from nothing (9 weeks of runs, 10 of swims) is longer than a plan below Max
  const p=stfC25kMake(D.days,sc); if(!p){render();return}
  splMadeGo(sc);
}
/* After a plan is made: the questions leave the stack and the plan opens. */
function splMadeGo(sc){
  uiFormDone(splId(sc));
  while(NAV.length&&NAV[NAV.length-1].screen==='splanSet')NAV.pop();
  if(!NAV.length||NAV[NAV.length-1].screen!=='splan')NAV.push({screen:'splan',params:{sc}});else delete splTop().w;
  haptic('ok');render();window.scrollTo(0,0);toast(t('splan.madeT'),{kind:'ok'});
}

/* ---------- a trail plan ---------- */
function stfTrailTiles(p){
  const L=[].concat(...p.weeks.map(w=>(w.slots||[]).filter(s=>s.k==='long'))), far=L.reduce((a,s)=>!a||s.km>a.km?s:a,null), now=p.weeks[splNow(p)];
  if(p.sports[0]==='bike')return stfTiles3([['sfree.upStart',t('sfree.upM',{n:fmtNum(p.goal.up)}),t('sfree.upPerKm',{n:fmtNum(Math.round(p.goal.up/p.goal.km))})],['bkfree.upLong',far?splKm(far.km):'—',far?t('sfree.upLongSub',{up:fmtNum(far.up||0),time:splHM(far.min)}):''],bkfUpTile(p)]);
  const hills=(now.slots||[]).filter(s=>s.f==='hill').length;
  const l=[['sfree.upStart',t('sfree.upM',{n:fmtNum(p.goal.up)}),t('sfree.upPerKm',{n:fmtNum(Math.round(p.goal.up/p.goal.km))})],
    ['sfree.upLong',far?splKm(far.km):'—',far?t('sfree.upLongSub',{up:fmtNum(far.up||0),time:splHM(far.min)}):''],
    ['sfree.hills',hills?t('sfree.hillsN',{n:hills}):t('sfree.hills0'),t('sfree.hillsSub')]];
  return stfTiles3(l);
}
const stfTiles3=l=>'<div class="card spl-k3">'+l.map(([k,v,s])=>'<div><small>'+esc(t(k))+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>').join('')+'</div>';

/* ---------- from nothing ---------- */
const stfWkMin=w=>(w.slots||[]).reduce((a,s)=>a+s.min,0);
function stfChart(p){
  const n=p.weeks.length, cur=splCur(p), W=SPL_W, x0=SPL_X, H=120, top=30, stepX=(W-x0)/n, bw=Math.min(22,stepX*.72), X=i=>x0+i*stepX+(stepX-bw)/2, y=v=>H-v*(H-10)/top, q=v=>v.toFixed(1);
  let g='';
  [0,10,20,30].forEach(v=>{g+='<path d="M'+(x0-4)+' '+q(y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(x0-10)+'" y="'+q(y(v)+4)+'" text-anchor="end">'+v+'</text>'});
  p.weeks.forEach((w,i)=>{const v=stfTop(w), r=Math.min(4,bw/2), done=addDays(w.from,6)<today();
    g+='<path d="M'+q(X(i))+' '+H+'V'+q(Math.min(H,y(v)+r))+'q0-'+r+' '+r+'-'+r+'h'+q(bw-2*r)+'q'+r+' 0 '+r+' '+r+'V'+H+'z" fill="var(--sport)" opacity="'+(i===cur?1:done?.6:.34)+'"/>'+
      '<text x="'+q(X(i)+bw/2)+'" y="'+(H+18)+'" text-anchor="middle"'+(i===cur?' class="hi"':'')+'>'+w.w+'</text>'});
  return'<div class="card"><div class="spl-hd"><h3>'+esc(t('sfree.chart'))+'</h3><span>'+esc(t('sfree.chartSub'))+'</span></div>'+
    '<svg class="spl-svg" viewBox="0 0 '+W+' '+(H+24)+'" role="img" aria-label="'+esc(t('sfree.chartAria',{a:stfTop(p.weeks[0]),b:stfTop(p.weeks[n-1])}))+'" onclick="splTap(event,'+n+')">'+g+'</svg></div>';
}
function stfWeek(p){
  const i=splCur(p), w=p.weeks[i], l=stpWeek(p,w);
  const rows=l.map(r=>{const s=r.slot, x=r.x, st=x?calStatus(x):'';
    return{date:r.date,html:splRow({date:r.date,pic:splBars(stfProf(s),'var(--sport)'),name:t('sfree.walkRun'),sub:st==='skipped'?t('splan.skipped'):stfWalkSub(s),v:t('sfree.runMin',{n:fmtNum(s.run||0)}),v2:splHM(s.min),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})}});
  const all=rows.concat(splGym(w)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  return'<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(t(w.again?'sfree.weekAgain':'sfree.week',{n:w.again?w.w-1:w.w}))+'</h3><span>'+esc(t('sfree.weekSum',{time:splHM(stfWkMin(w))}))+'</span></div>'+
    (all.map(r=>r.html).join('')||'<p class="spl-p">'+esc(t('splan.noDays'))+'</p>')+'</div>';
}
/* A run as bars: running high, walking low. */
function stfProf(s){
  const out=[];(s.st||[]).forEach(x=>{if(Array.isArray(x[1]))for(let i=0;i<x[0];i++)x[1].forEach(y=>out.push([y[1],y[0]==='work'?28:10]));else out.push([x[1],x[0]==='work'?28:x[0]==='rest'?10:7])});
  return out.length?out:[[1,16]];
}
/* ---------- swimming from nothing ---------- */
const stfWkM=w=>(w.slots||[]).reduce((a,s)=>a+Math.round((s.km||0)*1000),0);
function stfSwChart(p){
  const n=p.weeks.length, cur=splCur(p), W=SPL_W, x0=SPL_X+12, H=120, top=1000, stepX=(W-x0)/n, bw=Math.min(22,stepX*.72), X=i=>x0+i*stepX+(stepX-bw)/2, y=v=>H-v*(H-10)/top, q=v=>v.toFixed(1);
  let g='';
  [0,500,1000].forEach(v=>{g+='<path d="M'+(x0-4)+' '+q(y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(x0-10)+'" y="'+q(y(v)+4)+'" text-anchor="end">'+v+'</text>'});
  p.weeks.forEach((w,i)=>{const v=stfTop(w), r=Math.min(4,bw/2), done=addDays(w.from,6)<today();
    g+='<path d="M'+q(X(i))+' '+H+'V'+q(Math.min(H-r,y(v)+r))+'q0-'+r+' '+r+'-'+r+'h'+q(bw-2*r)+'q'+r+' 0 '+r+' '+r+'V'+H+'z" fill="var(--sport)" opacity="'+(i===cur?1:done?.6:.34)+'"/>'+
      '<text x="'+q(X(i)+bw/2)+'" y="'+(H+18)+'" text-anchor="middle"'+(i===cur?' class="hi"':'')+'>'+w.w+'</text>'});
  return'<div class="card"><div class="spl-hd"><h3>'+esc(t('sfree.swChart'))+'</h3><span>'+esc(t('sfree.swChartSub'))+'</span></div>'+
    '<svg class="spl-svg" viewBox="0 0 '+W+' '+(H+24)+'" role="img" aria-label="'+esc(t('sfree.swChartAria',{a:stfTop(p.weeks[0]),b:stfTop(p.weeks[n-1])}))+'" onclick="splTap(event,'+n+')">'+g+'</svg></div>';
}
function stfSwWeek(p){
  const i=splCur(p), w=p.weeks[i], l=stpWeek(p,w);
  const rows=l.map(r=>{const s=r.slot, x=r.x, st=x?calStatus(x):'';
    return{date:r.date,html:splRow({date:r.date,pic:splBars(stfProf(s),'var(--sport)'),name:t('sfree.learnName'),sub:st==='skipped'?t('splan.skipped'):stfLearnSub(s),v:t('splan.m',{n:fmtNum(Math.round(s.km*1000))}),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})}});
  const all=rows.concat(splGym(w)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  return'<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(t(w.again?'sfree.weekAgain':'sfree.week',{n:w.again?w.w-1:w.w}))+'</h3><span>'+esc(t('sfree.swWeekSum',{m:t('splan.m',{n:fmtNum(stfWkM(w))})}))+'</span></div>'+
    (all.map(r=>r.html).join('')||'<p class="spl-p">'+esc(t('splan.noDays'))+'</p>')+'</div>';
}
function viewStfSwim0(p){
  const sc='swim', over=p.to<today(), left=Math.max(0,Math.ceil((dayGap(today(),p.to)+1)/7)), now=p.weeks[splNow(p)], m=v=>t('splan.m',{n:fmtNum(v)});
  const hero='<div class="spl-hero"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(t('sfree.swim0'))+'</h2><p>'+esc(t('sfree.heroSub',{days:t('spown.daysWk',{n:p.days.length})}))+'</p>'+
    (over?'<p class="spl-big">'+esc(t('sfree.swDoneT'))+'</p>':'<b>'+left+'</b><p>'+esc(t('sfree.swHeroN',{n:left}).replace(/^\d+\s*/,''))+'</p>')+'</div>';
  const f=(k,v,s)=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>', w5=p.weeks.find(w=>w.w===5&&!w.again)||p.weeks[4], last=p.weeks[p.weeks.length-1];
  const tiles='<div class="card spl-k3">'+f(t('sfree.nowT'),m(stfTop(now)),t('sfree.swNowSub'))+f(t('sfree.wkT',{n:w5.w}),m(stfWkM(w5)/3),t('sfree.swWk5Sub'))+f(t('sfree.wkT',{n:last.w}),m(stfTop(last)),t('sfree.swWk10Sub'))+'</div>';
  const how='<div class="card spl-md"><h3>'+esc(t('sfree.howT'))+'</h3>'+['sfree.swHow1','sfree.swHow2','sfree.swHow3'].map(k=>'<p class="spl-p">'+esc(t(k))+'</p>').join('')+'</div>';
  const done=over?splCard(t('sfree.swDoneT'),t('sfree.swDoneP'),'<div class="k-stack">'+uiBtn(t('sfree.solo_swim',{what:splWhat(1)}),"splNew('swim');stfSolo('swim',1)",'primary')+uiBtn(t('sfree.base_swim'),"splNew('swim');stfGo('swim','base')")+'</div>'):'';
  return splWrap(sc,{title:t('splan.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('splan.more'))+'" onclick="splMore(\''+sc+'\')">'+icon('more',20)+'</button>',
    body:hero+done+tiles+stfSwChart(p)+stfSwWeek(p)+how});
}
function viewStfC25k(p){
  if(p.sports[0]==='swim')return viewStfSwim0(p);
  if(p.sports[0]==='bike')return viewBkf0(p);
  const sc=p.sports[0], over=p.to<today(), left=Math.max(0,Math.ceil((dayGap(today(),p.to)+1)/7)), now=p.weeks[splNow(p)];
  const hero='<div class="spl-hero"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(t('sfree.c25k'))+'</h2><p>'+esc(t('sfree.heroSub',{days:t('spown.daysWk',{n:p.days.length})}))+'</p>'+
    (over?'<p class="spl-big">'+esc(t('sfree.doneT'))+'</p>':'<b>'+left+'</b><p>'+esc(t('sfree.heroN',{n:left}).replace(/^\d+\s*/,''))+'</p>')+'</div>';
  const f=(k,v,s)=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>', w5=p.weeks.find(w=>w.w===5&&!w.again)||p.weeks[4], last=p.weeks[p.weeks.length-1];
  const tiles='<div class="card spl-k3">'+f(t('sfree.nowT'),t('sfree.minS',{n:fmtNum(stfTop(now))}),t('sfree.nowSub'))+f(t('sfree.wkT',{n:w5.w}),t('sfree.minS',{n:fmtNum(stfTop(w5))}),t('sfree.wk5Sub'))+f(t('sfree.wkT',{n:last.w}),t('sfree.minS',{n:fmtNum(stfTop(last))}),t('sfree.wk9Sub'))+'</div>';
  const how='<div class="card spl-md"><h3>'+esc(t('sfree.howT'))+'</h3>'+['sfree.how1','sfree.how2','sfree.how3'].map(k=>'<p class="spl-p">'+esc(t(k))+'</p>').join('')+'</div>';
  const done=over?splCard(t('sfree.doneT'),t('sfree.doneP'),'<div class="k-stack">'+uiBtn(t('sfree.solo',{what:splWhat(5)}),"splNew('"+sc+"');stfSolo('"+sc+"',5)",'primary')+uiBtn(t('sfree.base'),"splNew('"+sc+"');stfGo('"+sc+"','base')")+'</div>'):'';
  return splWrap(sc,{title:t('splan.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('splan.more'))+'" onclick="splMore(\''+sc+'\')">'+icon('more',20)+'</button>',
    body:hero+done+tiles+stfChart(p)+stfWeek(p)+how});
}
function stfAgainDo(sc){
  const p=stpOn(sc), a=p&&stfC25kAgain(p);closeSheet(); if(!a)return;
  prepRebuild(p.id,a);haptic('ok');render();toast(t('sfree.againDone'),{kind:'ok'});
}
/* Running regularly: eight weeks more from what was done. */
function stfMoreDo(sc){
  const p=stpOn(sc), n=p&&stfBaseMore(p);closeSheet();
  if(!n){toast(t('sfree.moreNo'),{kind:'warn'});return}
  delete splTop().w;haptic('ok');render();toast(stmMoreDone(n),{kind:'ok'});
}
/* Too few runs for any plan: from nothing is the one that needs none. */
function stfFew(sc){closeSheet();if(!splRoom(sc)){proOpen('start');return}splPut(sc,{free:'c25k',mode:'',km:sc==='swim'?STF_SWIM0.KM:sc==='bike'?BKF_ZERO.KM:5,date:'',race:'',up:'',size:''});go('splanSet',{sc,step:'days'})}
