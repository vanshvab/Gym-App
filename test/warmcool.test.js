/* OVERHUMAN — the warm-up before a day, and the warm-up / cool-down blocks

   Ivan, 15 Dec: «Може під кожне тренування пропонувати людині робити
   заминку-розминку, якщо вона не передбачена. Якщо людина хоче, вона
   приймає, якщо не хоче, вона відкидає. Тобто питання не повторюється.»
   Then the advice: «Розігрій ноги … пограйся суглобами … якщо присід
   першим, прес не качаємо перед присідом», and «І це має бути під кожен
   план» — whatever the plan's source.

   Part 1, in plain Node: warmupAdvice (domain/warmup.js) on real days of the
   library and on days a person builds. Every expected line is worked out by
   hand from the catalogue's rows (domain/catalog.js) and written out below:
     · PPL "Ноги B" (programs.js P_PPL6): Back Squat (barbell compound, quads;
       glutes, adductors assist) first → a heavy lower-body day: 10 minutes,
       legs, the squat's ramp, stretching with the 60 s rule; nothing about
       pressing or pulling.
     · PPL "Штовхай A": Dumbbell Bench Press first (compound, chest) → 5
       minutes, pressing, the bench's ramp; never legs.
     · PPL "Тягни A": Lat Pulldown first (compound, back) → 5 minutes,
       pulling, the pulldown's ramp; never legs.
     · a day built by hand, Hanging Leg Raise (abs) then Back Squat → the
       core warning names the two; Leg Extension (quads, isolation) before the
       squat → the pre-exhaustion warning; Wrist Curl (forearm) before a
       Deadlift (hams, compound) → the grip warning.
     · an empty day, a day of unknown ids, a day of cardio only: silence.
   The same day then goes through every way a plan is made — the library,
   a rebuilt week, the rule draft, an AI draft through the same checker, a
   plan built by hand — and the advice is the same everywhere.

   Part 2, through the running app (test/probe.js): asked once at the start;
   "No" holds after a reload and is not asked again; "Yes" puts the blocks in,
   they count as no sets and are never offered to the plan; a block is skipped
   for one workout without changing the answer; the Settings row changes it;
   an imported plan (data/program-import.js draftToPlan) gets the advice too.

     node test/warmcool.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* ---------- part 1: the domain, in Node ---------- */
const ROOT=path.join(__dirname,'..','public','js');
const dt=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(dt.match(/const FILES=(\[[\s\S]*?\]);/)[1]).concat(['domain/plates.js','domain/warmup.js']);
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n'),ctx);
const D=src=>vm.runInContext(src,ctx);
const keys=adv=>adv.lines.map(l=>l.k.replace('wadv.',''));

/* The catalogue rows the expectations above were worked from. */
const rows=D("['s_back_squat','s_dumbbell_bench_press','s_lat_pulldown','s_hanging_leg_raise','s_leg_extension','s_wrist_curl','s_deadlift'].map(id=>{const e=exById(id);return[id,e.t,e.eq,e.pri.join('+')]})");
must(JSON.stringify(rows)===JSON.stringify([['s_back_squat','compound','barbell','quads'],['s_dumbbell_bench_press','compound','dumbbell','chest'],
  ['s_lat_pulldown','compound','cable','back'],['s_hanging_leg_raise','isolation','bodyweight','abs'],['s_leg_extension','isolation','machine','quads'],
  ['s_wrist_curl','isolation','dumbbell','forearm'],['s_deadlift','compound','barbell','hams']]),'the catalogue rows are not what this test reasons from: '+JSON.stringify(rows));

const ppl=D("programMeso('ppl6',null,6).days.map(d=>({name:d.name,ids:d.slots.map(s=>s.exId)}))");
const legB=ppl.find(d=>d.name==='Ноги B'), pushA=ppl.find(d=>d.name==='Штовхай A'), pullA=ppl.find(d=>d.name==='Тягни A');
must(legB&&legB.ids[0]==='s_back_squat','PPL "Ноги B" should open with the back squat: '+JSON.stringify(legB));
must(pushA&&pushA.ids[0]==='s_dumbbell_bench_press','PPL "Штовхай A" should open with the dumbbell bench: '+JSON.stringify(pushA));
must(pullA&&pullA.ids[0]==='s_lat_pulldown','PPL "Тягни A" should open with the pulldown: '+JSON.stringify(pullA));
const adv=ids=>D('warmupAdvice('+JSON.stringify(ids)+')');

