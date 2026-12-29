/* OVERHUMAN — the app holds the limits of myo-reps itself (Ivan, 22 Dec): never in the light week, never on a heavy
   compound lift. The person does not have to know either rule; a mini-set added by hand stays their own choice.

   The plan under test is the one the first run starts, by its own buttons, with both switches on. What is expected is
   worked out here from the catalogue: a movement is small when it is a one-joint one (`t`) written for 8 reps or more,
   and a week is light when it is the one after the block's working weeks.

     node test/finisher-limits.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const tap=async(p,s)=>{await p.click(s);await p.waitForTimeout(250)};

(async()=>{
  const P=await boot({lang:'en',seed:'none',onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});",page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}), p=P.page;
  await tap(p,'#fsgo');await tap(p,'.fs-sw + .fs-sw [role=switch]');
  const sw=await p.evaluate(()=>[...document.querySelectorAll('.fs-sw [role=switch]')].map(b=>b.getAttribute('aria-checked')));
  await tap(p,'#fsnext');await tap(p,'#fslater');
  await p.evaluate(()=>{
    /* the workout of every day in week w: which movements the app offers a finisher on, and which are small */
    window.WEEK=(m,w)=>{const off=[],small=[];m.days.forEach((d,i)=>{ST.draft=null;beginDay(m,i,w);
      ST.draft.entries.forEach(e=>{if(e.src==null)return;const x=exById(e.exId),sl=d.slots[e.src];
        if(e.mini)off.push(i+':'+e.exId);if(x.t==='isolation'&&sl.repLow>=8)small.push(i+':'+e.exId)})});ST.draft=null;return{off,small}};
    /* the first movement of the day the finisher is on, its sets done: is the block under the last one drawn? */
    window.DRAWN=(m,w)=>{const i=m.days.findIndex(d=>d.slots.some(s=>s.tech)),si=m.days[i].slots.findIndex(s=>s.tech);
      ST.draft=null;beginDay(m,i,w);const ei=ST.draft.entries.findIndex(e=>e.src===si);
      ST.draft.entries[ei].sets.forEach(s=>{s.w=20;s.reps=12;s.done=true});render();
      const n=document.querySelectorAll('[data-mini^="'+ei+'_"]').length;ST.draft=null;NAV=[];return n};
  });
  const r=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active),W=m.weeks;
    return{plain:!!m.plain,weeks:W,first:WEEK(m,1),last:WEEK(m,W),light:WEEK(m,W+1),drawn:[DRAWN(m,1),DRAWN(m,W+1)]}});
  t('both switches on: the plan is a mesocycle, and its small movements carry myo-reps',()=>{is(sw,['true','true','false']);
    is(r.plain,false);ok(r.weeks>=4&&r.weeks<=6,'weeks '+r.weeks);ok(r.first.off.length>0,'no finisher at all')});
  t('week 1 and the last working week offer the finisher on small movements and on nothing else',()=>{
    is(r.first.off,r.first.small);is(r.last.off,r.last.small)});
  t('the light week offers it on none, though the same movements are in it',()=>{is(r.light.small,r.first.small);is(r.light.off,[])});
  t('on the screen: the myo-reps block stands under the last set in week 1 and not in the light week',()=>is(r.drawn,[1,0]));

  const next=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active),n=repeatMeso(m);return WEEK(n,1)});
  t('the week after the light one starts a new block, and the finisher is back on the same movements',()=>is(next.off,r.first.off));

  const early=await p.evaluate(()=>{const m=JSON.parse(JSON.stringify(ST.mesos.find(x=>x.active)));
    m.id='early';m.active=false;ST.mesos.push(m);
    /* week 1 and 2 trained, and every muscle at its limit: the app proposes the deload, the person takes it */
    [1,2].forEach(w=>m.days.forEach((d,i)=>ST.sessions.push({id:'e'+w+i,mesoId:'early',week:w,dayIdx:i,date:addDays(today(),(w-3)*7+i),entries:[{exId:d.slots[0].exId,sets:[{w:40,reps:8,done:true}]}]})));
    m.closed={1:1};m.mus={};Object.keys(plannedDirect(m,2)).forEach(k=>{m.mus[k]={mrv:9,strikes:0}});
    const before=WEEK(m,3).off.length, took=deloadStart(m), o={before,took,weeks:m.weeks,after:WEEK(m,3).off};
    ST.mesos.pop();ST.sessions=[];return o});
  t('a deload taken early on the app\'s own signal: week 3 had the finisher; now it is the light week and has none',()=>{
    ok(early.before>0,'nothing before');is([early.took,early.weeks,early.after],[true,2,[]])});

  const recov=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active),C='s_preacher_curl',i=m.days.findIndex(d=>d.slots.some(s=>s.exId===C&&s.tech));
    const at=()=>{ST.draft=null;beginDay(m,i,2);const o=ST.draft.entries.filter(e=>e.src!=null).map(e=>[e.exId,e.sets.filter(s=>!s.warm).length,e.mini||null]);ST.draft=null;return o};
    const was=at();m.mus=m.mus||{};m.mus.biceps={rec:'due',strikes:0};const now=at();delete m.mus.biceps;
    const pick=(L,b)=>L.filter(x=>((exById(x[0])||{}).pri||[]).includes('biceps')===b);
    return{was:pick(was,true).find(x=>x[0]===C),now:pick(now,true).find(x=>x[0]===C),rest:[pick(was,false),pick(now,false)]}});
  t('a recovery session for the biceps: half the sets and no finisher on the curl, the other muscles keep theirs',()=>{
    is([recov.was[2],recov.now[2]],['myo',null]);is(recov.now[1],Math.max(1,Math.ceil(recov.was[1]/2)));
    is(recov.rest[1],recov.rest[0]);ok(recov.rest[0].some(x=>x[2]==='myo'),'no other finisher that day')});

  /* an imported programme: the author's word for the technique, through the reader that knows it */
  const imp=await p.evaluate(()=>{
    const go=word=>{const m=newMeso({name:'imp',weeks:4,days:[{name:'A',slots:[{exId:'s_dumbbell_curl',sets:3,repLow:10,repHigh:12,tech:PROGF.tech(word).v}]}]});
      return[1,4,5].map(w=>{ST.draft=null;beginDay(m,0,w);const x=ST.draft.entries.find(e=>e.src===0).mini||null;ST.draft=null;return x})};
    return{myo:go('Myo-reps'),drop:go('Mechanical drop set')}});
  t('an imported plan of four weeks: its finisher in weeks 1 and 4, none in the light week 5',()=>
    is(imp,{myo:['myo','myo',null],drop:['drop','drop',null]}));

  /* swaps: a curl with myo-reps becomes a squat, in every place a movement can be swapped */
  const swap=await p.evaluate(()=>{
    const C='s_dumbbell_curl',Q='s_back_squat',H='s_hammer_curl',T={kind:'myo',scope:'last'};
    const mk=(tech,ex)=>{const m=newMeso({name:'s',weeks:4,days:[{name:'A',slots:[{exId:ex||C,sets:3,repLow:10,repHigh:12,tech:tech||T}]}]});m.id=uid();ST.mesos.push(m);return m};
    const S=m=>m.days[0].slots[0], o={}; let m,w;
    m=mk();planSwapSlot(m,0,0,Q);o.plan=S(m).tech;
    m=mk();planSwapSlot(m,0,0,H);o.small=S(m).tech.kind;
    m=mk();w=jpSwapPlan(m,C,Q);o.joint=S(m).tech;jpSwapUndo(m,w);o.jointBack=S(m).tech.kind;
    m=mk();w=swapGone(m,C,Q);o.gone=S(m).tech;swapGoneUndo(m,w);o.goneBack=S(m).tech.kind;
    /* in the workout, then kept in the plan */
    m=mk();ST.draft=null;beginDay(m,0,1);let ei=ST.draft.entries.findIndex(e=>e.src===0);
    draftSwap(ST.draft,ei,Q,'all');o.live=ST.draft.entries[ei].mini||null;
    draftSwap(ST.draft,ei,C,'all');o.liveBack=ST.draft.entries[ei].mini||null;
    draftSwap(ST.draft,ei,Q,'all');applyRoutineChanges(m,ST.draft);o.kept=[S(m).exId===Q,S(m).tech];
    ST.draft=null;beginDay(m,0,2);o.nextWeek=ST.draft.entries.find(e=>e.src===0).mini||null;ST.draft=null;
    /* the person's own hand: a myo mini-set on the squat */
    beginDay(m,0,1);const en=ST.draft.entries.find(e=>e.src===0),s=en.sets.find(x=>!x.warm);s.w=100;s.reps=9;s.done=true;miniAdd(en,s);o.hand=[s.mk,s.mini.length];ST.draft=null;
    return o});
  t('a curl with myo-reps swapped for a squat: the plan\'s slot does not carry them over, a hammer curl keeps them',()=>is([swap.plan,swap.small],[null,'myo']));
  t('the same when the movement is not in this gym or hurt a joint; Undo brings them back',()=>
    is([swap.gone,swap.goneBack,swap.joint,swap.jointBack],[null,'myo',null,'myo']));
  t('swapped inside the workout: none on the squat, back with the curl, and none next week when the swap is kept',()=>
    is([swap.live,swap.liveBack,swap.kept,swap.nextWeek],[null,'myo',[true,null],null]));
  t('added by hand on the squat: it is the person\'s choice and it works',()=>is(swap.hand,['myo',1]));
  t('no page error',()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e));process.exit(1)});
