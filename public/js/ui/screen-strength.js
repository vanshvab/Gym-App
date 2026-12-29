/* OVERHUMAN — my strength: a lift's one-rep maximum today, how it has moved, and the steps to the next round weight
   The look was approved by Ivan on 25 Dec 2026; the same day the screen lost everything that looked ahead (S373).
   Every number is domain/strength.js; this file draws them.
   Opened with strengthOpen(exerciseId?) — from Statistics · Gym (sfcOpenRow). */

const SFC_LIST=8;   // rows of other lifts on the page; the rest behind one button, with a search
const SFC_DEAD=/^s_(sumo_|trap_bar_)?deadlift$/;   // the approved figure is a deadlift: only these show it
const sfcN=v=>fmtNum(Math.round(v)), sfcExact=v=>t('sfc.kgv',{v:fmtNum(v)});
const sfcPace=r=>t('sfc.kgv',{v:fmtSigned(r.month,1)});
const sfcDate=d=>fmtDate(d,{day:'numeric',month:'long'});
/* a state with no clear rise: its title, its line, its few words in the list */
const SFC_SAY={flat:['sfc.flatT','sfc.flat','sfc.s_flat'],down:['sfc.downT','sfc.down','sfc.s_down'],late:['sfc.lateT','sfc.late','sfc.s_late'],
  back:['sfc.backT','sfc.back','sfc.s_back'],hurt:['sfc.hurtT','sfc.hurt','sfc.s_hurt'],mend:['sfc.mendT','sfc.mend','sfc.s_mend']};
const sfcTitle=r=>r.state==='few'?(r.why?t('sfc.repsT'):r.need?t('sfc.needN',{n:r.need}):t('sfc.weeksN',{n:r.weeks})):t(SFC_SAY[r.state][0]);
const sfcShort=r=>r.state==='few'?(r.why?t('sfc.s_reps'):r.need?t('sfc.inN',{n:r.need}):t('sfc.inW',{n:r.weeks})):t(SFC_SAY[r.state][2]);

const sfcShut=()=>!proHas('strength');   // the whole screen is part of Pro (Ivan, 25 Dec); the exercise's own screen and records are not
function strengthOpen(id){if(sfcShut()){proOpen('strength');return}if(id)viewSet('sfc.lift',id);go('strength');window.scrollTo(0,0)}
/* The lift on the screen: the one chosen, while it is still in the lists; else the most trained. */
function sfcPick(L){const v=viewOf('sfc.lift',''), all=L.main.concat(L.more);return all.find(r=>r.id===v)||all[0]||null}
function sfcSet(id){viewSet('sfc.lift',id);render()}
function sfcOther(id){viewSet('sfc.lift',id);render();window.scrollTo(0,0)}

