/* OVERHUMAN — the cycle, recorded and shown
   First day, pain, flow. Marks on the weight chart. The day of the cycle,
   and the length of the last one — which is what widens the measurement
   window, the one place this touches the engine.

   WHAT THIS DELIBERATELY DOES NOT DO: program by phase. Not because the
   cycle does not matter, but because no number worth assigning comes out of
   the evidence (SEX-AND-CYCLE.md §5: across 78 studies the effect of phase
   on performance is −0.06, interval −0.16 to +0.04; the one meta-analysis
   that found more has 95% heterogeneity and rates its own confidence low),
   and because the phase cannot be known from a calendar anyway. The engine
   already adapts to the real day: a rep that drops stops sets being added,
   whatever week of the cycle it is. That is the individual approach every
   one of those reviews asks for.

   What the cycle DOES change here:
     - it explains a dip, next to it, when pain or bad sleep was logged;
     - it explains the scale. Water peaks on day one — about a third to half
       a kilogram on average, over a kilogram in some women in some cycles —
       and the expenditure measurement reads half a kilogram of water over a
       fortnight as 275 kcal a day of fat. Marking the first day on the chart
       is how a reader can see that for themselves;
     - it sets the measurement window to the last cycle's length.

   Privacy: everything here lives in the separate store (core/private.js),
   never in a backup. Kept: first days, and per day what the person chose to
   log — flow, pain, energy, mood, sleep, symptoms, and her own ovulation test
   and morning temperature (audit C4), which stay on this phone like the rest.
   An imported file gives first and last days only. See SECURITY.md.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Day of the cycle, counting the first day of the last period as day 1.
   Null when nothing has been recorded, or when the last record is further
   back than any plausible cycle — a stale number is worse than none. */
function cycleDay(){
  const ps=(PRIV.periods||[]).slice().sort();
  if(!ps.length)return null;
  const last=ps[ps.length-1], n=dayGap(last,today())+1;
  return (n>=1&&n<=90)?n:null;
}
/* The lengths of the cycles there is evidence for: the gap between one first
   day and the next. */
function cycleLens(){
  const ps=(PRIV.periods||[]).slice().sort(), out=[];
  for(let i=1;i<ps.length;i++){
    const n=dayGap(ps[i-1],ps[i]);
    if(n>=15&&n<=90)out.push({from:ps[i-1],to:ps[i],n:n});
  }
  return out;
}

/* ---------- the cycle where a person meets it ----------
   Ivan, 14 Dec: "бо в здоровя він далеко і якийсь дивний", then "ботцей
   дизайн неприйнятний" and "цикл має повністю відкриватись по кліку". So the
   cycle is one row near the top of Health (and in More, and where the old
   design kept its card), and one tap on it opens everything: the Cycle
   screen. Only for someone who has said she has a cycle — the question is
   asked of those it can concern, and the answer is already intimate. */

/* What today is, once, for the row, the More tile and the screen.
   kind: 'off' (not tracking), 'none' (tracking, nothing logged), 'stale'
   (the last first day is too old to count from), 'period', 'day'. */
function cyState(){
  if(typeof hasCycle!=='function'||!hasCycle())return{kind:'off'};
  if(!(PRIV.periods||[]).length)return{kind:'none'};
  const st=cyStale(); if(st)return Object.assign({kind:'stale'},st);
  const c=cycleNow(), p=c&&c.p;
  if(!p||p.stale)return{kind:'none'};
  const o=cyOpen(), T=today();
  const inPeriod=o&&o.end?T<=o.end:p.phase==='period';
  const r=cyRecent(c.m), u=c.m.used||[];
  /* Irregular is decided in the domain from the cycles the forecast uses
     (audit C1): a pause in logging no longer hides it. */
  return{kind:inPeriod?'period':'day',day:p.day,len:p.len,p:p,m:c.m,start:c.m.last,flags:cycFlags(c.m,T),recent:r,
    used:u.length?{lo:Math.min.apply(null,u),hi:Math.max.apply(null,u)}:null,irregular:!!p.irregular};
}
/* The cycles cycFlags() judges — those that ended in the last year — with the
   numbers a person can check: shortest, longest, the middle one. */
function cyRecent(m){
  const T=cycNum(today());
  const ns=(m.cycles||[]).filter(function(c){return c.use&&T-cycNum(c.to)<=365&&cycNum(c.to)<=T}).map(function(c){return c.n});
  if(!ns.length)return null;
  return{lo:Math.min.apply(null,ns),hi:Math.max.apply(null,ns),med:Math.round(cycMedian(ns)),n:ns.length};
}
/* The ring: today's day of the cycle against its usual length, one stroke on
   a quiet track, drawn the same in the row, in More and on the screen. */
/* The cycle as phases, each a share of the forecast length: the period, then
   (steady cycles only — the same display rule as the hero) the follicular
   days, the fertile window and the luteal days. Irregular: the period and the rest. */
function cySegs(s){
  const L=s.len||28, pl=Math.min(L,Math.max(1,Math.round((s.m&&s.m.periodLen)||5)));
  const segs=[{c:'p',a:0,b:pl/L}];
  const p=s.p, fer=p&&!p.late?p.fertile||p.approx||null:null;
  if(fer){
    const fa=Math.min(1,Math.max(pl,dayGap(s.start,fer.from))/L), fb=Math.max(fa,Math.min(L,dayGap(s.start,fer.to)+1)/L);
    if(fa>pl/L)segs.push({c:'f',a:pl/L,b:fa});
    segs.push({c:'w',a:fa,b:fb});
    if(fb<1)segs.push({c:'l',a:fb,b:1});
  }else segs.push({c:'r',a:pl/L,b:1});
  return segs;
}
/* The day of the cycle where the cycle is a row (Health, Strategy) or a
   tile (More): a square badge, the day's number over a short phase line with
   a square today tick — the hero's line, scaled down. No ring (Ivan, 14 Dec:
   "Не використовуємо круги в календарях та інших місцях у циклах /
   місячних"). The phases are cySegs()'s, the same rule as the screen:
   irregular cycles show the period and the rest. */
function cyBadge(s){
  const segs=cySegs(s), f=Math.max(0,Math.min(1,(s.day-0.5)/(s.len||28))), pc=function(v){return(v*100).toFixed(2)+'%'};
  const line=segs.map(function(g){return'<i class="cyph-'+g.c+'" style="left:'+pc(g.a)+';width:'+pc(g.b-g.a)+'"></i>'}).join('');
  return'<span class="cyb" aria-hidden="true"><b class="num">'+s.day+'</b><span class="cybl">'+line+'<em style="left:'+pc(f)+'"></em></span></span>';
}
function cyNextLine(p,short){
  return p.late>0?t('cycle.late',{n:p.late}):t(short?'cycle.rowNextShort':'cycle.rowNext',{range:cyRange(p.next.lo,p.next.hi)});
}
/* The row's appear (600 ms: the words fade in) plays once a launch, not on
   every redraw of Health. Not a view choice: nothing to keep. */
let CYR_SHOWN=false;
/* The row in Health. One tap anywhere on it opens the Cycle screen. */
function cycleRow(){
  const s=cyState(); if(s.kind==='off')return'';
  let label,sub,pic;
  if(s.kind==='none'){label=t('cycle.title');sub=t('cycle.rowFirst');pic=uiPic('drop')}
  else if(s.kind==='stale'){label=t('cycle.title');sub=t('cycle.staleCard',s);pic=uiPic('drop')}
  else{pic='<span class="k-ic" aria-hidden="true">'+cyBadge(s)+'</span>';
    if(s.kind==='period'){label=t('cycle.rowPeriod',{n:s.day});sub=t('cycle.rowStarted',{date:cyDate(s.start)})}
    else{label=t('cycle.rowDay',{n:s.day});sub=cyNextLine(s.p,1)}}
  const anim=!CYR_SHOWN; CYR_SHOWN=true;
  return uiList([uiRow({pic:pic,label:esc(label),sub:esc(sub),raw:true,onclick:"go('cycle')",chev:true,
    cls:'cyhrow'+(anim?' cyin':''),attr:'data-cycle="row"'})]);
}
/* Where the old design draws the card (Strategy) the row stands now: the
   card's strip, lengths and paragraphs are on the Cycle screen. */
