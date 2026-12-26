/* OVERHUMAN — one rule for every comparison in the app

   Ivan, 15 Dec 2026, approving the rule word for word («ок»), then «По всіх
   неточностях і помилках - треба все виправити»:
     · compare inside the period the person chose, against the average of
       several finished weeks or months, not one neighbouring one;
     · an unfinished week or month is compared only with the same days, or
       marked "so far";
     · when the data is too thin, there is no line;
     · green and red only where there is a target. Sets, volume, time and
       steps are always without colour.

   The audit that found twelve places breaking it (15 Dec): the trend headline
   held 10 sets from three days of December against all 98 of November, held a
   week against the empty one before it and painted it green, and a Tuesday
   against a whole week. Every screen that says "more", "less", "up" or "down"
   about a period asks cmpPeriod() what may be said, and says only that.

   No DOM here (ARCHITECTURE.md). The words are keys in data/strings/cmp.js.

   cmpPeriod({series, period, unit, today, agg, since, noise, target, rule})
     series  [{date:'YYYY-MM-DD', v:number}, …] — one point per event or per day,
             in any order; points after `today` are ignored.
     period  '4w' | '12w' | '6m' | '1y', or {by:'w'|'m', cols:N}: the columns the
             person sees, the open one (holding today) included.
     unit    what the number is: 'sets', 'volume', 'time', 'steps' are never
             coloured (Ivan); anything else is coloured only by a target or a
             sourced rule.
     agg     'sum' (default: sets, minutes, kg, steps in a week) or 'mean' (a
             daily reading averaged: resting pulse, HRV, sleep, weight).
     since   the first day the history covers (default: the first point). A
             column that starts before it is only partly recorded and is never
             a baseline — the year before tracking began is not "the year before".
     noise   {abs} or {pct}: a change inside it is "about the same". The caller's
             number, with its own @source.
     target  {lo, hi}: the latest finished column inside it is ok, outside warn.
     rule    {src:'Snn', judge(c) → 'ok'|'warn'|'bad'|null}: a verdict from a
             registered rule (liftTrend S13, S377, night proof S17). A rule without a
             register id colours nothing.

   Returns null when nothing may be said, otherwise
     {by, unit, agg, from, to,
      avg, n,                 the mean of the finished columns with data (n of them)
      last:{from,to,value},   the latest finished column with data
      baseAvg, baseN, base:{from,to},   the mean of the finished columns with data
                              before `last` inside the period — null under CMP_MIN_BASE
      delta, pct, dir,        last − baseAvg; dir 'up' | 'down' | 'same' | null
      soFar:{from, days, of, value, sameDaysBefore, sameN, delta, pct, dir} | null
                              the open column through today, against the same
                              first `days` days of the finished columns with data
      tone}                   'neutral' | 'ok' | 'warn' | 'bad' — of `last` only;
                              an unfinished column is never judged.
   Any part that may not be said is null; the screen draws nothing for it. */

/* The fewest finished columns with data a baseline may be an average of (and
   the fewest same-days windows a part week or month is held against).
   @source S23 */
const CMP_MIN_BASE=3;
/* The fewest finished columns with data before "on average" is said.
   @source S23 */
const CMP_MIN_AVG=2;
/* A column of a daily reading (agg 'mean') counts only when at least this share
   of its days carries one: 4 of 7 days, 15 of 30.
   @source S23 */
const CMP_MEAN_COVER=0.5;
/* The periods the screens offer, as columns: the trend's own choice (screen-progress.js TRD_PER).
   @source S23 */
const CMP_PERIODS={'4w':{by:'w',cols:4},'12w':{by:'w',cols:12},'6m':{by:'w',cols:26},'1y':{by:'m',cols:12}};
/* Ivan, 15 Dec: «Сети, об'єм, час і кроки завжди без кольору». */
const CMP_PLAIN=['sets','volume','time','steps'];

/* A day as a whole number (UTC, so a clock change never makes a day 23 hours). */
function cmpDayNo(s){return Math.round(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5)}
function cmpColStart(d,by){return by==='m'?d.slice(0,8)+'01':weekStart(d)}
function cmpColStep(s,by,k){
  if(by==='w')return addDays(s,7*k);
  let y=+s.slice(0,4),m=+s.slice(5,7)-1+k;
  y+=Math.floor(m/12);m=((m%12)+12)%12;
  return y+'-'+pad2(m+1)+'-01';
}
/* The value of the points in [a, b] (inclusive), or null when they do not carry
   enough evidence: a sum needs one point, a mean a reading on CMP_MEAN_COVER of the days. */
function cmpAgg(pts,a,b,agg){
  const inn=pts.filter(p=>p.date>=a&&p.date<=b);
  if(!inn.length)return null;
  if(agg!=='mean')return sum(inn.map(p=>+p.v));
  const byDay={};inn.forEach(p=>{(byDay[p.date]=byDay[p.date]||[]).push(+p.v)});
  const days=Object.keys(byDay), len=cmpDayNo(b)-cmpDayNo(a)+1;
  if(days.length<Math.max(1,Math.ceil(len*CMP_MEAN_COVER)))return null;
  return avg(days.map(d=>avg(byDay[d])));
}
function cmpDir(d,base,noise){
  if(d==null)return null;
  const n=noise||{}, lim=Math.max(+n.abs||0,(+n.pct||0)/100*Math.abs(base||0),1e-9);
  return Math.abs(d)<=lim?'same':(d>0?'up':'down');
}
function cmpTone(c,o){
  if(!c.last||CMP_PLAIN.indexOf(c.unit)>=0)return'neutral';
  const r=o.rule;
  if(r&&typeof r.judge==='function'&&/^S\d+$/.test(String(r.src||''))){
    const k=r.judge(c);return k==='ok'||k==='warn'||k==='bad'?k:'neutral';
  }
  const g=o.target, has=x=>x!=null&&isFinite(x);
  if(g&&(has(g.lo)||has(g.hi))){
    const v=c.last.value;
    return(has(g.lo)&&v<g.lo)||(has(g.hi)&&v>g.hi)?'warn':'ok';
  }
  return'neutral';
}