/* ---------- the head ---------- */
function sfcFig(id){
  if(SFC_DEAD.test(id))return'<img class="sf-img" src="'+sportBigSrc('gym')+'" alt="" width="168" height="206">';
  const lit=bodyForEx(exById(id)), side=bodyBestSide(bodyData(),lit);
  return'<span class="sf-body" aria-hidden="true">'+bplBody(side,lit,null,'','small')+'</span>';
}
/* The figure of today and, under it, how the lift moves; a lift with no figure yet has its state in its place. */
function sfcHero(r){
  const line=s=>'<p class="muted">'+esc(s)+'</p>', falls=r.state==='down'&&r.month<0;
  return'<div class="sf-hero"><div class="sf-say">'+(r.now?'<p class="muted sf-1">'+esc(t('sfc.nowT'))+'</p><div class="sf-big"><b>'+sfcN(r.now)+'</b> <span>'+esc(t('sfc.kg'))+'</span></div>'+
    (r.state==='up'||falls?'<p class="sf-ft">'+esc(t('sfc.pace',{v:fmtSigned(r.month,1)}))+'</p>':r.state==='flat'?line(sfcShort(r)):''):'<h3>'+esc(sfcTitle(r))+'</h3>')+'</div>'+sfcFig(r.id)+'</div>';
}
/* What is seen when it is no clear rise: a line, under its title unless the head has said it. */
function sfcWhy(r){
  const s=r.state==='few'?t(r.why?'sfc.reps':'sfc.few'):
    r.state==='down'?(r.fell&&Math.round(r.cur)<Math.round(r.ref)?t('sfc.down',{a:sfcN(r.cur),b:sfcN(r.ref)}):t('sfc.downL')):
    r.state==='hurt'?t('sfc.hurt',{area:tr(r.area)}):r.state==='late'?t('sfc.late',{date:sfcDate(r.pts.length?r.pts[r.pts.length-1].date:r.last)}):t(SFC_SAY[r.state][1]);
  return'<div class="card sf-card">'+(r.now&&r.state!=='flat'?'<h3>'+esc(sfcTitle(r))+'</h3>':'')+'<p class="muted">'+esc(s)+'</p></div>';
}
const sfcSpan=r=>Math.max(1,Math.ceil(dayGap(r.pts[0].date,today())/7));
/* How much the line rose over the counted weeks, the sets a week, the next goal; none for a lift with no line. */
function sfcThree(r){
  if(!r.goal)return'';
  const S=sfSets(r.id), g=Math.abs(r.gain)<9.95&&Math.abs(r.gain)>=.05?1:0, cell=(a,b,c)=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b><small>'+esc(c)+'</small></div>';
  return'<div class="card sf-three">'+cell(t('sfc.inWeeks',{n:sfcSpan(r)}),t('sfc.kgv',{v:fmtSigned(r.gain,g)}),t('sfc.onChart'))+cell(t('sfc.week'),t('sfc.setsN',{n:S.now}),t('sfc.was',{n:fmtNum(S.was)}))+
    cell(t('sfc.goal'),sfcExact(r.goal),t('sfc.toGo',{v:sfcN(r.goal-Math.round(r.now))}))+'</div>';
}