function cycleCard(){return cycleRow()}
/* The More tab's tile: [icon html, title, the state, what a tap does]. For
   someone who has said she has no cycle — or not said — it still shows, as the
   way to find the feature: the screen then says how to turn it on. Never for
   someone who said "male": the question is not theirs. */
function cycleMoreTile(){
  if(typeof SEX==='function'&&SEX()==='m')return null;
  const s=cyState();
  const sub=s.kind==='off'?t('cycle.off'):s.kind==='none'?t('cycle.rowFirst'):s.kind==='stale'?t('cycle.staleTile',s):
    s.kind==='period'?t('cycle.rowPeriod',{n:s.day}):t('cycle.day',{n:s.day});
  const pic=s.kind==='day'||s.kind==='period'?cyBadge(s):icon('drop',20);
  return[pic,t('cycle.title'),sub,"go('cycle')"];
}
/* Every old way in ("cycleSheet()" in Strategy's tile and anywhere else)
   now opens the whole cycle, not a sheet with part of it. */
function cycleSheet(){go('cycle')}

/* ---------- the Cycle screen ----------
   Ivan, 14 Dec: "Не використовуємо круги в календарях та інших місцях у
   циклах / місячних", then "Одобрюю v9 гібрид". Built from the app's own
   parts: Food's day card (.dashcard, .dbig, .dsub, .mtiles) and its add
   button, Health's .card, Analytics' barChart, the kit's rows. No round
   shape anywhere on this screen or on its (i) sheet: a day is a rounded
   square, a marker a small square, the cycle a flat line
   (test/cycle-no-circles.test.js). */

/* The (i) of this screen, drawn in a rounded square, not a circle. */
function cyInfoSvg(n){
  return'<svg class="cyig" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="butt" stroke-linejoin="round" aria-hidden="true">'+
    '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 11v6"/><path d="M12 7v2"/></svg>';
}
function cyInfoPic(){return'<span class="k-ic" aria-hidden="true">'+cyInfoSvg(20)+'</span>'}
/* the calendar's (i): the kit's 44 px target (uiInfo) with the square glyph */
function cyInfoBtn(){
  const run='cycleMarksSheet()';
  return'<span class="k-info cymi" role="button" tabindex="0" aria-label="'+esc(t('cycle.marksInfo'))+'" onclick="'+run+'" '+
    'onkeydown="if(event.key===\'Enter\'||event.key===\' \'){'+run+'}"><span class="k-ig" aria-hidden="true">'+cyInfoSvg(15)+'</span></span>';
}

/* What each day of the calendar is: p a logged period day, e the expected
   range (days after today only), w a fertile day, o ovulation. The fertile
   days and ovulation are cycPredict's: it gives a window only for a steady
   history or after a measured sign (audit C1), so the screen draws what it
   is given. */
function cyMarkMap(s){
  const T=today(), ps=(PRIV.periods||[]).slice().sort(), ends=PRIV.ends||{}, M={};
  ps.forEach(function(a){const e=ends[a]&&ends[a]>=a?ends[a]:a;for(let d=a;d<=e&&dayGap(a,d)<15;d=addDays(d,1))M[d]='p'});
  Object.keys(PRIV.days||{}).forEach(function(d){if((PRIV.days[d]||{}).flow>0)M[d]='p'});
  const p=s.p&&!s.p.stale?s.p:null, steady=!!(p&&p.fertile&&!p.late);
  if(p&&!p.late)for(let d=p.next.lo;d<=p.next.hi;d=addDays(d,1))if(!M[d]&&d>T)M[d]='e';
  let fer=null,ov=null;
  if(steady&&p.fertile){
    fer=p.fertile;ov=p.ovulation?p.ovulation.date:null;
    for(let d=fer.from;d<=fer.to;d=addDays(d,1))if(!M[d])M[d]=d===ov?'o':'w';
  }
  /* Not steady: the likely days, hatched. A day that is also in the expected range keeps its dashed edge. */
  const ap=p&&!p.late&&!steady?p.approx:null;
  if(ap)for(let d=ap.from;d<=ap.to;d=addDays(d,1))if(M[d]!=='p')M[d]=(M[d]==='e'?'e ':'')+(d===ap.ovulation?'wa oa':'wa');
  return{M:M,fer:fer,ov:ov,ap:ap,exp:p&&!p.late?p.next:null,steady:steady};
}

/* The cycle as one flat line: the phases cySegs() gives, each a share of the
   forecast length, today a thin square tick. Irregular: the period, then the
   expected range dashed, on a line as long as the range's far end. */
function cyLine(s){
  const p=s.p, segs=cySegs(s), ap=!!p.approx&&!p.late, steady=!ap&&segs.some(function(g){return g.c==='w'});
  const span=steady?s.len:Math.max(s.len,dayGap(s.start,p.next.hi)+1);
  const k=s.len/span, pc=function(v){return(v*100).toFixed(2)+'%'};
  let h='';
  segs.forEach(function(g){if(g.c!=='r')h+='<i class="cyph-'+g.c+'" style="left:'+pc(g.a*k)+';width:'+pc((g.b-g.a)*k)+'"></i>'});
  if(!steady&&!p.late){
    const a=dayGap(s.start,p.next.lo)/span, b=(dayGap(s.start,p.next.hi)+1)/span;
    h+='<i class="cyph-e" style="left:'+pc(a)+';width:'+pc(b-a)+'"></i>';
  }
  const f=Math.max(0,Math.min(1,(s.day-0.5)/span));
  const NM={p:'cycle.lgPeriod',f:'cycle.lgFollicular',w:'cycle.lineFertile',l:'cycle.lgLuteal'};
  const leg=steady||ap?segs.map(function(g){return'<span><i class="cyph-'+g.c+'"></i>'+esc(t(ap&&g.c==='w'?'cycle.lineFertileA':NM[g.c]))+'</span>'}).join('')+
      (ap?'<span><i class="cyph-e"></i>'+esc(t('cycle.lgExpected'))+'</span>':''):
    '<span><i class="cyph-p"></i>'+esc(t('cycle.lgPeriod'))+'</span>'+(p.late?'':'<span><i class="cyph-e"></i>'+esc(t('cycle.lgExpected'))+'</span>');
  return'<div class="cyphl" aria-hidden="true"><div class="cyphb">'+h+'</div><b class="cyphn" style="left:'+pc(f)+'"></b></div>'+
    '<div class="cyphc num">'+esc(t(s.day>Math.round(s.len)?'cycle.lineDayOver':'cycle.lineDay',{n:s.day,m:Math.round(s.len)}))+'</div><div class="cyphg" aria-hidden="true">'+leg+'</div>';
}

/* A date range the way Food writes a tile: the figure big, the month under it. */
function cyTileRange(a,b){
  b=b||a;
  const da=+a.slice(8), db=+b.slice(8), mon=function(d){return fmtDate(d,{day:'numeric',month:'long'}).replace(/^\d+\s*/,'')};
  if(a.slice(5,7)===b.slice(5,7))return[da===db?String(da):da+'–'+db,mon(a)];
  /* Across two months each number keeps its month ("23 Mar", "– 26 Apr"):
     "23–26 / Mar – Apr" read as 23 to 26 March (audit C17). */
  const dm=function(d){return fmtDate(d,{day:'numeric',month:'short'}).replace(/\.$/,'')};
  return[dm(a),'– '+dm(b)];
}
/* A whole sentence with its number ("16 days to your period"), the number
   drawn big and the words under it, as Food draws its figure and unit. The
   sentence is one key, so a language puts its words where it needs them; a
   sentence that does not open with the number is shown whole under it. */
function cySplit(text,num){
  const i=text.indexOf(num);
  return i===0?[num,text.slice(num.length).trim()]:[num,text];
}
function cyTile(mark,name,v){
  return'<div class="mtile"><span class="mt-n">'+(mark?'<i style="background:'+mark+'"></i>':'')+esc(name)+'</span><b class="num">'+esc(v[0])+'</b>'+
    (v[1]?'<span class="mt-l">'+esc(v[1])+'</span>':'')+'</div>';
}

/* The hero: Food's day card. The title is the state (the period, an
   irregular cycle, or the phase when the cycles are steady); the big number
   the days to the next period (a range when irregular, the days past the
   forecast when late); the line; three tiles. */
