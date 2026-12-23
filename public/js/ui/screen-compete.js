/* OVERHUMAN — friend competitions: the board, the 1-on-1 Compare, the week result

   Ivan, 20 Dec, on the round-3 pictures:
     Compare — «A більш зрозуміліший і легше порівняти, тому лишимо варіант A.
       Можна його покращити трошки.» A list: one line of summary, each lift with
       one plain line («Дмитро попереду на 4%») and two number columns, the
       leader's number bold and larger; no bars, no ± kg.
     Board — «R3 board B… Мені подобаються обидва.» Two tabs, «План тижня» and
       «Ріст сили», percent only, one plain line under the top three saying what
       the percent is; your own card with your place and what the next place
       takes. «Усі N друзів» opens the rest in place (Ivan: B, in place), every
       place numbered («Номер місця кожному»): ties share a place, a person with
       no number this week has none and is never marked last.
     Week result — r3-4, «I like both of them»: winner and not-first.
     The plan — «Лише за згодою.»: a calm card asks once, on the board itself.

   The data: GET compete (worker/compete.js) — me and my friends, each with
   the sets they already share; my own row is drawn from this phone's sessions
   (fuller, and the same shape through toPayloadEx). The arithmetic is
   domain/compete.js. Choices kept as view keys: compete.tab, compete.all,
   compete.seen. The answer about the plan is a decision, settings.planShare
   {v:'yes'|'no', at} (SYNC_DECISIONS), mirrored to the server's consent. */

let COMPETE={data:undefined,busy:false,err:false};
let CPVS={handle:'',data:undefined,busy:false,err:false};
let CPPLANSENT=false;

/* ---------- the plan consent ---------- */
function cpShareRec(){const v=ST.settings&&ST.settings.planShare;return v&&typeof v==='object'&&(v.v==='yes'||v.v==='no')?v:null}
function cpShareOn(){const r=cpShareRec();return!!(r&&r.v==='yes')}
async function cpShareSet(yes){
  ST.settings.planShare={v:yes?'yes':'no',at:stampAt()};
  save();CPPLANSENT=false;
  if(!signedIn())return;
  try{await api('consents',{method:'POST',body:{kind:'plan',granted:!!yes,v:'1'}});if(yes)cpPlanPush()}
  catch(e){toast(t('compete.set.err'),{kind:'warn'})}
}
function cpAsk(yes){cpShareSet(yes==='1');render()}
function cpAskCard(){
  if(!signedIn()||cpShareRec())return'';
  return'<div class="cp-ask" role="group" aria-labelledby="cpaskh"><span class="cp-askh">'+uiPic('target')+'<b id="cpaskh">'+esc(t('compete.ask.title'))+'</b></span>'+
    '<p>'+esc(t('compete.ask.body'))+'</p>'+
    '<div class="cp-acts">'+uiBtn(t('compete.ask.no'),"cpAsk('0')",'')+uiBtn(t('compete.ask.yes'),"cpAsk('1')",'primary')+'</div>'+
    '<small>'+esc(t('compete.ask.later'))+'</small></div>';
}
/* Settings → Privacy: one row under «Хто бачить твої тренування», opening its switch. */
function cpShareRow(){
  if(!signedIn())return'';
  return'<button class="card idsum" id="p_plan" onclick="cpShareSheet()"><span class="grow" style="min-width:0">'+
    '<b>'+esc(t('compete.set.title'))+'</b><small>'+esc(t(cpShareOn()?'compete.set.on':'compete.set.off'))+'</small></span>'+icon('fwd',16)+'</button>';
}
function cpShareSheet(){
  sheet('<button class="backlink" onclick="setSheet()">‹ '+esc(t('crew.vis.settings'))+'</button><h3>'+esc(t('compete.set.title'))+'</h3>'+
    '<div class="visteen">'+switchRow(t('compete.set.switch'),cpShareOn(),'cpShareTap',{sub:t('compete.set.sub')})+'</div>');
}
function cpShareTap(on){cpShareSet(on==='1');cpShareSheet()}

/* This week's (and last week's) plan, sent while the consent stands. */
function cpPlanPush(){
  if(CPPLANSENT||!signedIn()||!cpShareOn())return;
  CPPLANSENT=true;
  const ws=weekStart(today()), weeks=[ws,addDays(ws,-7)].map(function(w){const p=cpMyPlan(w);return p?{week:w,sets:p.s,sessions:p.n}:null}).filter(Boolean);
  if(!weeks.length)return;
  api('compete/plan',{method:'POST',body:{weeks:weeks}}).catch(function(){CPPLANSENT=false});
}
/* The planned working sets and workouts of the calendar week starting `ws`:
   the active block's week that was trained in it, or the one it is on now. */
