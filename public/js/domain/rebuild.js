/* OVERHUMAN — a program on a different number of days
   Takes any week of training — a library program or one built by hand — and
   lays the same work out over the number of days the lifter actually has.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- what "the same program" means ----------
   Not the same days with some cut off. Dropping day 5 of a five-day plan
   deletes whatever lived there — usually arms or shoulders — and leaves those
   muscles with no direct work at all. What makes a week of training what it is
   are the DIRECT SETS EACH MUSCLE GETS (muscles.js): that is the quantity RP's
   landmarks are defined on, and the one this file holds still.

   So the week is taken apart into movements and put back together:

   1. Split. The number of days decides how the body is divided:
        2-3  whole body every session
        4    upper / lower, twice
        5    upper / lower / push / pull / legs
        6    push / pull / legs, twice
      These are the arrangements under which every muscle is still trained at
      least twice a week (programs.js gives the evidence for that floor). A
      plan that cannot fill such a split — an upper-body-only plan asked for
      four days — falls back to whole-body sessions.

   2. Frequency. A muscle is trained on every day of the split that suits it,
      as long as each visit has at least two sets. A muscle the original
      trained MORE often than the split would (a specialization) keeps that
      emphasis in proportion and takes extra days outside its own.

   3. Volume. Each muscle's weekly sets are divided between its days and the
      days are then levelled against each other, one set at a time.

   4. Ceilings. No session above 25 sets and no muscle above 12 direct sets in
      a session — the ceilings the library is written to. A day over the limit
      first sends small-muscle work to a lighter day. Only if the week
      genuinely cannot hold the work are sets removed, and then from the
      muscles with the most room above their MEV, never below it. Room is
      counted on the muscle's WHOLE week — its direct sets plus half a set for
      every set it assists in (volFrac, training.js; Pelland 2025, S20) — so
      biceps already worked by the rows and pulldowns give way before calves
      and side delts, which nothing else trains (Ivan, 15 Dec: «Так»). If even that
      is not enough (two days cannot hold growth volume for the whole body),
      muscles go to maintenance — and the report names every one of them. The
      rebuild never does that quietly.

   5. Movements. The original exercises are kept and dealt out to the new
      days in their original order; one that has to serve two days is simply
      done on both. Nothing is invented.

   Asking for the number of days the plan already has returns it untouched.   */
const REBUILD_MIN=2, REBUILD_MAX=6;
const SESSION_SETS=25;          // week-1 ceiling of a session (programs.js)
const REGION={chest:'push',fdelt:'push',sdelt:'push',triceps:'push',
  back:'pull',rdelt:'pull',biceps:'pull',traps:'pull',forearm:'pull',neck:'pull',
  quads:'legs',hams:'legs',glutes:'legs',calves:'legs'};          // anything else (abs) fits any day
/* Small muscles whose work can sit on another day without costing the big
   lifts anything, in the order they are asked to move. */
const PORTABLE=['abs','calves','forearm','neck','traps','rdelt','sdelt','biceps','triceps','fdelt','glutes'];
const SPLIT_F=['push','pull','legs'], SPLIT_U=['push','pull'];
function splitFor(n,whole){
  const F={t:'f',r:SPLIT_F},U={t:'u',r:SPLIT_U},L={t:'l',r:['legs']},P={t:'p',r:['push']},Q={t:'q',r:['pull']};
  if(whole||n<=3)return Array.from({length:n},()=>F);
  if(n===4)return[U,L,U,L];
  if(n===5)return[U,L,P,Q,L];
  return[P,Q,L,P,Q,L];
}
const SPLIT_NAME={f:'Все тіло',u:'Верх',l:'Низ',p:'Штовхай',q:'Тягни'};
function splitNames(split){
  const cnt={},seen={};split.forEach(s=>cnt[s.t]=(cnt[s.t]||0)+1);
  /* Upper/lower has "Низ"; next to push and pull the same day is "Ноги". */
  const legs=split.some(s=>s.t==='p')&&!split.some(s=>s.t==='u')?'Ноги':'Низ';
  return split.map(s=>{
    const base=s.t==='l'?legs:SPLIT_NAME[s.t];
    seen[s.t]=(seen[s.t]||0)+1;
    return cnt[s.t]>1?base+' '+String.fromCharCode(64+seen[s.t]):base;
  });
}
/* The lowest a muscle may be trimmed to while the week still "holds":
   its MEV if the plan had it growing, what it had if the plan was only
   maintaining it. Never under two sets while there were two to keep.
   Both floors are read on the fractional week (fracWeek below): `had` is what
   the plan gave the muscle, direct plus half of each assisting set. */