/* ---------- for the body weight (domain/strength-rel.js; Ivan, 28 Dec, variant B: the level first) ---------- */
const SR_LVN=['sfc.lv0','sfc.lv1','sfc.lv2','sfc.lv3','sfc.lv4','sfc.lv5'], SR_LVD=['sfc.relD0','sfc.relD1','sfc.relD2','sfc.relD3','sfc.relD4','sfc.relD5'];
const SR_MOV={lighter:'sfc.mov_lighter',both:'sfc.mov_both',held:'sfc.mov_held',heavier:'sfc.mov_heavier'};
const srX=v=>fmtNum(Math.round(v*100)/100), srName=i=>t(SR_LVN[i]), srUp=v=>Math.ceil(v-1e-9);
/* The scale: six even steps, the ones behind filled, the person's mark where they stand between two thresholds. */
function srScale(s){
  const a=[0].concat(s.at), n=a.length, f=s.next?(s.kg-a[s.i])/(s.next-a[s.i]):.5, named=s.next&&s.push, at=named?fmtNum(srUp(s.next)):'';
  const seg=a.map((v,i)=>'<i>'+(i<=s.i?'<u style="width:'+(i<s.i?100:f*100).toFixed(1)+'%"></u>':'')+'</i>').join('');
  return'<div class="sfr-sc" role="img" aria-label="'+esc(t(named?'sfc.relAria':'sfc.relAriaN',{n:srName(s.i),i:s.i+1,v:at}))+'"><div class="sfr-bar">'+seg+'<b style="left:'+((s.i+f)/n*100).toFixed(1)+'%"></b></div>'+
    (named?'<span class="sfr-at" style="left:'+((s.i+1)/n*100).toFixed(1)+'%">'+esc(t('sfc.kgv',{v:at}))+'</span>':'')+'</div>';
}
function sfcRel(r){
  const s=srOf(r); if(!s)return'';
  const card=x=>'<div class="card sf-card sfr">'+x+'</div>', say=(k,b)=>'<p class="muted">'+esc(t(k))+'</p>'+(b||''), prof=()=>uiBtn(t('sfc.relProf'),'idSheet()');
  if(s.why==='machine')return card(say('sfc.relMach'));
  if(s.why==='bw')return card('<h3>'+esc(t('sfc.relT'))+'</h3>'+say('sfc.relBw',uiBtn(t('sfc.relBwB'),"go('checkin')")));
  const o={v:fmtNum(Math.round(s.load)),x:srX(s.x),w:fmtNum(s.bw),date:sfcDate(s.bwOn)}, whole=exBwf(r.id)>0;
  const is='<p>'+esc(s.old?t('sfc.relWas',{date:sfcDate(s.on),v:o.v,x:o.x}):t(whole?'sfc.relWhole':s.bwStale?'sfc.relIsDay':'sfc.relIs',o))+'</p>';
  const big='<div class="sfr-x"><b>'+esc(o.x)+'</b><small>'+esc(t('sfc.relX'))+'</small></div>';
  if(s.why)return card('<div class="sfr-top"><h3>'+esc(t('sfc.relT'))+'</h3>'+big+'</div>'+is+
    ({sex:()=>say('sfc.relSex',prof()),age:()=>say('sfc.relAge',prof()),minor:()=>say('sfc.relYoung'),old:()=>say('sfc.relOld'),none:()=>say('sfc.relNone'),late:()=>say('sfc.relLate')})[s.why]());
  const left=!s.next?t('sfc.relTop'):s.push?t('sfc.relNext',{v:fmtNum(Math.max(1,srUp(s.next)-Math.round(s.kg))),n:srName(s.i+1)}):t('sfc.relNoPush');
  return card('<div class="sfr-top"><div><small>'+esc(t('sfc.relLv'))+uiInfo({label:t('sfc.relHow'),onclick:'srInfo()'})+'</small><h3>'+esc(srName(s.i))+'</h3></div>'+big+'</div>'+is+srScale(s)+'<p class="sfr-left">'+esc(left)+'</p>'+
    '<div class="sfr-pc"><span>'+esc(t('sfc.relAmong'))+'<small>'+esc(t(s.sex==='f'?'sfc.relWhoF':'sfc.relWhoM'))+'</small></span><b>'+(s.edge<0?esc(t('sfc.relLow')):esc(t('sfc.relPct',{n:s.pct}))+'<small>'+esc(t('sfc.relPctB',{n:s.pct}))+'</small>')+'</b></div><small>'+esc(t('sfc.relData',{n:fmtNum(SR_PEOPLE)}))+'</small>');
}
function srInfo(){
  const s=srOf(sfcPick(sfLifts())); if(!s||!s.at)return;
  sheet('<h3>'+esc(t('sfc.relHow'))+'</h3><div class="sf-rows sfr-lvs">'+[0].concat(s.at).map((v,i)=>'<div class="sf-r"><span><b'+(i===s.i?' class="on"':'')+'>'+esc(srName(i))+'</b><small>'+esc(t(SR_LVD[i]))+'</small></span><b>'+(i?esc(t('sfc.relFrom',{v:fmtNum(srUp(v))})):'')+'</b></div>').join('')+'</div>'+
    ['sfc.relI1','sfc.relI2','sfc.relI3'].map(k=>'<p class="anp">'+esc(t(k,{n:fmtNum(SR_PEOPLE)}))+'</p>').join('')+'<p class="sm muted">'+esc(t('sfc.relSrc'))+'</p>');
}
/* What moved, under the chart of the ratio: three plain figures and, where the numbers say it, a sentence. */
function srMoves(r,s){
  const m=srMoved(r,s); if(!m)return'';
  const row=(k,f,a,b)=>'<div class="sf-r"><span class="muted">'+esc(t(k))+'</span><b>'+esc(t(f,{a,b}))+'</b></div>';
  return(m.kind?'<p>'+esc(t(SR_MOV[m.kind],{w:fmtNum(Math.round(Math.abs(m.b.bw-m.a.bw)*10)/10)}))+'</p>':'')+'<div class="sf-rows">'+
    row('sfc.movKg','sfc.movAbKg',sfcN(m.a.kg),sfcN(m.b.kg))+row('sfc.movBw','sfc.movAbKg',fmtNum(m.a.bw),fmtNum(m.b.bw))+row('sfc.movX','sfc.movAb',srX(m.a.x),srX(m.b.x))+'</div>';
}
function srChart(r){
  const s=srOf(r), P=srPts(r), T=today(), d0=P[0].date, W=formW(), H=190, L=40, R=W-12, top=24, bot=H-28, n=dayGap(d0,T)||1, X=d=>L+6+dayGap(d0,d)/n*(R-L-6);
  const now=s&&s.x&&!s.old?s.x:0, vs=P.map(p=>p.v).concat(now||[]), lo=Math.min.apply(null,vs), hi=Math.max.apply(null,vs), pad=Math.max(.02,(hi-lo)*.1), y0=lo-pad, y1=hi+pad, Y=v=>bot-(v-y0)/(y1-y0)*(bot-top), f=v=>v.toFixed(1);
  const step=[.01,.02,.05,.1,.2,.25,.5,1].find(q=>(y1-y0)/q<=4.2)||2; let g='';
  for(let k=Math.ceil(y0/step);k*step<=y1;k++)g+='<path d="M'+L+' '+f(Y(k*step))+'H'+R+'" stroke="var(--line)"/><text x="'+(L-7)+'" y="'+f(Y(k*step)+4)+'" text-anchor="end">'+srX(k*step)+'</text>';
  for(let d=d0;d<=T;){const next=addDays(d.slice(0,8)+'01',32).slice(0,8)+'01', x0=X(d), x1=next>T?R:X(next);
    if(x1-x0>=32)g+='<text x="'+f((x0+x1)/2)+'" y="'+(H-6)+'" text-anchor="middle">'+esc(fmtDate(d,{month:'short'}).replace('.',''))+'</text>'; d=next}
  g+='<path d="M'+P.map(p=>f(X(p.date))+' '+f(Y(p.v))).join('L')+'" fill="none" stroke="var(--acc-train)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
  if(now){const x=X(T), y=Y(now);   /* today: the lift of now over the last weigh-in */
    g+='<rect x="'+f(x-5)+'" y="'+f(y-5)+'" width="10" height="10" rx="3.4" fill="var(--fg)"/><text class="hi" x="'+f(Math.min(x,R-14))+'" y="'+f(y-12)+'" text-anchor="middle">'+srX(now)+'</text>'}
  return'<svg class="fm-ch sf-ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('sfc.relAriaC',{a:srX(P[0].v),b:srX(vs[vs.length-1])}))+'">'+g+'</svg>'+srMoves(r,s);
}
/* The chart reads in kilograms or for the body weight; the second only when two sessions have a weigh-in near them. */
const srCan=r=>!r.whole&&srPts(r).length>1;
const srSeg=()=>uiSeg({id:'sfcy',label:t('sfc.view'),cur:viewOf('sfc.y','kg'),act:'sfcY({v})',items:[['kg',t('sfc.kg')],['x',t('sfc.vRel')]]});
function sfcY(v){viewSet('sfc.y',v==='x'?'x':'kg');render()}

