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
   log — flow, pain, energy, mood, sleep, symptoms. No temperature, no tests.
   See SECURITY.md.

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
  const r=cyRecent(c.m);
  return{kind:inPeriod?'period':'day',day:p.day,len:p.len,p:p,m:c.m,start:c.m.last,flags:cycFlags(c.m,T),recent:r,
    irregular:cycFlags(c.m,T).indexOf('irregular')>=0};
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
  const p=s.p, fer=p&&p.fertile&&!s.irregular&&p.personal&&!p.late?p.fertile:null;
  if(fer){
    const fa=Math.max(pl,dayGap(s.start,fer.from))/L, fb=Math.min(L,dayGap(s.start,fer.to)+1)/L;
    if(fa>pl/L)segs.push({c:'f',a:pl/L,b:fa});
    segs.push({c:'w',a:fa,b:fb});
    if(fb<1)segs.push({c:'l',a:fb,b:1});
  }else segs.push({c:'r',a:pl/L,b:1});
  return segs;
}
function cyRing(f,n,big,segs){
  /* the ring: each phase an arc in its colour, faint for the days ahead and
     full for the days gone, a dot where today is; the day inside. One
     geometry (r 15 on a 36 box, pathLength 100) at every size. */
  f=Math.max(0,Math.min(1,f));
  segs=segs||[{c:'r',a:0,b:1}];
  const gap=segs.length>1?1.4:0, arc=(a,b,cls)=>{const len=Math.max(0,(b-a)*100-gap);return len<=0?'':
    '<circle cx="18" cy="18" r="15" class="'+cls+'" pathLength="100" style="stroke-dasharray:'+len.toFixed(2)+' 100;stroke-dashoffset:'+(-(a*100+gap/2)).toFixed(2)+'"/>'};
  let h='';
  segs.forEach(function(g){h+=arc(g.a,g.b,'t s-'+g.c);if(f>g.a)h+=arc(g.a,Math.min(g.b,f),'a s-'+g.c)});
  const x=18+15*Math.cos(2*Math.PI*f), y=18+15*Math.sin(2*Math.PI*f);
  return'<span class="cyr'+(big?' cyr-big':'')+'" aria-hidden="true"><svg viewBox="0 0 36 36">'+h+
    '<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(big?2.4:3)+'" class="k"/></svg>'+
    '<span class="cyrn"><span class="num">'+n+'</span>'+(big?'<small>'+esc(t('cycle.ringDay'))+'</small>':'')+'</span></span>';
}
function cyNextLine(p,short){
  return p.late>0?t('cycle.late',{n:p.late}):t(short?'cycle.rowNextShort':'cycle.rowNext',{range:cyRange(p.next.lo,p.next.hi)});
}
/* The row's appear (600 ms: the ring draws, the words fade in) plays once a
   launch, not on every redraw of Health. Not a view choice: nothing to keep. */
