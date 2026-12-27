/* OVERHUMAN — the plan to a start: running and cycling (Ivan, 25 Dec, of the picture out/p5-start.jpg)

     splanOpen(sc)   the one way in, 'run' or 'bike': the plan when there is one, else what a plan would start from
     splanRow(sc)    the row in Sport that calls it

   The screens it leads to (each can also come back by itself: the app opened again on it, an unfinished new plan):
     splan {sc}              the plan, or why there is none
     splanSet {sc, step}     a new plan, one question a screen: dist, date, days, pain, size. What is answered is a draft
     splanDays {sc}          other days for the plan in force
     splanTune {sc}          the plan in force set up: days, the long one's day, hard workouts, size, date, goal time
     splanWeeks {sc}         all its weeks

   Every number is domain/start-plan.js; here it is only drawn. The sport's colour marks the sport, never a verdict. */

const SPL_STEPS=['dist','date','days','pain','size'];
const splSc=p=>p&&p.sc==='bike'?'bike':'run';
const splTop=()=>{const n=NAV[NAV.length-1];return n?n.params||(n.params={}):{}};
/* Closed by the plan: only a new plan is Pro. One already made stays the person's: it opens, changes and asks as before. */
const splShut=sc=>!proHas('start')&&!stpOn(sc);
const splShutView=sc=>splWrap(sc,{title:t('splan.title'),body:uiList([uiRow({label:esc(t('pro.whyStart')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('start')"})])});
function splanOpen(sc){if(splShut(splSc({sc}))){proOpen('start');return}go('splan',{sc:splSc({sc})})}

/* ---------- words and numbers ---------- */
const splN=v=>fmtNum(Math.round(v*10)/10), splKm=v=>t('splan.km',{n:splN(v)});
const splWhat=km=>Math.abs(km-21.1)<.15?t('splan.half'):Math.abs(km-42.2)<.15?t('splan.mara'):splKm(km);
const splHM=m=>{m=Math.round(m);const h=Math.floor(m/60), r=m%60;return !h?t('splan.minN',{n:m}):r?t('splan.hm',{h,m:String(r).padStart(2,'0')}):t('splan.h',{h})};
const splClock=s=>{s=Math.round(s);const m=Math.round(s/60);return s>=3600?Math.floor(m/60)+':'+String(m%60).padStart(2,'0'):fmtDur(s)};
const splDay=d=>fmtDate(d,{day:'numeric',month:'long'}), splDate=d=>fmtDate(d,{weekday:'short',day:'numeric',month:'long'}).replace(/[.,](?=\s|$)/g,'');
const splWdN=i=>calWd(addDays('2026-01-05',i)), splDaysTx=l=>l.map(splWdN).join(', ');
const splPhase=w=>t(w.light?'splan.pLight':{base:'splan.pBase',build:'splan.pBuild',peak:'splan.pPeak'}[w.phase]||'splan.pTaper');
function splLeft(p){
  const n=dayGap(today(),p.to);
  return n<0?t('splan.past'):n===0?t('splan.today'):n<14?t('splan.daysN',{n}):t('splan.weeksN',{n:Math.round(n/7)});
}
function splanRow(sc){
  if(sc!=='run'&&sc!=='bike')return'';
  const p=stpOn(sc);
  return uiRow({raw:true,pic:uiPic('target'),label:esc(t('splan.row')),sub:esc(p?t('splan.rowOn',{what:splWhat(p.goal.km),left:splLeft(p)}):t(sc==='run'?'splan.rowRun':'splan.rowBike')),chev:true,end:splShut(sc)?uiPro({in:true}):'',onclick:"splanOpen('"+sc+"')"});
}
/* What a workout is aimed at: the person's own pace, watts or pulse on that day, or plain words. */
function splAim(by,a,sp,date,bare){
  const r=stwAbs({m:by==='watt'?'power':by==='pulse'?'hr':'pace',lo:a[0],hi:a[1]},sp,date); if(!r)return'';
  const pc=v=>fmtDur(Math.round(1000/v));
  const v=r.unit==='m/s'?pc(r.hi)+'–'+pc(r.lo):'';return v?bare?v:t('splan.perKm',{v}):t(r.unit==='W'?'splan.watt':'splan.bpm',{v:r.lo+'–'+r.hi});
}
const splLen=x=>x[4]==='m'?(x[1]>=1000?splKm(x[1]/1000):t('splan.m',{n:fmtNum(x[1])})):splHM(x[1]/60);
function splSub(p,s,date){
  const by=(p.by||{})[s.sp];
  if(s.k==='easy'||s.k==='long'||!s.st)return by&&by!=='min'&&s.st?splAim(by,[s.st[0][2],s.st[0][3]],s.sp,date):t('splan.feelEasy');
  const w=s.st[1], n=Array.isArray(w[1])?w[0]:1, x=n>1?w[1][0]:w, len=splLen(x);
  if(x[2]==null)return t(s.k==='int'?'splan.feelInt':'splan.feelTempo',{len:n>1?t('splan.lenN',{n,len}):len});
  const aim=splAim(by,[x[2],x[3]],s.sp,date,1);return n>1?t('splan.parts',{n,len,aim}):t('splan.part',{len,aim});
}
const SPL_NAME={easy:['splan.easy_run','splan.easy_bike'],long:['splan.long_run','splan.long_bike'],tempo:['splan.tempo_run','splan.tempo_bike'],int:['splan.int_run','splan.int_bike']};
const splName=(k,sp)=>t((SPL_NAME[k]||SPL_NAME.easy)[sp==='bike'?1:0]);
/* A workout as bars: width is time, height how hard. */
function splBars(l,hue){
  const T=l.reduce((a,x)=>a+x[0],0); let x=0;
  return'<svg class="spl-g" viewBox="0 0 62 34" aria-hidden="true">'+l.map(([w,h])=>{const W=w/T*62, o='<rect x="'+x.toFixed(1)+'" y="'+(34-h)+'" width="'+Math.max(1.5,W-1.6).toFixed(1)+'" height="'+h+'" rx="'+Math.min(2.5,Math.max(1.5,W-1.6)/2).toFixed(1)+'" fill="'+hue+'" opacity="'+(h>24?1:h>14?.6:.35)+'"/>';x+=W;return o}).join('')+'</svg>';
}
function splProf(s){
  if(!s.st||s.k==='easy'||s.k==='long')return[[1,s.k==='long'?17:16]];
  /* metres stand as long as they take: easy ones slower than fast ones */
  const sec=x=>x[4]==='m'?x[1]/(x[0]==='work'?1.25:1)*.36:x[1], out=[];
  s.st.forEach(x=>{if(Array.isArray(x[1]))for(let i=0;i<x[0];i++)x[1].forEach(y=>out.push([sec(y),y[0]==='work'?31:9]));else out.push([sec(x),x[0]==='work'?31:13])});
  return out;
}

/* ---------- the plan ---------- */
/* The three figures: goal, now and the difference when a time is wanted and the person's own runs can say where they
   are; else what the plan goes from and to. */
function splTiles(p){
  const km=p.goal.km, sec=p.goal.sec, now=sec?stpNow(km):null, pace=s=>t('splan.perKm',{v:fmtDur(s/km)});
  let l, note='';
  if(now){const d=now.sec-sec;l=[['splan.goal',splClock(sec),pace(sec)],['splan.now',t('splan.about',{v:splClock(now.sec)}),pace(now.sec)],
    ['splan.diff',t('splan.minN',{n:Math.max(1,Math.round(Math.abs(d)/60))}),d>0?t('splan.secKm',{n:Math.round(d/km)}):t('splan.under')]]}
  else{
    const max=(f)=>Math.max(0,...p.weeks.map(f));
    l=[sec?['splan.goal',splClock(sec),pace(sec)]:['splan.usual',splKm(p.base.week.v),t('splan.hintWeek')],['splan.top',splKm(max(stpKm)),t('splan.hintTop')],
      [p.sports[0]==='bike'?'splan.far_bike':'splan.far_run',splKm(max(w=>Math.max(0,...(w.slots||[]).map(s=>s.km||0)))),t('splan.hintFar')]];
    if(sec)note='<p class="spl-note">'+esc(km>STP_RIEGEL.TOP?t('splan.noNowM'):t('splan.noNow',{km:splN(Math.ceil(km*STP_RIEGEL.PART*10)/10)}))+'</p>';
  }
  return'<div class="card spl-k3">'+l.map(([k,v,s])=>'<div><small>'+esc(t(k))+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>').join('')+'</div>'+note;
}
function splHero(p){
  const sp=p.sports[0], n=dayGap(today(),p.to), x=stpRace(p), name=x&&x.name||p.goal.name||'', w=n>=14, v=w?Math.round(n/7):n;
  return'<div class="spl-hero"><img src="'+sportBigSrc(sp)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(splWhat(p.goal.km))+'</h2><p>'+(name?t('splan.place',{date:esc(splDate(p.to)),name:'<span translate="no">'+esc(name)+'</span>'}):esc(splDate(p.to)))+'</p>'+
    (n>0?'<b>'+v+'</b><p>'+esc(t(w?'splan.weeks':'splan.days',{n:v}).replace(/^\d+\s*/,''))+'</p>':'<p class="spl-big">'+esc(t(n?'splan.past':'splan.today'))+'</p>')+'</div>';
}
const splNow=p=>stpWeekOf(p,today()), splCur=p=>{const w=+splTop().w;return w>=0&&w<p.weeks.length?w:splNow(p)};
/* The kilometres of a week as the plan has them, the start with the last one. */
const splWkKm=(p,i)=>stpKm(p.weeks[i])+(i===p.weeks.length-1?p.goal.km:0);
const splLong=(p,i)=>i===p.weeks.length-1?p.goal.km:Math.max(0,...(p.weeks[i].slots||[]).filter(s=>s.k==='long').map(s=>s.km));
const SPL_PH=['base','build','peak','taper'], SPL_PHN={base:'splan.base',build:'splan.build',peak:'splan.peak',taper:'splan.taper'};
/* the drawing's own units: its width, and where the weeks begin */
const SPL_W=298, SPL_X=39;
function splChart(p){
  const sp=p.sports[0], n=p.weeks.length, W=SPL_W, x0=SPL_X, H=132, cur=splCur(p), all=p.weeks.map((_,i)=>splWkKm(p,i)), lg=p.weeks.map((_,i)=>splLong(p,i));
  const past=p.weeks.map(w=>addDays(w.from,6)<today()?stpDone(sp,w.from,addDays(w.from,6)):null), most=Math.max(...all,...past.map(v=>v||0),1);
  const s=[1,2,5,10,20,25,50,100,150,200].find(x=>most/x<=3)||250, y=v=>H-v*(H-14)/most, stepX=(W-x0)/n, bw=Math.min(22,stepX*.72), X=i=>x0+i*stepX+(stepX-bw)/2, q=v=>v.toFixed(1), r=Math.min(4,bw/2);
  const bar=(i,v,o,on)=>v>0?'<path d="M'+q(X(i))+' '+H+'V'+q(Math.min(H,y(v)+r))+'q0-'+r+' '+r+'-'+r+'h'+q(bw-2*r)+'q'+r+' 0 '+r+' '+r+'V'+H+'z" fill="var(--sport)" opacity="'+o+'"/>':'';
  let g='';
  for(let v=0;v<=most;v+=s)g+='<path d="M'+(x0-4)+' '+q(y(v))+'H'+W+'" stroke="var(--line)"/><text x="'+(x0-10)+'" y="'+q(y(v)+4)+'" text-anchor="end">'+fmtNum(v)+'</text>';
  p.weeks.forEach((w,i)=>{g+=bar(i,all[i],i===cur?.55:.34)+bar(i,lg[i],i===cur?1:.85)+(past[i]!=null?'<path d="M'+q(X(i))+' '+q(y(past[i]))+'h'+q(bw)+'" stroke="var(--fg)" stroke-width="2.5"/>':'')});
  /* the phases under the bars: a strip each, its name when it fits, the one now in the text's own colour */
  const now=p.weeks[splNow(p)].phase; let end=W+8;
  SPL_PH.slice().reverse().forEach(f=>{const a=p.weeks.findIndex(w=>w.phase===f); if(a<0)return;const k=p.weeks.filter(w=>w.phase===f).length, xa=X(a), xb=X(a+k-1)+bw, name=t(SPL_PHN[f]), tw=name.length*7.2, c=Math.min((xa+xb)/2,end-8-tw/2);
    g+='<rect x="'+q(xa)+'" y="144" width="'+q(xb-xa)+'" height="5" rx="2.5" fill="var(--fg)" opacity="'+(f===now?.9:.22)+'"/>';
    if(c-tw/2>=x0-2){g+='<text x="'+q(c)+'" y="167" text-anchor="middle"'+(f===now?' class="hi"':'')+'>'+esc(name)+'</text>';end=c-tw/2}});
  g+='<text x="'+q(X(0))+'" y="189">'+esc(splDay(p.weeks[0].from))+'</text><text x="'+W+'" y="189" text-anchor="end">'+esc(splDay(p.to))+'</text>';
  const key=(o,k)=>'<span><i style="opacity:'+o+'"></i>'+esc(t(k))+'</span>', b=sp==='bike';
  return'<div class="card"><div class="spl-hd"><h3>'+esc(t('splan.chart'))+'</h3><span>'+esc(t('splan.total',{n:fmtNum(Math.round(all.reduce((a,v)=>a+v,0)))}))+'</span></div>'+
    '<svg class="spl-svg" viewBox="0 0 '+W+' 194" role="img" aria-label="'+esc(t('splan.aria',{n,a:splN(all[0]),b:splN(Math.max(...p.weeks.map(stpKm)))}))+'" onclick="splTap(event,'+n+')">'+g+'</svg>'+
    '<div class="spl-lg">'+key(1,b?'splan.lgLong_bike':'splan.lgLong_run')+key(.36,b?'splan.lgRest_bike':'splan.lgRest_run')+(past.some(v=>v!=null)?'<span><i class="ln"></i>'+esc(t('splan.lgDone'))+'</span>':'')+'</div></div>';
}
/* A tap on a bar shows its week in the card under the chart; every week is also in "All weeks". */
function splTap(e,n){
  const r=e.currentTarget.getBoundingClientRect(), i=Math.floor(((e.clientX-r.left)/r.width*SPL_W-SPL_X)/((SPL_W-SPL_X)/n));
  if(i<0||i>=n)return;splTop().w=i;haptic('tap');render();
}
function splRow(o){
  const tag=o.go?'button type="button"':'div';
  return'<'+tag+' class="spl-r"'+(o.sport?sportAttr(o.sport):'')+(o.go?' onclick="'+uiAttr(o.go)+'"':'')+'><b class="d">'+esc(calWd(o.date))+(o.num?'<br>'+(+o.date.slice(8)):'')+'</b>'+o.pic+'<span class="n"><b>'+esc(o.name)+'</b><small>'+esc(o.sub)+'</small></span><span class="v"><b>'+esc(o.v)+'</b><small>'+(o.ok?'<span class="spl-ok">'+icon('check',13)+esc(t('splan.done'))+'</span>':esc(o.v2||''))+'</small></span></'+(o.go?'button':'div')+'>';
}
/* Strength days of the same week, as the calendar has them or finds likely. */
function splGym(w,num){
  return calItems(w.from,addDays(w.from,6),'gym').filter(i=>i.plan&&i.plan.meso&&!i.plan.skip).map(i=>{
    const x=i.plan, m=(ST.mesos||[]).find(y=>y.id===x.meso.id), d=m&&m.days[x.meso.d]; if(!d)return null;
    const l=(d.slots||[]).length, min=calPlan(x).min;
    return{date:x.date,html:splRow({date:x.date,num:num,sport:'gym',pic:splBars(d.slots.slice(0,9).map((s,_,a)=>[1,Math.round(28*Math.max(.5,(+s.sets||1)/Math.max(...a.map(z=>+z.sets||1))))]),'var(--sport)'),name:t('splan.gym'),sub:dayBare(d.name),v:min?splHM(min):t('splan.exN',{n:l}),v2:min?t('splan.exN',{n:l}):'',go:calSee(i)})};
  }).filter(Boolean);
}
function splWeek(p){
  const i=splCur(p), w=p.weeks[i], sp=p.sports[0], last=i===p.weeks.length-1, l=stpWeek(p,w);
  const rows=l.map(r=>{const s=r.slot, x=r.x, own=x&&prepByHand(x,p), st=x?calStatus(x):'', km=own&&x.dist>0?x.dist:s.km, min=own&&x.dur>0?x.dur:s.min;
    return{date:r.date,html:splRow({date:r.date,pic:splBars(splProf(s),'var(--sport)'),name:splName(x?x.kind:s.k,sp),sub:st==='skipped'?t('splan.skipped'):splSub(p,s,r.date),v:splKm(km),v2:splHM(min),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})}});
  if(last){const x=stpRace(p);rows.push({date:p.to,html:splRow({date:p.to,pic:splBars([[1,31]],'var(--sport)'),name:t('splan.race'),sub:splWhat(p.goal.km),v:splKm(p.goal.km),v2:p.goal.sec?splClock(p.goal.sec):'',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})})}
  const all=rows.concat(splGym(w)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0), min=(w.slots||[]).reduce((a,s)=>a+s.min,0), hard=[...new Set((w.slots||[]).filter(s=>s.leg&&s.hard).map(s=>s.d))];
  return'<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(t('splan.week',{n:w.w,phase:splPhase(w)}))+'</h3><span>'+esc(last?splKm(splWkKm(p,i)):t('splan.sum',{km:splKm(stpKm(w)),time:splHM(min)}))+'</span></div>'+
    (all.map(r=>r.html).join('')||'<p class="spl-p">'+esc(t('splan.noDays'))+'</p>')+(hard.length?'<p class="spl-p">'+esc(t('splan.legs',{days:splDaysTx(hard)}))+'</p>':'')+'</div>';
}
function splLoad(p){
  const s=stpSplit(p.weeks), T=s.easy+s.tempo+s.int; if(!T)return'';
  const te=Math.round(s.tempo/T*100), it=Math.round(s.int/T*100), l=[[100-te-it,'splan.lEasy',.36],[te,'splan.lTempo',.68],[it,'splan.lInt',1]].filter(x=>x[0]>0);
  return'<div class="card"><div class="spl-hd"><h3>'+esc(t('splan.load'))+'</h3><span>'+esc(t('splan.whole'))+'</span></div><div class="spl-bar" aria-hidden="true">'+l.map(x=>'<i style="flex:'+x[0]+';opacity:'+x[2]+'"></i>').join('')+'</div>'+
    '<div class="spl-lg wide">'+l.map(x=>'<span><b>'+x[0]+'%</b> '+esc(t(x[1]))+'</span>').join('')+'</div></div>';
}
function splMade(p){
  const b=p.sports[0]==='bike', r=(k,v)=>'<div class="spl-f"><span>'+esc(t(k))+'</span><b>'+esc(v)+'</b></div>';
  return'<div class="card spl-md"><h3>'+esc(t('splan.made'))+'</h3>'+r(b?'splan.up_bike':'splan.up_run',Math.round((STP_LONG.UP-1)*100)+'%')+r('splan.light',t('splan.each'))+r(b?'splan.from_bike':'splan.from_run',splKm(p.base.long.v))+'</div>';
}
/* What changed on the way: said on top of the plan with its one way on. */
function splAskCard(p){
  const a=stpAsk(p), sc=p.sports[0]; if(!a)return'';
  const c=(h,s,b)=>'<div class="card spl-ask" role="status"><h3>'+esc(h)+'</h3><p>'+esc(s)+'</p>'+b+'</div>', again=uiBtn(t('splan.recount'),"splAgain('"+sc+"')",'primary');
  if(a.k==='body'){
    const s=a.stop;
    return s.code==='mark'?'<div class="card spl-ask"><p>'+esc(t('splan.bodyMark',{area:tr(s.area)}))+'</p></div>':s.code==='ill'?c(t('splan.bodyIllT'),t('splan.bodyIll',{date:splDay(s.until)}),uiBtn(t('splan.leaveOut'),"calPauseSheet("+(dayGap(today(),s.until)>3?7:3)+",'skip')",'primary')):
      c(t('splan.bodyPregT'),t('splan.bodyPreg'),uiBtn(t('splan.stop'),"splStop('"+sc+"')",'primary'));
  }
  return a.k==='gone'?c(t('splan.goneT'),t('splan.gone'),'<div class="spl-two">'+uiBtn(t('splan.stop'),"splStop('"+sc+"')")+uiBtn(t('splan.bringBack'),"splBack('"+sc+"')",'primary')+'</div>'):
    a.k==='moved'?c(t('splan.movedT'),t('splan.moved',{date:splDay(a.date)}),again):a.k==='over'?c(t('splan.overT'),t('splan.over',{km:splN(a.km),max:splN(a.max)}),again):
    c(t('splan.lessT'),t('splan.less',{done:splN(a.done),plan:splN(a.plan)}),'<div class="spl-two">'+uiBtn(t('splan.leave'),"splLeave('"+sc+"')")+again+'</div>');
}
const splWrap=(sc,o)=>'<div class="spl"'+sportAttr(sc)+'>'+uiScreen(Object.assign({compact:true},o))+'</div>';
function viewSplan(q){
  const sc=splSc(q), p=stpOn(sc); if(!p)return splEmpty(sc);
  return splWrap(sc,{title:t('splan.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('splan.more'))+'" onclick="splMore(\''+sc+'\')">'+icon('more',20)+'</button>',
    body:splHero(p)+splAskCard(p)+splTiles(p)+splChart(p)+splWeek(p)+splLoad(p)+splMade(p),bar:p.to<today()?uiBtn(t('splan.fresh'),"splNew('"+sc+"')",'primary grow'):''});
}
/* No plan: what one would start from, or why there can be none. */
function splEmpty(sc){
  if(splShut(sc))return splShutView(sc);
  const B=stpBase(sc), stop=stpStop(sc), b=sc==='bike', f=(k,v)=>'<div class="spl-f"><span>'+esc(t(k))+'</span><b>'+esc(v)+'</b></div>';
  return splWrap(sc,{title:t('splan.title'),body:'<div class="spl-hero mt"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(t('splan.emptyT'))+'</h2></div>'+
    (stop?splStopCard(sc,stop):'<div class="card spl-md"><p class="spl-p">'+esc(t(b?'splan.empty_bike':'splan.empty_run'))+'</p>'+f('splan.factWeek',splKm(B.week))+f(b?'splan.factLong_bike':'splan.factLong_run',splKm(B.long))+f('splan.factHeld',String(B.held))+'</div>'),
    bar:stop?'':uiBtn(t('splan.begin'),"splNew('"+sc+"')",'primary grow')});
}
const splCard=(h,s,b)=>'<div class="card spl-ask"><h3>'+esc(h)+'</h3><p>'+esc(s)+'</p>'+(b||'')+'</div>';
function splStopCard(sc,s,nearer){
  const d=splDay, near=nearer?uiBtn(t('splan.takeKm',{what:splWhat(nearer)}),"splTake('"+sc+"','km',"+nearer+')','primary'):'', dist=uiBtn(t('splan.otherDist'),"splStep('"+sc+"','dist')"), when=v=>uiBtn(t('splan.takeDate',{date:d(v)}),"splTake('"+sc+"','date','"+v+"')",near?'':'primary');
  const two=l=>'<div class="k-stack">'+l.filter(Boolean).join('')+'</div>';
  if(s.code==='few')return splCard(t('splan.xFewT'),t('splan.xFew',{n:s.n,need:s.need}));
  if(s.code==='mark')return splCard(t('splan.xMarkT'),t('splan.xMark',{area:tr(s.area)}));
  if(s.code==='preg')return splCard(t('splan.xPregT'),t('splan.xPreg'));
  if(s.code==='ill')return splCard(t('splan.xIllT'),t('splan.xIll',{date:d(s.date),until:d(s.until)}));
  if(s.code==='age')return splCard(t('splan.xAgeT'),t('splan.xAge',{km:s.km}),two([dist]));
  if(s.code==='minor')return splCard(t('splan.xMinorT'),t('splan.xMinor',{km:s.km}),two([near,dist]));
  if(s.code==='far')return splCard(t('splan.xFarT'),t('splan.xFar',{km:splN(s.km)}),two([near,dist]));
  if(s.code==='near')return splCard(t('splan.xNearT'),t('splan.xNear',{date:d(s.date)}),two([near,when(s.date)]));
  if(s.code==='early')return splCard(t('splan.xEarlyT'),t('splan.xEarly',{date:d(s.date)}),two([uiBtn(t('splan.otherDate'),"splStep('"+sc+"','date')")]));
  return splCard(t('splan.xLeastT'),t('splan.xLeast',{w:splN(s.week),l:splN(s.long),hw:splN(s.hasW),hl:splN(s.hasL)}),two([near,dist]));
}

/* ---------- the menu and what it does ---------- */
function splMore(sc){
  const p=stpOn(sc); if(!p)return;const on=p.to>=today();
  sheet('<h3>'+esc(t('splan.title'))+'</h3>'+uiStack(on?uiBtn(t('splan.tune'),"splGo('splanTune','"+sc+"')"):'',uiBtn(t('splan.all'),"closeSheet();go('splanWeeks',{sc:'"+sc+"'})"),on?uiBtn(t('splan.recount'),"splAgain('"+sc+"')"):'',on?uiBtn(t('splan.daysT'),"splGo('splanDays','"+sc+"')"):'',
    uiBtn(t('splan.how'),"splHow('"+sc+"')"),uiBtn(t('splan.fresh'),"splNew('"+sc+"')"),uiBtn(t('splan.stop'),"splStop('"+sc+"')",'ghost')));
}
function splGo(s,sc){closeSheet();go(s,{sc})}
function splHow(sc){
  const p=stpOn(sc), U=STP_UP[p?p.size:'mid'], now=p&&p.goal.sec?stpNow(p.goal.km):null;
  sheet('<h3>'+esc(t('splan.how'))+'</h3>'+[t('splan.how1'),t('splan.how2'),t('splan.how3',{p:Math.round(U.by*100),km:fmtNum(U[sc])}),t('splan.how4'),t('splan.how5'),now?t('splan.how6',{km:splN(now.km),date:splDay(now.date)}):'',t('splan.how7')].filter(Boolean).map(s=>'<p class="anp">'+esc(s)+'</p>').join(''));
}
function splStop(sc){
  const p=stpOn(sc); if(!p)return;
  confirmSheet(t('splan.stopQ'),t('splan.stopP'),t('splan.stop'),function(){prepStop(p.id);render();toast(t('splan.stopped'),{kind:'ok'})});
}
function splBack(sc){const p=stpOn(sc);if(p&&stpBack(p)){haptic('ok');render()}}
function splLeave(sc){const p=stpOn(sc);if(!p)return;stpLeave(p);render();toast(t('splan.kept'),{kind:'ok'})}
/* The coming weeks before and after, and only then a button that changes them. */
const splPatch=p=>{const x=stpRace(p);return stpAgain(p,x&&x.date>today()&&x.kind==='race'?{date:x.date}:{})};
function splAgain(sc){
  const p=stpOn(sc); if(!p)return; const a=splPatch(p);
  if(!a){sheet('<h3>'+esc(t('splan.recount'))+'</h3><p class="anp">'+esc(t('splan.againNone'))+'</p>'+uiStack(uiBtn(t('splan.stop'),"splStop('"+sc+"')")));return}
  splCompare(p,a,t('splan.againT'),uiBtn(t('splan.apply'),"splApply('"+sc+"')",'primary'));
}
/* days: beside the kilometres, the workouts of each week by name; a figure that stays is written once. */
function splCompare(p,a,title,btn,days){
  const i=splNow(p), W=a.patch.weeks, far=w=>Math.max(0,...((w||{}).slots||[]).map(s=>s.km||0)), same=(o,w,f)=>days&&o&&splN(f(o))===splN(f(w)), l=W.slice(i,i+4).map((w,k)=>{const o=p.weeks[i+k];
    return'<div class="spl-f"><span>'+esc(t('splan.weekN',{n:w.w}))+'<small>'+esc(same(o,w,far)?t('splan.longSame',{v:splN(far(w))}):t('splan.longWas',{a:o?splN(far(o)):'0',b:splN(far(w))}))+(days?'<br>'+w.slots.map(s=>esc(t('splan.dayName',{day:splWdN(s.d),name:splName(s.k,p.sports[0])}))).join('<br>'):'')+'</small></span><b>'+esc(same(o,w,stpKm)?splKm(stpKm(w)):t('splan.wasNow',{a:o?splN(stpKm(o)):'0',b:splN(stpKm(w))}))+'</b></div>'}).join('');
  sheet('<h3>'+esc(title)+'</h3><p class="anp">'+esc(t('splan.againP'))+'</p><div class="spl-md">'+l+'</div>'+(a.b.ok?'':'<p class="anp">'+esc(t('splan.againNo',{date:splDay(a.patch.to)}))+'</p>')+uiStack(btn));
}
function splApply(sc){
  const p=stpOn(sc), a=p&&splPatch(p);closeSheet(); if(!a)return;
  delete splTop().w;prepRebuild(p.id,a.patch);haptic('ok');render();toast(t('splan.changed'),{kind:'ok'});
}
function viewSplanWeeks(q){
  const sc=splSc(q), p=stpOn(sc); if(!p)return splEmpty(sc);
  const T=today(), now=splNow(p);
  return splWrap(sc,{title:t('splan.all'),body:uiList(p.weeks.map((w,i)=>{const end=addDays(w.from,6), km=stpKm(w), far=splLong(p,i)||Math.max(0,...(w.slots||[]).map(s=>s.km));
    return uiRow({raw:true,cls:'zn-row'+(i===now&&T>=w.from?' spl-on':''),label:esc(t('splan.week',{n:w.w,phase:splPhase(w)})),sub:esc(t('splan.dates',{a:calDate(w.from),b:calDate(end)}))+'<br>'+esc(end<T?t('splan.allDone',{done:splN(stpDone(sc,w.from,end)),km:splN(km)}):t('splan.allSub',{km:splN(splWkKm(p,i)),l:splKm(far)})),chev:true,onclick:"splShow("+i+')'})}))});
}
function splShow(i){navBack();splTop().w=i;render()}

/* ---------- a new plan, a question a screen ---------- */
const splId=sc=>'splan:'+sc;
/* What is answered so far: the draft over what can be known. A start already in the calendar, or the one named in the
   first run, is offered on the first question, never taken by itself. */
function splDraft(sc){
  const f=Object.assign({},(formDraftOf(splId(sc))||{}).f), num=v=>decNum(v)||0, days=String(f.sp_days||'').split(',').filter(x=>/^[0-6]$/.test(x)).map(Number);
  return{f,km:num(f.sp_km),date:calDay(f.sp_date)?f.sp_date:'',name:f.sp_name||'',days:f.sp_days?days:splUsual(sc),pain:f.sp_pain||'',race:f.sp_race||'',sec:f.sp_goal||'',size:f.sp_size||''};
}
/* The weekdays used most in the last weeks, two to four of them. */
function splUsual(sc){
  const n=[0,0,0,0,0,0,0], l=stpActs(sc,addDays(today(),-41),today());l.forEach(a=>n[wdOf(a.date)]++);
  const k=clamp(Math.round(new Set(l.map(a=>a.date)).size/6),2,4), d=[0,1,2,3,4,5,6].sort((a,b)=>n[b]-n[a]||[6,2,4,1,3,5,0].indexOf(a)-[6,2,4,1,3,5,0].indexOf(b)).slice(0,k);
  return d.sort((a,b)=>a-b);
}
const SPL_F={km:'sp_km',date:'sp_date',name:'sp_name',days:'sp_days',pain:'sp_pain',race:'sp_race',sec:'sp_goal',size:'sp_size'};
/* An answer goes into the draft at once, with whatever is typed beside it. */
function splPut(sc,o){
  const f=Object.assign({},(formDraftOf(splId(sc))||{}).f,(uiFormFields('#splform')||{}).f);
  Object.keys(o).forEach(k=>{f[SPL_F[k]]=String(o[k])});formDraftPut(splId(sc),f);
}
/* On screen the fields not asked now are hidden ones, so that the draft holds them all. */
const splHid=(D,shown)=>Object.keys(SPL_F).filter(k=>shown.indexOf(k)<0).map(k=>uiHidden(SPL_F[k],k==='days'?D.days.join(','):k==='km'?D.km||'':D[k])).join('');
const splNew=sc=>{closeSheet();if(!proHas('start')){proOpen('start');return}go('splanSet',{sc,step:'dist'})};
/* To a question: back to it where it is open below, else on top. */
function splStep(sc,step){
  const i=NAV.findIndex(n=>n.screen==='splanSet'&&(n.params||{}).step===step);
  if(i>=0&&i<NAV.length-1){while(NAV.length-1>i+1)NAV.pop();navBack();return}
  go('splanSet',{sc,step});
}
function splDist(sc,km){splPut(sc,{km,race:''});haptic('tap');splStep(sc,'date')}
function splDistOwn(sc){const v=decNum((document.getElementById('sp_km')||{}).value);if(!(v>0))return;splPut(sc,{km:v,race:''});splStep(sc,'date')}
function splRace(sc,id){const x=calGet(id);if(!x)return;splPut(sc,{km:x.dist,date:x.date,race:id,name:x.name||''});haptic('tap');splStep(sc,'days')}
function splDateGo(sc){
  const v=(document.getElementById('sp_date')||{}).value; if(!calDay(v)||v<=today()){toast(t('splan.qDate'),{kind:'warn'});return}
  const D=splDraft(sc), x=D.race&&calGet(D.race);splPut(sc,x&&x.date!==v?{date:v,race:''}:{date:v});splStep(sc,'days');
}
/* On both screens with days: the hidden field holds them, and a change offers Save where there is one. */
function splDayTap(d,b){
  const el=document.getElementById('sp_days'), l=el.value?el.value.split(',').map(Number):[], i=l.indexOf(d);if(i>=0)l.splice(i,1);else l.push(d);
  el.value=l.sort((a,c)=>a-c).join(',');b.setAttribute('aria-pressed',String(i<0));haptic('tap');uiDirty(el);
  if(FORMNOW&&FORMNOW.root==='#splform')formDraftPut(FORMNOW.id,uiFormFields('#splform').f);
  const n=document.getElementById('sp_go');if(n)n.disabled=l.length<2;
}
function splPain(sc,v){splPut(sc,{pain:v});haptic('tap');if(v==='now')render();else splStep(sc,'size')}
function splSize(sc,k){splPut(sc,{size:k});haptic('tap');render()}
function splTake(sc,k,v){splPut(sc,k==='km'?{km:v,race:''}:{date:v,race:''});haptic('tap');render()}
const splDaysBox=(days,go)=>'<div class="spl-days" role="group" aria-label="'+esc(t('splan.daysT'))+'">'+[0,1,2,3,4,5,6].map(d=>'<button type="button" aria-label="'+esc(fmtDate(addDays('2026-01-05',d),{weekday:'long'}))+'" aria-pressed="'+(days.indexOf(d)>=0)+'" onclick="'+(go?go+'('+d+')':'splDayTap('+d+',this)')+'">'+esc(splWdN(d))+'</button>').join('')+'</div>';
function splDaysBody(sc,days){
  const legs=stpGym().legs;
  return'<p class="spl-p">'+esc(t('splan.daysSub'))+'</p>'+splDaysBox(days)+(legs.length?'<p class="spl-p">'+esc(t('splan.legDays',{days:splDaysTx(legs)}))+'</p>':'');
}
/* '1:55' and '1:55:30' are hours; nothing typed is no goal; anything else is -1. */
function splGoalSec(v){
  v=String(v||'').trim(); if(!v)return 0;const m=/^(\d{1,2})[:.](\d\d)(?::(\d\d))?$/.exec(v); if(!m||+m[2]>59||+(m[3]||0)>59)return-1;
  return +m[1]*3600+ +m[2]*60+ +(m[3]||0);
}
/* The race named in the first run: its distance and day, when it is ahead and not in the calendar yet. */
const SPL_EV={'5k':5,'10k':10,half:21.1,full:42.2};
function splEvent(sc,l){
  const e=(ST.profile||{}).event; if(sc!=='run'||!e||!SPL_EV[e.kind]||!calDay(e.date)||e.date<=today()||l.some(x=>x.date===e.date))return'';
  return uiRow({raw:true,pic:uiPic('target'),label:esc(splWhat(SPL_EV[e.kind])),sub:esc(splDate(e.date)+' · '+t('splan.fromYou')),chev:true,onclick:"splEv('"+sc+"')"});
}
function splEv(sc){const e=ST.profile.event;splPut(sc,{km:SPL_EV[e.kind],date:e.date,race:''});haptic('tap');splStep(sc,'days')}
/* What a distance asks for now, beside what the person has: the same least the plan itself is closed by. */
function splNeed(km,B){
  const G=stpGoal('run',km), far=splWhat(km)===splKm(km)?'':' · '+splKm(km);
  return esc((B.week<G.week?t('splan.needWeek',{w:splN(G.week),has:splN(B.week)}):B.long<G.long?t('splan.needLong',{l:splN(G.long),has:splN(B.long)}):t('splan.needOk',{w:splN(G.week)}))+far);
}
const splQ=D=>({km:D.km,date:D.date,days:D.days,pain:D.pain==='yes',race:D.race});
function viewSplanSet(q){
  const sc=splSc(q), b=sc==='bike'; if(!proHas('start'))return splShutView(sc);
  const stop=stpStop(sc); if(stop)return splEmpty(sc);
  let step=q&&SPL_STEPS.indexOf(q.step)>=0?q.step:'dist'; const D=splDraft(sc);
  /* the app opened again on a later question with no answers before it */
  if(step!=='dist'&&!(D.km>0))step='dist';else if(['days','pain','size'].indexOf(step)>=0&&!D.date)step='date';else if(step==='size'&&!D.pain)step='pain';
  let h='', body='', bar='', shown=[];
  if(step==='dist'){
    h=t(b?'splan.qDist_bike':'splan.progsT');shown=['km'];const B=stpBase(sc);
    const T=today(), l=calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sc&&x.date>T&&x.dist>0), std=stpGoals(sc).map(r=>r[0]), own=D.km&&std.indexOf(D.km)<0?D.km:'', ev=splEvent(sc,l);
    body=(l.length?uiList(l.map(x=>uiRow({raw:true,pic:uiPic('target'),label:x.name?'<span translate="no">'+esc(x.name)+'</span>':esc(splWhat(x.dist)),sub:esc((x.name?splWhat(x.dist)+', ':'')+splDate(x.date)),chev:true,onclick:"splRace('"+sc+"',"+calArg(x.id)+')'})),t('splan.inCal')):'')+(ev?uiList([ev]):'')+
      uiList(std.map(km=>uiRow({raw:true,label:esc(splWhat(km)),sub:b?splWhat(km)===splKm(km)?'':esc(splKm(km)):splNeed(km,B),end:D.km===km?icon('check',18):'',chev:true,onclick:"splDist('"+sc+"',"+km+')'})),b?'':t('splan.toStart'))+
      '<div class="card spl-own">'+uiField({id:'sp_km',label:t('splan.other'),mode:'decimal',value:own||''})+uiBtn(t('splan.next'),"splDistOwn('"+sc+"')")+'</div>';
  }else if(step==='date'){
    h=t('splan.qDate');shown=['date','name'];
    body='<div class="card spl-form"><label class="k-field"><span class="k-flabel">'+esc(t('splan.date'))+'</span><input type="date" id="sp_date" min="'+addDays(today(),1)+'" value="'+esc(D.date)+'"></label>'+uiField({id:'sp_name',label:t('splan.name'),value:D.name})+'</div>';
    bar=uiBtn(t('splan.next'),"splDateGo('"+sc+"')",'primary grow');
  }else if(step==='days'){
    h=t(b?'splan.qDays_bike':'splan.qDays_run');body=splDaysBody(sc,D.days);
    bar=uiBtn(t('splan.next'),"splStep('"+sc+"','pain')",'primary grow',' id="sp_go"'+(D.days.length<2?' disabled':''));
  }else if(step==='pain'){
    h=t(b?'splan.qPain_bike':'splan.qPain_run');
    const o=(v,k)=>uiRow({raw:true,label:esc(t(k)),end:D.pain===v?icon('check',18):'',onclick:"splPain('"+sc+"','"+v+"')"});
    body='<p class="spl-p">'+esc(t('splan.painSub'))+'</p>'+uiList([o('no','splan.no'),o('yes','splan.yes'),o('now','splan.hurts')])+(D.pain==='now'?splCard(t('splan.hurts'),t('splan.hurtsP')):'');
  }else{
    h=t('splan.qSize');shown=b?[]:['sec'];
    if(D.pain==='now')body=splCard(t('splan.hurts'),t('splan.hurtsP'));
    else{
      const S=stpSizes(Object.assign({sport:sc},splQ(D)));
      if(S.stop)body=splStopCard(sc,S.stop,S.nearer);
      else if(!S.list.some(r=>!r.shut)){const e=S.list[0].shut, day=e.code==='time'&&e.date;
        body=splCard(t('splan.xAllT'),(e.code==='days'?t('splan.sDays',{n:e.n}):t('splan.xAll'))+(day?' '+t('splan.xAllDate',{date:splDay(day)}):''),
          uiStack(day?uiBtn(t('splan.takeDate',{date:splDay(day)}),"splTake('"+sc+"','date','"+day+"')",'primary'):'',S.nearer?uiBtn(t('splan.takeKm',{what:splWhat(S.nearer)}),"splTake('"+sc+"','km',"+S.nearer+')',day?'':'primary'):'',uiBtn(t('splan.daysT'),"splStep('"+sc+"','days')")))}
      else{
        const open=k=>S.list.some(r=>r.size===k&&!r.shut), cur=open(D.size)?D.size:S.pick||S.list.find(r=>!r.shut).size;
        body='<div class="spl-sizes" role="radiogroup" aria-label="'+esc(h)+'">'+S.list.map(r=>splSizeCard(sc,r,cur,S.pick)).join('')+'</div>'+
          (b?'':'<div class="card spl-form">'+uiField({id:'sp_goal',label:t('splan.goalT'),value:D.sec,mode:'numeric',place:'1:55'}).replace('inputmode="numeric"','inputmode="none" data-pad="clock" maxlength="7"')+'<p class="spl-p">'+esc(t('splan.goalSub'))+'</p></div>')+
          (stpOn(sc)&&stpOn(sc).to>=today()?'<p class="spl-p">'+esc(t('splan.replaces'))+'</p>':'');
        bar=uiBtn(t('splan.make'),"splMake('"+sc+"','"+cur+"')",'primary grow');
      }
    }
  }
  return splWrap(sc,{title:t('splan.setT'),body:'<div id="splform" class="spl-set"><h2 class="spl-qh">'+esc(h)+'</h2>'+splHid(D,shown)+body+'</div>',bar});
}
const SPL_RISK=['splan.risk0','splan.risk1','splan.risk2'], SPL_SIZE={easy:'splan.easy',mid:'splan.mid',hard:'splan.hard'};
function splSizeCard(sc,r,cur,pick){
  const s=r.shut, why=!s?'':s.code==='level'?t('splan.sLevel'):s.code==='half'?t('splan.sHalf',{a:splN(s.week),b:splN(s.hasW)}):s.code==='young'?t('splan.sYoung'):s.code==='days'?t('splan.sDays',{n:s.n}):s.date?t('splan.sTime',{date:splDay(s.date)}):t('splan.sTimeNo');
  const in2='<span class="t"><b>'+esc(t(SPL_SIZE[r.size]))+'</b>'+(r.size===pick?'<em>'+esc(t('splan.sugg'))+'</em>':'')+(!s&&r.size===cur?icon('check',18):'')+'</span>'+
    (s?'<small>'+esc(why)+'</small>':'<small>'+esc(t('splan.sizeSub',{km:splN(r.b.top.week),l:splN(r.b.top.long)}))+'</small><small>'+esc(t(SPL_RISK[r.risk]))+'</small>');
  return s?'<div class="card spl-size shut" aria-disabled="true" role="radio" aria-checked="false">'+in2+'</div>':'<button type="button" class="card spl-size" role="radio" aria-checked="'+(r.size===cur)+'" onclick="splSize(\''+sc+"','"+r.size+'\')">'+in2+'</button>';
}
function splMake(sc,size){
  if(!proHas('start')){proOpen('start');return}
  splPut(sc,{});const D=splDraft(sc), sec=sc==='run'?splGoalSec(D.sec):0; if(sec<0){toast(t('splan.goalBad'),{kind:'warn'});return}
  const p=stpMake(Object.assign({sport:sc,size,sec:sec||null,name:D.name},splQ(D))); if(!p){render();return}
  uiFormDone(splId(sc));
  /* the questions leave the stack: Back from the plan is where it was opened from */
  while(NAV.length&&NAV[NAV.length-1].screen==='splanSet')NAV.pop();
  if(!NAV.length||NAV[NAV.length-1].screen!=='splan')NAV.push({screen:'splan',params:{sc}});else delete splTop().w;
  haptic('ok');render();window.scrollTo(0,0);toast(t('splan.madeT'),{kind:'ok'});
}

/* ---------- other days for the plan in force ---------- */
function viewSplanDays(q){
  const sc=splSc(q), p=stpOn(sc); if(!p||p.to<today())return splEmpty(sc);
  return splWrap(sc,{title:t('splan.daysT'),body:'<div id="splform" class="spl-set">'+uiHidden('sp_days',p.days.join(','))+splDaysBody(sc,p.days)+'<p class="spl-p">'+esc(t('splan.daysP2'))+'</p></div>',
    bar:uiBtn(t('splan.save'),"splDaysSave('"+sc+"')",'primary grow k-idle',' data-save id="sp_go"')});
}
function splDaysSave(sc){
  const p=stpOn(sc), l=(document.getElementById('sp_days').value||'').split(',').filter(Boolean).map(Number); if(!p||l.length<2)return;
  const a=stpAgain(p,{days:l}); if(!a){toast(t('splan.againNone'),{kind:'warn'});return}
  uiFormDone('splanDays:'+sc);prepRebuild(p.id,a.patch);haptic('ok');navBack();
  toast(t(a.b.ok?'splan.changed':'splan.againNo',{date:splDay(p.to)}),{kind:a.b.ok?'ok':'warn'});
}
/* ---------- the plan in force, set up ---------- */
/* The plan's own answers with the draft over them. 'auto' is the plan's own choice. A change is a draft until Save, and
   Save shows the coming weeks first. */
const splTuneId=p=>'splanTune:'+p.sports[0]+':'+p.id+'-'+p.rev;
const splTuneWas=p=>({st_days:p.days.join(','),st_long:p.longOn==null?'auto':String(p.longOn),st_fast:p.fast==null?'auto':String(p.fast),st_size:p.size,st_date:p.to,st_goal:p.goal.sec?splClock(p.goal.sec):''});
function splTuneNow(p){
  const w=splTuneWas(p), d=(formDraftOf(splTuneId(p))||{}).f, f=d?Object.assign({},w,{st_goal:''},d):w, days=String(f.st_days).split(',').filter(x=>/^[0-6]$/.test(x)).map(Number);
  const longOn=/^[0-6]$/.test(f.st_long)&&days.indexOf(+f.st_long)>=0?+f.st_long:null, fast=/^[0-2]$/.test(f.st_fast)?+f.st_fast:null, size=STP_SIZES.indexOf(f.st_size)>=0?f.st_size:p.size;
  return{days,goal:f.st_goal,date:calDay(f.st_date)?f.st_date:'',c:{days,longOn,fast,size}};
}
/* A choice goes into the draft with whatever is typed beside it; back to what the plan has, there is nothing to keep. */
function splTunePut(sc,o){
  const p=stpOn(sc); if(!p)return;
  const f=Object.assign({},(uiFormFields('#splform')||{}).f||(formDraftOf(splTuneId(p))||{}).f||splTuneWas(p),o), w=splTuneWas(p);
  if(Object.keys(w).every(k=>String(f[k]||'')===w[k]))uiFormDone(splTuneId(p));else formDraftPut(splTuneId(p),f);
  haptic('tap');closeSheet();render();
}
function splTuneDay(d){
  const sc=splSc(splTop()), p=stpOn(sc); if(!p)return;
  const l=splTuneNow(p).days, i=l.indexOf(d);if(i>=0){if(l.length<3){toast(t('splan.twoDays'),{kind:'warn'});return}l.splice(i,1)}else l.push(d);
  splTunePut(sc,{st_days:l.sort((a,b)=>a-b).join(',')});
}
const splWdLong=i=>{const s=fmtDate(addDays('2026-01-05',i),{weekday:'long'});return s.charAt(0).toUpperCase()+s.slice(1)};
/* What the plan does by itself, said beside "as the app suggests". */
const splAutoLong=(p,c)=>stpLongDay(c.days,stpGym().legs);
const splFastOf=weeks=>Math.max(0,...weeks.filter(w=>addDays(w.from,6)>=today()).map(w=>(w.slots||[]).filter(s=>s.k==='tempo'||s.k==='int').length));
const splFastTx=n=>n?t('splan.fastN',{n}):t('splan.fast0');
const splTuneDate=(p,N)=>N.date>today()&&N.date<=stpLast()?N.date:p.to;
function viewSplanTune(q){
  const sc=splSc(q), p=stpOn(sc), b=sc==='bike'; if(!p||p.to<today())return splEmpty(sc);
  const N=splTuneNow(p), W=splTuneWas(p), c=N.c, x=stpRace(p), a=stpAgain(p,Object.assign({},c,{date:splTuneDate(p,N)}));
  const hid=(k,v)=>uiHidden(k,W[k]).replace(' value="'+esc(W[k])+'"',' value="'+esc(v)+'"'), row=(l,s,v,go)=>uiRow({raw:true,cls:'wk-wrap',label:esc(t(l)),sub:s?esc(s):'',end:'<span class="k-value">'+esc(v)+'</span>',chev:true,onclick:go});
  const field=(l,h)=>'<label class="k-field spl-line"><span class="k-flabel">'+esc(t(l))+'</span>'+h+'</label>', weeks=a?a.patch.weeks:p.weeks;
  return splWrap(sc,{title:t('splan.tune'),body:'<div id="splform" class="spl-set">'+hid('st_days',c.days.join(','))+hid('st_long',c.longOn==null?'auto':String(c.longOn))+hid('st_fast',c.fast==null?'auto':String(c.fast))+hid('st_size',c.size)+
    '<div class="k-group"><div class="k-sec">'+esc(t(b?'splan.daysOf_bike':'splan.daysOf_run'))+'</div>'+splDaysBox(c.days,'splTuneDay')+'</div>'+
    uiList([row(b?'splan.longOn_bike':'splan.longOn_run',t('splan.longOnSub'),splWdLong(c.longOn==null?splAutoLong(p,c):c.longOn),"splTuneLong('"+sc+"')"),
      row('splan.fastT',t('splan.fastSub'),String(c.fast==null?splFastOf(weeks):Math.min(c.fast,stpFastMax(p.level,p.pain,c.days))),"splTuneFast('"+sc+"')"),
      b?'':row('splan.whereT',t('splan.whereSub'),t(spdPlace()==='treadmill'?'spd.tread':'spd.out'),'spdPlaceSheet()'),
      row('splan.sizeT',t('splan.upTo',{km:splN(Math.max(...weeks.map(stpKm)))}),t(SPL_SIZE[c.size]),"splTuneSize('"+sc+"')")].filter(Boolean),t('splan.progT'))+
    uiList([uiRow({raw:true,cls:'wk-wrap',label:esc(t('splan.distT')),sub:esc(t('splan.distSub')),end:'<span class="k-value">'+esc(splWhat(p.goal.km))+'</span>',chev:true,onclick:"splNew('"+sc+"')"}),
      x?field('splan.date','<input type="date" id="st_date" oninput="uiDirty(this)" onchange="uiDirty(this)" min="'+addDays(today(),1)+'" max="'+stpLast()+'" value="'+esc(W.st_date)+'">'):'',
      b?'':field('splan.wish','<input type="text" id="st_goal" oninput="uiDirty(this)" inputmode="none" data-pad="clock" maxlength="7" autocomplete="off" placeholder="1:55" value="'+esc(W.st_goal)+'">')].filter(Boolean),t('splan.race'))+
    '<p class="spl-p">'+esc(t('splan.tuneP'))+'</p></div>',
    bar:uiBtn(t('splan.save'),"splTuneSave('"+sc+"')",'primary grow k-idle',' data-save id="st_go"')});
}
/* A choice between a few, in a sheet: [[value, name, line, closed]], `cur` the one in force. */
function splPickSheet(sc,k,title,sub,l,cur){
  sheet('<h3>'+esc(title)+'</h3>'+(sub?'<p class="muted sm">'+esc(sub)+'</p>':'')+'<div role="radiogroup" aria-label="'+esc(title)+'">'+uiList(l.map(([v,name,line,shut])=>uiRow({raw:true,cls:'wk-wrap'+(shut?' spl-shut':''),label:esc(name),sub:line?esc(line):'',
    attr:'role="radio" aria-checked="'+(v===cur)+'"'+(shut?' aria-disabled="true"':''),end:v===cur?icon('check',18):'',onclick:shut?'':"splTunePut('"+sc+"',{"+k+":'"+v+"'})"})))+'</div>');
}
function splTuneLong(sc){
  const p=stpOn(sc); if(!p)return; const c=splTuneNow(p).c;
  splPickSheet(sc,'st_long',t(sc==='bike'?'splan.longOn_bike':'splan.longOn_run'),t('splan.longOnP'),[['auto',t('splan.auto'),splWdLong(splAutoLong(p,c))]].concat(c.days.map(d=>[String(d),splWdLong(d),stpLeg(d,stpGym().legs)?t('splan.nearLegs'):''])),c.longOn==null?'auto':String(c.longOn));
}
function splTuneFast(sc){
  const p=stpOn(sc); if(!p)return; const N=splTuneNow(p), c=N.c, max=stpFastMax(p.level,p.pain,c.days), a=stpAgain(p,Object.assign({},c,{fast:null,date:splTuneDate(p,N)}));
  splPickSheet(sc,'st_fast',t('splan.fastT'),t('splan.fastP'),[['auto',t('splan.auto'),splFastTx(splFastOf(a?a.patch.weeks:p.weeks))],['0',splFastTx(0),t('splan.fast0Sub')],['1',splFastTx(1),''],
    ['2',splFastTx(2),max<2?t(p.level==='new'?'splan.fastNew':p.pain?'splan.fastPain':'splan.fastDays'):t('splan.fast2Sub'),max<2]],c.fast==null?'auto':String(Math.min(c.fast,max)));
}
const splShutWhy=s=>s.code==='level'?t('splan.sLevel'):s.code==='half'?t('splan.sHalf',{a:splN(s.week),b:splN(s.hasW)}):s.code==='young'?t('splan.sYoung'):t('splan.againNone');
function splTuneSize(sc){
  const p=stpOn(sc); if(!p)return; const N=splTuneNow(p), date=splTuneDate(p,N);
  splPickSheet(sc,'st_size',t('splan.sizeT'),'',stpTune(p,Object.assign({},N.c,{date})).map(r=>[r.size,t(SPL_SIZE[r.size]),r.shut?splShutWhy(r.shut):t('splan.sizeSub',{km:splN(r.a.b.top.week),l:splN(r.a.b.top.long)})+(r.a.b.ok?'':'. '+t('splan.sizeNo',{date:splDay(date)})),!!r.shut]),N.c.size);
}
/* Save: the goal time alone is kept at once; what moves the weeks is shown before and after first. */
function splTuneAsk(sc){
  const p=stpOn(sc); if(!p)return null;
  uiFormKeep();const N=splTuneNow(p), sec=sc==='run'?splGoalSec(N.goal):0;
  if(sec<0){toast(t('splan.goalBad'),{kind:'warn'});return null}
  if(N.date<=today()){toast(t('splan.qDate'),{kind:'warn'});return null}
  if(N.date>stpLast()){toast(t('splan.dateFar',{date:splDay(stpLast())}),{kind:'warn'});return null}
  const was=splTuneNow(Object.assign({},p,{rev:-1})), moves=N.date!==p.to||JSON.stringify(was.c)!==JSON.stringify(N.c), a=moves?stpAgain(p,Object.assign({},N.c,{date:N.date})):null;
  if(moves&&!a){toast(t('splan.againNone'),{kind:'warn'});return null}
  return{p,a,moves,goal:sc==='run'?Object.assign({},p.goal,{sec:sec||null}):p.goal};
}
function splTuneSave(sc){
  const r=splTuneAsk(sc); if(!r)return;
  if(!r.moves){splTuneDo(sc);return}
  splCompare(r.p,r.a,t('splan.againT'),uiBtn(t('splan.apply'),"splTuneDo('"+sc+"')",'primary'),1);
}
function splTuneDo(sc){
  const r=splTuneAsk(sc);closeSheet(); if(!r)return; const p=r.p, x=stpRace(p);
  uiFormDone(splTuneId(p));
  if(r.a&&x&&x.date!==r.a.patch.to)calSet(x.id,{date:r.a.patch.to});
  prepRebuild(p.id,Object.assign({goal:r.goal},r.a?r.a.patch:{}));haptic('ok');navBack();toast(t('splan.changed'),{kind:'ok'});
}
/* Called after every draw (app.js): what is answered survives the page going to the background (ui/form-draft.js). */
function splanAfterRender(now){
  if((now!=='splanSet'&&now!=='splanDays'&&now!=='splanTune')||!document.getElementById('splform'))return;
  if(now==='splanTune'){
    const p=stpOn(splSc(splTop())), d=p&&formDraftOf(splTuneId(p)), g=document.getElementById('st_goal'); if(!p)return;
    /* a draft does not hold an empty field: a goal time taken out is one that is not in it */
    if(d&&g&&!d.f.st_goal)g.value='';
    uiFormDraft(splTuneId(p),'#splform');uiDirty(document.getElementById('st_days'));return;
  }
  const sc=splSc(splTop()), days=now==='splanDays';uiFormDraft(days?'splanDays:'+sc:splId(sc),'#splform');
  if(days){const v=document.getElementById('sp_days').value.split(',');document.querySelectorAll('.spl-days button').forEach((b,i)=>b.setAttribute('aria-pressed',String(v.indexOf(String(i))>=0)))}
}
if(typeof uiFormDef==='function'){
  uiFormDef('splan',{get title(){return t('splan.setT')},open:function(f,id){const sc=splSc({sc:String(id).split(':')[1]});go('splan',{sc});go('splanSet',{sc,step:!f.sp_km?'dist':!f.sp_date?'date':!f.sp_pain?'days':'size'})}});
  uiFormDef('splanTune',{get title(){return t('splan.tune')},open:function(f,id){const sc=splSc({sc:String(id).split(':')[1]});go('splan',{sc});go('splanTune',{sc})}});
  uiFormDef('splanDays',{get title(){return t('splan.daysT')},open:function(f,id){const sc=splSc({sc:String(id).split(':')[1]});go('splan',{sc});go('splanDays',{sc})}});
}
