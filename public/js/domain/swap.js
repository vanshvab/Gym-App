/* OVERHUMAN — swap: "the machine is taken, give me something else"
   Layer rule: files under domain/ and core/ never touch the DOM.

   Two halves, both decided by rules:

   swapCandidates(exId, {taken})
     what can stand in for a movement in the middle of a workout. Only
     movements that put the work on the same muscles, so the week's volume
     still lands where the plan meant it to:
       tier 0  the same primary muscles and the same type (compound or
               isolation) — the volume counts exactly as before;
       tier 1  only when tier 0 has fewer than three: the same type, with the
               original's main muscle among its primaries;
     never: the movement itself, a grip or bar variation of it on the same
     equipment (the machine that is taken is the same machine), anything
     already in this workout, anything blocked by the gym or an injury
     (exBlocked). Inside a tier, closer first: the same movement family, the
     lengthened grade kept, the same helper muscles, and what the lifter
     already knows.
     Each candidate carries its reasons as codes; the screen words them.

   draftSwap(d, ei, id)
     puts the new movement into the workout. The sets stay as many, the rep
     range stays, the week's RIR target is the week's (with the new
     movement's own floor), the load is worked out again because a different
     movement has a different history. `was` records what it replaced, so
     the history shows "instead of …". If sets were already done (for any
     reason but "logged the wrong exercise"), they stay
     with the movement they were done on and the rest move to a new entry
     right after it — a set done on the bench press is a bench press set.
     "Wrong exercise" moves every set, done ones as logged, and adds no mark.
     In place (a correction), a weight the lifter typed and has not ticked
     stays; only empty or suggested weights take the new suggestion.

   An AI may reorder the candidates and word a reason (data/ai-coach.js);
   it chooses only among these, by id.                                     */

const SWAP_SHOW=5, SWAP_POOL=8;
/* The most «already known» may add to a stand-in's score: below the shared helpers' 2 (audit 2 X6). @source S31 */
const SWAP_KNOWN_MAX=1.5;
/* The reason codes, in the order they are said. */
const SWAP_WHY=['same','part','family','len','eq','strength','known'];
/* Each reason's words, by key (data/strings/ai.js): the screen says them in
   the reader's language. */
const SWAP_WHY_KEY={same:'swap.whySame',part:'swap.whyPart',family:'swap.whyFamily',len:'swap.whyLen',eq:'swap.whyEq',strength:'swap.whyStrength',known:'swap.whyKnown'};
const swapBase=x=>x&&(x.varOf||x.id);

/* ---------- the movement, not only the muscle (audit 2, X1 X2 X6 X7 X9) ----------
   One muscle key covers movements that are not interchangeable. RP books every
   pull to «back», but a programme keeps a vertical and a horizontal pull, and the
   row carries rear-delt and trap work a pulldown does not (Nippard's and RP's
   templates both program the two as separate slots). «forearm» holds wrist
   flexion, its opposite and a grip hold; «neck» extension and lateral flexion;
   «abs» lifting the legs and curling the trunk. exPat names the pattern where a
   muscle key holds more than one; a stand-in that changes it is said as a change
   («part»), not as the same thing. null: the key holds one pattern. */
function exPat(e){
  if(!e||!e.pri||!e.pri.length)return null;
  const n=String(e.name||''), m=e.pri[0], has=r=>r.test(n);
  if(m==='back'&&e.t==='compound')return has(/pull ?-?up|chin ?-?up|pulldown|muscle up|vertical traction|front lever/i)?'vpull':(has(/row/i)?'hpull':null);
  if(m==='forearm'){
    if(has(/reverse wrist|wrist extension/i))return'wext';
    if(has(/wrist curl/i))return'wflex';
    if(has(/reverse curl|hammer|zottman/i))return'elbow';
    if(has(/hang|pinch|gripper|farmer|carry|finger|roller/i))return'grip';
    return'rot';
  }
  if(m==='neck'){
    if(has(/lateral/i))return'nlat';
    if(has(/isometric|hold/i))return'niso';
    if(has(/extension/i))return'next';
    return'nflex';
  }
  if(m==='abs'){
    if(has(/leg raise|knee raise|reverse crunch|toes to bar|flutter|scissors|jack knife/i))return'hipflex';
    if(has(/crunch|sit ?up|v up|hollow rock/i))return'trunk';
    return null;
  }
  return null;
}
/* Where the joint sits while the target works, where a trial says it matters:
   the triceps overhead (Maeo 2023, S20's len 2) and the hamstrings seated (Maeo
   2021). A preference inside the same pattern, scored, never a filter. */