/* ---------- the chart: every session that counts, the line up to today, and the goal over it ---------- */
function sfcChart(r){
  if(r.pts.length<2)return'';
  const can=srCan(r);
  if(can&&viewOf('sfc.y','kg')==='x')return'<div class="card sf-card"><h3>'+esc(t('sfc.relChart'))+'</h3>'+srSeg()+srChart(r)+'</div>';
  const T=today(), goal=r.goal||0, d0=r.pts[0].date, W=formW(), H=214, L=36, R=W-12, top=20, bot=H-28, n=dayGap(d0,T)||1, X=d=>L+6+dayGap(d0,d)/n*(R-L-6);
  const now=r.now&&r.nowOn>=d0?r.now:0, vs=r.pts.map(p=>p.v).concat(now||[],goal||[]), lo=Math.min.apply(null,vs), hi=Math.max.apply(null,vs);
  const pad=Math.max(1,(hi-lo)*.06), y0=lo-pad, y1=hi+pad, Y=v=>bot-(v-y0)/(y1-y0)*(bot-top), f=v=>v.toFixed(1);
  const step=[1,2,5,10,20,25,50,100].find(s=>(y1-y0)/s<=4.2)||200, sq=(x,y,s,c)=>'<rect x="'+f(x-s/2)+'" y="'+f(y-s/2)+'" width="'+s+'" height="'+s+'" rx="'+f(s*.34)+'" fill="'+c+'"/>';
  let g='';
  for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step)if(!goal||Math.abs(Y(v)-Y(goal))>13)
    g+='<path d="M'+L+' '+f(Y(v))+'H'+R+'" stroke="var(--line)"/><text x="'+(L-7)+'" y="'+f(Y(v)+4)+'" text-anchor="end">'+fmtNum(v)+'</text>';
  /* every month that has room for its name, under the middle of its days */
  for(let d=d0;d<=T;){
    const next=addDays(d.slice(0,8)+'01',32).slice(0,8)+'01', x0=X(d), x1=next>T?R:X(next);
    if(x1-x0>=32)g+='<text x="'+f((x0+x1)/2)+'" y="'+(H-6)+'" text-anchor="middle">'+esc(fmtDate(d,{month:'short'}).replace('.',''))+'</text>'; d=next;
  }
  if(goal)g+='<path d="M'+L+' '+f(Y(goal))+'H'+R+'" stroke="var(--fg)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".6"/><text class="hi" x="'+(L-7)+'" y="'+f(Y(goal)+4)+'" text-anchor="end">'+fmtNum(goal)+'</text>';
  if(r.fit){
    const line=[]; for(let k=0;k<=12;k++){const d=addDays(d0,Math.round(n*k/12));line.push(f(X(d))+' '+f(Y(sfAt(r.fit,d))))}
    g+='<path d="M'+line.join('L')+'" fill="none" stroke="var(--acc-train)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  g+=r.pts.map(p=>sq(X(p.date),Y(p.v),8,'var(--acc-train)')).join('');
  /* today's figure stands on the session it was estimated from, clear of the goal's line */
  if(now){const x=X(r.nowOn), y=Y(now);g+=sq(x,y,10,'var(--fg)')+'<text class="hi" x="'+f(Math.min(x,R-12))+'" y="'+f(goal&&Y(goal)>y-32?y+23:y-13)+'" text-anchor="middle">'+sfcN(now)+'</text>'}
  const aria=t('sfc.aria',{a:sfcN(r.pts[0].v),b:sfcN(r.pts[r.pts.length-1].v)})+(goal?' '+t('sfc.ariaGoal',{g:fmtNum(goal)}):'');
  return'<div class="card sf-card"><div class="sf-hd"><h3>'+esc(t('sfc.chart'))+'</h3>'+(can?'':'<span class="sm muted">'+esc(t('sfc.kg'))+'</span>')+'</div>'+(can?srSeg():'')+
    '<svg class="fm-ch sf-ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(aria)+'">'+g+'</svg>'+
    '<div class="fm-lg sf-lg"><span><i></i>'+esc(t('sfc.dots'))+'</span>'+(goal?'<span><i class="pl"></i>'+esc(t('sfc.goalL'))+'</span>':'')+'</div></div>';
}

