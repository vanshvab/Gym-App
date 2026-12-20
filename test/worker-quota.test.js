/* What one account can write for the server to keep, and for other people
   to read, is bounded — run against the real Worker and the real schema
   (test/worker-harness.js). Each limit is named after what it prevents, and
   each is checked against the heaviest real use so a real person never
   meets it.

     node test/worker-quota.test.js                                          */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const MIN=60*1000, DAY=24*3600*1000;
const friends=async(W,a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
/* Moves this person's counted calls back in time, as if they were made earlier. */
const age=(W,who,ms)=>W.DB.db.prepare('UPDATE social_hits SET at=at-? WHERE user_id=?').run(ms,who.id);

t('one account cannot flood a friend with messages: 60 in 10 minutes, then wait',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await friends(W,a,b);
  for(let i=0;i<60;i++)is((await W.call('POST','messages',{to:'bjorn',body:'hei '+i},a)).status,200,'message '+(i+1));
  const r61=await W.call('POST','messages',{to:'bjorn',body:'one more'},a);
  is([r61.status,r61.data.error],[429,'social.many'],'the 61st, as a code the app words in the reader\'s language');
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM messages').get().n,60,'not stored');
  is((await W.call('POST','messages',{to:'anna',body:'svar'},b)).status,200,'the other person still writes');
  age(W,a,11*MIN);
  is((await W.call('POST','messages',{to:'bjorn',body:'later'},a)).status,200,'ten minutes later');
});

t('no more than 1,000 messages a day from one account',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await friends(W,a,b);
  const t0=Date.now();
  for(let i=0;i<1000;i++)W.DB.db.prepare('INSERT INTO social_hits (user_id,kind,at) VALUES (?,?,?)').run(a.id,'msg:1',t0-(i+1)*60*1000);
  is((await W.call('POST','messages',{to:'bjorn',body:'hei'},a)).status,429,'the 1,001st in 24 hours');
});

t('one account cannot flood a workout with comments: 30 in 10 minutes',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await friends(W,a,b);
  await W.call('POST','workouts',{workouts:[{id:'wb1',date:'2026-12-08',title:'Legs',payload:{}}]},b);
  for(let i=0;i<30;i++)is((await W.call('POST','comments',{workout_id:'wb1',body:'bra '+i},a)).status,200,'comment '+(i+1));
  is((await W.call('POST','comments',{workout_id:'wb1',body:'one more'},a)).status,429,'the 31st');
  is(W.DB.db.prepare('SELECT COUNT(*) n FROM comments').get().n,30);
});

t('friend requests are limited to 60 a day, unknown nicknames included',async()=>{
  const W=await boot(), a=W.user('anna');
  for(let i=0;i<5;i++)W.user('real'+i);
  for(let i=0;i<55;i++)is((await W.call('POST','friends/request',{handle:'nobody'+i},a)).status,404,'guess '+(i+1));
  for(let i=0;i<5;i++)is((await W.call('POST','friends/request',{handle:'real'+i},a)).data.status,'pending');
  W.user('late');
  is((await W.call('POST','friends/request',{handle:'late'},a)).status,429,'the 61st call');
  age(W,a,DAY+MIN);
  is((await W.call('POST','friends/request',{handle:'late'},a)).data.status,'pending','a day later');
});

t('no more than 100 of one\'s own friend requests wait for an answer at once',async()=>{
  const W=await boot(), a=W.user('anna'), t0=Date.now();
  for(let i=0;i<100;i++){const u=W.user('p'+i);
    W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'pending',?,?),(?,?,'pending',?,?)").run(a.id,u.id,a.id,t0,u.id,a.id,a.id,t0)}
  W.user('q');
  is((await W.call('POST','friends/request',{handle:'q'},a)).status,429);
  /* Saying yes to someone who asked first is not a new request of one's own. */
  const b=W.user('bjorn'); await W.call('POST','friends/request',{handle:'anna'},b);
  is((await W.call('POST','friends/request',{handle:'bjorn'},a)).data.status,'accepted');
});

/* ---------- the feed's workouts ----------
   One account could post new workout ids without end, each up to 200 KB, and
   fill the database every account shares. The limits are worked out from
   the app's real sends: 40 sessions a call, each a few hundred bytes (the
   real Hevy export in test/fixtures/real, 146 sessions, gives 0.2 KB each);
   a 5-year import is about 1,300–2,500 sessions in a day. */
const WO=(id,payload,date)=>({id,date:date||'2026-12-08',title:'Legs',meso:'M1',week:1,duration_min:55,volume_kg:5000,sets:20,payload:payload||{stim:{quads:4,glutes:2},exercises:[{name:'Squat',sets:4},{name:'Leg press',sets:3}]}});
const rows=(W,who)=>W.DB.db.prepare('SELECT COUNT(*) n FROM workouts WHERE user_id=?').get(who.id).n;
/* Fills the account the way the app does: 40 a call. */
async function post(W,who,from,count){
  let last;
  for(let i=0;i<count;i+=40){
    const batch=[];for(let k=i;k<Math.min(count,i+40);k++)batch.push(WO('w'+(from+k)));
    last=await W.call('POST','workouts',{workouts:batch},who);
    if(last.status!==200)return last;
  }
  return last;
}

