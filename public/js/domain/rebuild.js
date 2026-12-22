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
/* The same for a week of days. */
function weekFrac(days){
  const z=a=>[...new Set((a||[]).map(musZone))], u=[];
  days.forEach(d=>d.slots.forEach(x=>{const e=exById(x.exId);if(!e)return;const q=z(e.pri);
    u.push({sets:+x.sets,pri:q,sec:z(e.sec).filter(k=>q.indexOf(k)<0),vol:exCountsVolume(e)})}));
  return fracWeek(u);
}
const directOf=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>{const ex=exById(s.exId);if(ex)ex.pri.forEach(k=>{k=musZone(k);o[k]=(o[k]||0)+(s.sets||0)})}));return o};

/* ---------- full body on four and five days ----------
   A person who picks full body on five days asked for full body, not for upper / lower / push / pull / legs (Ivan,
   22 Dec: «хочу ходити 5 днів на тиждень, але займатися full body»), and heavy work on a muscle must not land on two
   days in a row. The week alternates two emphases, A B A B A:

     A  the heavy (multi-joint) work of the push muscles and the quads
     B  the heavy work of the back, the hamstrings and the glutes

   so whichever weekdays they are, the day between two heavy ones gives the muscle one-joint work, a light set or rest
   (S162: a muscle recovers for about 48 h). A muscle with three multi-joint movements a week has its lightest one done
   light, 12 to 15 reps, on the other side, so the legs and the back are trained on
   every kind of day. One-joint work goes first to a day that has nothing for its part of the body (push, pull, legs).
   The same movements and the same weekly sets as written: nothing is invented and nothing is lost. @source S216 */
const FULL_SIDE={chest:'A',fdelt:'A',sdelt:'A',triceps:'A',quads:'A',back:'B',rdelt:'B',biceps:'B',traps:'B',hams:'B',glutes:'B'};
const FULL_MIN=4, FULL_MAX=5, FULL_HEAVY_N=3, FULL_LIGHT=[12,15];   // @source S216
function fullBodyDays(days,n){
  const src=(days||[]).filter(d=>d.slots&&d.slots.length), side=d=>d%2?'B':'A', U=[];
  src.forEach((d,di)=>d.slots.forEach((s,si)=>{const ex=exById(s.exId);if(!ex||!(s.sets>0))return;
    U.push({s,di,si,sets:s.sets,ks:[...new Set((ex.pri||[]).map(musZone))],comp:ex.t==='compound'})}));
  Object.keys(FULL_SIDE).forEach(k=>{
    const L=U.filter(u=>u.comp&&u.ks[0]===k); if(L.length<FULL_HEAVY_N)return;
    const calm=u=>/^(machine|cable)$/.test(exById(u.s.exId).eq)?0:1;      // the light one on a machine: no barbell squat for 15
    const u=L.sort((a,b)=>(calm(a)-calm(b))||(b.s.repLow-a.s.repLow)||(a.sets-b.sets)||(b.di-a.di))[0];
    u.light=true; u.s=Object.assign({},u.s,{repLow:Math.max(u.s.repLow,FULL_LIGHT[0]),repHigh:Math.max(u.s.repHigh,FULL_LIGHT[1])});
  });
  const heavy=u=>u.comp&&!u.light, home=u=>FULL_SIDE[u.ks[0]]||'A';
  const out=Array.from({length:n},()=>[]), all=out.map((_,i)=>i), tot=d=>sum(out[d].map(u=>u.sets));
  const mins=d=>dayMinutes({slots:out[d].map(u=>Object.assign({},u.s,{sets:u.sets}))},1);
  const has=(k,d)=>sum(out[d].filter(u=>u.ks.indexOf(k)>=0).map(u=>u.sets)), heavyOn=(k,d)=>out[d].some(u=>heavy(u)&&u.ks.indexOf(k)>=0);
  const lacks=(u,d)=>{const r=REGION[u.ks[0]];return!!r&&!out[d].some(x=>x.ks.some(k=>REGION[k]===r))};
  const fits=(u,d)=>tot(d)+u.sets<=SESSION_SETS&&u.ks.every(k=>has(k,d)+u.sets<=MUSCLE_DAY_MAX)&&!out[d].some(x=>x.s.exId===u.s.exId);
  const put=(u,pool,cost)=>{const c=pool.filter(d=>fits(u,d)).sort((a,b)=>(cost(a)-cost(b))||(mins(a)-mins(b))||(a-b));
    if(!c.length)return false;out[c[0]].push(u);return true};
  if(!U.filter(heavy).every(u=>put(u,all.filter(d=>side(d)===home(u)),d=>sum(u.ks.map(k=>has(k,d))))))return null;
  if(!U.filter(u=>u.light).every(u=>put(u,all.filter(d=>side(d)!==home(u)),d=>sum(u.ks.map(k=>has(k,d))))))return null;
  if(!U.filter(u=>!u.comp).sort((a,b)=>(b.sets-a.sets)).every(u=>put(u,all,d=>(lacks(u,d)?-100:0)+sum(u.ks.map(k=>has(k,d)*10+(heavyOn(k,d)?5:0)))+mins(d)/20)))return null;
  /* a muscle trained on one day only is split over two */
  Object.keys(MUS).forEach(k=>{
    const on=all.filter(d=>has(k,d)>0); if(on.length!==1||has(k,on[0])<4)return;
    const u=out[on[0]].filter(x=>x.ks[0]===k).sort((a,b)=>b.sets-a.sets)[0]; if(!u||u.sets<4)return;
    const half=Object.assign({},u,{sets:Math.floor(u.sets/2)});
    if(put(half,all.filter(d=>d!==on[0]&&(!heavy(u)||side(d)===side(on[0]))),d=>0))u.sets-=half.sets;
  });
  const rank=u=>u.ks[0]==='neck'?3:heavy(u)?0:u.light?1:2;
  return out.map((L,d)=>({name:SPLIT_NAME.f+' '+String.fromCharCode(65+d),
    slots:L.sort((a,b)=>(rank(a)-rank(b))||(a.si-b.si)||(a.di-b.di)).map(u=>{const s=Object.assign({},u.s,{sets:u.sets});delete s.ss;return s})}));
}

