/* OVERHUMAN — the plan to a start: running and cycling (Ivan, 25 Dec, of the picture out/p5-start.jpg)

     splanOpen(sc)   the one way in, 'run' or 'bike': the plan when there is one, else what a plan would start from
     splanRow(sc)    the row in Sport that calls it

   The screens it leads to (each can also come back by itself: the app opened again on it, an unfinished new plan):
     splan {sc}              the plan, or why there is none
     splanSet {sc, step}     a new plan, one question a screen: dist, date, days, pain, size. What is answered is a draft
     splanDays {sc}          other days for the plan in force
     splanWeeks {sc}         all its weeks, drawn by days and as a list
   The plan in force set up, and how a run felt, are ui/screen-start-set.js.

   Every number is domain/start-plan.js; here it is only drawn. The sport's colour marks the sport, never a verdict. */

const SPL_STEPS=['dist','trail','date','days','pain','size'];
const splSc=p=>p&&(p.sc==='bike'||p.sc==='swim')?p.sc:'run', splS=(sc,r,b,s)=>sc==='bike'?b:sc==='swim'?s:r;
const splTop=()=>{const n=NAV[NAV.length-1];return n?n.params||(n.params={}):{}};
/* Below Max (Ivan, 28 Dec: Pro is the gym and food, Max adds the other sports, and below it they stay usable with a
   limit): one plan at a time, of at most startWeeks weeks (worker/billing.js, 4). A plan already made is the person's and
   runs to its end, whatever its length: it opens, changes and asks as before. A new plan of the same sport replaces it.
   splRoom(sc, n): whether a new plan of `n` weeks (n left out: of any length that fits) may be made now. */
