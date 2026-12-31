/* OVERHUMAN — a plan to a start set up to the last detail, and how its runs felt (Ivan, 27 Dec, of the picture aktsenty.png:
   «Роби, все виглядає ок»; «Мають бути лише акценти, для кращого візуального сприйняття, а не шум»)

     splProgs(sc, D), splMine(sc)   the running programs: which fits now, the others, the person's own
     splRoute(l, o)                 the weeks as a route with the runner on it and the flag at its end
     splWhole(p)                    every week by its days
     splanTune {sc}          the plan in force set up: how much, how hard, the week, the start
     splanWeek {sc}          the days: moved by a drag or a tap, and the time each has
     splanPro  {sc}          length, fast work, events; the route on top answers every change
     splanEvent {sc, k}      a start on the way ('race') or days away ('away')
     splanFeel {id}          how a workout felt, and the next fast one softer after two hard ones

   Every choice is a draft (splTuneId) until Save on splanTune, which shows the coming weeks first. What is counted is
   domain/start-plan.js and domain/start-own.js. Surfaces are neutral; the sport's hue marks a line, an icon or the choice. */

/* ---------- the route ---------- */
/* l: kilometres by week; o: {old, now, w, h, id, label}. The runner stands on week `now`, the flag on the last one. */
function splRoute(l,o){
  o=o||{}; const W=o.w||322, H=o.h||140, P=16, on=o.now!=null, old=o.old&&o.old.some((v,i)=>Math.abs(v-(l[i]||0))>.05)?o.old:null, top=Math.max(1,...l,...(old||[])), n=Math.max(l.length,old?old.length:0);
  const X=i=>P+i*(W-2*P)/Math.max(1,n-1), Y=v=>H-8-v/top*(H-(on?46:14)), q=v=>v.toFixed(1), e=l.length-1;
  const line=a=>{let d='M'+q(X(0))+' '+q(Y(a[0]));for(let i=1;i<a.length;i++){const c=(X(i)-X(i-1))/2;d+='C'+q(X(i-1)+c)+' '+q(Y(a[i-1]))+' '+q(X(i)-c)+' '+q(Y(a[i]))+' '+q(X(i))+' '+q(Y(a[i]))}return d}, area=line(l)+'L'+q(X(e))+' '+H+'L'+q(X(0))+' '+H+'Z', id='spw'+(o.id||'r');
  return'<svg class="spw-rt" viewBox="0 0 '+W+' '+H+'"'+(o.label?' role="img" aria-label="'+esc(o.label)+'"':' aria-hidden="true"')+'>'+
    (on?'<defs><clipPath id="'+id+'"><rect width="'+q(X(o.now))+'" height="'+H+'"/></clipPath></defs>':'')+(old?'<path d="'+line(old)+'" fill="none" stroke="var(--fg-2)" stroke-width="1.8" stroke-dasharray="4 4"/>':'')+
    '<path d="'+area+'" fill="var(--sport)" opacity=".12"/>'+(on?'<path d="'+area+'" fill="var(--sport)" opacity=".2" clip-path="url(#'+id+')"/>':'')+'<path d="'+line(l)+'" fill="none" stroke="var(--sport)" stroke-width="'+(on?3:2.5)+'" stroke-linecap="round"/>'+
    (on?'<path d="M'+q(X(o.now))+' '+q(Y(l[o.now]))+'V'+H+'" stroke="var(--fg)" stroke-width="2"/><rect x="'+q(X(o.now)-16)+'" y="'+q(Y(l[o.now])-38)+'" width="32" height="32" rx="10" fill="var(--fg)"/><g transform="translate('+q(X(o.now)-11)+' '+q(Y(l[o.now])-33)+')" style="color:var(--bg)">'+icon(o.ic||'run',22)+'</g>'+
      '<path d="M'+q(X(e))+' '+q(Y(l[e]))+'v-34" stroke="var(--fg)" stroke-width="2.5" stroke-linecap="round"/><path d="M'+q(X(e))+' '+q(Y(l[e])-34)+'h-17l5 6-5 6h17z" fill="var(--fg)"/>':'')+'</svg>';
}
const splRtAria=l=>t('spown.aria',{n:l.length,km:splKm(Math.max(...l))});

/* ---------- the running programs ---------- */
const splProgTab=()=>{const v=viewOf('splan.prog','race');return v==='mine'||v==='free'?v:'race'};
const splProgTabs=()=>uiSeg({key:'splan.prog',id:'splprog',label:t('spown.tabs'),cur:splProgTab(),fit:true,items:[['race',t('spown.tabRace')],['free',t('sfree.tab')],['mine',t('spown.tabMine')]]});
/* What a distance would look like for this person: the fewest weeks a medium plan fits in, else a calm one. Once a day per state. */
const SPL_WKS=[8,10,12,16,20,24,30];
const splProg=(sc,km)=>stMemo('splProg:'+sc+km,[today()],function(){
  const o=stpAll({sport:sc,km:km,date:addDays(today(),1),days:splUsual(sc),pain:false}), G=stpGoal(sc,km), B=o.base;
  if(B.week<G.week)return{need:'week',has:B.week,of:G.week}; if(B.long<G.long)return{need:'long',has:B.long,of:G.long};
  for(const size of ['mid','easy'])for(const n of SPL_WKS){
    const q=Object.assign({},o,{date:addDays(o.from,7*n-1-wdOf(o.from))}); if(stpShut(q))continue;
    const r=stpSize(q,size); if(!r.shut)return{n:r.b.weeks.length,days:o.days.length,l:r.b.weeks.map(stpKm),from:B.week,top:r.b.top.week};
  }
  return null;
});
function splProgs(sc,D){
  const l=stpGoals(sc).map(r=>({km:r[0],g:stpGoal(sc,r[0]),r:splProg(sc,r[0])})), best=l.filter(x=>x.r&&x.r.l&&x.km>=(sc==='swim'?1.5:10)).pop()||l.find(x=>x.r&&x.r.l), go=km=>"splDist('"+sc+"',"+km+')';
  const lead=!best?'':'<button type="button" class="card spw-top" onclick="'+uiAttr(go(best.km))+'"><img src="'+sportBigSrc(sc)+'" alt="" decoding="async"><span class="spw-tag">'+esc(t('spown.fits'))+'</span><h3>'+esc(splWhat(best.km))+'</h3><p>'+esc(t('spown.weeksN',{n:best.r.n})+', '+t('spown.daysWk',{n:best.r.days}))+'<br>'+esc(t('spown.fromTo',{a:splN(best.r.from),b:splN(best.r.top)}))+'</p>'+splRoute(best.r.l,{w:200,h:54,id:'top'})+'</button>';
  const tile=x=>{const r=x.r, no=r&&r.need;
    return'<button type="button" class="spw-p" onclick="'+uiAttr(go(x.km))+'"><b>'+esc(splWhat(x.km))+'</b><small>'+esc(t('splan.needOk',{w:splN(x.g.week)}))+'</small>'+
      '<span class="spw-tag">'+esc(!no?t('spown.ready'):no==='week'?t('spown.moreWeek',{v:splN(Math.ceil((r.of-r.has)*10)/10)}):t('spown.moreLong',{v:splN(r.of)}))+'</span>'+
      (r&&r.l?splRoute(r.l,{w:150,h:46}):no?'<span class="spw-m"><i style="width:'+Math.round(r.has/r.of*100)+'%"></i></span>':'')+'</button>'};
  return lead+'<div class="spw-g2">'+l.filter(x=>x!==best).map(tile).join('')+
    splTrailTile(sc)+'<button type="button" class="spw-p" onclick="splOwnGo()"><b>'+esc(t('spown.own'))+'</b><small>'+esc(t('spown.ownSub'))+'</small><span class="add">'+icon('plus',24)+'</span></button></div>';
}
function splOwnGo(){const e=document.getElementById('sp_km');if(e){e.scrollIntoView({block:'center'});e.focus()}}
/* The plans this person made: the one in force opens, one behind starts a new one with its distance and days. */
function splMine(sc){
  const on=stpOn(sc), l=prepList().filter(p=>!p.off&&stpOk(p)&&p.sports[0]===sc).sort((a,b)=>b.made-a.made);
  if(!l.length)return'<div class="card"><p class="spl-p">'+esc(t('spown.mineNone'))+'</p></div>';
  return uiList(l.map(p=>{const live=on&&on.id===p.id&&p.to>=today();
    return uiRow({raw:true,pic:uiPic(live?'target':'repeat'),label:esc(splPlanName(p)),sub:esc(live?t('spown.onNow',{left:splLeft(p)}):t(p.st==='stopped'&&p.v<new Date(p.to+'T12:00:00').getTime()?'spown.stoppedOn':'spown.overOn',{date:splDay(p.to)})),chev:true,onclick:live?"splanOpen('"+sc+"')":"splRepeat('"+safeId(p.id)+"')"})}));
}
function splRepeat(id){
  const p=prepGet(id); if(!p)return; const sc=p.sports[0];
  if(p.free==='c25k'||p.free==='base'){stfGo(sc,stmMode(p)||p.free);return}
  splPut(sc,{km:p.goal.km,days:p.days.join(','),race:'',date:'',size:'',free:p.free==='solo'?'solo':'',up:p.goal.up||'',ground:p.ground||''});haptic('tap');splStep(sc,'date');
}

