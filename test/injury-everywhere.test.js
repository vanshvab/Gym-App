/* OVERHUMAN — an injury counts on every way a movement can reach a workout
   (Ivan, 24 Dec: injuries in training matter; every path, and where nothing fits
   the place stays empty, never a similar movement).

   Four marks, each on a movement chosen by hand from anatomy, not read off the code:
     knee, an injury          squats, leg press and leg extension bend the loaded knee
     shoulder, a sore place   overhead press and lateral raise are the shoulder's own work
     right arm out            nothing that needs both hands: bench, row, curl
     a forbidden movement     Bench Press itself
   A path is first run with nothing marked and must offer one of these movements: a path
   that never offers one would prove nothing. Then it is run with the mark, and none of
   them may come with sets to do. Where a workout loses a movement its place stays:
   as many entries as before.

     node test/injury-everywhere.test.js
*/
const {boot}=require('./probe.js');
const zlib=require('zlib');
let pass=0,fail=0;
const ok=(name,c,why)=>{if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}};

(async()=>{
  const sent=[];
  const wire=async page=>{await page.route('**/api/**',async route=>{const q=route.request();
    sent.push([new URL(q.url()).pathname,q.url(),q.postData()||'']);
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,pick:[],rev:1})})})};
  const P=await boot({lang:'en',seed:'lifter',wire,state:"CL().consent={sync:{granted:true,at:Date.now()}};ST.settings.research={v:'yes',at:1};"});
  const r=await P.page.evaluate(()=>{
    const SNAP=JSON.stringify(ST), out=[], one={};
    const reset=()=>{const n=JSON.parse(SNAP);Object.keys(ST).forEach(k=>delete ST[k]);Object.assign(ST,n);ST.draft=null;save();NAV=[]};
    const MARK={
      'an injured knee':[()=>{injuriesEdit().push({area:'knee',how:'tear',since:today(),off:[]})},
        ['s_back_squat','s_front_squat','s_leg_press','s_leg_extension','s_hack_squat','s_bulgarian_split_squat']],
      'a sore shoulder':[()=>{painAdd('shoulder');closeSheet()},['s_overhead_press','s_lateral_raise','s_dumbbell_shoulder_press']],
      'an arm out':[()=>{limbsOut().push({limb:'arm',side:'r',since:today()})},['s_bench_press','s_barbell_row','s_barbell_curl']],
      'a forbidden movement':[()=>{exHurts('s_bench_press',swapArea('s_bench_press'))},['s_bench_press']]
    };
    const slots=days=>[].concat(...days.map(d=>d.slots.map(s=>s.exId)));
    const active=()=>ST.mesos.find(m=>m.active);
    /* [what has sets to do, how many places the workouts have] */
    const work=m=>{const a=[];let n=0;m.days.forEach((d,i)=>{ST.draft=null;beginDay(m,i,2);
      ST.draft.entries.forEach(e=>{n++;if(e.sets.length)a.push(e.exId)});ST.draft=null});return{ids:a,n}};
    const five=['Bench Press','Back Squat','Overhead Press','Barbell Row','Barbell Curl'];
    const PATHS={
      'ready programmes':()=>({ids:[].concat(...(typeof PROGRAMS!=='undefined'?PROGRAMS:PROGS).map(p=>slots(progSeed(p.id,'library').days)))}),
      'a ready programme on other days':()=>({ids:[].concat(...['ul4','fb3','ppl6'].map(id=>[2,3,4,5].map(n=>{editProgram(id);mbDays(n);return slots(MB.days)})).flat())}),
      'first movements of an empty workout':()=>{ST.sessions=[];const h=fsBlank();return{ids:[...h.matchAll(/addEntry\('([^']+)'/g)].map(m=>m[1])}},
      'a workout of the running plan':()=>work(active()),
      'a block repeated':()=>work(repeatMeso(active())),
      'a past workout repeated':()=>{const ids=[];ST.sessions.slice(0,6).forEach(s=>{ST.draft=null;freeAgain(s.id);if(ST.draft)ST.draft.entries.forEach(e=>{if(e.sets.length)ids.push(e.exId)})});ST.draft=null;return{ids}},
      'a programme from a friend or a trainer':()=>work(shareTake(JSON.parse(JSON.stringify(sharePackOf('plan',active().id,false))),'sh1')[0]),
      'an imported programme':()=>{const it=five.map(n=>({name:n,sets:3,repLow:8,repHigh:12}));const d=programDraft({name:'F',days:[{name:'A',items:it,exercises:it}]});
        d.days.forEach(x=>x.items.forEach(i=>{i.on=true}));return work(startPlan(draftToPlan(d)).meso)},
      'a record block already running':()=>{const m=active(),L=['s_bench_press','s_back_squat','s_overhead_press'];
        m.peak={lifts:L,weeks:3,start:today(),test:addDays(today(),21),base:{s_bench_press:110,s_back_squat:140,s_overhead_press:65},put:{},reps:1,at:Date.now()};
        L.forEach((id,i)=>{m.peak.put[id]={di:i%m.days.length,si:0,was:null}});return work(m)}
    };
    Object.keys(PATHS).forEach(p=>Object.keys(MARK).forEach(k=>{
      const [mark,bad]=MARK[k];let x;
      try{reset();const free=PATHS[p]();reset();mark();const got=PATHS[p]();
        const hit=a=>[...new Set(a.ids.filter(i=>bad.includes(i)))];
        x={had:hit(free),still:hit(got),n0:free.n,n1:got.n};
      }catch(e){x={err:e.message.slice(0,200)}}
      try{closeSheet()}catch(e){}
      out.push([p,k,x])}));

    const safe=(k,f)=>{reset();try{one[k]=f()}catch(e){one[k]={err:e.message.slice(0,200)}}try{closeSheet()}catch(e){}};
    const knee=()=>injuriesEdit().push({area:'knee',how:'tear',since:today(),off:[]});
    const start=()=>{const m=active();beginDay(m,m.days.findIndex(d=>d.slots.some(s=>s.exId==='s_bench_press')),2);return ST.draft.entries.findIndex(e=>e.exId==='s_bench_press')};
    safe('forbidOne',()=>{exHurts('s_bench_press',swapArea('s_bench_press'));return{off:!!exBlocked('s_bench_press'),
      alsoOff:['s_pec_deck','s_cable_fly','s_push_up','s_dumbbell_bench_press'].filter(i=>exById(i)&&exBlocked(i))}});
    safe('hurtsList',()=>{const ei=start();go('hurt',{ei});hurtSwap(ei);const n=document.querySelectorAll('#swlist .k-row').length,to=SWAP_UI.rule[0].id;swapTake(to);const e=ST.draft.entries.find(x=>x.exId===to);return e&&e.sets.length?n:0});
    safe('markLive',()=>{const m=active();beginDay(m,m.days.findIndex(d=>d.slots.some(s=>s.exId==='s_overhead_press')),2);const n=ST.draft.entries.length;painAdd('shoulder');
      return{n0:n,n1:ST.draft.entries.length,still:ST.draft.entries.filter(e=>e.exId==='s_overhead_press'&&e.sets.some(s=>!s.done)).length,had:active().days.some(d=>d.slots.some(s=>s.exId==='s_overhead_press'))}});
    safe('kept',()=>{injuriesEdit().push({area:'shoulder',how:'tweak',since:today(),off:[]});return fixDay([{exId:'s_lateral_raise',sets:3},{exId:'s_overhead_press',sets:3}]).slots.map(s=>s.exId)});
    safe('limbNote',()=>{limbsOut().push({limb:'arm',side:'r',since:today()});return fixesNote(fixPlan([{name:'a',slots:[{exId:'s_bench_press'},{exId:'s_leg_press'}]}]).notes).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')});
    safe('weekly',()=>{const m=active();m.weeks=8;m.days.forEach(d=>d.slots.forEach(s=>{while(s.ws.length<8)s.ws.push(s.ws[s.ws.length-1])}));
      const f={volume:['sdelt','quads'].map(k=>({m:k,v:1,mev:lm(k).mev,mrv:lm(k).mrv})),sessions:{done:3},easy:[],to:'2000-01-01'};
      const ups=()=>[].concat(...weeklyDecisions(f).filter(d=>d.kind==='setsUp').map(d=>d.items.map(i=>i.m)));
      const a=ups();painAdd('shoulder');return{free:a,marked:ups()}});
    safe('peakPick',()=>{const b=ST.sessions.find(s=>s.entries.some(e=>e.exId==='s_bench_press'));
      for(let i=1;i<9;i++){const c=JSON.parse(JSON.stringify(b));c.id='x'+i;c.date=addDays(today(),-i*3);c.mesoId=null;ST.sessions.push(c)}save();
      const get=()=>{const c=peakCands().find(x=>x.id==='s_bench_press');return!!(c&&c.ok)};const a=get();limbsOut().push({limb:'arm',side:'r',since:today()});return{free:a,marked:get()}});
    ['run','bike'].forEach(sp=>safe('cal_'+sp,()=>{knee();const d=addDays(today(),1),e=calPut({date:d,sport:sp,kind:'easy',dur:40});
      const h=(calDayHtml(d,calItems(d,d,'all'),true)+viewCalItem({id:e.id})).replace(/<[^>]+>/g,' '), n=INJURY_AREAS.knee.n;return h.includes(n)||h.includes(tr(n))}));
    /* guards: these hold today and must go on holding */
    safe('swapRules',()=>{knee();const p=swapPlan('s_back_squat',{});return p.exact.concat(p.near).map(c=>c.id)});
    safe('aiPool',()=>{knee();return[].concat(...Object.values(draftPool({goal:'bulk',days:4,min:60,level:'mid',prio:[]})).map(x=>x.ex))});
    safe('aiAnswer',()=>{knee();return slots(draftCheck([{name:'A',slots:['s_back_squat','s_leg_press','s_bench_press'].map(x=>({exId:x,sets:3,repLow:8,repHigh:12}))}],{goal:'bulk',days:1,min:60,level:'mid',prio:[]},{src:'ai'}).days)});
    reset();
    return{out,one};
  });
  /* The first movements offered hold none of the shoulder's own (screen-onboard-start.js, FS_COMMON). */
  const NONE=['first movements of an empty workout|a sore shoulder'];
  r.out.forEach(([p,k,x])=>{
    if(x.err){ok(p+' respects '+k,false,x.err);return}
    if(!x.had.length&&NONE.includes(p+'|'+k))return;
    if(!x.had.length){ok(p+' respects '+k,false,'the case proves nothing: the path offers none of the movements');return}
    ok(p+' respects '+k,!x.still.length&&(x.n0==null||x.n1===x.n0),x.still.length?'still offers '+x.still.join(', '):x.n0+' places became '+x.n1);
  });
  const o=r.one, js=JSON.stringify, KNEE=['s_back_squat','s_front_squat','s_leg_press','s_leg_extension','s_hack_squat','s_bulgarian_split_squat'];
  ok('forbidding Bench Press leaves the other chest movements alone',o.forbidOne.off&&o.forbidOne.alsoOff.length===0,js(o.forbidOne));
  ok('after "It hurts" in a workout there is something to choose',o.hurtsList>0,js(o.hurtsList));
  ok('a mark made during a workout reaches the movements not yet done',o.markLive.had&&!o.markLive.still&&o.markLive.n1===o.markLive.n0,js(o.markLive));
  ok('a day that has nothing left for a sore shoulder keeps no shoulder press',Array.isArray(o.kept)&&!o.kept.some(i=>['s_overhead_press','s_lateral_raise'].includes(i)),js(o.kept));
  ok('the note about a limb names a reason',!/:\s*\)/.test(o.limbNote)&&!o.limbNote.err,js(o.limbNote));
  ok('the weekly report adds no sets to a sore shoulder',!!(o.weekly.free||[]).includes('sdelt')&&!o.weekly.marked.includes('sdelt'),js(o.weekly));
  ok('a record block is not offered on the bench with an arm out',o.peakPick.free===true&&o.peakPick.marked===false,js(o.peakPick));
  ok('a planned run says the knee is marked',o.cal_run===true,js(o.cal_run));
  ok('a planned ride says the knee is marked',o.cal_bike===true,js(o.cal_bike));
  ok('the swap list offers no knee movement with an injured knee',Array.isArray(o.swapRules)&&!o.swapRules.some(i=>KNEE.includes(i)),js(o.swapRules));
  ok('the AI is given no knee movement with an injured knee',o.aiPool.length>10&&!o.aiPool.some(i=>KNEE.includes(i)),js(o.aiPool));
  ok('an AI answer with a knee movement loses it',o.aiAnswer.includes('s_bench_press')&&!o.aiAnswer.some(i=>KNEE.includes(i)),js(o.aiAnswer));

  /* One mark, one movement; an older mark is asked about once and never loosened by itself. */
  const m1=await P.page.evaluate(()=>{
    ST.profile.inj=[];ST.profile.limb=[];ST.draft=null;exHurts('s_bench_press','chestA');
    const one=[!!exBlocked('s_bench_press'),!!exBlocked('s_incline_dumbbell_press')];
    ST.profile.inj=[{area:'chestA',since:'2026-01-02',off:['s_bench_press']}];
    const old=!!exBlocked('s_incline_dumbbell_press'),ask=injWide().length;injNarrow(0,true);
    const nar=[!!exBlocked('s_bench_press'),!!exBlocked('s_incline_dumbbell_press'),injWide().length];
    injMark('chestA');const wide=!!exBlocked('s_incline_dumbbell_press');
    /* the plan is the person's: a marked movement keeps its place in it, and its sets are back with the mark gone */
    const m=ST.mesos.find(x=>x.active),before=js(m.days);function js(x){return JSON.stringify(x)}
    beginDay(m,m.days.findIndex(d=>d.slots.some(s=>s.exId==='s_bench_press')),2);
    const e=()=>ST.draft.entries.find(x=>x.exId==='s_bench_press'),held=[!!e().pain,e().sets.length],ch=routineChanges(ST.draft).length;
    ST.profile.inj=[];hurtSync();
    return{one,old,ask,nar,wide,held,ch,plan:before===js(m.days),back:[!!e().pain,e().sets.length>0]};
  });
  ok('one painful movement shuts that movement and not the whole place',m1.one[0]&&!m1.one[1],js(m1.one));
  ok('a mark made before still shuts the place until the person answers, and is asked about once',m1.old&&m1.ask===1&&m1.nar[0]&&!m1.nar[1]&&m1.nar[2]===0,js(m1));
  ok('marking the place after one movement shuts the place',m1.wide);
  ok('a marked movement of the own plan keeps its place, the plan is untouched and the sets return with the mark gone',m1.held[0]&&!m1.held[1]&&m1.ch===0&&m1.plan&&!m1.back[0]&&m1.back[1],js(m1));

  /* A mark taken off: the person types the first weight (Ivan, 24 Dec). Before the break: 85 kg. */
  const b1=await P.page.evaluate(()=>{
    const id='s_bench_press',m=ST.mesos.find(x=>x.active),di=m.days.findIndex(d=>d.slots.some(s=>s.exId===id));
    ST.draft=null;ST.profile.injBack={};
    const go1=()=>{ST.draft=null;beginDay(m,di,2);const en=ST.draft.entries.find(x=>x.exId===id),ei=ST.draft.entries.indexOf(en),el=document.getElementById('sw_'+ei+'_'+(en.sets.length-1));
      return{w:en.sets.map(s=>s.w),tgt:en.tgt.w,guess:setGuess(en,en.sets.length-1).w,box:el?[el.value,el.placeholder]:null,txt:(document.querySelector('.back-first')||{}).textContent||''}};
    ST.profile.inj=[{area:'chestA',how:'tweak',since:today(),off:[]}];injDrop(0);const slip=backAt(id);
    ST.profile.inj=[{area:'chestA',how:'tweak',since:addDays(today(),-20),off:[]}];injDrop(0);closeSheet();
    const was=backAt(id).was,first=go1();
    const old=ST.sessions.slice();
    const add=(day,w)=>ST.sessions.push({id:'x'+day,date:addDays(today(),day),started:1,mesoId:m.id,week:2,dayIdx:di,entries:[{exId:id,sets:[{w,reps:12,rir:4,done:true}],tgt:{w,reps:8,rir:2,lo:6,hi:10}}]});
    Object.values(ST.profile.injBack)[0].from=addDays(today(),-10);add(-7,40);const wk1=suggestLoad(id,m,2,{dayIdx:di}).w,max=peakCands().find(c=>c.id===id).why;
    ST.sessions=old.slice();Object.values(ST.profile.injBack)[0].from=addDays(today(),-40);add(-28,40);const later=backAt(id);
    /* whose weight: this person's own last one in this very movement. Two movements, then another person's history. */
    const line=(ex,w)=>{ST.profile.injBack={};ST.sessions=[{id:'own',date:addDays(today(),-20),started:1,entries:[{exId:'s_bench_press',sets:[{w:w[0],reps:8,rir:2,done:true}]},{exId:'s_incline_dumbbell_press',sets:[{w:w[1],reps:8,rir:2,done:true}]}]}];
      ST.profile.inj=[{area:'chestA',how:'tweak',since:addDays(today(),-10),off:[]}];injDrop(0);closeSheet();
      const e=document.createElement('div');e.innerHTML=backBlock({exId:ex,sets:[]});return e.textContent.replace(/\D+/g,' ').trim()};
    const own=[line('s_bench_press',[62.5,22]),line('s_incline_dumbbell_press',[62.5,22]),line('s_bench_press',[40,12]),line('s_overhead_press',[40,12])];
    ST.sessions=old;ST.profile.injBack={};ST.draft=null;save();
    return{slip,was,first,wk1,max,later,own};
  });
  ok('a mark tapped by mistake and taken off the same day asks for nothing',b1.slip===null);
  ok('the first weight after a mark is empty, never put in, and the weight before the break is shown',
    b1.first.w.every(w=>w==='')&&!b1.first.tgt&&b1.first.guess===''&&b1.first.box&&b1.first.box.join('')===''&&b1.was.w>0&&b1.first.txt.includes(String(b1.was.w)),js(b1.first)+js(b1.was));
  ok('the weight named is the person\'s own last one in that very movement, and none is named where they never lifted it',js(b1.own)===js(['62 5','22','40','']),js(b1.own));
  ok('for the first weeks no more than the weight typed is suggested, and no maximum',b1.wk1===40&&b1.max==='back',js([b1.wk1,b1.max]));
  ok('four weeks after the first workout the usual rules go on alone',b1.later===null,js(b1.later));

  /* The diagnosis goes nowhere but the person's own account copy. Each sender is the real one; the wire is read. */
  sent.length=0;
  await P.page.evaluate(async()=>{
    injuriesEdit().push({area:'knee',how:'dx',since:addDays(today(),-20),off:['s_leg_extension'],dx:'CANARY-DX L4-L5',clinic:true});
    const s=ST.sessions[0];s.jp={};s.jpj={};s.entries.forEach(e=>{s.jp[e.exId]=2;s.jpj[e.exId]='elbow'});save();
    const f=weeklyFacts(weekStart(addDays(today(),-7)));
    await aiWeekly(f,weeklyDecisions(f));
    await aiSwapRank('s_barbell_row',swapCandidates('s_barbell_row',{}));
    await aiDraft({goal:'bulk',days:4,min:60,level:'mid',prio:[]});
    for(const x of coach()){const b=explainBrief(x);if(b)await api('ai/explain',{method:'POST',body:{brief:b,lang:'en'}})}
    await cloudPush(true);
    const m=ST.mesos.find(x=>x.active);await api('share/link',{method:'POST',body:{ref:m.id,pack:sharePackOf('plan',m.id,true)}});
    await researchSend(true);
    try{await syncNow()}catch(e){}
    await new Promise(z=>setTimeout(z,2500));
  });
  const open=b=>{try{const j=JSON.parse(b);if(j.enc==='gzip64')return zlib.gunzipSync(Buffer.from(j.data,'base64')).toString()}catch(e){}return b};
  const got={};sent.forEach(([p,u,b])=>{const x=u+open(b);(got[p]=got[p]||[]).push(/CANARY/.test(x)?'DX':/"jpj?":|"clinic"|"inj":|elbow/.test(x)?'INJURY':'')});
  ok('the account copy does carry the injury, so the canary is alive',(got['/api/state']||[]).includes('DX'),Object.keys(got).join(' '));
  [['the AI weekly report','/api/ai/weekly'],['the AI plan','/api/ai/draft'],['the AI explanation','/api/ai/explain'],
   ['the feed','/api/workouts'],['a shared programme','/api/share/link'],['research','/api/research'],['the AI order of a swap','/api/ai/swap']].forEach(([n,p])=>
    ok(n+' carries no diagnosis and no sore joint',!!got[p]&&!got[p].some(Boolean),got[p]?js(got[p]):'nothing was sent to '+p));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
