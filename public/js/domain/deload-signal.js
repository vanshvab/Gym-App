/* OVERHUMAN — the deload signal: strength held lower AND recovery worse (B4)
   Layer rule: files under domain/ never touch the DOM.

   Spec: docs/brain-spec.md section 3. The engine already deloads when most
   muscles reach their MRV (deload.js, why 'mrv'). This file adds the second
   reason, systemic fatigue (why 'systemic'): the whole body is behind, not
   one muscle at its ceiling. Two signals, both from data the app already has.

   S — STRENGTH HELD LOWER (strengthHeld)
     A set is "down" when it is a full rep short of last time even counting
     its reserve: perfOfSet() = 3 (meso.js; 120 × 6 at RIR 0 carried to 100 kg
     is 13.2 reps — 8 reps at RIR 3 is 11, a margin of −2.2). An exposure of a
     movement is down when at least half of its comparable sets are.
     · A movement is compared only with itself on the SAME plan day (a heavy
       day against a light one is noise), with the last exposure that was not
       down, at most 28 days before.
     · Held lower: the last two exposures both down — twice in a row. One bad
       session never counts; a normal one in between resets it.
     · Key movements (K): three exposures in 42 days (the last plus two
       before it), the last within 14 days. Fewer than 4 key movements: null.
     · S: held lower on ≥ 3 movements and ≥ a third of K.
   A set with no RIR takes the plan week's target (outside a plan, 2): the
   lifter is assumed to have followed the plan, so a missing RIR is a drop
   only when the reps fell by more than the whole planned reserve.

   R — RECOVERY WORSE (recoveryWeek), the 7 days to `date` against the 28
   before them (≥ 4 nights in the week, ≥ 14 in the base, else that metric is
   unavailable); z is in standard deviations of the base (sample SD):
       HRV (log)     z ≤ −0.5
       sleep         z ≤ −0.5 and the week's mean under 7 h
       resting HR    z ≥ +0.5 and at least 2 beats over the base
   R: two of them worse. No watch (fewer than 2 metrics): the check-ins before
   training that week — at least 3, and at least half "still sore" or
   "weaker" (soreLog) — or else "Fatigue high for long" (loadWarnings 'tired').
   Nothing at all: S alone, stricter (≥ 4 movements and ≥ half of K), marked
   strict so the text can say "by strength only".

   SILENT in weeks 1–2 of a block, in its last accumulation week (the deload
   is next anyway), in a deload, for 14 days after a deload week or a break
   of 10 days or more, and after "Not now" until one more movement is held
   lower — the answer is ST.learn.dec['deload:<block>:<week>'], a decision
   with `at` like every learned proposal (SYNC_DECISIONS: learn.dec.*).

   Sources: Bell 2023 (deload by performance and fatigue, not only by the
   calendar); Plews 2012, Buchheit 2014, AIS 2023 (HRV, 7-day mean, smallest
   worthwhile change 0.5 SD); Watson 2015 (7 h); Grgic 2020 (test noise ≈ 4 %,
   hence twice in a row and several movements). Every number is read off the
   history each time; only the lifter's "Not now" is stored.               */

const DLS={LOOK:42, RECENT:14, REF:28, MIN_K:4, PRIOR:2,  // @source S03
  WEEK:7, BASE:28, NIGHTS:4, BASE_N:14, Z:0.5, SLEEP_OK:420, RHR_BEATS:2,
  SELF_N:3, QUIET:14, BREAK:10};

/* ---------- S: strength ---------- */
/* A plan day's identity: the block and its day; for an imported session,
   the plan day's number in its title, else its name with what changes from
   week to week taken out. Hevy titles of a plan carry the day number, the
   block, the week and the RIR — "D2 / CUT MESO1 W1 / Lower Heavy / RIR 3",
   "D2 / W1 / Lower #1 / 100% weight / RIR 3" — and a day that was renamed
   between blocks keeps its number (D2 was "Lower #1", then "Lower Heavy").
   A name seen once with a number stands for that number where the number is
   left out ("W1 / Lower #1 / …"). A session with neither is compared with
   nothing. */
const DLS_SEG=/^(d\d+|\d+|w\d+|rir\s*[\d.]*|rpe\s*[\d.]*)$/;
function dlsTitle(name){
  const segs=String(name||'').toLowerCase().split('/').map(x=>x
    .replace(/\([^)]*\)/g,' ').replace(/[-+]?\d+\s*%\s*(to\s+)?weight/g,' ').replace(/\s+/g,' ').trim());
  const d=segs.find(x=>/^d\d+$/.test(x))||null;
  return{d,name:segs.filter(x=>x&&!DLS_SEG.test(x)&&!/\bmeso\d*\b|\bw\d+\b/.test(x)).join(' / ')};
}
/* name → day number, from every imported session that carries both; a name
   seen with two numbers keeps neither. */