function exPos(e){
  if(!e||!e.pri||!e.pri.length)return null;
  const n=String(e.name||''), m=e.pri[0];
  if(m==='triceps'&&e.t==='isolation')return/overhead|french/i.test(n)?'oh':'side';
  if(m==='hams'&&/leg curl/i.test(n))return/seated/i.test(n)?'seated':'knee';
  return null;
}
/* A held position is not a set of reps (audit 2 X2): Leg Extension 3 × 10-15
   became Wall Sit 3 × 10-15, Hanging Leg Raise became Plank. RP counts sets taken
   close to failure in a rep range; a hold has no reps for the progression to read.
   So a stand-in is counted the same way as the original: reps for reps, time for
   time (draft.js already leaves holds out of a new draft). */
const swapKind=e=>{const k=exTrack(e);return k==='time'?'time':(k==='dist'||k==='dur')?k:'reps'};

/* The place a movement is done at. A Smith machine and a cable stack are one
   piece of kit each, so a taken one takes every movement on it. A machine is
   one station per movement family (the leg press is not the lat pulldown).
   Free weights are not a station: a taken dumbbell rack is not a thing.
   Everything else asks the station list of T44 (stations.js). */
function swapStation(e){
  if(!e)return null;
  /* A Smith machine and a cable stack stay one piece of kit each: the gym's columns and the crossover are the one
     taken area to the person at the door, whatever the finer station list says. */
  if(e.eq==='smith'||e.eq==='cable')return e.eq;
  /* With the stations (T44): the thing somebody can be standing at is the first need that is not loose weight —
     a rack, a bench, a machine, a cable column. Loose weight is not "busy" as a station; a movement that needs
     only that falls through to the older rule below, which knows the classes. */
  const need=stationNeed(e).map(id=>STATIONS.find(x=>x.id===id)).filter(x=>x&&x.group!=='free'&&x.group!=='small'&&x.group!=='cardio');
  /* one leg-curl station in the list, but a seated and a lying curl are two machines in most gyms (audit 2 X16) */
  if(need.length)return need[0].id==='legcurl'?'legcurl:'+(exPos(e)||'knee'):need[0].id;
  if(e.eq==='smith'||e.eq==='cable')return e.eq;
  if(e.eq==='machine')return'machine:'+(e.g||swapBase(e));
  return null;
}
/* How many workouts a movement has been done in: what "I track my strength
   on it" and "I do not feel it" both rest on. */
const SWAP_TRACKED=3;
const swapSeen=exId=>(typeof exUsage==='function'?exUsage():{})[exId]||0;

