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
    if(!exCountsVolume(ex))return;   // cardio and warm-ups are not hypertrophy volume
    const n=workSets(en).length;if(!n)return;
    ex.pri.forEach(k=>dir[k]=(dir[k]||0)+n);
    (ex.sec||[]).forEach(k=>ind[k]=(ind[k]||0)+n*0.5);
  }));
  return{dir,ind};
}
const weekSessions=ws=>{const end=addDays(ws,7);return ST.sessions.filter(s=>s.date>=ws&&s.date<end)};
/* An imported session can be a fragment: the app was opened, a set or two
   logged, and the rest never written. Its sets are real and stay in volume,
   records and exercise history. What a fragment is not is a training day, so
   it is left out wherever sessions are COUNTED. The import judges
   (FRAG_SETS), stores the judgement on the session as `frag`, and the person
   can overrule it — a single heavy top set is a session too. */
const FRAG_SETS=3;
const sessionCounted=s=>!(s&&s.frag&&!s.frag.ok);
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
    const ex=exById(sl.exId);if(!ex||!exCountsVolume(ex))return;
    const n=plannedSets(m,di,si,w);
    (ex.sec||[]).forEach(k=>out[k]=(out[k]||0)+n*0.5);
  }));
  return out;
}
const countSets=ss=>sum(ss.map(s=>sum((s.entries||[]).map(e=>workSets(e).length))));
function exTrend(exId,lim){
  return ST.sessions.filter(s=>s.entries.some(e=>e.exId===exId))
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,lim||18).map(s=>{
      const en=s.entries.find(e=>e.exId===exId),t=topSet(en,s.date);
      return{date:s.date,e1rm:t?t.e1rm:0,w:t?t.w:0,reps:t?t.reps:0,rir:t?setRIR(t):null,
        vol:volOf(en),stim:stimOf(en.sets).stim,sets:workSets(en).length,repsTot:sum(workSets(en).map(x=>x.reps||0)),
        fail:workSets(en).some(x=>x.fail)};
    }).reverse();
}
/* One movement, period by period: how much of it was done, by week or by month.
   Every period in the window is returned, the empty ones with sets 0, so a
   table keeps its rhythm and a chart can leave the gaps out. `top` is the
   heaviest working weight, `e1rm` the best estimated one-rep max of the period,
   `vol` the tonnage (comparable only within the one movement) and `stim` the
   stimulating reps (stimulus.js). */