function cpMyPlan(ws){
  const m=(ST.mesos||[]).find(function(x){return x.active});
  if(!m||!m.days||!m.days.length)return null;
  const end=addDays(ws,6), s=(ST.sessions||[]).find(function(x){return x.mesoId===m.id&&x.date>=ws&&x.date<=end});
  if(!s&&ws<weekStart(today()))return null;
  const w=s&&s.week?s.week:mesoWeek(m);
  const sets=m.days.reduce(function(a,_,d){return a+dayTotal(m,d,w)},0);
  return sets>0?{s:sets,n:m.days.length}:null;
}

/* ---------- the data ---------- */
/* My sessions in the shape friends receive (worker/compete.js), from `from` on. */
function cpMineW(from,pr){
  return(ST.sessions||[]).filter(function(s){return s&&s.date&&(!from||s.date>=from)}).map(function(s){
    return{d:s.date,x:(s.entries||[]).map(function(e){
      if(pr){const o=toPayloadEx(e,s);return[o.id,o.rows.filter(function(r){return r.k!=='w'}).map(function(r){return[r.w,r.r,r.pr]}),o.asst?1:0]}
      const ex=typeof exById==='function'?exById(e.exId):null;
      return[e.exId,(e.sets||[]).filter(function(x){return x&&!x.warm&&x.done!==false&&(+x.reps||+x.w)}).map(function(x){return[+x.w||0,+x.reps||0,0]}),ex&&ex.asst?1:0];
    })};
  });
}
function cpSince(){return addDays(weekStart(today()),-84)}
function cpLoad(){
  if(COMPETE.data!==undefined||COMPETE.busy||!signedIn())return;
  COMPETE.busy=true;COMPETE.err=false;
  setTimeout(async function(){
    try{COMPETE.data=await api('compete?since='+cpSince())}catch(e){COMPETE.err=true}
    COMPETE.busy=false;
    if(NAV.length&&NAV[NAV.length-1].screen==='compete')renderBg();
  },0);
}
function cpRetry(){COMPETE.data=undefined;COMPETE.err=false;render()}
/* Everyone on the board, my row from this phone. */
function cpPeople(){
  const d=COMPETE.data; if(!d)return null;
  const me=(CL().user||{}).handle||'', since=cpSince();
  return(d.people||[]).map(function(p){
    if(p.me||p.handle===me){
      const plan={};
      if(cpShareOn()){const a=weekStart(today());[a,addDays(a,-7)].forEach(function(w){const x=cpMyPlan(w);if(x)plan[w]=x});}
      return{handle:p.handle||me,name:t('compete.you'),ava:p.ava,me:true,w:cpMineW(since,true),plan:plan};
    }
    return{handle:p.handle,name:p.name||p.handle,ava:p.ava,me:false,w:p.w||[],plan:p.plan||{}};
  });
}

/* ---------- pieces ---------- */
/* A lift in the reader's language (the catalogue's own name, as the feed names it). */
function cpExName(id){const e=typeof exById==='function'?exById(id):null;return e?exNameIn(e):String(id||'')}
/* The first word of a friend's name, as the pictures say it («Дмитро попереду на 4%»). */
function cpFirst(n){return String(n||'').trim().split(/\s+/)[0]||String(n||'')}
function cpAva(p,cls){return avaFor(p.handle,p.me?((CL().user||{}).name||p.handle):p.name,p.ava,cls||'')}
function cpPct(v){return v==null?'—':fmtNum(v)+'%'}
function cpGrowTxt(v){return v==null?'—':uiSigned(v)+'%'}
function cpRing(v){
  const f=Math.max(0,Math.min(1,(v||0)/100)), r=42, c=2*Math.PI*r;
  return'<span class="cp-ring" aria-hidden="true"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="'+r+'" class="tr"/>'+
    '<circle cx="48" cy="48" r="'+r+'" class="fl" stroke-dasharray="'+(f*c).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 48 48)"/></svg>'+
    '<b>'+cpPct(v)+'</b></span>';
}
/* Every place is numbered (Ivan, 20 Dec «Номер місця кожному»); one function, so the old
   «top 3 + you» rule is one line away if he asks for it back. */