function swapCandidates(exId,o){
  o=o||{};
  const e=exById(exId); if(!e||!e.pri||!e.pri.length)return[];
  const taken=o.taken||[], use=typeof exUsage==='function'?exUsage():{};
  const station=o.busy?swapStation(e):null, tracked=swapSeen(exId)>=SWAP_TRACKED;
  const pri=e.pri.slice().sort().join('|'), main=e.pri[0], pat=exPat(e), pos=exPos(e);
  const blocked=id=>typeof exBlocked==='function'&&!!exBlocked(id);
  const cat=allEx(), order={}; cat.forEach((x,i)=>{order[x.id]=i});
  const pool=cat.filter(x=>
    x.id!==exId && x.pri && x.pri.length && x.t===e.t && swapKind(x)===swapKind(e) &&
    taken.indexOf(x.id)<0 && !blocked(x.id) &&
    !(swapBase(x)===swapBase(e)&&x.eq===e.eq) &&
    !(station&&swapStation(x)===station));
  const rank=x=>{
    /* the same muscles in another pattern (a pulldown for a row) is a change, said as one */
    const tier=x.pri.slice().sort().join('|')===pri&&exPat(x)===pat?0:(x.pri.indexOf(main)>=0?1:2);
    const why=[tier===0?'same':'part'];
    if(e.g&&x.g===e.g)why.push('family');
    if(e.len&&x.len)why.push('len');
    if(x.eq!==e.eq)why.push('eq');
    if(x.eq!==e.eq&&tracked)why.push('strength');
    if((use[x.id]||0)>0)why.push('known');
    /* The same helpers too: a hack squat shares the leg press's glutes, a
       lunge brings hamstrings and balance the leg press never asked for.
       Different equipment is said, not scored — the machine that is taken
       is this one, and another machine is as good a stand-in as a bar. */
    const es=e.sec||[], xs=x.sec||[], union=es.concat(xs.filter(k=>es.indexOf(k)<0));
    const shared=union.length?xs.filter(k=>es.indexOf(k)>=0).length/union.length:1;
    /* The slot's rep window: a stand-in that cannot be done in those reps
       goes below one that can, inside its tier. */
    let fit=1;
    if(o.lo>0&&o.hi>0){const r=repRange(x);if(r[0]>o.hi||r[1]<o.lo)fit=0}
    /* What is known counts, but below what is the same (audit 2 X6: usage alone put five arm-at-side
       extensions ahead of the overhead ones for the overhead cable extension). A light drill with no
       load to progress (Svend Press, Around the World) goes last (X17). */
    const score=(e.g&&x.g===e.g?2:0)+(e.len&&x.len?2:0)+(pos&&exPos(x)===pos?3:0)+2*shared+
      Math.min(SWAP_KNOWN_MAX,(use[x.id]||0)/4)-(x.weak&&!e.weak?5:0);
    return{id:x.id,tier,fit,score,why,n:use[x.id]||0};
  };
  const all=pool.map(rank).filter(c=>c.tier<2)
    /* A tie goes to the catalogue's order: the staple movements come first
       there, the rarer variants after. */
    
    .sort((a,b)=>a.tier-b.tier||b.fit-a.fit||b.score-a.score||b.n-a.n||order[a.id]-order[b.id]);
  const t0=all.filter(c=>c.tier===0);
  let out=t0.length>=3?t0:all;
  /* A beginner on a machine: another machine first. The movement stays
     steady, and a barbell is a lot to learn in the middle of a workout. */
  if(o.level==='new'&&e.eq==='machine'){
    const m=out.filter(c=>exById(c.id).eq==='machine');
    out=m.concat(out.filter(c=>exById(c.id).eq!=='machine'));
  }
  return out.slice(0,o.max||SWAP_POOL).map(c=>({id:c.id,why:c.why}));
}

/* ---------- when nothing fits exactly ----------
   The same main muscle with a different movement, said with what changes:
   `helpers` — a muscle the original also worked gets no sets from this one;
   `type` — compound for isolation or the other way round. Never a blocked
   movement, never one already in the workout. */
function swapNear(exId,o){
  o=o||{};
  const e=exById(exId); if(!e||!e.pri||!e.pri.length)return[];
  const taken=o.taken||[], main=e.pri[0], station=o.busy?swapStation(e):null;
  const es=e.sec||[], cat=allEx(), order={}; cat.forEach((x,i)=>{order[x.id]=i});
  const rows=cat.filter(x=>x.id!==exId&&x.pri&&x.pri.indexOf(main)>=0&&taken.indexOf(x.id)<0&&swapKind(x)===swapKind(e)&&
    !(typeof exBlocked==='function'&&exBlocked(x.id))&&!(station&&swapStation(x)===station)).map(x=>{
    const have=(x.pri||[]).concat(x.sec||[]);
    const lost=es.some(k=>have.indexOf(k)<0);
    const changes=[]; if(lost)changes.push('helpers'); if(x.t!==e.t)changes.push('type');
    return{id:x.id,changes:changes,rank:changes.length*10+(x.t!==e.t?1:0)};
  });
  return rows.sort((a,b)=>a.rank-b.rank||order[a.id]-order[b.id]).slice(0,o.max||3).map(r=>({id:r.id,changes:r.changes}));
}
/* What the swap sheet shows: the exact stand-ins, or — only when there are
   none — the nearest, with what changes. Both empty is said as it is. */