/* ---------- names of the other kinds of fast work ---------- */
const SPL_FNAME={hill:'spown.nHill_run',fart:'spown.nFart_run',pace:'spown.nPace_run',walk:'sfree.walkRun',down:'smore.down'}, splFName=f=>t(SPL_FNAME[f]);
/* The long one with a firm part, said in one line. */
function splFirmSub(p,s,date){
  const by=(p.by||{})[s.sp], x=s.st[1], n=Array.isArray(x[1])?x[0]:1, w=n>1?x[1][0]:x, len=splLen(w), aim=w[2]==null?'':splAim(by,[w[2],w[3]],s.sp,date,1);
  return n>1?t(aim?'spown.pcsSub':'spown.pcsFeel',{n,len,aim}):t(aim?'spown.finSub':'spown.finFeel',{len,aim});
}

/* ---------- the draft ---------- */
/* The plan's own answers with the draft over them. 'auto' is the plan's own choice. A change is a draft until Save, and
   Save shows the coming weeks first. */
const splTuneId=p=>'splanTune:'+p.sports[0]+':'+p.id+'-'+p.rev;
const splOwnTx=o=>JSON.stringify(stpOwn({own:o}));
const splTuneWas=p=>({st_days:p.days.join(','),st_long:p.longOn==null?'auto':String(p.longOn),st_fast:p.fast==null?'auto':String(p.fast),st_size:p.size,st_date:p.to,st_goal:p.goal.sec?splClock(p.goal.sec):'',st_own:splOwnTx(p.own),st_amt:String(p.amt||''),st_ground:p.ground||'',st_tech:p.tech==null?'':String(p.tech),st_sty:p.sty||'',st_where:p.sports[0]==='swim'&&p.where||''});
function splTuneNow(p){
  const w=splTuneWas(p), d=(formDraftOf(splTuneId(p))||{}).f, f=d?Object.assign({},w,{st_goal:''},d):w, days=String(f.st_days).split(',').filter(x=>/^[0-6]$/.test(x)).map(Number);
  const longOn=/^[0-6]$/.test(f.st_long)&&days.indexOf(+f.st_long)>=0?+f.st_long:null, fast=/^[0-2]$/.test(f.st_fast)?+f.st_fast:null, size=STP_SIZES.indexOf(f.st_size)>=0?f.st_size:p.size;
  let own={};try{own=JSON.parse(f.st_own)}catch(e){own=p.own}
  own=stpOwn({own:own});if(own.fastOn!=null&&days.indexOf(own.fastOn)<0)own.fastOn=null;
  const sec=p.sports[0]==='run'?splGoalSec(f.st_goal):0;
  return{days,goal:f.st_goal,date:calDay(f.st_date)?f.st_date:'',c:{days,longOn,fast,size,own,amt:f.st_amt||undefined,ground:f.st_ground||undefined,tech:f.st_tech===''?undefined:f.st_tech,sty:f.st_sty||undefined,where:p.sports[0]==='swim'?f.st_where||undefined:p.where,goal:Object.assign({},p.goal,{sec:sec>0?sec:null})},moved:Object.keys(w).some(k=>String(f[k]||'')!==w[k])};
}
/* A choice goes into the draft with whatever is typed beside it; back to what the plan has, there is nothing to keep. */
function splTunePut(sc,o,still){
  const p=stpOn(sc); if(!p)return;
  const f=Object.assign({},(document.getElementById('st_own')&&uiFormFields('#splform')||{}).f||(formDraftOf(splTuneId(p))||{}).f||splTuneWas(p),o), w=splTuneWas(p);
  if(Object.keys(w).every(k=>String(f[k]||'')===w[k]))uiFormDone(splTuneId(p));else formDraftPut(splTuneId(p),f);
  if(!still)haptic('tap');closeSheet();render();
}
function splOwnPut(sc,o){const p=stpOn(sc);if(p)splTunePut(sc,{st_own:splOwnTx(Object.assign({},splTuneNow(p).c.own,o))})}
const splWdLong=i=>{const s=fmtDate(addDays('2026-01-05',i),{weekday:'long'});return s.charAt(0).toUpperCase()+s.slice(1)};
/* What the plan does by itself, said beside "as the app suggests". */
const splAutoLong=(p,c)=>stpLongDay(c.days,stpGym().legs);
const splHard=s=>s.k==='tempo'||s.k==='int';
const splFastOf=weeks=>Math.max(0,...weeks.filter(w=>addDays(w.from,6)>=today()).map(w=>(w.slots||[]).filter(splHard).length));
const splTuneDate=(p,N)=>N.date>today()&&N.date<=stpLast()?N.date:p.to;
/* {p, N, c, a, weeks}: the plan with the draft in it; the draft left out when nothing can be counted from it. */
function splTuned(p){
  const N=splTuneNow(p), c=N.c, a=N.moved?stpAgain(p,Object.assign({},c,{date:splTuneDate(p,N)})):null;
  return{p,N,c,a,weeks:a?a.patch.weeks:p.weeks};
}
const splKms=(p,weeks)=>weeks.map((w,i)=>stpKm(w));
/* The card with the route: a heading and a figure over it. */
function splRtCard(T,head,foot){
  const l=splKms(T.p,T.weeks);
  return'<div class="card">'+head+splRoute(l,{old:T.N.moved?splKms(T.p,T.p.weeks):null,now:splNow(T.p),h:foot?150:104,ic:T.p.sports[0],id:'set',label:splRtAria(l)})+(foot||'')+'</div>';
}

