/* OVERHUMAN — one post, whole (GET workout, worker/index.js), against the real
   Worker and the real schema (test/worker-harness.js). Ivan, 15 Dec: «Екран 1,
   як у Hevy» — the post screen shows every set; the sets go only to whoever may
   already see the workout.

   WHAT THIS CHECKS
     - a private account's post: no session 401; a stranger, a follower still
       waiting and someone blocked get 404 (nobody by that id), never the sets;
       an accepted follower and a friend get every set;
     - each set is only {w, r, k, pr}: anything else the phone put in (a body
       weight, a note) is not served; a body-weight movement is marked `bw` and
       its weight is the added kilos as sent;
     - the feed carries the movements' names and set counts, never the sets;
     - who else liked it: up to three, never the reader, never anyone blocked. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const owner=W.user('owner','Owner'), stranger=W.user('stranger','Stranger'), waiting=W.user('waiting','Waiting');
  const fan=W.user('fan','Fan'), friend=W.user('friend','Friend'), rude=W.user('rude','Rude');
  await W.call('POST','social/me',{vis:'approve',at:Date.now()},owner);
  await W.call('POST','friends/request',{handle:'friend'},owner);
  await W.call('POST','friends/respond',{handle:'owner',accept:true},friend);
  await W.call('POST','follow',{handle:'owner'},waiting);
  await W.call('POST','follow',{handle:'owner'},fan);
  await W.call('POST','follow/respond',{handle:'fan',accept:true},owner);
  await W.call('POST','follow',{handle:'owner'},rude);
  await W.call('POST','follow/respond',{handle:'rude',accept:true},owner);
  /* what the phone sends (data/api.js toPayloadEx), plus two things it must not serve */
  const today=new Date().toISOString().slice(0,10);
  await W.call('POST','workouts',{workouts:[{id:'wp',date:today,title:'Upper',duration_min:104,volume_kg:7104,sets:6,payload:{stim:67,prs:1,exercises:[
    {id:'s_bench_press',name:'Bench Press',sets:3,rows:[{w:14,r:12,k:'w',pr:0},{w:28.5,r:10,k:'',pr:1,note:'felt easy'},{w:28,r:9,k:'',pr:0},{w:28,r:7,k:'f',pr:0}]},
    {id:'s_pull_up',name:'Pull Up',sets:3,bw:1,bodyweight:82,rows:[{w:10,r:8,k:'',pr:0,bw:82},{w:0,r:7,k:'d',pr:0},{w:10,r:6,k:'x',pr:'yes'}]},
  ]}}]},owner);
  const get=(who)=>W.call('GET','workout?id=wp',undefined,who);

  await t('no session: 401',async()=>{is((await W.call('GET','workout?id=wp')).status,401)});
  await t('a private post\'s sets are not served to someone not approved',async()=>{
    for(const [who,name] of [[stranger,'a stranger'],[waiting,'a follower still waiting']]){
      const r=await get(who);
      is(r.status,404,name);ok(!r.data.workout,name+' got the post');
    }
    is((await W.call('GET','workout?id=nope',undefined,fan)).status,404,'an id nobody has');
  });
  await t('an accepted follower and a friend get every set, each only weight, reps, kind and record',async()=>{
    for(const who of [fan,friend]){
      const w=(await get(who)).data.workout;
      is(w.exercises.map(x=>x.rows),[
        [{w:14,r:12,k:'w',pr:0},{w:28.5,r:10,k:'',pr:1},{w:28,r:9,k:'',pr:0},{w:28,r:7,k:'f',pr:0}],
        [{w:10,r:8,k:'',pr:0},{w:0,r:7,k:'d',pr:0},{w:10,r:6,k:'',pr:0}]]);
      is(w.exercises.map(x=>Object.keys(x).sort()),[['id','name','rows','sets'],['bw','id','name','rows','sets']]);
      ok(w.exercises.every(x=>x.bodyweight===undefined&&x.rows.every(r=>r.bw===undefined&&r.note===undefined)),'the body weight or a note was served');
      is([w.title,w.stim,w.ex_n,w.mine],['Upper',67,2,false]);
    }
    is((await get(owner)).data.workout.mine,true);
  });
  await t('the feed carries names and set counts, never the sets',async()=>{
    const f=(await W.call('GET','feed',undefined,fan)).data.feed.find(x=>x.id==='wp');
    is(f.exercises,[{id:'s_bench_press',name:'Bench Press',sets:3},{id:'s_pull_up',name:'Pull Up',sets:3}]);
  });
  await t('who liked it: up to three, never anyone blocked',async()=>{
    for(const who of [fan,friend,rude,owner])await W.call('POST','likes',{workout_id:'wp'},who);
    const f=(await get(fan)).data.workout;
    is(f.likers.map(x=>x.handle).sort(),['friend','owner','rude'],'the reader is told of the others, not of themselves');
    is([f.likes,f.liked],[4,true]);
    await W.call('POST','blocks',{handle:'rude'},fan);
    const w=(await get(fan)).data.workout;
    ok(w.likers.every(x=>x.handle!=='rude'),'a blocked person among those who liked it');
    is((await W.call('GET','workout?id=wp',undefined,rude)).status,200,'the block is between fan and rude, not the owner');
    await W.call('POST','blocks',{handle:'rude'},owner);
    is((await W.call('GET','workout?id=wp',undefined,rude)).status,404,'someone the owner blocked');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
