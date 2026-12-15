/* OVERHUMAN — screen: progress
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: progress
   ============================================================ */
/* The week drawn on the body, with the muscle open under the chart outlined.
   Its own function so picking a column can redraw it in place. */
function progBody(){
  const wk=addDays(weekStart(today()),-7*VWK),v=weeklyVol(wk),vi=weeklyInd(wk);
  return bodyMap(bodyForWeek(v,vi),{sex:SEX(),sel:VUSER?VSEL:null,pick:'vcPick'})+
    '<div class="bmlg"><span><i class="p"></i>'+esc(tr('Свої сети'))+'</span><span><i class="s"></i>'+esc(tr('Лише як допоміжний'))+'</span>'+
    (VUSER&&VSEL?'<span><i class="o"></i>'+esc(tr(mn(VSEL)))+'</span>':'')+'</div>';
}
/* The week's volume card: chart, body and its own ‹ › — redrawn in place. */
function progVolHTML(){
  const wk=addDays(weekStart(today()),-7*VWK),v=weeklyVol(wk),vi=weeklyInd(wk);
  const ks=Object.keys(MUS).filter(k=>v[k]||vi[k]||!MUS[k].opt);
  /* The same numbers as the bars under it, as a picture: what this week has
     actually been spent on, readable without going down the list. */
  const wl=VWK?fmtD(wk)+' – '+fmtD(addDays(wk,6)):tr('Цей тиждень');
  const head='<div class="vcweek"><button class="iconbtn sm" aria-label="Попередній тиждень" data-k="vc-prev" onclick="vcWeek(1,this)">'+icon('back',16)+'</button>'+
    '<b>'+esc(wl)+'</b><button class="iconbtn sm" aria-label="Наступний тиждень" data-k="vc-next" onclick="vcWeek(-1,this)" '+(VWK?'':'disabled')+'>'+icon('fwd',16)+'</button></div>';
  /* the zone bars or the radar, when the person picked one of them (ui/charts.js musVolProg; Ivan, 14 Dec) */
  const look=musLook('prog'); if(look!=='cols')return musVolProg(look,wk,v,vi,head);
  return volChart(v,vi,ks,{head,hip:hipDriveIn(weekSessions(wk))})+'<div class="vcbody">'+progBody()+'</div>';
}
/* ---------- Trend (Analytics › Gym; Ivan, 14 Dec: option A) ----------
   «Тренди, треба професійніше, детальніше, з кращим дизайном і слайдером» — and, on the period control, «не кругами».
   One chart with a metric switch over it and the period under it (both uiSeg, both kept: viewOf/viewSet). The
   headline answers first: the week (or month) with its number, the change against the one before in ok/warn,
   and the rest of that week in four numbers. A finger on the chart reads one column out — the headline becomes
   that column, a line stands on it and the muscles under the chart follow; the reading is not a choice, so it is
   not stored (as the sport chart's own readout, screen-sport.js weeksChart).
   What used to be here stays reachable: stimulating reps and working sets are two of the metrics, By week /
   By month are the period (12 wk is the old ten weeks, 1 yr the old months), and the paragraph about
   stimulating reps sits behind the STIM (i), with the RIR it is missing said on the week itself.
   The numbers are the app's own selectors (weekSessions, countSets, stimIn, sessionStats, volumeOf); records
   are liftNewBests, read in one pass (trdRecords) — test/trend.test.js holds the pass equal to it. */
const TRD_PER={'4w':{n:4,by:'w'},'12w':{n:12,by:'w'},'6m':{n:26,by:'w'},'1y':{n:12,by:'m'}};
const TRD_MET=['sets','stim','vol','n','dur'];
/* The period: its own key, starting from the old By week / By month choice so nobody's pick is lost. */
const TRDPER=()=>{const v=viewOf('prog.period',viewOf('prog.range','w')==='m'?'1y':'12w');return TRD_PER[v]?v:'12w'};
const TRDMET=()=>{const v=viewOf('prog.metric','sets');return TRD_MET.indexOf(v)>=0?v:'sets'};
/* the old name, still what the weekly / monthly question reads */
const PRANGE=()=>TRD_PER[TRDPER()].by==='m'?'m':'w';

/* Every record a session set, for all sessions at once: what liftNewBests says one call at a time (a heavier
   top set than everything before it; a heavier weight for a rep count already done), in one pass per movement.
   «Before» a session is every other session up to its day, the same day's included, as liftBests reads it.
   Calling liftNewBests for each session of half a year took a third of a second on a slowed phone. */