function cyHero(s){
  if(s.kind==='none'||s.kind==='stale'){
    const big=s.kind==='none'?t('cycle.heroNone'):t('cycle.staleHead',s), sub=s.kind==='none'?t('cycle.heroNoneSub'):t('cycle.staleGap',s);
    return'<section class="dashcard cyhero cyhero-text"><div class="dashttl">'+esc(big)+'</div><p class="dlab">'+esc(sub)+'</p></section>';
  }
  const p=s.p, mk=cyMarkMap(s), T=today();
  const PH={follicular:'cycle.phase_follicular',luteal:'cycle.phase_luteal',fertile:'cycle.fertileNow'};
  const ttl=s.kind==='period'?t('cycle.rowPeriod',{n:s.day}):s.irregular?t('cycle.irrShort'):mk.steady&&PH[p.phase]?t(PH[p.phase]):t('cycle.title');
  let line,big,sub,likely='';
  if(s.kind==='period'){
    const c=Math.max(0,dayGap(T,p.next.date));
    big=String(c);line=t('cycle.heroToNext',{n:c});sub=t('cycle.heroStarted',{date:cyDate(s.start)});
  }else if(p.late>0){
    big=String(p.late);line=t('cycle.late',{n:p.late});sub=t('cycle.heroWasDue',{date:cyDate(p.next.date)});
  }else if(T>p.next.date){
    /* Past the most likely day, still inside the range: how long the range
       has left, not "0 days to your period" (audit C13). */
    const b=Math.max(0,dayGap(T,p.next.hi));
    big=String(b);line=b>0?t('cycle.heroUpTo',{n:b}):t('cycle.heroByToday');
    sub=t('cycle.heroDueSince',{date:fmtDate(p.next.date,{day:'numeric',month:'short'}),hi:fmtDate(p.next.hi,{day:'numeric',month:'short'})});
  }else{
    const a=Math.max(0,dayGap(T,p.next.lo)), b=Math.max(0,dayGap(T,p.next.hi)), c=Math.max(0,dayGap(T,p.next.date));
    if(s.irregular&&a!==b){big=a+'–'+b;line=t('cycle.heroToRange',{a:a,n:b})}else{big=String(c);line=t('cycle.heroToPeriod',{n:c})}
    sub=t('cycle.heroExpected',{range:cyRange(p.next.lo,p.next.hi)});
    if(mk.steady||mk.ap)likely=t('cycle.heroLikely',{date:fmtDate(p.next.date,{day:'numeric',month:'short'})});
  }
  const bl=cySplit(line,big);
  let h='<div class="dashttl">'+esc(ttl)+'</div><div class="dhero"><div class="grow">'+
    '<b class="num dbig'+(bl[0].length>=5?' l5':'')+'">'+esc(bl[0])+'</b><span class="dlab">'+esc(bl[1])+'</span>'+
    '<div class="dsub num cyhsub"><span><i style="background:var(--cy-bar)"></i>'+esc(sub)+'</span>'+(likely?'<span class="cyhlk">'+esc(likely)+'</span>':'')+'</div></div></div>'+cyLine(s);
  const r=s.used||{}, last=s.start||(PRIV.periods||[]).slice().sort().pop(), L=Math.round(s.len);
  const pl=Math.round((s.m&&s.m.periodLen)||5), lenT=cyTile('var(--fg-3)',t('cycle.tileCycle'),cySplit(t('cycle.daysN',{n:L}),String(L)));
  const cyc=r.lo!=null?cyTile('var(--fg-3)',t('cycle.tileCycles'),cySplit(t('cycle.rangeDays',{lo:r.lo,n:r.hi}),r.lo+'–'+r.hi)):'';
  h+='<div class="mtiles">';
  if(s.kind==='period')h+=cyTile('var(--cy-bar)',t('cycle.lgPeriod'),cyTileRange(s.start,addDays(s.start,pl-1)))+
    (mk.fer?cyTile('var(--cy-o)',t('cycle.tileFertile'),cyTileRange(mk.fer.from,mk.fer.to)):cyc)+lenT;
  else if(s.irregular)h+=cyTile('var(--cy-bar)',t('cycle.tileLast'),cyTileRange(last,(PRIV.ends||{})[last]))+cyc+lenT;
  else h+=cyTile('var(--cy-bar)',t('cycle.tileNext'),cyTileRange(p.next.lo,p.next.hi))+
    (mk.fer?cyTile('var(--cy-o)',t('cycle.tileFertile'),cyTileRange(mk.fer.from,mk.fer.to)):'')+lenT;
  h+='</div>';
  /* The line that the window is not contraception is said once, under the
     calendar where the marked days are (Ivan, 20 Dec, via the coordinator). */
  return'<section class="dashcard cyhero">'+h+'</section>';
}

function viewCycle(){
  const s=cyState();
  if(s.kind==='off'){
    const body=uiStack('<div class="cyhero-off"><b>'+esc(t('cycle.offHead'))+'</b><p>'+esc(t('cycle.offText'))+'</p></div>',
      uiBtn(t('cycle.offBtn'),'setSheet()','primary'));
    return uiScreen({title:t('cycle.title'),body:body});
  }
  const T=today(), parts=[];
  parts.push(cyHero(s)+'<div class="row cylog"><button type="button" class="btn primary grow" onclick="cycleLog(\''+T+'\')">'+esc(t('cycle.logToday'))+'</button></div>');
  parts.push(cyAskCard());
  parts.push(cyMonths(s));
  /* The lengths the forecast is made of: Analytics' bars, each with its number. */
  const used=s.m?s.m.used:[];
  if(used.length>=2){
    const cyc=(s.m.cycles||[]).filter(function(c){return c.use});
    const items=used.map(function(n,i){const c=cyc[cyc.length-used.length+i];
      return{v:n,l:c?fmtDate(c.from,{month:'short'}).replace(/\.$/,''):'',c:'var(--cy-bar)'}});
    parts.push(uiList(['<div class="k-row cychart2"><span class="k-sub">'+esc(t('cycle.lengthsSub',{n:used.length}))+'</span>'+
      barChart(items,{h:120,label:t('cycle.lengthsSub',{n:used.length})+': '+used.join(', ')})+'</div>',
      uiRow({label:esc(t('cycle.usual')),raw:true,value:t('cycle.daysN',{n:Math.round(s.m.len)})}),
      uiRow({label:esc(t('cycle.spread')),raw:true,value:t('cycle.rangeDays',{lo:Math.min.apply(null,used),n:Math.max.apply(null,used)})})],t('cycle.lengths')));
  }
  const miss=cyMissedRows(s);
  if(miss)parts.push(miss);
  if(s.flags&&s.flags.length)parts.push(uiList([uiRow({pic:cyInfoPic(),label:esc(t('cycle.docRow')),sub:esc(t('cycle.docSub')),raw:true,onclick:'cycleDocSheet()',chev:true,cls:'cywrap'})]));
  const hist=cycleList(4);
  if(hist)parts.push(hist);
  parts.push(uiList([uiRow({pic:cyInfoPic(),label:esc(t('cycle.howRow')),sub:esc(t('cycle.howSub')),raw:true,onclick:'cycleHowSheet()',chev:true,cls:'cywrap'}),
    uiRow({pic:uiPic('drop'),label:esc(t('cycle.impRow')),sub:cyImpText('cycle.impSub'),raw:true,onclick:'cycleImportPick()',chev:true,cls:'cywrap',attr:'data-cycle="import"'})]));
  return uiScreen({title:t('cycle.title'),body:uiBlocks(parts)});
}

/* The cycle screen asks for the cycle's own consent too (Ivan, 20 Dec): the
   person may never open Settings › Private. One calm card while a copy of the
   account is on and the cycle is still only on this phone: what it gives, what
   it means, yes or not now. The yes is the same consent as the Settings switch
   (data/consent.js, the server's guard); "not now" keeps its date on this phone
   (privAskLater) and the card stays away for PRIV_ASK_GAP — the phone is the
   only place this cycle exists, so no other device would ask. */
