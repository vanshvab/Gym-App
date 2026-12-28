/* OVERHUMAN — training analytics
   Volume against landmarks, trends, failure audit, bodyweight.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- volume analytics ----------
   Two counts per muscle, kept apart on purpose.
     dir  direct sets: the muscle is the movement's target. This is what RP's
          landmarks are defined on, and the only count held against them.
     ind  indirect: half a set for each set in which the muscle assists. Pelland
          et al. (2025 meta-regression of weekly volume) found that counting
          indirect sets as one half fits hypertrophy better than counting them
          as zero or as one, so they are shown — beside the direct count, never
          added into the landmark comparison, which would move RP's scale.
   Warm-up sets count toward neither. A set counts by how hard it was for the
   person (setWorth, stimulus.js; S230): 1 for a hard one, less for an easy one.
   `raw` counts each set done as 1 — for saying "13 sets, counted as 4". */
const IND_SET=0.5;   // @source S20 — what one set gives each assisting muscle
function volumeOf(sessions,raw){
  const dir={},ind={};
  sessions.forEach(s=>(s.entries||[]).forEach(en=>{
    const ex=exById(en.exId);if(!ex)return;
    if(!exCountsVolume(ex))return;   // cardio and warm-ups are not hypertrophy volume
    /* each set 1, and its mini-sets half a set each, at most 1 more (S153) */
    const n=sum(dropFold(workSets(en),s).map(x=>raw?1+miniVol(x):setVolume(x,en.exId,s.date)));if(!n)return;   /* an imported drop row is its set's mini-set */
    ex.pri.forEach(k=>dir[k]=volR((dir[k]||0)+n));
    (ex.sec||[]).forEach(k=>ind[k]=volR((ind[k]||0)+n*IND_SET));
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
const FRAG_SETS=3;   // @source S75
const sessionCounted=s=>!(s&&s.frag&&!s.frag.ok);
const weeklyVol=ws=>volumeOf(weekSessions(ws)).dir;
const weeklyInd=ws=>volumeOf(weekSessions(ws)).ind;
function volStatus(k,n){
  const L=lm(k);if(!L||n<=0)return'none';
  if(n<L.mev)return'below'; if(n<=L.mav)return'prod';
  if(n<=L.mrv)return'over'; return'above';
}
/* ---------- where a muscle's week sits, with the assisting work ----------
   The volume review Ivan took whole on 14 Dec ("Беремо всі мої рекомендації
   по об'єму? — Так"), docs/science/sources.md S20 and S21:
     - RP's landmarks stay on DIRECT sets (volStatus above, unchanged);
     - the fractional count is direct + half of each assisting set (volumeOf
       already keeps `ind` halved, so it is added as it is, never halved
       twice);
     - under FRAC_MIN fractional sets a week a muscle gets too little to grow
       (Pelland 2025: the smallest dose that grew muscle);
     - direct under MEV but fractional at FRAC_MIN or more is slow growth, or
       maintenance, from the assisting work.
   volZone answers with one of
     none   nothing, direct or assisting
     low    fractional under FRAC_MIN: too little
     slow   direct under MEV, fractional FRAC_MIN or more
     prod / over / above   direct against MEV, MAV, MRV, as volStatus says
   The floor runs before MEV: a muscle whose MEV is under FRAC_MIN (front
   delts, 2) or zero (glutes with squats in the week, the opt and prov
   muscles) is not "growing" on fewer than FRAC_MIN fractional sets.
   The screens draw volZone since Ivan's pick (15 Dec, «А, підсвічувати»);
   this is the one place the rule is written.                            */
const FRAC_MIN=4;   // @source S20 — fractional sets a week below which a muscle gets too little
const volFrac=(dir,ind)=>(+dir||0)+(+ind||0);
/* A squat, a leg press or a deadlift: RP's condition for glutes growing on no
   direct work. Read off the catalogue entry — it works the glutes and is one
   of the three movements by name (jumps, split squats and calf work on a sled
   are not: a split squat is a lunge). */
function exHipDrive(ex){
  if(!ex||ex.t!=='compound')return false;
  if(ex.pri.concat(ex.sec||[]).indexOf('glutes')<0)return false;
  const n=String(ex.name||'');
  return /\b(squat|leg press|deadlift)\b/i.test(n)&&!/\b(jump|calf|split)\b/i.test(n);
}
/* Did these sessions hold one work set of such a movement? */
function hipDriveIn(sessions){
  return (sessions||[]).some(s=>(s.entries||[]).some(en=>{
    const ex=exById(en.exId);return exHipDrive(ex)&&workSets(en).length>0}));
}
/* The MEV that applies to a muscle's week. `hip` is hipDriveIn of that week:
   true or false; anything else (not known) keeps the table's MEV. A lifter's
   own typed landmarks win over the switch, as they win over the table. */
function mevFor(k,hip){
  const L=lm(k); if(!L)return null;
  if(hip===false&&!L.set&&MUS[k]&&MUS[k].mevAlone!=null)return MUS[k].mevAlone;
  return L.mev;
}
function volZone(k,dir,ind,hip){
  const L=lm(k); if(!L)return'none';
  const d=+dir||0, f=volFrac(d,ind);
  if(f<=0)return'none';
  if(d>L.mrv)return'above';
  if(f<FRAC_MIN)return'low';
  /* Slow growth needs some direct work: with none, assisting sets alone read
     "too little" (the Shoulders group at 0 direct sets read "a muscle grows
     slowly", 15 Dec). A muscle whose MEV is 0 here (glutes with a squat in the
     week) still grows on its assisting work, as RP says (D2).             */
  if(d<mevFor(k,hip))return d>0?'slow':'low';
  return d<=L.mav?'prod':'over';
}
/* The plan's week in the unit the landmarks are read in: each set by how much it
   counts (slotWorth), as volumeOf counts the ones done. plannedDirect
   (meso.js) is the number of sets, which is what the engine moves. */
function plannedWeeklyVol(m,w){
  const out={};
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex||!exCountsVolume(ex))return;
    const n=plannedSets(m,di,si,w)*slotWorth(sl);
    ex.pri.forEach(k=>out[k]=volR((out[k]||0)+n));
  }));
  return out;
}
function plannedIndirect(m,w){
  const out={};
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex||!exCountsVolume(ex))return;
    const n=plannedSets(m,di,si,w)*slotWorth(sl);
    (ex.sec||[]).forEach(k=>out[k]=volR((out[k]||0)+n*IND_SET));
  }));
  return out;
}
/* ---------- the week streak: one rule for every screen ----------
   A week is TRAINED when it holds at least one workout that counts
   (sessionCounted) or one other activity — a ride, a run, a walk logged or
   from the watch. The streak is how many trained weeks run back from now;
   the week still going neither counts nor breaks the run until it has
   something in it (Ivan, 7 Dec: "0 weeks in a row" on a Monday). The Training
   card, the profile and the month report all read this; the profile used to
   count workouts only and any session at all, so the two screens gave the
   owner two different numbers under the same words (audit A5). */