function cmpPeriod(o){
  o=o||{};
  const per=typeof o.period==='string'?CMP_PERIODS[o.period]:o.period;
  if(!per||(per.by!=='w'&&per.by!=='m')||!(per.cols>=2))return null;
  const by=per.by, agg=o.agg==='mean'?'mean':'sum', unit=o.unit||'', T=o.today||today();
  const pts=(o.series||[]).filter(p=>p&&/^\d{4}-\d\d-\d\d$/.test(p.date)&&p.v!=null&&p.v!==''&&isFinite(+p.v)&&p.date<=T);
  if(!pts.length)return null;
  const since=o.since||pts.reduce((m,p)=>p.date<m?p.date:m,pts[0].date);
  /* The period's columns, oldest first, the open one (holding today) last. */
  const open=cmpColStart(T,by), cols=[];
  for(let k=per.cols-1;k>=0;k--){
    const from=cmpColStep(open,by,-k), to=addDays(cmpColStep(from,by,1),-1);
    cols.push({from,to,open:k===0,covered:from>=since});
  }
  /* Finished, wholly recorded, with data: the only columns anything is compared with. */
  const done=cols.filter(c=>!c.open&&c.covered).map(c=>({from:c.from,to:c.to,value:cmpAgg(pts,c.from,c.to,agg)})).filter(c=>c.value!=null);
  const out={by,unit,agg,from:cols[0].from,to:cols[cols.length-1].to,avg:null,n:done.length,last:null,
    baseAvg:null,baseN:0,base:null,delta:null,pct:null,dir:null,soFar:null,tone:'neutral'};
  if(done.length>=CMP_MIN_AVG)out.avg=avg(done.map(c=>c.value));
  if(done.length){
    const l=done[done.length-1], b=done.slice(0,-1);
    out.last={from:l.from,to:l.to,value:l.value};
    if(b.length>=CMP_MIN_BASE){
      out.baseAvg=avg(b.map(c=>c.value));out.baseN=b.length;out.base={from:b[0].from,to:b[b.length-1].to};
      out.delta=l.value-out.baseAvg;
      out.pct=out.baseAvg?out.delta/Math.abs(out.baseAvg)*100:null;
      out.dir=cmpDir(out.delta,out.baseAvg,o.noise);
    }
  }
  /* The open column: only through today, only against the same first days. */
  const oc=cols[cols.length-1];
  if(oc.covered){
    const days=cmpDayNo(T)-cmpDayNo(oc.from)+1, of=cmpDayNo(oc.to)-cmpDayNo(oc.from)+1;
    const v=cmpAgg(pts,oc.from,T,agg);
    if(v!=null){
      /* A finished column whose first days carried nothing is 0 for a sum (it was
         trained later in that week) and is left out for a mean (no reading then). */
      const sameVals=done.map(c=>{const e=addDays(c.from,days-1), x=cmpAgg(pts,c.from,e<c.to?e:c.to,agg);return x==null&&agg==='sum'?0:x})
        .filter(x=>x!=null);
      const sf={from:oc.from,days,of,value:v,sameDaysBefore:null,sameN:sameVals.length,delta:null,pct:null,dir:null};
      if(sameVals.length>=CMP_MIN_BASE){
        sf.sameDaysBefore=avg(sameVals);sf.delta=v-sf.sameDaysBefore;
        sf.pct=sf.sameDaysBefore?sf.delta/Math.abs(sf.sameDaysBefore)*100:null;
        sf.dir=cmpDir(sf.delta,sf.sameDaysBefore,o.noise);
      }
      out.soFar=sf;
    }
  }
  if(out.avg==null&&out.delta==null&&!out.soFar)return null;
  out.tone=cmpTone(out,o);
  return out;
}

/* The words for what cmpPeriod allows, each null when it may not be said.
   `fmt(x)` writes a non-negative amount in the metric's own unit — the screen's
   (v => t('trend.sets', {n: v})). The sign is written here, once.
     avg    "38 sets a week on average"
     vs     "+12 sets vs the average of the 3 weeks before" / "About the same as …"
     soFar  "20 sets so far" or "−8 sets vs the same days of the 4 weeks before"
     label  "so far" */
function cmpSay(c,fmt){
  const out={avg:null,vs:null,soFar:null,label:t('cmp.soFar')};
  if(!c)return out;
  const f=typeof fmt==='function'?fmt:(x=>fmtNum(Math.round(x*10)/10));
  const signed=d=>(d>0?'+':'−')+f(Math.abs(d));
  const M=c.by==='m';
  if(c.avg!=null)out.avg=t(M?'cmp.avgM':'cmp.avgW',{v:f(c.avg)});
  if(c.delta!=null)out.vs=c.dir==='same'?t(M?'cmp.sameM':'cmp.sameW',{n:c.baseN})
    :t(M?'cmp.vsM':'cmp.vsW',{d:signed(c.delta),n:c.baseN});
  const s=c.soFar;
  if(s){
    if(s.delta==null)out.soFar=t('cmp.soFarV',{v:f(s.value)});
    else if(s.dir==='same')out.soFar=t(M?'cmp.daysSameM':'cmp.daysSameW',{n:s.sameN});
    else out.soFar=t(M?'cmp.daysM':'cmp.daysW',{d:signed(s.delta),n:s.sameN});
  }
  return out;
}