function cyAskCard(){
  if(!(typeof signedIn==='function'&&signedIn()&&typeof privAskDue==='function'&&privAskDue()))return'';
  return uiList(['<div class="k-row cyask" data-cycle="ask">'+uiStack(
    '<b>'+esc(t('cycle.askHead'))+'</b>',
    '<p>'+esc(t('cycle.askWhy'))+'</p>',
    '<p class="dim">'+esc(t('cycle.askWhat'))+'</p>',
    uiBtn(t('cycle.askYes'),'cyAsk(true,this)','primary'),
    uiBtn(t('cycle.askLater'),'cyAsk(false,this)','ghost'))+'</div>']);
}
async function cyAsk(yes,el){
  if(!yes){privAskLater();render();return}
  try{await uiBusy(el,function(){return consentSet('cycle',true)})}
  catch(e){toast(t('consent.fail'),{kind:'warn'});return}
  if(typeof syncNow==='function')syncNow(true);
  toast(t('cycle.askDone'),{kind:'ok'});
  render();
}

/* The months, top to bottom, in Health's card: from the one of the last
   period (when it is recent) to the one the expected range ends in. A day is
   a rounded square: a logged period tinted, with its flow as 1–3 short bars
   (the middle one when none was logged); the first day of a cycle a heavier
   left edge; the expected range a dashed outline; a fertile day tinted in the
   second hue, ovulation stronger with a small diamond; something logged that
   day a small square in the corner; today an inset edge. What the marks mean
   is behind the (i) by the first month's name. A day up to today is a
   button: it opens that day's log. */
function cyMonths(s){
  const T=today(), mk=cyMarkMap(s), ps=(PRIV.periods||[]).slice().sort(), last=ps[ps.length-1], D=PRIV.days||{};
  const starts={};ps.forEach(function(d){starts[d]=1});
  const from=last&&dayGap(last,T)<=62?last:last?addDays(T,-31):T.slice(0,8)+'01', to=mk.exp&&mk.exp.hi>T?mk.exp.hi:T;
  let y=+from.slice(0,4), m=+from.slice(5,7);
  const ey=+to.slice(0,4), em=+to.slice(5,7);
  const wd=[0,1,2,3,4,5,6].map(function(i){return fmtDate(new Date(2024,0,1+i),{weekday:'short'}).replace(/\.$/,'').slice(0,2)});
  let h='';
  for(let g=0;g<6&&(y<ey||(y===ey&&m<=em));g++){
    const off=(new Date(y,m-1,1).getDay()+6)%7, n=new Date(y,m,0).getDate(), mn=fmtDate(new Date(y,m-1,1),{month:'long'});
    h+='<div class="cymo"><div class="dashttl cymh"><span>'+esc(mn.charAt(0).toUpperCase()+mn.slice(1))+(y!==+T.slice(0,4)?' '+y:'')+'</span>'+(g===0?cyInfoBtn():'')+'</div>'+
      '<div class="cygr">'+wd.map(function(w){return'<span class="dwk" aria-hidden="true">'+esc(w)+'</span>'}).join('');
    for(let i=0;i<off;i++)h+='<span></span>';
    for(let d=1;d<=n;d++){
      const iso=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'), k=mk.M[iso]||'', r=D[iso]||{};
      const fl=k==='p'?(r.flow>0?Math.min(3,r.flow):2):0;
      const note=!!((r.sym&&r.sym.length)||r.feel||r.pain>0||r.energy!=null||r.sleep!=null);
      const st=!!starts[iso];
      const c='cyc'+(k?' '+k:'')+(st?' st':'')+(iso===T?' now':'')+(iso>T?' fut':'');
      const lab=fmtDate(iso,{day:'numeric',month:'long'})+(st?', '+t('cycle.lgStart'):'')+(k==='p'?', '+t('cycle.lgPeriod'):'')+(k.charAt(0)==='e'?', '+t('cycle.lgExpected'):'')+(k.indexOf('wa')>=0?', '+t(k.indexOf('oa')>=0?'cycle.lgOvulationA':'cycle.lgFertileA'):'')+
        (k==='w'||k==='o'?', '+t('cycle.lgFertile'):'')+(k==='o'?', '+t(s.p&&s.p.ovulation&&s.p.ovulation.source!=='calendar'?'cycle.lgSigned':'cycle.lgOvulation'):'')+(note?', '+t('cycle.lgNote'):'')+(iso===T?', '+t('cycle.lgToday'):'');
      const inner=cyCellIn(d,fl,note,k==='o'||k.indexOf('oa')>=0);
      h+=iso<=T?'<button type="button" class="'+c+'" aria-label="'+esc(lab)+'" onclick="cycleLog(\''+iso+'\')">'+inner+'</button>'
               :'<span class="'+c+'" role="img" aria-label="'+esc(lab)+'">'+inner+'</span>';
    }
    h+='</div></div>';
    if(++m>12){m=1;y++}
  }
  if((s.irregular||mk.ap)&&!mk.fer&&(s.kind==='day'||s.kind==='period'))
    h+='<button type="button" class="cyhid" onclick="cycleHiddenSheet()">'+cyInfoSvg(15)+'<span>'+esc(t(mk.ap?'cycle.apNote':'cycle.lgHidden'))+'</span></button>';
  /* Under the marked days: an estimate, not contraception (audit C3; Apple Health does the same). */
  if(mk.fer||mk.ap)h+='<p class="cync">'+esc(t('cycle.notContra'))+'</p>';
  return'<div class="card cycal">'+h+'</div>';
}
/* A day's inside, the same on the calendar and in the (i) sheet. */
function cyCellIn(d,fl,note,ov){
  return'<span><b class="num">'+d+'</b>'+(fl?'<em class="cyfl" aria-hidden="true">'+'<i></i>'.repeat(fl)+'</em>':'')+
    (note?'<u class="cynt" aria-hidden="true"></u>':'')+(ov?'<s class="cyov" aria-hidden="true"></s>':'')+'</span>';
}
/* The (i) by the calendar (Ivan, 14 Dec: "Зроби сховане пояснення як це
   працює для дівчат, якісно і коротко. Візуально, по кліку на (i)"): each
   mark as a real day cell beside what it means, then how the forecast is
   made. Every number in it is read from CYC (domain/cycle.js), the one the
   forecast uses — test/cycle-no-circles.test.js ties the two. */
function cycleMarksSheet(){
  const s=cyState(), n=s.m&&s.m.half!=null?Math.round(s.m.len):CYC.DEFAULT_LEN;
  const cell=function(cls,d,fl,note,ov){return'<span class="cyc '+cls+'" aria-hidden="true">'+cyCellIn(d,fl,note,ov)+'</span>'};
  const row=function(c,key){return'<div class="cymr">'+c+'<p>'+esc(t(key))+'</p></div>'};
  const rows=[row(cell('p',25,3),'cycle.mkPeriod'),row(cell('p st',25,2),'cycle.mkStart'),row(cell('e',20),'cycle.mkExpected'),
    row(cell('w',5),'cycle.mkFertile'),row(cell('o',8,0,0,1),'cycle.mkOvulation'),row(cell('wa',6),'cycle.mkApprox'),row(cell('',14,0,1),'cycle.mkNote'),row(cell('now',4),'cycle.mkToday')].join('');
  const how=[t('cycle.fcAverage',{n:n}),t('cycle.fcOvulation',{luteal:CYC.LUTEAL,first:CYC.RHYTHM_FIRST,last:CYC.RHYTHM_LAST,before:CYC.FERTILE_BEFORE}),
    t('cycle.fcPersonal',{recent:CYC.RECENT,def:CYC.DEFAULT_LEN}),t('cycle.fcFew',{n:CYC.STEADY_MIN}),t('cycle.fcHidden',{spread:CYC.FLAG_SPREAD})];
  sheet('<div class="cymk"><h3>'+esc(t('cycle.marksTitle'))+'</h3>'+
    '<div class="k-sec">'+esc(t('cycle.marksHead'))+'</div><div class="cymrs">'+rows+'</div>'+
    '<div class="k-sec">'+esc(t('cycle.howHead'))+'</div><div class="cymhow">'+how.map(function(x){return'<p>'+esc(x)+'</p>'}).join('')+
    '<p class="cymno">'+esc(t('cycle.fcNoContra'))+'</p></div></div>');
}