function trainedDays(){
  return stMemo('trainedDays',[],function(){
    const on={};
    ST.sessions.forEach(function(s){if(s&&s.date&&sessionCounted(s))on[s.date]=1});
    (ST.activities||[]).forEach(function(a){if(a&&a.date)on[a.date]=1});
    return on;
  });
}
/* Did the week from `ws` (a Monday) have training on a day from ws to `to`? */
function weekTrained(ws,to){
  const on=trainedDays();
  for(let i=0;i<7;i++){const d=addDays(ws,i);if(d>to)break;if(on[d])return true}
  return false;
}
/* Trained weeks in a row, counted back from the week of `asOf` (today). */
function weekStreak(asOf){
  asOf=asOf||today();
  let n=0;
  for(let w=0;w<=520;w++){                       // ten years is enough
    if(weekTrained(addDays(weekStart(asOf),-7*w),asOf))n++;
    else if(w>0)break;
  }
  return n;
}
const countSets=ss=>sum(ss.map(s=>sum((s.entries||[]).map(e=>countedSets(e).length))));   /* lifts and holds, not a timed block (audit T6) */
/* All of one movement's entries in one session, read as one. Two Hevy titles
   can be the same movement (Seated Cable Row V Grip and Bar Wide Grip — the
   catalogue folds variations into one history), so a session can hold it
   twice; reading only the first left 29 working sets in 10 sessions out of
   the exercise page, its chart, the record check and last time's numbers
   (audit T10). `keep` narrows which entries count. The entry itself when
   there is one; with more, a copy of the first carrying all their sets in
   order — for reading, never stored. */
