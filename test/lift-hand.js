/* The one strength verdict worked out by hand, for the tests that check liftTrend (domain/strength.js) on the owner's
   real Hevy export: written from the rule in docs/science/sources.md (S13, S370-S373, S377), not from the app's code,
   and it calls nothing of the app. The export has no weigh-ins and no blocks: the load is the weight on the bar.

   step(sets of six) — the best of the last 3 sessions against the best of the 3 before, in 56 days, the newest within 42:
     a change of 2.5 % and 8 of the 9 pairs one way.
   verdict — the line: the sessions of 16 weeks, six at least over six weeks, the newest within three; the median of the
     slopes between every two of them over ln(days since the first + 30); up or down when the slope is over twice its
     error; what it rose in the last 30 days is the change. The last three sessions decide where the line cannot. */
const day=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5);
const epley=(w,r)=>w>0?(r<=1?w:w*(1+r/30)):0;          // a single is its own weight
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const reserve=x=>x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null);

/* compound: does the catalogue call this lift a compound one that is not helped by a machine */
module.exports=function(SS,compound){
  const all=[...new Set(SS.map(s=>day(s.date)))].sort((a,b)=>a-b), back=all.filter((n,i)=>i&&n-all[i-1]>=10);
  const easing=n=>back.some(b=>n>=b&&n-b<=14);           // the first two weeks after 10 days or more off
  const by={};                                           // every session of a lift, oldest first
  SS.forEach(s=>s.entries.forEach(e=>{
    if(e.rec)return;
    const sets=e.sets.filter(x=>x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0)); if(!sets.length)return;
    const L=by[e.exId]||(by[e.exId]=[]); let o=L.find(r=>r.s===s); if(!o)L.push(o={s,t:day(s.date),at:s.started||0,sets:[]});
    o.sets.push(...sets);
  }));
  Object.values(by).forEach(L=>L.forEach(o=>{
    const top=(sets,f)=>sets.reduce((m,x)=>{const v=f(x);return v>m.v?{v,x}:m},{v:0,x:null});
    const f=top(o.sets,x=>epley(+x.w||0,(x.reps||0)+(reserve(x)||0)));
    o.full=f.v;o.rated=!!f.x&&reserve(f.x)!=null;o.bare=top(o.sets,x=>epley(+x.w||0,x.reps||0)).v;
    /* the exercise chart's estimate: sets of ten reps or fewer, the reserve counted among them */
    const c=top(o.sets.filter(x=>x.reps>0&&x.reps+(reserve(x)||0)<=10),x=>epley(+x.w||0,x.reps+(reserve(x)||0)));
    o.cFull=c.v;o.cRated=!!c.x&&reserve(c.x)!=null;
    o.cBare=top(o.sets.filter(x=>x.reps>0&&x.reps<=10),x=>epley(+x.w||0,x.reps)).v;
  }));
  /* the sessions that count in the last n days; after a change of machine only the new one's */
  function rows(id,t,n){
    let L=(by[id]||[]).filter(o=>o.t<=t&&o.t>=t-n&&!easing(o.t)&&o.full>0).sort((a,b)=>a.t-b.t||a.at-b.at);
    for(let i=2;i<L.length;i++){const m=median(L.slice(0,i).map(o=>o.bare));if(L.slice(i).every(o=>o.bare<0.75*m))return L.slice(i)}
    return L;
  }
  function step(id,date){
    const t=day(date), L=rows(id,t,56); if(L.length<6||L[L.length-1].t<t-42)return null;
    const u=L.slice(-6), r=u.every(o=>o.rated), v=u.map(o=>r?o.full:o.bare), a=v.slice(0,3), b=v.slice(3);
    const ref=Math.max(...a), now=Math.max(...b), d=now/ref-1;
    let pairs=0;for(const x of b)for(const y of a)pairs+=x>y?1:x===y?0.5:0;
    return{state:d>=0.025-1e-9&&pairs>=8?'up':d<=-0.025+1e-9&&pairs<=1?'down':'flat',ref,now,step:true};
  }
  function verdict(id,date){
    const t=day(date), L=rows(id,t,112), last=(by[id]||[]).filter(o=>o.t<=t).reduce((m,o)=>Math.max(m,o.t),0);
    if(easing(t)&&last>=t-14)return null;
    const added=compound(id)&&(by[id]||[]).some(o=>o.t<=t&&o.t>=t-112&&o.sets.some(x=>+x.w>0));
    let P;
    if(added){
      const bare=L.some(o=>o.cBare>0&&!(o.cFull>0&&o.cRated));
      P=L.map(o=>({t:o.t,v:Math.round((bare?o.cBare:o.cFull)*10)/10}));
    }else{const r=L.every(o=>o.rated);P=L.map(o=>({t:o.t,v:r?o.full:o.bare}))}
    P=P.filter(p=>p.v>0);
    if(P.length<6)return L.length>=6?step(id,date):null;
    if(t-P[P.length-1].t>21)return null;
    /* today's estimate, for a lift with a one-rep max: the best set of ten or fewer in 42 days, the reserve counted */
    let today=0;
    if(added){
      const near=(by[id]||[]).filter(o=>o.t<=t&&o.t>=t-42).flatMap(o=>o.sets).filter(x=>x.reps>0), best=S=>Math.max(0,...S.map(x=>epley(+x.w||0,x.reps+(reserve(x)||0))));
      today=best(near.filter(x=>x.reps+(reserve(x)||0)<=10));
      if(!today){const long=near.filter(x=>x.reps+(reserve(x)||0)<=15);today=best(long);
        if(!long.some(x=>x.reps<=10&&Math.abs(epley(+x.w||0,x.reps+(reserve(x)||0))-today)<1e-9))return null}
    }
    if(P[P.length-1].t-P[0].t<42)return step(id,date);
    const X=n=>Math.log(n-P[0].t+30), slopes=[];
    P.forEach((p,i)=>P.slice(i+1).forEach(q=>{if(q.t>p.t)slopes.push((q.v-p.v)/(X(q.t)-X(p.t)))}));
    const b=median(slopes), a=median(P.map(p=>p.v-b*X(p.t))), at=n=>a+b*X(n), off=P.map(p=>Math.abs(p.v-at(p.t)));
    const load=today||at(t), robust=1.4826*median(off), wild=3*Math.max(robust,0.02*median(P.map(p=>p.v)));
    let sq=0;off.forEach(o=>{sq+=Math.min(o,wild)**2});
    const scatter=Math.max(robust,Math.sqrt(sq/Math.max(1,P.length-2)),0.02*load);
    const mean=P.reduce((s,p)=>s+X(p.t),0)/P.length, spread=Math.sqrt(P.reduce((s,p)=>s+(X(p.t)-mean)**2,0));
    const sure=Math.abs(b)>2*scatter/spread, now=at(t), ref=at(t-30);
    const s=step(id,date), fell=!!s&&s.state==='down'&&s.ref-s.now>=1.5*scatter;
    if(fell&&now>=ref)return Object.assign({},s,{state:'down'});
    const state=fell||(b<0&&sure&&!(s&&s.state==='up'))?'down':b>0&&sure&&!(s&&s.state==='down')?'up':'flat';
    return{state,ref,now,step:false};
  }
  /* the days of the sessions the comparison reads */
  const dates=(id,date)=>rows(id,day(date),56).map(o=>o.s.date);
  const count=(id,date)=>rows(id,day(date),112).length;
  const resting=(id,date)=>easing(day(date))&&(by[id]||[]).some(o=>o.t<=day(date)&&o.t>=day(date)-14);
  return{step,verdict,dates,count,resting};
};