/* Why the phase, the fertile window and ovulation are not drawn. */
function cycleHiddenSheet(){
  const s=cyState(), r=s.used||{}, a=s.p&&!s.p.late?s.p.approx:null, d=function(x){return fmtDate(x,{day:'numeric',month:'short'})};
  sheet('<h3>'+esc(t(a?'cycle.apTitle':'cycle.lgHidden'))+'</h3><div class="cytext"><p>'+esc(a?t('cycle.apWhy',{lo:r.lo,n:r.hi}):t('cycle.irregular',{lo:r.lo,n:r.hi}))+'</p>'+
    (a?'<p>'+esc(t('cycle.apRange',{date:d(a.ovulation),lo:d(a.lo),hi:d(a.hi).replace(/\.$/,'')}))+'</p><p>'+esc(t('cycle.apSign'))+'</p><p class="cymno">'+esc(t('cycle.fcNoContra'))+'</p>':'')+'</div>');
}
/* Worth mentioning to a doctor: cycFlags() in words, each with the numbers it
   rests on, and never a diagnosis. */
function cycleDocSheet(){
  const s=cyState(); if(!s.flags)return;
  const r=s.recent||{}, out=[];
  s.flags.forEach(function(f){
    if(f==='infrequent')out.push(t('cycle.docInfrequent',{n:r.med,lim:CYC.FLAG_LONG}));
    if(f==='frequent')out.push(t('cycle.docFrequent',{n:r.med,lim:CYC.FLAG_SHORT}));
    if(f==='irregular')out.push(t('cycle.docIrregular',{lo:r.lo,hi:r.hi,d:r.hi-r.lo,lim:CYC.FLAG_SPREAD}));
    if(f==='long-bleeding')out.push(t('cycle.docBleed',{lim:CYC.FLAG_BLEED,k:(s.m.periodLens||[]).filter(function(n){return n>CYC.FLAG_BLEED}).length}));
  });
  sheet('<h3>'+esc(t('cycle.docRow'))+'</h3><div class="cytext">'+out.map(function(x){return'<p>'+esc(x)+'</p>'}).join('')+
    '<p class="dim">'+esc(t('cycle.docNote'))+'</p></div>');
}
/* The old card's paragraphs, behind a tap instead of under the strip. */
function cycleHowSheet(){
  sheet('<h3>'+esc(t('cycle.howRow'))+'</h3><div class="cytext">'+
    '<p>'+esc(t('cycle.howWater'))+'</p><p>'+esc(cycleWindowNote())+'</p><p>'+esc(t('cycle.setsNote'))+'</p>'+
    '<p class="dim">'+esc(cyPrivText())+'</p></div>');
}
/* Where the records are kept, as the consents stand: only on the phone while
   there is a copy in the account without the cycle's own yes (core/private.js
   privLocal), in the account with it, on the phone and its backup otherwise. */
function cyPrivText(){
  if(typeof privLocal==='function'&&privLocal())return t('cycle.privPhone');
  return t(typeof signedIn==='function'&&signedIn()&&consentOk('sync')&&consentOk('cycle')?'cycle.privAcc':'cycle.privHere');
}
/* Every period, from the history's "All" row. */
/* The app whose backup is read: its name and file type are the same in every language, marked as a
   name (translate="no") for the browser and the language sweeps, as Garmin's is. */
const CY_IMP_APP='Period Calendar', CY_IMP_EXT='.pc';
function cyImpText(key){
  return esc(t(key,{app:'\u0001',ext:'\u0002'}))
    .replace('\u0001','<span translate="no">'+esc(CY_IMP_APP)+'</span>')
    .replace('\u0002','<span translate="no">'+esc(CY_IMP_EXT)+'</span>');
}
function cycleAllSheet(){sheet('<h3>'+esc(t('cycle.history'))+'</h3>'+cycleList(0,true))}
/* The weight chart's marks, said once under it, and a way into the cycle. */
function cycleChartNote(pts){
  if(!(typeof cycleMarks==='function'&&cycleMarks(pts||[]).length))return'';
  return'<button type="button" class="cychart" onclick="go(\'cycle\')" data-cycle="chart">'+esc(t('cycle.chartNote'))+icon('fwd',12)+'</button>';
}
/* Settings: the sentence, and the way in. */
function cycleSettingsLink(){
  return uiList([uiRow({label:esc(t('cycle.openRow')),raw:true,onclick:"go('cycle')",chev:true,attr:'data-cycle="settings"'})]);
}

/* The window sentence: the length the expenditure measurement actually
   uses, or, before there is one, what it waits for. */
function cycleWindowNote(){
  const base=typeof DIET!=='undefined'&&DIET.LOOP?DIET.LOOP.window:null;
  const n=typeof lastCycleLen==='function'?lastCycleLen():null;
  return n?t('cycle.windowOn',{n:n,base:base}):t('cycle.windowOff',{n:base,min:CYCLE_MIN,max:CYCLE_MAX});
}
/* Periods logged, but the last first day is too old to count a day from
   (cycleDay() is null): what is known — the last period and how long ago —
   for the card and the sheet. null otherwise. */