/* ---------- set up ---------- */
const splGroup=(h,body,r)=>'<div class="k-group"><div class="spw-l"><span>'+esc(h)+'</span>'+(r?'<span>'+esc(r)+'</span>':'')+'</div>'+body+'</div>';
function viewSplanTune(q){
  const sc=splSc(q), p=stpOn(sc), b=sc==='bike'; if(!p||p.to<today())return splEmpty(sc);
  const T=splTuned(p), N=T.N, c=T.c, own=c.own, W=splTuneWas(p), x=stpRace(p), l=splKms(p,T.weeks), ld=c.longOn==null?splAutoLong(p,c):c.longOn;
  const hid=(k,v)=>uiHidden(k,W[k]).replace(' value="'+esc(W[k])+'"',' value="'+esc(v)+'"'), row=(ic,h,s,go)=>uiRow({raw:true,cls:'wk-wrap',pic:uiPic(ic),label:esc(h),sub:s?esc(s):'',chev:true,onclick:go});
  const field=(h,i)=>'<label class="k-field spl-line"><span class="k-flabel">'+esc(t(h))+'</span>'+i+'</label>', ratio=Math.max(...l)/p.base.week.v, v=ratio<=STP_SAY.LOW?[t('spown.usual'),'ok']:ratio<=STP_SAY.HIGH?[t('spown.big'),'warn']:[t('spown.vbig'),'warn'];
  const fig=(n,k)=>'<div><b>'+esc(n)+'</b><small>'+esc(t(k))+'</small></div>', time=Math.max(...T.weeks.map(w=>(w.slots||[]).reduce((s,y)=>s+y.min,0)));
  const n=T.a&&T.a.patch.fast!=null?c.fast:splFastOf(T.weeks), max=stmFastMax(stmMode(p),p.level,p.pain,c.days), fast=Math.min(n,max), kinds=own.kinds?own.kinds.map(k=>t(SPL_KIND[k][0])).join(', '):t('spown.planTurns');
  return splWrap(sc,{title:t('splan.tune'),body:'<div id="splform" class="spw">'+hid('st_days',c.days.join(','))+hid('st_long',c.longOn==null?'auto':String(c.longOn))+hid('st_fast',c.fast==null?'auto':String(c.fast))+hid('st_size',c.size)+hid('st_own',splOwnTx(own))+hid('st_amt',c.amt||'')+hid('st_ground',c.ground||'')+hid('st_tech',c.tech==null?'':c.tech)+hid('st_sty',c.sty||'')+hid('st_where',sc==='swim'&&c.where||'')+
    splRtCard(T,'<div class="spw-hd"><b>'+esc(t('spown.plan'))+'</b><span class="'+v[1]+'">'+esc(v[0])+'</span></div>',
      '<div class="spw-ax"><span>'+esc(t('spown.wk',{n:1}))+'</span>'+(N.moved&&T.a?'<span>'+esc(t('spown.dashed'))+'</span>':'')+'<span>'+esc(t('spown.wk',{n:T.weeks[T.weeks.length-1].w}))+'</span></div><div class="spw-f">'+fig(splN(Math.max(...l)),'spown.peakKm')+fig(splN(stpFarOf(T.weeks)),'spown.farKm')+fig(splHM(time),'spown.topTime')+'</div>')+
    (N.moved&&!T.a?'<p class="spl-p">'+esc(t('splan.againNone'))+'</p>':T.a&&!T.a.b.ok?'<p class="spl-p">'+esc(t('splan.againNo',{date:splDay(T.a.patch.to)}))+'</p>':'')+
    (stmMode(p)?stmTune(sc,p,c):splGroup(t(splS(sc,'spown.howMuch','spown.howMuchB','spown.howMuchS')),uiSeg({id:'splsize',label:t('spown.howMuch'),cur:c.size,fit:true,act:"splSizePut('"+sc+"',{v})",items:[['easy',t('spown.less')],['mid',t('spown.middle')],['hard',t('spown.moreV')]]})))+(p.ground?(sc==='bike'?bkfGround:stmGroundTiles)(c.ground,"splTunePut('"+sc+"',{st_ground:{v}})"):'')+
    splGroup(t('spown.howHard'),uiSeg({id:'spldiff',label:t('spown.howHard'),cur:own.diff||c.size,fit:true,act:"splDiffPut('"+sc+"',{v})",items:[['easy',t('spown.soft')],['mid',t('spown.even')],['hard',t('spown.dare')]]}))+
    splGroup(t('spown.yourWeek'),uiList([row('calendar',t(splS(sc,'spown.runsN','spown.ridesN','spown.swimsN'),{n:c.days.length}),t('spown.weekSub',{days:splDaysTx(c.days),day:splWdN(ld)}),"go('splanWeek',{sc:'"+sc+"'})"),
      row(sc,t('splan.fastT'),fast?t('splan.fastN',{n:fast})+'. '+kinds:t('splan.fast0'),"splProGo('"+sc+"','fast')"),
      row('target',t('spown.leadT'),splAimNow(p,own)==='pace'&&spdPlace()==='treadmill'?t('spown.paceOnTr'):t(SPL_AIMN[splAimNow(p,own)]),"splProGo('"+sc+"','fast')"),
      sc!=='run'?'':row('pin',t('splan.whereT'),t(spdPlace()==='treadmill'?'spd.tread':'spd.out'),'spdPlaceSheet()'),
      sc!=='swim'?'':row('swim',t('swdrill.kitRow'),swdKit().length?swdKit().map(swdKitName).join(', '):t('swdrill.kitNone'),'swdKitSheet()'),
      row('sliders',t('spown.pro'),t('spown.proSub'),"splProGo('"+sc+"','len')")].filter(Boolean)))+
    splGroup(t('splan.race'),uiList([uiRow({raw:true,cls:'wk-wrap',label:esc(t('splan.distT')),sub:esc(t('splan.distSub')),end:'<span class="k-value">'+esc(splPlanName(p))+'</span>',chev:true,onclick:"splNew('"+sc+"')"}),
      x?field('splan.date','<input type="date" id="st_date" oninput="uiDirty(this)" onchange="uiDirty(this)" min="'+addDays(today(),1)+'" max="'+stpLast()+'" value="'+esc(W.st_date)+'">'):'',
      sc!=='run'?'':field('splan.wish','<input type="text" id="st_goal" oninput="uiDirty(this)" inputmode="none" data-pad="clock" maxlength="7" autocomplete="off" placeholder="1:55" value="'+esc(W.st_goal)+'">')].filter(Boolean)))+
    '<p class="spl-p">'+esc(t('splan.tuneP'))+'</p></div>',
    bar:uiBtn(t('splan.save'),"splTuneSave('"+sc+"')",'primary grow k-idle',' data-save id="st_go"')});
}
const splShutWhy=s=>s.code==='level'?t('splan.sLevel'):s.code==='half'?t('splan.sHalf',{a:splN(s.week),b:splN(s.hasW)}):s.code==='young'?t('splan.sYoung'):s.code==='pain'?t('spown.sPain'):t('splan.againNone');
/* How hard stays what it was when only the kilometres change. */
function splSizePut(sc,v){
  const p=stpOn(sc); if(!p)return; const c=splTuneNow(p).c, no=v===p.size?null:stpSizeShut({sport:sc,km:p.goal.km,base:stpBase(sc)},v);
  if(no){toast(splShutWhy(no),{kind:'warn'});return}
  const d=c.own.diff||c.size;splTunePut(sc,{st_size:v,st_own:splOwnTx(Object.assign({},c.own,{diff:d===v?null:d}))});
}
function splDiffPut(sc,v){
  const p=stpOn(sc); if(!p)return; const c=splTuneNow(p).c, no=stpDiffShut({base:{level:p.level},pain:p.pain},v);
  if(no){toast(splShutWhy(no),{kind:'warn'});return}
  splOwnPut(sc,{diff:v===c.size?null:v});
}
function splProGo(sc,tab){viewSet('splan.pro',tab);go('splanPro',{sc})}