let CYR_SHOWN=false;
/* The row in Health. One tap anywhere on it opens the Cycle screen. */
function cycleRow(){
  const s=cyState(); if(s.kind==='off')return'';
  let label,sub,pic;
  if(s.kind==='none'){label=t('cycle.title');sub=t('cycle.rowFirst');pic=uiPic('drop')}
  else if(s.kind==='stale'){label=t('cycle.title');sub=t('cycle.staleCard',s);pic=uiPic('drop')}
  else{pic=cyRing(s.day/s.len,s.day,0,cySegs(s));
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
  const pic=s.kind==='day'||s.kind==='period'?cyRing(s.day/s.len,s.day,0,cySegs(s)):icon('drop',20);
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
   days and ovulation are cycPredict's, drawn only when the cycles are steady
   (display rule only; cycPredict is unchanged). */
function cyMarkMap(s){
  const T=today(), ps=(PRIV.periods||[]).slice().sort(), ends=PRIV.ends||{}, M={};
  ps.forEach(function(a){const e=ends[a]&&ends[a]>=a?ends[a]:a;for(let d=a;d<=e&&dayGap(a,d)<15;d=addDays(d,1))M[d]='p'});
  Object.keys(PRIV.days||{}).forEach(function(d){if((PRIV.days[d]||{}).flow>0)M[d]='p'});
  const p=s.p&&!s.p.stale?s.p:null, steady=!!(p&&!s.irregular&&p.personal&&!p.late);
  if(p&&!p.late)for(let d=p.next.lo;d<=p.next.hi;d=addDays(d,1))if(!M[d]&&d>T)M[d]='e';
  let fer=null,ov=null;
  if(steady&&p.fertile){
    fer=p.fertile;ov=p.ovulation?p.ovulation.date:null;
    for(let d=fer.from;d<=fer.to;d=addDays(d,1))if(!M[d])M[d]=d===ov?'o':'w';
  }
  return{M:M,fer:fer,ov:ov,exp:p&&!p.late?p.next:null,steady:steady};
}

/* The cycle as one flat line: the phases cySegs() gives, each a share of the
   forecast length, today a thin square tick. Irregular: the period, then the
   expected range dashed, on a line as long as the range's far end. */
function cyLine(s){
  const p=s.p, segs=cySegs(s), steady=segs.some(function(g){return g.c==='w'});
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
  const leg=steady?segs.map(function(g){return'<span><i class="cyph-'+g.c+'"></i>'+esc(t(NM[g.c]))+'</span>'}).join(''):
    '<span><i class="cyph-p"></i>'+esc(t('cycle.lgPeriod'))+'</span>'+(p.late?'':'<span><i class="cyph-e"></i>'+esc(t('cycle.lgExpected'))+'</span>');
  return'<div class="cyphl" aria-hidden="true"><div class="cyphb">'+h+'</div><b class="cyphn" style="left:'+pc(f)+'"></b></div>'+
    '<div class="cyphc num">'+esc(t('cycle.lineDay',{n:s.day,m:Math.round(s.len)}))+'</div><div class="cyphg" aria-hidden="true">'+leg+'</div>';
}

/* A date range the way Food writes a tile: the figure big, the month under it. */
function cyTileRange(a,b){
  b=b||a;
  const da=+a.slice(8), db=+b.slice(8), mon=function(d){return fmtDate(d,{day:'numeric',month:'long'}).replace(/^\d+\s*/,'')};
  if(a.slice(5,7)===b.slice(5,7))return[da===db?String(da):da+'–'+db,mon(a)];
  const sh=function(d){return fmtDate(d,{month:'short'}).replace(/\.$/,'')};
  return[da+'–'+db,sh(a)+' – '+sh(b)];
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
    big=String(p.late);line=t('cycle.late',{n:p.late});sub=t('cycle.likely',{date:cyDate(p.next.date)});
  }else{
    const a=Math.max(0,dayGap(T,p.next.lo)), b=Math.max(0,dayGap(T,p.next.hi)), c=Math.max(0,dayGap(T,p.next.date));
    if(s.irregular&&a!==b){big=a+'–'+b;line=t('cycle.heroToRange',{a:a,n:b})}else{big=String(c);line=t('cycle.heroToPeriod',{n:c})}
    sub=t('cycle.heroExpected',{range:cyRange(p.next.lo,p.next.hi)});
    if(mk.steady)likely=t('cycle.heroLikely',{date:fmtDate(p.next.date,{day:'numeric',month:'short'})});
  }
  const bl=cySplit(line,big);
  let h='<div class="dashttl">'+esc(ttl)+'</div><div class="dhero"><div class="grow">'+
    '<b class="num dbig'+(bl[0].length>=5?' l5':'')+'">'+esc(bl[0])+'</b><span class="dlab">'+esc(bl[1])+'</span>'+
    '<div class="dsub num cyhsub"><span><i style="background:var(--cy-bar)"></i>'+esc(sub)+'</span>'+(likely?'<span class="cyhlk">'+esc(likely)+'</span>':'')+'</div></div></div>'+cyLine(s);
  const r=s.recent||{}, last=(PRIV.periods||[]).slice().sort().pop(), L=Math.round(s.len);
  const pl=Math.round((s.m&&s.m.periodLen)||5), lenT=cyTile('var(--fg-3)',t('cycle.tileCycle'),cySplit(t('cycle.daysN',{n:L}),String(L)));
  const cyc=r.lo!=null?cyTile('var(--fg-3)',t('cycle.tileCycles'),cySplit(t('cycle.rangeDays',{lo:r.lo,n:r.hi}),r.lo+'–'+r.hi)):'';
  h+='<div class="mtiles">';
  if(s.kind==='period')h+=cyTile('var(--cy-bar)',t('cycle.lgPeriod'),cyTileRange(s.start,addDays(s.start,pl-1)))+
    (mk.fer?cyTile('var(--cy-o)',t('cycle.tileFertile'),cyTileRange(mk.fer.from,mk.fer.to)):cyc)+lenT;
  else if(s.irregular)h+=cyTile('var(--cy-bar)',t('cycle.tileLast'),cyTileRange(last,(PRIV.ends||{})[last]))+cyc+lenT;
  else h+=cyTile('var(--cy-bar)',t('cycle.tileNext'),cyTileRange(p.next.lo,p.next.hi))+
    (mk.fer?cyTile('var(--cy-o)',t('cycle.tileFertile'),cyTileRange(mk.fer.from,mk.fer.to)):'')+lenT;
  return'<section class="dashcard cyhero">'+h+'</div></section>';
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
  if(s.flags&&s.flags.length)parts.push(uiList([uiRow({pic:cyInfoPic(),label:esc(t('cycle.docRow')),sub:esc(t('cycle.docSub')),raw:true,onclick:'cycleDocSheet()',chev:true,cls:'cywrap'})]));
  const hist=cycleList(4);
  if(hist)parts.push(hist);
  parts.push(uiList([uiRow({pic:cyInfoPic(),label:esc(t('cycle.howRow')),sub:esc(t('cycle.howSub')),raw:true,onclick:'cycleHowSheet()',chev:true,cls:'cywrap'})]));
  return uiScreen({title:t('cycle.title'),body:uiBlocks(parts)});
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
      const lab=fmtDate(iso,{day:'numeric',month:'long'})+(st?', '+t('cycle.lgStart'):'')+(k==='p'?', '+t('cycle.lgPeriod'):'')+(k==='e'?', '+t('cycle.lgExpected'):'')+
        (k==='w'||k==='o'?', '+t('cycle.lgFertile'):'')+(k==='o'?', '+t('cycle.lgOvulation'):'')+(note?', '+t('cycle.lgNote'):'')+(iso===T?', '+t('cycle.lgToday'):'');
      const inner=cyCellIn(d,fl,note,k==='o');
      h+=iso<=T?'<button type="button" class="'+c+'" aria-label="'+esc(lab)+'" onclick="cycleLog(\''+iso+'\')">'+inner+'</button>'
               :'<span class="'+c+'" aria-label="'+esc(lab)+'">'+inner+'</span>';
    }
    h+='</div></div>';
    if(++m>12){m=1;y++}
  }
  if(s.irregular&&(s.kind==='day'||s.kind==='period'))
    h+='<button type="button" class="cyhid" onclick="cycleHiddenSheet()">'+cyInfoSvg(15)+'<span>'+esc(t('cycle.lgHidden'))+'</span></button>';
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
  const s=cyState(), n=s.m&&s.m.personal?Math.round(s.m.len):CYC.DEFAULT_LEN;
  const cell=function(cls,d,fl,note,ov){return'<span class="cyc '+cls+'" aria-hidden="true">'+cyCellIn(d,fl,note,ov)+'</span>'};
  const row=function(c,key){return'<div class="cymr">'+c+'<p>'+esc(t(key))+'</p></div>'};
  const rows=[row(cell('p',25,3),'cycle.mkPeriod'),row(cell('p st',25,2),'cycle.mkStart'),row(cell('e',20),'cycle.mkExpected'),
    row(cell('w',5),'cycle.mkFertile'),row(cell('o',8,0,0,1),'cycle.mkOvulation'),row(cell('',14,0,1),'cycle.mkNote'),row(cell('now',4),'cycle.mkToday')].join('');
  const how=[t('cycle.fcAverage',{n:n}),t('cycle.fcOvulation',{luteal:CYC.LUTEAL,before:CYC.FERTILE_BEFORE}),
    t('cycle.fcPersonal',{recent:CYC.RECENT,def:CYC.DEFAULT_LEN}),t('cycle.fcHidden',{spread:CYC.FLAG_SPREAD})];
  sheet('<div class="cymk"><h3>'+esc(t('cycle.marksTitle'))+'</h3>'+
    '<div class="k-sec">'+esc(t('cycle.marksHead'))+'</div><div class="cymrs">'+rows+'</div>'+
    '<div class="k-sec">'+esc(t('cycle.howHead'))+'</div><div class="cymhow">'+how.map(function(x){return'<p>'+esc(x)+'</p>'}).join('')+
    '<p class="cymno">'+esc(t('cycle.fcNoContra'))+'</p></div></div>');
}

