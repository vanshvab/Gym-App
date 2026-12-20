/* OVERHUMAN — per-person limits on follow requests and chat asks
   (worker/social.js), against the real Worker and the real schema
   (test/worker-harness.js).

   A follow of a closed account and an ask to write both wait for the other
   person, like a friend request (worker/invite.js SOCIAL_LIMITS, PENDING_OUT_MAX).

   WHAT THIS CHECKS
     - a follow request to a closed account counts in the same daily budget as
       friend requests (60 a day): after 60 friend requests it is refused with
       429 social.many; following an open account is not a request and still works;
     - at most 100 of one's own follow requests wait for an answer at once;
       once one is answered there is room for the next;
     - at most 100 of one's own asks to write wait for an answer at once. */
const H=require('./worker-harness.js');
const PENDING_OUT_MAX=100;   // the rule: at most 100 of one's own requests wait for an answer
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const vis=(who,v)=>W.call('POST','social/me',{vis:v,at:Date.now()},who);
  const closed=W.user('closed','Closed'), open=W.user('open','Open');
  await vis(closed,'approve'); await vis(open,'all');
  /* rows waiting for an answer, as the routes write them, to people who exist */
  const strangers=[]; for(let i=0;i<PENDING_OUT_MAX;i++)strangers.push(W.user('far'+i,'Far '+i));
  const waitingFollows=who=>strangers.forEach(s=>W.DB.db.prepare("INSERT INTO follows (follower_id,followee_id,status,created_at) VALUES (?,?,'pending',?)").run(who.id,s.id,Date.now()));
  const waitingAsks=who=>strangers.forEach(s=>W.DB.db.prepare("INSERT INTO chat_perms (asker_id,owner_id,status,at) VALUES (?,?,'pending',?)").run(who.id,s.id,Date.now()));

  await t('a follow request after 60 friend requests in a day is refused (429), an open follow is not',async()=>{
    const a=W.user('anna','Anna');
    for(let i=0;i<60;i++)await W.call('POST','friends/request',{handle:'nobody'+i},a);
    const r=await W.call('POST','follow',{handle:'closed'},a);
    is([r.status,r.data&&r.data.error],[429,'social.many'],'follow request');
    is((await W.call('POST','follow',{handle:'open'},a)).data,{status:'accepted'},'open follow');
  });

  await t('follow requests use up the friend-request budget',async()=>{
    const b=W.user('bohdan','Bohdan');
    const closedOnes=[]; for(let i=0;i<60;i++){const u=W.user('shut'+i,'Shut '+i);await vis(u,'approve');closedOnes.push(u)}
    for(const u of closedOnes)is((await W.call('POST','follow',{handle:u.handle},b)).data,{status:'pending'},u.handle);
    is((await W.call('POST','friends/request',{handle:'masha_x'},b)).status,429,'friend request after 60 follow requests');
  });

  await t('one account cannot leave more than 100 follow requests waiting',async()=>{
    const c=W.user('cyril','Cyril'); waitingFollows(c);
    const r=await W.call('POST','follow',{handle:'closed'},c);
    is([r.status,r.data&&r.data.error],[429,'social.many'],'101st waiting request');
    is((await W.call('POST','follow',{handle:'open'},c)).data,{status:'accepted'},'open follow');
    await W.call('POST','follow/respond',{handle:'cyril',accept:false},strangers[0]);
    is((await W.call('POST','follow',{handle:'closed'},c)).data,{status:'pending'},'after one was answered');
  });

  await t('one account cannot leave more than 100 asks to write waiting',async()=>{
    const d=W.user('dana','Dana'); waitingAsks(d);
    is((await W.call('POST','follow',{handle:'open'},d)).data,{status:'accepted'});
    const r=await W.call('POST','chat/ask',{handle:'open'},d);
    is([r.status,r.data&&r.data.error],[429,'social.many'],'101st waiting ask');
    await W.call('POST','chat/respond',{handle:'dana',allow:false},strangers[0]);
    is((await W.call('POST','chat/ask',{handle:'open'},d)).data,{chat:'pending'},'after one was answered');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