function holdFloor(k,had){
  const L=MUS[k]; if(!L)return Math.min(had,2);
  if(had>=L.mev)return Math.max(L.mev,Math.min(had,2));
  return had;
}
/* The floor when the week cannot hold: maintenance volume, and nothing at all
   for the muscles RP says grow on indirect work alone. */
function lastFloor(k,had){
  const L=MUS[k]; if(!L||L.opt)return 0;
  return Math.min(had,Math.max(L.mv,2));
}
/* The floor under every muscle's DIRECT sets, whatever the stage (audit TL8,
   on top of #104's whole-week rule, which Ivan approved on 15 Dec): its MV,
   the sets RP says keep what was built, and never more than the plan gave it.
   #104 holds a muscle's whole week, direct plus half of each assisting set,
   so the assisting work of rows and face pulls could stand in for all but two
   of a rear delt's nine direct sets; the landmarks are direct-set numbers
   (muscles.js), and the direct work is what the muscle was trained by.
   Glutes keep no direct floor: with a squat, leg press or deadlift in the week
   their MEV is zero direct sets (mevAlone). @source S21 */
function directFloor(k,had){
  const L=MUS[k]; if(!L)return 0;
  return Math.min(had,L.mev===0&&L.mevAlone?0:L.mv||0);
}
const copyDays=days=>days.map(d=>({name:d.name,slots:d.slots.map(s=>Object.assign({},s))}));
/* A muscle's whole week from the movements: direct sets, plus IND_SET for each
   set it assists in, added by volFrac (training.js) — the same count the
   volume zones read. Cardio and warm-ups count toward neither. @source S20 */
function fracWeek(units){
  const dir={},ind={};
  units.forEach(u=>{if(!u.vol||!(u.sets>0))return;
    u.pri.forEach(k=>dir[k]=(dir[k]||0)+u.sets);
    u.sec.forEach(k=>ind[k]=(ind[k]||0)+u.sets*IND_SET)});
  const o={};Object.keys(dir).concat(Object.keys(ind)).forEach(k=>o[k]=volFrac(dir[k],ind[k]));
  return o;
}
const directOf=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>{const ex=exById(s.exId);if(ex)ex.pri.forEach(k=>{k=musZone(k);o[k]=(o[k]||0)+(s.sets||0)})}));return o};

