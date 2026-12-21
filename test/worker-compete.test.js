/* OVERHUMAN — friend competitions on the server (worker/compete.js), through the
   real Worker over the real schema (test/worker-harness.js).

   Ivan, 20 Dec: the board and Compare read only what friends already share; the
   weekly plan travels only with its own consent («Лише за згодою.»), the server
   refuses it without one, and withdrawing it deletes what the server holds.

     1. no session → 401; the plan without consent → 403 consent.plan, nothing kept;
     2. with consent the plan is kept, friends read it; withdrawn → deleted, and
        a friend no longer gets it;
     3. the board holds me and my accepted friends only: not a stranger, not a
        follower, not someone blocked; a warm-up set never reaches it; a
        workout I reported is not in it;
     4. Compare: a friend's heaviest working set of each lift over ALL their
        shared workouts (warm-ups and an assisted movement's help left out);
        someone I cannot see is 404;
     5. erasing the account takes its plan rows (worker/account.js).

     node test/worker-compete.test.js                                        */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), taras=W.user('taras','Taras'), stranger=W.user('stranger','Stranger'), blocked=W.user('blocked','Blocked');
  const day=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
  const monday=(()=>{const d=new Date();d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)})();
  /* the payload exactly as data/api.js toPayloadEx sends it: every set with w, r, k (w warm-up) and pr */
  const post=(who,id,date,ex)=>W.call('POST','workouts',{workouts:[{id,date,title:'Day',duration_min:60,volume_kg:1000,sets:6,payload:{exercises:ex}}]},who);
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  await friends(ivan,masha); await friends(ivan,blocked);
  await W.call('POST','follow',{handle:'ivan'},taras);
  await post(masha,'m1',day(40),[{id:'s_bench_press',sets:2,rows:[{w:40,r:10,k:'w',pr:0},{w:80,r:5,k:'',pr:0},{w:85,r:3,k:'',pr:1}]},
                                 {id:'s_assisted_pull_up',sets:1,asst:1,rows:[{w:30,r:8,k:'',pr:0}]}]);
  await post(masha,'m2',day(1),[{id:'s_bench_press',sets:1,rows:[{w:120,r:1,k:'w',pr:0},{w:82.5,r:5,k:'',pr:0}]}]);
  await post(stranger,'s1',day(1),[{id:'s_bench_press',sets:1,rows:[{w:200,r:1,k:'',pr:1}]}]);
  await post(blocked,'b1',day(1),[{id:'s_bench_press',sets:1,rows:[{w:100,r:1,k:'',pr:0}]}]);
  await post(taras,'t1',day(1),[{id:'s_bench_press',sets:1,rows:[{w:100,r:1,k:'',pr:0}]}]);
  await W.call('POST','blocks',{handle:'blocked'},ivan);

  await t('no session: the three routes are 401',async()=>{
    for(const [m,p,b] of [['GET','compete'],['GET','compete/vs?handle=masha'],['POST','compete/plan',{weeks:[]}]])is((await W.call(m,p,b)).status,401,m+' '+p);
  });
  await t('the plan without its consent is refused and nothing is kept',async()=>{
    const r=await W.call('POST','compete/plan',{weeks:[{week:monday,sets:50,sessions:4}]},masha);
    is([r.status,r.data.error],[403,'consent.plan']);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM compete_plan').get().n,0,'rows kept without consent');
  });
  await t('with consent the plan is kept and a friend reads it as sets and workouts',async()=>{
    is((await W.call('POST','consents',{kind:'plan',granted:true,v:'1'},masha)).status,200);
    is((await W.call('POST','compete/plan',{weeks:[{week:monday,sets:50,sessions:4}]},masha)).data,{saved:1});
    is((await W.call('POST','compete/plan',{weeks:[{week:monday,sets:'50',sessions:4}]},masha)).status,400,'a malformed week');
    const m=(await W.call('GET','compete',undefined,ivan)).data.people.find(p=>p.handle==='masha');
    is(m.plan,{[monday]:{s:50,n:4}});
  });
  await t('withdrawing the consent deletes the plan; the friend no longer gets it',async()=>{
    is((await W.call('POST','consents',{kind:'plan',granted:false,v:'1'},masha)).status,200);
    is(W.DB.db.prepare("SELECT COUNT(*) AS n FROM compete_plan WHERE user_id=?").get(masha.id).n,0,'rows left after withdrawal');
    is((await W.call('GET','compete',undefined,ivan)).data.people.find(p=>p.handle==='masha').plan,{});
    is((await W.call('POST','compete/plan',{weeks:[{week:monday,sets:50,sessions:4}]},masha)).status,403,'accepted after withdrawal');
  });
  await t('the board: me and my friends; no stranger, follower or blocked person; warm-ups left out',async()=>{
    const ppl=(await W.call('GET','compete?since='+day(60),undefined,ivan)).data.people;
    is(ppl.map(p=>p.handle).sort(),['ivan','masha']);
    const m=ppl.find(p=>p.handle==='masha');
    is(m.w.map(w=>w.d),[day(40),day(1)]);
    is(m.w[1].x,[['s_bench_press',[[82.5,5,0]],0]],'the warm-up of 120 reached the board');
    is(m.w[0].x[1],['s_assisted_pull_up',[[30,8,0]],1],'the assisted flag');
  });
  await t('since: older workouts are not sent',async()=>{
    const m=(await W.call('GET','compete?since='+day(10),undefined,ivan)).data.people.find(p=>p.handle==='masha');
    is(m.w.map(w=>w.d),[day(1)]);
  });
  await t('a workout I reported is not on my board',async()=>{
    is((await W.call('POST','reports',{kind:'workout',id:'m2',reason:'spam'},ivan)).status,200);
    const m=(await W.call('GET','compete?since='+day(60),undefined,ivan)).data.people.find(p=>p.handle==='masha');
    is(m.w.map(w=>w.d),[day(40)]);
  });
  await t('Compare: the heaviest working set of all shared workouts; warm-ups and help left out',async()=>{
    const r=(await W.call('GET','compete/vs?handle=ivan',undefined,masha)).data;
    is(r.them.handle,'ivan');
    const v=(await W.call('GET','compete/vs?handle=masha',undefined,taras));
    is(v.status,404,'a follower of Ivan, not of Masha, compared with her');
    const s=(await W.call('GET','compete/vs?handle=masha',undefined,W.user('olya','Olya'))).status;
    is(s,404,'a stranger compared with Masha');
    await friends(taras,masha);
    is((await W.call('GET','compete/vs?handle=masha',undefined,taras)).data.best,[['s_bench_press',85]],'85 × 3 is her heaviest working set (40 and 120 were warm-ups; 30 was help)');
    is((await W.call('GET','compete/vs?handle=blocked',undefined,ivan)).status,404,'someone blocked');
  });
  await t('erasing the account takes its plan rows',async()=>{
    W.DB.db.prepare('INSERT INTO compete_plan (user_id,week,sets,sessions,at) VALUES (?,?,?,?,?)').run(taras.id,monday,30,3,1);
    const ERASE=require('../worker/account.js').ERASE;
    ok((ERASE||[]).some(e=>e[0]==='compete_plan'),'compete_plan is not erased with the account');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