function exEntryOf(s,exId,keep){
  const l=((s&&s.entries)||[]).filter(e=>e&&e.exId===exId&&(!keep||keep(e)));
  if(l.length<2)return l[0]||null;
  return Object.assign({},l[0],{sets:[].concat(...l.map(e=>e.sets||[]))});
}
/* The estimated 1RM a chart draws for one session's entry, two ways:
     full  Epley with the reps in reserve counted, over sets of EST_MAX_REPS
           reps or fewer counting the reserve (S16, as the Records tile);
     bare  the same without the reserve, over sets of EST_MAX_REPS reps or fewer;
   `rated` when the best full set had a RIR. Both in the terms the Records tile
   uses (extFor): the weight on the bar or the belt, the lifter's own weight
   left out — one estimated 1RM per exercise page (audit T2: the chart said
   115.9 kg for a weighted pull-up, the tile ~29.4 kg). A movement on the signed
   scale (liftSigned, records.js — assisted, bodyweight and weighted pull-ups,
   chin-ups and dips) is read as what one rep carries above bodyweight, which can
   be 0 or below it (−5: one rep still needs 5 kg of help; Ivan, 15 Dec, the chart
   plots the estimate); its "no point" is null, not 0. Past ten reps Epley's error
   grows, so those sets give no point (audit T8: 64 kg × 14 charted as 93.9). */
function exE1(en,date){
  const exId=en&&en.exId, ctx=exId?{exId:exId,date:date}:null, asst=exId&&exAsst(exId);
  const p=exId&&liftSigned(exId)?bwPart(exId,date):0;
  if(p){
    let full=null,bare=null,rated=false;
    workSets(en).forEach(x=>{
      const L=loadIn(x,ctx), r=setRIR(x), reps=x.reps||0;
      if(!(reps>0))return;
      if(reps+(r||0)<=EST_MAX_REPS){const f=e1rm(L,reps,r)-p;if(full==null||f>full){full=f;rated=r!=null}}
      if(reps<=EST_MAX_REPS){const b=e1rm(L,reps,0)-p;if(bare==null||b>bare)bare=b}
    });
    return{full,bare,rated,signed:true};
  }
  let full=0,bare=0,rated=false;
  if(asst)return{full,bare,rated};   /* help with no weigh-in to set it against: no point */
  workSets(en).forEach(x=>{
    const L=loadIn(x,ctx), r=setRIR(x), reps=x.reps||0;
    if(!(reps>0))return;
    const k=v=>!exId?v:extFor(v,exId,date);
    if(reps+(r||0)<=EST_MAX_REPS){const f=k(e1rm(L,reps,r));if(f>full){full=f;rated=r!=null}}
    if(reps<=EST_MAX_REPS){const b=k(e1rm(L,reps,0));if(b>bare)bare=b}
  });
  return{full,bare,rated};
}
/* Like against like (audit T8): RIR adds 3-10 % to an estimate on its own, so
   a chart that mixes sessions with and without it draws a set at RIR 3 as high
   as the same weight done to failure. When any point in view has no RIR, every
   point is drawn without it, as liftStep compares. The chart's value goes in
   `key`: exTrend keeps `e1rm` as the top set's estimate, which the progress
   list and its sparkline read (another screen's question), and puts the
   chart's in `e1c`; exSeries feeds only the exercise chart, so it is `e1rm`. */
