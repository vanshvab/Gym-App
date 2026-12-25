/* OVERHUMAN — the strength forecast: the next round weight of a lift, about when, and how sure that is
   Ivan approved the look on 25 Dec 2026. Every number is domain/strength-forecast.js; this file draws them.
   Opened with strengthForecastOpen(exerciseId?) — from Statistics · Gym (sfcOpenRow). */

const SFC_DEAD=/^s_(sumo_|trap_bar_)?deadlift$/;   // the approved figure is a deadlift: only these show it
const sfcN=v=>fmtNum(Math.round(v)), sfcKg=v=>t('sfc.kgv',{v:sfcN(v)}), sfcExact=v=>t('sfc.kgv',{v:fmtNum(v)});
const sfcOne=v=>fmtNum(Math.abs(v),{minimumFractionDigits:1,maximumFractionDigits:1});
const sfcDate=d=>fmtDate(d,{day:'numeric',month:'long'});
const sfcMonth=d=>sfcDate(d).replace(/[\d.,]+/g,'').trim();
/* A step on the way is said by the third of its month: a day would be more than is known. */
const sfcAbout=d=>{const n=+d.slice(8);return t(n<=10?'sfc.early':n<=20?'sfc.mid':'sfc.end',{m:sfcMonth(d)})};
/* a state with no date: its title, its line, its few words in the list */
const SFC_SAY={flat:['sfc.flatT','sfc.flat','sfc.s_flat'],down:['sfc.downT','sfc.down','sfc.s_down'],late:['sfc.lateT','sfc.late','sfc.s_late'],
  back:['sfc.backT','sfc.back','sfc.s_back'],hurt:['sfc.hurtT','sfc.hurt','sfc.s_hurt'],mend:['sfc.mendT','sfc.mend','sfc.s_mend']};
const sfcTitle=r=>r.state==='few'?(r.why?t('sfc.repsT'):r.need?t('sfc.needN',{n:r.need}):t('sfc.weeksN',{n:r.weeks})):t(SFC_SAY[r.state][0]);
const sfcShort=r=>r.state==='few'?(r.why?t('sfc.s_reps'):r.need?t('sfc.inN',{n:r.need}):t('sfc.inW',{n:r.weeks})):t(SFC_SAY[r.state][2]);

function strengthForecastOpen(id){if(id)viewSet('sfc.lift',id);go('strength');window.scrollTo(0,0)}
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
function sfcHero(r){
  const goal=r.state==='up'||r.state==='far', big=goal?r.goal:r.now, line=s=>'<p class="muted">'+esc(s)+'</p>';
  return'<div class="sf-hero"><div class="sf-say">'+line(r.state==='up'?t('sfc.about',{date:sfcDate(r.date)}):goal?t('sfc.farT'):big?t('sfc.nowT'):sfcTitle(r))+
    (big?'<div class="sf-big"><b>'+(goal?fmtNum(big):sfcN(big))+'</b> <span>'+esc(t('sfc.kg'))+'</span></div>':'')+
    (goal?line(t('sfc.now',{v:sfcN(r.now)}))+line(t('sfc.once')):'')+'</div>'+sfcFig(r.id)+'</div>';
}
/* Why there is no date: a title and one line with the numbers it stands on. */
function sfcWhy(r){
  if(r.state==='up')return'';
  const still=r.state==='flat'&&Math.abs(r.month)<.05, q={w:r.pts.length>1?t('sfc.weeks',{n:sfcSpan(r)}):'',v:r.month==null?'':r.state==='flat'?fmtSigned(r.month,1):sfcOne(r.month)};
  const s=r.state==='far'?t('sfc.farNote',{g:fmtNum(r.goal),v:sfcN(r.at),h:sfcN(r.half)}):r.state==='few'?t(r.why?'sfc.reps':'sfc.few'):
    r.state==='down'?(r.cur!=null&&Math.round(r.cur)<Math.round(r.ref)?t('sfc.down',{a:sfcN(r.cur),b:sfcN(r.ref)}):t('sfc.downM',q)):
    r.state==='hurt'?t('sfc.hurt',{area:tr(r.area)}):r.state==='late'?t('sfc.late',{date:sfcDate(r.pts.length?r.pts[r.pts.length-1].date:r.last)}):t(still?'sfc.still':SFC_SAY[r.state][1],q);
  return'<div class="card sf-card"><h3>'+esc(r.state==='far'?t('sfc.far6'):sfcTitle(r))+'</h3><p class="muted">'+esc(s)+'</p></div>';
}
const sfcSpan=r=>Math.max(1,Math.ceil(dayGap(r.pts[0].date,today())/7));
function sfcThree(r){
  if(r.state!=='up'&&r.state!=='far')return'';
  const cell=(a,b,c)=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b><small>'+esc(c)+'</small></div>', up=r.state==='up';
  return'<div class="card sf-three">'+cell(t('sfc.pace'),t('sfc.kgv',{v:fmtSigned(r.month,1)}),t('sfc.month'))+
    cell(t('sfc.left'),sfcKg(r.goal-Math.round(r.now)),!up?t('sfc.over6'):r.days<14?t('sfc.days',{n:r.days}):t('sfc.weeks',{n:Math.round(r.days/7)}))+
    (up&&r.daysOff?cell(t('sfc.err'),'±'+t('sfc.days',{n:r.daysOff}),t('sfc.orKg',{v:sfcN(r.half)})):cell(t('sfc.err'),'±'+sfcKg(r.half),t(up?'sfc.errDay':'sfc.err6')))+'</div>';
}