{
  const a=adv(legB.ids);
  is(a.min,10,'a leg day with the squat first gets about 10 minutes');
  is(keys(a),['genLower','legs','ramp','stretchHeavy'],'leg day: general part, legs, the ramp, the stretching rule — nothing about pressing or pulling');
  is(a.lines[2].p.ex,'s_back_squat','leg day: the ramp is the squat\'s');
  is(a.lines[3].p.sec,60,'leg day: static holds kept under 60 s per muscle before heavy sets');
}
{
  const a=adv(pushA.ids);
  is([a.min,keys(a),a.lines[2].p.ex],[5,['gen','push','ramp','stretchHeavy'],'s_dumbbell_bench_press'],'push day: 5 minutes, pressing, the bench\'s ramp');
  is(a.regions.indexOf('legs'),-1,'push day: never "warm up the legs"');
}
{
  const a=adv(pullA.ids);
  is([a.min,keys(a),a.lines[2].p.ex],[5,['gen','pull','ramp','stretchHeavy'],'s_lat_pulldown'],'pull day: 5 minutes, pulling, the pulldown\'s ramp');
  is(a.regions.indexOf('legs'),-1,'pull day: never "warm up the legs"');
}
{
  const a=adv(['s_hanging_leg_raise','s_back_squat','s_romanian_deadlift']);
  is(a.lines.filter(l=>l.k==='wadv.coreFirst').map(l=>[l.p.a,l.p.b]),[['s_hanging_leg_raise','s_back_squat']],'abs before squats: the core warning names both');
  const b=adv(['s_back_squat','s_hanging_leg_raise']);
  is(keys(b).indexOf('coreFirst'),-1,'abs after the squat: no warning');
  const c=adv(['s_leg_extension','s_back_squat']);
  is(c.lines.filter(l=>l.k==='wadv.preEx').map(l=>[l.p.a,l.p.b]),[['s_leg_extension','s_back_squat']],'a leg extension before the squat: the pre-exhaustion warning');
  is(keys(adv(legB.ids)).indexOf('preEx'),-1,'"Ноги B" puts its leg extension after the squat: no warning');
  const g=adv(['s_wrist_curl','s_deadlift']);
  is(g.lines.filter(l=>l.k==='wadv.gripFirst').map(l=>[l.p.a,l.p.b]),[['s_wrist_curl','s_deadlift']],'wrist curls before deadlifts: the grip warning');
  is(g.regions,['legs','hinge','pull'],'the deadlift warms the legs, the lower back and the upper back (hamstrings; erectors and traps assist)');
}
is(adv([]),{min:0,lines:[],regions:[]},'an empty day says nothing');
is(adv(['no_such_move','x_gone']),{min:0,lines:[],regions:[]},'a day of unknown movements says nothing and does not throw');
is(adv(['s_treadmill','s_stretching']),{min:0,lines:[],regions:[]},'a day of cardio and stretching only says nothing');
is(D("warmupAdvice(null)").lines,[],'no day at all says nothing');
is(D("[wcHas(['s_warm_up','s_back_squat']),wcHas(['s_back_squat','s_treadmill']),wcHas(['s_back_squat','s_leg_extension'])]"),
  [{warm:true,cool:false},{warm:false,cool:true},{warm:false,cool:false}],'a plan\'s own warm-up (first) and cool-down (cardio last) are recognised');

/* Every source of a plan. warmupAdvice reads only a day's movements and
   their order, so whatever made the plan, each of its days gets advice: a
   day with a muscle in it gets a general part first, a day that trains no
   leg muscle never hears "warm up the legs", and a day that does always
   does. The leg check is the catalogue rows read directly (targets, plus
   the assisting muscles of a compound), not the function under test. */
{
  const day={name:'Legs',slots:[{exId:'s_back_squat',sets:3,repLow:6,repHigh:10},{exId:'s_seated_leg_curl',sets:3,repLow:10,repHigh:15},{exId:'s_hanging_leg_raise',sets:3,repLow:10,repHigh:20}]};
  const want=keys(adv(day.slots.map(s=>s.exId)));
  is(want,['genLower','legs','ramp','stretchHeavy'],'the hand-made leg day, by hand: 10 minutes, legs, the squat\'s ramp, the 60 s rule');
  const srcs=D("(function(day){const o={};"+
    "o.hand=newMeso({name:'Mine',days:[day],weeks:4,startRIR:3,endRIR:0,kind:'custom'}).days;"+
    "o.ai=draftCheck([day,day,day],Object.assign(draftInputs(),{days:3}),{src:'ai'}).days;"+
    "o.rule=draftRule(Object.assign(draftInputs(),{days:3})).days;"+
    "o.library=programMeso('ppl6',null,6).days;"+
    "o.rebuilt=programDays('ppl6',null,3);"+
    "const LEG={quads:1,hams:1,glutes:1,calves:1,adduct:1,abduct:1,tibialis:1};"+
    "return Object.keys(o).map(k=>[k,o[k].map(d=>{const ex=d.slots.map(s=>exById(s.exId)).filter(Boolean);"+
    "  const legs=ex.some(e=>exCountsVolume(e)&&(e.t==='compound'?e.pri.concat(e.sec||[]):e.pri).some(m=>LEG[m]));"+
    "  const any=ex.some(e=>exCountsVolume(e)&&e.pri.length);"+
    "  const a=warmupAdvice(d).lines.map(l=>l.k);return{any,legs,first:a[0]||null,saysLegs:a.indexOf('wadv.legs')>=0}})])})("+JSON.stringify(day)+")");
  srcs.forEach(([k,days])=>{
    must(days.length>0,'the '+k+' source made no days');
    is(days.every(d=>!d.any||d.first==='wadv.gen'||d.first==='wadv.genLower'),true,k+' plan: every day with a muscle in it gets the warm-up advice');
    is(days.every(d=>d.saysLegs===d.legs),true,k+' plan: "warm up the legs" exactly on the days that train a leg muscle');
  });
  is(D("warmupAdvice(newMeso({name:'Mine',days:["+JSON.stringify(day)+"],weeks:4,startRIR:3,endRIR:0,kind:'custom'}).days[0]).lines.map(l=>l.k.replace('wadv.',''))"),want,'a plan built by hand: exactly the advice of its movements');
}