t('a 5-year Hevy import (2,600 sessions in one day) is posted whole',async()=>{
  const W=await boot(), a=W.user('anna');
  const r=await post(W,a,0,2600);
  is(r.status,200); is(rows(W,a),2600);
});

t('no more than 5,000 new workouts in a day from one account; the rest wait, unsent',async()=>{
  const W=await boot(), a=W.user('anna');
  /* 4,990 already posted today, written straight in to keep the test fast. */
  const ins=W.DB.db.prepare('INSERT INTO workouts (id,user_id,date,payload,created_at) VALUES (?,?,?,?,?)'), t0=Date.now();
  for(let i=0;i<4990;i++)ins.run('old'+i,a.id,'2026-01-01','{}',t0-1000);
  const batch=[];for(let k=0;k<20;k++)batch.push(WO('n'+k));
  const r=await W.call('POST','workouts',{workouts:batch},a);
  is(r.status,429,'answered so the app keeps them unsent');
  is([r.data.saved,r.data.over.length],[10,10],'what fits is saved');
  is(rows(W,a),5000);
  /* Updating one already posted is not a new one. */
  is((await W.call('POST','workouts',{workouts:[WO('n0',{exercises:[{name:'Squat',sets:5}]})]},a)).status,200);
  W.DB.db.prepare('UPDATE workouts SET created_at=? WHERE user_id=?').run(t0-25*3600*1000,a.id);
  is((await W.call('POST','workouts',{workouts:batch.slice(10)},a)).status,200,'the next day the rest goes');
});

t('no more than 20,000 workouts kept for one account',async()=>{
  const W=await boot(), a=W.user('anna');
  const ins=W.DB.db.prepare('INSERT INTO workouts (id,user_id,date,payload,created_at) VALUES (?,?,?,?,?)');
  for(let i=0;i<19999;i++)ins.run('old'+i,a.id,'2010-01-01','{}',1);
  const r=await W.call('POST','workouts',{workouts:[WO('x1'),WO('x2')]},a);
  is([r.status,r.data.saved,r.data.over],[429,1,['x2']]);
  is(rows(W,a),20000);
});

t('one workout\'s details are capped at 16 KB, and the total at 32 MB an account',async()=>{
  const W=await boot(), a=W.user('anna');
  const big={exercises:Array.from({length:600},(_,i)=>({name:'Exercise number '+i,sets:3}))};
  ok(JSON.stringify(big).length>16*1024,'the fixture is over the cap');
  const r=await W.call('POST','workouts',{workouts:[WO('big',big),WO('ok')]},a);
  is([r.status,r.data.saved,r.data.over],[429,1,['big']]);
  is(W.DB.db.prepare('SELECT id FROM workouts').all().map(x=>x.id),['ok'],'nothing cut and stored half-way');
  const pad='x'.repeat(16000), ins=W.DB.db.prepare('INSERT INTO workouts (id,user_id,date,payload,created_at) VALUES (?,?,?,?,?)');
  for(let i=0;i<2097;i++)ins.run('fill'+i,a.id,'2020-01-01',pad,1);      // 2,097 × 16,000 B = 33,552,000 B, just under 32 MB
  is((await W.call('POST','workouts',{workouts:[WO('one',{note:'y'.repeat(3000)})]},a)).status,429,'over 32 MB in all');
  is((await W.call('POST','workouts',{workouts:[WO('two',{note:'y'.repeat(1000)})]},a)).status,200,'what still fits under it');
});

t('only someone with a copy kept in the account posts to the feed',async()=>{
  const W=await boot(), a=W.user('anna',null,{consent:false});
  const r=await W.call('POST','workouts',{workouts:[WO('w1')]},a);
  is([r.status,r.data.error],[403,'consent.sync']);
  is(rows(W,a),0);
});

t('the person who posted a workout can take it back, with its likes and comments; nobody else can',async()=>{
  const W=await boot(), a=W.user('anna'), b=W.user('bjorn');
  await friends(W,a,b);
  await W.call('POST','workouts',{workouts:[WO('wa1'),WO('wa2')]},a);
  await W.call('POST','likes',{workout_id:'wa1'},b);await W.call('POST','comments',{workout_id:'wa1',body:'bra'},b);
  is((await W.call('DELETE','workouts',{id:'wa1'},b)).status,404,'not his');
  is((await W.call('DELETE','workouts',{id:'nope'},a)).status,404,'not there');
  is(rows(W,a),2);
  is((await W.call('DELETE','workouts',{id:'wa1'},a)).data,{deleted:1});
  is(W.DB.db.prepare('SELECT id FROM workouts').all().map(x=>x.id),['wa2']);
  is(['likes','comments'].map(x=>W.DB.db.prepare('SELECT COUNT(*) n FROM '+x).get().n),[0,0]);
  ok(!(await W.call('GET','feed',undefined,b)).data.feed.some(w=>w.id==='wa1'),'gone from his feed');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