/* ---------- the chart: every session that counts, the line, and where it may be ---------- */
function sfcChart(r){
  if(r.pts.length<2)return'';
  const T=today(), goal=r.state==='up'||r.state==='far', end=r.state==='up'?r.date:goal?addDays(T,SF_AHEAD):T, d0=r.pts[0].date;
  const W=formW(), H=214, L=36, R=W-12, top=goal?40:20, bot=H-28, n=dayGap(d0,end)||1, X=d=>L+6+dayGap(d0,d)/n*(R-L-6);
  const tip=goal?sfAt(r,end):null, vs=r.pts.map(p=>p.v).concat(goal?[r.now,tip.hi,tip.lo,r.goal]:[]), lo=Math.min.apply(null,vs), hi=Math.max.apply(null,vs);
  const pad=Math.max(1,(hi-lo)*.06), y0=lo-pad, y1=hi+pad, Y=v=>bot-(v-y0)/(y1-y0)*(bot-top), f=v=>v.toFixed(1);
  const step=[1,2,5,10,20,25,50,100].find(s=>(y1-y0)/s<=4.2)||200, sq=(x,y,s,c)=>'<rect x="'+f(x-s/2)+'" y="'+f(y-s/2)+'" width="'+s+'" height="'+s+'" rx="'+f(s*.34)+'" fill="'+c+'"/>';
  let g='';
  for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step)if(!goal||Math.abs(Y(v)-Y(r.goal))>13)
    g+='<path d="M'+L+' '+f(Y(v))+'H'+R+'" stroke="var(--line)"/><text x="'+(L-7)+'" y="'+f(Y(v)+4)+'" text-anchor="end">'+fmtNum(v)+'</text>';
  /* every month that has room for its name, under the middle of its days */
  for(let d=d0;d<=end;){
    const next=addDays(d.slice(0,8)+'01',32).slice(0,8)+'01', x0=X(d), x1=next>end?R:X(next);
    if(x1-x0>=32)g+='<text x="'+f((x0+x1)/2)+'" y="'+(H-6)+'" text-anchor="middle">'+esc(fmtDate(d,{month:'short'}).replace('.',''))+'</text>'; d=next;
  }
  if(goal){
    const days=[]; for(let k=0,was='';k<=12;k++){const d=addDays(T,Math.round(dayGap(T,end)*(k/12)**2));if(d!==was)days.push(was=d)}
    const on=days.map(d=>[X(d),sfAt(r,d)]);
    g+='<path d="M'+L+' '+f(Y(r.goal))+'H'+R+'" stroke="var(--fg)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".6"/><text class="hi" x="'+(L-7)+'" y="'+f(Y(r.goal)+4)+'" text-anchor="end">'+fmtNum(r.goal)+'</text>'+
      '<path d="M'+on.map(p=>f(p[0])+' '+f(Y(p[1].hi))).concat(on.slice().reverse().map(p=>f(p[0])+' '+f(Y(p[1].lo)))).join('L')+'Z" fill="var(--acc-train)" opacity=".2"/>'+
      '<path d="M'+on.map(p=>f(p[0])+' '+f(Y(p[1].v))).join('L')+'" fill="none" stroke="var(--acc-train)" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>';
  }
  if(r.fit){
    const line=[]; for(let k=0;k<=12;k++){const d=addDays(d0,Math.round(dayGap(d0,T)*k/12));line.push(f(X(d))+' '+f(Y(goal?sfAt(r,d).v:r.fit.a+r.fit.b*sfX(r.fit,sfDay(d)))))}
    g+='<path d="M'+line.join('L')+'" fill="none" stroke="var(--acc-train)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  g+=r.pts.map(p=>sq(X(p.date),Y(p.v),8,'var(--acc-train)')).join('');
  if(goal){
    const xe=X(end), ye=Y(tip.v), xn=X(T), yn=Y(r.now), ny=Y(r.goal)>yn-32?yn+22:yn-13;   // the figure stands clear of the goal's line
    g+='<path d="M'+f(xe)+' '+f(ye)+'V'+bot+'" stroke="var(--fg)" opacity=".45"/>'+sq(xn,yn,9,'var(--fg)')+sq(xe,ye,10,'var(--fg)')+
      '<text class="hi" x="'+R+'" y="16" text-anchor="end">'+esc(sfcDate(end))+(r.state==='far'?' · '+esc(sfcN(tip.v)):'')+'</text>'+
      '<text class="hi" x="'+f(Math.min(xn,xe-30))+'" y="'+f(ny)+'" text-anchor="middle">'+sfcN(r.now)+'</text>';
  }
  const aria=t('sfc.aria',{a:sfcN(r.pts[0].v),b:sfcN(r.pts[r.pts.length-1].v)})+(r.state==='up'?' '+t('sfc.ariaUp',{g:fmtNum(r.goal),date:sfcDate(r.date),h:sfcN(r.half)}):'');
  return'<div class="card sf-card"><div class="sf-hd"><h3>'+esc(t('sfc.chart'))+'</h3><span class="sm muted">'+esc(t('sfc.kg'))+'</span></div>'+
    '<svg class="fm-ch sf-ch" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(aria)+'">'+g+'</svg>'+
    '<div class="fm-lg sf-lg"><span><i></i>'+esc(t('sfc.dots'))+'</span>'+(goal?'<span><i class="rg"></i>'+esc(t('sfc.range'))+'</span>':'')+'</div></div>';
}

