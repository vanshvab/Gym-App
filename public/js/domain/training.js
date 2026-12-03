/* OVERHUMAN — training analytics
   Volume against landmarks, trends, failure audit, bodyweight.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- volume analytics ----------
   Two counts per muscle, kept apart on purpose.
     dir  direct sets: the muscle is the movement's target. This is what RP's
          landmarks are defined on, and the only count held against them.
     ind  indirect: half a set for each set in which the muscle assists. Pelland
          et al. (2024 meta-regression of weekly volume) found that counting
          indirect sets as one half fits hypertrophy better than counting them
          as zero or as one, so they are shown — beside the direct count, never
          added into the landmark comparison, which would move RP's scale.
   Warm-up sets count toward neither.                                         */
function volumeOf(sessions){
  const dir={},ind={};
  sessions.forEach(s=>(s.entries||[]).forEach(en=>{
    const ex=exById(en.exId);if(!ex)return;
    const n=workSets(en).length;if(!n)return;
    ex.pri.forEach(k=>dir[k]=(dir[k]||0)+n);
    (ex.sec||[]).forEach(k=>ind[k]=(ind[k]||0)+n*0.5);
  }));
  return{dir,ind};
}
const weekSessions=ws=>{const end=addDays(ws,7);return ST.sessions.filter(s=>s.date>=ws&&s.date<end)};
const weeklyVol=ws=>volumeOf(weekSessions(ws)).dir;
const weeklyInd=ws=>volumeOf(weekSessions(ws)).ind;
function volStatus(k,n){
  const L=lm(k);if(!L||n<=0)return'none';
  if(n<L.mev)return'below'; if(n<=L.mav)return'prod';
  if(n<=L.mrv)return'over'; return'above';
}
const plannedWeeklyVol=(m,w)=>plannedDirect(m,w);
function plannedIndirect(m,w){
  const out={};
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex)return;
    const n=plannedSets(m,di,si,w);
    (ex.sec||[]).forEach(k=>out[k]=(out[k]||0)+n*0.5);
  }));
  return out;
}
const countSets=ss=>sum(ss.map(s=>sum((s.entries||[]).map(e=>workSets(e).length))));
function exTrend(exId,lim){
  return ST.sessions.filter(s=>s.entries.some(e=>e.exId===exId))
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,lim||18).map(s=>{
      const en=s.entries.find(e=>e.exId===exId),t=topSet(en);
      return{date:s.date,e1rm:t?t.e1rm:0,w:t?t.w:0,reps:t?t.reps:0,rir:t?setRIR(t):null,
        vol:volOf(en),stim:stimOf(en.sets).stim,sets:workSets(en).length,
        fail:workSets(en).some(x=>x.fail)};
    }).reverse();
}
function weekHistory(n){
  const st=weekStart(today()),out=[];
  for(let i=n-1;i>=0;i--){
    const ws=addDays(st,-7*i), ss=weekSessions(ws), x=stimIn(ws,addDays(ws,7));
    out.push({ws,sets:countSets(ss),stim:x.stim,unrated:x.unrated,n:ss.length,vols:volumeOf(ss).dir});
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
      stim:stimIn(a,b).stim,sets:countSets(ss)});
  }
  return out;
}
/* How the logged sets sit against failure and against the week's target.
   Only sets with a known RIR are judged; the rest are counted as unrated. An
   empty RIR used to compare as zero, which booked every unrated set as a set
   taken to failure. */
function failAudit(days){
  const since=addDays(today(),-(days||28));
  let tot=0,fail=0,over=0,unrated=0;
  ST.sessions.filter(s=>s.date>=since).forEach(s=>{
    const m=ST.mesos.find(x=>x.id===s.mesoId);
    s.entries.forEach(en=>workSets(en).forEach(x=>{
      const r=setRIR(x); if(r==null){unrated++;return}
      tot++;
      if(r<=0)fail++;
      if(r<(m?targetRIR(m,s.week||1,en.exId):2))over++;
    }));
  });
  return{tot,fail,over,unrated,pf:tot?fail/tot*100:0,po:tot?over/tot*100:0};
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