function cyStale(){
  const ps=(PRIV.periods||[]).slice().sort();
  if(!ps.length||cycleDay()!=null)return null;
  const s=ps[ps.length-1], e=(PRIV.ends||{})[s]||null;
  return{range:cyRange(s,e),n:dayGap(s,today())};
}
/* A date for the cycle's lists: with its year when that is not this year. */
function cyDate(d){
  /* "2 Mar", not "02 Mar": the same digits as a range ("25–29 Apr") beside it */
  return fmtDate(d,d.slice(0,4)===today().slice(0,4)?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'});
}
/* A period as one range — "25–29 Apr" — written by the language's own range
   format; one date when no end was logged. */
function cyRange(s,e){
  if(!e||e===s)return cyDate(s);
  const o=s.slice(0,4)===today().slice(0,4)&&e.slice(0,4)===s.slice(0,4)?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'};
  const f=fmtDateOf(LOC(),o), a=new Date(s+'T00:00:00'), b=new Date(e+'T00:00:00');
  return typeof f.formatRange==='function'?f.formatRange(a,b):f.format(a)+' – '+f.format(b);
}
/* Settings says where the calendar is: the Health tab. */
function cycleWhereNote(){
  return t('cycle.setWindow')+' '+t('cycle.whereNew',{tab:t('nd.tabHealth')});
}

/* Record a day, the way Apple Health's cycle log does it: pick the day from
   the last week, mark it as a first day or not, then flow, pain, energy,
   mood, sleep and symptoms — each a row of labelled choices, never a bare
   0–3 that has to be decoded. */
let CYD=null;
/* Every answer is a key (audit C20: the log ran on the old dictionary). */
const CY_FLOW=[['cycle.flow0',0],['cycle.flow1',1],['cycle.flow2',2],['cycle.flow3',3]];
const CY_PAIN=['cycle.pain0','cycle.pain1','cycle.pain2','cycle.pain3'];
const CY_ENERGY=['cycle.energy0','cycle.energy1','cycle.energy2','cycle.energy3','cycle.energy4'];
const CY_MOOD=['calm','up','irritable','anxious','low','tearful'];
/* Sleep's three answers are keys: through the old dictionary both "Нормально"
   and "Добре" became "OK", so English read Bad / OK / OK. */
const CY_SLEEP=['cycle.sleepBad','cycle.sleepOk','cycle.sleepGood'];
const CY_SYM=['cramps','back','head','bloat','breast','crave','acne','nausea','insomnia'];
/* Each answer's key written out whole, so the strings check sees it used. */
const CY_KEY={cramps:'cycle.sym_cramps',back:'cycle.sym_back',head:'cycle.sym_head',bloat:'cycle.sym_bloat',
  breast:'cycle.sym_breast',crave:'cycle.sym_crave',acne:'cycle.sym_acne',nausea:'cycle.sym_nausea',insomnia:'cycle.sym_insomnia',
  calm:'cycle.mood_calm',up:'cycle.mood_up',irritable:'cycle.mood_irritable',anxious:'cycle.mood_anxious',low:'cycle.mood_low',tearful:'cycle.mood_tearful'};
/* The day's log: a sheet (nothing in it is typed), opened from the screen's
   button, from a day of the month or from the history. */
function cycleLog(d){
  if(d)CYD=d;
  if(!CYD||CYD>today())CYD=today();
  const rec=privDay(CYD)||{}, isStart=(PRIV.periods||[]).indexOf(CYD)>=0;
  /* The last seven days, today last: the day being logged is picked here;
     any other day is the "Another day" row under them. */
  let days='';
  for(let i=6;i>=0;i--){
    const dt=addDays(today(),-i), r=privDay(dt)||{}, st=(PRIV.periods||[]).indexOf(dt)>=0;
    const has=r.flow>0||r.pain>0||r.energy!=null||r.feel||r.sleep!=null||(r.sym&&r.sym.length)||!!r.lh||r.temp>0;
    days+='<button class="cyday'+(dt===CYD?' on':'')+(st?' start':'')+'" onclick="cycleLog(\''+dt+'\')">'+
      '<span>'+esc(new Date(dt+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,''))+'</span>'+
      '<b class="num">'+new Date(dt+'T00:00:00').getDate()+'</b><i class="'+(r.flow>0?'flow':has?'dot':'')+'"></i></button>';
  }
  const seg=(items,cur,fn)=>'<div class="cyseg">'+items.map((x,i)=>'<button aria-pressed="'+(cur===i)+'" onclick="'+fn+'('+i+')">'+x+'</button>').join('')+'</div>';
  const drops=n=>{let x='';for(let i=0;i<3;i++)x+='<i class="'+(i<n?'f':'')+'">'+icon('drop',13,0,i<n)+'</i>';return'<span class="cydrops">'+x+'</span>'};
  const chip=(k,x,on,fn)=>'<button class="cychip" aria-pressed="'+on+'" onclick="'+fn+'(\''+k+'\')">'+esc(t(x))+'</button>';
  const grp=(title,inner)=>'<div class="cygrp"><div class="cygt">'+esc(title)+'</div>'+inner+'</div>';
  const title=fmtDate(CYD,{weekday:'short',day:'numeric',month:'long'});
  let h='<h3>'+esc(title.charAt(0).toUpperCase()+title.slice(1))+'</h3>'+
    '<div class="cydays">'+days+'</div>'+
    dtField('cy_d',{kind:'date',value:CYD,max:today(),label:t('cycle.otherDay'),onpick:v=>{if(v&&v!==CYD)cycleLog(v)}})+
    grp(t('cycle.grpPeriod'),cyPeriodBtns(isStart)+
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgFlow'))+'</div><div class="cyseg">'+CY_FLOW.map(([x,n])=>
        '<button aria-pressed="'+((rec.flow||0)===n&&(n>0||rec.flow!=null))+'" onclick="cySet(\'flow\','+n+')">'+drops(n)+'<span>'+esc(t(x))+'</span></button>').join('')+'</div></div>')+
    grp(t('cycle.grpBody'),
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgPain'))+'</div>'+seg(CY_PAIN.map(x=>esc(t(x))),rec.pain,'cySetPain')+'</div>'+
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgSym'))+'</div><div class="cychips">'+CY_SYM.map(k=>chip(k,CY_KEY[k],(rec.sym||[]).indexOf(k)>=0,'cySym')).join('')+'</div></div>')+
    grp(t('cycle.grpFeel'),
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgEnergy'))+'<span>'+(rec.energy!=null&&CY_ENERGY[rec.energy]?esc(t(CY_ENERGY[rec.energy])):'')+'</span></div>'+
        '<div class="cyen">'+CY_ENERGY.map((x,i)=>'<button aria-pressed="'+(rec.energy!=null&&i<=rec.energy)+'" aria-label="'+esc(t(x))+'" onclick="cySet(\'energy\','+i+')"><i style="height:'+(30+i*14)+'%"></i></button>').join('')+'</div>'+
        '<div class="cyends"><span>'+esc(t('cycle.energy0'))+'</span><span>'+esc(t('cycle.energy4'))+'</span></div></div>'+
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgMood'))+'</div><div class="cychips">'+CY_MOOD.map(k=>chip(k,CY_KEY[k],rec.feel===k,'cyMood')).join('')+'</div></div>'+
      '<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgSleep'))+'</div>'+seg(CY_SLEEP.map(k=>esc(t(k))),rec.sleep==null?null:Math.round(rec.sleep/2),'cySetSleep')+'</div>')+
    grp(t('cycle.grpSigns'),cySignsIn(rec))+
    (cyHasDay(CYD)?'<div class="cyclear">'+uiList([uiRow({label:esc(t('cycle.clearDay')),raw:true,attr:'data-cycle="clear"',
      end:delBtn(t('cycle.clearAsk',{date:fmtDate(CYD,{day:'numeric',month:'long'})}),t('cycle.clearSub'),function(){cyClearDay(CYD)})})])+'</div>':'')+
    '<p class="tiny muted" style="margin:16px 2px 0">'+esc(cyPrivText())+'</p>';
  sheet(h);
}
/* Anything logged on this day: a first or last day, or an answer. */
function cyHasDay(d){
  const r=privDay(d)||{};
  return(PRIV.periods||[]).indexOf(d)>=0||Object.values(PRIV.ends||{}).indexOf(d)>=0||
    r.flow>0||r.pain>0||r.energy!=null||!!r.feel||r.sleep!=null||!!(r.sym&&r.sym.length)||!!r.lh||r.temp>0;
}
/* Her own ovulation test and morning temperature (audit C4). The test is a
   pair of choices; the temperature steps by 0.05 °C from her last reading
   (36.50 the first time), so nothing is typed in the sheet. */
function cySignsIn(rec){
  const lh='<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgLh'))+'</div><div class="cyseg">'+
    [['pos','cycle.lhPos'],['neg','cycle.lhNeg']].map(function(x){return'<button aria-pressed="'+(rec.lh===x[0])+'" onclick="cyLh(\''+x[0]+'\')">'+esc(t(x[1]))+'</button>'}).join('')+'</div></div>';
  const v=rec.temp>0?rec.temp:null;
  const tmp='<div class="cyrow"><div class="cyl">'+esc(t('cycle.lgTemp'))+'<span class="num">'+(v?esc(t('cycle.tempVal',{t:fmtFix(v,2)})):'')+'</span></div>'+
    (v?'<div class="cyseg cytemp"><button aria-label="'+esc(t('cycle.tempDown'))+'" onclick="cyTemp(-1)">−</button>'+
         '<button aria-label="'+esc(t('cycle.tempUp'))+'" onclick="cyTemp(1)">+</button>'+
         '<button aria-label="'+esc(t('cycle.tempClear'))+'" onclick="cyTemp(0)">'+icon('close',16)+'</button></div>'
      :'<div class="cyseg"><button onclick="cyTemp(null)">'+esc(t('cycle.tempAdd'))+'</button></div>')+'</div>';
  return lh+tmp+'<p class="tiny dim" style="margin:8px 2px 0">'+esc(t('cycle.signsNote'))+'</p>';
}
function cyLh(v){setPrivDay(CYD,{lh:(privDay(CYD)||{}).lh===v?null:v});cycleLog();render()}
/* d: −1 / +1 a step of 0.05 °C, 0 clears, null starts from the last reading. */
function cyTemp(d){
  const cur=(privDay(CYD)||{}).temp;
  let v;
  if(d===0)v=null;
  else if(d==null){const ks=Object.keys(PRIV.days||{}).filter(function(k){return k<CYD&&(PRIV.days[k]||{}).temp>0}).sort();
    v=ks.length?PRIV.days[ks[ks.length-1]].temp:36.5}
  else v=Math.round(((cur>0?cur:36.5)+d*0.05)*100)/100;
  if(v!=null)v=Math.max(34,Math.min(42,v));
  setPrivDay(CYD,{temp:v});cycleLog();render();
}
/* Clearing a day written by mistake: the day's record, its first day and an
   end that falls on it go. psave() writes the tombstones, so the other
   devices drop them too. */
function cyClearDay(d){
  if((PRIV.periods||[]).indexOf(d)>=0){removePeriod(d);if(PRIV.ends)delete PRIV.ends[d]}
  Object.keys(PRIV.ends||{}).forEach(function(k){if(PRIV.ends[k]===d)delete PRIV.ends[k]});
  if(PRIV.days)delete PRIV.days[d];
  psave();closeSheet();render();
}
/* The period as two marks: its first day and its last. The last day is
   offered while a period is open — started within the last fortnight and not
   yet closed — and for any day after that start. */
function cyOpen(){
  const ps=(PRIV.periods||[]).slice().sort(), st=ps[ps.length-1];
  if(!st)return null;
  const ends=PRIV.ends||{};
  return{start:st,end:ends[st]||null};
}
/* The period this day belongs to, for its last day: the latest first day on
   or before it, up to 14 days back — any period, not only the newest (audit
   C15: an older period's end could not be set). */