/* Why the phase, the fertile window and ovulation are not drawn. */
function cycleHiddenSheet(){
  const s=cyState(); const r=s.recent||{};
  sheet('<h3>'+esc(t('cycle.lgHidden'))+'</h3><div class="cytext"><p>'+esc(t('cycle.irregular',{lo:r.lo,n:r.hi}))+'</p></div>');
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
    '<p class="dim">'+esc(t('cycle.privNote'))+'</p></div>');
}
/* Every period, from the history's "All" row. */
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
/* Settings says where the calendar is, in the design that is switched on. */
function cycleWhereNote(){
  return t('cycle.setWindow')+' '+(typeof ndOn==='function'&&ndOn()?t('cycle.whereNew',{tab:t('nd.tabHealth')}):t('cycle.whereOld'));
}

/* Record a day, the way Apple Health's cycle log does it: pick the day from
   the last week, mark it as a first day or not, then flow, pain, energy,
   mood, sleep and symptoms — each a row of labelled choices, never a bare
   0–3 that has to be decoded. */
let CYD=null;
const CY_FLOW=[['Немає',0],['Легка',1],['Помірна',2],['Сильна',3]];
const CY_PAIN=['Немає','Легкий','Помірний','Сильний'];
const CY_ENERGY=['Виснаження','Втома','Норма','Бадьорість','Повна сила'];
const CY_MOOD=[['calm','Спокійний'],['up','Піднесений'],['irritable','Дратівливий'],['anxious','Тривожний'],['low','Пригнічений'],['tearful','Плаксивий']];
/* Sleep's three answers are keys: through the old dictionary both "Нормально"
   and "Добре" became "OK", so English read Bad / OK / OK. */