function trdRecords(since){
  /* only the movements trained on or after `since` can carry a record the period shows; the rest are skipped */
  const want=since?{}:null;
  if(want)(ST.sessions||[]).forEach(s=>{if(s&&s.date>=since)(s.entries||[]).forEach(en=>{if(en&&en.exId)want[en.exId]=1})});
  const by={};
  (ST.sessions||[]).forEach(s=>{if(!s||!s.date)return;(s.entries||[]).forEach(en=>{if(!en||!en.exId||(want&&!want[en.exId]))return;
    const sets=(en.sets||[]).filter(x=>isWork(x)&&x.reps>0&&x.w>=0);
    (by[en.exId]=by[en.exId]||[]).push({s,sets})})});
  const out={};                                       // session id → [{exId,n}]
  Object.keys(by).forEach(exId=>{
    const rows=by[exId];
    /* per day: the sets of each session, so a session can be left out of its own «before» */
    const days={};rows.forEach(r=>{(days[r.s.date]=days[r.s.date]||[]).push(r)});
    const order=Object.keys(days).sort();
    let topW=null;const exact={};                    // everything on days before this one
    const add=(acc,x)=>{const w=x.w||0;if(acc.top==null||w>acc.top)acc.top=w;if(acc.ex[x.reps]==null||w>acc.ex[x.reps])acc.ex[x.reps]=w};
    order.forEach(d=>{
      const list=days[d];
      /* one session per (session, movement): a movement logged twice in a session is one call of liftNewBests */
      const seen=new Map();list.forEach(r=>{const k=r.s.id||r.s;if(!seen.has(k))seen.set(k,{s:r.s,sets:[]});seen.get(k).sets.push(...r.sets)});
      const sess=[...seen.values()];
      sess.forEach(me=>{
        /* «before»: the days before, plus the other sessions of this day (no copy when there are none) */
        let bex=exact,btop=topW;
        if(sess.length>1){const acc={top:topW,ex:Object.assign({},exact)};sess.forEach(o=>{if(o!==me)o.sets.forEach(x=>add(acc,x))});bex=acc.ex;btop=acc.top}
        if(btop==null){return}                       // a first time is not a record
        let n=0,myTop=null;me.sets.forEach(x=>{const w=x.w||0;if(myTop==null||w>myTop)myTop=w});
        if(myTop!=null&&myTop>btop)n=1;
        /* for each rep count done before: the heaviest for that many reps or more, before against with this
           session — one walk down the rep counts, both sides at once */
        const ks=Object.keys(bex).map(Number).sort((x,y)=>y-x), ms=me.sets.map(x=>[+x.reps,x.w||0]).sort((x,y)=>y[0]-x[0]);
        let bm=null,mb=null,mi=0;
        ks.forEach(k=>{if(bm==null||bex[k]>bm)bm=bex[k];
          while(mi<ms.length&&ms[mi][0]>=k){if(mb==null||ms[mi][1]>mb)mb=ms[mi][1];mi++}
          if(mb!=null&&mb>bm)n++});
        if(n){const id=me.s.id;(out[id]=out[id]||[]).push({exId,n})}
      });
      sess.forEach(o=>o.sets.forEach(x=>{const w=x.w||0;if(topW==null||w>topW)topW=w;if(exact[x.reps]==null||w>exact[x.reps])exact[x.reps]=w}));
    });
  });
  return out;
}
/* One column: a week (by 'w') or a calendar month (by 'm'), a..b exclusive. */
function trdRow(a,b,cur,mon,rec){
  const ss=ST.sessions.filter(s=>s.date>=a&&s.date<b), x=stimIn(a,b);
  let vol=0,dur=0,prs=0;const pl=[];
  ss.forEach(s=>{vol+=sessionStats(s).vol;dur+=s.durationMin||0;
    (rec&&rec[s.id]||[]).forEach(r=>{prs+=r.n;const e=exById(r.exId);if(e&&pl.indexOf(e)<0)pl.push(e)})});
  return{a,b:addDays(b,-1),mon,cur,sets:countSets(ss),stim:x.stim,rated:x.rated,unr:x.unrated,
    n:ss.filter(sessionCounted).length,vol,dur,prs,pl,dir:volumeOf(ss).dir};
}
/* ---- The window and the honest comparison (Ivan, 15 Dec: the trend always said he was progressing, and with a
   year chosen it compared a month with a month; the rule he approved, «ок»: compare within the period chosen,
   against the average of several finished weeks or months rather than one neighbour; a week or month still
   going only against the same days, or marked "so far"; too little data, no line; green and red only where
   there is a target).
   The period is its columns, oldest first, the last one the week or month still going. What the card says about
   the period is the average of its finished columns, against the same number of finished columns right before it
   — only when the log reaches back that far. The open column is said apart, against the same days of the column
   before it. Nothing here is coloured: a count of sets judges nothing.
   This is the card's own helper until domain/compare.js (cmpPeriod) is on main; it reads the same columns. */
const trdNext=(x,by)=>{if(by==='w')return addDays(x,7);const d=new Date(x+'T12:00:00');return iso(new Date(d.getFullYear(),d.getMonth()+1,1))};
const trdPrev=(x,by)=>{if(by==='w')return addDays(x,-7);const d=new Date(x+'T12:00:00');return iso(new Date(d.getFullYear(),d.getMonth()-1,1))};
function trdCols(a,b,by,rec){
  const out=[],td=today();
  for(let x=a;x<=b;x=trdNext(x,by)){const e=trdNext(x,by);out.push(trdRow(x,e,td>=x&&td<e,by==='m'?new Date(x+'T12:00:00'):null,rec))}
  return out;
}
function trdData(per){
  per=per||TRDPER();
  const P=TRD_PER[per], by=P.by, st=weekStart(today()), now=new Date(today()+'T12:00:00');
  const a=by==='w'?addDays(st,-7*(P.n-1)):iso(new Date(now.getFullYear(),now.getMonth()-(P.n-1),1));
  const b=by==='w'?st:iso(new Date(now.getFullYear(),now.getMonth(),1));
  const cols=trdCols(a,b,by,trdRecords(a)), done=cols.filter(r=>!r.cur), open=cols.find(r=>r.cur)||null, k=done.length;
  const first=(ST.sessions||[]).reduce((m,s)=>s&&s.date&&(!m||s.date<m)?s.date:m,null);
  const firstCol=!first?null:by==='w'?weekStart(first):first.slice(0,7)+'-01';
  let pa=a;for(let i=0;i<k;i++)pa=trdPrev(pa,by);
  /* the columns before, only when every one of them is inside the log */
  const prev=k&&firstCol&&pa>=firstCol?trdCols(pa,trdPrev(a,by),by,null):null;
  /* the open column so far, and the same days of the one before it (never past its own end) */
  let so=null;
  if(open){const days=Math.round((new Date(today()+'T12:00:00')-new Date(open.a+'T12:00:00'))/864e5)+1, pa2=trdPrev(open.a,by);
    let e=addDays(pa2,days);if(e>open.a)e=open.a;
    so={days,p:trdRow(pa2,e,false,null,null)}}
  return{per,by,a,b,cols,done,open,k,prev,so,first,rows:[null].concat(cols)};
}
/* A metric over columns: the mean per column. Stimulating reps only over the columns where RIR was logged; none,
   no number. */
function trdMean(cols,met){
  if(!cols||!cols.length)return null;
  const use=met==='stim'?cols.filter(r=>r.rated):cols;
  if(!use.length)return null;
  return use.reduce((s,r)=>s+TRD_V[met](r),0)/use.length;
}
/* how a number is written in a sentence: workouts keep one decimal (0.7 a week), the rest are whole */
function trdFmt(met,v){
  if(v==null)return'—';
  if(met==='vol')return trdKg(v);
  if(met==='dur')return trdHM(v);
  if(met==='n')return fmtNum(Math.round(v*10)/10);
  return fmtNum(Math.round(v));
}
/* What each metric reads off a column, and how it is written. Stimulating reps exist only where RIR was logged:
   a column with sets and no rated set has no value (null), not a zero. */