function dlsNameDays(ss){
  const map={};
  ss.forEach(s=>{if(!s||s.mesoId!=null)return;const t=dlsTitle(s.dayName);if(!t.d||!t.name)return;
    map[t.name]=map[t.name]===undefined||map[t.name]===t.d?t.d:false});
  return map;
}
function dlsDayKey(s,names){
  if(s.mesoId!=null&&s.dayIdx!=null)return'm:'+s.mesoId+':'+s.dayIdx;
  const t=dlsTitle(s.dayName), d=t.d||(names&&names[t.name])||null;
  return d?'d:'+d:t.name?'n:'+t.name:null;
}
const dlsMeso=s=>s&&s.mesoId?(ST.mesos||[]).find(x=>x&&x.id===s.mesoId)||null:null;
const dlsTime=s=>typeof s.started==='number'&&isFinite(s.started)?s.started:new Date(s.date+'T12:00:00').getTime();
/* {drops, n} for one exposure against its reference. */
function dlsCompare(ref,cur){
  const a=workSets(ref.en), b=workSets(cur.en), n=Math.min(a.length,b.length);
  const m=dlsMeso(cur.s), t=m?targetRIR(m,cur.s.week||1,cur.en.exId):2;
  const pc={exId:ref.en.exId,date:ref.s.date}, cc={exId:cur.en.exId,date:cur.s.date};
  /* Only sets with reps on both sides compare: a plank's seconds read as reps
     never scored a drop, so a shorter hold counted as strength held (meso.js
     repsPair). */
  let drops=0, k=0;
  for(let i=0;i<n;i++){if(!repsPair(a[i],b[i]))continue;k++;if(perfOfSet(a[i],b[i],t,pc,cc)===3)drops++}
  return{drops,n:k};
}
/* Every movement on every plan day up to `date`, oldest first, each exposure
   marked down or not against its reference. */
function dlsExposures(date){
  const from=addDays(date,-(DLS.LOOK+DLS.REF)), by={}, all=Array.isArray(ST.sessions)?ST.sessions:[], names=dlsNameDays(all);
  all.forEach(s=>{
    if(!s||!s.date||s.date<from||s.date>date)return;
    const m=dlsMeso(s); if(m&&isDeload(m,s.week))return;     // a deload is easy on purpose
    if(s.peak)return;                                         // a peak for a record (plan-peak.js): heavy doubles and half the sets, not a drop
    const day=dlsDayKey(s,names); if(!day)return;
    (s.entries||[]).forEach(en=>{
      if(!en||en.rec||!workSets(en).length)return;          // a recovery session likewise
      const ex=exById(en.exId); if(!ex||!exCountsVolume(ex))return;   // a warm-up, cardio by distance: not strength
      if(!workSets(en).some(x=>+x.reps>0))return;            // a hold: seconds, no reps to read strength from
      (by[day+'|'+en.exId]=by[day+'|'+en.exId]||{day,exId:en.exId,list:[]}).list.push({s,en});
    });
  });
  Object.keys(by).forEach(k=>{
    const L=by[k].list.sort((x,y)=>x.s.date<y.s.date?-1:x.s.date>y.s.date?1:dlsTime(x.s)-dlsTime(y.s));
    L.forEach((x,i)=>{
      x.down=false;x.drops=0;x.n=0;x.ref=null;
      for(let j=i-1;j>=0;j--){
        const r=L[j]; if(r.s.date<addDays(x.s.date,-DLS.REF))break;
        if(r.down)continue;
        const c=dlsCompare(r,x); x.ref=r; x.drops=c.drops; x.n=c.n; x.down=c.n>0&&c.drops*2>=c.n;
        break;
      }
    });
  });
  return by;
}
/* {K, down:[{exId, day, ref:{date}, last:[{date,drops,n},{…}]}]} on `now`
   (ms or 'YYYY-MM-DD'), or null with fewer than 4 key movements. */
function strengthHeld(now){
  const date=typeof now==='string'?now:iso(now||Date.now());
  const by=dlsExposures(date), look=addDays(date,-DLS.LOOK), recent=addDays(date,-DLS.RECENT), keys={}, down=[];
  Object.keys(by).forEach(k=>{
    const L=by[k].list.filter(x=>x.s.date>=look);
    if(L.length<DLS.PRIOR+1||L[L.length-1].s.date<recent)return;
    keys[by[k].exId]=1;
    const a=L[L.length-2], b=L[L.length-1];
    if(a.down&&b.down&&!down.some(x=>x.exId===by[k].exId))down.push({exId:by[k].exId,day:by[k].day,ref:{date:a.ref.s.date},
      last:[a,b].map(x=>({date:x.s.date,drops:x.drops,n:x.n}))});
  });
  const K=Object.keys(keys).length;
  return K<DLS.MIN_K?null:{K,down};
}