/* ---------- the lists ---------- */
function sfcSteps(r){
  const S=sfSteps(r); if(!S.length)return'';
  return'<div class="card sf-card"><h3>'+esc(t('sfc.steps'))+'</h3><div class="sf-rows">'+S.map(s=>'<div class="sf-r st"><b>'+esc(sfcExact(s.kg))+'</b><span class="muted">'+esc(t('sfc.repsKg',{n:s.reps,v:fmtNum(s.w)}))+'</span>'+
    '<span'+(s.date?'':' class="muted"')+'>'+esc(!s.date?t('sfc.later'):s.goal?sfcDate(s.date):sfcAbout(s.date))+'</span></div>').join('')+'</div><p class="sm muted">'+esc(t('sfc.stepsSub'))+'</p></div>';
}
function sfcBasis(r){
  const row=(a,b)=>'<div class="sf-r"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>', S=sfSets(r.id), out=[];
  if(r.n)out.push(row(t('sfc.sess'),t('sfc.sessV',{a:r.n,w:t('sfc.weeks',{n:sfcSpan(r)})})));
  if(r.set)out.push(row(t('sfc.best'),t('sfc.repsKg',{n:r.set.reps,v:fmtNum(r.set.w)})));
  if(S.now||S.was)out.push(row(t('sfc.sets'),t('sfc.setsV',{a:S.now,b:S.was})));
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
    const goal=r.state==='up'||r.state==='far';
    return'<button type="button" class="sf-r sf-o" data-id="'+esc(r.id)+'" onclick="sfcOther(this.dataset.id)"><span><b>'+esc(exNameIn(r.id))+'</b>'+(r.now?'<small>'+esc(t('sfc.now',{v:sfcN(r.now)}))+'</small>':'')+'</span>'+sfcSpark(r)+
      '<span class="e">'+(goal?'<b>'+esc(sfcExact(r.goal))+'</b><small>'+esc(r.state==='up'?sfcDate(r.date):t('sfc.over6'))+'</small>':'<small>'+esc(sfcShort(r))+'</small>')+'</span></button>'}).join('')+'</div></div>';
}