function swapPlan(exId,o){
  const exact=swapCandidates(exId,o);
  return{exact:exact,near:exact.length?[]:swapNear(exId,o)};
}

/* ---------- the reason, asked first ----------
   wrong   "logged the wrong exercise" (Ivan, 15 Dec): a correction, not a
           swap. Every set moves to the movement it was really done on, done
           sets as logged; it counts toward no swap statistics and blocks
           nothing (swapHow, draftSwap 'wrong');
   later   this workout only, the movement goes to the end, volume unchanged;
   busy    this workout only, the whole station is out of the list;
   gone    not in this gym: blocked for good, replaced in every day, Undo;
   hurts   the existing injury path (exHurts);
   nofeel  "I do not feel the muscle" — only after three workouts with the
           movement, earlier it is getting used to it, not a reason;
   plain   no reason: offered from the next block, allowed now. */
function swapReasons(exId){
  const r=['wrong','later','busy','gone','hurts'];
  if(swapSeen(exId)>=SWAP_TRACKED)r.push('nofeel');
  r.push('plain');
  return r;
}

/* How the swap is done, decided by the reason — there is no second question
   (дозвіл Івана, 15 Dec: «Навіщо мені 2 варіанти?» — the two-option sheet
   went). "Wrong exercise" moves everything in place; any other reason, with
   sets already done, keeps them under the movement they were done on and puts
   the new one right after it; with nothing done the swap is in place. */
function swapHow(en,why){
  if(why==='wrong')return'wrong';
  return en&&en.sets&&en.sets.some(s=>s.done)?'keep':'all';
}

/* The body region "it hurts" files a movement under: the first region whose
   muscles it works directly, then the first it only touches. The catalogue
   knows muscles, not joints (avoid.js says so), so this is a filing place,
   and the one movement is what gets blocked. */
function swapArea(exId){
  const e=exById(exId); if(!e)return'back';
  const ks=Object.keys(INJURY_AREAS), pri=e.pri||[], sec=e.sec||[];
  return ks.find(k=>pri.some(m=>INJURY_AREAS[k].pri.indexOf(m)>=0))||
    ks.find(k=>pri.concat(sec).some(m=>INJURY_AREAS[k].near.indexOf(m)>=0))||'back';
}

/* Move entry `ei` to the end of the workout. Nothing about it changes. */
function draftLater(d,ei){
  const en=d&&d.entries&&d.entries[ei];
  if(!en||ei>=d.entries.length-1||en.ss||en.sets.some(s=>s.done))return -1;
  d.entries.splice(ei,1);d.entries.push(en);
  return d.entries.length-1;
}

/* "Not in the gym": the movement is blocked from now on (profile.gym.no, a
   list of ticks the sync already carries), and every slot of the block that
   held it gets `to` instead. Returns what Undo needs. `to` may be null when
   nothing fits: the slot then stays with its problem showing. */
