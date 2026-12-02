/* OVERHUMAN — training analytics
   Volume against landmarks, trends, failure audit, bodyweight.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- volume analytics ---------- */
function weeklyVol(ws){
  const end=addDays(ws,7),out={};
  ST.sessions.filter(s=>s.date>=ws&&s.date<end).forEach(s=>s.entries.forEach(en=>{
    const ex=exById(en.exId);if(!ex)return;
    const n=(en.sets||[]).filter(x=>x.done&&x.reps>0).length;
    ex.pri.forEach(k=>out[k]=(out[k]||0)+n);
    (ex.sec||[]).forEach(k=>out[k]=(out[k]||0)+n*0.5);
  }));
  return out;
}
function volStatus(k,n){
  const L=MUS[k];if(!L||n<=0)return'none';
  if(n<L.mev)return'below'; if(n<=L.mav)return'prod';
  if(n<=L.mrv)return'over'; return'above';
}
function plannedWeeklyVol(m,w){
  const out={};
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex)return;
    const n=plannedSets(m,di,si,w);
    ex.pri.forEach(k=>out[k]=(out[k]||0)+n);
    (ex.sec||[]).forEach(k=>out[k]=(out[k]||0)+n*0.5);
  }));
  return out;
}
function exTrend(exId,lim){
  return ST.sessions.filter(s=>s.entries.some(e=>e.exId===exId))
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,lim||18).map(s=>{
      const en=s.entries.find(e=>e.exId===exId),t=topSet(en);
      return{date:s.date,e1rm:t?t.e1rm:0,w:t?t.w:0,reps:t?t.reps:0,rir:t?t.rir:null,
        vol:volOf(en),sets:(en.sets||[]).filter(x=>x.done).length,
        fail:(en.sets||[]).some(x=>x.done&&x.fail)};
    }).reverse();
}
function weekHistory(n){
  const st=weekStart(today()),out=[];
  for(let i=n-1;i>=0;i--){
    const ws=addDays(st,-7*i), ss=ST.sessions.filter(s=>s.date>=ws&&s.date<addDays(ws,7));
    const v=weeklyVol(ws);
    out.push({ws,sets:sum(Object.values(v)),ton:sum(ss.map(s=>sum(s.entries.map(volOf)))),n:ss.length,vols:v});
  }
  return out;
}
function monthHistory(n){
  const out=[],now=new Date();
  for(let i=n-1;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1);
    const a=iso(d),b=iso(new Date(d.getFullYear(),d.getMonth()+1,1));
    const ss=ST.sessions.filter(s=>s.date>=a&&s.date<b);
    out.push({label:d.toLocaleDateString(LOC(),{month:'short'}),a,n:ss.length,
      ton:sum(ss.map(s=>sum(s.entries.map(volOf)))),
      sets:sum(ss.map(s=>sum(s.entries.map(e=>(e.sets||[]).filter(x=>x.done).length))))});
  }
  return out;
}
function failAudit(days){
  const since=addDays(today(),-(days||28));
  let tot=0,fail=0,over=0;
  ST.sessions.filter(s=>s.date>=since).forEach(s=>{
    const m=ST.mesos.find(x=>x.id===s.mesoId), t=m?rirFor(m,s.week||1):2;
    s.entries.forEach(en=>(en.sets||[]).forEach(x=>{
      if(!x.done||!x.reps)return; tot++;
      if(x.fail||(x.rir??3)<=0)fail++;
      if((x.rir??3)<t)over++;
    }));
  });
  return{tot,fail,over,pf:tot?fail/tot*100:0,po:tot?over/tot*100:0};
}

/* ---------- bodyweight ---------- */
function addBW(kg,d){
  const bw=ST.profile.bw.filter(b=>b.date!==(d||today()));
  bw.push({date:d||today(),kg});bw.sort((a,b)=>a.date<b.date?1:-1);
  ST.profile.bw=bw;save();
}
function bwTrend(days){
  const bw=ST.profile.bw.filter(b=>b.date>=addDays(today(),-(days||14))).slice().reverse();
  if(bw.length<3)return null;
  const h=Math.floor(bw.length/2);
  return{delta:avg(bw.slice(h).map(b=>b.kg))-avg(bw.slice(0,Math.ceil(bw.length/2)).map(b=>b.kg)),pts:bw};
}