/* ---------- part 2: the running app ---------- */
const START="(function(){ST.draft=null;NAV=[];TAB='train';const m=ST.mesos.find(x=>x.active);startDay(m.id,0,mesoWeek(m));return 1})()";
const asked=a=>a.value("!!document.querySelector('#scrim #wcq')");

(async()=>{
  const a=await boot({lang:'uk',seed:'lifter',state:"delete ST.settings.warmCool;ST.settings.autoWarm=true;"});
  if(!a){console.log('SKIP: playwright is not installed here');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
  const p=a.page;
  must(await a.value("wcChoice()")===null,'the seeded state should not have answered the question yet');
  must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);const h=wcHas(m.days[0]);return !h.warm||!h.cool})()"),'the fixture\'s day 1 should lack a warm-up or a cool-down');

  /* The day card says how long and what, before the start. */
  await a.screen("ST.draft=null;TAB='train';NAV=[];render()",'#wadvrow');
  is(await a.value("!!document.querySelector('#wadvrow .k-row')"),true,'the day card carries the warm-up row');

  /* Asked at the start; "No". */
  await a.value(START); await p.waitForTimeout(200);
  is(await asked(a),true,'asked when the workout starts');
  is(await a.value("ST.draft.entries.some(en=>en.wc)"),false,'nothing added before an answer');
  await p.click('#wcno'); await p.waitForTimeout(200);
  is(await a.value("ST.settings.warmCool"),false,'"No" is stored as false');
  is(await a.value("ST.draft.entries.some(en=>en.wc)"),false,'"No": no blocks');
  await a.value("(ST.draft=null,save(),1)");
  await p.reload({waitUntil:'load'}); await p.waitForTimeout(700);
  is(await a.value("ST.settings.warmCool"),false,'"No" is kept after a reload');
  await a.value(START); await p.waitForTimeout(200);
  is(await asked(a),false,'after "No" and a reload it is never asked again');
  is(await a.value("ST.draft.entries.some(en=>en.wc)"),false,'and no blocks are added');
  await a.value("(closeSheet(),ST.draft=null,save(),1)");

  /* The Settings › Training row changes it to "Yes" (Settings in sections, Ivan, 21 Dec: «Да, підходить тоді.»). */
  await a.screen("TAB='me';NAV=[];setSheet();go('setTrain')",'#p_wc');
  await p.click('#p_wc'); await p.waitForTimeout(150);
  await p.click('#wcyes'); await p.waitForTimeout(150);
  is(await a.value("ST.settings.warmCool"),true,'the Settings row changes the answer to yes');
  is(await a.value("!SHEET&&NAV.map(x=>x.screen).join()==='settings,setTrain'&&!!document.querySelector('#view #p_wc')"),true,'and goes back to Settings › Training');
  await a.value("(closeSheet(),1)");

  /* "Yes": the blocks are in, they are no sets, and the plan is not offered them. */
  await a.value(START); await p.waitForTimeout(200);
  is(await asked(a),false,'answered: not asked');
  const d=await a.value("ST.draft.entries.map(en=>({id:en.exId,wc:en.wc||null,n:en.sets.length,tk:exTrack(exById(en.exId))}))");
  is([d[0].id,d[0].wc,d[0].tk],['s_warm_up','warm','dur'],'"Yes": a warm-up block opens the workout, one block of minutes');
  is([d[d.length-1].id,d[d.length-1].wc],['s_cool_down','cool'],'"Yes": a cool-down block closes it');
  /* Regression (Ivan, 21 Dec): the warm-up in the workout showed five
     paragraphs of advice instead of one line under the target. «Краще взагалі
     вже без опису, ніж так. Ну, от, маленька рекомендація для 5 хвилин.» The
     warm-up block carries one grey line in its target box and no paragraph;
     the day's full advice is still on the plan's day card. */
  await a.screen("NAV=[{screen:'log',params:{}}];TAB='train';render()",'section.exblock');
  is(await a.value("(function(){const sec=[].find.call(document.querySelectorAll('section.exblock'),s=>s.querySelector('[data-wcskip]')&&s.querySelector('.extarget .wadvline'))||document.querySelector('section.exblock');"+
    "const tg=sec.querySelector('.extarget');return{paras:sec.querySelectorAll('.wadv p').length,lines:tg?tg.querySelectorAll('.wadvline').length:0,text:tg&&tg.querySelector('.wadvline')?tg.querySelector('.wadvline').textContent:null}})()"),
    {paras:0,lines:1,text:'Легке кардіо й рухи в суглобах, які сьогодні працюють'},
    'the warm-up in the workout showed five paragraphs of advice instead of one line under the target');
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);wadvSheet(m.id,0);const n=document.querySelectorAll('#scrim .wadv p').length;closeSheet();return n>=3})()"),true,'the plan\'s day card still opens the full warm-up advice');
  await a.value("(function(){ST.draft.entries.forEach(en=>en.sets.forEach(s=>{if(exTrack(exById(en.exId))==='dur'){s.sec=300}else{s.w=s.w||40;s.reps=s.reps||8;s.rir=s.warm?'':2}s.done=true}));save();return 1})()");
  is(await a.value("routineChanges(ST.draft).filter(c=>c.exId==='s_warm_up'||c.exId==='s_cool_down').length"),0,'the blocks are never offered to the plan');
  const planned=await a.value("ST.draft.entries.filter(en=>!en.wc).map(en=>en.sets.filter(s=>!s.warm).length)");
  const sid=await a.value("(function(){const r=commitSession(ST.draft,{now:Date.now()});return r&&ST.sessions[0].id})()");
  is(await a.value("ST.sessions.find(s=>s.id==='"+sid+"').entries.filter(en=>!en.wc).map(en=>workSets(en).length)"),planned,'the working sets are exactly the planned ones');
  /* By hand: the session with its blocks and the same session without them
     book the same sets to every muscle, the same stimulating reps and the
     same number of sets in its totals. */
  is(await a.value("(function(){const s=ST.sessions.find(x=>x.id==='"+sid+"'), w=Object.assign({},s,{entries:s.entries.filter(en=>!en.wc)});"+
    "return[s.entries.filter(en=>en.wc).length,JSON.stringify(sessMuscleRows(s))===JSON.stringify(sessMuscleRows(w)),sessionStats(s).sets===sessionStats(w).sets,sessionStats(s).stim===sessionStats(w).stim]})()"),
    [2,true,true,true],'the two blocks are kept in the session and count as no sets: not to a muscle, not in the totals, not in stimulus');

  /* Skipped for one workout: the answer stays. */
  /* Day 1 is done now, so the start would ask "this day again?": begin it directly. */
  await a.value("(function(){ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));return 1})()");
  must(await a.value("ST.draft.entries.filter(en=>en.wc).length")===2,'the new workout should carry both blocks');
  await a.screen("NAV=[{screen:'log',params:{}}];TAB='train';render()",'[data-wcskip]');
  await p.click('[data-wcskip]'); await p.waitForTimeout(150);
  is(await a.value("ST.draft.entries.filter(en=>en.wc).map(en=>en.wc)"),['cool'],'the warm-up skipped for today: gone from this workout');
  is(await a.value("ST.settings.warmCool"),true,'and the standing answer is still yes');
  await a.value("(ST.draft=null,save(),1)");

  /* An imported plan (Hevy / PDF, data/program-import.js) gets the same advice. */
  const imp=await a.value("(function(){const p=draftToPlan({name:'Imported',days:[{name:'Legs',items:[{on:true,exId:'s_back_squat',sets:3,repLow:5,repHigh:8},{on:true,exId:'s_seated_leg_curl',sets:3,repLow:10,repHigh:12}]}]});return warmupAdvice(p.days[0]).lines.map(l=>l.k)})()");
  is([imp[0],imp.indexOf('wadv.legs')>=0],['wadv.genLower',true],'an imported plan: the squat day gets the heavy lower-body warm-up');

  is(a.clean(),true,'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