/* Save: the goal time alone is kept at once; what moves the weeks is shown before and after first. */
function splTuneAsk(sc){
  const p=stpOn(sc); if(!p)return null;
  uiFormKeep();const N=splTuneNow(p), sec=sc==='run'?splGoalSec(N.goal):0;
  if(sec<0){toast(t('splan.goalBad'),{kind:'warn'});return null}
  if(N.date<=today()){toast(t('splan.qDate'),{kind:'warn'});return null}
  if(N.date>stpLast()){toast(t('splan.dateFar',{date:splDay(stpLast())}),{kind:'warn'});return null}
  const was=splTuneNow(Object.assign({},p,{rev:-1})), goal=sc==='run'?Object.assign({},p.goal,{sec:sec||null}):p.goal, paced=(N.c.own.kinds||[]).indexOf('pace')>=0&&goal.sec!==p.goal.sec;
  const bare=c=>JSON.stringify(Object.assign({},c,{goal:0})), moves=N.date!==p.to||bare(was.c)!==bare(N.c)||paced, a=moves?stpAgain(p,Object.assign({},N.c,{date:N.date,goal})):null;
  if(moves&&!a){toast(t('splan.againNone'),{kind:'warn'});return null}
  return{p,a,moves,goal};
}
function splTuneSave(sc){
  const r=splTuneAsk(sc); if(!r)return;
  if(!r.moves){splTuneDo(sc);return}
  splCompare(r.p,r.a,t('splan.againT'),uiBtn(t('splan.apply'),"splTuneDo('"+sc+"')",'primary'),1);
}
function splTuneDo(sc){
  const r=splTuneAsk(sc);closeSheet(); if(!r)return; const p=r.p, x=stpRace(p);
  uiFormDone(splTuneId(p));
  if(r.a){
    if(x&&x.date!==r.a.patch.to)calSet(x.id,{date:r.a.patch.to});
    (r.a.patch.own.add||[]).forEach(y=>calPut({date:y.date,sport:sc,kind:'race',dist:y.km,name:'',prio:y.prio==='train'?'train':'second'}));
    r.a.patch.own=Object.assign({},r.a.patch.own,{add:[]});
  }
  prepRebuild(p.id,Object.assign({goal:r.goal},r.a?r.a.patch:{}));if(p.multi)mspRelay(p.id);haptic('ok');navBack();toast(t('splan.changed'),{kind:'ok'});
}

/* ---------- a slider ---------- */
/* o: {id, label, unit, lo, hi, step, v, tick, sub, fmt, put}. The figure follows the finger; the choice is kept when it
   lets go. fmt: the name of a function that writes the figure. */
function splSlider(o){
  const at=v=>Math.round((v-o.lo)/Math.max(o.hi-o.lo,.001)*1000)/10, f=window[o.fmt||'splN'], edge=v=>'calc('+at(v)+'% + '+(12-at(v)*.24).toFixed(1)+'px)';
  return'<div class="card spw-s"><div><label for="'+o.id+'">'+esc(o.label)+'</label><output id="'+o.id+'_o">'+splSlideFig(f(o.v),o.unit)+'</output></div>'+
    '<div class="spw-tr">'+(o.tick!=null&&o.tick!==o.v?'<i style="left:'+edge(o.tick)+'" aria-hidden="true"></i>':'')+'<input type="range" class="spw-r" id="'+o.id+'" data-nodraft min="'+o.lo+'" max="'+o.hi+'" step="'+o.step+'" value="'+o.v+'" style="--at:'+at(o.v)+'%" aria-valuetext="'+esc(f(o.v)+(o.unit?' '+o.unit:''))+'" oninput="splSlide(this,\''+(o.fmt||'splN')+"','"+esc(o.unit||'')+'\')" onchange="'+uiAttr(o.put)+'"></div>'+
    '<small>'+esc(o.sub)+'</small></div>';
}
const splSlideFig=(v,unit)=>'<b>'+esc(v)+'</b>'+(unit&&/\d$/.test(v)?' '+esc(unit):'');
function splSlide(el,fmt,unit){
  const v=+el.value, f=window[fmt](v);el.style.setProperty('--at',(v-el.min)/(el.max-el.min)*100+'%');
  document.getElementById(el.id+'_o').innerHTML=splSlideFig(f,unit);el.setAttribute('aria-valuetext',f+(unit?' '+unit:''));
}
/* The far end of a day's time is no limit. */
const splMinWk=v=>v>=STP_SCALE.WK[1]?t('spown.noLimit'):splMinTx(v), splMinWe=v=>v>=STP_SCALE.WE[1]?t('spown.noLimit'):splMinTx(v);
const splMinTx=v=>v<60?t('splan.minN',{n:v}):Math.floor(v/60)+':'+String(v%60).padStart(2,'0');
const splEndTx=v=>String(Math.round(v));
Object.assign(window,{splN,splMinWk,splMinWe,splEndTx});

