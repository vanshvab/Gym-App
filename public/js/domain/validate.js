/* OVERHUMAN — strange data
   Reads a set as it is typed and says when it does not make sense. Never
   refuses: a strange number can be true. Returns a verdict; the UI draws it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- where the limits come from ----------
   Strange is personal. 60 kg for 20 is a warm-up for one lifter and a record
   for another, so the limits are read from this lifter's own log of this one
   movement: the best set, the usual load, the reps actually done, the steps
   the load has moved in. Nothing is compared with a table of "normal" lifts.

   Until there is enough of that log — ODD_SESSIONS sessions and ODD_SETS
   working sets — the only limits are coarse ones that hold for anybody, and
   the verdict says so (`thin`) instead of pretending to know the lifter.

   The coarse limits, and why each is safe to call strange:
     reps   more than 50 under load. RP's lightest zone ends at 30; past 50 the
            load is too light for the set to be what the log says it is.
            Without load (push-ups, leg raises) the line is 150.
     load   by equipment, set above what the strongest people move that way:
            the heaviest barbell lifts on record are near 500 kg; the heaviest
            dumbbells made are around 110-120 kg a hand; plate-loaded machines
            and leg presses do go past 500, so their line is 700.
     plates no bar, stack or dumbbell moves in steps finer than 0.25 kg.       */
const ODD_SESSIONS=3, ODD_SETS=6;
const ODD_REPS=50, ODD_REPS_BW=150;
const ODD_LOAD={barbell:500,dumbbell:120,machine:700,cable:300,plate:200,bodyweight:300,smith:500,kettlebell:120,band:100,other:700};
const ODD_JUMP=1.2;          // a set 20 % stronger than the best ever logged
const ODD_JUMP_KG=5;         // …and by at least this much, so 5 -> 6 kg dumbbells stay quiet

/* The coarse limits above, asked without any context.

   judgeSet() needs a lifter: their history, the set beside this one, the
   plan for it. A file has none of that — and because of it, a row typed by
   hand was questioned while the same row arriving as a CSV was swallowed
   whole. 99999 kg and 100000 reps both landed in the log with nothing said,
   became a permanent personal best, and were then read back by the engine
   as "performance" that moves real sets around.

   So the part of judgeSet that needs nobody is separated out. It answers
   only what holds for every human being:

     impossible  a negative load, a negative or absent rep count, or a
                 number that is not a number. Not strange — impossible.
     reps        past what anybody does in one set (50 under load, 150
                 without).
     load        past what the strongest people move with that equipment.

   It never judges the lifter, so it cannot be wrong about them. Anything
   subtler stays with judgeSet, where the context lives. */
function oddValue(w,reps,eq){
  const W=+w, R=+reps;
  if(!isFinite(W)||!isFinite(R)||W<0||R<0)return 'impossible';
  if(R>(W>0?ODD_REPS:ODD_REPS_BW))return 'reps';
  if(W>(ODD_LOAD[eq]||ODD_LOAD.other))return 'load';
  return '';
}
const ODD_WORD={impossible:'неможливе число',reps:'стільки повторів в одному сеті не роблять',
  load:'більше, ніж піднімають навіть на рекордах'};

const median=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const gcdInt=(a,b)=>{while(b){const t=a%b;a=b;b=t}return a};
/* A weight for a sentence: two decimals at most, written the language's way
   (87,5 / 87.5) once core/lang.js is loaded. */
/* A keyed sentence (core/lang.js); the key itself where lang.js is not loaded
   (a few domain tests boot without it). */
const oddT=(k,p)=>typeof t==='function'?t(k,p):k;
const kgStr=n=>{const x=Math.round(n*100)/100;return typeof fmtNum==='function'?fmtNum(x):String(x)};

/* What the log knows about one movement. `rows` are sessions:
     {date, easy, sets:[{w,reps,rir,fail}]}
   `easy` marks a deload week, a recovery session or a peak for a record — real sets, deliberately
   light (or, in a peak, deliberately few reps), so they count toward the best set and the plate step but not toward
   "the usual load" or "the fewest reps". */