const splOtherOn=sc=>['run','bike','swim'].some(o=>{const p=o!==sc&&stpOn(o);return!!(p&&p.to>=today())});
const splWeeksMax=()=>{const n=proLimit('startWeeks');return n==null?Infinity:n};
function splRoom(sc,n){return proHas('start')||!splOtherOn(sc)&&(n==null||n<=splWeeksMax())}
const splShut=sc=>!splRoom(sc)&&!stpOn(sc);
const splShutView=sc=>splWrap(sc,{title:t('splan.title'),body:uiList([uiRow({label:esc(t('pro.whyStart')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('start')"})])});
function splanOpen(sc){if(splShut(splSc({sc}))){proOpen('start');return}go('splan',{sc:splSc({sc})})}

/* ---------- words and numbers ---------- */
const splN=v=>fmtNum(Math.round(v*10)/10), splKm=v=>v>0&&v<1?t('splan.m',{n:fmtNum(Math.round(v*1000))}):t('splan.km',{n:splN(v)});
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
  if(STP_SPORTS.indexOf(sc)<0)return'';
  const p=stpOn(sc);
  return uiRow({raw:true,pic:uiPic('target'),label:esc(t('splan.row')),sub:esc(p?t('splan.rowOn',{what:splPlanName(p),left:splLeft(p)}):t(splS(sc,'splan.rowRun','splan.rowBike','splan.rowSwim'))),chev:true,end:splShut(sc)?uiPro({in:true}):'',onclick:"splanOpen('"+sc+"')"});
}
/* What a workout is aimed at: the person's own pace, watts or pulse on that day, or plain words. */
function splAim(by,a,sp,date,bare){
  const sw=sp==='swim', r=stwAbs({m:by==='watt'?'power':by==='pulse'?'hr':sw?'css':'pace',lo:a[0],hi:a[1]},sp,date); if(!r)return'';
  const pc=v=>fmtDur(Math.round((sw?100:1000)/v));
  const v=r.unit==='m/s'?pc(r.hi)+'–'+pc(r.lo):'';return v?bare?v:t(sw?'splan.per100':'splan.perKm',{v}):t(r.unit==='W'?'splan.watt':'splan.bpm',{v:r.lo+'–'+r.hi});
}
const splLen=x=>x[4]==='m'?(x[1]>=1000?splKm(x[1]/1000):t('splan.m',{n:fmtNum(x[1])})):x[1]<60?t('splan.sec',{n:x[1]}):splHM(x[1]/60);
function splSub(p,s,date){
  if(s.f==='walk')return stfWalkSub(s);
  if(swfName(s))return swfSub(s,date);      // a swim's own sets (ui/swim-free.js)
  if(s.f==='down')return t('smore.downSub',{n:s.st[1][0]});
  if(s.up>0){const r=splSub(p,Object.assign({},s,{up:0}),date);return t('sfree.upSub',{up:fmtNum(s.up),rest:r})}
  const by=(p.by||{})[s.sp];
  if(s.b2b)return t('ultra.b2bSub');
  if(s.night)return t('ultra.night');
  if(s.k==='long'&&s.st&&s.st.length>1)return splFirmSub(p,s,date);
  if(s.k==='easy'||s.k==='long'||!s.st)return by&&by!=='min'&&s.st?splAim(by,[s.st[0][2],s.st[0][3]],s.sp,date):t('splan.feelEasy');
  if(bkpIs(s))return bkpSub(p,s,date);      // a ride's own kinds (ui/bike-plan.js)
  if(s.f==='hill'||s.f==='fart')return t(s.f==='hill'?'spown.hillSub':'spown.fartSub',{n:s.st[s.st.length-2][0]});
  const w=stpMain(s), n=Array.isArray(w[1])?w[0]:1, x=n>1?w[1][0]:w, len=splLen(x);
  if(x[2]==null)return t(s.k==='int'?'splan.feelInt':'splan.feelTempo',{len:n>1?t('splan.lenN',{n,len}):len});
  const aim=splAim(by,[x[2],x[3]],s.sp,date,1);return n>1?t('splan.parts',{n,len,aim}):t('splan.part',{len,aim});
}
const SPL_NAME={easy:['splan.easy_run','splan.easy_bike','splan.easy_swim'],long:['splan.long_run','splan.long_bike','splan.long_swim'],tempo:['splan.tempo_run','splan.tempo_bike','splan.tempo_swim'],int:['splan.int_run','splan.int_bike','splan.int_swim']};
const splName=(k,sp)=>t((SPL_NAME[k]||SPL_NAME.easy)[sp==='bike'?1:sp==='swim'?2:0]);
/* The same with hills, a fartlek and the race's pace told apart (ui/screen-start-set.js). */
/* An ultra's second long day and the long one that ends after dark say so (domain/ultra.js). */
const splSlotName=(s,sp)=>swfName(s)||(s.b2b?t('ultra.b2b'):sp!=='bike'&&s.k==='long'&&s.up>0&&!s.st?t('smore.longTrail'):SPL_FNAME[s.f]?splFName(s.f):splName(s.k,sp));
/* A workout as bars: width is time, height how hard. */
function splBars(l,hue,fit){
  const T=l.reduce((a,x)=>a+x[0],0); let x=0;
  return'<svg class="spl-g" viewBox="0 0 62 34" preserveAspectRatio="'+(fit?'none':'xMidYMid')+'" aria-hidden="true">'+l.map(([w,h])=>{const W=w/T*62, o='<rect x="'+x.toFixed(1)+'" y="'+(34-h)+'" width="'+Math.max(1.5,W-1.6).toFixed(1)+'" height="'+h+'" rx="'+Math.min(2.5,Math.max(1.5,W-1.6)/2).toFixed(1)+'" fill="'+hue+'" opacity="'+(h>24?1:h>14?.6:.35)+'"/>';x+=W;return o}).join('')+'</svg>';
}
function splProf(s){
  if(!s.st||s.st.length<2)return[[1,s.k==='long'?17:16]];
  if(bkpIs(s))return bkpProf(s);
  /* metres stand as long as they take: easy ones slower than fast ones */
  const sec=x=>x[4]==='m'?x[1]/(x[0]==='work'?1.25:1)*.36:x[1], out=[], sw=s.sp==='swim'&&s.f!=='learn', fast=s.k==='long'&&!sw?s.st[1]:stpMain(s), top=s.k==='long'?24:sw&&!s.hard?17:31;
  /* in a swim a drill, a kick and a pull stand lower than the set */
  const low=x=>sw&&(x[1][0][5]||{}).dr;
  s.st.forEach(x=>{if(Array.isArray(x[1]))for(let i=0;i<x[0];i++)x[1].forEach(y=>out.push([sec(y),y[0]!=='work'?9:low(x)?Math.min(top,16):top]));else out.push([sec(x),x===fast?top:13])});
  return out;
}

/* ---------- the plan ---------- */
/* The three figures: goal, now and the difference when a time is wanted and the person's own runs can say where they
   are; else what the plan goes from and to. */
function splTiles(p){
  if(p.goal.up>0)return stfTrailTiles(p);
  const km=p.goal.km, sec=p.goal.sec, now=sec?stpNow(km):null, pace=s=>t('splan.perKm',{v:fmtDur(s/km)});
  let l, note='';
  if(now){const d=now.sec-sec;l=[['splan.goal',splClock(sec),pace(sec)],['splan.now',t('splan.about',{v:splClock(now.sec)}),pace(now.sec)],
    ['splan.diff',t('splan.minN',{n:Math.max(1,Math.round(Math.abs(d)/60))}),d>0?t('splan.secKm',{n:Math.round(d/km)}):t('splan.under')]]}
  else{
    const max=(f)=>Math.max(0,...p.weeks.map(f));
    l=[sec?['splan.goal',splClock(sec),pace(sec)]:['splan.usual',splKm(p.base.week.v),t('splan.hintWeek')],['splan.top',splKm(max(stpKm)),t('splan.hintTop')],
      [splS(p.sports[0],'splan.far_run','splan.far_bike','splan.far_swim'),splKm(max(w=>Math.max(0,...(w.slots||[]).map(s=>s.km||0)))),t('splan.hintFar')]];
    if(sec)note='<p class="spl-note">'+esc(km>STP_RIEGEL.TOP?t('splan.noNowM'):t('splan.noNow',{km:splN(Math.ceil(km*STP_RIEGEL.PART*10)/10)}))+'</p>';
  }
  return'<div class="card spl-k3">'+l.map(([k,v,s])=>'<div><small>'+esc(t(k))+'</small><b>'+esc(v)+'</b><small>'+esc(s)+'</small></div>').join('')+'</div>'+note;
}
function splHero(p){
  const sp=p.sports[0], n=dayGap(today(),p.to), x=stpRace(p), name=x&&x.name||p.goal.name||'', w=n>=14, v=w?Math.round(n/7):n, trail=p.goal.up>0;
  const img=trail&&sp!=='bike'?sportBigSrc('trail')||sportBigSrc(sp):sportBigSrc(sp), when=name?t('splan.place',{date:esc(splDate(p.to)),name:'<span translate="no">'+esc(name)+'</span>'}):esc(splDate(p.to));
  if(stfIs(p,'base')){const k=Math.max(0,Math.ceil((n+1)/7));
    return'<div class="spl-hero"><img src="'+img+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(splPlanName(p))+'</h2><p>'+esc(t('sfree.heroSub',{days:t('spown.daysWk',{n:p.days.length})}))+'</p><b>'+k+'</b><p>'+esc(stmMode(p)?stmHero(p,k):t('sfree.baseHero',{n:k}).replace(/^\d+\s*/,''))+'</p></div>'}
  return'<div class="spl-hero"><img src="'+img+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(splPlanName(p))+'</h2><p>'+(trail?t('sfree.upIn',{date:when,up:fmtNum(p.goal.up)}):when)+'</p>'+
    (n>0?'<b>'+v+'</b><p>'+esc(t(w?'splan.weeks':'splan.days',{n:v}).replace(/^\d+\s*/,''))+'</p>':'<p class="spl-big">'+esc(t(n?'splan.past':'splan.today'))+'</p>')+'</div>';
}
const splNow=p=>stpWeekOf(p,today()), splCur=p=>{const w=+splTop().w;return w>=0&&w<p.weeks.length?w:splNow(p)};
/* The kilometres of a week as the plan has them, the start with the last one. */
const splWkKm=(p,i)=>stpKm(p.weeks[i])+(i===p.weeks.length-1&&stfRaced(p)?p.goal.km:0);
const splLong=(p,i)=>i===p.weeks.length-1&&stfRaced(p)?p.goal.km:Math.max(0,...(p.weeks[i].slots||[]).filter(s=>s.k==='long').map(s=>s.km));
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
    '<div class="spl-lg">'+key(1,sp!=='run'?splS(sp,'','splan.lgLong_bike','splan.lgLong_swim'):p.goal.up>0?'sfree.lgLong':'splan.lgLong_run')+key(.36,splS(sp,'splan.lgRest_run','splan.lgRest_bike','splan.lgRest_swim'))+(past.some(v=>v!=null)?'<span><i class="ln"></i>'+esc(t('splan.lgDone'))+'</span>':'')+'</div></div>';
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
    return{date:r.date,html:splRow({date:r.date,pic:splBars(splProf(s),'var(--sport)'),name:x&&own&&x.kind!==s.k?splName(x.kind,sp):splSlotName(s,sp),sub:st==='skipped'?t('splan.skipped'):splSub(p,s,r.date),v:spdKmOf(km,sp),v2:splHM(min),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})}});
  if(last&&stfRaced(p)){const x=stpRace(p);rows.push({date:p.to,html:splRow({date:p.to,pic:splBars([[1,31]],'var(--sport)'),name:t('splan.race'),sub:splWhat(p.goal.km),v:splKm(p.goal.km),v2:p.goal.sec?splClock(p.goal.sec):'',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})})}
  const all=rows.concat(splGym(w),rsRows(p,i)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0), min=(w.slots||[]).reduce((a,s)=>a+s.min,0), hard=[...new Set((w.slots||[]).filter(s=>s.leg&&(s.hard||WKO_ON.why&&s.k==='long')).map(s=>s.d))];
  return'<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(t('splan.week',{n:w.w,phase:splPhase(w)}))+'</h3><span>'+esc(last&&stfRaced(p)?splKm(splWkKm(p,i)):t('splan.sum',{km:splKm(stpKm(w)),time:splHM(min)}))+'</span></div>'+
    (all.map(r=>r.html).join('')||'<p class="spl-p">'+esc(t('splan.noDays'))+'</p>')+(hard.length?'<p class="spl-p">'+esc(t(WKO_ON.why?'splan.legsLong':'splan.legs',{days:splDaysTx(hard)}))+'</p>':'')+'</div>';
}
function splLoad(p){
  const s=stpSplit(p.weeks), T=s.easy+s.tempo+s.int; if(!T)return'';
  const te=Math.round(s.tempo/T*100), it=Math.round(s.int/T*100), l=[[100-te-it,'splan.lEasy',.36],[te,'splan.lTempo',.68],[it,'splan.lInt',1]].filter(x=>x[0]>0);
  return'<div class="card"><div class="spl-hd"><h3>'+esc(t('splan.load'))+'</h3><span>'+esc(t('splan.whole'))+'</span></div><div class="spl-bar" aria-hidden="true">'+l.map(x=>'<i style="flex:'+x[0]+';opacity:'+x[2]+'"></i>').join('')+'</div>'+
    '<div class="spl-lg wide">'+l.map(x=>'<span><b>'+x[0]+'%</b> '+esc(t(x[1]))+'</span>').join('')+'</div></div>';
}
function splMade(p){
  const b=p.sports[0]==='bike', r=(k,v)=>'<div class="spl-f"><span>'+esc(t(k))+'</span><b>'+esc(v)+'</b></div>';
  return'<div class="card spl-md"><h3>'+esc(t('splan.made'))+'</h3>'+r(splS(p.sports[0],'splan.up_run','splan.up_bike','splan.up_swim'),Math.round((STP_LONG.UP-1)*100)+'%')+r('splan.light',t('splan.each'))+r(splS(p.sports[0],'splan.from_run','splan.from_bike','splan.from_swim'),splKm(p.base.long.v))+'</div>';
}
/* What changed on the way: said on top of the plan with its one way on. */
function splAskCard(p){
  const a=stpAsk(p), sc=p.sports[0]; if(!a)return'';
  const c=(h,s,b)=>'<div class="card spl-ask" role="status"><h3>'+esc(h)+'</h3><p>'+esc(s)+'</p>'+b+'</div>', again=uiBtn(t('splan.recount'),"splAgain('"+sc+"')",'primary');
  if(a.k==='body'){
    const s=a.stop;
    return s.code==='mark'?'<div class="card spl-ask"><p>'+esc(t('splan.bodyMark',{area:tr(s.area)}))+'</p></div>':s.code==='ill'&&s.open?c(t('splan.bodyIllT'),t('wko.illOpen',{date:splDay(s.date)})+(s.long?' '+t('wko.illLong',{n:dayGap(s.date,today())}):''),uiBtn(t('ill.better'),'illBetter()','primary')):s.code==='ill'?c(t('splan.bodyIllT'),t('splan.bodyIll',{date:splDay(s.until)}),uiBtn(t('splan.leaveOut'),"calPauseSheet("+(dayGap(today(),s.until)>3?7:3)+",'skip')",'primary')):
      c(t('splan.bodyPregT'),t('splan.bodyPreg'),uiBtn(t('splan.stop'),"splStop('"+sc+"')",'primary'));
  }
  if(['tired','missed','more'].indexOf(a.k)>=0)return splDayAsk(p,a);
  /* the week as a whole (ui/week-ask.js) */
  if(WKA_KINDS.indexOf(a.k)>=0)return wkaCard(p,a);
  if(WKO_ON.why&&a.k==='less'&&a.away)return c(t('wko.awayT'),t('wko.away',{n:a.away}),'<div class="spl-two">'+uiBtn(t('splan.leave'),"splLeave('"+sc+"')")+again+'</div>');
  if(a.k==='race')return c(t('season.askT'),t(a.prio==='gone'?'season.askGone':'season.ask',{date:splDay(a.date),what:splWhat(a.km),how:seaHowWord(a.prio==='gone'?'second':a.prio).toLowerCase()}),'<div class="spl-two">'+uiBtn(t('splan.leave'),"splLeave('"+sc+"')")+again+'</div>');
  return a.k==='gone'?c(t('splan.goneT'),t('splan.gone'),'<div class="spl-two">'+uiBtn(t('splan.stop'),"splStop('"+sc+"')")+uiBtn(t('splan.bringBack'),"splBack('"+sc+"')",'primary')+'</div>'):
    a.k==='moved'?c(t('splan.movedT'),t('splan.moved',{date:splDay(a.date)}),again):a.k==='over'?c(t('splan.overT'),t('splan.over',{km:splN(a.km),max:splN(a.max)}),again):
    c(t('splan.lessT'),t('splan.less',{done:splN(a.done),plan:splN(a.plan)}),'<div class="spl-two">'+uiBtn(t('splan.leave'),"splLeave('"+sc+"')")+again+'</div>');
}
/* One day of the plan (domain/start-adapt.js): why, the week with the one that moves, and the ways on. */
const splSign=(s,sc)=>s.k==='sleep'?t('sadapt.sSleep',{v:splHM(s.v),u:splHM(s.usual)}):s.k==='hrv'?t('sadapt.sHrv',{v:fmtNum(s.v),u:fmtNum(s.usual)}):s.k==='load'?t('sadapt.sLoad',{n:s.days,of:s.of}):
  s.k==='sore'?t(sc==='swim'?'sadapt.sSore_swim':'sadapt.sSore'):s.k==='feel'?t('sadapt.sFeel',{n:s.n}):s.k==='ill'?t('sadapt.sIll'):s.k==='back'?t('sadapt.sBack',{date:splDay(s.date)}):s.k==='pulse'||s.k==='legs'?wkaSign(s):t('sadapt.sMark',{area:tr(s.area)});
/* The week of the offer, seven equal days: each workout a bar in its sport's colour, as in the plan; one that leaves stays pale on
   its old day, and an arrow goes to the new one. */
function splMoveWeek(p,a){
  const l=staStrip(p,a), at=d=>l.findIndex(x=>x.date===d)+1, both=a.k==='tired'&&a.first==='swap'&&a.swap, from=a.k==='missed'?a.from:a.x.date, to=a.k==='missed'?a.to:both?a.swap.date:null, name=o=>o.slot?splSlotName(o.slot,o.sport):o.sport==='gym'?t('splan.gym'):smoName(o.sport);
  /* one bar a workout, as high as it is hard: seven days leave no room for its parts */
  const high=o=>!o.slot?o.hard?34:20:staFast({kind:o.slot.k})?34:o.slot.k==='long'?23:15;
  const bar=o=>'<span class="'+(o.to==='gone'?'gone':'')+'"'+sportAttr(o.sport)+'>'+splBars([[1,high(o)]],'var(--sport)',1)+'</span>';
  /* what comes to a day stands before the pale one it takes the place of; anything else that day beside them */
  const cell=x=>{const own=x.l.filter(o=>o.slot).sort((m,k)=>(k.to==='gone')-(m.to==='gone')), rest=x.l.filter(o=>!o.slot);return'<div'+(x.date===today()?' class="now"':'')+'><b>'+esc(calWd(x.date))+'</b><i>'+(own.length?'<em>'+own.map(bar).join('')+'</em>':'')+rest.map(o=>'<em>'+bar(o)+'</em>').join('')+'</i></div>'};
  const say=l.filter(x=>x.l.length).map(x=>t('sadapt.onDay',{day:fmtDate(x.date,{weekday:'long'}),names:x.l.map(o=>o.to?t(o.to==='gone'?'sadapt.gone':'sadapt.here',{name:name(o)}):name(o)).join(', ')})).join(' ');
  const sp=[...new Set([p.sports[0]].concat(...l.map(x=>x.l.map(o=>o.sport))))], n=to?at(to)-at(from)+1:0;
  return'<div class="spm" role="img" aria-label="'+esc(t('sadapt.week',{days:say}))+'"><div class="spm-d">'+l.map(cell).join('')+(n>1?'<u style="grid-column:'+at(from)+'/span '+n+';--n:'+n+'"'+(both?' class="two"':'')+'></u>':'')+'</div>'+
    (sp.length>1?'<div class="spl-lg">'+sp.map(k=>'<span'+sportAttr(k)+'><i></i>'+esc(k==='gym'?t('splan.gym'):smoName(k))+'</span>').join('')+'</div>':'')+'</div>';
}
function splDayAsk(p,a){
  const sc=p.sports[0], b=(k,go,cls,o)=>uiBtn(t(k,o),"splDayDo('"+sc+"','"+go+"')",cls), what=x=>spdOf(p,x).name+', '+spdKmOf(x.dist||0,sc);
  const card=(h,say,mid,btn)=>'<div class="card spl-ask" id="spl_day" role="status"><h3>'+esc(h)+'</h3>'+say.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')+mid+'<div class="spl-two">'+btn.join('')+'</div></div>';
  if(a.k==='more'){
    const top=Math.max(a.done,a.plan), row=(k,v,o)=>'<div class="spw-pr"><div class="spw-l"><span>'+esc(t(k,{w:a.w}))+'</span><b>'+esc(spdKmOf(v,sc))+'</b></div><div class="spw-m"><i style="width:'+Math.round(v/top*100)+'%;opacity:'+o+'"></i></div></div>';
    return card(t('sadapt.moreT'),[t('sadapt.more')],'<div class="spm-m">'+row('sadapt.moreDone',a.done,1)+row('sadapt.morePlan',a.plan,.45)+'</div>',[b('sadapt.ok','leave','primary')]);
  }
  if(a.k==='missed'){
    const all=1+a.others.length, h=all>1?t('sadapt.missN',{n:all}):t('sadapt.missT'), out=b(all>1?'sadapt.outN':'sadapt.out','out',a.to?'':'primary');
    return a.to?card(h,[t(({gym:'sadapt.missGym',after:'sadapt.missAfter'})[a.at]||'sadapt.miss',{name:what(a.x),day:calWd(a.to)})+(all>1?' '+t('sadapt.missRest'):'')],splMoveWeek(p,a),[out,b('sadapt.move','move','primary')]):
      card(h,[t('sadapt.missNo',{name:spdOf(p,a.x).name,day:calWd(a.from)})],splMoveWeek(p,a),[out]);
  }
  const s=a.swap, day=s&&calWd(s.date), swap=a.first==='swap', easyB=b(a.short?'wko.short':'sadapt.easy','easy',swap?'':'primary'), sw=s&&b('sadapt.swap','swap',swap?'primary':'',{day});
  return card(t('sadapt.tiredT'),[a.signs.map(s=>splSign(s,sc)).join(' '),s?t(({gym:'sadapt.swapGym',after:'sadapt.swapAfter'})[s.at]||'sadapt.swapP',{day}):a.short?t('wko.shortP',{km:spdKmOf(a.easy.km,sc)}):t('sadapt.easyP')],splMoveWeek(p,a),(s?swap?[sw,easyB]:[easyB,sw]:[easyB]).concat(b('sadapt.asPlan','leave','ghost')));
}
/* The answer to the question that stands now; one that is gone, by a sync or another day, does nothing. */
function splDayDo(sc,v){
  const p=stpOn(sc), a=p&&stpAsk(p); if(!a||['tired','missed','more'].indexOf(a.k)<0)return render();
  if(v==='leave'){staLeave(a,p);haptic('tap');render();return}
  const day=v==='swap'?a.swap&&a.swap.date:a.to, u=({move:staMove,out:staOut,easy:staEasy,swap:staSwap})[v](p,a); if(!u)return render();
  haptic('ok');render();
  toast(t(({move:'sadapt.moved',out:'sadapt.outDone',easy:a.short?'wko.shortDone':'sadapt.easyDone',swap:'sadapt.swapDone'})[v],{day:day?calWd(day):''}),{kind:'ok',action:{label:t('cal.undo'),fn(){staUndo(u);render()}}});
}
const splWrap=(sc,o)=>'<div class="spl"'+sportAttr(sc)+'>'+uiScreen(Object.assign({compact:true},o))+'</div>';
function viewSplan(q){
  const sc=splSc(q), p=stpOn(sc); if(!p)return splEmpty(sc);
  if(stfIs(p,'c25k'))return viewStfC25k(p);
  const more=stfIs(p,'base')&&dayGap(today(),p.to)<7;
  return splWrap(sc,{title:t('splan.title'),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('splan.more'))+'" onclick="splMore(\''+sc+'\')">'+icon('more',20)+'</button>',
    body:splHero(p)+mspPart(p)+splAskCard(p)+rsCard(p)+wkaOthers(p)+swfStrokes(p)+splTiles(p)+splChart(p)+splWeek(p)+splSeasonRow(p)+splUltraRow(p)+splLoad(p)+splMade(p),bar:more?uiBtn(stmMoreT(p),"stfMoreDo('"+sc+"')",'primary grow'):p.to<today()?uiBtn(t('splan.fresh'),"splNew('"+sc+"')",'primary grow'):''});
}
/* The season: every start of the sport and how each is run (ui/screen-season.js). Not for a plan with no start. */
function splSeasonRow(p){
  if(stfIs(p,'base')||p.sports[0]==='swim'||p.to<today())return'';
  const sc=p.sports[0], n=seaList(sc).length;
  return uiList([uiRow({label:esc(t('season.row')),value:esc(t('season.rowN',{n})),chev:true,onclick:"go('splanSeason',{sc:'"+sc+"'})"})]);
}
/* No plan: what one would start from, or why there can be none. */
function splEmpty(sc){
  if(splShut(sc))return splShutView(sc);
  const B=stpBase(sc), stop=stpStop(sc), b=sc==='bike', f=(k,v)=>'<div class="spl-f"><span>'+esc(t(k))+'</span><b>'+esc(v)+'</b></div>';
  return splWrap(sc,{title:t('splan.title'),body:'<div class="spl-hero mt"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(t('splan.emptyT'))+'</h2></div>'+
    (stop?splStopCard(sc,stop)+(stop.code==='few'?'<div class="k-stack">'+uiBtn(t('sfree.fewGo'),"stfFew('"+sc+"')",'primary')+'</div>':''):'<div class="card spl-md"><p class="spl-p">'+esc(t(splS(sc,'splan.empty_run','splan.empty_bike','splan.empty_swim')))+'</p>'+f('splan.factWeek',splKm(B.week))+f(splS(sc,'splan.factLong_run','splan.factLong_bike','splan.factLong_swim'),splKm(B.long))+f('splan.factHeld',String(B.held))+'</div>'),
    bar:stop?'':uiBtn(t('splan.begin'),"splNew('"+sc+"')",'primary grow')});
}
const splCard=(h,s,b)=>'<div class="card spl-ask"><h3>'+esc(h)+'</h3><p>'+esc(s)+'</p>'+(b||'')+'</div>';
const stpGoalKmOf=sc=>splDraft(sc).km;
function splStopCard(sc,s,nearer){
  const d=splDay, near=nearer?uiBtn(t('splan.takeKm',{what:splWhat(nearer)}),"splTake('"+sc+"','km',"+nearer+')','primary'):'', dist=uiBtn(t('splan.otherDist'),"splStep('"+sc+"','dist')"), when=v=>uiBtn(t('splan.takeDate',{date:d(v)}),"splTake('"+sc+"','date','"+v+"')",near?'':'primary');
  const two=l=>'<div class="k-stack">'+l.filter(Boolean).join('')+'</div>';
  if(s.code==='few')return splCard(t('splan.xFewT'),t('splan.xFew',{n:s.n,need:s.need}));
  if(s.code==='mark')return splCard(t('splan.xMarkT'),t('splan.xMark',{area:tr(s.area)}));
  if(s.code==='preg')return splCard(t('splan.xPregT'),t('splan.xPreg'));
  if(s.code==='ill')return splCard(t('splan.xIllT'),s.open?t('wko.xIllOpen',{date:d(s.date)}):t('splan.xIll',{date:d(s.date),until:d(s.until)}));
  if(s.code==='age')return splCard(t('splan.xAgeT'),t('splan.xAge',{km:s.km}),two([dist]));
  if(s.code==='minor')return splCard(t('splan.xMinorT'),t('splan.xMinor',{km:s.km}),two([near,dist]));
  if(s.code==='far')return splCard(t('splan.xFarT'),t('splan.xFar',{km:splN(s.km)}),two([near,dist]));
  if(s.code==='near')return splCard(t('splan.xNearT'),t('splan.xNear',{date:d(s.date)}),two([near,when(s.date)]));
  if(s.code==='ultra'){const g=s.need, h=s.has, what=splWhat(stpGoalKmOf(sc)), k=sc==='bike'?'ultra.gateBike':g.h?'ultra.gateRunH':'ultra.gateRun';
    return splCard(t('ultra.gateT'),(s.level?t('ultra.gateNew'):t(k,{what,long:splN(g.long),h:g.h,m:s.tier===2?18:12,has:splN(h.long),week:splN(g.week),hasW:splN(h.week)}))+' '+t('ultra.gateWhy'),two([near,dist]))}
  if(s.code==='near'&&s.ultra)return splCard(t('splan.xNearT'),t('splan.xNear',{date:d(s.date)})+' '+t('ultra.nearUltra',{n:ultraWeeks(ultraOf({sport:sc,km:stpGoalKmOf(sc),hours:splDraft(sc).hours}))||12}),two([near,when(s.date)]));
  if(s.code==='early')return splCard(t('splan.xEarlyT'),t('splan.xEarly',{date:d(s.date)}),two([uiBtn(t('splan.otherDate'),"splStep('"+sc+"','date')")]));
  return splCard(t('splan.xLeastT'),t('splan.xLeast',{w:splN(s.week),l:splN(s.long),hw:splN(s.hasW),hl:splN(s.hasL)}),two([near,dist]));
}

/* ---------- the menu and what it does ---------- */
function splMore(sc){
  const p=stpOn(sc); if(!p)return;const on=p.to>=today();
  if(stfIs(p,'c25k')){sheet('<h3>'+esc(t('splan.title'))+'</h3>'+uiStack(on&&today()>=p.from?uiBtn(t('sfree.again'),"stfAgainDo('"+sc+"')"):'',on?uiBtn(t('splan.daysT'),"splGo('splanDays','"+sc+"')"):'',
    uiBtn(t('splan.fresh'),"splNew('"+sc+"')"),uiBtn(t('splan.stop'),"splStop('"+sc+"')",'ghost')));return}
  sheet('<h3>'+esc(t('splan.title'))+'</h3>'+uiStack(on?uiBtn(t('splan.tune'),"splGo('splanTune','"+sc+"')"):'',uiBtn(t('splan.all'),"closeSheet();go('splanWeeks',{sc:'"+sc+"'})"),on?uiBtn(t('splan.recount'),"splAgain('"+sc+"')"):'',on?uiBtn(t('splan.daysT'),"splGo('splanDays','"+sc+"')"):'',
    stfIs(p,'base')?uiBtn(stmMoreT(p),"stfMoreDo('"+sc+"')"):'',uiBtn(t('splan.how'),"splHow('"+sc+"')"),uiBtn(t('splan.fresh'),"splNew('"+sc+"')"),uiBtn(t('splan.stop'),"splStop('"+sc+"')",'ghost')));
}
function splGo(s,sc){closeSheet();go(s,{sc})}
function splHow(sc){
  const p=stpOn(sc), U=STP_UP[p?p.size:'mid'], now=p&&p.goal.sec?stpNow(p.goal.km):null;
  sheet('<h3>'+esc(t('splan.how'))+'</h3>'+[t('splan.how1'),t('splan.how2'),t('splan.how3',{p:Math.round(U.by*100),km:fmtNum(U[sc])}),t('splan.how4'),t('splan.how5'),t('sadapt.how'),now?t('splan.how6',{km:splN(now.km),date:splDay(now.date)}):'',t('splan.how7')].filter(Boolean).map(s=>'<p class="anp">'+esc(s)+'</p>').join(''));
}
function splStop(sc){
  const p=stpOn(sc); if(!p)return;
  confirmSheet(t('splan.stopQ'),t('splan.stopP'),t('splan.stop'),function(){const q=prepStop(p.id);render();toast(t('splan.stopped'),WKO_ON.stop?{kind:'ok',action:{label:t('cal.undo'),fn(){prepBack(p.id,q&&q.hand);render()}}}:{kind:'ok'})});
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
    return'<div class="spl-f"><span>'+esc(t('splan.weekN',{n:w.w}))+'<small>'+esc(same(o,w,far)?t('splan.longSame',{v:splN(far(w))}):t('splan.longWas',{a:o?splN(far(o)):'0',b:splN(far(w))}))+(days?'<br>'+w.slots.map(s=>esc(t('splan.dayName',{day:splWdN(s.d),name:splSlotName(s,p.sports[0])}))).join('<br>'):'')+'</small></span><b>'+esc(same(o,w,stpKm)?splKm(stpKm(w)):t('splan.wasNow',{a:o?splN(stpKm(o)):'0',b:splN(stpKm(w))}))+'</b></div>'}).join('');
  sheet('<h3>'+esc(title)+'</h3><p class="anp">'+esc(t('splan.againP'))+'</p><div class="spl-md">'+l+'</div>'+(a.b.ok?'':'<p class="anp">'+esc(t('splan.againNo',{date:splDay(a.patch.to)}))+'</p>')+uiStack(btn));
}
function splApply(sc){
  const p=stpOn(sc), a=p&&splPatch(p);closeSheet(); if(!a)return;
  delete splTop().w;prepRebuild(p.id,a.patch);if(p.multi)mspRelay(p.id);haptic('ok');render();toast(t('splan.changed'),{kind:'ok'});
}
function viewSplanWeeks(q){
  const sc=splSc(q), p=stpOn(sc); if(!p)return splEmpty(sc);
  const T=today(), now=splNow(p);
  return splWrap(sc,{title:t('spown.whole'),body:splWhole(p)+(sc==='bike'?bkfPlanWeeks(p):sc==='swim'?swfPlanWeeks(p):stmTimeUp(p)+uiList(p.weeks.map((w,i)=>{const end=addDays(w.from,6), km=stpKm(w), far=splLong(p,i)||Math.max(0,...(w.slots||[]).map(s=>s.km));
    return uiRow({raw:true,cls:'zn-row'+(i===now&&T>=w.from?' spl-on':''),label:esc(t('splan.week',{n:w.w,phase:splPhase(w)})),sub:esc(t('splan.dates',{a:calDate(w.from),b:calDate(end)}))+'<br>'+esc(end<T?t('splan.allDone',{done:splN(stpDone(sc,w.from,end)),km:splN(km)}):t('splan.allSub',{km:splN(splWkKm(p,i)),l:splKm(far)})),chev:true,onclick:"splShow("+i+')'})})))});
}
function splShow(i){navBack();splTop().w=i;render()}