const TRD_V={
  sets:r=>r.sets, n:r=>r.n, vol:r=>r.vol, dur:r=>r.dur,
  stim:r=>r.rated?r.stim:(r.sets?null:0)
};
function trdKg(v){return v>=10000?t('trend.t',{n:Math.round(v/100)/10}):t('trend.kg',{n:Math.round(v)})}
function trdHM(m){m=Math.round(m||0);return m>=60?t('trend.hm',{h:Math.floor(m/60),m:String(m%60).padStart(2,'0')}):t('trend.min',{m})}
/* the headline's big number and its unit, from one counted key ("{n} sets"): the number is drawn large, the
   rest of the same sentence small beside it, so the unit always agrees with the number in both languages */
function trdSplit(key,v){const n=fmtNum(v),s=t(key,{n:v}),i=s.indexOf(n);return[n,i<0?s:(s.slice(0,i)+s.slice(i+n.length)).trim()]}
function trdBig(met,v){
  if(met==='vol')return v>=10000?[fmtNum(Math.round(v/100)/10),t('trend.tU')]:[fmtNum(Math.round(v)),t('trend.kgU')];
  if(met==='dur'){const h=Math.floor(v/60),m=Math.round(v%60);return h?[h+':'+String(m).padStart(2,'0'),t('trend.hU')]:[fmtNum(m),t('trend.minU')]}
  if(met==='stim')return trdSplit('trend.reps',v);
  if(met==='n')return trdSplit('trend.workouts',v);
  return trdSplit('trend.sets',v);
}
/* The column the chart lights when no finger is on it: the current one once it has a workout, otherwise the
   last one that had one. */
function trdHeadIdx(rows){
  const n=rows.length;if(rows[n-1].n)return n-1;
  for(let i=n-2;i>=1;i--)if(rows[i].n)return i;
  return n-1;
}
/* The dashed average: the finished columns only — the current one is still going. */
function trdAvg(rows,met){
  if(met==='stim')return null;
  const done=rows.slice(1).filter(r=>!r.cur);
  if(!done.length||!done.some(r=>r.n))return null;
  return done.reduce((s,r)=>s+TRD_V[met](r),0)/done.length;
}
function trdWhen(r,by){
  if(by==='m')return r.mon.toLocaleDateString(LOC(),{month:'long',year:'numeric'});
  return t('trend.week',{a:fmtD(r.a),b:fmtD(r.b)});
}
function trdWinWhen(D){
  const m=D.by==='m', f=x=>m?new Date(x+'T12:00:00').toLocaleDateString(LOC(),{month:'short',year:'numeric'}):fmtD(x);
  return t('trend.winWhen',{a:f(D.a),b:f(m?D.b:D.cols[D.cols.length-1].b),len:t(m?'trend.nMonths':'trend.nWeeks',{n:D.cols.length})});
}
/* The two lines under the number, about the period: against the same number of finished columns before it (or,
   where the log does not reach that far, the last full column as it was), and the open column against the same
   days of the one before it. */
function trdPerLines(D,met){
  const m=D.by==='m', avg=trdMean(D.done,met), out=[];
  if(avg==null)return out;
  const pv=D.prev?trdMean(D.prev,met):null;
  if(pv!=null)out.push(t(m?'trend.cmpM':'trend.cmpW',{v:trdFmt(met,pv),n:D.k}));
  else{const ld=D.done[D.done.length-1], lv=ld?TRD_V[met](ld):null;
    if(lv!=null)out.push(t(m?'trend.lastM':'trend.lastW',{when:m?ld.mon.toLocaleDateString(LOC(),{month:'long'}):fmtD(ld.a),v:trdFmt(met,lv)}))}
  if(D.so){const v=TRD_V[met](D.open), p=TRD_V[met](D.so.p);
    if(v!=null&&p!=null)out.push(t(m?'trend.soM':'trend.soW',{n:D.so.days,v:trdFmt(met,v),p:trdFmt(met,p)}))}
  return out;
}
/* The headline: the period (no finger on the chart) or the column being read. Fixed heights, so the chart under
   it never moves while a finger reads the columns. */
function trdHead(D,met,sel){
  const by=D.by, m=by==='m';
  let when,big,lines,pr;
  if(sel==null){
    const avg=trdMean(D.done,met), prs=D.cols.reduce((s,r)=>s+r.prs,0);
    when=trdWinWhen(D);pr=prs;
    if(avg==null)big='<b class="num">—</b><span>'+esc(t('trend.noRir'))+abbrInfo('STIM')+'</span>';
    else{const b=trdBig(met,met==='n'?Math.round(avg*10)/10:met==='vol'||met==='dur'?avg:Math.round(avg));
      big='<b class="num">'+esc(b[0])+'</b><span>'+esc(b[1]+' '+t(m?'trend.perM':'trend.perW'))+(met==='stim'?abbrInfo('STIM'):'')+'</span>'}
    lines=trdPerLines(D,met);
  }else{
    const r=D.rows[sel], v=TRD_V[met](r), avg=trdMean(D.done,met);
    when=trdWhen(r,by)+(r.cur?' · '+t('trend.soFar'):'');pr=r.prs;lines=[];
    if(v==null){big='<b class="num">—</b><span>'+esc(t('trend.noRir'))+abbrInfo('STIM')+'</span>';lines.push(t('trend.noRirWhy',{n:r.sets}))}
    else{const b=trdBig(met,v);big='<b class="num">'+esc(b[0])+'</b><span>'+esc(b[1])+(met==='stim'?abbrInfo('STIM'):'')+'</span>';
      if(met==='stim'&&r.unr)lines.push(t('trend.rirPart',{r:r.rated,n:r.rated+r.unr}));
      if(avg!=null)lines.push(t(m?'trend.avgM':'trend.avgW',{v:trdFmt(met,avg)}));
      if(r.cur&&D.so){const p=TRD_V[met](D.so.p);if(p!=null)lines.push(t(m?'trend.sameM':'trend.sameW',{n:D.so.days,p:trdFmt(met,p)}))}}
  }
  return'<div class="tndwhen"><span>'+esc(when)+'</span>'+(pr?'<span class="tndpr">▪ '+esc(t('trend.records',{n:pr}))+'</span>':'')+'</div>'+
    '<div class="tndbig">'+big+'</div><div class="tndlines">'+lines.slice(0,2).map(l=>'<div class="tnddl">'+esc(l)+'</div>').join('')+'</div>';
}
/* Round gridlines: a step of 1, 2, 2.5 or 5 times a power of ten, three or four lines. */
function trdNice(max){
  if(!(max>0))return{top:4,step:1};
  const raw=max/3,p=Math.pow(10,Math.floor(Math.log10(raw)));
  const step=[1,2,2.5,5,10].map(m=>m*p).find(s=>s>=raw-1e-9);
  return{top:Math.ceil(max/step-1e-9)*step,step};
}
function trdAxis(met,v){
  if(met==='vol')return v>=1000?fmtNum(v/1000):fmtNum(v);
  if(met==='dur')return fmtNum(Math.round(v/6)/10);
  return fmtNum(v);
}
/* The chart. Columns in the text colour, faint; the read column full; the column still going is an outline
   ("so far"). Each x label sits centred under its own column. An empty column is a short tick on the baseline; a
   column with sets and no RIR on the stimulating-reps chart is an outlined stub (no number, not a zero). A square
   over a column: a record was set that week. */