/* ---------- the week ---------- */
/* What else stands on a day of this week: strength, other sports. {name, ic, sport, min, x} */
function splOther(p){
  const ws=weekStart(today()), out={};
  calItems(ws,addDays(ws,6),'all').filter(i=>i.plan&&i.st!=='skipped'&&!i.plan.skip&&!(i.plan.prep&&i.plan.prep.id===p.id)&&i.plan.kind!=='race').forEach(i=>{
    const x=i.plan, g=x.src==='meso', m=g&&(ST.mesos||[]).find(y=>y.id===x.meso.id), d=m&&m.days[x.meso.d], sp=calModeOf(i);
    (out[wdOf(i.date)]=out[wdOf(i.date)]||[]).push({sport:sp,ic:smoIc(sp),name:g?t('splan.gym'):calName(x),sub:d?dayBare(d.name):'',min:calPlan(x).min});
  });
  return out;
}
const splWeekKinds=(p,c,w)=>{const k={};(w.slots||[]).forEach(s=>{if(c.days.indexOf(s.d)>=0)k[s.d]=s.k});c.days.forEach(d=>{if(!k[d])k[d]='easy'});return k};
function viewSplanWeek(q){
  const sc=splSc(q), p=stpOn(sc), b=sc==='bike'; if(!p||p.to<today())return splEmpty(sc);
  const T=splTuned(p), c=T.c, w=stpTypical(Object.assign({},p,{days:c.days}),T.weeks), other=splOther(p), kinds=splWeekKinds(p,c,w), own=c.own; let n=0;
  const rows=[0,1,2,3,4,5,6].map(d=>{
    const s=(w.slots||[]).find(y=>y.d===d), k=kinds[d], o=other[d]||[]; n+=(k?1:0)+o.length;
    const more=l=>l.length?t('spown.andAlso',{what:l.map(y=>y.name.toLowerCase()).join(', ')}):'', tap='onclick="splWeekTap(\''+sc+"',"+d+')"';
    const box=k?'<button type="button" class="spw-b" data-sortbox '+tap+'><span class="ic">'+icon(sc,22)+'</span><span><b>'+esc(s?splSlotName(s,sc):splName(k,sc))+'</b><small>'+esc([s?splKm(s.km):'',more(o)].filter(Boolean).join(', '))+'</small></span>'+(s?'<em>'+esc(splMinTx(s.min))+'</em>':'')+icon('drag',18)+'</button>':
      o.length?'<button type="button" class="spw-b" data-sortbox'+sportAttr(o[0].sport)+' '+tap+'><span class="ic">'+icon(o[0].ic,22)+'</span><span><b>'+esc(o[0].name)+'</b><small>'+esc([o[0].sub,more(o.slice(1))].filter(Boolean).join(', '))+'</small></span>'+(o[0].min>0?'<em>'+esc(splMinTx(Math.round(o[0].min)))+'</em>':'')+'</button>':
      '<button type="button" class="spw-b no" data-sortbox '+tap+'><span>'+esc(t('spown.rest'))+'</span>'+icon('plus',18)+'</button>';
    return'<div data-sortrow'+(k?'':' data-fixed')+'><span class="d">'+esc(splWdN(d))+'</span>'+box+'</div>'}).join('');
  const K=STP_SCALE.WK, E=STP_SCALE.WE, slide=(id,h,S,v,fmt,key)=>splSlider({id,label:t(h),lo:S[0],hi:S[1],step:S[2],v:v||S[1],fmt,sub:t(v?'spown.timeSub':'spown.timeOff'),put:"splTimePut('"+sc+"','"+key+"',+this.value)"});
  return splWrap(sc,{title:t('spown.yourWeek'),body:'<div class="spw"><div class="k-group"><div class="spw-l"><span>'+esc(t('spown.drag'))+'</span><span>'+esc(t('spown.wktN',{n}))+'</span></div><div class="spw-w" data-sort="splWeekDrop" data-sortswap data-sortarg="'+sc+'">'+rows+'</div></div>'+
    slide('spw_wk','spown.timeWk',K,own.tWk,'splMinWk','tWk')+slide('spw_we','spown.timeWe',E,own.tWe,'splMinWe','tWe')+((own.tWk||own.tWe)&&T.a&&!T.a.b.ok?'<p class="spl-p">'+esc(t('spown.timeShort'))+'</p>':'')+'</div>',
    bar:uiBtn(t('spown.ready2'),'navBack()','primary grow')});
}
function splTimePut(sc,k,v){splOwnPut(sc,{[k]:v<STP_SCALE[k==='tWk'?'WK':'WE'][1]?v:null})}
/* The week as {day: kind} into the draft; refused with a word when fast work would stand the day before the long one. */
function splWeekPut(sc,r){
  if(r.no){if(r.no==='eve')toast(t('spown.eve'),{kind:'warn'});render();return}
  if(r.days.length<2){toast(t('splan.twoDays'),{kind:'warn'});return}
  const p=stpOn(sc), own=splTuneNow(p).c.own;
  splTunePut(sc,{st_days:r.days.join(','),st_long:r.longOn==null?'auto':String(r.longOn),st_own:splOwnTx(Object.assign({},own,{fastOn:r.fastOn==null?own.fastOn:r.fastOn}))});
}
function splWeekGet(sc){const p=stpOn(sc);if(!p)return null;const T=splTuned(p), w=stpTypical(Object.assign({},p,{days:T.c.days}),T.weeks);return{p,c:T.c,w,k:splWeekKinds(p,T.c,w)}}
function splWeekDrop(sc,a,b){
  const G=splWeekGet(sc); if(!G)return; if(!G.k[a]){toast(t('spown.other'),{kind:'warn'});render();return}
  splWeekPut(sc,stpWeekMove(G.w,G.c.days,a,b));
}
function splWeekTap(sc,d){
  const G=splWeekGet(sc); if(!G)return; const k=G.k[d], b=sc==='bike', row=(ic,h,go)=>uiRow({raw:true,pic:uiPic(ic),label:esc(h),onclick:go}), all=[0,1,2,3,4,5,6];
  if(!k){sheet('<h3>'+esc(splWdLong(d))+'</h3>'+uiList([row('plus',t(splS(sc,'spown.addHere_run','spown.addHere_bike','spown.addHere_swim')),"splWeekSet('"+sc+"',"+d+",'easy')")]));return}
  sheet('<h3>'+esc(splWdLong(d)+', '+splName(k,sc).toLowerCase())+'</h3><p class="muted sm">'+esc(t('spown.moveTo'))+'</p><div class="spl-days">'+all.map(x=>'<button type="button" aria-label="'+esc(splWdLong(x))+'"'+(x===d?' aria-pressed="true" disabled':'')+' onclick="closeSheet();splWeekDrop(\''+sc+"',"+d+','+x+')">'+esc(splWdN(x))+'</button>').join('')+'</div>'+
    uiList([k==='long'?(G.c.longOn==null?'':row('repeat',t('spown.longAuto'),"closeSheet();splTunePut('"+sc+"',{st_long:'auto'})")):row('target',t('spown.makeLong'),"splWeekSet('"+sc+"',"+d+",'long')"),k==='tempo'||k==='int'||k==='long'?'':row(sc,t('spown.makeFast'),"splWeekSet('"+sc+"',"+d+",'tempo')"),G.c.days.length>2?row('minus',t(splS(sc,'spown.takeOff','spown.takeOffB','spown.takeOffS')),"splWeekSet('"+sc+"',"+d+",'')"):''].filter(Boolean)));
}
/* One day given a kind, or taken out: the long and the fast one leave the day they stood on. */
function splWeekSet(sc,d,v){
  closeSheet();const G=splWeekGet(sc); if(!G)return; const k=Object.assign({},G.k), hard=x=>x==='tempo'||x==='int';
  if(v==='tempo'&&!Object.keys(k).some(x=>hard(k[x]))){toast(t('spown.fastNone'),{kind:'warn'});return}
  if(v==='long')Object.keys(k).forEach(x=>{if(k[x]==='long')k[x]='easy'}); if(v==='tempo'){const x=Object.keys(k).find(y=>hard(k[y]));k[x]='easy'}
  if(v)k[d]=v;else delete k[d];
  splWeekPut(sc,stpWeekOfKinds(k));
}

/* ---------- for the experienced ---------- */
/* Small drawings of a workout: [width, height] bars, or a hill. They take the colour of the tile. */
const splDraw=l=>{const T=l.reduce((a,x)=>a+x[0],0);let x=0;return'<svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">'+l.map(([w,h])=>{const W=w/T*100, o='<rect x="'+x.toFixed(1)+'" y="'+(36-h*36).toFixed(1)+'" width="'+Math.max(1.5,W-2).toFixed(1)+'" height="'+(h*36).toFixed(1)+'" rx="1.5" fill="currentColor"/>';x+=W;return o}).join('')+'</svg>'};
const splDrawP=d=>'<svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="currentColor"/></svg>';
const SPL_KIND={tempo:['spown.kTempo','spown.kTempoS'],int:['spown.kInt','spown.kIntS'],hill:['spown.kHill','spown.kHillS'],fart:['spown.kFart','spown.kFartS'],pace:['spown.kPace','spown.kPaceS']};
const SPL_DRAW={tempo:()=>splDraw([[3,.3],[5,.8],[2,.3]]),int:()=>splDraw([[3,.3],[1,1],[.7,.2],[1,1],[.7,.2],[1,1],[.7,.2],[1,1],[2,.3]]),hill:()=>splDrawP('M0 36V29C6 27 8 7 14 7S20 29 26 29S32 5 38 5S44 29 50 29S56 7 62 7S68 29 74 29S80 9 86 9S94 27 100 29V36Z'),
  fart:()=>splDraw([[2,.3],[1,.8],[1.5,.35],[.6,1],[1,.3],[2,.65],[1,.3],[.5,.95],[1.5,.3]]),pace:()=>splDraw([[2,.3],[3,.68],[1,.3],[3,.68],[1.5,.3]])};
