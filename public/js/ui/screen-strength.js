/* OVERHUMAN — my strength: a lift's one-rep maximum today, how it has moved, and the steps to the next round weight
   The look was approved by Ivan on 25 Dec 2026; the same day the screen lost everything that looked ahead (S373).
   Every number is domain/strength.js; this file draws them.
   Opened with strengthOpen(exerciseId?) — from Statistics · Gym (sfcOpenRow). */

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
    r.state==='down'?(r.cur!=null&&Math.round(r.cur)<Math.round(r.ref)?t('sfc.down',{a:sfcN(r.cur),b:sfcN(r.ref)}):t('sfc.downL')):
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

/* ---------- the chart: every session that counts, the line up to today, and the goal over it ---------- */
function sfcChart(r){
  if(r.pts.length<2)return'';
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
  return'<div class="card sf-card"><div class="sf-hd"><h3>'+esc(t('sfc.chart'))+'</h3><span class="sm muted">'+esc(t('sfc.kg'))+'</span></div>'+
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
  const rows=L.main.concat(L.more).filter(r=>r.id!==cur); if(!rows.length)return'';
  return'<div class="card sf-card"><h3>'+esc(t('sfc.others'))+'</h3><div class="sf-rows">'+rows.map(function(r){
    return'<button type="button" class="sf-r sf-o" data-id="'+esc(r.id)+'" onclick="sfcOther(this.dataset.id)"><span><b>'+esc(exNameIn(r.id))+'</b>'+(r.now?'<small>'+esc(t('sfc.now',{v:sfcN(r.now)}))+'</small>':'')+'</span>'+sfcSpark(r)+
      '<span class="e">'+(r.state==='up'?'<b>'+esc(sfcPace(r))+'</b><small>'+esc(t('sfc.month'))+'</small>':'<small>'+esc(sfcShort(r))+'</small>')+'</span></button>'}).join('')+'</div></div>';
}

/* ---------- the screen ---------- */
function viewStrength(){
  if(sfcShut())return uiScreen({title:t('sfc.title'),compact:true,body:uiList([uiRow({label:esc(t('pro.whyStr')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('strength')"})])});
  const L=sfLifts(), r=sfcPick(L), more='<button type="button" class="iconbtn plain" aria-label="'+esc(t('sfc.more'))+'" onclick="sfcMore()">'+icon('more',20)+'</button>';
  if(!r)return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf-all"><div class="card sf-card"><h3>'+esc(t('sfc.noneT'))+'</h3><p class="muted">'+esc(t('sfc.none'))+'</p></div></div>'});
  const tabs=L.main.some(x=>x.id===r.id)?L.main:L.main.concat([r]);
  return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf-all">'+
    (tabs.length>1?uiSeg({id:'sfc',start:true,label:t('sfc.lift'),cur:r.id,act:'sfcSet({v})',items:tabs.map(x=>[x.id,exNameIn(x.id)])}):'<h3 class="sf-one">'+esc(exNameIn(r.id))+'</h3>')+
    '<div class="sf-top">'+sfcHero(r)+(sfcThree(r)||sfcWhy(r))+'</div>'+(r.state==='flat'?sfcWhy(r):'')+sfcChart(r)+sfcSteps(r)+sfcBasis(r)+sfcOthers(L,r.id)+'</div>'});
}
function sfcMore(){
  const r=sfcPick(sfLifts());
  sheet('<h3>'+esc(t('sfc.title'))+'</h3><div class="menu"><button type="button" onclick="sfcInfo()">'+uiInfoGlyph()+'<span class="grow">'+esc(t('sfc.infoT'))+'</span></button>'+
    (r?'<button type="button" data-id="'+esc(r.id)+'" onclick="openEx(this.dataset.id)">'+icon('dumb',18)+'<span class="grow">'+esc(t('sfc.openEx'))+'</span></button>':'')+'</div>');
}
function sfcInfo(){sheet('<h3>'+esc(t('sfc.infoT'))+'</h3>'+['sfc.info1','sfc.info2','sfc.info3','sfc.info4'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}

/* The row in Statistics · Gym, over the list of exercises; none for a person with no gym session. */
function sfcOpenRow(){
  if(!(ST.sessions||[]).length)return'';
  return'<button type="button" class="card wkopen" onclick="strengthOpen()">'+icon('prog',20)+'<span class="grow"><b>'+esc(t('sfc.title'))+'</b><small>'+esc(t('sfc.openSub'))+'</small></span>'+(sfcShut()?uiPro({in:true}):'')+icon('fwd',16)+'</button>';
}