function profileOf(rows,exId){
  const all=[].concat.apply([],rows.map(r=>r.sets));
  /* Estimated 1RM is compared against an incoming set to catch a number that
     cannot be true. On a movement that lifts the lifter, the belt alone is not
     the strength: a 10 kg pull-up against a 15 kg one looks like a fifty per
     cent jump and would be flagged, when it is five. load.js supplies the real
     load; `l` is carried on each set so the comparison downstream can use the
     same scale. */
  rows.forEach(r=>r.sets.forEach(x=>{x.l=exId?loadOf(x,exId,r.date):(x.w||0)}));
  const normal=rows.filter(r=>!r.easy);
  const recent=normal.slice().sort((a,b)=>a.date<b.date?1:-1).slice(0,5);
  const tops=recent.map(r=>Math.max.apply(null,r.sets.map(s=>s.w||0))).filter(w=>w>0);
  const nreps=[].concat.apply([],normal.map(r=>r.sets.map(s=>s.reps)));
  const ws=[];all.forEach(s=>{const c=Math.round((s.w||0)*100);if(c>0&&ws.indexOf(c)<0)ws.push(c)});
  return{
    sessions:rows.length,sets:all.length,
    thin:rows.length<ODD_SESSIONS||all.length<ODD_SETS,
    maxE1:all.reduce((a,s)=>Math.max(a,e1rm(s.l||0,s.reps,setRIR(s)||0)),0),
    exId:exId||null,
    maxW:all.reduce((a,s)=>Math.max(a,s.w||0),0),
    typW:median(tops),
    /* The top load of the most recent normal session — what the logger shows
       as "last time". A set near it is not "half the usual" whatever older
       sessions say (Ivan, 7 Dec: 30 kg flagged against "about 80" with 25 and
       30 right there in the Previous column). */
    lastTop:tops.length?tops[0]:0,
    repMin:nreps.length?Math.min.apply(null,nreps):0,
    repMax:all.reduce((a,s)=>Math.max(a,s.reps||0),0),
    /* The step the load has actually moved in: the largest weight every load
       ever logged is a multiple of. Three different loads before it is
       trusted — two points fit any step. */
    step:ws.length>=3?ws.reduce(gcdInt)/100:null,
    /* every load logged, in hundredths of a kg (oddStep) */
    loads:ws
  };
}
/* The same, read from the store. A set that was flagged and never confirmed
   is not evidence of what is normal, so it is left out — unless the lifter
   has since said "it is correct" about that very number on this movement
   (oddKept below): then it is evidence like any other set. */
function exProfile(exId,beforeId){
  const rows=[];
  ST.sessions.forEach(s=>{
    if(s.id===beforeId)return;
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    const dl=!!(mm&&isDeload(mm,s.week));
    (s.entries||[]).forEach(en=>{
      if(en.exId!==exId)return;
      const sets=(en.sets||[]).filter(x=>x&&x.odd?isWork(Object.assign({},x,{odd:null}))&&oddKept(en.exId,x):isWork(x));
      if(sets.length)rows.push({date:s.date,easy:dl||!!en.rec||!!en.peak,sets});   // a peak's heavy doubles and singles (plan-peak.js) are not the usual either
    });
  });
  return profileOf(rows,exId);
}

/* A set's values as one string. "It is correct" is stored against it, so the
   confirmation lapses the moment a number changes. */
const setSig=s=>[s.w,s.reps,s.fail?'f':s.rir,s.warm?1:0].join('|');
const setFilled=s=>!!s&&s.reps!==''&&s.reps!=null&&s.w!==''&&s.w!=null&&!isNaN(s.reps)&&!isNaN(s.w);

/* ---------- the verdict ----------
   judgeSet(set, ctx) -> null when nothing is strange, otherwise
     { flags:[{code, field, msg, fix}], thin, sig }
   field  'w' | 'reps' | 'rir' — the box to highlight
   msg    one short sentence, in Ukrainian; the UI translates it
   fix    'swap' | 'warm' when one tap can put it right
   hard   true on a flag no answer silences beyond its row (see oddConfirm)
   The first flag is the headline: the most likely explanation comes first,
   and a transposition silences the flags it would otherwise set off.

   ctx = { p:      profileOf(...) for this movement,
           others: the other sets of this movement today, each with its index i,
           i:      this set's index,
           eq:     equipment, for the coarse load limit,
           easy:   deload or recovery session — light on purpose,
           step:   the plate step the lifter has vouched for (oddStep), if any,
           tgt:    {w, lo, hi} the plan's target, when there is one }         */
