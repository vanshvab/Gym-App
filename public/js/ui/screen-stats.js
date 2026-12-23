/* OVERHUMAN — screen: Statistics (Progress → Statistics)

   Three parts on the kit, each with one line of what it means for growth
   (only when the data backs it) and an "About this chart" row:
     1. Summary of a period — workouts, time, volume, sets — against the same
        length of time just before it.
     2. Muscles by day — a week's body, any day of it, and the table under it.
     3. Sets per muscle over time — up to four muscles, by week or month, the
        MEV–MRV band behind a single muscle.

   Shared with other screens (the monthly report, a radar):
     statsPeriodChips(cur, fn)   the one period picker (STATS_PER)
     statsSummaryTiles(s)        the four totals with their change, as uiTiles
     statsDeltaText(s, key)      one tile's change line ("↑ 2 on the period
                                 before" / "Same as the period before")
     statsFmt(key, v)            a total as the tiles write it
   The choices (period, step, muscles) are kept in ST.settings.stats through
   save(); a reading returns the defaults and writes nothing. */
const STATS_UI={ws:null,day:null,zero:false};
const STATS_PER_KEY={d30:'stats.perD30',m3:'stats.perM3',y1:'stats.perY1',all:'stats.perAll'};
/* Lines are told apart by their dash, not by colour: the app is monochrome
   with ok/warn/bad as its only accents (CLAUDE.md, design). */
const STATS_DASH=['','7 4','2 4','10 3 2 3'];

function statsPref(){
  const s=ST.settings&&ST.settings.stats, o=s&&typeof s==='object'?s:{};
  const per=statsPerOk(o.per)?o.per:'d30';
  /* a year chosen while it was open stays the stored choice; three months are drawn until it is open again */
  return{per:statsOpen(STATS_DAYS[per])?per:'m3',kept:per,step:STATS_STEP.indexOf(o.step)>=0?o.step:'w',
    mus:Array.isArray(o.mus)?o.mus.filter(k=>MUS[k]).slice(0,STATS_MAX_MUS):null};
}
/* A choice is stored, then only the parts it changes are redrawn, with the
   tapped chip kept under the finger (uiKeep). */
function statsPrefSet(k,v,el,parts){
  const p=statsPref(), next={per:p.kept,step:p.step,mus:p.mus||statsDefaultMus(p.per),at:stampAt()};
  next[k]=v;
  ST.settings.stats=next;
  save();
  statsRedraw(el,parts);
}
function statsRedraw(el,parts){
  const P={sum:()=>uiRedraw('stsum',statsSumHTML()),body:()=>uiRedraw('stbody',statsBodyHTML()),ser:()=>uiRedraw('stser',statsSeriesHTML(statsPref()))};
  uiKeep(el,()=>{if(!parts.every(k=>P[k]()))render()});
}
function statsPer(v,el){if(!statsOpen(STATS_DAYS[v])){proOpen('stats');return}statsPrefSet('per',v,el,['sum','ser'])}
function statsStep(v,el){statsPrefSet('step',v,el,['ser'])}
function statsMus(k,el){
  const p=statsPref(), cur=(p.mus||statsDefaultMus(p.per)).slice(), i=cur.indexOf(k);
  if(i>=0)cur.splice(i,1); else{cur.push(k); if(cur.length>STATS_MAX_MUS)cur.shift()}
  statsPrefSet('mus',cur,el,['ser']);
}
/* Until the lifter picks, the muscle that got the most sets in the period. */
function statsDefaultMus(per){
  const r=statsRange(per), v=volumeOf(statsSessions(r.from,r.to)).dir;
  const k=Object.keys(v).sort((a,b)=>v[b]-v[a]||a.localeCompare(b))[0];
  return k?[k]:[];
}