function swapGone(m,from,to){
  const g=gymEdit(), added=g.no.indexOf(from)<0;
  if(added)g.no.push(from);
  const was=[];
  if(m&&m.days&&to&&exById(to))m.days.forEach((d,di)=>(d.slots||[]).forEach((sl,si)=>{
    if(sl.exId!==from)return;
    was.push({di:di,si:si,exId:sl.exId,repLow:sl.repLow,repHigh:sl.repHigh,startW:sl.startW||0,tech:sl.tech});
    planSwapSlot(m,di,si,to);
  }));
  save();
  return{from:from,added:added,was:was};
}
const SWAP_REF='droildvelvravep2q';
function swapGoneUndo(m,rec){
  if(!rec)return;
  const g=gymEdit();
  if(rec.added){const i=g.no.indexOf(rec.from);if(i>=0)g.no.splice(i,1)}
  rec.was.forEach(w=>{
    const sl=m&&m.days&&m.days[w.di]&&m.days[w.di].slots[w.si]; if(!sl)return;
    sl.exId=w.exId;sl.repLow=w.repLow;sl.repHigh=w.repHigh;
    if(w.startW>0)sl.startW=w.startW;     /* the swap wrote 0 (planSwapSlot) */
    if(w.tech)sl.tech=w.tech;             /* and null (finisherSwapped) */
  });
  save();
}

/* ---------- the same swap three times ----------
   profile.swapRun[from] = {to, n, ask, at}: how many times in a row the slot
   that planned `from` was filled with `to`. A different stand-in starts the
   count again. `ask` is null until the lifter answers, then 'yes' or 'no' —
   stored as a value, stamped, so a refusal travels between devices like a
   yes does (syncMerge takes the newer answer whole). */
const SWAP_ASK_AT=3;
function swapRun(from){const r=ST.profile&&ST.profile.swapRun&&ST.profile.swapRun[from];return r||null}
function swapNote(from,to){
  if(!exById(from)||!exById(to)||from===to)return{ask:false};
  const p=ST.profile; if(!p.swapRun)p.swapRun={};
  const r=p.swapRun[from];
  if(r&&r.to===to){r.n++;r.at=stampAt()}
  else p.swapRun[from]={to:to,n:1,ask:null,at:stampAt()};
  save();
  const x=p.swapRun[from];
  return{ask:x.n>=SWAP_ASK_AT&&x.ask===null,to:to};
}
function swapAnswer(from,yes){
  const r=swapRun(from); if(!r)return;
  r.ask=yes?'yes':'no';r.at=stampAt();save();
}
/* The movement that stands in for `from` in every plan, or null. */
function swapPermanent(from){
  const r=swapRun(from);
  return r&&r.ask==='yes'&&exById(r.to)&&!(typeof exBlocked==='function'&&exBlocked(r.to))?r.to:null;
}

/* The reasons' keys, in the order of SWAP_WHY. */
function swapWhyKeys(codes){
  return SWAP_WHY.filter(k=>(codes||[]).indexOf(k)>=0).map(k=>SWAP_WHY_KEY[k]);
}

/* Put `id` in place of entry `ei` of the draft. Returns the index of the
   entry that now holds the new movement, or -1 when nothing was done.

   A swap is in place (Ivan, 7 Dec: "it makes a new one and leaves the old
   one"): same place, same sets, those already done stay done as typed.
   how === 'keep' — any reason but "wrong exercise", when sets are done
   (swapHow) — leaves the done sets under the old movement and puts the new
   one right after it with the sets still to do.
   how === 'wrong' — a correction: in place like 'all', but it is not a
   swap, so it adds no "instead of …" mark. A mark left by an earlier real
   swap of this slot stays (the plan still had that movement); correcting
   to the planned movement itself clears it. */