function judgeSet(s,ctx){
  if(!setFilled(s))return null;
  ctx=ctx||{};
  const p=ctx.p||profileOf([]), thin=p.thin, tgt=ctx.tgt||{};
  const w=+s.w, reps=+s.reps, rir=setRIR(s), flags=[];
  const add=(code,field,msg,fix,hard)=>{const f={code,field,msg,fix:fix||null};if(hard)f.hard=true;flags.push(f)};
  /* The other sets this one is measured against. One that is itself past what
     anybody lifts or does (oddValue: a mistyped 2058 kg, 8 kg x 205) is already
     flagged on its own row and says nothing about the rest: Ivan, 20 Dec, 205,
     205, 2058 kg on a Light day, and 205 was called odd against "around
     1,131.5 kg" under both correct sets — «Якийсь спам помилками, замість
     однієї. Проблема лише з одним полем.» */
  const peers=(ctx.others||[]).filter(o=>!o.warm&&setFilled(o)&&+o.reps>0&&!oddValue(o.w,o.reps,ctx.eq));
  const peerW=median(peers.map(o=>+o.w).filter(x=>x>0));

  /* 1. Weight and reps in each other's boxes — the commonest slip there is.
     It is called only when the numbers read much better the other way round:
     the reps typed sit on the load expected here, and the load typed is a
     believable rep count. */
  const ref=(tgt.w>0?tgt.w:0)||p.typW||peerW;
  const repTop=Math.max(30,(p.repMax||0)*1.5,(tgt.hi||0)*1.5);
  const asReps=x=>Number.isInteger(x)&&x>=1&&x<=repTop;
  let swapped=false;
  if(w>0&&reps>0&&w!==reps){
    if(ref>0){
      const fits=(load,r)=>load>=ref*0.5&&load<=ref*1.5&&asReps(r);
      if(!fits(w,reps)&&reps>=ref*0.75&&reps<=ref*1.25&&asReps(w)){
        swapped=true;
        add('swap','reps','Схоже, вагу й повтори переставлено місцями: мало бути '+kgStr(reps)+' кг × '+w+'?','swap',true);
      }
    } else if(reps>=40&&reps>w&&asReps(w)){
      swapped=true;
      add('swap','reps','Можливо, вагу й повтори переставлено місцями: '+kgStr(reps)+' кг × '+w+'?','swap',true);
    }
  }

  /* 2. Reps nobody does, then reps this lifter has never been near. */
  if(!swapped){
    if(reps>(w>0?ODD_REPS:ODD_REPS_BW))
      add('reps_hi','reps',reps+' повт. в одному сеті — стільки '+(w>0?'з вагою ':'')+'не роблять. Перевір число.',null,true);
    else if(!thin&&reps>Math.max(p.repMax*1.5,p.repMax+8))
      add('reps_hi','reps',reps+' повт. в одному сеті — досі в цій вправі найбільше було '+p.repMax+'.');
    else if(thin&&tgt.hi&&reps>Math.max(tgt.hi*2,tgt.hi+10))
      add('reps_hi','reps',reps+' повт. — план на цей сет '+(tgt.lo||1)+'–'+tgt.hi+'.');
  }

  /* 3. A load past what the equipment allows; then a set far stronger than
     the best this lifter has logged. Strength is compared as estimated 1RM
     taken at zero reserve, so more weight for fewer reps is not a "jump". */
  const cap=ODD_LOAD[ctx.eq]||ODD_LOAD.other;
  let jumped=false;
  if(w>cap){jumped=true;add('load_hi','w',kgStr(w)+' кг — більше, ніж піднімають у такому русі навіть на рекордах. Перевір число.',null,true)}
  else if(!swapped&&!thin&&w>0&&p.maxE1>0&&!flags.length){
    const e=e1rm(p.exId?loadOf({w:w},p.exId,ctx.date):w,reps,0);
    if(e>p.maxE1*ODD_JUMP&&e-p.maxE1>=ODD_JUMP_KG){
      jumped=true;
      add('jump',w>p.maxW?'w':'reps','Це сильніше за твій найкращий сет у цій вправі на '+Math.round((e/p.maxE1-1)*100)+' % — так за одне тренування не додають.');
    }
  }

  if(!s.warm&&!swapped){
    /* 4. Against the other sets of this movement today. A set is the odd one
       out only when most of the others disagree with it: with 205, 205 and a
       mistyped 20, the first 205 has one set beside it and one against it,
       so it is not the one to question — the 20 is. */
    const offW=o=>w>+o.w*1.5||w<+o.w*0.5, wPeers=peers.filter(o=>+o.w>0);
    const outvoted=wPeers.filter(offW).length*2>wPeers.length;
    if(peerW>0&&w>0&&!jumped&&outvoted&&(w>peerW*1.5||w<peerW*0.5))
      add('today_w','w','Решта сетів сьогодні — близько '+kgStr(peerW)+' кг, а тут '+kgStr(w)+'.',w<peerW*0.5?'warm':null);
    /* More reps than an earlier set at the same load had in it at all: fatigue
       takes reps away between sets, it does not hand them out. An earlier set
       with no RIR is given two in reserve. */
    const before=peers.filter(o=>o.i<ctx.i&&o.done&&w>0&&Math.abs(+o.w-w)<=w*0.025);
    const prev=before.length?before[before.length-1]:null;
    let repFlag=false;
    if(prev){
      const pr=setRIR(prev), ceil=+prev.reps+(pr==null?2:pr);
      if(reps>ceil+2&&!flags.some(f=>f.field==='reps')){
        repFlag=true;
        add('today_reps','reps','На попередньому сеті з цією вагою було '+prev.reps+' повт. — після втоми '+reps+' виглядає дивно.');
      }
      /* 8a. The reps are believable but the reserve claimed is not. */
      if(!repFlag&&rir!=null&&pr!=null&&reps+rir>ceil+2)
        add('rir','rir','RIR '+rir+' означає стелю '+(reps+rir)+' повт., а попередній сет із цією вагою показав '+ceil+'.');
    }

    if(!thin&&!ctx.easy){
      /* 5. Half the usual load and not marked as a warm-up. */
      if(p.typW>0&&w>0&&w<p.typW*0.5&&!(p.lastTop>0&&w>=p.lastTop*0.8)&&!flags.some(f=>f.code==='today_w'))
        add('light','w','Удвічі легше за твою звичну вагу в цій вправі (близько '+kgStr(p.typW)+' кг). Якщо це розминка — познач сет розминковим.','warm');
      /* 6. A third of the fewest reps ever done here, at a load that is not a
         heavy single. */
      if(p.repMin>=6&&reps*3<=p.repMin&&w<=(p.typW||w)*1.1)
        add('reps_lo','reps','Лише '+reps+' повт. — зазвичай у цій вправі не менше '+p.repMin+'.');
    }
    /* 8b. With the reserve claimed, the set would be a record by a margin the
       load and reps alone do not show. */
    if(!thin&&!jumped&&rir!=null&&rir>0&&w>0&&p.maxE1>0&&!flags.some(f=>f.code==='rir')){
      const e=e1rm(p.exId?loadOf({w:w},p.exId,ctx.date):w,reps,rir);
      if(e>p.maxE1*ODD_JUMP&&e-p.maxE1>=ODD_JUMP_KG)
        add('rir','rir','З RIR '+rir+' цей сет виходить на '+Math.round((e/p.maxE1-1)*100)+' % сильнішим за твій найкращий — запас, мабуть, був менший.');
    }
  }

  /* 7. A load the plates cannot make. Not asked of a number the app chose
     itself — a warm-up the ramp built (`gw`, warmup.js, rounded to this gym's
     plates) or the plan's own target — and a warm-up is not held to the step
     of the working sets: it is lighter, loaded with the small plates, and
     the profile above never learns from it (workSets leaves warm-ups out). */
  const appChose=(s.gw!=null&&+s.gw===w)||(!s.warm&&+tgt.w>0&&+tgt.w===w);
  if(w>0&&!swapped&&!appChose&&!flags.some(f=>f.field==='w')){
    const c=Math.round(w*100);
    const own=ctx.step>0?Math.round(ctx.step*100):0, st=own?ctx.step:p.step;   // the step the lifter vouched for wins
    if(st&&!s.warm&&c%Math.round(st*100)!==0)
      add('step','w',oddT('odd.stepOff',{w:kgStr(w),step:kgStr(st)}));
    else if(c%25!==0&&!(own&&c%own===0))
      add('step','w',oddT('odd.stepAny',{w:kgStr(w)}));
  }

  return flags.length?{flags,thin,sig:setSig(s)}:null;
}