/* ---------- shared pieces ---------- */
function statsPeriodChips(cur,fn){
  return uiChips(STATS_PER.map(p=>[p,t(STATS_PER_KEY[p])]),cur,fn);
}
function statsFmt(key,v){
  if(key==='minutes'){const h=Math.floor(v/60),m=Math.round(v%60);return h?t('stats.hm',{h:h,m:m}):t('stats.m',{m:m})}
  if(key==='volume')return t('stats.kg',{v:v});
  return fmtNum(v);
}
function statsDeltaText(s,key){
  if(!s.prev)return t('stats.noPrev');
  const d=statsDelta(s.cur,s.prev,key);
  if(!d||d.dir==='same')return t('stats.same');
  return t(d.dir==='up'?'stats.up':'stats.down',{v:statsFmt(key,Math.abs(d.d))});
}
function statsSummaryTiles(s){
  return uiTiles([['workouts','stats.workouts'],['minutes','stats.duration'],['volume','stats.volume'],['sets','stats.sets']].map(x=>
    ({label:t(x[1]),value:statsFmt(x[0],s.cur[x[0]]),sub:statsDeltaText(s,x[0])})));
}
/* A section's closing rows: the conclusion (if any) and "About this chart". */
function statsTail(note,help){
  return uiList([note?uiRow({label:esc(t(note.k,note.p)),raw:true,cls:'wk-wrap'}):'',
    uiRow({label:esc(t('stats.about')),raw:true,chev:true,onclick:"statsHelp('"+help+"')"})]);
}
function statsHelp(key){
  const K={summary:'stats.helpSummary',body:'stats.helpBody',series:'stats.helpSeries'};
  const T={summary:'stats.secSummary',body:'stats.secBody',series:'stats.secSeries'};
  if(!K[key])return;
  sheet('<h3>'+esc(t(T[key]))+'</h3><p class="sm">'+esc(t(K[key]))+'</p>');
}

/* ---------- the screen ---------- */
/* Three parts, each in its own box so a choice redraws only what it changes. */
function viewStats(){
  const p=statsPref();
  const body=
    statsPeriodChips(p.per,'statsPer')+proStatsMark()+
    '<div id="stsum" class="wk-flat">'+statsSumHTML()+'</div>'+
    '<div id="stbody" class="wk-flat">'+statsBodyHTML()+'</div>'+
    '<div id="stser" class="wk-flat">'+statsSeriesHTML(p)+'</div>';
  return uiScreen({title:t('stats.title'),body:body});
}
function statsSumHTML(){
  const s=statsSummary(statsPref().per);
  return'<div class="k-sec">'+esc(t('stats.secSummary'))+'</div>'+statsSummaryTiles(s)+statsTail(statsSummaryNote(s),'summary');
}
/* The way in, on the Progress screen: the same card as the weekly report's. */
function statsOpenRow(){
  return'<button class="card wkopen" onclick="go(\'stats\')">'+icon('prog',20)+'<span class="grow"><b>'+esc(t('stats.title'))+'</b>'+
    '<small>'+esc(t('stats.openSub'))+'</small></span>'+icon('fwd',16)+'</button>';
}