const exE1Has=x=>!!x&&(x.signed?x.full!=null:x.full>0);
const exE1HasBare=x=>!!x&&(x.signed?x.bare!=null:x.bare>0);
/* A period whose sets give a bare estimate but no full one (30 kg × 10 with
   2 in reserve: 12 reps counting the reserve, past EST_MAX_REPS) has no RIR
   point either: it counts as unrated, so every point is drawn bare. Before,
   only the periods with a full estimate were asked, and Ivan's Incline
   Dumbbell Press drew one week and "needs at least 2 records" over a table
   of three (15 Dec).
   On the signed scale (assisted help minus, bodyweight 0) a zero or a minus
   is a value, not "none". */
function exE1Pick(rows,key){
  const bare=rows.some(r=>exE1HasBare(r.e1x)&&!(exE1Has(r.e1x)&&r.e1x.rated));
  rows.forEach(r=>{const x=r.e1x, v=x?(bare?x.bare:x.full):null;
    r[key]=x&&x.signed?(v==null?null:Math.round(v*10)/10):(v?Math.round(v*10)/10:0);r.e1bare=bare;delete r.e1x});
  return rows;
}
/* The biggest single set, weight × reps, in the session volume's terms (volOf):
   a chart of it next to heaviest weight and 1RM, as Hevy draws (Ivan, 15 Dec:
   «Не всі дані, що є в Hevy»). */
function exBestSetVol(en){return Math.max(0,...workSets(en).map(x=>(x.w||0)*(x.reps||0)))}
/* Everything the lifter has done of one movement, and the best estimated 1RM of
   any session (the chart's estimate, exE1; with the reserve when the set had one). */
function exLifetime(exId){
  const out={n:0,sets:0,reps:0,vol:0,e1:0,e1D:''}; let any=false;
  ST.sessions.forEach(s=>{
    const en=exEntryOf(s,exId); if(!en)return;
    const ws=workSets(en); if(!ws.length)return;
    out.n++;out.sets+=ws.length;ws.forEach(x=>{out.reps+=x.reps||0});out.vol+=volOf(en);
    const e=exE1(en,s.date); if((e.full>0?e.full:e.bare)>0)any=true;
  });
  /* The best estimate and its day come from the one selector Records reads (liftBests), so a page has one date for it. */
  const b=any?liftBests(exId).best:null, v=b?(b.sig!=null?b.sig:b.kg):0;
  if(v>0){out.e1=Math.round(v*10)/10;out.e1D=b.date}
  out.vol=Math.round(out.vol);
  return out;
}
function exTrend(exId,lim){
  return exE1Pick(ST.sessions.filter(s=>s.entries.some(e=>e.exId===exId))
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,lim||18).map(s=>{
      const en=exEntryOf(s,exId),t=topSet(en,s.date);
      return{date:s.date,e1rm:t?t.e1rm:0,e1x:exE1(en,s.date),w:t?t.w:0,reps:t?t.reps:0,rir:t?setRIR(t):null,
        vol:volOf(en),bsv:exBestSetVol(en),stim:stimOf(dropFold(workSets(en),s)).stim,sets:workSets(en).length,repsTot:sum(workSets(en).map(x=>x.reps||0)),
        fail:workSets(en).some(x=>x.fail)};
    }).reverse(),'e1c');
}
/* ---------- is a lift moving: the one rule ----------
   The Analysis card, the progress list and the weekly report each used to
   answer this with a rule of their own, and on the owner's real history the
   card and the list disagreed on 58 % of the same lifts on the same day, in
   opposite directions on 169 of 788 (audit A4, 11 Dec). The weekly report
   held one week's best against the best of the four weeks before: a single
   sample against the highest of several is lower even when nothing changed,
   so a lifter whose strength stood still read "going down" 58 % of the time
   and the real history got "N lifts going down" in 44 of 45 weeks.

   Now one rule, here (liftStep); it is one of the two readings inside the one answer every screen gives,
   liftTrend in domain/strength.js, where the other is a line through sixteen weeks:
     - the sessions of the last 56 days that are evidence about the lift: a
       deload week, a recovery session, a day the app made lighter (day-ready.js) and the first week of a block (which
       starts well short of failure) are not;
     - each session's best estimated 1RM (Epley, topSet; every entry of the
       lift in the session, not only the first);
     - the last 3 sessions against the 3 before them — the same number on
       each side, so noise alone moves it up as often as down;
     - like against like: when any of those sessions has a top set with no
       RIR, none of them uses RIR (a logged reserve adds 3–10 % on its own);
     - 2.5 % is the step: one more rep at ten reps, by Epley
       ((30+11)/(30+10) = 1.025). A change of at least that is up or down;
       anything smaller is holding.
     - and the sessions must agree: at least 8 of the 9 pairs (each of the
       last 3 against each of the 3 before) point the same way. On the
       owner's real history one session's best scatters by 8 % around its
       own line (median over 138 runs of six sessions), twice the textbook
       4 %, so a single best-against-best is close to a coin: a lifter whose
       strength stood still read up 38 % and down 37 % of the time. With the
       agreement rule (a rank test, exact under no change: 2 of the 20
       orderings of six sessions, 10 %): 9 % each way at 4 % or 8 % scatter,
       and the wrong direction under 5 % when the lift really moves 1 % a
       session. "Holding" then means "no clear change", which is the truth.
   Six sessions at least, the last within six weeks of asOf; otherwise null.
   Returns {state:'up'|'flat'|'down', ref, now, d (percent), n (sessions
   compared), from, last}. Thresholds and windows are conventions; the
   repeatability that makes one rep the step is Grgic 2020 (≈ 4 % per test). */
