/* OVERHUMAN — who may write to whom (worker/social.js chat_perms), against the
   real Worker and the real schema (test/worker-harness.js).

   Ivan, 15 Dec: «Всім писати треба лише після підписки», then «має бути
   підписка, потім апрув, потім чат». For everyone: A follows B, B allows A,
   then they write. Under 18, as on Instagram (Ivan, «Це ок»): only people the
   teen follows can even ask, and a message reaches the teen only while the
   teen still follows the sender.

   WHAT THIS CHECKS
     - no follow: a stranger cannot write and cannot ask ("follow first");
     - followed, not allowed: an open account's follow is instant, but a
       message is refused until the person says yes; the request is on the
       person's Friends tab; the one who asked sees "pending";
     - allowed: both can write, the thread is in both lists;
     - taken back: new messages stop both ways, the old ones stay readable;
       an older decision arriving after a newer one does not undo it;
     - a closed account: approving the follow is also the yes;
     - a teen: someone the teen does not follow cannot ask; once the teen
       follows them, ask → yes → write; the teen unfollowing stops it;
     - friends write as before (the chats that exist keep working);
     - the one who asked unfollowing stops it; a block ends the yes; erasing the account erases its rows. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot({gate:false});      // the limits under the 18+ door (test/adults-only.test.js), by themselves
  const anna=W.user('anna','Anna'), bohdan=W.user('bohdan','Bohdan'), closed=W.user('closed','Closed');
  const teen=W.user('teen','Teen Lifter',{born:2009}), ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  const vis=(who,v)=>W.call('POST','social/me',{vis:v,at:Date.now()},who);
  const send=(from,to,body)=>W.call('POST','messages',{to:to.handle,body:body||'hi'},from);
  const thread=(me,other)=>W.call('GET','messages?with='+other.handle,undefined,me);
  const threads=async me=>((await W.call('GET','messages',undefined,me)).data.threads||[]).map(x=>x.handle).sort();
  const chatOf=async(me,other)=>(await W.call('GET','users/lookup?handle='+other.handle,undefined,me)).data.user.chat;
  await vis(bohdan,'all'); await vis(closed,'approve'); await vis(teen,'all'); await vis(anna,'all');

  await t('no session: the new routes are 401',async()=>{
    for(const [m,p,b] of [['POST','chat/ask',{handle:'bohdan'}],['POST','chat/respond',{handle:'anna',allow:true}],['DELETE','chat',{handle:'anna'}]])
      is((await W.call(m,p,b)).status,401,m+' '+p);
  });
  await t('no follow: a stranger can neither write nor ask',async()=>{
    is((await send(anna,bohdan)).status,403,'a message to someone not followed');
    is(await chatOf(anna,bohdan),'follow');
    const r=await W.call('POST','chat/ask',{handle:'bohdan'},anna);
    is([r.status,r.data.error],[403,'chat.follow']);
  });
  await t('followed on an open account, not allowed yet: the message is refused, the ask waits on the Friends tab',async()=>{
    is((await W.call('POST','follow',{handle:'bohdan'},anna)).data,{status:'accepted'},'an open account follows at once');
    is(await chatOf(anna,bohdan),'ask');
    const r=await send(anna,bohdan); is([r.status,r.data.error],[403,'chat.ask'],'a message before the yes');
    is((await W.call('POST','chat/ask',{handle:'bohdan'},anna)).data,{chat:'pending'});
    is(await chatOf(anna,bohdan),'pending');
    is((await W.call('GET','friends',undefined,bohdan)).data.chat_requests.map(x=>x.handle),['anna']);
    is((await send(anna,bohdan)).status,403,'a message while the ask waits');
    is((await send(bohdan,anna)).status,403,'the other way while the ask waits');
    is((await W.call('POST','chat/respond',{handle:'bohdan',allow:true},anna)).status,404,'only the one asked answers');
  });
  const t1=Date.now();
  await t('allowed: both write, and the thread is in both lists',async()=>{
    is((await W.call('POST','chat/respond',{handle:'anna',allow:true,at:t1},bohdan)).data,{chat:'ok'});
    is((await send(anna,bohdan,'hello')).status,200);
    is((await send(bohdan,anna,'hi back')).status,200);
    is(await threads(anna),['bohdan']); is(await threads(bohdan),['anna']);
    const th=(await thread(bohdan,anna)).data;
    is([th.can_send,th.revoke],[true,true],'the one who said yes can take it back');
    is((await thread(anna,bohdan)).data.revoke,false);
    is((await W.call('GET','friends',undefined,bohdan)).data.chat_requests,[],'the answered ask is gone from the tab');
    const mid=(await thread(bohdan,anna)).data.messages.find(m=>m.body==='hello').id;
    is((await W.call('POST','messages/react',{id:mid,emoji:'👍'},bohdan)).status,200,'an allowed chat cannot react to a message');
  });
  await t('taken back: new messages stop both ways; the old ones stay; an older decision does not undo it',async()=>{
    is((await W.call('DELETE','chat',{handle:'anna',at:t1+1000},bohdan)).data,{chat:'no'});
    is((await send(anna,bohdan)).status,403,'a message after the yes was taken back');
    is((await send(bohdan,anna)).status,403,'the other way after it was taken back');
    const th=(await thread(anna,bohdan));
    is(th.status,200,'the old thread is still readable');
    is(th.data.messages.map(m=>m.body),['hello','hi back']);
    is(th.data.can_send,false);
    const mid=th.data.messages.find(m=>m.body==='hi back').id;
    is((await W.call('POST','messages/react',{id:mid,emoji:'👍'},anna)).status,403,'a reaction after the yes was taken back');
    is((await W.call('POST','chat/respond',{handle:'anna',allow:true,at:t1+500},bohdan)).data,{chat:'no'},'an older yes undid a newer no');
    is((await W.call('POST','chat/ask',{handle:'bohdan'},anna)).data,{chat:'pending'},'asking again after a no looks like waiting and changes nothing');
    is((await W.call('GET','friends',undefined,bohdan)).data.chat_requests,[],'a no is not asked again');
  });
  await t('a closed account: approving the follow is also the yes',async()=>{
    is((await W.call('POST','follow',{handle:'closed'},anna)).data,{status:'pending'});
    is((await send(anna,closed)).status,403);
    is((await W.call('POST','follow/respond',{handle:'anna',accept:true},closed)).data,{status:'accepted'});
    is((await send(anna,closed)).status,200,'the approved follower cannot write');
    is(await chatOf(anna,closed),'ok');
  });
  await t('a teen: someone the teen does not follow cannot even ask',async()=>{
    await W.call('POST','follow',{handle:'teen'},ivan);
    await W.call('POST','follow/respond',{handle:'ivan',accept:true},teen);   // the teen lets Ivan see the workouts
    const r=await W.call('POST','chat/ask',{handle:'teen'},ivan);
    is([r.status,r.data.error],[403,'chat.closed'],'a request reached a teen from someone it does not follow');
    is(await chatOf(ivan,teen),'closed','the button must say closed, never why');
    is((await send(ivan,teen)).status,403,'a message reached a teen from someone it does not follow');
  });
  await t('a teen: once the teen follows them, ask, yes, write; the teen unfollowing stops it',async()=>{
    await vis(ivan,'all');
    is((await W.call('POST','follow',{handle:'ivan'},teen)).data,{status:'accepted'});
    is((await W.call('POST','chat/ask',{handle:'teen'},ivan)).data.chat,'ok','approving the follow was the yes, as on a closed account');
    is((await send(ivan,teen)).status,200);
    await W.call('DELETE','follow',{handle:'ivan'},teen);
    is((await send(ivan,teen)).status,403,'a message reached a teen who no longer follows the sender');
    is((await send(teen,ivan)).status,403,'the teen writing to someone it no longer follows');
  });
  await t('friends write as they always did',async()=>{
    await W.call('POST','friends/request',{handle:'masha'},ivan);
    await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
    is((await send(ivan,masha)).status,200); is((await send(masha,ivan)).status,200);
    is(await chatOf(ivan,masha),'friend');
  });
  await t('the feed says for each author who is not a friend whether I may write',async()=>{
    await W.call('POST','workouts',{workouts:[{id:'wb',date:new Date().toISOString().slice(0,10),title:'Push',sets:10}]},bohdan);
    await W.call('POST','workouts',{workouts:[{id:'wc',date:new Date().toISOString().slice(0,10),title:'Pull',sets:10}]},closed);
    const f=(await W.call('GET','feed',undefined,anna)).data.feed, of=id=>f.find(x=>x.id===id).chat;
    is([of('wb'),of('wc')],['pending','ok']);
  });
  await t('the one who asked unfollowing stops new messages both ways',async()=>{
    await W.call('DELETE','follow',{handle:'closed'},anna);
    is((await send(anna,closed)).status,403); is((await send(closed,anna)).status,403);
    is((await thread(anna,closed)).status,200,'the old thread is still readable');
  });
  await t('a block ends the yes, and erasing the account erases its rows',async()=>{
    await W.call('POST','blocks',{handle:'anna'},closed);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM chat_perms WHERE (asker_id=? AND owner_id=?) OR (asker_id=? AND owner_id=?)').get(anna.id,closed.id,closed.id,anna.id).n,0);
    is((await send(anna,closed)).status,403);
    const {ERASE}=await import('../worker/account.js');
    const row=ERASE.find(x=>x[0]==='chat_perms'); ok(row,'erasure misses chat_perms');
    W.DB.db.prepare(row[1].replace(/\?1/g,'?')).run(...(row[1].match(/\?1/g)||[]).map(()=>anna.id));
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM chat_perms WHERE asker_id=? OR owner_id=?').get(anna.id,anna.id).n,0);
  });
  await t('asking is limited per person (50 a day, then 429)',async()=>{
    const many=[]; for(let i=0;i<51;i++){const u=W.user('open'+i,'Open '+i);await vis(u,'all');await W.call('POST','follow',{handle:u.handle},masha);many.push(u)}
    let last=null; for(const u of many)last=await W.call('POST','chat/ask',{handle:u.handle},masha);
    is(last.status,429);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