/* ---------- R: recovery ---------- */
function dlsVal(date,k){
  const v=rcvVal(date,k);
  return v==null?null:k==='hrv'?Math.log(v):v;
}
/* {avail, worse:[{k, week, base, sd, z}]} for the 7 days to `date`. HRV's
   week and base are in ms (the geometric means), its sd in log units. */
function recoveryWeek(date){
  date=date||today();
  let avail=0; const worse=[];
  ['hrv','sleep','rhr'].forEach(k=>{
    const wk=[], bs=[];
    for(let i=0;i<DLS.WEEK;i++){const v=dlsVal(addDays(date,-i),k);if(v!=null)wk.push(v)}
    for(let i=DLS.WEEK;i<DLS.WEEK+DLS.BASE;i++){const v=dlsVal(addDays(date,-i),k);if(v!=null)bs.push(v)}
    if(wk.length<DLS.NIGHTS||bs.length<DLS.BASE_N)return;
    avail++;
    const mw=avg(wk), mb=avg(bs), sd=Math.sqrt(sum(bs.map(v=>(v-mb)*(v-mb)))/(bs.length-1));
    if(!(sd>0))return;
    const z=(mw-mb)/sd;
    const bad=k==='hrv'?z<=-DLS.Z:k==='sleep'?(z<=-DLS.Z&&mw<DLS.SLEEP_OK):(z>=DLS.Z&&mw-mb>=DLS.RHR_BEATS);
    if(bad)worse.push(k==='hrv'?{k,week:Math.exp(mw),base:Math.exp(mb),sd,z}:{k,week:mw,base:mb,sd,z});
  });
  return{avail,worse};
}
/* The week's check-ins before training: {n, bad} — bad is "still sore" or
   "weaker than usual". */
function dlsSelfWeek(date){
  const from=addDays(date,-(DLS.WEEK-1));
  const rs=(typeof soreLogRead==='function'?soreLogRead():[]).filter(r=>r.date>=from&&r.date<=date);
  return{n:rs.length,bad:rs.filter(r=>!r.ok||r.strength===-1).length};
}
/* R as the rule reads it: {R:true|false|null, src:'watch'|'self'|'load'|null}. */
function dlsRecovery(date){
  const w=recoveryWeek(date);
  if(w.avail>=2)return{R:w.worse.length>=2,src:'watch',week:w};
  const self=dlsSelfWeek(date);
  if(self.n>=DLS.SELF_N)return{R:self.bad*2>=self.n,src:'self',week:w,self};
  if(typeof loadWarnings==='function'&&loadWarnings(date).some(x=>x.code==='tired'))return{R:true,src:'load',week:w};
  return{R:null,src:null,week:w};
}

/* ---------- the rule ---------- */
/* A deload week trained, or a break of 10 days or more, within 14 days. */
function dlsQuiet(date){
  const from=addDays(date,-DLS.QUIET), ds={};
  let deload=false;
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(s=>{
    if(!s||!s.date||s.date>date)return;
    ds[s.date]=1;
    const m=dlsMeso(s); if(s.date>=from&&m&&isDeload(m,s.week))deload=true;
  });
  if(deload)return true;
  const list=Object.keys(ds).sort();
  for(let i=1;i<list.length;i++)if(list[i]>=from&&Math.round((Date.parse(list[i]+'T00:00:00Z')-Date.parse(list[i-1]+'T00:00:00Z'))/864e5)>=DLS.BREAK)return true;
  return false;
}
const dlsDecKey=(m,w)=>'deload:'+m.id+':'+w;
/* null, or {strength, recovery, strict, week} for block m on `now` (ms). */
function deloadSignal(m,now){
  if(!m||isEnded(m))return null;
  const t=now||Date.now(), date=iso(t), w=mesoWeek(m);
  if(w<=2||isDeload(m,w)||(!m.plain&&w>=m.weeks))return null;
  if(dlsQuiet(date))return null;
  const h=strengthHeld(date); if(!h)return null;
  const rec=dlsRecovery(date), strict=rec.R===null, n=h.down.length;
  const S=strict?(n>=4&&n*2>=h.K):(n>=3&&n*3>=h.K);
  if(!S||rec.R===false)return null;
  const dec=learnRead().dec[dlsDecKey(m,w)];
  if(dec&&dec.choice==='reject'&&n<=(+dec.down||0))return null;
  return{strength:h,recovery:rec,strict,week:w};
}
/* "Not now": a decision with `at`, remembered with how many movements were
   down, so only a new one brings the card back. false with no signal. */
function deloadDecline(m,now){
  const sg=deloadSignal(m,now); if(!sg)return false;
  learnState().dec[dlsDecKey(m,sg.week)]={choice:'reject',down:sg.strength.down.length,at:stampAt()};
  return save();
}