const LIFT_DAYS=56, LIFT_RECENT=42, LIFT_K=3, LIFT_MIN=2*LIFT_K, LIFT_STEP=0.025, LIFT_AGREE=8;  // @source S13
/* ---------- back after time off ----------
   A gap of BACK.GAP days or more with no workout at all, and for BACK.DAYS after the first one back the
   strength is still returning (Ivan, 23 Dec: «Перші тренування після 10 і більше днів паузи не рахувати як
   перевтому, застій чи втрату сили»). The sets of those days are kept and shown like any other; they are not
   evidence of too much volume (meso.js, learn-obs.js), of a plateau or of lost strength (below), nor of
   fatigue (deload-signal.js). */
const BACK={GAP:10,DAYS:14};   // @source S281
/* The first day of each return, between two dates. Both ends included; the order of the list is not trusted. */
function backDates(from,to){
  const ds={}; let prev='';
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(s=>{
    if(!s||!s.date||s.date>to)return;
    if(s.date>=from)ds[s.date]=1; else if(s.date>prev)prev=s.date;
  });
  const out=[], ms=d=>Date.parse(d+'T00:00:00Z');
  Object.keys(ds).sort().forEach(d=>{if(prev&&Math.round((ms(d)-ms(prev))/864e5)>=BACK.GAP)out.push(d);prev=d});
  /* The first workout after an illness, however short, is a return too (domain/ill.js). */
  if(typeof illBackDates==='function'){const back=illBackDates(from,to).filter(d=>out.indexOf(d)<0);if(back.length)return out.concat(back).sort()}
  return out;
}
/* Is this day one of the first after time off? */
function afterBreak(date){return backDates(addDays(date,-BACK.DAYS),date).length>0}
/* ---------- a deload brought from another app ----------
   A block of this app knows its deload week (isDeload); a history from Hevy, Strong or a spreadsheet does not, and its
   light week read as lost strength (Ivan, 23 Dec: «Розвантажувальні тижні з імпорту: не враховувати у висновках про
   втрату сили й застій. В історії й на графіках вони лишаються»). Two ways to know one, for sessions with no block:
     - it says so: "deload" in the workout's name;
     - the numbers do: a calendar week in which at least IDL.MIN movements could be compared with their own best of the
       IDL.REF days before, IDL.SHARE of them IDL.DROP or more lower (one rep max, Epley, no reserve), and in the
       IDL.BACK days after it the same share of those movements stands within IDL.NEAR of where it was. Strength that
       is really lost does not come back in a week, so a drop with no return stays a drop. While fewer than IDL.MIN
       of them have been trained again nothing tells the two apart, and one week is no evidence of a loss: it waits
       (a second light week in a row does not).
   Only what a conclusion is drawn from skips these sessions: liftRowsAll, and the deload signal (deload-signal.js). */