const TRD_W=320, TRD_H=176, TRD_PL=16, TRD_PR=34, TRD_T=14, TRD_B=26;
function trdChart(rows,met,by,hi){
  const cols=rows.slice(1), n=cols.length, v=cols.map(TRD_V[met]);
  const avg=trdAvg(rows,met), mxv=Math.max.apply(null,v.map(x=>x||0).concat(avg||0)), g=trdNice(mxv);
  const W=TRD_W,H=TRD_H,PL=TRD_PL,PR=TRD_PR,T=TRD_T,B=TRD_B, step=(W-PL-PR)/n, bw=Math.max(3,Math.min(step*.62,22)), y0=H-B, span=y0-T;
  const Y=x=>y0-x/g.top*span, X=i=>PL+i*step+step/2;
  const every=by==='m'?2:(n>12?4:(n>4?3:1));
  const avgY=avg!=null?Y(avg):null;
  let s='';
  for(let k=0;k*g.step<=g.top+1e-9;k++){const y=k*g.step,yy=Y(y).toFixed(1);
    s+='<line x1="'+PL+'" x2="'+(W-PR+4)+'" y1="'+yy+'" y2="'+yy+'" class="tndgrid'+(k?'':' base')+'"/>';
    if(avgY==null||Math.abs(avgY-Y(y))>=13)s+='<text x="'+(W-PR+8)+'" y="'+(+yy+4)+'" class="tndyl">'+esc(trdAxis(met,y))+'</text>';
  }
  cols.forEach((r,i)=>{
    const x=X(i), val=v[i], on=i===hi-1;
    if(val>0){const h=Math.max(2,val/g.top*span);
      s+='<rect class="tndbar'+(on?' on':'')+(r.cur?' so':'')+'" style="--d:'+(i*16)+'ms" x="'+(x-bw/2).toFixed(1)+'" y="'+(y0-h).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(2,bw/4).toFixed(1)+'"/>';
      if(by==='w'&&r.prs&&(met==='sets'||met==='vol'))s+='<rect class="tndrec" x="'+(x-2.5).toFixed(1)+'" y="'+(y0-h-9.5).toFixed(1)+'" width="5" height="5"/>';
    }else if(val==null){
      s+='<rect class="tndnorir'+(on?' on':'')+'" x="'+(x-bw/2).toFixed(1)+'" y="'+(y0-14)+'" width="'+bw.toFixed(1)+'" height="14" rx="'+Math.min(2,bw/4).toFixed(1)+'"/>';
    }else s+='<line class="tndtick'+(on?' on':'')+'" x1="'+(x-3).toFixed(1)+'" x2="'+(x+3).toFixed(1)+'" y1="'+(y0-1.5)+'" y2="'+(y0-1.5)+'"/>';
    if((n-1-i)%every===0)s+='<text x="'+x.toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" class="tndxl">'+esc(by==='m'?r.mon.toLocaleDateString(LOC(),{month:'short'}).replace(/\.$/,''):fmtD(r.a))+'</text>';
  });
  if(avgY!=null){const yy=avgY.toFixed(1);
    s+='<line class="tndavg" x1="'+PL+'" x2="'+(W-PR+4)+'" y1="'+yy+'" y2="'+yy+'"/>'+
      '<text x="'+(W-PR+8)+'" y="'+(+yy-2)+'" class="tndavgv">'+esc(trdAxis(met,Math.round(avg)))+'</text>'+
      '<text x="'+(W-PR+8)+'" y="'+(+yy+10)+'" class="tndavgl">'+esc(t('trend.avg'))+'</text>'}
  /* the reading line: stands on the read column; moved by trdShow, never drawn twice */
  s='<line class="tndrule" x1="0" x2="0" y1="0" y2="'+y0+'" style="transform:translateX('+X(Math.max(0,hi-1)).toFixed(1)+'px)"/>'+s;
  /* Each column's strip of the chart is where the finger reads it. The chart itself is the one control (a slider
     over the columns): a column 21 px wide is no tap target, the whole chart is. */
  cols.forEach((r,i)=>{
    s+='<rect class="tndhit" x="'+(PL+i*step).toFixed(1)+'" y="0" width="'+step.toFixed(1)+'" height="'+H+'" data-i="'+(i+1)+'" aria-hidden="true"/>';
  });
  return'<svg class="chart tndchart" viewBox="0 0 '+W+' '+H+'" data-n="'+n+'" role="slider" tabindex="0" aria-label="'+esc(t(by==='m'?'trend.chartM':'trend.chart',{metric:trdMetName(met)}))+'"'+
    ' aria-valuemin="1" aria-valuemax="'+n+'" aria-valuenow="'+hi+'" aria-valuetext="'+esc(trdLab(rows[hi],met,by))+'"'+
    ' onpointerdown="trdDown(event)" onclick="trdClick(event)" onkeydown="trdKey(event)">'+s+'</svg>';
}
function trdMetName(met){return t({sets:'trend.mSets',stim:'trend.mStim',vol:'trend.mVol',n:'trend.mN',dur:'trend.mDur'}[met])}
/* what a column says when it is read out: its week or month and its value */
function trdLab(r,met,by){
  const val=TRD_V[met](r), txt=val==null?t('trend.noRir'):met==='vol'?trdKg(val):met==='dur'?trdHM(val):fmtNum(val);
  return t('trend.read',{when:trdWhen(r,by),v:txt+(met==='vol'||met==='dur'?'':' '+trdMetName(met).toLowerCase())});
}
/* The five metrics as a list under the chart (Ivan, 15 Dec: T1). A tap makes a row the chart's metric (kept:
   prog.metric). With no finger on the chart a row says the period's average and the one before it; while a column
   is read it says that column's number and the period's average — the four facts the old headline carried. */