/* ---------- 2. muscles by day ---------- */
const STATS_ST_KEY={none:'stats.stNone',low:'dist.st.low',slow:'dist.st.slow',below:'stats.stBelow',prod:'stats.stIn',over:'stats.stTop',above:'stats.stAbove'};
function statsBodyHTML(){
  const cur=weekStart(today()), ws=STATS_UI.ws&&STATS_UI.ws<=cur?STATS_UI.ws:cur;
  const day=STATS_UI.day&&STATS_UI.day>=ws&&STATS_UI.day<=addDays(ws,6)?STATS_UI.day:null;
  const v=statsWeekView(ws,day);
  const btn=(dir,lbl,ic,off)=>'<button type="button" class="k-icon wk-step" data-k="st-step'+dir+'"'+(off?' disabled':'')+' aria-label="'+esc(t(lbl))+'"'+
    (off?'':' onclick="statsWeek('+dir+',this)"')+'>'+icon(ic,20)+'</button>';
  const nav='<div class="wk-nav">'+btn(-1,'stats.weekPrev','back',false)+'<span class="wk-range">'+esc(fmtDate(ws)+' – '+fmtDate(addDays(ws,6)))+'</span>'+
    btn(1,'stats.weekNext','fwd',ws>=cur)+'</div>';
  /* The week as a whole, then each of its days; a day with sets is marked. */
  const chips=uiChips([['w',t('stats.week')]].concat(v.days.map(d=>[d.date,fmtDate(d.date,{weekday:'short'})+' '+fmtDate(d.date,{day:'numeric'})+(d.sets?' •':'')])),
    day||'w','statsDay');
  const rows=v.rows.map(r=>{
    const L=lm(r.m)||{}, st=t(STATS_ST_KEY[r.st]||'stats.stNone');
    const n=day?r.day:r.week;
    const sub=day?t('stats.rowDay',{w:r.week,st:st}):t('stats.rowWeek',{st:st,mev:L.mev,mrv:L.mrv})+(r.ind?' · '+t('stats.indN',{v:r.ind}):'');
    return uiRow({label:esc(tr(mn(r.m))),sub:esc(sub),raw:true,cls:'wk-wrap',
      end:'<span class="wk-num">'+esc(t('stats.setsN',{n:n}))+'</span>'});
  });
  if(!rows.length)rows.push(uiRow({label:esc(t(day?'stats.noSetsDay':'stats.noSetsWeek')),raw:true}));
  /* Muscles with nothing are one row at the end, opened on a tap — never a
     wall of zeros above the ones that matter. */
  if(v.zero.length){
    rows.push(uiRow({label:esc(t('stats.zeroN',{n:v.zero.length})),raw:true,chev:!STATS_UI.zero,onclick:'statsZero(this)',
      sub:STATS_UI.zero?esc(v.zero.map(k=>tr(mn(k))).join(', ')):'',cls:'wk-wrap'}));
  }
  return'<div class="k-sec">'+esc(t('stats.secBody'))+'</div>'+nav+chips+
    '<div class="k-list st-body">'+bodyMap(v.tone,{sex:SEX(),place:'stats'})+'</div>'+
    uiList(rows)+statsTail(statsWeekNote(v),'body');
}
function statsWeek(dir,el){
  const cur=weekStart(today()), ws=addDays(STATS_UI.ws||cur,7*dir);
  if(ws>cur)return;
  const since=statsSince(); if(since&&addDays(ws,6)<since){proOpen('stats');return}
  STATS_UI.ws=ws; STATS_UI.day=null;
  statsRedraw(el,['body']);
}
function statsDay(v,el){
  STATS_UI.day=v==='w'?null:v;
  statsRedraw(el,['body']);
}
function statsZero(el){STATS_UI.zero=!STATS_UI.zero;statsRedraw(el,['body'])}

/* ---------- 3. sets per muscle over time ---------- */
function statsSeriesHTML(p){
  const mus=p.mus||statsDefaultMus(p.per);
  const s=statsSeries(mus,p.per,p.step);
  const avail=Object.keys(MUS).filter(k=>!MUS[k].opt||mus.indexOf(k)>=0);
  let chart;
  if(!s.muscles.length)chart=uiList([uiRow({label:esc(t('stats.noMus')),raw:true,cls:'wk-wrap'})]);
  else if(!s.buckets.some(b=>s.muscles.some(k=>b.val[k]>0)))chart=uiList([uiRow({label:esc(t('stats.noData')),raw:true,cls:'wk-wrap'})]);
  else chart='<div class="k-list st-chart">'+statsChart(s)+'</div>'+uiList(statsLegend(s));
  return'<div class="k-sec">'+esc(t('stats.secSeries'))+'</div>'+
    uiChips([['w',t('stats.stepW')],['m',t('stats.stepM')]],p.step,'statsStep')+
    chart+
    '<div class="k-sec">'+esc(t('stats.pick'))+'</div>'+
    uiChips(avail.map(k=>[k,tr(mn(k))]),s.muscles,'statsMus')+
    statsTail(statsSeriesNote(s),'series');
}
function statsLegend(s){
  const rows=s.muscles.map((k,i)=>uiRow({pic:'<svg class="st-swatch" viewBox="0 0 28 8" aria-hidden="true"><line x1="1" y1="4" x2="27" y2="4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"'+
    (STATS_DASH[i]?' stroke-dasharray="'+STATS_DASH[i]+'"':'')+'/></svg>',label:esc(tr(mn(k))),raw:true}));
  const L=s.muscles.length===1?lm(s.muscles[0]):null;
  if(L&&s.step==='w')rows.push(uiRow({label:esc(t('stats.band',{mev:L.mev,mrv:L.mrv})),raw:true,cls:'wk-wrap wk-note'}));
  if(s.muscles.length===1&&s.step==='m')rows.push(uiRow({label:esc(t('stats.noBandM')),raw:true,cls:'wk-wrap wk-note'}));
  const lb=s.buckets[s.buckets.length-1];
  if(lb&&lb.partial&&s.muscles.some(k=>lb.val[k]!=null))rows.push(uiRow({label:esc(t(s.step==='w'?'stats.partialW':'stats.partialM')),raw:true,cls:'wk-wrap wk-note'}));
  return rows;
}
/* The line chart: hand-drawn SVG like the rest of the app's charts. A gap
   (a week with no training) breaks the line; the last, unfinished point is
   hollow and reached by a dotted segment. Type is 11 px at the phone's
   width (the viewBox is drawn about 1:1). */