const IDL={MIN:3,DROP:0.10,SHARE:2/3,REF:28,BACK:21,NEAR:0.05};   // @source S282
const IDL_RE=/\bde-?load|розвантаж|разгруз/i;   // cyr-ok the lifter's own workout name, in their language
const IDL_NOT=/\b(after|before|post|pre|no|not)[ -]+(a |the )?de-?load|(після|перед|до|без) розвантаж|(после|перед|до|без) разгруз/i;   // cyr-ok the same
/* {session id: 1} of the imported sessions that are a deload. */
function impDeloads(){return stMemo('impDeloads',[],impDeloadsCalc)}
function impDeloadsCalc(){
  const out={}, weeks={}, by={};
  (Array.isArray(ST.sessions)?ST.sessions:[]).forEach(s=>{
    if(!s||!s.date)return;
    const own=!(s.mesoId==null&&(s.hevy||s.imp||s.src)), n=String(s.dayName||''), m=own&&s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(m&&isDeload(m,s.week))return;
    if(!own&&IDL_RE.test(n)&&!IDL_NOT.test(n)){out[s.id]=1;return}
    const w=weekStart(s.date), W=own?null:weeks[w]||(weeks[w]={ids:[],best:{}}); if(W)W.ids.push(s.id);
    (s.entries||[]).forEach(en=>{
      if(!en||en.rec)return;
      let b=0; workSets(en).forEach(x=>{const e=e1rm(loadIn(x,{exId:en.exId,date:s.date}),x.reps||0,0);if(e>b)b=e});
      if(!(b>0))return;
      if(W&&!(W.best[en.exId]>=b))W.best[en.exId]=b;
      (by[en.exId]=by[en.exId]||[]).push({date:s.date,b:b});
    });
  });
  const top=(id,from,to)=>Math.max(0,...by[id].filter(r=>r.date>=from&&r.date<=to).map(r=>r.b));
  let lastLow='';
  Object.keys(weeks).sort().forEach(w=>{
    const end=addDays(w,6), cmp=Object.keys(weeks[w].best).map(id=>({id,now:weeks[w].best[id],ref:top(id,addDays(w,-IDL.REF),addDays(w,-1))})).filter(x=>x.ref>0);
    if(cmp.length<IDL.MIN)return;
    const low=cmp.filter(x=>x.now<=x.ref*(1-IDL.DROP)); if(low.length<cmp.length*IDL.SHARE-1e-9)return;
    const next=low.map(x=>({ref:x.ref,b:top(x.id,addDays(end,1),addDays(end,IDL.BACK))})).filter(x=>x.b>0);
    const again=lastLow===addDays(w,-7); lastLow=w;
    if(next.length<IDL.MIN?again:next.filter(x=>x.b>=x.ref*(1-IDL.NEAR)).length<next.length*IDL.SHARE-1e-9)return;
    weeks[w].ids.forEach(id=>{out[id]=1});
  });
  return out;
}
/* Is this session a deload, of a block here or of the app it came from? */
function easyWeek(s){
  const m=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
  return m?isDeload(m,s.week):!!impDeloads()[s.id];
}
/* The sessions liftStep reads: those of the LIFT_DAYS to `asOf` that count as evidence (no deload week, no
   first days back after time off, no
   recovery entry, no entry the app made lighter, no week 1 of a block, a rated or bare best). One function, so the Progress screen can say
   how many such sessions a movement has when the rule says "too few". `days` asks for a longer stretch than
   LIFT_DAYS (my strength, domain/strength.js): each row then carries the exercise chart's
   estimate too (e1x, exE1). */