function rebuildDays(days,want){
  const src=(days||[]).filter(d=>d.slots&&d.slots.length), n0=src.length;
  const n=clamp(Math.round(want)||n0||REBUILD_MIN,REBUILD_MIN,REBUILD_MAX);
  const before=directOf(src), f0=programFrequency(src);
  const per0=src.map(d=>sum(d.slots.map(s=>s.sets||0)));
  const blank={n:n0,asked:n,from:n0,same:true,whole:false,days:copyDays(src),before,after:before,freq:{},
    trimmed:[],below:[],dropped:[],moved:[],sets:[sum(per0),sum(per0)],perDay:per0};
  Object.keys(f0).forEach(k=>blank.freq[k]=[f0[k],f0[k]]);
  if(!n0||n===n0)return blank;

  /* The week as movements. A movement belongs to its first target muscle;
     because its sets are only ever moved between days, every other muscle it
     trains directly keeps its weekly count as well. */
  const mkUnits=()=>{const u=[];src.forEach((d,di)=>d.slots.forEach((s,si)=>{
    const ex=exById(s.exId); if(!ex||!(s.sets>0))return;
    const pri=[...new Set(ex.pri.map(musZone))];
    u.push({s,k:musZone(ex.pri[0]),sig:ex.pri.map(musZone).join(),sets:s.sets,di,si,
      pri,sec:[...new Set((ex.sec||[]).map(musZone))].filter(k=>pri.indexOf(k)<0),vol:exCountsVolume(ex)});
  }));return u};

  function attempt(whole,units,trimmed,dropped){
    const split=splitFor(n,whole), W={}, had={};
    units.forEach(u=>{W[u.k]=(W[u.k]||0)+u.sets});
    mkUnits().forEach(u=>{had[u.k]=(had[u.k]||0)+u.sets});
    /* The floors are held against the fractional week (fracWeek), what it
       is now (F) and what the plan had (hadF); W and had stay direct, for the
       report. A set is taken only if its own muscle keeps its floor and no
       muscle the movement also trains or assists falls under its last floor. */
    let F=fracWeek(units); const hadF=fracWeek(mkUnits());
    const dirOf=us=>{const o={};us.forEach(u=>{if(u.vol&&u.sets>0)u.pri.forEach(k=>o[k]=(o[k]||0)+u.sets)});return o};
    const hadD=dirOf(mkUnits());
    const room=(k,floorFn)=>(F[k]||0)-floorFn(k,hadF[k]||0);
    const keeps=(u,mv)=>{const D=dirOf(units);
      return u.pri.every(j=>!mv||!u.vol||(D[j]||0)-1>=directFloor(j,hadD[j]||0))&&
      u.pri.every(j=>j===u.k||(F[j]||0)-1>=lastFloor(j,hadF[j]||0)||!u.vol)&&
      u.sec.every(j=>(F[j]||0)-IND_SET>=lastFloor(j,hadF[j]||0)||!u.vol)};
    const cut=(k,floorFn,mv)=>{
      if(!(W[k]>0)||room(k,floorFn)<1)return false;
      const us=units.filter(u=>u.k===k&&u.sets>0&&keeps(u,mv)).sort((a,b)=>(b.sets-a.sets)||(b.di-a.di)||(b.si-a.si));
      if(!us.length)return false;
      us[0].sets--;W[k]--;trimmed[k]=(trimmed[k]||0)+1;F=fracWeek(units);
      if(!W[k])dropped[k]=1;
      return true;
    };
    /* Take one set from the muscle with the most room above its floor. */
    const trimOne=(ks,floorFn,mv)=>{
      const c=ks.filter(k=>W[k]>0&&room(k,floorFn)>=1).sort((a,b)=>(room(b,floorFn)-room(a,floorFn))||(W[b]-W[a])||(a<b?-1:1));
      return c.some(k=>cut(k,floorFn,mv));
    };
    /* The stages, in order. While the week can hold it, every muscle keeps
       its MV in direct sets (directFloor). A week that cannot — two days for
       a whole body, where the MVs alone add up past two sessions — is trimmed
       again from the start in #104's order: the muscles growing keep MEV on the whole week, then
       the ones RP says grow on indirect work give way, then the rest go to
       maintenance; the report names each. */
    const opt=ks=>ks.filter(k=>MUS[k]&&MUS[k].opt);
    const over=()=>sum(Object.keys(W).map(k=>W[k]))>SESSION_SETS*n;
    const was={sets:units.map(u=>u.sets),W:Object.assign({},W),trimmed:Object.assign({},trimmed),dropped:Object.assign({},dropped)};
    while(over()){if(!(trimOne(Object.keys(W),holdFloor,1)||trimOne(opt(Object.keys(W)),lastFloor,1)))break}
    if(over()){
      units.forEach((u,i)=>{u.sets=was.sets[i]});
      Object.keys(W).forEach(k=>{W[k]=was.W[k]});
      Object.keys(trimmed).forEach(k=>{if(!(k in was.trimmed))delete trimmed[k];else trimmed[k]=was.trimmed[k]});   // a scratch tally of this attempt, not stored
      Object.keys(dropped).forEach(k=>{if(!(k in was.dropped))delete dropped[k]});   // a scratch tally of this attempt, not stored
      F=fracWeek(units);
      const trimAny=ks=>trimOne(ks,holdFloor,0)||trimOne(opt(ks),lastFloor,0)||trimOne(ks,lastFloor,0);
      while(over()){if(!trimAny(Object.keys(W)))break}
    }

    /* t[k][d] — sets of muscle k on day d. */
    const t={}, tot=Array(n).fill(0), off={};
    const ks=Object.keys(W).filter(k=>W[k]>0).sort((a,b)=>(W[b]-W[a])||(a<b?-1:1));
    const usual=median(Object.keys(f0).filter(k=>REGION[k]).map(k=>f0[k]));
    const far=(d,chosen)=>chosen.length?Math.min.apply(null,chosen.map(c=>Math.abs(c-d))):n;
    ks.forEach(k=>{
      const reg=REGION[k], home=[];
      split.forEach((s,d)=>{if(!reg||s.r.indexOf(reg)>=0)home.push(d)});
      const fMax=Math.max(1,Math.floor(W[k]/2));
      let f;
      if(!reg)f=clamp(Math.round((f0[k]||1)/n0*n),1,Math.min(n,3));        // abs: as often as before, in proportion
      else{
        f=Math.min(home.length,3);
        /* A muscle the original trained more often than its other muscles
           is a priority, and stays one by the same ratio. */
        if(usual>0&&(f0[k]||0)>usual)f=Math.max(f,Math.round(f*f0[k]/usual));
      }
      f=clamp(Math.max(f,Math.ceil(W[k]/MUSCLE_DAY_MAX)),1,Math.min(n,fMax));
      const chosen=[];
      const pick=pool=>{
        const c=pool.filter(d=>chosen.indexOf(d)<0); if(!c.length)return false;
        /* Days already holding less work first; between equals, the one
           furthest from this muscle's other days. */
        c.sort((a,b)=>(tot[a]-tot[b])||(far(b,chosen)-far(a,chosen))||(a-b));
        chosen.push(c[0]);return true;
      };
      while(chosen.length<f&&pick(home)){}
      const rest=[];for(let d=0;d<n;d++)if(home.indexOf(d)<0)rest.push(d);
      while(chosen.length<f&&pick(rest)){off[k]=1}
      chosen.sort((a,b)=>a-b);
      t[k]=Array(n).fill(0);
      const base=Math.floor(W[k]/chosen.length);let rem=W[k]%chosen.length;
      chosen.slice().sort((a,b)=>(tot[a]-tot[b])||(a-b)).forEach(d=>{t[k][d]=base+(rem>0?1:0);if(rem>0)rem--});
      chosen.forEach(d=>tot[d]+=t[k][d]);
    });

    /* Level the days: move one set of a muscle from the fullest day it is on
       to a lighter day it is also on, while that narrows the gap. */
    /* A muscle is never left with fewer than two sets on a day by this. */
    for(let guard=0;guard<2000;guard++){
      let best=null;
      for(let a=0;a<n;a++)for(let b=0;b<n;b++){
        if(tot[a]-tot[b]<2)continue;
        ks.forEach(k=>{
          if(t[k][a]<3||t[k][b]<1||t[k][b]>=MUSCLE_DAY_MAX)return;
          const gain=(tot[a]-tot[b])*100+(t[k][a]-t[k][b]);
          if(!best||gain>best.gain)best={gain,k,a,b};
        });
      }
      if(!best)break;
      t[best.k][best.a]--;t[best.k][best.b]++;tot[best.a]--;tot[best.b]++;
    }

    /* Ceilings. */
    for(let guard=0;guard<2000;guard++){
      let a=-1;for(let d=0;d<n;d++)if(tot[d]>SESSION_SETS&&(a<0||tot[d]>tot[a]))a=d;
      if(a<0)break;
      const here=ks.filter(k=>t[k][a]>0);
      let done=false;
      /* a set to a lighter day the muscle already trains on */
      const share=[];here.forEach(k=>{if(t[k][a]<3)return;for(let b=0;b<n;b++)
        if(b!==a&&t[k][b]>0&&t[k][b]<MUSCLE_DAY_MAX&&tot[b]<SESSION_SETS)share.push({k,b})});
      if(share.length){
        share.sort((x,y)=>(tot[x.b]-tot[y.b])||(t[y.k][a]-t[x.k][a]));
        const m=share[0];t[m.k][a]--;t[m.k][m.b]++;tot[a]--;tot[m.b]++;done=true;
      }
      /* a small muscle's work to a day outside its own */
      if(!done)for(let i=0;i<PORTABLE.length&&!done;i++){
        const k=PORTABLE[i]; if(!t[k]||!t[k][a])continue;
        const over=tot[a]-SESSION_SETS, x=t[k][a]-over>=2&&over>=2?over:t[k][a];
        const c=[];for(let b=0;b<n;b++)if(b!==a&&!t[k][b]&&tot[b]+x<=SESSION_SETS)c.push(b);
        if(!c.length)continue;
        c.sort((p,q)=>(tot[p]-tot[q])||(p-q));
        t[k][a]-=x;t[k][c[0]]+=x;tot[a]-=x;tot[c[0]]+=x;off[k]=1;done=true;
      }
      if(!done){
        const b4=Object.assign({},W);
        if(!trimAny(here))break;
        const k=here.find(q=>W[q]<b4[q]);
        t[k][a]--;tot[a]--;
      }
    }

    /* Deal the movements out. Each muscle's movements are poured, in their
       original order, into its days; a one-set remainder joins the movement
       beside it when both train exactly the same muscles, unless that costs
       a muscle the half set it needs to stay at MEV (below). */
    const out=Array.from({length:n},()=>[]), lost={};
    /* Does a muscle need this half set to stay at its MEV? */
    const needs=(m,was)=>{const L=MUS[m];return !!L&&!L.opt&&(F[m]||0)-was-IND_SET<L.mev};
    ks.forEach(k=>{
      const q=units.filter(u=>u.k===k&&u.sets>0).map(u=>({u,left:u.sets}));
      let qi=0;
      for(let d=0;d<n;d++){
        let need=t[k][d]; const here=[];
        while(need>0&&qi<q.length){
          const x=Math.min(need,q[qi].left);
          here.push({u:q[qi].u,sets:x});need-=x;q[qi].left-=x;
          if(!q[qi].left)qi++;
        }
        for(let i=here.length-1;i>=0;i--){
          const h=here[i]; if(h.sets!==1||here.length<2)continue;
          /* Folded into a movement that does not assist the same muscles, the
             set takes their half sets along (the triceps of a press folded into
             a fly): not where that leaves a muscle under its MEV. */
          const j=here.findIndex((o,oi)=>oi!==i&&o.u.sig===h.u.sig&&o.sets+1<=SLOT_MAX&&
            h.u.sec.every(m=>o.u.sec.indexOf(m)>=0||!h.u.vol||!needs(m,lost[m]||0)));
          if(j>=0)h.u.sec.forEach(m=>{if(here[j].u.sec.indexOf(m)<0&&h.u.vol)lost[m]=(lost[m]||0)+IND_SET});
          if(j>=0){here[j].sets++;here.splice(i,1)}
        }
        here.forEach(h=>out[d].push({k,u:h.u,sets:h.sets,off:!!(REGION[k]&&split[d].r.indexOf(REGION[k])<0)}));
      }
    });
    /* Order inside a day: as the original had it — its first movements first —
       with neck last (programs.js explains why) and work moved in from another
       region after the day's own. */
    const newDays=out.map((list,d)=>{
      list.sort((a,b)=>((a.k==='neck')-(b.k==='neck'))||(a.off-b.off)||(a.u.si-b.u.si)||(a.u.di-b.u.di));
      const slots=[];
      list.forEach(o=>{
        const same=slots.find(s=>s.exId===o.u.s.exId&&s.repLow===o.u.s.repLow&&s.repHigh===o.u.s.repHigh&&s.sets+o.sets<=SLOT_MAX);
        if(same)same.sets+=o.sets;
        else{const s=Object.assign({},o.u.s,{sets:o.sets});delete s.ss;slots.push(s)}
      });
      return{name:'',slots};
    });
    const names=splitNames(split);newDays.forEach((d,i)=>d.name=names[i]);
    return{days:newDays,tot,off,W,had};
  }

  let trimmed={},dropped={},r=attempt(false,mkUnits(),trimmed,dropped),whole=n<=3;
  /* A split with an empty or near-empty day does not suit this plan. */
  const mean=sum(r.tot)/n;
  if(n>3&&r.tot.some(x=>x===0||x<mean/3)){trimmed={};dropped={};r=attempt(true,mkUnits(),trimmed,dropped);whole=true}

  const after=directOf(r.days), f1=programFrequency(r.days), freq={};
  Object.keys(before).forEach(k=>freq[k]=[f0[k]||0,f1[k]||0]);
  const home=Object.keys(r.had), out=r.days.filter(d=>d.slots.length);
  return{n:out.length,asked:n,from:n0,same:false,whole,days:out,before,after,freq,
    trimmed:home.filter(k=>trimmed[k]).map(k=>({k,from:r.had[k],to:r.W[k]})),
    /* growing before, under MEV now */
    below:home.filter(k=>MUS[k]&&!MUS[k].opt&&r.had[k]>=MUS[k].mev&&r.W[k]<MUS[k].mev&&r.W[k]>0),
    dropped:home.filter(k=>dropped[k]),
    moved:home.filter(k=>r.off[k]&&r.W[k]>0),
    sets:[sum(per0),sum(r.tot)],perDay:r.tot.filter(x=>x>0)};
}
