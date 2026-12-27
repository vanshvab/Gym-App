/* OVERHUMAN — answer, change and take back a message, on the REAL Worker over
   the real schema (test/worker-harness.js). Ivan, 27 Dec, of «на повідомлення
   можна лише поставити реакцію. Додати відповідь, редагування й видалення?»:
   «Виправляй все, що виглядає на ок, а працює на ок».

   WHAT THIS CHECKS
     - no session: 401 on every route; a bad body is 400, never 500;
     - a reply points into the same thread only, and the thread returns the
       quote with it, on both sides (mine flips), null words once it is deleted;
     - only the author edits, only within an hour; the thread says when;
       a program pack is not words to edit; the word check runs on an edit;
     - only the author deletes, only within an hour; both sides lose it, the list of chats, the
       unread count and the More badge skip it, the words leave the database,
       its reactions go with it, and it cannot be reported or reacted to;
     - an old database without the three columns gets them (worker/schema.js).
   Every expected value is written here from the rule, not read off the code. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olena=W.user('olena','Olena');
  const befriend=(x,y)=>W.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(x.id,y.id,x.id,y.id,x.id,x.id);
  befriend(ivan,masha);
  const send=(who,to,body,reply_to)=>W.call('POST','messages',reply_to===undefined?{to,body}:{to,body,reply_to},who);
  const thread=(who,h)=>W.call('GET','messages?with='+h,undefined,who);
  const row=id=>W.DB.db.prepare('SELECT * FROM messages WHERE id=?').get(id);
  const edit=(who,id,body)=>W.call('POST','messages/edit',{id,body},who);
  const del=(who,id)=>W.call('POST','messages/delete',{id},who);

  await t('no session: every message route is 401',async()=>{
    for(const [m,p,b] of [['GET','messages?with=masha'],['POST','messages',{to:'masha',body:'x'}],['POST','messages/edit',{id:'x',body:'y'}],['POST','messages/delete',{id:'x'}]])
      is((await W.call(m,p,b)).status,401,m+' '+p);
  });

  const a=(await send(masha,'ivan','Are you training tomorrow?')).data;
  await t('sending answers the new id and time',async()=>{ok(typeof a.id==='string'&&a.id.length>8,'id');ok(a.at>0,'at');is(row(a.id).body,'Are you training tomorrow?')});

  await t('malformed input is 400, never 500',async()=>{
    is((await send(ivan,'masha','hi',7)).status,400,'reply_to a number');
    is((await send(ivan,'masha','hi',{id:a.id})).status,400,'reply_to an object');
    is((await W.call('POST','messages/edit',{body:'x'},ivan)).status,404,'edit without an id is a message nobody has');
    is((await W.call('POST','messages/edit',{id:a.id},masha)).status,400,'edit without words');
    is((await edit(masha,a.id,'   ')).status,400,'edit to nothing');
    is((await edit(masha,a.id,'x'.repeat(2001))).status,400,'edit past 2000 characters');
    is((await W.call('POST','messages/edit','null',masha)).status,400,'edit, body null');
    is((await W.call('POST','messages/delete','[]',ivan)).status,404,'delete with a list');
    is(row(a.id).body,'Are you training tomorrow?','unchanged');
  });

  const b=(await send(ivan,'masha','Yes, legs at 7',a.id)).data;
  await t('a reply is kept, and both sides get the quoted words with whose they were',async()=>{
    is(row(b.id).reply_to,a.id);
    const mi=(await thread(ivan,'masha')).data.messages.find(m=>m.id===b.id);
    is(mi.reply,{id:a.id,body:'Are you training tomorrow?',mine:false});
    const ma=(await thread(masha,'ivan')).data.messages.find(m=>m.id===b.id);
    is(ma.reply,{id:a.id,body:'Are you training tomorrow?',mine:true});
    ok(!('reply' in (await thread(ivan,'masha')).data.messages.find(m=>m.id===a.id)),'a message that answers nothing has no reply');
  });
  await t('a reply into another thread, or to an id nobody has, is refused and nothing is written',async()=>{
    befriend(ivan,olena);
    const other=(await send(olena,'ivan','Run on Sunday?')).data;
    const n=W.DB.db.prepare('SELECT COUNT(*) n FROM messages').get().n;
    is((await send(ivan,'masha','sure',other.id)).status,400,'olena\'s message quoted to masha');
    is((await send(ivan,'masha','sure','nope')).status,400,'an id that does not exist');
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM messages').get().n,n,'rows');
  });
  await t('the quote is cut at 140 characters',async()=>{
    const long=(await send(masha,'ivan','z'.repeat(300))).data, r=(await send(ivan,'masha','ok',long.id)).data;
    is((await thread(ivan,'masha')).data.messages.find(m=>m.id===r.id).reply.body,'z'.repeat(140));
  });

  await t('only the author edits: someone else\'s message is the same 404 as none',async()=>{
    is((await edit(ivan,a.id,'hacked')).status,404);
    is((await edit(ivan,'0'.repeat(32),'x')).status,404);
    is(row(a.id).body,'Are you training tomorrow?');
  });
  await t('the author edits within the hour (at 59 minutes); both sides see the new words and when',async()=>{
    W.DB.db.prepare('UPDATE messages SET created_at=? WHERE id=?').run(Date.now()-59*60*1000,b.id);
    const r=await edit(ivan,b.id,'  Yes, legs at 7:30 ');
    is(r.status,200);ok(r.data.edited_at>0);
    for(const [who,h] of [[ivan,'masha'],[masha,'ivan']]){
      const m=(await thread(who,h)).data.messages.find(x=>x.id===b.id);
      is([m.body,m.edited_at],['Yes, legs at 7:30',r.data.edited_at],h);
    }
    ok(!('edited_at' in (await thread(ivan,'masha')).data.messages.find(m=>m.id===a.id)),'an unchanged message says nothing');
  });
  await t('the reply quotes the edited words',async()=>{
    const r=(await send(masha,'ivan','great',b.id)).data;
    is((await thread(masha,'ivan')).data.messages.find(m=>m.id===r.id).reply.body,'Yes, legs at 7:30');
  });
  await t('words refused when sent are refused in an edit too',async()=>{
    const r=await edit(ivan,b.id,'send nudes');
    is([r.status,r.data.error],[400,'text.sexual']);
    is(row(b.id).body,'Yes, legs at 7:30');
  });
  await t('after an hour the words stay: 409, and nothing changes',async()=>{
    W.DB.db.prepare('UPDATE messages SET created_at=? WHERE id=?').run(Date.now()-60*60*1000-1000,b.id);
    const r=await edit(ivan,b.id,'late');
    is([r.status,r.data.error],[409,'msg.late']);
    is(row(b.id).body,'Yes, legs at 7:30');
  });
  await t('a program sent in a message is not words to edit',async()=>{
    const m=(await send(ivan,'masha','my plan')).data;
    W.DB.db.prepare("INSERT INTO program_shares (id,user_id,message_id,meta,pack,created_at) VALUES ('ps1',?,?,'{}','{}',1)").run(ivan.id,m.id);
    const r=await edit(ivan,m.id,'other');
    is([r.status,r.data.error],[400,'msg.share']);
    is((await del(ivan,m.id)).status,200,'but it can be taken back');
    is(W.DB.db.prepare("SELECT COUNT(*) n FROM program_shares WHERE id='ps1'").get().n,0,'its pack goes with it');
  });

  await t('after an hour one\'s own message cannot be deleted either: 409, and it stays',async()=>{
    const r=await del(ivan,b.id);
    is([r.status,r.data.error],[409,'msg.late']);
    ok(!row(b.id).deleted_at);is(row(b.id).body,'Yes, legs at 7:30');
  });
  await t('only the author deletes; someone else\'s message is a 404',async()=>{
    is((await del(ivan,a.id)).status,404);
    ok(!row(a.id).deleted_at);
  });
  await t('deleting takes it off both sides and its words off the database; a reply to it says deleted',async()=>{
    is((await W.call('POST','messages/react',{id:a.id,emoji:'👍'},ivan)).status,200,'a reaction first');
    is((await del(masha,a.id)).status,200);
    is(row(a.id).body,'');ok(row(a.id).deleted_at>0);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM reactions WHERE message_id=?').get(a.id).n,0,'its reactions');
    for(const [who,h] of [[ivan,'masha'],[masha,'ivan']]){
      const ms=(await thread(who,h)).data.messages;
      ok(!ms.some(m=>m.id===a.id),'still listed for '+h);
      is(ms.find(m=>m.id===b.id).reply,{id:a.id,body:null,mine:who===masha},'the quote of a deleted message, '+h);
    }
    is((await del(masha,a.id)).status,404,'twice');
    is((await edit(masha,a.id,'back')).status,404,'edit after delete');
    is((await send(ivan,'masha','ok',a.id)).status,400,'a reply to it');
    is((await W.call('POST','messages/react',{id:a.id,emoji:'🔥'},ivan)).status,404,'a reaction to it');
    is((await W.call('POST','reports',{kind:'message',id:a.id,reason:'spam'},ivan)).status,404,'a report of it');
  });
  await t('the list of chats, its unread count and the More badge skip a deleted message',async()=>{
    await thread(ivan,'masha');                        // everything so far is read
    const e=(await send(masha,'ivan','And a towel')).data, d=(await send(masha,'ivan','Never mind')).data;
    is((await del(masha,d.id)).status,200);
    const th=(await W.call('GET','messages',undefined,ivan)).data.threads.find(x=>x.handle==='masha');
    is([th.last_body,th.unread],['And a towel',1]);
    const p=(await W.call('GET','pulse',undefined,ivan)).data;
    is(p.last&&p.last.id,e.id,'the preview is the one left');
    const all=(await W.call('GET','messages',undefined,ivan)).data.threads.reduce((s,x)=>s+(x.unread||0),0);
    is(p.unread,all,'the badge counts what the list counts');
  });
  await t('a message deleted after it was reported keeps the report\'s copy',async()=>{
    const m=(await send(masha,'ivan','rude words')).data;
    is((await W.call('POST','reports',{kind:'message',id:m.id,reason:'abuse'},ivan)).status,200,'reported');
    is((await del(masha,m.id)).status,200);
    is(W.DB.db.prepare("SELECT content FROM reports WHERE kind='message' AND target_id=?").get(m.id).content,'rude words');
  });

  await t('an old database without the three columns gets them',async()=>{
    const W2=await H.boot();
    W2.DB.db.exec('DROP TABLE messages;CREATE TABLE messages (id TEXT PRIMARY KEY, from_id TEXT NOT NULL, to_id TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, read_at INTEGER);DELETE FROM schema_meta');
    const x=W2.user('ivan','Ivan'), y=W2.user('masha','Masha');
    W2.DB.db.prepare("INSERT INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(x.id,y.id,x.id,y.id,x.id,x.id);
    is((await W2.call('POST','messages',{to:'masha',body:'hi'},x)).status,200,'send');
    const cols=W2.DB.db.prepare('PRAGMA table_info(messages)').all().map(c=>c.name);
    ok(['reply_to','edited_at','deleted_at'].every(c=>cols.includes(c)),cols.join(','));
  });

  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