function cyPeriodOf(d){
  const ps=(PRIV.periods||[]).filter(function(s){return s<=d&&dayGap(s,d)<=14}).sort();
  return ps.length?ps[ps.length-1]:null;
}
function cyPeriodBtns(isStart){
  const o=cyOpen(), st=isStart?null:cyPeriodOf(CYD), ends=PRIV.ends||{};
  const canEnd=!!st&&CYD>st, isEnd=!!st&&ends[st]===CYD;
  let h='<div class="cybtns">'+
    '<button class="cystart'+(isStart?' on':'')+'" onclick="cyStart()">'+icon(isStart?'check':'drop',18)+
      '<span>'+esc(t(isStart?'cycle.btnFirst':'cycle.btnStarted'))+'</span></button>';
  if(canEnd||isEnd)h+='<button class="cystart end'+(isEnd?' on':'')+'" onclick="cyEnd()">'+icon(isEnd?'check':'close',18)+
      '<span>'+esc(t(isEnd?'cycle.btnLast':'cycle.btnEnded'))+'</span></button>';
  h+='</div>';
  if(o&&o.end)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(t('cycle.lastPeriodLine',{range:cyRange(o.start,o.end),n:dayGap(o.start,o.end)+1}))+'</p>';
  else if(o&&dayGap(o.start,today())<=14)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(t('cycle.openLine',{date:fmtD(o.start)}))+'</p>';
  return h;
}
function cyEnd(){
  const st=cyPeriodOf(CYD); if(!st)return;
  PRIV.ends=PRIV.ends||{};
  if(PRIV.ends[st]===CYD)delete PRIV.ends[st];
  else{PRIV.ends[st]=CYD;
    /* the days after the end carry no flow, up to the next first day */
    const nx=(PRIV.periods||[]).filter(function(s){return s>st}).sort()[0]||addDays(today(),1);
    for(let d=addDays(CYD,1);d<nx&&d<=today();d=addDays(d,1)){const r=privDay(d);if(r&&r.flow>0)setPrivDay(d,{flow:0})}}
  setPrivDay(CYD,{});cycleLog();render();
}
/* Un-marking a first day takes its flow off that day too, so nothing is
   drawn as a period that the history no longer holds (audit C7). A second
   first day less than CYC.MIN_GAP from another is the same bleed: it asks
   to move the first day instead (audit C16). */
function cyStart(){
  if((PRIV.periods||[]).indexOf(CYD)>=0){
    removePeriod(CYD);
    if(PRIV.ends&&PRIV.ends[CYD]){delete PRIV.ends[CYD];psave()}
    if((privDay(CYD)||{}).flow>0)setPrivDay(CYD,{flow:0});
    cycleLog();render();return;
  }
  const near=(PRIV.periods||[]).filter(function(s){return Math.abs(dayGap(s,CYD))<CYC.MIN_GAP})[0];
  if(near){cySameAsk(near,CYD);return}
  addPeriod(CYD);setPrivDay(CYD,{flow:Math.max(1,(privDay(CYD)||{}).flow||1)});
  cycleLog();render();
}
function cySameAsk(from,to){
  const n=dayGap(from,to)+1;
  sheet('<h3>'+esc(n>0?t('cycle.sameAsk',{n:n,date:cyDate(from)}):t('cycle.sameBody',{to:cyDate(to)}))+'</h3>'+
    (n>0?'<p class="muted sm">'+esc(t('cycle.sameBody',{to:cyDate(to)}))+'</p>':'')+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="cycleLog()">'+esc(t('cycle.cancel'))+'</button>'+
    '<button class="btn primary grow" onclick="cyMoveStart(\''+from+'\',\''+to+'\')">'+esc(t('cycle.sameMove'))+'</button></div>');
}
function cyMoveStart(from,to){
  const e=(PRIV.ends||{})[from];
  removePeriod(from);addPeriod(to);
  if(PRIV.ends){delete PRIV.ends[from];if(e&&e>=to)PRIV.ends[to]=e}
  setPrivDay(to,{flow:Math.max(1,(privDay(to)||{}).flow||1)});
  psave();cycleLog(to);render();
}
/* Bleeding logged at least CYC.MIN_GAP days after the last first day, with
   no first day near it, starts a period by itself, and the island offers to
   undo it (audit C6: the calendar drew a period the forecast never counted). */
function cySet(k,v){
  const r={};r[k]=((privDay(CYD)||{})[k]===v&&k!=='flow')?null:v;setPrivDay(CYD,r);
  if(k==='flow'&&v>0&&cyAutoStart(CYD)){
    const d=CYD;
    toast(t('cycle.autoStart',{date:cyDate(d)}),{kind:'info',icon:'drop',action:{label:t('train.undo'),fn:function(){removePeriod(d);cycleLog(d);render()}}});
  }
  cycleLog();render();
}
function cyAutoStart(d){
  const ps=PRIV.periods||[];
  if(ps.indexOf(d)>=0||ps.some(function(s){return Math.abs(dayGap(s,d))<CYC.MIN_GAP}))return false;
  /* the day before bleeding too means this is not the first day */
  if(((privDay(addDays(d,-1))||{}).flow||0)>0)return false;
  addPeriod(d);return true;
}
function cySetPain(i){cySet('pain',i)}
/* Sleep and energy share the five-step scale (0–4) of the questions after a
   workout (screen-finish.js), so either screen can write them and Strategy
   reads them the same. */
function cySetSleep(i){cySet('sleep',[0,2,4][i])}
function cyMood(k){setPrivDay(CYD,{feel:(privDay(CYD)||{}).feel===k?null:k});cycleLog()}
function cySym(k){const s=((privDay(CYD)||{}).sym||[]).slice(),i=s.indexOf(k);if(i>=0)s.splice(i,1);else s.push(k);setPrivDay(CYD,{sym:s});cycleLog()}
/* The history: the newest periods, each with its range (the year written
   when it is not this year's) and, under it, how long it lasted or the cycle
   that followed it; a tap opens that day's log, the trash asks first.
   limit: rows on the screen, with "All N" after them; 0 = every one (the sheet). */
function cycleList(limit,inSheet){
  const ps=(PRIV.periods||[]).slice().sort().reverse(), ends=PRIV.ends||{};
  if(!ps.length)return'';
  const show=limit?ps.slice(0,limit):ps;
  const rows=show.map(function(d,i){
      const e=ends[d];
      /* No logged end: the open period says so; an older one shows the cycle
         that followed it (the import carries few ends, and eleven rows of
         "end not marked" said nothing). */
      const nx=i>0?ps[i-1]:null, gap=nx?dayGap(d,nx):0;
      const sub=e?esc(t('cycle.daysN',{n:dayGap(d,e)+1})):!nx?(dayGap(d,today())<=14?esc(t('cycle.ongoing')):esc(t('cycle.endNotMarked'))):gap>=CYC.MIN_GAP&&gap<=CYC.MAX_GAP?esc(t('cycle.cycleLen',{n:gap})):'';
      return'<div class="cyper"><button class="grow" onclick="cycleLog(\''+d+'\')"><b>'+esc(cyRange(d,e))+'</b>'+
        (sub?'<span>'+sub+'</span>':'')+'</button>'+
        delBtn(t('cycle.delAsk'),t('cycle.delBody'),function(){cyDropPeriod(d)})+'</div>';
    }).join('');
  const more=limit&&ps.length>limit?'<button type="button" class="cyall" onclick="cycleAllSheet()"><span>'+esc(t('cycle.allN',{n:ps.length}))+'</span>'+icon('fwd',14)+'</button>':'';
  const list='<div class="menu cyhist">'+rows+more+'</div>';
  return inSheet?list:'<div class="k-group"><div class="k-sec">'+esc(t('cycle.history'))+'</div>'+list+'</div>';
}
/* A period removed from the history takes its bleeding days with it: from
   its first day to its logged last day, or up to CYC.PERIOD_MAX days when no
   end was logged, stopping at the next first day (audit C7). The private
   store never syncs (SECURITY.md), so there is nothing a tombstone would
   have to carry: the days go here, for good. */