function draftSwap(d,ei,id,how){
  const en=d&&d.entries&&d.entries[ei];
  if(!en||!exById(id)||en.exId===id)return -1;
  if(en.pain)painLift(en);                     // an empty place: its sets go to what is put there
  const own=bodyBlocked(id)?1:null;            // marked, and chosen by the person all the same
  const m=ST.mesos.find(x=>x.id===d.mesoId);
  const lo=en.tgt&&en.tgt.lo, hi=en.tgt&&en.tgt.hi, rr=entryRange(en);   // a range nobody set is not stored; the logic reads it
  const sg=suggestLoad(id,m,d.week,{dayIdx:d.dayIdx,lo:rr[0],hi:rr[1],rec:en.rec});
  const tgt={w:sg?sg.w:null,reps:sg?sg.reps:null,
    rir:(m&&!en.rec&&!d.easy&&!isDeload(m,d.week))?targetRIR(m,d.week,id):(en.tgt?en.tgt.rir:null),
    lo:lo||null,hi:hi||null};
  if(en.tgt&&en.tgt.free===true)tgt.free=true;   // still nobody's target: the new movement gets none either
  if(en.tgt&&en.tgt.sec!=null)tgt.sec=en.tgt.sec;
  const done=en.sets.filter(s=>s.done), left=en.sets.filter(s=>!s.done);
  const fresh=s=>Object.assign({},s,{w:sg?sg.w:'',done:false,as:{w:!!(sg&&sg.w>0),reps:false}});
  /* A correction ("logged the wrong exercise", Ivan, 15 Dec: «А тут то, що я
     заповнюю, воно просто стирає»): the sets were done on the new movement all
     along, so a weight the lifter typed but has not ticked yet stays. Typed
     means there is a weight and the logger did not fill it in itself (s.as.w,
     screen-train.js setSug); an empty or suggested one takes the new
     movement's suggestion. A real substitution ('keep') does not carry load:
     a different movement, a different history. */
  const typedW=s=>s.w!==''&&s.w!=null&&s.w!==0&&!(s.as&&s.as.w===true);
  const corrected=s=>typedW(s)?Object.assign({},s,{done:false,as:{w:false,reps:false}}):fresh(s);
  if(done.length&&how==='keep'){
    /* Sets already done stay where they were done. The rest go on. */
    if(!left.length)left.push(Object.assign({},en.sets[en.sets.length-1]));
    en.sets=done;
    const nx={exId:id,src:null,was:en.exId,sets:left.map(fresh),...exNoteStart(id,''),rest:en.rest,
      hint:sg?sg.why:null,ss:en.ss||null,tgt:tgt};
    if(en.rec)nx.rec=en.rec;
    if(own)nx.own=1;
    d.entries.splice(ei+1,0,nx);
    return ei+1;
  }
  /* Swapping back to the movement that was replaced is no swap at all.
     Written as a value, never deleted: a missing field cannot travel. */
  if(how==='wrong')en.was=en.was&&en.was!==id?en.was:null;
  else{const orig=en.was||en.exId; en.was=orig===id?null:orig}
  exNoteSwap(en,id,how==='wrong');
  if(own||en.own)en.own=own;
  en.exId=id; en.hint=sg?sg.why:null; en.tgt=tgt; en.tgtPlan=null;
  /* the plan's finisher: back with the plan's own movement, gone on a multi-joint one (session.js) */
  const sl=en.src!=null&&m&&m.days&&m.days[d.dayIdx]&&m.days[d.dayIdx].slots[en.src];
  if(sl&&sl.exId===id){const k=slotFinisher(m,d.week,sl,en.rec);if(k||en.mini)en.mini=k}
  else if(en.mini&&!finisherFits(en.mini,id))en.mini=null;
  en.sets=en.sets.map(s=>s.done?s:corrected(s));
  return ei;
}

/* ---------- a joint that hurt (asked after Save on the finish screen) ----------
   sess.jp = {exId: 0 no · 1 a bit · 2 it hurt}: asked per movement, because the
   catalogue knows muscles, not joints (avoid.js), so the movement is the
   precise thing to work around. A missing answer is "not asked", never "no".
   After saving, a movement that hurt — or hurt a bit twice in a row — is
   offered a stand-in for the next session: the rules' first candidate. Either
   answer is the lifter's; "keep" is a decision stamped in learn.dec, so it
   travels to the other device and the offer is not repeated for the same run.
   Two in a row: our convention, D. */
// @source S201
const JP_SWAP_RUN=2;
/* How many sessions in a row, this one included, `exId` hurt at least a bit,
   counting only sessions after `since` (ms). */
