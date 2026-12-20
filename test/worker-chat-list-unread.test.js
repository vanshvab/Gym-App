/* OVERHUMAN — chat list shows 1 unread while the badge shows none.

   After PR #202 the More badge (/api/pulse) counted only what a thread shows:
   a chat with a friend or one opened by a yes, not across a block, no message
   held for moderation. The list of chats (/api/messages) kept its own count
   and still showed an unread number on a held message, and on someone no
   longer a friend — a "1" in the list with nothing behind the badge. Both
   now read one rule (unreadSql, worker/index.js), so they cannot disagree.

   For each case the badge and the list's sum are compared with each other
   and with the number worked out by hand. Real Worker, real schema
   (test/worker-harness.js). */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bohdan=W.user('bohdan','Bohdan'), olha=W.user('olha','Olha');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  await friends(anna,bohdan); await friends(anna,olha);
  const ins=(id,from,body,ago)=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(id,from.id,anna.id,body,Date.now()-ago);
  /* the badge and the list's numbers, asked without opening any thread (opening one marks it read) */
  const both=async()=>{
    const badge=(await W.call('GET','pulse',undefined,anna)).data.unread;
    const list=((await W.call('GET','messages',undefined,anna)).data.threads||[]).reduce((s,x)=>s+(x.unread||0),0);
    return[badge,list];
  };
  ins('b1',bohdan,'see you at 6',300000);
  ins('o1',olha,'bring chalk',200000);
  await t('two friends, one unread each: badge 2, list 2',async()=>is(await both(),[2,2]));

  W.DB.db.prepare('INSERT INTO mod_holds (kind,target_id,target_user_id,created_at) VALUES (?,?,?,?)').run('message','b1',bohdan.id,Date.now());
  await t('chat list shows 1 unread while the badge shows none — a message held for moderation: badge 1, list 1',async()=>is(await both(),[1,1]));

  /* Olha is no longer a friend: Anna removes her, and nothing was allowed by a yes */
  is((await W.call('DELETE','friends',{handle:'olha'},anna)).status,200,'removing a friend');
  await t('chat list shows 1 unread while the badge shows none — someone no longer a friend: badge 0, list 0',async()=>is(await both(),[0,0]));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