function liftRowsAll(exId,asOf,days){
  const to=asOf||today(), since=addDays(to,-(days||LIFT_DAYS)), rows=[], back=backDates(addDays(since,-BACK.DAYS),to);
  ST.sessions.forEach(s=>{
    if(!s||!s.date||s.date<since||s.date>to)return;
    if(back.some(b=>b<=s.date&&addDays(b,BACK.DAYS)>=s.date))return;
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(easyWeek(s)||(mm&&!mm.plain&&s.week===1))return;
    const ens=(s.entries||[]).filter(e=>e.exId===exId&&!e.rec&&!e.lite&&workSets(e).length); if(!ens.length)return;
    const ctx={exId:exId,date:s.date};
    let full=0,rated=false,bare=0;
    ens.forEach(en=>{
      const top=topSet(en,s.date);
      if(top&&top.e1rm>full){full=top.e1rm;rated=setRIR(top)!=null}
      workSets(en).forEach(x=>{const e=e1rm(loadIn(x,ctx),x.reps||0,0);if(e>bare)bare=e});
    });
    if(full>0)rows.push({date:s.date,at:s.started||0,full:full,bare:bare,rated:rated,e1x:!days?null:exE1(exEntryOf(s,exId,e=>!e.rec&&!e.lite),s.date)});
  });
  return rows;
}
/* A change of machine, cable or attachment (audit T9). On 28 Jun 2025 the
   overhead cable extension went from 54-64 kg to 23-36 kg for the same reps:
   a different stack, not a strength loss, yet liftStep read it "down 41.8 %"
   and it led the weekly report and the coach. Strength does not fall by a
   quarter from one session to the next; a load does when the equipment
   changes. So when every session from some point on sits more than
   LIFT_GEAR below the median of the sessions before it (two at least, the
   estimate without RIR), the lift is read from that point only, as a new
   start, and liftGear() names the day so a screen can say the drop may be
   the equipment. The quarter is our judgement (D): far past the 2.5 % step
   and the 8 % session scatter of S13. */
