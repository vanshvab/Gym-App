/* OVERHUMAN — the More badge shows 1 and nothing on More says what: a message the thread hides is not counted.

   Ivan, 20 Dec: «в More досі світиться одиничка… натискаючи на нього, я
   нічого не бачу». The unread count (/api/pulse) counted every unread message
   from a friend, while the thread and the list of chats leave out a message
   held for moderation and everyone across a block. Such a message lit the
   badge and could never be found. The count now keeps to what the thread
   shows — the same rule the preview under it already kept. And the other way:
   a chat opened by a yes (not a friendship) showed its unread in the list of
   chats and was not counted at all.

   Through the real Worker over the real schema (test/worker-harness.js). */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bohdan=W.user('bohdan','Bohdan');
  await W.call('POST','friends/request',{handle:'bohdan'},anna);
  await W.call('POST','friends/respond',{handle:'anna',accept:true},bohdan);
  const ins=(id,body,at)=>W.DB.db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run(id,bohdan.id,anna.id,body,at);
  const pulse=async()=>(await W.call('GET','pulse',undefined,anna)).data.unread;
  const shown=async()=>{
    const list=(await W.call('GET','messages',undefined,anna)).data.threads||[];
    const th=list.find(x=>x.handle==='bohdan');
    return th?th.unread:0;
  };
  ins('m1','see you at 6',Date.now()-120000);
  ins('m2','bring chalk',Date.now()-60000);
  await t('two unread messages: the badge counts two, the chat list shows two',async()=>{is([await pulse(),await shown()],[2,2])});
  W.DB.db.prepare('INSERT INTO mod_holds (kind,target_id,target_user_id,created_at) VALUES (?,?,?,?)').run('message','m2',bohdan.id,Date.now());
  await t('one held for moderation: the badge counts only the one the thread shows',async()=>{
    const n=await pulse();      // asked first: opening the thread marks it read
    const th=(await W.call('GET','messages?with=bohdan',undefined,anna)).data.messages.map(m=>m.body);
    is(th,['see you at 6'],'the thread');
    is(n,1,'the badge');
  });
  ins('m3','gym tomorrow?',Date.now()-30000);
  W.DB.db.prepare('INSERT INTO blocks (user_id,blocked_id,created_at) VALUES (?,?,?)').run(anna.id,bohdan.id,Date.now());
  await t('across a block: the chat is gone from the list, and from the badge',async()=>{is([await pulse(),await shown()],[0,0])});
  /* A chat opened by a yes, not a friendship: Masha follows Anna, asks to write, Anna says yes. */
  const masha=W.user('masha','Masha');
  await W.call('POST','social/me',{vis:'all',at:Date.now()},anna);
  await W.call('POST','follow',{handle:'anna'},masha);
  await W.call('POST','chat/ask',{handle:'anna'},masha);
  is((await W.call('POST','chat/respond',{handle:'masha',allow:true,at:Date.now()},anna)).data,{chat:'ok'},'the yes');
  is((await W.call('POST','messages',{to:'anna',body:'hi, can I ask about your plan?'},masha)).status,200,'Masha writes');
  const shownBy=async h=>{const th=((await W.call('GET','messages',undefined,anna)).data.threads||[]).find(x=>x.handle===h);return th?th.unread:0};
  await t('a chat opened by a yes: its unread message is in the list and on the badge',async()=>{
    is([await pulse(),await shownBy('masha')],[1,1]);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