function trdList(D,met,sel){
  const m=D.by==='m', r=sel!=null?D.rows[sel]:null;
  const cap=r?[trdWhen(r,D.by),t('trend.colAvg')]:[t(m?'trend.colPerM':'trend.colPerW'),t('trend.colBefore')];
  return'<div class="tndlist"><div class="tndcap" aria-hidden="true"><span>'+esc(cap[0])+'</span><span>'+esc(cap[1])+'</span></div>'+
    '<div role="radiogroup" aria-label="'+esc(t('trend.metricLabel'))+'">'+TRD_MET.map(k=>{const on=k===met, avg=trdMean(D.done,k);
      let a,b;
      if(r){a=TRD_V[k](r);b=avg}
      else{a=avg;b=a==null||!D.prev?null:trdMean(D.prev,k)}
      return'<button type="button" role="radio" aria-checked="'+on+'" class="tndrow'+(on?' on':'')+'" data-m="'+k+'" onclick="trdMetric(\''+k+'\',this)">'+
        '<span class="tndmk" aria-hidden="true"></span><span class="tndnm">'+esc(trdMetName(k))+'</span>'+
        '<b class="num">'+esc(trdFmt(k,a))+'</b><span class="tndvs">'+esc(a==null||b==null?'':trdFmt(k,b))+'</span></button>'}).join('')+
    '</div></div>';
}
/* Sets by muscle for the column the chart lights: its own block (Ivan, 15 Dec: «не зрозуміло чи час привʼязаний
   до першого блоку чи 2 блоку»), saying which column it reads. The first four, the rest on a tap (kept). */
const TRDMUS=()=>viewOf('prog.trMus',0)===1;
function trdMus(r,by){
  const dir=Object.entries(r.dir).sort((a,b)=>b[1]-a[1]||(mn(a[0])<mn(b[0])?-1:1));
  const when=trdWhen(r,by)+(r.cur?' · '+t('trend.soFar'):'');
  if(!dir.length)return'<div class="tndmh">'+esc(t('trend.musWhich',{when}))+'</div><div class="tndmh">'+esc(t('trend.musNone'))+'</div>';
  const mx=dir[0][1], open=TRDMUS(), show=open?dir:dir.slice(0,4);
  return'<div class="tndmh">'+esc(t('trend.musWhich',{when}))+'</div>'+
    show.map(([k,n])=>'<div class="tndmr"><span>'+esc(tr(mn(k)))+'</span><i><em style="width:'+Math.round(n/mx*100)+'%"></em></i><b class="num">'+fmtNum(n)+'</b></div>').join('')+
    (dir.length>4?uiRow({label:esc(open?t('trend.musLess'):t('trend.musMore',{n:dir.length})),raw:true,onclick:'trdMusToggle(this)',chev:!open,attr:'aria-expanded="'+open+'" data-k="trdmus"'}):'');
}
/* The card and the muscles block, drawn from one reading of the log. */
function progTrendParts(){
  const met=TRDMET(), D=trdData(), hi=trdHeadIdx(D.rows);
  const perSeg='<div class="tndper">'+uiSeg({id:'trdper',label:t('trend.periodLabel'),cur:D.per,act:'progRange({v},this)',
    items:[['4w',t('trend.p4w')],['12w',t('trend.p12w')],['6m',t('trend.p6m')],['1y',t('trend.p1y')]]})+'</div>';
  const none=!D.cols.some(r=>r.n);
  return{
    trend:perSeg+'<div class="tndhead tnd-'+met+'" role="status" aria-live="polite">'+(none?'<div class="tndwhen">'+esc(t('trend.none'))+'</div>':trdHead(D,met,null))+'</div>'+
      '<div class="tndbox">'+trdChart(D.rows,met,D.by,hi)+'</div>'+trdList(D,met,null),
    mus:trdMus(D.rows[hi],D.by)};
}
/* the muscles block is drawn right after the card, from the same reading (kept for that one draw) */
const TRD_C={mus:null};
function progTrendHTML(){const p=progTrendParts();TRD_C.mus=p.mus;return p.trend}
function progTrendMusBlock(){const m=TRD_C.mus!=null?TRD_C.mus:progTrendParts().mus;TRD_C.mus=null;
  return'<div class="sectitle">'+esc(t('trend.musTitle'))+'</div><div class="card tndmus" id="progtrmus">'+m+'</div>'}
function trdRedraw(){const p=progTrendParts();if(!uiRedraw('progtrend',p.trend))return render();uiRedraw('progtrmus',p.mus)}
/* A switch redraws only its own two blocks, and the switch stays under the finger. The old values ('w', 'm') still work. */
function progRange(r,el){
  const v=r==='w'?'12w':r==='m'?'1y':r;
  viewSet('prog.period',TRD_PER[v]?v:'12w');
  uiKeep(el,trdRedraw);
}
function trdMetric(m,el){
  viewSet('prog.metric',TRD_MET.indexOf(m)>=0?m:'sets');
  uiKeep(el,trdRedraw);
}
function trdMusToggle(el){
  viewSet('prog.trMus',TRDMUS()?0:1);
  const c=document.getElementById('progtrend'), k=c&&c.__trd, i=k&&k.sel!=null?k.sel:null;
  uiKeep(el,()=>{const box=document.getElementById('progtrmus');if(!c||!box)return render();const st=trdState(c);box.innerHTML=tr(trdMus(st.rows[i!=null?i:st.hi],st.by))});
}
/* ---- reading a column: the finger, a tap or Enter ----
   The card keeps its columns while it is being read (computed once, on the first touch); the headline, the list,
   the line and the muscles are replaced in place, the chart itself is never drawn again — so its bars do not rise
   again and nothing under the finger moves. The same column again puts the headline back. */