function jpRun(sess,exId,since){
  const t0=sessMs(sess);
  const older=(ST.sessions||[]).filter(s=>s&&s.id!==sess.id&&sessMs(s)<t0&&(s.entries||[]).some(en=>en.exId===exId&&workSets(en).length))
    .sort((a,b)=>sessMs(b)-sessMs(a));
  let n=1;
  for(const s of older){if(sessMs(s)<=since||!(s.jp&&s.jp[exId]>=1))break;n++}
  return n;
}
/* The offers to make after saving `sess`: [{exId, lvl, n, to, why}]. */
function jpOffers(sess){
  const jp=sess&&sess.jp||{}, out=[], taken=(sess&&sess.entries||[]).map(en=>en.exId);
  Object.keys(jp).forEach(exId=>{
    const lvl=jp[exId]; if(!(lvl>=1)||!exById(exId))return;
    const dec=(typeof learnRead==='function'?learnRead().dec:{})['jp:'+exId], since=dec&&dec.choice==='keep'?+dec.at||0:0;
    if(sessMs(sess)<=since)return;
    const n=jpRun(sess,exId,since);
    if(lvl<2&&n<JP_SWAP_RUN)return;
    const area=jpArea(sess,exId);
    const c=jpPick(swapCandidates(exId,{taken:taken,max:JP_LOOK}),exId,area); if(!c)return;
    out.push({exId:exId,lvl:lvl,n:n,to:c.id,why:c.why,area:area});
  });
  return out;
}
/* The joint named under "It hurt" (sess.jpj), when it is one the catalogue
   can steer around: INJURY_AREAS says which muscles load it. */
const JP_JOINTS=['shoulder','elbow','wrist','back','hip','knee'];
const JP_LOOK=8;   // @source S201 — stand-ins weighed for one that spares the joint: the rules' order is kept among them
function jpArea(sess,exId){
  const a=sess&&sess.jpj&&sess.jpj[exId];
  return a&&JP_JOINTS.indexOf(a)>=0&&INJURY_AREAS[a]?a:null;
}
/* Among the rules' stand-ins (best first), the first that loads the named
   joint through fewer muscles than the movement it replaces does — elbow pain
   on a bench press: a fly (no triceps) before a dumbbell press. The muscles
   the movement is FOR are not counted: a stand-in must train them. With no
   joint named, or none that spares it, the rules' first. */
function jpPick(cands,exId,area){
  if(!cands.length)return null;
  const A=area&&INJURY_AREAS[area], e=exById(exId); if(!A||!e)return cands[0];
  const load=x=>{const ex=exById(x.id||x)||{};return((ex.pri||[]).concat(ex.sec||[])).filter(k=>A.pri.indexOf(k)>=0&&(e.pri||[]).indexOf(k)<0).length};
  const base=load(exId), best=cands.reduce((b,c)=>load(c)<load(b)?c:b,cands[0]);
  return load(best)<base?best:cands[0];
}
/* "Keep it": the answer, stamped. */
function jpKeep(exId){
  learnState().dec['jp:'+exId]={choice:'keep',at:Date.now()};
  return save();
}
/* "Replace": every slot of the plan that holds `from` gets `to`, as the swap
   screen's "not in this gym" does. Returns what an undo needs. */
function jpSwapPlan(m,from,to){
  const was=[];
  if(m&&m.days&&exById(to))m.days.forEach((d,di)=>(d.slots||[]).forEach((sl,si)=>{
    if(sl.exId!==from)return;
    was.push({di:di,si:si,exId:sl.exId,repLow:sl.repLow,repHigh:sl.repHigh,tech:sl.tech});
    planSwapSlot(m,di,si,to);
  }));
  return was;
}
function jpSwapUndo(m,was){
  (was||[]).forEach(w=>{
    const sl=m&&m.days&&m.days[w.di]&&m.days[w.di].slots[w.si]; if(!sl)return;
    sl.exId=w.exId;sl.repLow=w.repLow;sl.repHigh=w.repHigh;
    if(w.tech)sl.tech=w.tech;
  });
  save();
}