/* ---------- "it is correct", remembered ----------
   Ivan, 15 Dec, an assisted pull-up at 27.3 kg × 15, three sets, and the same
   "ordinary plates cannot make 27.3 kg" under every one of them: «Не треба
   запитувати одне і теж кожного разу. Якщо людина увела що це правильно. Ти
   апка запам'ятовує і не питає більше в наступних сетах.» And a lifter's
   comment he forwarded the same day: «Раз підтвердила — не питай більше в
   цій вправі… Окей перевіряти актуальність через більші відрізки часу:
   кожен місяць наприклад».

   So "it is correct" answers the KIND of question (the flag's code) for the
   movement, not the one row: a plate-step doubt confirmed once is not raised
   on this movement again, at any load, in this workout or the next ones. It
   is a decision the person made: kept in ST.oddOk under "<exId>|<code>",
   stamped `at`, synced (SYNC_DECISIONS in data/sync.js), never removed —
   withdrawing one would write ok:false.

   It holds ODD_OK_DAYS. After that the question may come back once — the
   gym, the machine or the lifter may have changed — and a fresh answer holds
   for as long again. The age is compared when read; nothing is written.

   A hard flag is never silenced beyond the row it was answered on: weight and
   reps in each other's boxes, a load past what anybody lifts that way, a rep
   count past what anybody does in a set (judgeSet marks them `hard`). Those
   are typos far more often than facts, and each new row deserves the look.

   The plate step is also LEARNED from the answer: once the lifter has said a
   load off the 0.25 kg grid is real on this movement, the step the logged
   loads move in (their greatest common step, from two loads up) is taken as
   this machine's own — 25 and 27.3 kg give 0.1 kg — so a load on it is not
   doubted even after the answer has aged. */