function trdState(card){
  const svg=card.querySelector('.tndchart'), k=card.__trd;
  /* a fresh drawing of the chart (a switch, a sync) starts a fresh reading */
  if(!k||k.svg!==svg){const D=trdData();card.__trd={svg,D,per:D.per,met:TRDMET(),by:D.by,rows:D.rows,hi:trdHeadIdx(D.rows),sel:null}}
  return card.__trd;
}
function trdShow(card,i){
  const st=trdState(card), svg=card.querySelector('.tndchart');
  if(!svg)return;
  if(st.sel===i)return;
  st.sel=i;
  const cur=i==null?st.hi:i, n=st.rows.length-1, step=(TRD_W-TRD_PL-TRD_PR)/n;
  svg.querySelectorAll('.tndbar,.tndnorir,.tndtick').forEach(b=>b.classList.remove('on'));
  svg.querySelectorAll('.tndhit').forEach(h=>{if(+h.dataset.i===cur){
    const x=+h.getAttribute('x')+step/2;
    svg.querySelectorAll('.tndbar,.tndnorir,.tndtick').forEach(b=>{const bx=b.tagName==='line'?(+b.getAttribute('x1')+3):(+b.getAttribute('x')+(+b.getAttribute('width'))/2);if(Math.abs(bx-x)<0.6)b.classList.add('on')})}});
  const rule=svg.querySelector('.tndrule');
  if(rule){rule.style.transform='translateX('+(TRD_PL+(cur-1)*step+step/2).toFixed(1)+'px)';rule.classList.toggle('vis',i!=null)}
  svg.setAttribute('aria-valuenow',cur);svg.setAttribute('aria-valuetext',trdLab(st.rows[cur],st.met,st.by));
  card.classList.toggle('tndreading',i!=null);
  const head=card.querySelector('.tndhead');if(head)head.innerHTML=tr(trdHead(st.D,st.met,i));
  const list=card.querySelector('.tndlist');if(list)list.outerHTML=tr(trdList(st.D,st.met,i));
  const mus=document.getElementById('progtrmus');if(mus)mus.innerHTML=tr(trdMus(st.rows[cur],st.by));
  haptic('tap');
}
/* A click (a mouse, or the click a touch leaves behind, which the finger already read) reads the column under it;
   the same column again puts the headline back. */
function trdClick(ev){
  const svg=ev.currentTarget, card=svg.closest('#progtrend');if(!card)return;
  if(card.__trdTouch!=null&&ev.timeStamp-card.__trdTouch<600)return;   // the events' own clock: the click a touch leaves behind
  const st=trdState(card), i=trdIdx(svg,ev.clientX);
  trdShow(card,st.sel===i?null:i);
}
/* The keyboard: left and right step through the columns from the one in the headline, Home / End go to the
   ends, Enter, Space or Escape put the headline back. */
function trdKey(ev){
  const svg=ev.currentTarget, card=svg.closest('#progtrend');if(!card)return;
  const st=trdState(card), n=st.rows.length-1, at=st.sel!=null?st.sel:st.hi;
  let i;
  if(ev.key==='ArrowLeft'||ev.key==='ArrowDown')i=Math.max(1,at-1);
  else if(ev.key==='ArrowRight'||ev.key==='ArrowUp')i=Math.min(n,at+1);
  else if(ev.key==='Home')i=1;
  else if(ev.key==='End')i=n;
  else if(ev.key==='Enter'||ev.key===' '||ev.key==='Escape')i=null;
  else return;
  ev.preventDefault();
  trdShow(card,i);
}
/* The finger: a column under it is read at once and the reading follows it, snapping to the column it is over.
   touch-action pan-y on the chart: an up-and-down drag still scrolls the page, a sideways one reads. */
function trdIdx(svg,clientX){
  const r=svg.getBoundingClientRect(), n=+svg.dataset.n, x=(clientX-r.left)/r.width*TRD_W;
  return Math.max(1,Math.min(n,Math.floor((x-TRD_PL)/((TRD_W-TRD_PL-TRD_PR)/n))+1));
}
function trdDown(ev){
  const svg=ev.currentTarget, card=svg.closest('#progtrend');if(!card||ev.button>0)return;
  if(ev.pointerType==='mouse')return;               // a mouse clicks a column (trdClick)
  const x0=ev.clientX;let moved=false;
  const move=e=>{if(!moved&&Math.abs(e.clientX-x0)<4)return;moved=true;trdShow(card,trdIdx(svg,e.clientX))};
  const end=e=>{svg.removeEventListener('pointermove',move);svg.removeEventListener('pointerup',end);svg.removeEventListener('pointercancel',end);
    if(e.type!=='pointerup')return;
    card.__trdTouch=e.timeStamp;
    /* a tap without a drag reads the column under it, or puts the headline back when it is the one being read */
    if(!moved){const st=trdState(card),i=trdIdx(svg,e.clientX);trdShow(card,st.sel===i?null:i)}};
  try{svg.setPointerCapture(ev.pointerId)}catch(e){}
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
}
/* Volume this week (body map, radar, sets against MEV / MRV and the block's week):
   one function, drawn by Progress and, in the new design, on top of Analytics · Overall. */
function progVolBlock(){return'<div class="sectitle">'+t('dist.weekVol')+'</div><div class="ml-box">'+musLookSeg('prog')+'<div class="'+(musLook('prog')==='cols'?'card':'ml-box')+'" id="progvol">'+progVolHTML()+'</div></div>'}
function viewProg(){
  let h=uiTitle(esc(tr('Прогрес')));

  const c=coach();
  /* The week in review: one row, a screen of its own behind it. */
  h+=weeklyOpenRow();
  h+=statsOpenRow();
  h+='<div class="sectitle">Аналіз</div>'+
     coachNotes(c,{empty:'<div class="card"><p class="muted sm" style="margin:0">Поки нема що сказати: мало даних.</p></div>'});

  h+=progVolBlock();
  h+='<div class="sectitle">Динаміка</div><div class="card" id="progtrend">'+progTrendHTML()+'</div>';
  h+=progTrendMusBlock();
  /* the new design: the twelve-week chart moves here from More, without its Weight mode (R3, Ivan 10 Dec) */
  if(ndOn())h+=meChart({noWeight:true});

  /* What is trained now by default; the whole history behind one tap. A summary first: how many are rising,
     holding, falling or too new to tell, and the first few rows; the whole list opens on a tap and stays open
     (viewOf 'prog.exOpen'). Drawn inside #progex so a tap redraws this part alone (uiKeep). */
  h+='<div class="sectitle">'+esc(t('prog.title'))+'</div><div id="progex">'+progExHTML()+'</div>';

  const fa=failAudit(28);
  if(fa.tot)h+='<div class="sectitle">Сети до відмови · 28 днів</div><div class="card">'+
    '<div class="spread"><div class="readout"><b class="num">'+Math.round(fa.pf)+'%</b><span>до відмови</span></div>'+
    '<div class="readout"><b class="num">'+fa.fail+'</b><span>з '+fa.tot+' сетів</span></div></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Нижче цільового RIR'+abbrInfo('RIR')+': '+Math.round(fa.po)+'% сетів.'+
    (fa.unrated?' Без RIR: '+fa.unrated+' сетів — вони не оцінюються.':'')+'</p></div>';
  return h;
}