const SPL_AIMN={pace:'spown.aPace',watt:'spown.aWatt',pulse:'spown.aPulse',min:'spown.aFeel'}, splAimNow=(p,own)=>stpBy(p.sports[0],today(),own.aim);
/* A tile with a drawing. radio: one of a few; else it is on or off by itself. */
const splTile=(o)=>'<button type="button" class="spw-t"'+(o.radio?' role="radio" aria-checked="':' aria-pressed="')+!!o.on+'"'+(o.shut?' aria-disabled="true"':'')+' onclick="'+uiAttr(o.go)+'">'+(o.pic||'')+'<b>'+esc(o.b)+'</b><small>'+esc(o.s)+'</small></button>';
const splTiles3=(label,l,n)=>'<div class="spw-g'+(n||3)+'"'+(label?' role="radiogroup" aria-label="'+esc(label)+'"':'')+'>'+l.join('')+'</div>';
const splSay=k=>"toast(t('"+k+"'),{kind:'warn'})";
function viewSplanPro(q){
  const sc=splSc(q), p=stpOn(sc); if(!p||p.to<today())return splEmpty(sc);
  const tab=scopeOf('splan.pro',['len','fast','ev'],'len'), T=splTuned(p), own=T.c.own, ahead=T.weeks.filter(w=>addDays(w.from,6)>=today()), S=stpSplit(ahead), all=S.easy+S.tempo+S.int, nEv=splEvents(p,own).length;
  const fig=tab==='len'?[splN(Math.max(...splKms(p,T.weeks))),t('spown.peakKm')]:tab==='fast'?[Math.round((S.tempo+S.int)/Math.max(1,all)*100)+' %',t('spown.fastPc')]:[t('spown.eventsN',{n:nEv}),''];
  return splWrap(sc,{title:t('spown.pro'),body:'<div class="spw">'+splRtCard(T,'<div class="spw-hd"><span>'+esc(t('spown.wk',{n:T.weeks[splNow(p)].w}))+'</span><span><b>'+esc(fig[0])+'</b>'+(fig[1]?' '+esc(fig[1]):'')+'</span></div>')+
    uiSeg({key:'splan.pro',id:'splpro',label:t('spown.pro'),cur:tab,fit:true,items:[['len',t('spown.tLen')],['fast',t('spown.tFast')],['ev',t('spown.tEv')]]})+
    (tab==='len'?splProLen(sc,p,T):tab==='fast'?splProFast(sc,p,T):splProEv(sc,p,T))+'</div>',bar:uiBtn(t('spown.ready2'),'navBack()','primary grow')});
}
function splProLen(sc,p,T){
  const own=T.c.own, R=stpSpan(p,Object.assign({},T.c,{date:splTuneDate(p,T.N)})), b=sc==='bike';
  const one=(id,h,r,key)=>r.hi-r.lo<R.step?'':splSlider({id,label:t(h),unit:t('spown.km'),lo:r.lo,hi:r.hi,step:R.step,v:clamp(r.v,r.lo,r.hi),tick:r.adv,sub:own[key]?t('spown.advises',{v:splKm(r.adv)}):t('spown.asPlan'),put:"splOwnPut('"+sc+"',{"+key+':+this.value==='+r.adv+'?null:+this.value})'});
  const lt=(v,k)=>splTile({radio:1,on:(own.light||4)===v,b:t(v===3?'spown.each3':'spown.each4'),s:t(v===3?'spown.each3S':'spown.each4S'),pic:splDraw(k.map(h=>[1,h])),go:"splOwnPut('"+sc+"',{light:"+(v===3?3:null)+'})'});
  return one('spw_long',splS(sc,'spown.far_run','spown.far_bike','spown.far_swim'),R.long,'longMax')+one('spw_easy',splS(sc,'spown.ord_run','spown.ord_bike','spown.ord_swim'),R.easy,'easyMax')+
    splGroup(t('spown.lightT'),splTiles3(t('spown.lightT'),[lt(4,[.6,.75,.92,.5,.8,.95,1,.6]),lt(3,[.65,.85,.5,.75,.95,.55,.85,1])],2));
}
function splProFast(sc,p,T){
  const own=T.c.own, by=splAimNow(p,own), max=stmFastMax(stmMode(p),p.level,p.pain,T.c.days), cur=T.c.fast==null?'auto':String(Math.min(T.c.fast,max)), pace=stpPacePc(sc,by,T.c.goal), on=own.kinds||[];
  const kinds=Object.keys(SPL_KIND).filter(k=>sc==='run'||k!=='pace'&&k!=='hill').map(k=>{const shut=k==='pace'&&!pace;
    return splTile({on:on.indexOf(k)>=0&&!shut,shut,b:t(SPL_KIND[k][0]),s:t(SPL_KIND[k][1]),pic:SPL_DRAW[k](),go:shut?splSay('spown.paceNo'):"splKindTap('"+sc+"','"+k+"')"})});
  const firm=stpFirmOk({own:{longKind:'finish'},base:{level:p.level},pain:p.pain}), lk=firm?own.longKind:null;
  const lt=(v,b,s,pic)=>splTile({radio:1,on:lk===v,shut:!!v&&!firm,b:t(b),s:t(s),pic,go:v&&!firm?splSay('spown.firmNo'):"splOwnPut('"+sc+"',{longKind:"+(v?"'"+v+"'":'null')+'})'});
  const first=sc==='bike'?'watt':'pace', has={pace:stpThr(sc==='swim'?'swim':'run')>0,watt:thrAt('power','bike',today())>0,pulse:thrAt('hr',sc,today())>0,min:true};
  const aim=(k)=>splTile({radio:1,on:by===k,shut:!has[k],b:t(SPL_AIMN[k]),s:k==='min'?t('spown.aFeelS'):has[k]?splAim(k,STP_AIM[k].tempo,sc,today()):t('spown.aNoS'),go:has[k]?"splOwnPut('"+sc+"',{aim:"+(k===first?'null':"'"+k+"'")+'})':splSay('spown.aNo')});
  return splGroup(t('splan.fastSub'),uiSeg({id:'splfast',label:t('splan.fastT'),cur,fit:true,act:"splFastPut('"+sc+"',{v})",items:[['auto',t('spown.aAuto')],['0','0'],['1','1'],['2','2']]}))+
    splGroup(t('spown.turns'),splTiles3('',kinds)+'<p class="spl-note">'+esc(t('spown.turnsSub'))+'</p>',on.length?t('spown.chosenN',{n:on.length}):t('spown.planTurns'))+
    splGroup(t(splS(sc,'spown.farT_run','spown.farT_bike','spown.farT_swim')),splTiles3(t('spown.farT_run'),[lt(null,'spown.fEven','spown.fEvenS',splDraw([[10,.4]])),lt('finish','spown.fFin','spown.fFinS',splDrawP('M0 36V24C40 24 60 23 72 18S92 5 100 4V36Z')),lt('tempo','spown.fTempo','spown.fTempoS',splDraw([[3,.35],[1.6,.7],[1,.35],[1.6,.7],[1,.35],[1.6,.7],[1.6,.35]]))]))+
    splGroup(t('spown.leadT'),splTiles3(t('spown.leadT'),[aim(first),aim('pulse'),aim('min')]));
}
function splFastPut(sc,v){
  const p=stpOn(sc); if(!p)return; const c=splTuneNow(p).c;
  if(v==='2'&&stmFastMax(stmMode(p),p.level,p.pain,c.days)<2){toast(t(p.level==='new'?'splan.fastNew':p.pain?'splan.fastPain':'splan.fastDays'),{kind:'warn'});return}
  splTunePut(sc,{st_fast:v});
}
function splKindTap(sc,k){
  const p=stpOn(sc); if(!p)return; const l=(splTuneNow(p).c.own.kinds||[]).slice(), i=l.indexOf(k);if(i>=0)l.splice(i,1);else l.push(k);
  splOwnPut(sc,{kinds:l.length?l:null});
}
/* Starts on the way, in the calendar or only in the draft, and days away. [{date, k, …}] */
function splEvents(p,own){
  const sc=p.sports[0], T=today(), race=String(p.race||'').slice(2);
  return calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sc&&x.id!==race&&x.date>=T&&x.date<p.to&&x.dist>0).map(x=>({date:x.date,k:'race',km:x.dist,id:x.id,name:x.name,prio:x.prio}))
    .concat(own.add.map((x,i)=>({date:x.date,k:'add',km:x.km,i,prio:x.prio})),own.away.map((x,i)=>({date:x.from,k:'away',a:x,i})).filter(x=>x.a.to>=T)).sort((a,b)=>a.date<b.date?-1:1);
}
const splPlus=(k,go)=>'<button type="button" class="k-btn" onclick="'+uiAttr(go)+'">'+icon('plus',18)+'<span>'+esc(t(k))+'</span></button>';
function splProEv(sc,p,T){
  const own=T.c.own, l=splEvents(p,own), E=STP_SCALE.END, wk=d=>t('spown.wk',{n:T.weeks[stpWeekOf({weeks:T.weeks},d)].w}), del=(k,i)=>'<button type="button" class="iconbtn plain" aria-label="'+esc(t('spown.remove'))+'" onclick="splEvOff(\''+sc+"','"+k+"',"+i+')">'+icon('trash',18)+'</button>';
  const row=e=>{const tag=e.k==='race'?'button type="button" onclick="'+uiAttr("go('calItem',{id:"+calArg(e.id)+'})')+'"':'div', a=e.a;
    const sub=e.k==='away'?t(a.run?'spown.evShort':'spown.evNo',{dates:splDay(a.from)+' – '+splDay(a.to)}):splDay(e.date)+', '+seaHowWord(e.prio==='train'?'train':'second').toLowerCase()+(e.k==='add'?', '+t('spown.evAdd'):'');
    return'<'+tag+' class="spw-b"><span class="ic"'+(e.k==='away'?' style="color:var(--fg)"':'')+'>'+icon(e.k==='away'?'calendar':'target',22)+'</span><span><b>'+(e.name?'<span translate="no">'+esc(e.name)+'</span>':esc(e.k==='away'?t('spown.evAway'):t('spown.evRace',{what:splWhat(e.km)})))+'</b><small>'+esc(sub)+'</small></span><em>'+esc(wk(e.date))+'</em>'+(e.k==='race'?icon('fwd',14):del(e.k,e.i))+'</'+(e.k==='race'?'button':'div')+'>'};
  const w=own.warm==null?10:own.warm, c=own.cool==null?10:own.cool, auto=own.warm==null&&own.cool==null, end=(id,h,s,v,key)=>splSlider({id,label:t(h),unit:t('spown.min'),lo:E[0],hi:E[1],step:E[2],v:clamp(v,E[0],E[1]),fmt:'splEndTx',sub:t(auto?'spown.warmAuto':s),put:"splOwnPut('"+sc+"',{"+(key==='warm'?'warm:+this.value,cool:'+c:'cool:+this.value,warm:'+w)+'})'});
  return'<div class="spw-ev">'+(l.map(row).join('')||'<p class="spl-p">'+esc(t('spown.evNone'))+'</p>')+'</div><div class="spw-g2">'+splPlus('spown.addRace',"go('splanEvent',{sc:'"+sc+"',k:'race'})")+splPlus('spown.addAway',"go('splanEvent',{sc:'"+sc+"',k:'away'})")+'</div>'+
    end('spw_warm','spown.warm','spown.warmS',w,'warm')+end('spw_cool','spown.cool','spown.coolS',c,'cool');
}
function splEvOff(sc,k,i){const p=stpOn(sc);if(!p)return;const own=splTuneNow(p).c.own, key=k==='add'?'add':'away';splOwnPut(sc,{[key]:own[key].filter((_,j)=>j!==i)})}

