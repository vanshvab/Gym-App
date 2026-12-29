/* OVERHUMAN — who is told that a person has Pro (worker/billing.js proAmong; Ivan, 25 Dec: the violet frame).

   Through the real Worker and the real schema. Held here: friends, the feed, the post, the chats and a conversation say
   yes or no and nothing else; a request, a stranger and someone blocked get no answer at all; nobody has it before the
   launch or without one; it is gone the moment Pro ends; and the answer is the same one entitlement gives.

     node test/worker-pro-people.test.js                                       */
const path=require('path');
const {boot,ROOT}=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message))}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const DAY=864e5, day=ms=>new Date(ms).toISOString().slice(0,10), AGO=day(Date.now()-200*DAY);
(async()=>{
  const B=await import(path.join(ROOT,'worker/billing.js'));
  /* launched 200 days ago: the free months are over and the testers' 30 places are taken, so Pro is only what is given */
  const stand=async(env,o)=>{
    const W=await boot({env:Object.assign({PRO_LAUNCH:AGO,PRO_SPLIT:'1'},env)}), old=Date.now()-300*DAY;
    if(!(o&&o.seats))for(let i=1;i<=30;i++)W.DB.db.prepare('INSERT INTO users (id,email,handle,created_at) VALUES (?,?,?,?)').run('seat'+i,'s'+i+'@example.no','seat'+i,0);
    const u={}; for(const h of ['anna','marta','oleh','lina','bo'])W.DB.db.prepare('UPDATE users SET created_at=? WHERE id=?').run(old,(u[h]=W.user(h)).id);
    await B.billingTables(W.env);
    const gift=(who,end)=>W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,period_end,updated_at) VALUES (?1,?2,'grant',?1,'active',1,?3,1)").run('g'+who.id,who.id,end==null?null:end);
    const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
    const list=async(who)=>Object.fromEntries((await W.call('GET','friends',undefined,who)).data.friends.map(f=>[f.handle,f.pro]));
let n=0;const share=who=>W.DB.db.prepare('INSERT INTO workouts (id,user_id,date,title,payload,created_at) VALUES (?,?,?,?,?,?)').run('w'+(++n),who.id,day(Date.now()),'Legs','{}',Date.now());
    return Object.assign(W,{u,gift,friends,list,share});
  };
  await t('a friend with Pro is marked and one without is not; a request says nothing, whoever asked; a stranger is not on the list',async()=>{
    const W=await stand(),{anna,marta,oleh,lina,bo}=W.u; W.gift(marta);W.gift(lina);W.gift(bo);
    await W.friends(anna,marta);await W.friends(anna,oleh);await W.call('POST','friends/request',{handle:'lina'},anna);await W.call('POST','friends/request',{handle:'anna'},bo);
    is(await W.list(anna),{marta:true,oleh:false,lina:null,bo:null});is(await W.list(oleh),{anna:false});is((await W.call('GET','friends',undefined,null)).status,401)});
  await t('one yes or no, and whether it is Max: no date, price or source goes with it',async()=>{
    const W=await stand(),{anna,marta}=W.u; W.gift(marta,Date.now()+20*DAY);await W.friends(anna,marta);
    const f=(await W.call('GET','friends',undefined,anna)).data.friends[0];
    is(Object.keys(f).sort(),['ava','bio','handle','incoming','last_seen','max','name','pro','since','status']);is([f.pro,f.max],[true,true],'the owner\'s grant is Max')});
  await t('the feed, the post, the chats and the conversation say the same; a stranger gets none of them',async()=>{
    const W=await stand(),{anna,marta,oleh,bo}=W.u; W.gift(marta);await W.friends(anna,marta);await W.friends(anna,oleh);await W.share(marta);await W.share(oleh);
    await W.call('POST','messages',{to:'marta',body:'Hi'},anna);
    const feed=(await W.call('GET','feed',undefined,anna)).data.feed;is(Object.fromEntries(feed.map(p=>[p.handle,p.pro]).sort()),{marta:true,oleh:false});
    const id=feed.find(p=>p.handle==='marta').id;is((await W.call('GET','workout?id='+id,undefined,anna)).data.workout.pro,true);is((await W.call('GET','workout?id='+id,undefined,bo)).status,404);
    const th=(await W.call('GET','messages',undefined,anna)).data.threads;is(Object.fromEntries(th.map(x=>[x.handle,x.pro]).sort()),{marta:true,oleh:false});is(th.every(x=>!('id'in x)),true,'an account id went out');
    is((await W.call('GET','messages?with=marta',undefined,anna)).data.with.pro,true);is((await W.call('GET','messages?with=marta',undefined,bo)).status,403);is((await W.call('GET','feed',undefined,bo)).data.feed,[])});
  await t('someone who was a friend: the old conversation is still there, and says nothing of Pro',async()=>{
    const W=await stand(),{anna,marta}=W.u; W.gift(marta);await W.friends(anna,marta);await W.call('POST','messages',{to:'marta',body:'Hi'},anna);await W.call('DELETE','friends',{handle:'marta'},anna);
    is((await W.call('GET','messages?with=marta',undefined,anna)).data.with.pro,false);is((await W.call('GET','messages',undefined,anna)).data.threads.map(x=>[x.handle,x.pro]),[['marta',false]])});
  await t('Pro that ended a second ago is gone, and one taken back too',async()=>{
    const W=await stand(),{anna,marta,oleh}=W.u; W.gift(marta,Date.now()-1000);W.gift(oleh);await W.friends(anna,marta);await W.friends(anna,oleh);is(await W.list(anna),{marta:false,oleh:true});
    W.DB.db.prepare('UPDATE billing_subs SET ended_at=? WHERE user_id=?').run(Date.now()-1,oleh.id);is(await W.list(anna),{marta:false,oleh:false})});
  await t('without a launch date, or before the day, nobody is marked',async()=>{
    for(const v of ['','2099-01-01']){const W=await stand({PRO_LAUNCH:v}),{anna,marta}=W.u;W.gift(marta);await W.friends(anna,marta);is(await W.list(anna),{marta:false},v)}});
  await t('it is entitlement\'s own answer for every kind of account: a tester, the first after them, a gift, a sandbox payment, the owner, one from before the launch and a new one',async()=>{
    let apart=0;
    for(const launch of [AGO,day(Date.now()-40*DAY),day(Date.now()-5*DAY)]){
      const W=await stand({PRO_LAUNCH:launch,STRIPE_SECRET_KEY:'sk_test_madeup'},{seats:true}),all=Object.values(W.u);
      for(let i=1;i<=40;i++){const x=W.user('p'+i);W.DB.db.prepare('UPDATE users SET created_at=? WHERE id=?').run(Date.now()-(41-i)*3*DAY,x.id);all.push(x)}
      const o=W.owner('ivan');all.push(o);W.gift(W.u.bo);
      const sub=(who,test)=>W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,renews,started_at,period_end,test,updated_at) VALUES (?1,?2,'stripe',?1,'active',1,1,?3,?4,1)").run('s'+who.id,who.id,Date.now()+DAY,test);
      sub(all[43],1);sub(all[42],0);W.DB.db.prepare("UPDATE billing_subs SET tier='pro' WHERE user_id=?").run(all[42].id);
      /* a friend's gift is Pro: someone made 33 days ago, past the trial where the launch was 40 days ago */
      W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,period_end,updated_at) VALUES (?1,?2,'friend',?1,'active',1,?3,1)").run('f'+all[35].id,all[35].id,Date.now()+DAY);
      const ids=all.map(x=>x.id),now=Date.now(),got=await B.proAmong(W.env,ids,now),want=[],wantMax=[];for(const id of ids){const e=await B.entitlement(W.env,id,now);if(e.pro)want.push(id);if(e.pro&&e.tier==='max')wantMax.push(id)}
      is(ids.filter(i=>got.has(i)),want,launch);
      /* and which of them are on Max, entitlement's own tier (Ivan, 29 Dec: «надав людям Max, а у них ще досі світиться Pro») */
      is(ids.filter(i=>got.max.has(i)),wantMax,launch+' max');if(!wantMax.length)throw new Error('nobody on Max');apart+=want.length-wantMax.length;
      if(want.length===0||(launch===AGO&&want.length===ids.length))throw new Error('nothing is compared: '+want.length)}
    if(!apart)throw new Error('nobody on Pro alone: Max is never told apart')});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