function cyDropPeriod(d){
  const e=(PRIV.ends||{})[d], nx=(PRIV.periods||[]).filter(function(s){return s>d}).sort()[0];
  const last=e&&e>=d?e:addDays(d,CYC.PERIOD_MAX-1);
  for(let x=d;x<=last&&(!nx||x<nx);x=addDays(x,1)){const r=privDay(x);if(r&&r.flow>0)setPrivDay(x,{flow:0})}
  removePeriod(d);if(PRIV.ends)delete PRIV.ends[d];
  psave();render();
}
function cycleFirstDay(){
  addPeriod(today());
  setPrivDay(today(),{flow:Math.max(1,(privDay(today())||{}).flow||1)});
  cycleLog();render();
}
function cycleSet(k,v){
  const r={}; r[k]=v; setPrivDay(today(),r);
  cycleLog();render();
}

/* ---------- the cycle in the rest of the app (rule E) ----------
   Everything below reads PRIV through the forecast (domain/cycle.js) and
   hands back a mark, a card or a sentence — never a date to a module that
   stores or sends anything. Only for someone who said she has a cycle. */
function cycleModelNow(){const c=cycleNow();return c?c.m:null}
/* The one reading of the private store, with her own tests and temperatures
   (domain/cycle.js, cycFromStore): the same one the diet check-in uses. */
function cycleNow(){return cycFromStore(today())}
/* The marks for the weight chart: a red line on a recorded first day, a
   grey one on a weigh-in taken in the days that carry water (5 before a
   period and its first 2), so a bump can be seen landing on them. */
function cycleMarks(pts){
  const c=cycleNow(); if(!c)return[];
  const ps=PRIV.periods||[], out=[];
  pts.forEach(function(p,i){
    if(!p.date)return;
    /* the first day in the cycle's own colour: a period is not a "bad" (audit C19) */
    if(ps.indexOf(p.date)>=0)out.push({i:i,c:'var(--cy-bar)'});
    else if(cycWaterOn(c.water,p.date))out.push({i:i,c:'var(--fg-3)'});
  });
  return out;
}
/* The Cycle tile for Today's tile grid (docs/team/specs/day-status-placement.md:
   🎨B renders it, 🌸 fills it). Figure = the cycle day the cycle screen shows,
   the line = the next period as a range of days from the forecast (never one
   date the data does not hold), viz.line = day / usual length, drawn as a
   flat line (no ring: Ivan, 14 Dec, no circles in the cycle). null without
   tracking or without a logged period. */
function cycleTile(){
  const c=cycleNow(); if(!c||!c.p||c.p.stale)return null;
  const p=c.p, tn=cycNum(today()), lo=cycNum(p.next.lo)-tn, hi=cycNum(p.next.hi)-tn;
  const sub=p.phase==='period'?t('cycle.onPeriod'):p.late>0?t('cycle.late',{n:p.late}):
    hi<=0?t('cycle.dueToday'):lo<=0?t('cycle.inUpTo',{n:hi}):t('cycle.inRange',{a:lo,n:hi});
  return{id:'cycle',title:t('cycle.title'),value:t('cycle.day',{n:p.day}),sub:sub,
    viz:{line:Math.max(0,Math.min(1,p.day/p.len))},go:"go('cycle')"};
}
/* For the diet check-in and the pace (domain/nutrition.js, owner A2): is
   this day one that carries cycle water? A yes/no, never a date. */
function cycleIsWaterDay(date){return cycIsWaterDay(date||today())}
/* A tape check-in taken on a water day says so, under its date. */
function cycleTapeNote(date){
  const c=cycleNow(); return c&&cycWaterOn(c.water,date)?t('cycle.tapeWater'):'';
}
/* The weekly report's line: only when the week held water days. */
function cycleWeekNote(from,to){
  const c=cycleNow(); if(!c)return'';
  const w=cycWeekContext(c.m,c.p,from,to);
  return w.water>0?t('cycle.weekWater',{n:w.water}):'';
}

/* ---------- cycles left out as a possible missed first day (audit C5) ----------
   A cycle at least 1.75 × her usual length is two cycles with a first day
   not logged between them, so it stays out of the forecast — unless she says
   it was one cycle. Only those in the stretch the forecast reads (the last
   CYC.RECENT kept cycles and after), newest first. */
function cyMissedRows(s){
  if(!s.m||!(s.kind==='day'||s.kind==='period'))return'';
  const cs=(s.m.cycles||[]).filter(function(c){return c.why==='missed'||(c.real&&c.use)});
  const kept=(s.m.cycles||[]).filter(function(c){return c.use}), from=kept.length>CYC.RECENT?kept[kept.length-CYC.RECENT].from:'';
  const rows=cs.filter(function(c){return c.from>=from}).reverse().slice(0,3).map(function(c){
    return uiRow({label:esc(t('cycle.missedRow',{n:c.n,date:cyDate(c.from)})),sub:esc(t(c.use?'cycle.realSub':'cycle.missedSub')),raw:true,
      onclick:"cyMissedAsk('"+c.from+"','"+c.to+"',"+c.n+","+(c.use?1:0)+")",chev:true,cls:'cywrap',attr:'data-cycle="missed"'});
  });
  return rows.length?uiList(rows,t('cycle.missedHead')):'';
}
function cyMissedAsk(a,b,n,counted){
  sheet('<h3>'+esc(t(counted?'cycle.realAsk':'cycle.missedAsk'))+'</h3><p class="muted sm">'+
    esc(counted?t('cycle.realBody'):t('cycle.missedBody',{a:cyDate(a),b:cyDate(b),n:n}))+'</p>'+
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="closeSheet()">'+esc(t('cycle.cancel'))+'</button>'+
    '<button class="btn primary grow" onclick="cyMissedSet(\''+a+'\','+(counted?'false':'true')+')">'+esc(t(counted?'cycle.realNo':'cycle.missedYes'))+'</button></div>');
}
/* Kept as a value both ways (true / false), never a deleted field. */
function cyMissedSet(a,v){PRIV.real=PRIV.real||{};PRIV.real[a]=!!v;psave();closeSheet();render()}

/* ---------- importing another app's file (audit C9) ----------
   File → read on this phone (data/cycle-import.js) → what it holds → Import.
   Only first and last days are kept (and a source's pregnancy mark, which
   keeps that gap out of the averages); the bytes are dropped with the
   closure. Nothing is written before "Import". */
let CYI_PLAN=null;
function cycleImportPick(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.pc,application/octet-stream';
  inp.onchange=function(){const f=inp.files&&inp.files[0];if(f)cycleImportRead(f)};
  inp.click();
}
async function cycleImportRead(file){
  sheet('<h3>'+esc(t('cycle.impTitle'))+'</h3>'+uiWait(t('cycle.impReading')));
  let got=null;
  try{got=await cyiRead(new Uint8Array(await file.arrayBuffer()))}catch(e){got=null}
  if(!got||!(got.periods||[]).length){sheet('<h3>'+esc(t('cycle.impTitle'))+'</h3><p class="muted sm">'+cyImpText('cycle.impBad')+'</p>');return}
  const plan=cyiPlan({periods:PRIV.periods||[],ends:PRIV.ends||{},days:{}},{periods:got.periods,days:{}});
  CYI_PLAN=plan;
  const ss=got.periods.map(function(p){return p.start}).sort();
  let h='<h3>'+esc(t('cycle.impTitle'))+'</h3><div class="cytext">'+
    '<p>'+esc(t('cycle.impFound',{n:got.periods.length,a:cyDate(ss[0]),b:cyDate(ss[ss.length-1])}))+'</p>'+
    '<p>'+esc(t('cycle.impNew',{n:plan.add.length}))+(plan.same.length?' · '+esc(t('cycle.impSame',{n:plan.same.length})):'')+'</p>'+
    '<p class="dim">'+esc(t('cycle.impKept'))+'</p></div>';
  if(plan.add.length||plan.ends.length)h+='<div class="row" style="margin-top:14px"><button class="btn primary grow" data-cycle="import-go" onclick="cycleImportApply()">'+esc(t('cycle.impGo'))+'</button></div>';
  else h+='<p class="muted sm">'+esc(t('cycle.impNothing'))+'</p>';
  sheet(h);
}
function cycleImportApply(){
  const plan=CYI_PLAN; if(!plan)return;
  CYI_PLAN=null;
  cyiApplyPriv(plan);
  closeSheet();render();
  toast(t('cycle.impDone',{n:plan.add.length}),{kind:'ok'});
}