/* ---------- a start on the way, days away ---------- */
const splEvId=(p,k)=>'splanEvent:'+p.sports[0]+':'+k+':'+p.id;
function viewSplanEvent(q){
  const sc=splSc(q), p=stpOn(sc), away=(q||{}).k==='away'; if(!p||p.to<today())return splEmpty(sc);
  const d=(id,h,v)=>'<label class="k-field spl-line"><span class="k-flabel">'+esc(t(h))+'</span><input type="date" id="'+id+'" oninput="uiDirty(this)" min="'+addDays(today(),1)+'" max="'+addDays(p.to,-2)+'" value="'+(v||'')+'"></label>';
  const f=(formDraftOf(splEvId(p,away?'away':'race'))||{}).f||{}, run=f.se_run!=='0', how=f.se_prio==='train'?'train':'second';
  /* how it is run (domain/season.js): for a result, or as a workout */
  const pick=k=>'<button type="button" role="radio" aria-checked="'+(how===k)+'" class="spw-b" onclick="splEvHow(\''+k+'\')"><span class="ic">'+seaIco(k,sc)+'</span><span><b>'+esc(seaHowWord(k))+'</b><small>'+esc(seaHowSay(k))+'</small></span>'+(how===k?icon('check',18):'')+'</button>';
  return splWrap(sc,{title:t(away?'spown.awayT':'spown.raceT'),body:'<div id="splform" class="spw">'+
    (away?uiList([d('se_from','spown.awayFrom'),d('se_to','spown.awayTo')])+uiHidden('se_run',run?'1':'0')+uiSeg({id:'sprun',label:t('spown.awayT'),cur:run?'1':'0',act:"splAwayRun({v})",items:[['1',t('spown.awayRun')],['0',t('spown.awayOff')]]})+'<p class="spl-p">'+esc(t('spown.awaySub'))+'</p>':
      '<div class="card spl-form">'+uiField({id:'se_km',label:t('spown.raceKm'),mode:'decimal',value:''})+'</div>'+uiList([d('se_date','splan.date')])+'<p class="spl-p">'+esc(t('spown.raceSub',{date:splDay(p.to)}))+'</p>'+
      uiHidden('se_prio',how)+splGroup(t(sc==='bike'?'season.how_bike':'season.how'),'<div class="sea-pick" role="radiogroup" aria-label="'+esc(t(sc==='bike'?'season.how_bike':'season.how'))+'">'+pick('second')+pick('train')+'</div>'))+'</div>',
    bar:uiBtn(t('spown.add'),"splEvPut('"+sc+"','"+(away?'away':'race')+"')",'primary grow k-idle',' data-save')});
}
function splEvHow(v){
  const p=stpOn(splSc(splTop())); if(!p)return;
  formDraftPut(splEvId(p,'race'),Object.assign({},(uiFormFields('#splform')||{}).f,{se_prio:v}));haptic('tap');render();
}
function splAwayRun(v){
  const p=stpOn(splSc(splTop())); if(!p)return;
  formDraftPut(splEvId(p,'away'),Object.assign({},(uiFormFields('#splform')||{}).f,{se_run:v}));haptic('tap');render();
}
function splEvPut(sc,k){
  const p=stpOn(sc), v=id=>(document.getElementById(id)||{}).value||'', T=today(); if(!p)return; const own=splTuneNow(p).c.own; let o;
  if(k==='away'){
    const a={from:v('se_from'),to:v('se_to'),run:v('se_run')==='0'?0:1};
    if(!calDay(a.from)||!calDay(a.to)||a.from<=T||a.to<a.from||a.to>=addDays(p.to,-1)||dayGap(a.from,a.to)>=STP_SCALE.AWAY){toast(t('spown.awayBad',{n:STP_SCALE.AWAY}),{kind:'warn'});return}
    o={away:own.away.concat(a)};
  }else{
    const km=decNum(v('se_km')), date=v('se_date'); if(!(km>0)||km>p.goal.km||!calDay(date)||date<=T||date>=addDays(p.to,-6)){toast(t('spown.raceBad',{km:splN(p.goal.km),date:splDay(addDays(p.to,-6))}),{kind:'warn'});return}
    o={add:own.add.concat({date,km,prio:v('se_prio')==='train'?'train':'second'})};
  }
  uiFormDone(splEvId(p,k));NAV.pop();splOwnPut(sc,o);
}