// @source S111
const ODD_OK_DAYS=30;
const oddRec=(exId,code)=>(ST.oddOk||{})[exId+'|'+code];
/* Said, and recently enough, for this movement and this kind of question. */
function oddKnown(exId,code,now){
  const o=oddRec(exId,code);
  return !!(o&&o.ok===true&&(now||Date.now())-(+o.at||0)<ODD_OK_DAYS*864e5);
}
/* The step the lifter has vouched for: the common step of every load logged
   on the movement, once a load off the usual grid has been confirmed real. */
function oddStep(exId,p){
  const o=oddRec(exId,'step'), ls=(p&&p.loads)||[];
  if(!(o&&o.ok===true)||ls.length<2)return null;
  return ls.reduce(gcdInt)/100;
}
/* A set saved with flags nobody answered (commitSession's `odd`) whose every
   flag the lifter has since answered for this movement. */
function oddKept(exId,s){
  return Array.isArray(s.odd)&&s.odd.length>0&&s.odd.every(c=>{const o=oddRec(exId,c);return!!(o&&o.ok===true)});
}
/* The lifter's "it is correct" for one set of the running workout. The row
   itself is answered whole (s.ok, as before); every soft flag it carries is
   answered for the movement. The caller saves. */
function oddConfirm(d,ei,si){
  const en=d&&d.entries[ei], s=en&&en.sets[si]; if(!s)return;
  const v=draftVerdict(d,ei,si), now=Date.now();
  s.ok=setSig(s);
  if(!v)return;
  v.flags.forEach(function(f){
    if(f.hard)return;
    ST.oddOk=Object.assign({},ST.oddOk);
    ST.oddOk[en.exId+'|'+f.code]={ok:true,at:now};
  });
}

/* The verdict for one set of the running workout, or null — also null once
   the lifter has said "it is correct" about these exact numbers; a soft flag
   is left out while its kind is answered for the movement (above). */
function draftVerdict(d,ei,si,cache){
  const en=d&&d.entries[ei], s=en&&en.sets[si];
  if(!s||!setFilled(s)||s.ok===setSig(s))return null;
  const ex=exById(en.exId), m=ST.mesos.find(x=>x.id===d.mesoId);
  const key=en.exId, p=(cache&&cache[key])||exProfile(en.exId,d.id);
  if(cache)cache[key]=p;
  /* A movement added by hand with no plan behind it (tgt.free) has no range: the
     check "N reps — the plan for this set is 5–10" is not asked of it, there being
     no plan (Ivan, 15 Dec: «Це empty workout»). The lifter's own history and the
     hard limits still are. */
  const v=judgeSet(s,{p,i:si,eq:ex?ex.eq:'other',tgt:en.tgt,step:oddStep(en.exId,p),
    easy:!!en.rec||!!en.peak||!!(m&&isDeload(m,d.week)),
    others:en.sets.map((o,i)=>Object.assign({i},o)).filter(o=>o.i!==si)});
  if(!v)return null;
  const now=Date.now(), flags=v.flags.filter(f=>f.hard||!oddKnown(en.exId,f.code,now));
  return flags.length?Object.assign({},v,{flags}):null;
}
/* Every set of the draft that still carries a flag. Only sets marked done are
   reported at the finish: an unticked row is not going to be saved. */
function draftOdd(d,doneOnly){
  const out=[],cache={};
  ((d&&d.entries)||[]).forEach((en,ei)=>en.sets.forEach((s,si)=>{
    if(doneOnly&&!s.done)return;
    const v=draftVerdict(d,ei,si,cache);
    if(v)out.push({ei,si,exId:en.exId,v});
  }));
  return out;
}

/* A workout left open is the commonest wrong duration. */
const LONG_SESSION_MIN=240;
function durationVerdict(min){
  if(!(min>LONG_SESSION_MIN))return null;
  return{flags:[{code:'long',field:'dur',msg:'Тренування триває вже '+Math.floor(min/60)+' год '+(min%60)+' хв. Якщо його не завершено — виправ тривалість.',fix:null}]};
}