function statsChart(s){
  const W=340,H=180,L=30,R=10,T=12,B=24, n=s.buckets.length;
  const band=s.muscles.length===1&&s.step==='w'?lm(s.muscles[0]):null;
  let mx=0; s.buckets.forEach(b=>s.muscles.forEach(k=>{if(b.val[k]!=null)mx=Math.max(mx,b.val[k])}));
  if(band)mx=Math.max(mx,band.mrv);
  const top=Math.max(4,Math.ceil(mx*1.1/2)*2);
  const X=i=>n<2?(L+W-R)/2:L+i*(W-L-R)/(n-1), Y=v=>T+(1-v/top)*(H-T-B);
  let g='';
  [0,0.5,1].forEach(f=>{const v=Math.round(top*f),y=Y(v).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".2"/>'+
      '<text x="'+(L-6)+'" y="'+(+y+4)+'" font-size="11" text-anchor="end" fill="currentColor">'+fmtNum(v)+'</text>'});
  if(band)g+='<rect x="'+L+'" y="'+Y(band.mrv).toFixed(1)+'" width="'+(W-L-R)+'" height="'+(Y(band.mev)-Y(band.mrv)).toFixed(1)+'" fill="currentColor" opacity=".1"/>';
  const lab=[0,Math.floor((n-1)/2),n-1].filter((x,i,a)=>a.indexOf(x)===i&&x>=0);
  lab.forEach((i,j)=>{
    g+='<text x="'+X(i).toFixed(1)+'" y="'+(H-6)+'" font-size="11" fill="currentColor" text-anchor="'+(n<2?'middle':(j===0?'start':(i===n-1?'end':'middle')))+'">'+
      esc(fmtDate(s.buckets[i].from,s.step==='m'?{month:'short'}:{day:'numeric',month:'short'}))+'</text>'});
  let lines='';
  s.muscles.forEach((k,mi)=>{
    const dash=STATS_DASH[mi]?' stroke-dasharray="'+STATS_DASH[mi]+'"':'';
    let d='', pen=false, last=null;
    s.buckets.forEach((b,i)=>{
      const v=b.val[k];
      if(v==null){pen=false;last=null;return}
      if(b.partial){
        if(last)lines+='<line x1="'+X(last.i).toFixed(1)+'" y1="'+Y(last.v).toFixed(1)+'" x2="'+X(i).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="var(--fg)" stroke-width="1.5" stroke-dasharray="1.5 3" stroke-linecap="round"/>';
        lines+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="3.2" fill="var(--tile)" stroke="var(--fg)" stroke-width="1.5"/>';
        return;
      }
      d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)+' '; pen=true; last={i:i,v:v};
      lines+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="2.4" fill="var(--fg)"/>';
    });
    if(d)lines='<path d="'+d.trim()+'" fill="none" stroke="var(--fg)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'+dash+'/>'+lines;
  });
  return'<svg class="st-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(t('stats.secSeries'))+'">'+g+lines+'</svg>';
}