const PEX_TOP=5;          /* rows shown while the list is closed */
const PEXOPEN=()=>viewOf('prog.exOpen',0)===1;
/* ---------- Progress by exercise (Ivan, 14 Dec: option P2 — «І де ж тут прогрес? Не дуже зрозуміло») ----------
   The answer first, in words and numbers: how many lifts the rule can read today and which way they go — or, when
   it can read none, that it is too early and which lifts are closest. Then the lifts it reads, each with the rule
   drawn on its sparkline (the best of the 3 sessions before as a grey step, the best of the last 3 as a dark one),
   the percent and the kilograms, and the date the reading is as of; then the ones nearest a reading; then one row
   that opens the rest. The rule is domain/training.js liftTrend and is not changed here; the sparkline follows the
   Trend card's period. A lift done with nothing added to the body says its reps, never «0 kg». */
const TRD_DAYS={'4w':28,'12w':84,'6m':182,'1y':365};
function pxpLift(r,day){
  const asOf=r.last>=addDays(day,-LIFT_RECENT)?day:r.last, B=liftBests(r.id,asOf);
  const bw=!!(B.real&&B.real.w===0), win=TRD_DAYS[TRDPER()]||84, since=addDays(asOf,-win);
  const pts=exTrend(r.id,400).filter(x=>x.e1rm>0&&x.date>=since&&x.date<=asOf);
  const tr=r.dir!=='new'?liftTrend(r.id,asOf):null;
  const ev=tr?liftRows(r.id,asOf).sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:a.at-b.at)).slice(-6):null;
  return{r,B,bw,asOf,pts,tr,ev,name:exNameIn(exById(r.id))};
}
/* the real best, as the exercise page has it (liftBests); reps for a lift with nothing added */
function pxpBest(x){
  const B=x.B;if(!B.real)return'';
  return x.bw?t('pexp.bwBest',{n:B.real.reps}):liftLine(B);
}
/* the sparkline: each session's best estimated max (reps for bodyweight work) over the period, laid out by date,
   the first and the latest dot. Where the rule reads the lift, its two halves are drawn under the line: the best of
   the 3 sessions before as a grey step, the best of the last 3 as a dark one (ok / warn when it moved). */