/* ---------- the whole plan by days ---------- */
function splWhole(p){
  const sp=p.sports[0], hrs=sp==='bike', l=p.weeks.map((w,i)=>hrs?bkfMin(w)/60:splWkKm(p,i)), now=splNow(p), gym=stpGym().days, n=v=>splN(v).replace(/[.,]5$/,'½'), begun=today()>=p.from;
  const cell=(w,i,d)=>{
    const s=(w.slots||[]).find(y=>y.d===d), race=i===p.weeks.length-1&&d===wdOf(p.to), say=x=>' aria-label="'+esc(t('spown.cell',{w:w.w,day:splWdN(d),what:x}))+'" role="img"';
    if(race)return'<i class="lg" style="--m:var(--fg)"'+say(t('splan.race')+' '+splKm(p.goal.km))+'>'+n(Math.round(p.goal.km))+'</i>';
    if(s)return'<i class="'+(s.k==='long'?'lg':'')+'" style="--m:'+(s.k==='easy'?'color-mix(in srgb,var(--sport) 45%,var(--tile))':'var(--sport)')+'"'+say(splSlotName(s,sp)+' '+splKm(s.km))+'>'+n(s.km)+'</i>';
    return gym.indexOf(d)>=0&&i>=now?'<i style="--m:var(--mode-gym)"'+say(t('splan.gym'))+'></i>':'<i aria-hidden="true"></i>';
  };
  const key=(c,k)=>'<span><i style="background:'+c+'"></i>'+esc(t(k))+'</span>';
  return'<div class="spw"><div class="card"><div class="spw-hd"><b>'+esc(splPlanName(p))+'</b><span>'+esc(splDay(p.to))+'</span></div>'+splRoute(l,{now:begun?now:0,h:140,ic:sp,id:'all',label:hrs?t('bkfree.hours',{a:bkfHM(l[0]*60),b:bkfHM(Math.max(...l)*60)}):splRtAria(l)})+(hrs?'<div class="spw-ax"><span>'+esc(t('bkfree.perWeek'))+'</span><span>'+(stfRaced(p)?esc(t('bkfree.start')):'')+'</span></div>':sp==='swim'?'<div class="spw-ax"><span>'+esc(t('swfree.perWeek'))+'</span><span>'+(stfRaced(p)?esc(t('swfree.start')):'')+'</span></div>':'')+'</div>'+
    '<div class="card"><div class="spw-x"><span class="h"></span>'+[0,1,2,3,4,5,6].map(d=>'<span class="h">'+esc(splWdN(d))+'</span>').join('')+'<span class="h k">'+esc(t('spown.km'))+'</span>'+
      p.weeks.map((w,i)=>'<span class="w'+(begun&&i===now?' now':'')+'">'+esc(t('spown.wk',{n:w.w}))+'</span>'+[0,1,2,3,4,5,6].map(d=>cell(w,i,d)).join('')+'<span class="k">'+esc(splN(splWkKm(p,i)))+'</span>').join('')+'</div>'+
      '<div class="spw-lg">'+key('var(--sport)','spown.lgHard')+key('color-mix(in srgb,var(--sport) 45%,var(--tile))','spown.lgEasy')+(gym.length?key('var(--mode-gym)','spown.lgGym'):'')+key('var(--fg)','spown.lgRace')+'</div></div></div>';
}

/* ---------- how it felt ---------- */
const SPL_FEEL={easy:'spown.fEasy',ok:'spown.fOk',hard:'spown.fHard'};
/* The fast part in words: 4 × 600 m, 20 min. */
const splFastPart=s=>{if(bkpIs(s))return bkpLen(s);const w=stpMain(s), n=Array.isArray(w[1])?w[0]:1, x=Array.isArray(w[1])?w[1][0]:w;return s.f==='fart'?t('spown.fartSub',{n}):n>1?t('splan.lenN',{n,len:splLen(x)}):splLen(x)};
function viewSplanFeel(q){
  const x=calGet((q||{}).id), p=x&&stpOn(x.sport); if(!p||!x.prep||x.prep.id!==p.id)return splEmpty(splSc({sc:x&&x.sport}));
  const sc=p.sports[0], o=spdOf(p,x), r=x.feel==='hard'?stpSofter(p):null, R=stpReady(p), pic={easy:'check',ok:'target',hard:'warn'};
  const bar=(h,a,b,tx)=>'<div class="spw-pr"><div class="spw-l"><b>'+esc(h)+'</b><span>'+esc(tx)+'</span></div><div class="spw-m"><i style="width:'+Math.min(100,Math.round(a/Math.max(b,.1)*100))+'%"></i></div></div>', of=l=>t('spown.ofKm',{a:splN(l[0]),b:splN(l[1])});
  return splWrap(sc,{title:t('spown.feelT'),body:'<div class="spw"><div><h2 class="spl-qh">'+esc(t('spown.feelQ'))+'</h2><p class="spl-p">'+esc(o.km>0?t('spd.nextLine',{name:o.name,km:splKm(o.km)}):o.name)+'</p></div>'+
    '<div class="spw-fl" role="radiogroup" aria-label="'+esc(t('spown.feelQ'))+'">'+STP_FEELS.map(k=>'<button type="button" role="radio" aria-checked="'+(x.feel===k)+'" onclick="splFeel('+calArg(x.id).replace(/"/g,'&quot;')+",'"+k+'\')">'+icon(pic[k],20)+'<span>'+esc(t(SPL_FEEL[k]))+'</span></button>').join('')+'</div>'+
    (r?'<div class="card spl-ask"><h3>'+esc(t('spown.softT'))+'</h3><p>'+esc(t('spown.softP',{date:splDay(r.date)}))+'</p><div class="spw-2"><div><small>'+esc(t('spown.was'))+'</small><b>'+esc(splFastPart(r.was))+'</b></div><div><small>'+esc(t('spown.willBe'))+'</small><b>'+esc(splFastPart(r.now))+'</b></div></div></div>':'')+
    splGroup(t('spown.readyT'),'<div class="card">'+bar(t(splS(sc,'spown.rLong_run','spown.rLong_bike','spown.rLong_swim')),R.long[0],R.long[1],of(R.long))+bar(t('spown.rWeek'),R.week[0],R.week[1],of(R.week))+(R.plan==null?'':bar(t('spown.rPlan'),R.plan,100,t('spown.ofPc',{a:R.plan})))+'</div>')+'</div>',
    bar:r?uiBtn(t('spown.keep'),'navBack()','grow')+uiBtn(t('spown.makeSoft'),"splSoft('"+sc+"')",'primary grow'):''});
}
function splFeel(id,v){const x=calGet(id);if(!x)return;stpFeelSet(id,x.feel===v?'':v);haptic('tap');render()}
function splSoft(sc){const p=stpOn(sc);if(p&&stpSofterDo(p)){haptic('ok');navBack();toast(t('spown.softDone'),{kind:'ok'})}}
if(typeof uiFormDef==='function'){
  uiFormDef('splanEvent',{get title(){return t('spown.pro')},open:function(f,id){const q=String(id).split(':'), sc=splSc({sc:q[1]});go('splan',{sc});go('splanEvent',{sc,k:q[2]})}});
}