function rebuildDays(days,want,full){
  const src=(days||[]).filter(d=>d.slots&&d.slots.length), n0=src.length;
  const n=clamp(Math.round(want)||n0||REBUILD_MIN,REBUILD_MIN,REBUILD_MAX);
  const before=directOf(src), f0=programFrequency(src);
  const per0=src.map(d=>sum(d.slots.map(s=>s.sets||0)));
  const blank={n:n0,asked:n,from:n0,same:true,whole:false,days:copyDays(src),before,after:before,freq:{},
    trimmed:[],below:[],dropped:[],moved:[],sets:[sum(per0),sum(per0)],perDay:per0};
  Object.keys(f0).forEach(k=>blank.freq[k]=[f0[k],f0[k]]);
  if(!n0||n===n0)return blank;
  if(full&&n>=FULL_MIN&&n<=FULL_MAX){
    const L=fullBodyDays(src,n);
    if(L){const f1=programFrequency(L), after=directOf(L), freq={}, per=L.map(d=>sum(d.slots.map(s=>s.sets)));
      Object.keys(f0).forEach(k=>freq[k]=[f0[k],f1[k]||0]);
      return Object.assign(blank,{n,same:false,whole:true,days:L,after,freq,sets:[sum(per0),sum(per)],perDay:per})}
  }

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
    const room=(k,floorFn)=>(F[k]||0)-floorFn(k,hadF[k]||0);
    const keeps=u=>u.pri.every(j=>j===u.k||(F[j]||0)-1>=lastFloor(j,hadF[j]||0)||!u.vol)&&
      u.sec.every(j=>(F[j]||0)-IND_SET>=lastFloor(j,hadF[j]||0)||!u.vol);
    const cut=(k,floorFn)=>{
      if(!(W[k]>0)||room(k,floorFn)<1)return false;
      const us=units.filter(u=>u.k===k&&u.sets>0&&keeps(u)).sort((a,b)=>(b.sets-a.sets)||(b.di-a.di)||(b.si-a.si));
      if(!us.length)return false;
      us[0].sets--;W[k]--;trimmed[k]=(trimmed[k]||0)+1;F=fracWeek(units);
      if(!W[k])dropped[k]=1;
      return true;
    };
    /* Take one set from the muscle with the most room above its floor. */
    const trimOne=(ks,floorFn)=>{
      const c=ks.filter(k=>W[k]>0&&room(k,floorFn)>=1).sort((a,b)=>(room(b,floorFn)-room(a,floorFn))||(W[b]-W[a])||(a<b?-1:1));
      return c.some(k=>cut(k,floorFn));
    };
    const trimAny=ks=>trimOne(ks,holdFloor)||trimOne(ks.filter(k=>MUS[k]&&MUS[k].opt),lastFloor)||trimOne(ks,lastFloor);
    while(sum(Object.keys(W).map(k=>W[k]))>SESSION_SETS*n){if(!trimAny(Object.keys(W)))break}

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