const CY_SLEEP=['cycle.sleepBad','cycle.sleepOk','cycle.sleepGood'];
const CY_SYM=[['cramps','Спазми'],['back','Біль у спині'],['head','Головний біль'],['bloat','Здуття'],['breast','Чутливість грудей'],
  ['crave','Тяга до їжі'],['acne','Висипання'],['nausea','Нудота'],['insomnia','Безсоння']];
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
    const has=r.flow>0||r.pain>0||r.energy!=null||r.feel||r.sleep!=null||(r.sym&&r.sym.length);
    days+='<button class="cyday'+(dt===CYD?' on':'')+(st?' start':'')+'" onclick="cycleLog(\''+dt+'\')">'+
      '<span>'+esc(new Date(dt+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,''))+'</span>'+
      '<b class="num">'+new Date(dt+'T00:00:00').getDate()+'</b><i class="'+(r.flow>0?'flow':has?'dot':'')+'"></i></button>';
  }
  const seg=(items,cur,fn)=>'<div class="cyseg">'+items.map((x,i)=>'<button aria-pressed="'+(cur===i)+'" onclick="'+fn+'('+i+')">'+x+'</button>').join('')+'</div>';
  const drops=n=>{let x='';for(let i=0;i<3;i++)x+='<i class="'+(i<n?'f':'')+'">'+icon('drop',13,0,i<n)+'</i>';return'<span class="cydrops">'+x+'</span>'};
  const chip=(k,x,on,fn)=>'<button class="cychip" aria-pressed="'+on+'" onclick="'+fn+'(\''+k+'\')">'+esc(tr(x))+'</button>';
  const grp=(title,inner)=>'<div class="cygrp"><div class="cygt">'+esc(title)+'</div>'+inner+'</div>';
  const title=fmtDate(CYD,{weekday:'short',day:'numeric',month:'long'});
  let h='<h3>'+esc(title.charAt(0).toUpperCase()+title.slice(1))+'</h3>'+
    '<div class="cydays">'+days+'</div>'+
    dtField('cy_d',{kind:'date',value:CYD,max:today(),label:t('cycle.otherDay'),onpick:v=>{if(v&&v!==CYD)cycleLog(v)}})+
    grp(t('cycle.grpPeriod'),cyPeriodBtns(isStart)+
      '<div class="cyrow"><div class="cyl">'+esc(tr('Кровотеча'))+'</div><div class="cyseg">'+CY_FLOW.map(([x,n])=>
        '<button aria-pressed="'+((rec.flow||0)===n&&(n>0||rec.flow!=null))+'" onclick="cySet(\'flow\','+n+')">'+drops(n)+'<span>'+esc(tr(x))+'</span></button>').join('')+'</div></div>')+
    grp(t('cycle.grpBody'),
      '<div class="cyrow"><div class="cyl">'+esc(tr('Біль'))+'</div>'+seg(CY_PAIN.map(x=>esc(tr(x))),rec.pain,'cySetPain')+'</div>'+
      '<div class="cyrow"><div class="cyl">'+esc(tr('Симптоми'))+'</div><div class="cychips">'+CY_SYM.map(([k,x])=>chip(k,x,(rec.sym||[]).indexOf(k)>=0,'cySym')).join('')+'</div></div>')+
    grp(t('cycle.grpFeel'),
      '<div class="cyrow"><div class="cyl">'+esc(tr('Енергія'))+'<span>'+(rec.energy!=null?esc(tr(CY_ENERGY[rec.energy]||'')):'')+'</span></div>'+
        '<div class="cyen">'+CY_ENERGY.map((x,i)=>'<button aria-pressed="'+(rec.energy!=null&&i<=rec.energy)+'" aria-label="'+esc(tr(x))+'" onclick="cySet(\'energy\','+i+')"><i style="height:'+(30+i*14)+'%"></i></button>').join('')+'</div>'+
        '<div class="cyends"><span>'+esc(tr('Виснаження'))+'</span><span>'+esc(tr('Повна сила'))+'</span></div></div>'+
      '<div class="cyrow"><div class="cyl">'+esc(tr('Настрій'))+'</div><div class="cychips">'+CY_MOOD.map(([k,x])=>chip(k,x,rec.feel===k,'cyMood')).join('')+'</div></div>'+
      '<div class="cyrow"><div class="cyl">'+esc(tr('Сон'))+'</div>'+seg(CY_SLEEP.map(k=>esc(t(k))),rec.sleep==null?null:Math.round(rec.sleep/2),'cySetSleep')+'</div>')+
    (cyHasDay(CYD)?'<div class="cyclear">'+uiList([uiRow({label:esc(t('cycle.clearDay')),raw:true,attr:'data-cycle="clear"',
      end:delBtn(t('cycle.clearAsk',{date:fmtDate(CYD,{day:'numeric',month:'long'})}),t('cycle.clearSub'),function(){cyClearDay(CYD)})})])+'</div>':'')+
    '<p class="tiny muted" style="margin:16px 2px 0">'+esc(tr('Усе це лежить в окремому сховищі на цьому телефоні й не потрапляє в резервну копію.'))+'</p>';
  sheet(h);
}
/* Anything logged on this day: a first or last day, or an answer. */
function cyHasDay(d){
  const r=privDay(d)||{};
  return(PRIV.periods||[]).indexOf(d)>=0||Object.values(PRIV.ends||{}).indexOf(d)>=0||
    r.flow>0||r.pain>0||r.energy!=null||!!r.feel||r.sleep!=null||!!(r.sym&&r.sym.length);
}
/* Clearing a day written by mistake. The intimate store never leaves the
   phone (SECURITY.md), so nothing has to travel: the day's record, its first
   day and an end that falls on it go, here, for good. */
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
function cyPeriodBtns(isStart){
  const o=cyOpen(), canEnd=o&&!isStart&&CYD>o.start&&dayGap(o.start,CYD)<=14;
  const isEnd=o&&o.end===CYD;
  let h='<div class="cybtns">'+
    '<button class="cystart'+(isStart?' on':'')+'" onclick="cyStart()">'+icon(isStart?'check':'drop',18)+
      '<span>'+esc(tr(isStart?'Перший день':'Почались'))+'</span></button>';
  if(canEnd||isEnd)h+='<button class="cystart end'+(isEnd?' on':'')+'" onclick="cyEnd()">'+icon(isEnd?'check':'close',18)+
      '<span>'+esc(tr(isEnd?'Останній день':'Закінчились'))+'</span></button>';
  h+='</div>';
  if(o&&o.end)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(tr('Останні місячні'))+': '+esc(cyRange(o.start,o.end))+' · '+(dayGap(o.start,o.end)+1)+' '+esc(tr('дн.'))+'</p>';
  else if(o&&dayGap(o.start,today())<=14)h+='<p class="tiny dim" style="margin:8px 2px 0">'+esc(tr('Тривають з'))+' '+fmtD(o.start)+' — '+esc(tr('обери день і натисни «Закінчились».'))+'</p>';
  return h;
}
function cyEnd(){
  const o=cyOpen(); if(!o)return;
  PRIV.ends=PRIV.ends||{};
  if(o.end===CYD)delete PRIV.ends[o.start];
  else{PRIV.ends[o.start]=CYD;
    /* the days after the end carry no flow */
    for(let d=addDays(CYD,1);d<=today();d=addDays(d,1)){const r=privDay(d);if(r&&r.flow>0)setPrivDay(d,{flow:0})}}
  setPrivDay(CYD,{});cycleLog();render();
}
function cyStart(){
  if((PRIV.periods||[]).indexOf(CYD)>=0){removePeriod(CYD);if(PRIV.ends&&PRIV.ends[CYD]){delete PRIV.ends[CYD];psave()}}
  else{addPeriod(CYD);setPrivDay(CYD,{flow:Math.max(1,(privDay(CYD)||{}).flow||1)})}
  cycleLog();render();
}
function cySet(k,v){const r={};r[k]=((privDay(CYD)||{})[k]===v&&k!=='flow')?null:v;setPrivDay(CYD,r);cycleLog();render()}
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
      const sub=e?(dayGap(d,e)+1)+' '+esc(tr('дн.')):!nx?(dayGap(d,today())<=14?esc(t('cycle.ongoing')):esc(tr('кінець не позначено'))):gap>=CYC.MIN_GAP&&gap<=CYC.MAX_GAP?esc(t('cycle.cycleLen',{n:gap})):'';
      return'<div class="cyper"><button class="grow" onclick="cycleLog(\''+d+'\')"><b>'+esc(cyRange(d,e))+'</b>'+
        (sub?'<span>'+sub+'</span>':'')+'</button>'+
        delBtn('Прибрати ці місячні?','Перший і останній день буде видалено.',function(){removePeriod(d);if(PRIV.ends){delete PRIV.ends[d]}setPrivDay(d,{});psave();render()})+'</div>';
    }).join('');
  const more=limit&&ps.length>limit?'<button type="button" class="cyall" onclick="cycleAllSheet()"><span>'+esc(t('cycle.allN',{n:ps.length}))+'</span>'+icon('fwd',14)+'</button>':'';
  const list='<div class="menu cyhist">'+rows+more+'</div>';
  return inSheet?list:'<div class="k-group"><div class="k-sec">'+esc(t('cycle.history'))+'</div>'+list+'</div>';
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
function cycleModelNow(){
  if(typeof hasCycle!=='function'||!hasCycle()||!(PRIV.periods||[]).length)return null;
  const ends=PRIV.ends||{};
  return cycModel(PRIV.periods.map(function(s){return{start:s,end:ends[s]||null}}));
}
function cycleNow(){
  const m=cycleModelNow(); if(!m)return null;
  const p=cycPredict(m,today());
  return{m:m,p:p,water:cycWaterSpans(m,p)};
}
/* The marks for the weight chart: a red line on a recorded first day, a
   grey one on a weigh-in taken in the days that carry water (5 before a
   period and its first 2), so a bump can be seen landing on them. */