/* ---------- the screen ---------- */
function viewStrength(){
  const L=sfLifts(), r=sfcPick(L), more='<button type="button" class="iconbtn plain" aria-label="'+esc(t('sfc.more'))+'" onclick="sfcMore()">'+icon('more',20)+'</button>';
  if(!r)return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf"><div class="card sf-card"><h3>'+esc(t('sfc.noneT'))+'</h3><p class="muted">'+esc(t('sfc.none'))+'</p></div></div>'});
  const tabs=L.main.some(x=>x.id===r.id)?L.main:L.main.concat([r]);
  return uiScreen({title:t('sfc.title'),compact:true,right:more,body:'<div class="sf">'+
    (tabs.length>1?uiSeg({id:'sfc',label:t('sfc.lift'),cur:r.id,act:'sfcSet({v})',items:tabs.map(x=>[x.id,exNameIn(x.id)])}):'<h3 class="sf-one">'+esc(exNameIn(r.id))+'</h3>')+
    '<div class="sf-top">'+sfcHero(r)+(sfcThree(r)||sfcWhy(r))+'</div>'+(r.state==='far'?sfcWhy(r):'')+sfcChart(r)+sfcSteps(r)+sfcBasis(r)+sfcOthers(L,r.id)+'</div>'});
}
function sfcMore(){
  const r=sfcPick(sfLifts());
  sheet('<h3>'+esc(t('sfc.title'))+'</h3><div class="menu"><button type="button" onclick="sfcInfo()">'+uiInfoGlyph()+'<span class="grow">'+esc(t('sfc.infoT'))+'</span></button>'+
    (r?'<button type="button" data-id="'+esc(r.id)+'" onclick="openEx(this.dataset.id)">'+icon('dumb',18)+'<span class="grow">'+esc(t('sfc.openEx'))+'</span></button>':'')+'</div>');
}
function sfcInfo(){sheet('<h3>'+esc(t('sfc.infoT'))+'</h3>'+['sfc.info1','sfc.info2','sfc.info3'].map(k=>'<p class="anp">'+esc(t(k))+'</p>').join(''))}

/* The row in Statistics · Gym, over the list of exercises; none for a person with no gym session. */
function sfcOpenRow(){
  if(!(ST.sessions||[]).length)return'';
  return'<button type="button" class="card wkopen" onclick="strengthForecastOpen()">'+icon('prog',20)+'<span class="grow"><b>'+esc(t('sfc.title'))+'</b><small>'+esc(t('sfc.openSub'))+'</small></span>'+icon('fwd',16)+'</button>';
}