/* ---------- the lists ---------- */
function sfcSteps(r){
  const S=sfSteps(r); if(!S.length)return'';
  return'<div class="card sf-card"><h3>'+esc(t('sfc.steps'))+'</h3><div class="sf-rows">'+S.map(s=>'<div class="sf-r"><b>'+esc(sfcExact(s.kg))+'</b><span class="muted">'+esc(t('sfc.repsKg',{n:s.reps,v:fmtNum(s.w)}))+'</span></div>').join('')+
    '</div><p class="sm muted">'+esc(t('sfc.stepsSub'))+'</p></div>';
}
function sfcBasis(r){
  const row=(a,b)=>'<div class="sf-r"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>', out=[];
  if(r.n)out.push(row(t('sfc.sess'),fmtNum(r.n)));
  if(r.set)out.push(row(t('sfc.best'),t('sfc.repsKg',{n:r.set.reps,v:fmtNum(r.set.w)})));
  return out.length?'<div class="card sf-card"><h3>'+esc(t('sfc.basis'))+'</h3><div class="sf-rows">'+out.join('')+'</div></div>':'';
}
function sfcSpark(r){
  const a=r.pts.map(p=>p.v); if(a.length<2)return'<span></span>';
  const lo=Math.min.apply(null,a), hi=Math.max.apply(null,a), q=a.map((v,i)=>[3+i/(a.length-1)*64,hi>lo?26-(v-lo)/(hi-lo)*20:16]), e=q[q.length-1];
  return'<svg class="sf-sp" viewBox="0 0 72 32" aria-hidden="true"><path d="M'+q.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'" fill="none" stroke="var(--acc-train)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<rect x="'+(e[0]-3.5).toFixed(1)+'" y="'+(e[1]-3.5).toFixed(1)+'" width="7" height="7" rx="2.4" fill="var(--fg)"/></svg>';
}
function sfcOthers(L,cur){
  const all=L.main.concat(L.more).filter(r=>r.id!==cur), rows=all.slice(0,SFC_LIST); if(!rows.length)return'';
  return'<div class="card sf-card"><h3>'+esc(t('sfc.others'))+'</h3><div class="sf-rows">'+rows.map(r=>sfcRow(r,'sfcOther')).join('')+'</div></div>'+(all.length>rows.length?uiBtn(t('sfc.all'),"openSearch('sfcAll')"):'');
}
function sfcRow(r,fn){
    return'<button type="button" class="sf-r sf-o" data-id="'+esc(r.id)+'" onclick="'+fn+'(this.dataset.id)"><span><b>'+esc(exNameIn(r.id))+'</b>'+(r.now?'<small>'+esc(t('sfc.now',{v:sfcN(r.now)}))+'</small>':'')+'</span>'+sfcSpark(r)+
      '<span class="e">'+(r.state==='up'?'<b>'+esc(sfcPace(r))+'</b><small>'+esc(t('sfc.month'))+'</small>':'<small>'+esc(sfcShort(r))+'</small>')+'</span></button>';
}
/* Every lift of the last weeks, with the shared search over them. */
function sfcFound(id){closeSearch();sfcOther(id)}
searchDef('sfcAll',{title:()=>t('sfc.all'),placeholder:()=>t('sfc.allPh'),body:q=>{
  const L=sfLifts(), all=L.main.concat(L.more), hit=q.trim()?exFilter(q,'','').map(e=>all.find(r=>r.id===e.id)).filter(Boolean):all;
  return'<div class="k-body sf-all">'+(hit.length?'<div class="card sf-card"><div class="sf-rows">'+hit.map(r=>sfcRow(r,'sfcFound')).join('')+'</div></div>':'<p class="muted">'+esc(t('sfc.allNone'))+'</p>')+'</div>'}});

