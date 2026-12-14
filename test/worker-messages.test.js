/* OVERHUMAN — messages between friends on the REAL Worker and schema
   (test/worker-harness.js): reply, edit, delete (Ivan, 14 Dec: "can't reply
   to a specific message", "can't edit messages").

   WHAT THIS CHECKS
     - rule 2: no session 401 first; a bad body 400 (never 500); a stranger's
       thread or someone else's message the same 404 as one that does not exist;
     - a reply points into the same thread only, and the thread returns the
       quote with it (and null words once the quoted message is deleted);
     - only the author edits, only within 15 minutes; the thread says edited;
     - only the author deletes; both sides lose it, the thread list and the
       unread badge skip it, and the words are gone from the database;
     - read_at is told to the sender only;
     - an old database without the three columns gets them on first use.
   Every expected value is written here from the rule, not read off the code. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olena=W.user('olena','Olena');
  W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(ivan.id,masha.id,ivan.id,masha.id,ivan.id,ivan.id);
  const send=(who,to,body,reply_to)=>W.call('POST','messages',reply_to===undefined?{to,body}:{to,body,reply_to},who);
  const thread=(who,h)=>W.call('GET','messages?with='+h,undefined,who);
  const row=id=>W.DB.db.prepare('SELECT * FROM messages WHERE id=?').get(id);

  await t('no session: every message route is 401',async()=>{
    for(const [m,p,b] of [['GET','messages'],['GET','messages?with=masha'],['POST','messages',{to:'masha',body:'x'}],['POST','messages/edit',{id:'x',body:'y'}],['POST','messages/delete',{id:'x'}]])
      is((await W.call(m,p,b)).status,401,m+' '+p);
  });

  const a=(await send(masha,'ivan','Are you training tomorrow?')).data;
  await t('sending answers the new id and time',async()=>{ok(typeof a.id==='string'&&a.id.length>8,'id');ok(a.at>0,'at')});

  await t('malformed input is 400, never 500',async()=>{
    is((await W.call('POST','messages','null',ivan)).status,400,'null body');
    is((await send(ivan,'masha','   ')).status,400,'blank');
    is((await send(ivan,'masha','x'.repeat(2001))).status,400,'2001 characters');
    is((await send(ivan,'masha',{text:'hi'})).status,400,'body not a string');
    is((await send(ivan,'masha','hi',7)).status,400,'reply_to not a string');
    is((await W.call('POST','messages/edit',{body:'x'},ivan)).status,400,'edit without id');
    is((await W.call('POST','messages/edit',{id:a.id,body:''},masha)).status,400,'edit to nothing');
    is((await W.call('POST','messages/delete','[]',ivan)).status,400,'delete with a list');
  });

  await t('2000 characters is still one message (the limit is inclusive)',async()=>{
    const r=await send(ivan,'masha','y'.repeat(2000));is(r.status,200);
    await W.call('POST','messages/delete',{id:r.data.id},ivan);
  });

  await t('a stranger is a 403 to write to and to read; a nickname nobody has is 404',async()=>{
    is((await send(ivan,'olena','hi')).status,403);
    is((await thread(ivan,'olena')).status,403);
    is((await thread(ivan,'nobody_here')).status,404);
  });

  const b=(await send(ivan,'masha','Yes, legs at 7',a.id)).data;
  await t('a reply is kept and the thread returns it with the quoted words, on both sides',async()=>{
    is(row(b.id).reply_to,a.id);
    const mi=(await thread(ivan,'masha')).data.messages.find(m=>m.id===b.id);
    is(mi.reply,{id:a.id,body:'Are you training tomorrow?',mine:false});
    const ma=(await thread(masha,'ivan')).data.messages.find(m=>m.id===b.id);
    is(ma.reply,{id:a.id,body:'Are you training tomorrow?',mine:true});
  });
  await t('a reply into another thread is refused and nothing is written',async()=>{
    W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(ivan.id,olena.id,ivan.id,olena.id,ivan.id,ivan.id);
    const other=(await send(olena,'ivan','Run on Sunday?')).data;
    const n=W.DB.db.prepare('SELECT COUNT(*) n FROM messages').get().n;
    is((await send(ivan,'masha','sure',other.id)).status,400,'olena\'s message quoted to masha');
    is((await send(ivan,'masha','sure','nope')).status,400,'an id that does not exist');
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM messages').get().n,n,'rows');
  });

  await t('the sender is told when it was read; the reader is not told anything',async()=>{
    const mine=(await thread(masha,'ivan')).data.messages.find(m=>m.id===a.id);
    ok(mine.read_at>0,'Ivan opened the thread above, so Masha\'s message is read');
    const his=(await thread(ivan,'masha')).data.messages.find(m=>m.id===a.id);
    ok(!('read_at' in his),'read_at on a message that is not one\'s own');
  });

  await t('only the author edits: someone else\'s message is the same 404 as none',async()=>{
    is((await W.call('POST','messages/edit',{id:a.id,body:'hacked'},ivan)).status,404);
    is((await W.call('POST','messages/edit',{id:'0'.repeat(32),body:'x'},ivan)).status,404);
    is(row(a.id).body,'Are you training tomorrow?');
  });
  await t('the author edits within 15 minutes; both sides see the new words and when',async()=>{
    const r=await W.call('POST','messages/edit',{id:b.id,body:'Yes, legs at 7:30'},ivan);
    is(r.status,200);ok(r.data.edited_at>0);
    const m=(await thread(masha,'ivan')).data.messages.find(x=>x.id===b.id);
    is([m.body,m.edited_at],['Yes, legs at 7:30',r.data.edited_at]);
  });
  await t('after 15 minutes the words stay: 409, and nothing changes',async()=>{
    W.DB.db.prepare('UPDATE messages SET created_at=? WHERE id=?').run(Date.now()-15*60*1000-1000,b.id);
    is((await W.call('POST','messages/edit',{id:b.id,body:'late'},ivan)).status,409);
    is(row(b.id).body,'Yes, legs at 7:30');
  });

  await t('only the author deletes; someone else\'s message is a 404',async()=>{
    is((await W.call('POST','messages/delete',{id:a.id},ivan)).status,404);
    ok(!row(a.id).deleted_at);
  });
  await t('deleting takes it off both sides and off the database\'s words; a reply to it says deleted',async()=>{
    is((await W.call('POST','messages/delete',{id:a.id},masha)).status,200);
    is(row(a.id).body,'');ok(row(a.id).deleted_at>0);
    for(const [who,h] of [[ivan,'masha'],[masha,'ivan']]){
      const ms=(await thread(who,h)).data.messages;
      ok(!ms.some(m=>m.id===a.id),'still listed for '+h);
      is(ms.find(m=>m.id===b.id).reply.body,null,'the quote of a deleted message');
    }
    is((await W.call('POST','messages/delete',{id:a.id},masha)).status,404,'twice');
    is((await W.call('POST','messages/edit',{id:a.id,body:'back'},masha)).status,404,'edit after delete');
  });
  await t('the thread list and the unread count skip a deleted message',async()=>{
    /* Ivan has read the thread above, so only what comes now is unread. */
    const before=(await W.call('GET','pulse',undefined,ivan)).data.unread;
    const e=(await send(masha,'ivan','And a towel')).data, d=(await send(masha,'ivan','Never mind')).data;
    is((await W.call('POST','messages/delete',{id:d.id},masha)).status,200);
    const th=(await W.call('GET','messages',undefined,ivan)).data.threads.find(x=>x.handle==='masha');
    is([th.last_body,th.unread],['And a towel',1]);
    const p=(await W.call('GET','pulse',undefined,ivan)).data;
    is([p.unread,p.last&&p.last.id],[before+1,e.id],'one more unread, not two: ');
  });
  await t('a reply to a deleted message is refused',async()=>{
    is((await send(ivan,'masha','ok',a.id)).status,400);
  });

  await t('sends are limited per person (30 a minute, then 429)',async()=>{
    let last=0;for(let i=0;i<31;i++)last=(await send(olena,'ivan','m'+i)).status;
    is(last,429);
  });

  await t('an old database without the new columns gets them on first use',async()=>{
    const W2=await H.boot();
    W2.DB.db.exec('DROP TABLE messages;CREATE TABLE messages (id TEXT PRIMARY KEY, from_id TEXT NOT NULL, to_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, read_at INTEGER)');
    const x=W2.user('ivan','Ivan'), y=W2.user('masha','Masha');
    W2.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(x.id,y.id,x.id,y.id,x.id,x.id);
    is((await W2.call('GET','pulse',undefined,x)).status,200,'pulse');
    is((await W2.call('POST','messages',{to:'masha',body:'hi'},x)).status,200,'send');
    const cols=W2.DB.db.prepare('PRAGMA table_info(messages)').all().map(c=>c.name);
    ok(['reply_to','edited_at','deleted_at'].every(c=>cols.includes(c)),cols.join(','));
  });

  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