function pxpSpark(x){
  const p=x.pts, v=p.map(q=>x.bw?q.reps:q.e1rm);
  if(!p.length)return'';
  const W=96,H=34;
  if(p.length<2)return'<svg class="pxpsp" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><rect x="'+(W-7)+'" y="'+(H/2-3)+'" width="6" height="6" class="last"/></svg>';
  const day=d=>Date.parse(d+'T12:00:00')/864e5, d0=day(p[0].date), d1=Math.max(day(p[p.length-1].date),d0+1);
  const ev=x.ev&&!x.bw?x.ev:null;
  const mn=Math.min.apply(null,v),mx=Math.max.apply(null,v),mid=(mx+mn)/2,span=Math.max(mx-mn,Math.abs(mid)*0.06,1),lo=mid-span/2;
  const X=d=>4+(Math.min(Math.max(day(d),d0),d1)-d0)/(d1-d0)*(W-8), Y=y=>H-4-(Math.min(Math.max(y,lo),lo+span)-lo)/span*(H-8);
  let s='';
  if(ev&&ev.length===6){
    /* each step at the highest point the line reaches over those sessions, so the picture and the line agree;
       the percent beside it is the rule's own number */
    const top=(a,b)=>{let m=null;p.forEach((q,i)=>{if(q.date>=a&&q.date<=b&&(m==null||v[i]>m))m=v[i]});return m};
    const ta=top(ev[0].date,ev[2].date), tb=top(ev[3].date,ev[5].date);
    if(ta!=null&&tb!=null){const ya=Y(ta).toFixed(1), yb=Y(tb).toFixed(1);
    s+='<line class="stepa" x1="'+X(ev[0].date).toFixed(1)+'" x2="'+X(ev[2].date).toFixed(1)+'" y1="'+ya+'" y2="'+ya+'"/>'+
       '<line class="stepb '+x.tr.state+'" x1="'+X(ev[3].date).toFixed(1)+'" x2="'+X(ev[5].date).toFixed(1)+'" y1="'+yb+'" y2="'+yb+'"/>';}
  }
  const d=p.map((q,i)=>(i?'L':'M')+X(q.date).toFixed(1)+' '+Y(v[i]).toFixed(1)).join(' ');
  return'<svg class="pxpsp'+(x.tr?'':' dim')+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+s+'<path d="'+d+'"/>'+
    '<rect x="'+(X(p[0].date)-2).toFixed(1)+'" y="'+(Y(v[0])-2).toFixed(1)+'" width="4" height="4" class="first"/><rect x="'+(X(p[p.length-1].date)-3).toFixed(1)+'" y="'+(Y(v[v.length-1])-3).toFixed(1)+'" width="6" height="6" class="last"/></svg>';
}
/* first → latest of the sparkline, in its own unit */
function pxpEnds(x){
  const p=x.pts;if(!p.length)return t('pexp.notIn');
  const val=q=>x.bw?t('pexp.reps',{n:q.reps}):t('pexp.kgD',{d:fmtNum(Math.round(q.e1rm*10)/10)});
  const f=p[0],l=p[p.length-1];
  return p.length<2?t('pexp.spanOne',{a:val(l),date:fmtD(l.date)}):t('pexp.span',{a:val(f),b:val(l),from:fmtD(f.date),to:fmtD(l.date)});
}
function pxpRow(x,first){
  const r=x.r, tr=x.tr;
  let right='', line;
  if(tr){
    const dk=x.bw?null:tr.now-tr.ref, cls=r.dir==='up'?'ok':r.dir==='down'?'warn':'';
    right='<span class="pxpv"><span class="tiny dim">'+esc(t('prog.'+r.dir))+'</span><span class="pill '+cls+'">'+esc(fmtSigned(r.d,1))+'%</span>'+
      (dk!=null?'<span class="tiny dim num">'+esc(t('pexp.kgD',{d:fmtSigned(Math.round(dk*10)/10,1)}))+'</span>':'')+'</span>';
    line=t('pexp.asOf',{date:fmtD(tr.last)});
  }else{
    let m='';for(let i=0;i<LIFT_MIN;i++)m+='<i'+(i<r.n?' class="on"':'')+'></i>';
    right='<span class="pxpv"><span class="pxpmeter" aria-hidden="true">'+m+'</span></span>';
    line=r.late?t('lift.fewOld',{date:fmtD(r.last)}):t('lift.fewCount',{n:r.n,need:LIFT_MIN});
  }
  return'<div class="lrow pxprow" data-ex="'+esc(r.id)+'"><button class="grow pxpbtn" onclick="go(\'ex\',{id:\''+esc(r.id)+'\'})">'+
    '<span class="pxpl"><span class="nm sm">'+usr(x.name)+'</span><span class="tiny dim pxpbest">'+esc(pxpBest(x))+(first?abbrInfo('E1RM'):'')+'</span>'+
    '<span class="tiny dim num">'+esc(line)+'</span></span>'+
    '<span class="pxpr">'+right+pxpSpark(x)+'</span><span class="tiny dim pxpends">'+esc(pxpEnds(x))+'</span></button></div>';
}
function progExHTML(){
  const allEx_=!!ST.settings.exProgAll, day=today(), open=PEXOPEN();
  /* which lifts: the kit's segmented control, like the period above it (Ivan, 14 Dec: «не кругами») */
  let h='<div id="expscope">'+uiSeg({id:'pexscope',label:t('pexp.scopeLabel'),cur:allEx_?'all':'cur',act:'exProgScope({v},this)',
    items:[['cur',t('prog.current')],['all',t('prog.all')]]})+'</div>';
  const rows=exProgressList(allEx_);
  if(!rows.length)return h+'<p class="muted sm">'+esc(allEx_?t('prog.none'):t('prog.noneCurrent'))+'</p>';
  /* too few: the nearest to a reading first (most sessions in the rule's window), then the most recent */
  const rank={up:0,flat:1,down:2,new:3};
  rows.sort((a,b)=>rank[a.dir]-rank[b.dir]||(a.dir==='new'?(b.n-a.n)||(a.last<b.last?1:a.last>b.last?-1:0):0));
  const cnt={up:0,flat:0,down:0,new:0};rows.forEach(r=>{cnt[r.dir]++});
  const now=rows.filter(r=>r.dir!=='new'&&r.last>=addDays(day,-LIFT_RECENT)), stale=rows.filter(r=>r.dir!=='new').length-now.length;
  const cn={up:0,flat:0,down:0};now.forEach(r=>{cn[r.dir]++});
  let ans;
  if(!now.length)ans=t('pexp.ansNone',{n:rows.length});
  else if(cn.up)ans=t('pexp.ansUp',{up:cn.up,n:now.length});
  else if(cn.down)ans=t('pexp.ansDown',{down:cn.down,n:now.length});
  else ans=t('pexp.ansFlat',{n:now.length});
  const closest=rows.filter(r=>r.dir==='new'&&!r.late&&r.n>0).slice(0,2).map(r=>exNameIn(exById(r.id))+' '+r.n+'/'+LIFT_MIN);
  const why=t('pexp.rule',{need:LIFT_MIN})+(now.length?' '+t('pexp.fewN',{n:cnt.new}):(closest.length?' '+t('pexp.closest',{list:closest.join(', ')}):''))+
    (stale?' '+t('pexp.staleN',{n:stale}):'');
  const seg=(k,c)=>cnt[k]?'<i class="'+c+'" style="flex:'+cnt[k]+'"></i>':'';
  const cell=(k,l)=>'<span class="readout" data-n="'+k+'"><b class="num">'+cnt[k]+'</b><span>'+esc(l)+'</span></span>';
  h+='<div class="card pxphead"><div class="tiny dim">'+esc(t('pexp.ask'))+'</div><div class="pxpans">'+esc(ans)+'</div>'+
    '<p class="tiny muted pxpwhy">'+esc(why)+'</p>'+
    '<div class="pxpbar" role="img" aria-label="'+esc(t('pexp.shareLbl',{up:cnt.up,flat:cnt.flat,down:cnt.down,few:cnt.new}))+'">'+seg('up','u')+seg('flat','f')+seg('down','d')+seg('new','n')+'</div>'+
    '<div class="pexsum">'+cell('up',t('prog.up'))+cell('flat',t('prog.flat'))+cell('down',t('prog.down'))+cell('new',t('prog.fewShort'))+'</div></div>';
  const shown=open?rows:rows.slice(0,PEX_TOP);
  const head={up:t('prog.up'),flat:t('prog.flat'),down:t('prog.down'),new:open?t('prog.few'):t('pexp.near')};
  let cur='',anyRead=false;
  let firstEst=true;
  shown.forEach(r=>{
    if(r.dir!==cur){
      if(cur){h+=(cur!=='new'&&r.dir==='new'&&anyRead?'<p class="tiny dim pxpnote">'+esc(t('pexp.stepNote'))+'</p>':'')+'</div>'}
      h+='<div class="tiny dim pxpgh">'+esc(head[r.dir])+'</div><div class="card pxpcard" data-dir="'+r.dir+'">';cur=r.dir}
    if(r.dir!=='new')anyRead=true;
    /* the (i) on estimated 1RM: once, on the first row that shows an estimate */
    const x=pxpLift(r,day), f=firstEst&&!x.bw&&!!(x.B&&x.B.est);if(f)firstEst=false;
    h+=pxpRow(x,f);
  });
  h+=(cur!=='new'&&anyRead?'<p class="tiny dim pxpnote">'+esc(t('pexp.stepNote'))+'</p>':'')+'</div>';
  if(rows.length>PEX_TOP)h+='<button type="button" class="k-row pextog" data-k="pextog" aria-expanded="'+open+'" onclick="progExToggle(this)">'+
    '<span class="k-main"><span class="k-label">'+esc(open?t('prog.showLess'):t('prog.showAll',{n:rows.length}))+'</span>'+
    (!cnt.new?'':'<span class="k-sub">'+esc(t('pexp.fewSub',{n:cnt.new,need:LIFT_MIN}))+'</span>')+'</span>'+icon(open?'up':'fwd',14)+'</button>';
  return h;
}
function exProgScope(v,el){ST.settings.exProgAll=v==='all';save();uiKeep(el,()=>uiRedraw('progex',progExHTML())||render())}
function progExToggle(el){viewSet('prog.exOpen',PEXOPEN()?0:1);uiKeep(el,()=>uiRedraw('progex',progExHTML())||render())}
