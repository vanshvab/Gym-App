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
     the history shows "instead of …". If sets were already done, they stay
     with the movement they were done on and the rest move to a new entry
     right after it — a set done on the bench press is a bench press set.

   An AI may reorder the candidates and word a reason (data/ai-coach.js);
   it chooses only among these, by id.                                     */

const SWAP_SHOW=5, SWAP_POOL=8;
/* The reason codes, in the order they are said. */
const SWAP_WHY=['same','part','family','len','eq','known'];
/* Each reason's words, by key (data/strings/ai.js): the screen says them in
   the reader's language. */
const SWAP_WHY_KEY={same:'swap.whySame',part:'swap.whyPart',family:'swap.whyFamily',len:'swap.whyLen',eq:'swap.whyEq',known:'swap.whyKnown'};
const swapBase=x=>x&&(x.varOf||x.id);

function swapCandidates(exId,o){
  o=o||{};
  const e=exById(exId); if(!e||!e.pri||!e.pri.length)return[];
  const taken=o.taken||[], use=typeof exUsage==='function'?exUsage():{};
  const pri=e.pri.slice().sort().join('|'), main=e.pri[0];
  const blocked=id=>typeof exBlocked==='function'&&!!exBlocked(id);
  const cat=allEx(), order={}; cat.forEach((x,i)=>{order[x.id]=i});
  const pool=cat.filter(x=>
    x.id!==exId && x.pri && x.pri.length && x.t===e.t &&
    taken.indexOf(x.id)<0 && !blocked(x.id) &&
    !(swapBase(x)===swapBase(e)&&x.eq===e.eq));
  const rank=x=>{
    const tier=x.pri.slice().sort().join('|')===pri?0:(x.pri.indexOf(main)>=0?1:2);
    const why=[tier===0?'same':'part'];
    if(e.g&&x.g===e.g)why.push('family');
    if(e.len&&x.len)why.push('len');
    if(x.eq!==e.eq)why.push('eq');
    if((use[x.id]||0)>0)why.push('known');
    /* The same helpers too: a hack squat shares the leg press's glutes, a
       lunge brings hamstrings and balance the leg press never asked for.
       Different equipment is said, not scored — the machine that is taken
       is this one, and another machine is as good a stand-in as a bar. */
    const es=e.sec||[], xs=x.sec||[], union=es.concat(xs.filter(k=>es.indexOf(k)<0));
    const shared=union.length?xs.filter(k=>es.indexOf(k)>=0).length/union.length:1;
    const score=(e.g&&x.g===e.g?2:0)+(e.len&&x.len?2:0)+2*shared+Math.min(3,(use[x.id]||0)/4);
    return{id:x.id,tier,score,why,n:use[x.id]||0};
  };
  const all=pool.map(rank).filter(c=>c.tier<2)
    /* A tie goes to the catalogue's order: the staple movements come first
       there, the rarer variants after. */
    .sort((a,b)=>a.tier-b.tier||b.score-a.score||b.n-a.n||order[a.id]-order[b.id]);
  const t0=all.filter(c=>c.tier===0);
  const out=t0.length>=3?t0:all;
  return out.slice(0,o.max||SWAP_POOL).map(c=>({id:c.id,why:c.why}));
}

/* The reasons' keys, in the order of SWAP_WHY. */
function swapWhyKeys(codes){
  return SWAP_WHY.filter(k=>(codes||[]).indexOf(k)>=0).map(k=>SWAP_WHY_KEY[k]);
}

/* Put `id` in place of entry `ei` of the draft. Returns the index of the
   entry that now holds the new movement, or -1 when nothing was done.

   A swap is in place (Ivan, 7 Dec: "it makes a new one and leaves the old
   one"): same place, same sets, those already done stay done as typed.
   how === 'keep' — chosen by the lifter when sets are done — leaves the done
   sets under the old movement and puts the new one right after it with the
   sets still to do. */
function draftSwap(d,ei,id,how){
  const en=d&&d.entries&&d.entries[ei];
  if(!en||!exById(id)||en.exId===id)return -1;
  const m=ST.mesos.find(x=>x.id===d.mesoId);
  const lo=en.tgt&&en.tgt.lo, hi=en.tgt&&en.tgt.hi;
  const sg=suggestLoad(id,m,d.week,{dayIdx:d.dayIdx,lo,hi,rec:en.rec});
  const tgt={w:sg?sg.w:null,reps:sg?sg.reps:null,
    rir:(m&&!en.rec&&!isDeload(m,d.week))?targetRIR(m,d.week,id):(en.tgt?en.tgt.rir:null),
    lo:lo||null,hi:hi||null};
  if(en.tgt&&en.tgt.sec!=null)tgt.sec=en.tgt.sec;
  const done=en.sets.filter(s=>s.done), left=en.sets.filter(s=>!s.done);
  const fresh=s=>Object.assign({},s,{w:sg?sg.w:'',done:false,as:{w:!!(sg&&sg.w>0),reps:false}});
  if(done.length&&how==='keep'){
    /* Sets already done stay where they were done. The rest go on. */
    if(!left.length)left.push(Object.assign({},en.sets[en.sets.length-1]));
    en.sets=done;
    const nx={exId:id,src:null,was:en.exId,sets:left.map(fresh),note:'',rest:en.rest,
      hint:sg?sg.why:null,ss:en.ss||null,tgt:tgt};
    if(en.rec)nx.rec=en.rec;
    d.entries.splice(ei+1,0,nx);
    return ei+1;
  }
  /* Swapping back to the movement that was replaced is no swap at all.
     Written as a value, never deleted: a missing field cannot travel. */
  const orig=en.was||en.exId;
  en.was=orig===id?null:orig;
  en.exId=id; en.hint=sg?sg.why:null; en.tgt=tgt;
  en.sets=en.sets.map(s=>s.done?s:fresh(s));
  return ei;
}