const LIFT_GEAR=0.25;   // @source S13
function liftGearAt(rows){
  for(let i=2;i<rows.length;i++){
    const before=rows.slice(0,i).map(r=>r.bare).sort((a,b)=>a-b), after=rows.slice(i);
    const med=before.length%2?before[(before.length-1)/2]:(before[before.length/2-1]+before[before.length/2])/2;
    if(med>0&&Math.max.apply(null,after.map(r=>r.bare))<(1-LIFT_GEAR)*med)return i;
  }
  return -1;
}
const liftSort=rows=>rows.sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:a.at-b.at));
function liftRows(exId,asOf,days){
  const rows=liftSort(liftRowsAll(exId,asOf,days)), i=liftGearAt(rows);
  return i>0?rows.slice(i):rows;
}
/* The day a lift's load stepped down as a whole (see LIFT_GEAR), or null. */
function liftGear(exId,asOf){
  const rows=liftSort(liftRowsAll(exId,asOf)), i=liftGearAt(rows);
  return i>0?rows[i].date:null;
}
function liftStep(exId,asOf){
  const to=asOf||today(), rows=liftRows(exId,to);
  if(rows.length<LIFT_MIN)return null;
  rows.sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:a.at-b.at));
  if(rows[rows.length-1].date<addDays(to,-LIFT_RECENT))return null;
  const k=LIFT_K, use=rows.slice(-2*k);
  const v=use.map(r=>use.every(x=>x.rated)?r.full:r.bare), a=v.slice(0,k), b=v.slice(k);
  const ref=Math.max.apply(null,a), now=Math.max.apply(null,b);
  if(!(ref>0))return null;
  let agree=0; b.forEach(x=>a.forEach(y=>{agree+=x>y?1:(x===y?0.5:0)}));
  /* A whole rep is a change: 117 against 120 is exactly −2.5 %, which the
     floating point puts a hair either side, so the step carries a margin. */
  const d=now/ref-1, step=LIFT_STEP-1e-9;
  const up=d>=step&&agree>=LIFT_AGREE, down=d<=-step&&agree<=k*k-LIFT_AGREE;
  return{state:up?'up':(down?'down':'flat'),ref:ref,now:now,d:d*100,n:2*k,agree:agree,
    from:use[0].date,last:use[use.length-1].date};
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
    const row={a,b,label,y,n:0,sets:0,reps:0,vol:0,bsv:0,stim:0,unrated:0,top:0,lo:null,e1rm:0,e1x:null};
    ST.sessions.forEach(s=>{
      if(s.date<a||s.date>=b)return;
      const en=exEntryOf(s,exId); if(!en)return;
      const ws=workSets(en); if(!ws.length)return;
      row.n++;row.sets+=ws.length;
      ws.forEach(x=>{row.reps+=x.reps||0;if((x.w||0)>row.top)row.top=x.w||0;if(row.lo==null||(x.w||0)<row.lo)row.lo=x.w||0});   /* lo: the least help, for an assisted movement */
      row.vol+=volOf(en);row.bsv=Math.max(row.bsv,exBestSetVol(en));
      const st=stimOf(dropFold(workSets(en),s));row.stim+=st.stim;row.unrated+=st.unrated;
      const x=exE1(en,s.date),p=row.e1x;
      const mx=(a,b)=>a==null?b:(b==null?a:Math.max(a,b));
      if(!p)row.e1x=x;else{if(exE1Has(x))p.rated=(exE1Has(p)?p.rated:true)&&x.rated;p.full=mx(p.full,x.full);p.bare=mx(p.bare,x.bare)}   /* rated only when every session of the period is */
    });
    row.vol=Math.round(row.vol);
    out.push(row);
  }
  return exE1Pick(out,'e1rm');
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
  const to=today();   /* a session dated after today is not in "the last 28 days" (audit T18) */
  ST.sessions.filter(s=>s.date>=since&&s.date<=to).forEach(s=>{
    const m=ST.mesos.find(x=>x.id===s.mesoId);
    let un=0;
    s.entries.forEach(en=>countedSets(en).forEach(x=>{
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
/* The newest weigh-in, by its date and never by its place in the list: the meal cards took the last one of a list
   kept newest first, which is the oldest weight on record. null with none. */
const lastWeighIn=()=>((ST.profile&&ST.profile.bw)||[]).reduce((a,b)=>b&&b.kg>0&&b.date&&b.date<=today()&&(!a||b.date>a.date)?b:a,null);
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
/* The pace in words, the same on every screen: "−1.39 kg/week · −1.64% of
   bodyweight". The sign is taken from the rounded figure, so a weight that did
   not move reads "0 kg/week", never a minus that reads as a loss; the percent
   carries the same sign (it used to drop it: audit U5/N23). */
function weightPaceText(p){
  if(!p)return '';
  const kg=+Math.abs(p.perWeek).toFixed(2), pc=+Math.abs(p.pct).toFixed(2);
  const sign=kg===0?'':(p.perWeek>0?'+':'−');
  return t('coach.pace',{sign,kg,pct:pc});
}

/* ---------- one side at a time ----------
   Is a movement done one arm or one leg at a time, and is the kg typed that
   one limb's? -> 'arm', 'leg', 'side' (the name says "unilateral"),
   'stance' (split stance: one leg works, the load is carried whole) or ''.
   The catalogue says it with `side` (domain/catalog.js SIDE, Ivan, 20 Dec:
   «Так, вносимо»); a movement with no `side`, a built-in whose name says it or
   one the lifter made, is read off its name: "single / one arm / leg",
   "unilateral", also in the lifter's language. The one reading for the kg
   (wSide, wSingle in ui/screen-train.js) and the weaker-side cue (exOneSide). */
function exSide(exId){
  const e=exById(exId); if(!e)return'';
  return sideOf(e,typeof exTitle==='function'?exTitle(e.id):'');   // domain/load.js
}
/* The weaker-side cue: any movement done one side at a time. */
const exOneSide=exId=>!!exSide(exId);