function exSeries(exId,by,n){
  const month=by==='month', cnt=n||12, out=[];
  const t0=today(), now=new Date();
  for(let i=cnt-1;i>=0;i--){
    let a,b,label,y;
    if(month){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1);
      a=iso(d);b=iso(new Date(d.getFullYear(),d.getMonth()+1,1));
      label=d.toLocaleDateString(LOC(),{month:'short'});y=d.getFullYear();
    }else{
      a=addDays(weekStart(t0),-7*i);b=addDays(a,7);label=fmtD(a);y=+a.slice(0,4);
    }
    const row={a,b,label,y,n:0,sets:0,reps:0,vol:0,stim:0,unrated:0,top:0,e1rm:0};
    ST.sessions.forEach(s=>{
      if(s.date<a||s.date>=b)return;
      const en=(s.entries||[]).find(e=>e.exId===exId); if(!en)return;
      const ws=workSets(en); if(!ws.length)return;
      row.n++;row.sets+=ws.length;
      ws.forEach(x=>{row.reps+=x.reps||0;if((x.w||0)>row.top)row.top=x.w||0});
      row.vol+=volOf(en);
      const st=stimOf(en.sets);row.stim+=st.stim;row.unrated+=st.unrated;
      const ts=topSet(en,s.date);if(ts&&ts.e1rm>row.e1rm)row.e1rm=ts.e1rm;
    });
    row.vol=Math.round(row.vol);row.e1rm=Math.round(row.e1rm*10)/10;
    out.push(row);
  }
  return out;
}
function weekHistory(n){
  const st=weekStart(today()),out=[];
  for(let i=n-1;i>=0;i--){
    const ws=addDays(st,-7*i), ss=weekSessions(ws), x=stimIn(ws,addDays(ws,7));
    out.push({ws,sets:countSets(ss),stim:x.stim,unrated:x.unrated,n:ss.filter(sessionCounted).length,vols:volumeOf(ss).dir});
  }
  return out;
}
function monthHistory(n){
  const out=[],now=new Date();
  for(let i=n-1;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1);
    const a=iso(d),b=iso(new Date(d.getFullYear(),d.getMonth()+1,1));
    const ss=ST.sessions.filter(s=>s.date>=a&&s.date<b);
    out.push({label:d.toLocaleDateString(LOC(),{month:'short'}),a,n:ss.filter(sessionCounted).length,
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
  /* failOff: failure the plan did not ask for. The last week of a block is
     planned at 0 RIR, and counting those sets as a fault would report every
     block that ends as written. unratedSess: the sessions the unrated sets
     sit in. */
  let tot=0,fail=0,failOff=0,over=0,unrated=0,unratedSess=0;
  ST.sessions.filter(s=>s.date>=since).forEach(s=>{
    const m=ST.mesos.find(x=>x.id===s.mesoId);
    let un=0;
    s.entries.forEach(en=>workSets(en).forEach(x=>{
      const r=setRIR(x); if(r==null){unrated++;un++;return}
      const t=m?targetRIR(m,s.week||1,en.exId):2;
      tot++;
      if(r<=0){fail++;if(t>0)failOff++}
      if(r<t)over++;
    }));
    if(un)unratedSess++;
  });
  return{tot,fail,failOff,over,unrated,unratedSess,pf:tot?fail/tot*100:0,po:tot?over/tot*100:0};
}

/* ---------- bodyweight ---------- */
function addBW(kg,d){
  const bw=ST.profile.bw.filter(b=>b.date!==(d||today()));
  bw.push({date:d||today(),kg});bw.sort((a,b)=>a.date<b.date?1:-1);
  ST.profile.bw=bw;save();
}
/* ---------- measurements ----------
   Kept apart from bodyweight on purpose. Weight is one number a day and drives
   the expenditure maths; a tape measurement is a handful of numbers every week
   or two and drives nothing automatically — it is evidence a human reads. The
   two have different cadences, different error modes and different jobs, so
   they are stored separately and imported separately.

   Sides are stored apart (bicepL, bicepR) rather than averaged. An average
   hides the thing worth seeing, which is a difference that grows.          */
const MEASURE=[
  ['neck','Шия','Neck'],['shoulder','Плечі','Shoulders'],['chest','Груди','Chest'],
  ['bicepL','Біцепс лівий','Left bicep'],['bicepR','Біцепс правий','Right bicep'],
  ['forearmL','Передпліччя ліве','Left forearm'],['forearmR','Передпліччя праве','Right forearm'],
  ['abdomen','Живіт','Abdomen'],['waist','Талія','Waist'],['hips','Стегна','Hips'],
  ['thighL','Стегно ліве','Left thigh'],['thighR','Стегно праве','Right thigh'],
  ['calfL','Литка ліва','Left calf'],['calfR','Литка права','Right calf']
];
const MEASURE_KEYS=MEASURE.map(m=>m[0]);
const mLabel=k=>{const m=MEASURE.find(x=>x[0]===k);return m?m[1]:k};

/* A day's measurements. Only the fields actually present are written, so a day
   where only the waist was measured does not blank the rest. */
/* The measurements, newest first — a sorted COPY, not the stored array.
   addMeasure keeps the stored list in order, but a list that arrives from
   the other device is joined by identity and can come back in any order, and
   a read may not sort the state it is drawing (that would make the sync
   carry news nobody made). Everything that wants "the latest check-in" asks
   for it here, so no screen depends on the order of the array again: the
   card read ms[0] and showed a November check-in while December's sat
   further down the list, and the strategy screen read ms[length-1] and
   called the OLDEST one the last. */
function msRows(list){
  return (list||(ST.profile&&ST.profile.ms)||[]).filter(r=>r&&r.date).slice()
    .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
}
function addMeasure(rec){
  if(!ST.profile.ms)ST.profile.ms=[];
  const d=rec.date||today();
  let row=ST.profile.ms.find(r=>r.date===d);
  if(!row){row={date:d};ST.profile.ms.push(row)}
  MEASURE_KEYS.concat(['fat']).forEach(k=>{if(rec[k]!=null&&rec[k]!=='')row[k]=rec[k]});
  ST.profile.ms.sort((a,b)=>a.date<b.date?1:-1);
  save();
  return row;
}

/* ---------- is this number believable? ----------
   Flagging, never blocking: the lifter is allowed a strange number, because it
   may be true. Silence is what is not allowed.

   Weight: a day that sits more than ODD_BW_KG away from where its neighbours
   put it. A real cut does not move 3.5 kg down and 4 kg back up in a fortnight;
   a wrong digit does. Measured against the neighbours rather than against the
   previous day, so a genuine steady trend never trips it.

   The neighbours are summarised by their MEDIAN, not their mean, and that is
   the whole difference between a useful warning and noise. Against the mean of
   the two adjacent days, one mistyped number flags twice: once for itself and
   once for the innocent day beside it, whose average has been dragged. A
   median over a few days each side ignores a single bad value entirely, so the
   wrong day is named and only the wrong day.

   Tape: a jump no tape makes in two weeks, and a left/right gap wide enough
   that the likelier explanation is that the two sides were measured at
   different points on the limb.                                            */
const ODD_BW_KG=2.5, ODD_CM_JUMP=5, ODD_CM_SIDES=4, ODD_WIN=3;
/* median() lives in validate.js, which loads first — one definition, not two. */
function bwOddities(list){
  const bw=(list||ST.profile.bw||[]).slice().sort((a,b)=>a.date<b.date?1:-1);
  const out=[];
  for(let i=1;i<bw.length-1;i++){
    const near=[];
    for(let j=Math.max(0,i-ODD_WIN);j<=Math.min(bw.length-1,i+ODD_WIN);j++)if(j!==i)near.push(bw[j].kg);
    if(!near.length)continue;
    const ref=median(near);
    const d=bw[i].kg-ref;
    if(Math.abs(d)>ODD_BW_KG)out.push({date:bw[i].date,kg:bw[i].kg,off:Math.round(d*10)/10,
      why:'сусідні дні дають '+(Math.round(ref*10)/10)+' кг'});
  }
  return out;
}
function measureOddities(list){
  const ms=(list||ST.profile.ms||[]).slice().sort((a,b)=>a.date>b.date?1:-1);
  const out=[], prev={};
  ms.forEach(r=>{
    MEASURE_KEYS.forEach(k=>{
      const v=r[k]; if(v==null)return;
      if(prev[k]!=null&&Math.abs(v-prev[k])>ODD_CM_JUMP)
        out.push({date:r.date,k,v,why:mLabel(k)+': '+prev[k]+' → '+v+' см'});
      prev[k]=v;
    });
    [['bicepL','bicepR'],['forearmL','forearmR'],['thighL','thighR'],['calfL','calfR']].forEach(p=>{
      if(r[p[0]]!=null&&r[p[1]]!=null&&Math.abs(r[p[0]]-r[p[1]])>ODD_CM_SIDES)
        out.push({date:r.date,k:p[0],v:r[p[0]],
          why:mLabel(p[0])+' і '+mLabel(p[1])+' різняться на '+Math.round(Math.abs(r[p[0]]-r[p[1]])*10)/10+' см'});
    });
  });
  return out;
}
/* ---------- bodyweight pace — the one every screen shows ----------
   A straight line (least squares) through the weigh-ins of the last 21 days,
   in kilograms a week and as a share of the average weight in that stretch.
   Five weigh-ins across ten days at least: a day's weight moves by a kilogram
   on water alone, and fewer points than that measure the water. Too little
   data is null, and a screen with null says nothing.
   The home tile, the profile and the body screen used to take the difference
   between the two halves of a fortnight — about one week of change — and the
   profile then halved it as if it were two, so they showed half the pace the
   analysis did. There is now this one function and nothing else.
   test/weight-pace.test.js holds every screen to it on real weigh-ins. */
const PACE_DAYS=21, PACE_MIN_N=5, PACE_MIN_SPAN=10;
function weightPace(asOf){
  /* asOf: the last day of the 21 — today, unless a past week is being looked
     at (the weekly report's archive). The same line either way. */
  const end=asOf||today(), since=addDays(end,-PACE_DAYS);
  const pts=(ST.profile.bw||[]).filter(b=>b.date>=since&&b.date<=end&&+b.kg>0).map(b=>({x:dayGap(since,b.date),y:+b.kg}));
  if(pts.length<PACE_MIN_N)return null;
  const xs=pts.map(p=>p.x), span=Math.max.apply(null,xs)-Math.min.apply(null,xs);
  if(span<PACE_MIN_SPAN)return null;
  const mx=avg(xs), my=avg(pts.map(p=>p.y));
  const den=sum(pts.map(p=>(p.x-mx)*(p.x-mx))); if(!(den>0))return null;
  const b=sum(pts.map(p=>(p.x-mx)*(p.y-my)))/den, perWeek=b*7;
  /* se: the standard error of that slope, in kg a week — how much of the pace
     the day-to-day noise of the scale could account for. Residuals about the
     line, n − 2 degrees of freedom (n >= PACE_MIN_N, so at least 3). */
  const rss=sum(pts.map(p=>{const r=p.y-(my+b*(p.x-mx));return r*r}));
  const se=Math.sqrt(rss/(pts.length-2)/den)*7;
  return{perWeek,pct:perWeek/my*100,kg:my,n:pts.length,span:span+1,se};
}
/* The pace in words, the same on every screen: "−1.39 кг/тиждень · 1.64% ваги".
   The sign is taken from the rounded figure, so a weight that did not move
   reads "0 кг/тиждень", never a minus that reads as a loss. */
function weightPaceText(p){
  if(!p)return '';
  const kg=+Math.abs(p.perWeek).toFixed(2), pc=+Math.abs(p.pct).toFixed(2);
  const sign=kg===0?'':(p.perWeek>0?'+':'−');
  return t('coach.pace',{sign,kg,pct:pc});
}