/* ---------- a new plan, a question a screen ---------- */
const splId=sc=>'splan:'+sc;
/* What is answered so far: the draft over what can be known. A start already in the calendar, or the one named in the
   first run, is offered on the first question, never taken by itself. */
function splDraft(sc){
  const f=Object.assign({},(formDraftOf(splId(sc))||{}).f), num=v=>decNum(v)||0, days=String(f.sp_days||'').split(',').filter(x=>/^[0-6]$/.test(x)).map(Number);
  return{f,km:num(f.sp_km),date:calDay(f.sp_date)?f.sp_date:'',name:f.sp_name||'',days:f.sp_days?days:splUsual(sc),pain:f.sp_pain||'',race:f.sp_race||'',sec:f.sp_goal||'',size:f.sp_size||'',longOn:/^[0-6]$/.test(f.sp_long||'')&&days.indexOf(+f.sp_long)>=0?+f.sp_long:null,
    free:STF_FREE.indexOf(f.sp_free)>=0?f.sp_free:'',mode:f.sp_free==='base'&&STM_MODES.indexOf(f.sp_mode)>=0?f.sp_mode:'',amt:swfIs(f.sp_mode)?f.sp_amt||'':stmAmt(f.sp_amt),tech:f.sp_tech||'',sty:f.sp_sty||'',fk:f.sp_fk||'',ground:stmGround(f.sp_ground)||'hills',where:sc==='swim'?f.sp_where||'':bkfWhere(f.sp_where),up:num(f.sp_up),n:clamp(Math.round(num(f.sp_n))||1,1,7),hours:num(f.sp_h)};
}
/* The weekdays used most in the last weeks, two to four of them. */
function splUsual(sc){
  const n=[0,0,0,0,0,0,0], l=stpActs(sc,addDays(today(),-41),today());l.forEach(a=>n[wdOf(a.date)]++);
  const k=clamp(Math.round(new Set(l.map(a=>a.date)).size/6),2,4), d=[0,1,2,3,4,5,6].sort((a,b)=>n[b]-n[a]||[6,2,4,1,3,5,0].indexOf(a)-[6,2,4,1,3,5,0].indexOf(b)).slice(0,k);
  return d.sort((a,b)=>a-b);
}
const SPL_F={km:'sp_km',date:'sp_date',name:'sp_name',days:'sp_days',pain:'sp_pain',race:'sp_race',sec:'sp_goal',size:'sp_size',longOn:'sp_long',free:'sp_free',up:'sp_up',n:'sp_n',hours:'sp_h',mode:'sp_mode',amt:'sp_amt',fk:'sp_fk',ground:'sp_ground',where:'sp_where',tech:'sp_tech',sty:'sp_sty'};
/* An answer goes into the draft at once, with whatever is typed beside it. */
function splPut(sc,o){
  const f=Object.assign({},(formDraftOf(splId(sc))||{}).f,(uiFormFields('#splform')||{}).f);
  Object.keys(o).forEach(k=>{f[SPL_F[k]]=String(o[k])});formDraftPut(splId(sc),f);
}
/* On screen the fields not asked now are hidden ones, so that the draft holds them all. */
const splHid=(D,shown)=>Object.keys(SPL_F).filter(k=>shown.indexOf(k)<0).map(k=>uiHidden(SPL_F[k],k==='days'?D.days.join(','):k==='km'?D.km||'':D[k])).join('');
const splNew=sc=>{closeSheet();if(!splRoom(sc)){proOpen('start');return}go('splanSet',{sc,step:'dist'})};
/* To a question: back to it where it is open below, else on top. */
function splStep(sc,step){
  const i=NAV.findIndex(n=>n.screen==='splanSet'&&(n.params||{}).step===step);
  if(i>=0&&i<NAV.length-1){while(NAV.length-1>i+1)NAV.pop();navBack();return}
  go('splanSet',{sc,step});
}
function splDist(sc,km){splPut(sc,{km,race:'',free:'',up:''});haptic('tap');splStep(sc,'date')}
function splDistOwn(sc){const v=decNum((document.getElementById('sp_km')||{}).value);if(!(v>0))return;splPut(sc,{km:v,race:'',free:'',up:''});splStep(sc,'date')}
function splRace(sc,id){const x=calGet(id);if(!x)return;splPut(sc,{km:x.dist,date:x.date,race:id,name:x.name||'',free:'',up:''});haptic('tap');splStep(sc,'days')}
/* An ultra (over a marathon, a ride over 200 km): how many days, and a ride by its hours (domain/ultra.js). */
const splUltraAsks=(sc,D)=>sc!=='swim'&&!D.free&&D.km>(sc==='bike'?ULTRA.BIKE_KM:ULTRA.RUN_KM);
function splUltraAsk(sc,D){
  if(!splUltraAsks(sc,D))return'';
  const n=D.n||1, chip=k=>'<button type="button" role="radio" aria-checked="'+(n===k)+'" aria-label="'+esc(t('ultra.daysN',{n:k}))+'" onclick="splUltraN(\''+sc+'\','+k+')">'+k+'</button>';
  return'<h2 class="spl-qh">'+esc(t('ultra.daysQ'))+'</h2><div class="ul-n" role="radiogroup" aria-label="'+esc(t('ultra.daysQ'))+'">'+[1,2,3,4,5].map(chip).join('')+'</div>'+uiHidden('sp_n',String(n))+
    '<p class="spl-p">'+esc(t('ultra.daysSub'))+'</p>'+
    (sc==='bike'?'<div class="card spl-form">'+uiField({id:'sp_h',label:t('ultra.hoursF'),mode:'decimal',value:D.hours||''})+'<p class="spl-p">'+esc(t('ultra.hoursSub'))+'</p></div>':uiHidden('sp_h',''));
}
function splUltraN(sc,n){splPut(sc,{n});haptic('tap');render()}
function splDateGo(sc){
  const v=(document.getElementById('sp_date')||{}).value; if(!calDay(v)||v<=today()){toast(t('splan.qDate'),{kind:'warn'});return}
  const hv=decNum((document.getElementById('sp_h')||{}).value||'');
  if(hv&&!(hv>=ULTRA.H&&hv<=72)){toast(t('ultra.hoursBad'),{kind:'warn'});return}
  const D=splDraft(sc), x=D.race&&calGet(D.race);splPut(sc,x&&x.date!==v?{date:v,race:''}:{date:v});splStep(sc,sc==='bike'&&bkfMount(D)?'trail':'days');
}
/* On both screens with days: the hidden field holds them, and a change offers Save where there is one. */
function splDayTap(d,b){
  const el=document.getElementById('sp_days'), l=el.value?el.value.split(',').map(Number):[], i=l.indexOf(d);if(i>=0)l.splice(i,1);else l.push(d);
  el.value=l.sort((a,c)=>a-c).join(',');b.setAttribute('aria-pressed',String(i<0));haptic('tap');uiDirty(el);
  if(FORMNOW&&FORMNOW.root==='#splform')formDraftPut(FORMNOW.id,uiFormFields('#splform').f);
  const n=document.getElementById('sp_go');if(n)n.disabled=l.length<(+n.dataset.min||2);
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
function splEv(sc){const e=ST.profile.event;splPut(sc,{km:SPL_EV[e.kind],date:e.date,race:'',free:'',up:''});haptic('tap');splStep(sc,'days')}
const splQ=D=>Object.assign({km:D.km,date:D.date,days:D.days,pain:D.pain==='yes',race:D.race,up:D.up||0,ground:D.up>0?D.ground:'',solo:D.free==='solo',longOn:D.longOn},D.race?{}:{n:D.n,hours:D.hours});
/* A program asked for on one page (ui/bike-free.js, ui/swim-free.js). */
const splOne=m=>bkfIs(m)||swfIs(m);
function viewSplanSet(q){
  const sc=splSc(q), b=sc==='bike'; if(!splRoom(sc))return splShutView(sc);
  let step=q&&SPL_STEPS.indexOf(q.step)>=0?q.step:'dist'; const D=splDraft(sc), fr=D.free==='c25k'||D.free==='base';
  /* someone with too few runs may still start from nothing (ui/screen-free.js) */
  const stop=stpStop(sc); if(stop&&!(stop.code==='few'&&fr&&step!=='dist'))return splEmpty(sc);
  /* the app opened again on a later question with no answers before it */
  if(fr){if(step==='dist'||step==='trail'||step==='date')step='days';else if(D.free==='c25k')step='days';else if(splOne(D.mode)&&step!=='days')step='size';else if(step==='size'&&!D.pain&&!splOne(D.mode))step='pain'}
  else if(step==='trail'&&sc==='swim')step='dist';
  else if(sc==='bike'&&bkfMount(D)&&(step==='pain'||step==='size'))step='trail';
  else if(step!=='dist'&&step!=='trail'&&!(D.km>0))step='dist';else if(['days','pain','size'].indexOf(step)>=0&&!D.date)step='date';else if(step==='size'&&!D.pain)step='pain';
  let h='', body='', bar='', shown=[];
  if(step==='dist'){
    h='';shown=['km'];
    const T=today(), l=calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sc&&x.date>T&&x.dist>0), std=stpGoals(sc).map(r=>r[0]), own=D.km&&std.indexOf(D.km)<0?D.km:'', ev=splEvent(sc,l);
    const tab=splProgTab(), mine=tab==='mine', cal=(l.length?uiList(l.map(x=>uiRow({raw:true,pic:uiPic('target'),label:x.name?'<span translate="no">'+esc(x.name)+'</span>':esc(splWhat(x.dist)),sub:esc((x.name?splWhat(x.dist)+', ':'')+splDate(x.date)),chev:true,onclick:"splRace('"+sc+"',"+calArg(x.id)+')'})),t('splan.inCal')):'')+(ev?uiList([ev]):'');
    body=splProgTabs()+(tab==='free'?splFree(sc):mine?splMine(sc):splProgs(sc,D)+cal+uiList([mspRow()]))+
      (tab==='free'?'':'<div class="card spl-own">'+uiField({id:'sp_km',label:t('splan.other'),mode:'decimal',value:own||''})+uiBtn(t('splan.next'),"splDistOwn('"+sc+"')")+'</div>');
  }else if(step==='trail'&&sc==='bike'){
    const M=bkfMountBody(D);h='';body=M.body;bar=M.bar;
  }else if(step==='trail'){
    h=t('sfree.qTrail');shown=['km','up'];body=stfTrailBody(D);
    bar=uiBtn(t('splan.next'),"stfTrailGo('"+sc+"')",'primary grow');
  }else if(step==='date'){
    const solo=D.free==='solo', dv=D.date||(solo?stfSoloDay(D.km,sc):'');
    h=t(solo?'sfree.qSolo':'splan.qDate');shown=['date','name'];
    body=(solo?'<p class="spl-p">'+esc(t('sfree.soloP'))+'</p>':'')+'<div class="card spl-form"><label class="k-field"><span class="k-flabel">'+esc(t('splan.date'))+'</span><input type="date" id="sp_date" min="'+addDays(today(),1)+'" value="'+esc(dv)+'"></label>'+uiField({id:'sp_name',label:t('splan.name'),value:D.name})+'</div>'+splUltraAsk(sc,D);
    if(splUltraAsks(sc,D))shown=shown.concat(['n','hours']);
    bar=uiBtn(t('splan.next'),"splDateGo('"+sc+"')",'primary grow');
  }else if(step==='days'&&D.free==='c25k'){
    h=t('sfree.qDays');const d=D.days.length>=3?D.days:[1,3,5];
    body='<p class="spl-p">'+esc(t(splS(sc,'sfree.daysP','bkfree.zeroDays','sfree.swDaysP')))+'</p>'+splDaysBox(d)+(sc==='bike'?bkf0Set(d):'<p class="spl-p">'+esc(t(sc==='swim'?'sfree.learnNote':'sfree.walkNote'))+'</p>')+(sc==='run'?stmC25k():'');shown=['days'];body=uiHidden('sp_days',d.join(','))+body;
    if(stpOn(sc)&&stpOn(sc).to>=today())body+='<p class="spl-p">'+esc(t('splan.replaces'))+'</p>';
    bar=uiBtn(t('sfree.make'),"stfMakeC25k('"+sc+"')",'primary grow',' id="sp_go" data-min="3"'+(d.length<3?' disabled':''));
  }else if(step==='days'){
    h=t(splS(sc,'splan.qDays_run','splan.qDays_bike','splan.qDays_swim'));body=splDaysBody(sc,D.days);
    bar=uiBtn(t('splan.next'),"splStep('"+sc+"','"+(splOne(D.mode)?'size':sc==='bike'&&bkfMount(D)?'trail':'pain')+"')",'primary grow',' id="sp_go"'+(D.days.length<2?' disabled':''));
  }else if(step==='pain'){
    h=t(splS(sc,'splan.qPain_run','splan.qPain_bike','splan.qPain_swim'));
    const o=(v,k)=>uiRow({raw:true,label:esc(t(k)),end:D.pain===v?icon('check',18):'',onclick:"splPain('"+sc+"','"+v+"')"});
    body='<p class="spl-p">'+esc(t('splan.painSub'))+'</p>'+uiList([o('no','splan.no'),o('yes','splan.yes'),o('now','splan.hurts')])+(D.pain==='now'?splCard(t('splan.hurts'),t('splan.hurtsP')):'');
  }else{
    h=t('splan.qSize');shown=sc!=='run'?[]:['sec'];
    if(D.pain==='now'&&!splOne(D.mode))body=splCard(t('splan.hurts'),t('splan.hurtsP'));
    else if(D.mode){const M=stmBody(sc,D);h='';body=M.body;bar=M.bar}
    else{
      const S=D.free==='base'?stfBaseSizes(Object.assign({sport:sc},splQ(D))):stpSizes(Object.assign({sport:sc},splQ(D)));
      if(S.stop)body=splStopCard(sc,S.stop,S.nearer);
      else if(!S.list.some(r=>!r.shut)){const e=S.list[0].shut, day=e.code==='time'&&e.date;
        body=splCard(t('splan.xAllT'),(e.code==='days'?t('splan.sDays',{n:e.n}):t('splan.xAll'))+(day?' '+t('splan.xAllDate',{date:splDay(day)}):''),
          uiStack(day?uiBtn(t('splan.takeDate',{date:splDay(day)}),"splTake('"+sc+"','date','"+day+"')",'primary'):'',S.nearer?uiBtn(t('splan.takeKm',{what:splWhat(S.nearer)}),"splTake('"+sc+"','km',"+S.nearer+')',day?'':'primary'):'',uiBtn(t('splan.daysT'),"splStep('"+sc+"','days')")))}
      else{
        const open=k=>S.list.some(r=>r.size===k&&!r.shut), cur=open(D.size)?D.size:S.pick||S.list.find(r=>!r.shut).size;
        body='<div class="spl-sizes" role="radiogroup" aria-label="'+esc(h)+'">'+S.list.map(r=>splSizeCard(sc,r,cur,S.pick)).join('')+'</div>'+
          (sc!=='run'||D.free==='base'?'':'<div class="card spl-form">'+uiField({id:'sp_goal',label:t('splan.goalT'),value:D.sec,mode:'numeric',place:'1:55'}).replace('inputmode="numeric"','inputmode="none" data-pad="clock" maxlength="7"')+'<p class="spl-p">'+esc(t('splan.goalSub'))+'</p></div>')+
          wkaLong(sc,D)+
          (stpOn(sc)&&stpOn(sc).to>=today()?'<p class="spl-p">'+esc(t('splan.replaces'))+'</p>':'');
        bar=uiBtn(t('splan.make'),"splMake('"+sc+"','"+cur+"')",'primary grow');
      }
    }
  }
  return splWrap(sc,{title:step==='trail'&&sc==='bike'?t('bkfree.mount'):step==='size'&&splOne(D.mode)?stmName(D.mode):t(step==='dist'?(splS(sc,'splan.progsT','splan.progsT_bike','splan.progsT_swim')):'splan.setT'),body:'<div id="splform" class="spl-set">'+(h?'<h2 class="spl-qh">'+esc(h)+'</h2>':'')+splHid(D,shown)+body+'</div>',bar});
}
const SPL_RISK=['splan.risk0','splan.risk1','splan.risk2'], SPL_SIZE={easy:'splan.easy',mid:'splan.mid',hard:'splan.hard'};
function splSizeCard(sc,r,cur,pick){
  const s=r.shut, why=!s?'':s.code==='level'?t('splan.sLevel'):s.code==='half'?t('splan.sHalf',{a:splN(s.week),b:splN(s.hasW)}):s.code==='young'?t('splan.sYoung'):s.code==='days'?t('splan.sDays',{n:s.n}):s.date?t('splan.sTime',{date:splDay(s.date)}):t('splan.sTimeNo');
  const mx=!s&&r.b&&r.b.weeks&&!splRoom(sc,r.b.weeks.length);   // longer than a plan below Max may be: it says so, and the tap opens Max
  const in2='<span class="t"><b>'+esc(t(SPL_SIZE[r.size]))+'</b>'+(r.size===pick?'<em>'+esc(t('splan.sugg'))+'</em>':'')+(mx?uiPro({in:true,max:true}):'')+(!s&&r.size===cur?icon('check',18):'')+'</span>'+
    (s?'<small>'+esc(why)+'</small>':'<small>'+esc(t('splan.sizeSub',{km:splN(r.b.top.week),l:splN(r.b.top.long)}))+'</small><small>'+esc(t(SPL_RISK[r.risk]))+'</small>');
  return s?'<div class="card spl-size shut" aria-disabled="true" role="radio" aria-checked="false">'+in2+'</div>':'<button type="button" class="card spl-size" role="radio" aria-checked="'+(r.size===cur)+'" onclick="splSize(\''+sc+"','"+r.size+'\')">'+in2+'</button>';
}
function splMake(sc,size){
  if(!splRoom(sc)){proOpen('start');return}
  splPut(sc,{});const D=splDraft(sc), sec=sc==='run'&&D.free!=='base'?splGoalSec(D.sec):0; if(sec<0){toast(t('splan.goalBad'),{kind:'warn'});return}
  if(!splRoom(sc,splSizeWeeks(sc,D,size))){proOpen('start');return}
  if(D.mode){if(!stmMake(stmQOf(sc,D))){render();return}splMadeGo(sc);return}
  if(D.free==='base'){if(!stfBaseMake(Object.assign({sport:sc,size},splQ(D)))){render();return}splMadeGo(sc);return}
  const p=stpMake(Object.assign({sport:sc,size,sec:sec||null,name:D.name},splQ(D))); if(!p){render();return}
  uiFormDone(splId(sc));
  /* the questions leave the stack: Back from the plan is where it was opened from */
  while(NAV.length&&NAV[NAV.length-1].screen==='splanSet')NAV.pop();
  if(!NAV.length||NAV[NAV.length-1].screen!=='splan')NAV.push({screen:'splan',params:{sc}});else delete splTop().w;
  haptic('ok');render();window.scrollTo(0,0);toast(t('splan.madeT'),{kind:'ok'});
}