function cpShowPlace(row){return row.place}
function cpWeekLine(ws){
  const end=addDays(ws,6), left=Math.max(0,Math.round((new Date(end+'T00:00:00')-new Date(today()+'T00:00:00'))/864e5));
  const fmt=function(s){return new Date(s+'T00:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'short'})};
  return'<div class="cp-week"><span>'+esc(fmt(ws)+' – '+fmt(end))+'</span><span>'+esc(left?t('compete.daysLeft',{n:left}):t('compete.lastDay'))+'</span></div>';
}
function cpPodium(rows,txt){
  const top=rows.filter(function(r){return r.v!=null}).slice(0,3);
  if(!top.length)return'';
  const order=top.length===3?[top[1],top[0],top[2]]:top.length===2?[top[1],top[0]]:[top[0]];
  return'<div class="cp-pod cp-pod'+top.length+'">'+order.map(function(p){
    const pl=cpShowPlace(p);
    return'<div class="cp-pc p'+pl+(p.me?' me':'')+'">'+cpAva(p)+'<b>'+(p.me?esc(p.name):usr(p.name))+'</b><span class="pv">'+txt(p.v)+'</span>'+
      (p.wk&&p.wk.kind==='usual'?'<small class="cp-pu">'+esc(t('compete.usualWeek'))+'</small>':'')+
      '<span class="cp-step" aria-label="'+esc(t('compete.place',{n:pl,of:rows.length}))+'">'+pl+'</span></div>'}).join('')+'</div>';
}
function cpRow(p,total,txt,meter,sub){
  const pl=cpShowPlace(p);
  return'<div class="cp-rk'+(p.me?' me':'')+'"><span class="cp-n">'+(pl==null?'':pl)+'</span>'+cpAva(p)+
    '<span class="cp-rm"><b>'+(p.me?esc(p.name):usr(p.name))+'</b>'+
    (meter&&p.v!=null?'<span class="cp-m" aria-hidden="true"><i style="width:'+Math.min(100,Math.max(0,p.v))+'%"></i></span>':'')+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+
    '<span class="cp-pct">'+txt(p.v)+'</span></div>';
}
function cpSetsTxt(wk){
  if(!wk||!wk.goal)return'';
  return t(wk.kind==='usual'?'compete.ofSetsUsual':'compete.ofSets',{a:wk.done,n:wk.goal.sets});
}
function cpMore(n,open){
  return'<button type="button" class="cp-more" aria-expanded="'+(open?'true':'false')+'" onclick="cpAllTap()">'+
    esc(open?t('compete.collapse'):t('compete.all',{n:n}))+icon(open?'up':'down',18)+'</button>';
}
/* The two view choices of the board, read back through these getters only. */
function cpTabOf(){return viewOf('compete.tab','plan')==='grow'?'grow':'plan'}
function cpAllOpen(){return viewOf('compete.all','0')==='1'}
function cpAllTap(){viewSet('compete.all',cpAllOpen()?'0':'1');render()}
function cpTab(v){viewSet('compete.tab',v==='grow'?'grow':'plan');render()}

/* ---------- the board ---------- */
function cpPlanRows(people,ws){
  return cpRank(people.map(function(p){const wk=cpWeek(p.w,p.plan,ws);return Object.assign({},p,{v:wk.pct,wk:wk})}));
}
function cpGrowRows(people){
  const d=today();
  return cpRank(people.map(function(p){const g=cpGrowth(p.w,d);return Object.assign({},p,{v:g?g.pct:null,gr:g})}));
}
function cpBoardPlan(people){
  const ws=weekStart(today()), rows=cpPlanRows(people,ws), me=rows.find(function(r){return r.me});
  let card;
  if(!me||me.v==null)card='<div class="cp-me"><div class="cp-meh">'+cpRing(0)+'<span class="grow"><b>'+esc(t('compete.yourWeek'))+'</b><span>'+esc(t('compete.weekNone'))+'</span></span></div></div>';
  else{
    const nx=cpNext(rows,me), need=nx?cpWeekNeed(me.wk,nx.v):null;
    const left=Math.max(0,Math.round((new Date(addDays(ws,6)+'T00:00:00')-new Date(today()+'T00:00:00'))/864e5));
    const step=nx&&need&&need.sets>0?'<div class="cp-need">'+uiPic('train')+'<span><b>'+esc(t('compete.needPlan',{n:need.sessions,p:nx.place}))+'</b>'+
        '<small>'+esc(t('compete.needPlanSub',{n:need.sets})+(left?' · '+t('compete.daysLeft',{n:left}):''))+'</small></span></div>'
      :!nx?'<div class="cp-need">'+uiPic('star')+'<span><b>'+esc(t('compete.firstNow'))+'</b><small>'+esc(t('compete.firstSub'))+'</small></span></div>':'';
    card='<div class="cp-me"><div class="cp-meh">'+cpRing(me.v)+'<span class="grow"><b>'+esc(t('compete.yourWeek'))+'</b><span>'+esc(cpSetsTxt(me.wk))+'</span>'+
      '<span class="cp-place">'+esc(t('compete.place',{n:me.place,of:rows.length}))+'</span></span></div>'+step+'</div>';
  }
  const sec='<div class="k-group"><div class="k-sec">'+esc(t('compete.top3'))+'</div>'+(cpPodium(rows,cpPct)||'<p class="cp-quiet">'+esc(t('compete.nobody'))+'</p>')+
    '<p class="cp-expl">'+esc(t('compete.expl.plan'))+'</p></div>';
  return{top:uiStack(cpWeekLine(ws),sec,card),rows:rows,txt:cpPct,meter:true,sub:function(r){return cpSetsTxt(r.wk)}};
}
function cpBoardGrow(people){
  const rows=cpGrowRows(people), me=rows.find(function(r){return r.me});
  let card;
  if(!me||me.v==null)card='<div class="cp-me"><div class="cp-meh"><span class="cp-fig">—<small>'+esc(t('compete.in4w'))+'</small></span><span class="grow"><b>'+esc(t('compete.yourGrow'))+'</b><span>'+esc(t('compete.growNone'))+'</span></span></div></div>';
  else{
    const nx=cpNext(rows,me), need=nx?cpGrowNeed(me.gr,nx.v-me.v):null;
    const lifts=me.gr.lifts.map(function(l){return cpExName(l.id)}).join(', ');
    const step=nx?'<div class="cp-need">'+uiPic('trendUp')+'<span><b>'+esc(t('compete.needGrow',{n:nx.v-me.v,p:nx.place}))+'</b>'+
        (need?'<small>'+esc(t('compete.needGrowSub',{kg:fmtNum(need.kg),lift:cpExName(need.id)}))+'</small>':'')+'</span></div>'
      :'<div class="cp-need">'+uiPic('star')+'<span><b>'+esc(t('compete.firstNow'))+'</b><small>'+esc(t('compete.firstGrow'))+'</small></span></div>';
    card='<div class="cp-me"><div class="cp-meh"><span class="cp-fig">'+esc(cpGrowTxt(me.v))+'<small>'+esc(t('compete.in4w'))+'</small></span>'+
      '<span class="grow"><b>'+esc(t('compete.yourGrow'))+'</b><span>'+esc(lifts)+'</span><span class="cp-place">'+esc(t('compete.place',{n:me.place,of:rows.length}))+'</span></span></div>'+step+'</div>';
  }
  const sec='<div class="k-group"><div class="k-sec">'+esc(t('compete.top3grow'))+'</div>'+(cpPodium(rows,cpGrowTxt)||'<p class="cp-quiet">'+esc(t('compete.noGrowth'))+'</p>')+
    '<p class="cp-expl">'+esc(t('compete.expl.grow'))+'</p></div>';
  return{top:uiStack(cpWeekLine(weekStart(today())),sec,card),rows:rows,txt:cpGrowTxt,meter:false,sub:null};
}

/* ---------- the week result ---------- */
function cpResultDue(people){
  const ws=weekStart(today()), last=addDays(ws,-7);
  /* By itself on Monday and Tuesday until «Рейтинг тижня» is tapped; any day from the row under the board. */
  const seen=viewOf('compete.seen','');
  if(seen!=='open'&&(today()>addDays(ws,1)||seen===last))return null;
  const rows=cpPlanRows(people,last), me=rows.find(function(r){return r.me});
  return me&&me.v!=null?{rows:rows,me:me,last:last}:null;
}
function cpResult(R,people){
  const me=R.me, win=me.place===1, wk=me.wk, last=R.last, mine=people.find(function(p){return p.me});
  const fmt=function(s){return new Date(s+'T00:00:00').toLocaleDateString(LOC(),{day:'numeric',month:'short'})};
  const usual=cpUsual(mine.w,last), vsUsual=usual&&usual.sets>0?Math.round((wk.done/usual.sets-1)*100):null;
  const recs=cpRecords(mine.w,last,addDays(last,6)), streak=cpStreak(mine.w,mine.plan,weekStart(today()),cpSince());
  const hero='<div class="cp-hero"><span class="cp-tag">'+icon(win?'star':'trendUp',16)+esc(t(win?'compete.res.first':'compete.res.yours'))+'</span>'+
    '<span class="cp-big">'+cpPct(me.v)+'</span><p>'+esc(t(wk.kind==='usual'?'compete.res.ofUsual':'compete.res.ofPlan'))+'</p>'+
    '<span class="cp-hm" aria-hidden="true"><i style="width:'+Math.min(100,me.v)+'%"></i></span>'+
    '<span class="cp-wk">'+esc(fmt(last)+' – '+fmt(addDays(last,6))+' · '+t('compete.ofSets',{a:wk.done,n:wk.goal.sets}))+'</span></div>';
  const stats='<div class="cp-resl"><div><span>'+esc(t('compete.res.sessions'))+'</span><b>'+esc(t('compete.res.of',{a:wk.sessions,b:wk.goal.sessions}))+'</b></div>'+
    '<div><span>'+esc(t('compete.res.streak'))+'</span><b>'+esc(streak?t('compete.res.weeks',{n:streak}):'—')+'</b></div>'+
    '<div><span>'+esc(t('compete.res.usual'))+'</span><b>'+esc(vsUsual==null?'—':uiSigned(vsUsual)+'%')+'</b></div></div>'+
    (recs.length?'<span class="cp-x">'+esc(recs.length===1?t('compete.res.record',{lift:cpExName(recs[0].id),kg:fmtNum(recs[0].w)}):(recs.length>3?t('compete.res.recordsMore',{list:recs.slice(0,3).map(function(r){return cpExName(r.id)}).join(', '),n:recs.length-3}):t('compete.res.records',{list:recs.map(function(r){return cpExName(r.id)}).join(', ')})))+'</span>':'');
  const top=R.rows.filter(function(r){return r.v!=null}).slice(0,3), inTop=top.some(function(r){return r.me});
  const third=top[top.length-1];
  const list=top.map(function(r){return cpRow(r,R.rows.length,cpPct,true,cpSetsTxt(r.wk))}).join('')+
    (inTop?'':cpRow(me,R.rows.length,cpPct,true,third?t('compete.res.toTop',{a:wk.done,b:wk.goal.sets,n:Math.max(0,third.v-me.v)}):cpSetsTxt(wk)));
  const goal=wk.kind==='plan'?(cpMyPlan(weekStart(today()))||{s:wk.goal.sets}).s:(cpUsual(mine.w,weekStart(today()))||wk.goal).sets;
  const gsub=wk.kind==='usual'?t('compete.res.goalUsual',{n:goal}):t(win?'compete.res.keepPlan':'compete.res.goalPlan',{n:goal});
  return uiStack('<div class="k-group"><div class="k-sec">'+esc(t('compete.res.last'))+'</div><div class="cp-card">'+hero+stats+'</div></div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('compete.res.top3'))+'</div><div class="k-list cp-list">'+list+'</div></div>',
    uiList([uiRow({label:esc(t('compete.res.goal')),raw:true,sub:esc(gsub),pic:uiPic('target')})]),
    '<div class="cp-acts">'+uiBtn(t('compete.res.share'),"cpShare('"+last+"')",'')+uiBtn(t('compete.res.board'),"cpSeen('"+last+"')",'primary cp-toboard')+'</div>');
}
function cpSeen(w){viewSet('compete.seen',w||'');render()}
/* ---------- Share your week (Ivan, 21 Dec) ----------
   The button used to send one bare line of text («Дуже погано і не професійно з share»).
   It now opens an editor of its own: the card as it will go, its style (B Number by
   default, A Ring, C Poster — ui/share-card.js), its shape, and what is on it. The
   choices are view keys (share.cp.style / fmt / off): how a picture looks is this
   phone's preference, not a decision another device has to share. */
function cpShare(w){go('cpShare',{w:String(w||'')})}
/* What last week was, as the card says it: only my own numbers. */
function cpShareData(people,last){
  const rows=cpPlanRows(people,last), me=rows.find(function(r){return r.me}), mine=people.find(function(p){return p.me});
  if(!me||me.v==null||!mine)return null;
  const wk=me.wk, usual=cpUsual(mine.w,last);
  return{pct:me.v,place:me.place,usual:wk.kind==='usual'?'usual':'plan',from:last,to:addDays(last,6),
    sets:[wk.done,wk.goal.sets],ses:[wk.sessions,wk.goal.sessions],
    vs:usual&&usual.sets>0?Math.round((wk.done/usual.sets-1)*100):null,
    recs:cpRecords(mine.w,last,addDays(last,6)).length};
}
function cpsStyle(){const v=viewOf('share.cp.style','B');return SHARE_CP_STYLES.indexOf(v)>=0?v:'B'}
function cpsFmt(){const v=viewOf('share.cp.fmt','post');return SHARE_FMT[v]?v:'post'}
function cpsOff(){return String(viewOf('share.cp.off','')).split(',').filter(function(k){return SHARE_CP_ITEMS.indexOf(k)>=0})}
function cpsShow(){const off=cpsOff(),o={};SHARE_CP_ITEMS.forEach(function(k){o[k]=off.indexOf(k)<0});return o}
function cpsSetStyle(v){viewSet('share.cp.style',SHARE_CP_STYLES.indexOf(v)>=0?v:'B');render()}
function cpsSetFmt(v){viewSet('share.cp.fmt',SHARE_FMT[v]?v:'post');render()}
function cpsTog(k,on){
  const off=cpsOff().filter(function(x){return x!==k});
  if(on!=='1')off.push(k);
  viewSet('share.cp.off',SHARE_CP_ITEMS.filter(function(x){return off.indexOf(x)>=0}).join(','));render();
}
function cpsTogRank(v){cpsTog('rank',v)}
function cpsTogSets(v){cpsTog('sets',v)}
function cpsTogSes(v){cpsTog('ses',v)}
function cpsTogUsual(v){cpsTog('usual',v)}
function cpsTogRecs(v){cpsTog('recs',v)}
function cpsTogDates(v){cpsTog('dates',v)}
const CPS_TOG={rank:'cpsTogRank',sets:'cpsTogSets',ses:'cpsTogSes',usual:'cpsTogUsual',recs:'cpsTogRecs',dates:'cpsTogDates'};
const CPS_LABEL={rank:'compete.sh.i.rank',sets:'compete.sh.i.sets',ses:'compete.sh.i.ses',usual:'compete.sh.i.usual',recs:'compete.sh.i.recs',dates:'compete.sh.i.dates'};
/* The words that go with the picture, with the link. A rank switched off is not in them either. */
function cpsText(d,show){
  const rank=show.rank&&d.place>=1&&d.place<=3, u=d.usual==='usual';
  return t(u?(rank?'compete.sh.textURank':'compete.sh.textU'):(rank?'compete.sh.textRank':'compete.sh.text'),{pct:fmtNum(d.pct),n:d.place})+'\nhttps://'+SHARE_CP_LINK;
}
function cpsSpec(d){return{kind:'compete',style:cpsStyle(),fmt:cpsFmt(),show:cpsShow(),d:d,title:'my-week'}}
/* The pictures are drawn after the screen is: the newest drawing goes in, an older one is let go.
   The last one stays on screen while the next is drawn, so a switch does not blank the preview. */
let CPS_N=0, CPS_PREV='', CPS_THUMB={};
function cpsDraw(d){
  const n=++CPS_N, spec=cpsSpec(d), tk=JSON.stringify(spec.show)+'|'+LANGUAGE();
  setTimeout(async function(){
    const blob=await shareBlob(spec);
    if(n!==CPS_N)return;
    const img=document.getElementById('cpsimg'); if(!img)return;
    const url=URL.createObjectURL(blob), was=CPS_PREV;
    img.src=url;CPS_PREV=url;img.closest('.cps-prev').classList.remove('wait');
    if(was)setTimeout(function(){try{URL.revokeObjectURL(was)}catch(e){}},500);
    for(const st of SHARE_CP_STYLES){
      const k=st+'|'+tk;
      if(!CPS_THUMB[k]){const cv=shareCanvas(Object.assign({},spec,{style:st,fmt:'post'}));CPS_THUMB[k]=cv.toDataURL('image/png')}
      if(n!==CPS_N)return;
      const el=document.querySelector('.cps-st[data-st="'+st+'"] img');if(el&&el.getAttribute('src')!==CPS_THUMB[k])el.src=CPS_THUMB[k];
    }
  },0);
}
async function cpsGo(btn){
  const d=cpsData(); if(!d)return;
  await uiBusy(btn,async function(){
    const spec=Object.assign(cpsSpec(d),{text:cpsText(d,cpsShow())});
    const how=await shareSend(spec);
    if(how==='saved'){
      let copied=false;try{await navigator.clipboard.writeText(spec.text);copied=true}catch(e){}
      toast(t(copied?'compete.sh.saved':'share.saved'),{kind:'ok'});
    }
  });
}
function cpsData(){
  const p=NAV.length?NAV[NAV.length-1].params||{}:{}, people=signedIn()?cpPeople():null;
  const last=/^\d{4}-\d\d-\d\d$/.test(p.w||'')?p.w:addDays(weekStart(today()),-7);
  return people?cpShareData(people,last):null;
}
function viewCpShare(){
  if(!signedIn())return'<div class="cp-root">'+uiScreen({title:t('compete.sh.title'),compact:true,body:'<p class="cp-quiet">'+esc(t('compete.signIn'))+'</p>'})+'</div>';
  cpLoad();
  if(COMPETE.err&&!cpPeople())return'<div class="cp-root">'+uiScreen({title:t('compete.sh.title'),compact:true,body:uiStack('<p class="cp-quiet">'+esc(t('compete.err'))+'</p>',uiBtn(t('compete.retry'),'cpRetry()',''))})+'</div>';
  const d=cpsData();
  if(!d)return'<div class="cp-root">'+uiScreen({title:t('compete.sh.title'),compact:true,body:uiWait(t('compete.loading'))})+'</div>';
  const st=cpsStyle(), fmt=cpsFmt(), show=cpsShow();
  /* An item with nothing to say is not offered: no place under 4th, no records, no usual week yet. */
  const has={rank:d.place>=1&&d.place<=3,sets:true,ses:true,usual:d.vs!=null,recs:d.recs>0,dates:true};
  const keep=CPS_PREV;
  const prev='<div class="cps-prev '+fmt+(keep?'':' wait')+'"><img id="cpsimg" alt="'+uiAttr(t('share.alt'))+'"'+(keep?' src="'+keep+'"':'')+'>'+(keep?'':uiWaitIn(t('share.drawing')))+'</div>';
  const styles='<div class="cps-styles">'+SHARE_CP_STYLES.map(function(k){
    return'<button type="button" class="cps-st'+(k===st?' on':'')+'" data-st="'+k+'" aria-pressed="'+(k===st)+'" onclick="cpsSetStyle(\''+k+'\')">'+
      '<img alt=""><span>'+esc(t(SHARE_CP_STYLE_KEY[k]))+'</span></button>'}).join('')+'</div>';
  const fmts=uiChips(Object.keys(SHARE_FMT).map(function(k){return[k,t(SHARE_FMT_KEY[k])]}),fmt,'cpsSetFmt');
  const sw='<div class="cps-sw">'+SHARE_CP_ITEMS.filter(function(k){return has[k]}).map(function(k){
    return switchRow(t(CPS_LABEL[k]),show[k],CPS_TOG[k],k==='rank'?{sub:t('compete.sh.i.rankSub')}:{})}).join('')+'</div>';
  const body=uiStack(prev,
    '<div class="k-group"><div class="k-sec">'+esc(t('compete.sh.style'))+'</div>'+styles+'</div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('share.format'))+'</div>'+fmts+'</div>',
    '<div class="k-group"><div class="k-sec">'+esc(t('compete.sh.show'))+'</div>'+sw+'</div>',
    '<p class="k-sub sharenote">'+esc(t('share.note'))+'</p>');
  cpsDraw(d);
  const can=!!(navigator.share&&typeof File==='function');
  return'<div class="cp-root">'+uiScreen({title:t('compete.sh.title'),compact:true,body:body,
    bar:uiBtn(t(can?'share.send':'share.save'),'cpsGo(this)','primary grow cps-go')})+'</div>';
}

function viewCompete(){
  const tab=cpTabOf();
  const seg=uiSeg({key:'compete.tab',items:[['plan',t('compete.tab.plan'),'target'],['grow',t('compete.tab.grow'),'trendUp']],cur:tab,label:t('compete.tabs'),act:'cpTab({v})'});
  let body;
  if(!signedIn())body='<p class="cp-quiet">'+esc(t('compete.signIn'))+'</p>';
  else{
    cpLoad();cpPlanPush();
    const people=cpPeople();
    if(COMPETE.err&&!people)body=uiStack('<p class="cp-quiet">'+esc(t('compete.err'))+'</p>',uiBtn(t('compete.retry'),'cpRetry()',''));
    else if(!people)body=uiWait(t('compete.loading'));
    else if(people.length<2)body=uiStack(cpAskCard(),'<p class="cp-quiet">'+esc(t('compete.noFriends'))+'</p>',uiBtn(t('compete.addFriends'),'clAddOpen()','primary'));
    else{
      const R=tab==='plan'?cpResultDue(people):null;
      if(R)body=uiStack(cpAskCard(),cpResult(R,people));
      else{
        const B=tab==='plan'?cpBoardPlan(people):cpBoardGrow(people), open=cpAllOpen();
        const lw=tab==='plan'?cpPlanRows(people,addDays(weekStart(today()),-7)).find(function(r){return r.me}):null;
        const back=lw&&lw.v!=null?uiList([uiRow({label:esc(t('compete.lastWeekRow')),raw:true,value:cpPct(lw.v),pic:uiPic('calendar'),chev:true,onclick:"cpSeen('open')",cls:'cp-lastweek'})]):'';
        const rest=B.rows.length>3?(open?uiStack(cpMore(B.rows.length,true),'<div class="k-list cp-list">'+B.rows.slice(3).map(function(r){return cpRow(r,B.rows.length,B.txt,B.meter,B.sub?B.sub(r):'')}).join('')+'</div>'):cpMore(B.rows.length,false)):'';
        body=uiStack(tab==='plan'?cpAskCard():'',B.top,rest,back);
      }
    }
  }
  return'<div class="cp-root">'+uiScreen({title:t('compete.title'),compact:true,body:uiStack(seg,body)})+'</div>';
}

/* ---------- the 1-on-1 Compare ---------- */
function cpVsLoad(h){
  if(CPVS.handle!==h){CPVS={handle:h,data:undefined,busy:false,err:false}}
  if(CPVS.data!==undefined||CPVS.busy||!signedIn())return;
  CPVS.busy=true;
  setTimeout(async function(){
    try{CPVS.data=await api('compete/vs?handle='+encodeURIComponent(h))}catch(e){CPVS.err=true}
    CPVS.busy=false;
    if(NAV.length&&NAV[NAV.length-1].screen==='vs')renderBg();
  },0);
}
function cpVsRow(r,name){
  const line=r.lead==null?(r.a==null?t('compete.vs.youNone'):t('compete.vs.theyNone',{name:name})):
    r.lead===-1?t('compete.vs.same'):r.lead===0?t('compete.vs.youLead',{n:r.pct}):t('compete.vs.theyLead',{name:name,n:r.pct});
  const v=function(x,i){return'<span class="cp-v'+(r.lead===i?' lead':'')+'">'+(x==null?'—':esc(fmtNum(x)))+'</span>'};
  return'<div class="cp-vr"><span class="cp-vn"><b>'+esc(cpExName(r.id))+'</b><small'+(r.lead===0?' class="me"':'')+'>'+esc(line)+'</small></span>'+v(r.a,0)+v(r.b,1)+'</div>';
}
function viewVs(p){
  const h=String((p||{}).handle||''); cpVsLoad(h);
  const f=typeof clProfWho==='function'?clProfWho(h):{handle:h,name:h};
  let body;
  if(CPVS.err)body='<p class="cp-quiet">'+esc(t('compete.vs.err'))+'</p>';
  else if(!CPVS.data)body=uiWait(t('compete.vs.loading'));
  else{
    const them=CPVS.data.them||f, name=them.name||h, first=cpFirst(name), best={};
    (CPVS.data.best||[]).forEach(function(x){best[x[0]]=x[1]});
    const V=cpVs(cpBest(cpMineW('',false)),best), meU=CL().user||{};
    const head='<div class="cp-vs"><div class="cp-side">'+avaFor(meU.handle||'',meU.name||meU.handle||'',null,'')+'<b>'+esc(t('compete.you'))+'</b><small>@'+usr(meU.handle||'')+'</small></div>'+
      '<span class="cp-vsx">vs</span><div class="cp-side">'+avaFor(h,name,them.ava!=null?them.ava:clAvaV(h),'')+'<b>'+usr(name)+'</b><small>@'+usr(h)+'</small></div></div>';
    /* Said from where the person stands: never «Ти попереду в 0» — then the friend's lead is the line. */
    const sum='<div class="cp-sum">'+(!V.both?'<b>'+esc(t('compete.vs.none'))+'</b>':V.ahead?'<b>'+esc(t('compete.vs.summary',{a:V.ahead,n:V.both}))+'</b>'+(V.behind?'<small>'+esc(t('compete.vs.they',{name:first,n:V.behind}))+'</small>':''):
      '<b>'+esc(t('compete.vs.summaryThey',{name:first,a:V.behind,n:V.both}))+'</b>')+'</div>';
    const cols='<div class="cp-cols"><span>'+esc(t('compete.vs.col'))+'</span><span>'+esc(t('compete.you'))+'</span><span>'+usr(first)+'</span></div>';
    const byName=function(a,b){return cpExName(a.id).localeCompare(cpExName(b.id))}, more=V.more.sort(byName);
    /* What only one of them has done stays behind «Show all» (Ivan, 23 Dec: «показати всі»). An exercise the friend made
       up themselves has no name on this phone, so it is left out rather than shown as an id. */
    const rest=V.rest.filter(function(r){return!!exById(r.id)}).sort(byName), open=cpVsAll();
    const group=function(k,list){return'<div class="k-group"><div class="k-sec">'+esc(t(k))+'</div><div class="k-list">'+list.map(function(r){return cpVsRow(r,first)}).join('')+'</div></div>'};
    body=uiStack(head,sum,
      '<div class="k-group"><div class="k-sec">'+esc(t('compete.vs.base'))+'</div>'+cols+'<div class="k-list">'+V.base.map(function(r){return cpVsRow(r,first)}).join('')+'</div></div>',
      more.length?group('compete.vs.more',more):'',
      rest.length&&open?group('compete.vs.rest',rest):'',
      rest.length?uiBtn(esc(open?t('compete.vs.less'):t('compete.vs.all',{n:CP_BASE.length+more.length+rest.length})),'cpVsAllTap()','cp-vsall'):'');
  }
  return'<div class="cp-root">'+uiScreen({title:t('compete.vs.title'),compact:true,body:body})+'</div>';
}
function cpVsAll(){return viewOf('compete.vsAll','0')==='1'}
function cpVsAllTap(){viewSet('compete.vsAll',cpVsAll()?'0':'1');render()}
function cpVsOpen(h){if(SHEET)closeSheet();go('vs',{handle:String(h)})}
function cpOpen(){if(SHEET)closeSheet();go('compete')}