/* ---------- the screen ---------- */
function viewStrength(){
  if(sfcShut())return uiScreen({title:t('sfc.title'),compact:true,body:uiList([uiRow({label:esc(t('pro.whyStr')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('strength')"})])});
  const L=sfLifts(), r=sfcPick(L), more='<button type="button" class="iconbtn plain" aria-label="'+esc(t('sfc.more'))+'" onclick="sfcMore()">'+icon('more',20)+'</button>';
  if(!r)return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf-all"><div class="card sf-card"><h3>'+esc(t('sfc.noneT'))+'</h3><p class="muted">'+esc(t('sfc.none'))+'</p></div></div>'});
  const own=L.main.slice(0,SF_LIFTS), tabs=own.some(x=>x.id===r.id)?own:own.concat([r]);
  return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf-all">'+
    (tabs.length>1?uiSeg({id:'sfc',start:true,label:t('sfc.lift'),cur:r.id,act:'sfcSet({v})',items:tabs.map(x=>[x.id,exNameIn(x.id)])}):'<h3 class="sf-one">'+esc(exNameIn(r.id))+'</h3>')+
    '<div class="sf-top">'+sfcHero(r)+sfcRel(r)+(sfcThree(r)||sfcWhy(r))+'</div>'+(r.state==='flat'?sfcWhy(r):'')+sfcChart(r)+sfcSteps(r)+sfcBasis(r)+sfcOthers(L,r.id)+'</div>'});
}
function sfcMore(){
  const r=sfcPick(sfLifts());
  sheet('<h3>'+esc(t('sfc.title'))+'</h3><div class="menu"><button type="button" onclick="sfcInfo()">'+uiInfoGlyph()+'<span class="grow">'+esc(t('sfc.infoT'))+'</span></button>'+
    (r?'<button type="button" data-id="'+esc(r.id)+'" onclick="openEx(this.dataset.id)">'+icon('dumb',18)+'<span class="grow">'+esc(t('sfc.openEx'))+'</span></button>':'')+'</div>');
}
function sfcInfo(){sheet('<h3>'+esc(t('sfc.infoT'))+'</h3>'+['sfc.info1','sfc.info2','sfc.info3','sfc.info4'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}

/* A finger drawn sideways goes to the next lift, as on the calendar; the strips and the edges of the screen keep theirs. */
let SFC_SW=null;
function sfcSwipes(){
  document.addEventListener('touchstart',e=>{
    SFC_SW=null; const top=NAV[NAV.length-1], c=e.touches&&e.touches.length===1?e.touches[0]:null;
    if(!c||!top||top.screen!=='strength'||$('#scrim')||!e.target.closest||!e.target.closest('#view .sf-all')||e.target.closest('.k-seg'))return;
    if(c.clientX<SWIPE_EDGE||c.clientX>window.innerWidth-SWIPE_EDGE)return;
    SFC_SW={x:c.clientX,y:c.clientY,t:Date.now()};
  },{passive:true});
  document.addEventListener('touchend',e=>{
    const s=SFC_SW, c=e.changedTouches&&e.changedTouches[0]; SFC_SW=null; if(!s||!c)return;
    const dx=c.clientX-s.x, dy=c.clientY-s.y;
    if(Math.abs(dx)<SWIPE_MIN||Math.abs(dx)<Math.abs(dy)*SWIPE_SLOPE||Date.now()-s.t>800)return;
    const L=sfLifts(), r=sfcPick(L), i=L.main.findIndex(x=>r&&x.id===r.id), to=i<0?null:L.main[i+(dx<0?1:-1)]; if(to)sfcSet(to.id);
  },{passive:true});
}
if(typeof document!=='undefined'&&document.addEventListener)sfcSwipes();

/* The row in Statistics · Gym, over the list of exercises; none for a person with no gym session. */
function sfcOpenRow(){
  if(!(ST.sessions||[]).length)return'';
  return'<button type="button" class="card wkopen" onclick="strengthOpen()">'+icon('prog',20)+'<span class="grow"><b>'+esc(t('sfc.title'))+'</b><small>'+esc(t('sfc.openSub'))+'</small></span>'+(sfcShut()?uiPro({in:true}):'')+icon('fwd',16)+'</button>';
}