/* How many weeks the plan of this size would have: the same list the size cards are drawn from (splSizeCard). */
function splSizeWeeks(sc,D,size){
  if(D.mode)return STM_MODE[D.mode].WEEKS;
  const q=Object.assign({sport:sc,size},splQ(D)), S=D.free==='base'?stfBaseSizes(q):stpSizes(q), r=S&&S.list&&S.list.find(x=>x.size===size);
  return r&&r.b&&r.b.weeks?r.b.weeks.length:null;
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
  uiFormDone('splanDays:'+sc);prepRebuild(p.id,a.patch);if(p.multi)mspRelay(p.id);haptic('ok');navBack();
  toast(t(a.b.ok?'splan.changed':'splan.againNo',{date:splDay(p.to)}),{kind:a.b.ok?'ok':'warn'});
}
/* Called after every draw (app.js): what is answered survives the page going to the background (ui/form-draft.js). */
function splanAfterRender(now){
  /* a start of one's own for the season (ui/screen-season.js) */
  if(now==='seaAdd'){if(document.getElementById('seaform'))uiFormDraft(seaAddId(splSc(splTop())),'#seaform');return}
  if((now!=='splanSet'&&now!=='splanDays'&&now!=='splanTune'&&now!=='splanEvent')||!document.getElementById('splform'))return;
  if(now==='splanEvent'){const p=stpOn(splSc(splTop()));if(p)uiFormDraft(splEvId(p,splTop().k==='away'?'away':'race'),'#splform');return}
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