function cycleMarks(pts){
  const c=cycleNow(); if(!c)return[];
  const ps=PRIV.periods||[], out=[];
  pts.forEach(function(p,i){
    if(!p.date)return;
    if(ps.indexOf(p.date)>=0)out.push({i:i});
    else if(cycWaterOn(c.water,p.date))out.push({i:i,c:'var(--fg-3)'});
  });
  return out;
}
/* The Cycle tile for Today's tile grid (docs/team/specs/day-status-placement.md:
   🎨B renders it, 🌸 fills it). Figure = the cycle day the cycle screen shows,
   the line = the next period as a range of days from the forecast (never one
   date the data does not hold), the ring = day / usual length. null without
   tracking or without a logged period. */
function cycleTile(){
  const c=cycleNow(); if(!c||!c.p||c.p.stale)return null;
  const p=c.p, tn=cycNum(today()), lo=cycNum(p.next.lo)-tn, hi=cycNum(p.next.hi)-tn;
  const sub=p.phase==='period'?t('cycle.onPeriod'):p.late>0?t('cycle.late',{n:p.late}):
    hi<=0?t('cycle.dueToday'):lo<=0?t('cycle.inUpTo',{n:hi}):t('cycle.inRange',{a:lo,n:hi});
  return{id:'cycle',title:t('cycle.title'),value:t('cycle.day',{n:p.day}),sub:sub,
    viz:{ring:Math.max(0,Math.min(1,p.day/p.len))},go:"go('cycle')"};
}
/* For the diet check-in and the pace (domain/nutrition.js, owner A2): is
   this day one that carries cycle water? A yes/no, never a date. */
function cycleIsWaterDay(date){const c=cycleNow();return!!(c&&cycWaterOn(c.water,date||today()))}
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
