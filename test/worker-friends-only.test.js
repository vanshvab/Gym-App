/* OVERHUMAN — messages only between friends, and who may ask whom
   (worker/social-rules.js), against the real Worker and the real schema.

   Ivan, 25 Dec: «Писати можна лише після дружби всім»; «підлітки можуть
   спокійно дружити між собою. Та знайомі люди які вже не підлітки з
   підлітками» — the younger one makes the first step; a no is not told to the
   one who asked; one neutral answer that never names an age.

   The switch (SOCIAL_FRIENDS) is off on the site: the last part holds that
   with it off every answer is the one of today. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* a program as the phone packs it (test/worker-shares.test.js) */
const PACK={programs:[{name:'Upper',days:[{name:'A',slots:[{x:'s_bench_press',n:'Bench press',sets:4,lo:8,hi:12,rest:150}]}]}]};
const Y=new Date().getFullYear(), TEEN=Y-17, DAY=864e5;

async function world(on){
  const W=await H.boot(on?{env:{SOCIAL_FRIENDS:'1'}}:{});
  const db=W.DB.db;
  /* an age only when the test says so: `none` is an account with no date on record */
  const mk=(h,born)=>{const u=W.user(h,h[0].toUpperCase()+h.slice(1),born?{born}:{});if(!born)db.prepare('DELETE FROM account_age WHERE user_id=?').run(u.id);return u};
  const w={W,db,mk,
    ask:(a,b)=>W.call('POST','friends/request',{handle:b.handle},a),
    answer:(a,b,yes)=>W.call('POST','friends/respond',{handle:b.handle,accept:yes},a),
    follow:(a,b)=>W.call('POST','follow',{handle:b.handle},a),
    yesFollow:(a,b,yes)=>W.call('POST','follow/respond',{handle:b.handle,accept:yes!==false},a),
    vis:(u,v,teen)=>W.call('POST','social/me',{vis:v,at:Date.now(),teen:!!teen},u),
    send:(a,b,x)=>W.call('POST','messages',{to:b.handle,body:x||'hi'},a),
    thread:(a,b)=>W.call('GET','messages?with='+b.handle,undefined,a),
    list:async a=>(await W.call('GET','friends',undefined,a)).data,
    look:async(a,b)=>(await W.call('GET','users/lookup?handle='+b.handle,undefined,a)).data.user,
    incoming:async a=>(await w.list(a)).friends.filter(f=>f.incoming).map(f=>f.handle),
    said:(a,b,x,at)=>db.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?,?,?,?,?)').run('m'+Math.random(),a.id,b.id,x,at||Date.now()-DAY),
    perm:(a,b,s)=>db.prepare('INSERT OR REPLACE INTO chat_perms (asker_id,owner_id,status,at) VALUES (?,?,?,?)').run(a.id,b.id,s,Date.now()-DAY),
  };
  w.friends=async(a,b)=>{const r=await w.ask(a,b);is(r.status,200,a.handle+' asks '+b.handle);is((await w.answer(b,a,true)).data,{status:'accepted'})};
  return w;
}

(async function(){
  /* ---------- messages ---------- */
  await t('strangers, followers both ways and an old yes: nobody writes before they are friends, at any age or role',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988), t1=w.mk('teena',TEEN), t2=w.mk('teeno',TEEN);
    for(const [x,y] of [[a,b],[t1,t2],[t1,a]]){
      await w.vis(x,'all');await w.vis(y,'all');
      for(const [p,q] of [[x,y],[y,x]]){w.db.prepare("INSERT OR REPLACE INTO follows VALUES (?,?,'accepted',?)").run(p.id,q.id,1);w.perm(p,q,'ok')}
      for(const [p,q] of [[x,y],[y,x]]){const r=await w.send(p,q);is([r.status,r.data.error],[403,'chat.ask'],p.handle+' wrote to '+q.handle)}
      is((await w.look(x,y)).chat,'add');
      w.db.prepare("INSERT OR REPLACE INTO friends VALUES (?,?,'accepted',?,1)").run(x.id,y.id,x.id);w.db.prepare("INSERT OR REPLACE INTO friends VALUES (?,?,'accepted',?,1)").run(y.id,x.id,x.id);
      for(const [p,q] of [[x,y],[y,x]])is((await w.send(p,q)).status,200,'friends '+p.handle+'→'+q.handle);
    }
  });
  await t('approving a follower does not open a chat, and there is no asking to chat',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988);
    await w.vis(b,'approve'); is((await w.follow(a,b)).data,{status:'pending'}); is((await w.yesFollow(b,a)).data,{status:'accepted'});
    is((await w.send(a,b)).status,403);
    is(w.db.prepare('SELECT COUNT(*) n FROM chat_perms').get().n,0);
    for(const [p,x] of [['chat/ask',{handle:'bob'}],['chat/respond',{handle:'bob',allow:true}]]){const r=await w.W.call('POST',p,x,a);is([r.status,r.data.error],[403,'chat.friends'],p)}
  });
  await t('an old conversation of people who are not friends: both read it, nobody writes, reacts or sends a program',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); w.perm(a,b,'ok');
    w.said(a,b,'hello',1000);w.said(b,a,'hi back',2000);
    for(const [x,y] of [[a,b],[b,a]]){
      const r=await w.thread(x,y); is(r.status,200); is(r.data.messages.map(m=>m.body),['hello','hi back']); is([r.data.can_send,r.data.revoke],[false,false]);
      is((await w.W.call('GET','messages',undefined,x)).data.threads.map(z=>z.handle),[y.handle],'it stays in the list');
      const other=r.data.messages.find(m=>!m.mine).id;
      is((await w.W.call('POST','messages/react',{id:other,emoji:'👍'},x)).status,403,'a reaction');
      const pr=await w.W.call('POST','share/send',{to:y.handle,pack:PACK},x);
      is([pr.status,pr.data.error],[403,'chat.ask'],'a program');
    }
    is(w.db.prepare('SELECT COUNT(*) n FROM messages').get().n,2,'nothing deleted, nothing added');
  });
  await t('an old yes with no message in it is not an empty chat in the list',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); w.perm(a,b,'ok');
    is((await w.W.call('GET','messages',undefined,a)).data.threads,[]);
  });
  await t('a friend removed: the conversation is read-only for both, and friends again write in it',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); await w.friends(a,b); await w.send(a,b,'one');
    is((await w.W.call('DELETE','friends',{handle:'bob'},a)).data,{status:'none'});
    for(const [x,y] of [[a,b],[b,a]]){is((await w.send(x,y)).status,403);const r=(await w.thread(x,y)).data;is([r.can_send,r.messages.map(m=>m.body)],[false,['one']])}
    await w.friends(b,a); is((await w.send(b,a,'two')).status,200); is((await w.W.call('POST','share/send',{to:'bob',pack:PACK},a)).status,200,'a program to a friend'); is((await w.thread(a,b)).data.messages.map(m=>m.body),['one','two','Upper']);
  });
  await t('an invitation to train reaches friends only',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988), body={starts_at:Date.now()+DAY,guests:['bob']};
    w.db.prepare("INSERT INTO follows VALUES (?,?,'accepted',1)").run(a.id,b.id);w.db.prepare("INSERT INTO follows VALUES (?,?,'accepted',1)").run(b.id,a.id);
    is((await w.W.call('POST','invites',body,a)).status,400); await w.friends(a,b); is((await w.W.call('POST','invites',body,a)).status,200);
  });

  /* ---------- asks that were waiting ---------- */
  await t('a waiting ask to chat is a friend request: seen, counted once, accepted into a friendship',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); w.perm(a,b,'pending');
    is(await w.incoming(b),['ann']); is((await w.list(b)).chat_requests,[]); is((await w.W.call('GET','pulse',undefined,b)).data.requests,1);
    is((await w.answer(b,a,true)).data,{status:'accepted'}); is((await w.send(a,b)).status,200); is((await w.send(b,a)).status,200);
    is(await w.incoming(b),[]); is((await w.W.call('GET','pulse',undefined,b)).data.requests,0);
  });
  await t('the same person asked to chat and to be friends: one request, not two',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); w.perm(a,b,'pending'); await w.ask(a,b);
    is(await w.incoming(b),['ann']); is((await w.W.call('GET','pulse',undefined,b)).data.requests,1);
  });
  await t('a waiting ask across a block is not shown; one declined does not come back',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988), c=w.mk('cat',1991); w.perm(a,b,'pending');w.perm(c,b,'pending');
    is((await w.answer(b,c,false)).data,{status:'none'}); is(await w.incoming(b),['ann']);
    is((await w.ask(c,b)).data,{status:'pending'}); is(await w.incoming(b),['ann']);
    w.db.prepare('INSERT INTO blocks (user_id,blocked_id,created_at) VALUES (?,?,1)').run(b.id,a.id); is(await w.incoming(b),[]);
  });

  /* ---------- who may ask whom ---------- */
  await t('every pair of ages: a request and a follow pass only as the rule says, and the rest get one answer',async()=>{
    /* by hand: the one asked is an adult, or the one asking is 16–17 */
    const want={'adult>adult':1,'adult>teen':0,'adult>none':0,'teen>adult':1,'teen>teen':1,'teen>none':1,'none>adult':1,'none>teen':0,'none>none':0};
    const born={adult:1990,teen:TEEN,none:0}, w=await world(1), no=new Set(); let i=0;
    for(const k of Object.keys(want)){
      const [x,y]=k.split('>'), a=w.mk('a'+i,born[x]), b=w.mk('b'+i,born[y]); i++;
      const f=await w.follow(a,b), r=await w.ask(a,b);
      if(want[k]){is(r.data,{status:'pending'},k);is(f.data,{status:'pending'},k+' follow');is(await w.incoming(b),[a.handle],k)}
      else{no.add(JSON.stringify([r.status,r.data]));no.add(JSON.stringify([f.status,f.data]));is(await w.incoming(b),[],k+' reached them');
        is((await w.list(b)).follow_requests,[],k+' follow reached them');is(w.db.prepare('SELECT COUNT(*) n FROM friends WHERE user_id=? OR friend_id=?').get(a.id,a.id).n,0)}
    }
    is([...no],[JSON.stringify([409,{error:'request.closed'}])],'one answer whatever the reason');
  });
  await t('the day of the 18th birthday changes the answer, with nothing to run',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',TEEN), iso=d=>new Date(d).toISOString().slice(0,10), n=new Date();
    const bday=off=>iso(Date.UTC(n.getUTCFullYear()-18,n.getUTCMonth(),n.getUTCDate()+off));
    const set=d=>w.db.prepare('UPDATE account_age SET born=?, bday=? WHERE user_id=?').run(+d.slice(0,4),d,b.id);
    set(bday(2)); is((await w.ask(a,b)).status,409); set(bday(-2)); is((await w.ask(a,b)).data,{status:'pending'});
  });
  await t('friends in common do not let an adult ask a person of 16–17',async()=>{
    const w=await world(1), a=w.mk('ann',1990), m=w.mk('mia',1985), b=w.mk('teena',TEEN); await w.friends(a,m); await w.friends(b,m);
    is((await w.ask(a,b)).status,409);
  });
  await t('the younger one asks an adult: a friendship after the yes, and then they write',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('teena',TEEN); await w.friends(b,a); is((await w.send(a,b)).status,200); is((await w.send(b,a)).status,200);
  });
  await t('an ask to chat from an adult to a person of 16–17 is kept but not shown',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('teena',TEEN); w.perm(a,b,'pending');
    is(await w.incoming(b),[]); is((await w.W.call('GET','pulse',undefined,b)).data.requests,0); is(w.db.prepare("SELECT status FROM chat_perms").get().status,'pending');
  });

  /* ---------- a request that arrives, and a quiet no ---------- */
  await t('a request says who it is: name, nickname, photo and the friends in common, and only to the one asked',async()=>{
    const w=await world(1), a=w.mk('ann',TEEN), b=w.mk('bob',TEEN), m=w.mk('mia',TEEN), z=w.mk('zoe',TEEN), n=w.mk('nik',TEEN);
    await w.friends(a,m);await w.friends(b,m);await w.friends(a,z);
    w.db.prepare('INSERT INTO avatars (user_id,data,v) VALUES (?,?,7)').run(a.id,new Uint8Array([1,2,3]));
    is((await w.W.call('GET','avatar/ann',undefined,b)).status,404,'the photo before the request');
    await w.ask(a,b);
    const r=(await w.list(b)).friends.find(f=>f.handle==='ann'); is([r.name,r.incoming,r.ava,r.mutual],['Ann',true,7,[{handle:'mia',name:'Mia'}]]);
    is((await w.W.call('GET','avatar/ann',undefined,b)).status,200); is((await w.W.call('GET','avatar/ann',undefined,n)).status,404);
    const s=(await w.list(a)).friends.find(f=>f.handle==='bob'); ok(!('mutual' in s)&&s.ava===null,'the one who asked learns nothing more');
  });
  await t('declined: the one who asked sees a request that waits, everywhere, and asking again does not reach the person',async()=>{
    const w=await world(1), a=w.mk('ann',TEEN), b=w.mk('bob',TEEN), all=async()=>[(await w.look(a,b)).relation,(await w.list(a)).friends.map(f=>[f.handle,f.status,f.incoming])];
    await w.ask(a,b); const before=await all(); is(before,['sent',[['bob','pending',false]]]);
    is((await w.answer(b,a,false)).data,{status:'none'}); is(await all(),before,'the no was told'); is(await w.incoming(b),[]);
    is((await w.ask(a,b)).data,{status:'pending'}); is(await w.incoming(b),[]);
    is((await w.answer(a,b,false)).data,{status:'none'},'taken back'); is((await w.ask(a,b)).data,{status:'pending'},'sent once more'); is(await w.incoming(b),[],'it reached them a second time'); is(await all(),before);
    is((await w.send(a,b)).status,403);
  });
  await t('the one who declined may change their mind: asking is the yes',async()=>{
    const w=await world(1), a=w.mk('ann',TEEN), b=w.mk('bob',TEEN); await w.ask(a,b); await w.answer(b,a,false);
    is((await w.ask(b,a)).data,{status:'accepted'}); is((await w.send(a,b)).status,200); is((await w.send(b,a)).status,200); is(w.db.prepare('SELECT COUNT(*) n FROM request_nos').get().n,0);
  });
  await t('a declined follow is not told either, and does not come back',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('bob',1988); await w.vis(b,'approve'); await w.follow(a,b);
    is((await w.yesFollow(b,a,false)).data,{status:'none'}); is((await w.look(a,b)).follow,'pending'); is((await w.list(b)).follow_requests,[]);
    await w.W.call('DELETE','follow',{handle:'bob'},a); is((await w.follow(a,b)).data,{status:'pending'}); is((await w.list(b)).follow_requests,[]);
    is((await w.W.call('GET','feed',undefined,a)).data.feed,[]);
  });

  /* ---------- the link ---------- */
  const link=(w,u,b)=>b?w.W.call('POST','invite/link',b,u):w.W.call('GET','invite/link',undefined,u), open=(w,u,token)=>w.W.call('POST','invite/accept',{token},u);
  for(const [who,born] of [['16–17',TEEN],['with no age on record',0]])await t('the link of someone '+who+': once, for a day, taken back with nothing in its place',async()=>{
    const w=await world(1), b=w.mk('teena',born), a=w.mk('ann',1990), c=w.mk('cat',1991);
    is((await link(w,b)).data,{token:null,once:true,until:null},'none until they make one');
    const l=(await link(w,b,{revoke:true})).data; ok(l.token&&l.once&&Math.abs(l.until-Date.now()-DAY)<5000);
    is((await link(w,b)).data.token,l.token,'the same one while it lives');
    is((await open(w,a,l.token)).data.status,'friends','an adult opens it: the younger one gave it'); is((await w.send(a,b)).status,200);
    is((await open(w,c,l.token)).status,404,'a second person'); is((await w.W.call('GET','invite/who?token='+l.token)).status,404);
    const l2=(await link(w,b,{revoke:true})).data.token; is((await link(w,b,{cancel:true})).data.token,null); is((await open(w,c,l2)).status,404,'taken back');
    const l3=(await link(w,b,{revoke:true})).data.token; w.db.prepare('UPDATE invite_links SET created_at=? WHERE token=?').run(Date.now()-DAY-1000,l3);
    is((await open(w,c,l3)).status,404,'after a day'); is((await w.W.call('GET','invite/who?token='+l3)).status,404); is((await link(w,b)).data.token,null);
  });
  await t('two people open a link that works once at the same moment: one gets in',async()=>{
    const w=await world(1), b=w.mk('teena',TEEN), a=w.mk('ann',1990), c=w.mk('cat',1991), l=(await link(w,b,{revoke:true})).data.token;
    /* the other one gets in between the check of the link and its claim */
    const D=w.W.env.DB, prep=D.prepare; let between=0;
    D.prepare=q=>{if(!between&&/^UPDATE invite_links SET revoked_at = \?1 WHERE token/.test(q)){between=1;w.db.prepare('UPDATE invite_links SET revoked_at=1 WHERE token=?').run(l)}return prep.call(D,q)};
    is((await open(w,a,l)).status,404); D.prepare=prep; ok(between,'the claim was never reached');
    is(w.db.prepare('SELECT COUNT(*) n FROM friends').get().n,0,'a friendship from a link already used'); is((await open(w,c,l)).status,404);
  });
  await t('an adult\'s link stays as it is, and a person of 16–17 opening it is their own first step',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('teena',TEEN), c=w.mk('cat',1991), l=(await link(w,a)).data; is(Object.keys(l),['token']);
    is((await open(w,b,l.token)).data.status,'friends'); is((await open(w,c,l.token)).data.status,'friends','it works more than once'); is((await w.send(a,b)).status,200);
  });

  /* ---------- nothing tells an age ---------- */
  await t('Find athletes: 16–17 and unknown ages are listed to people of 16–17 only',async()=>{
    const w=await world(1), m=w.mk('mia',1985), teen=w.mk('teena',TEEN), none=w.mk('nil',0), ad=w.mk('ann',1990), seen={};
    for(const u of [teen,none,ad]){await w.vis(u,'all',true);w.db.prepare("INSERT INTO friends VALUES (?,?,'accepted',?,1)").run(u.id,m.id,u.id);w.db.prepare("INSERT INTO friends VALUES (?,?,'accepted',?,1)").run(m.id,u.id,u.id);
      await w.W.call('POST','workouts',{workouts:[{id:'w'+u.handle,date:new Date().toISOString().slice(0,10),title:'Push',sets:10}]},u)}
    for(const [n,b] of [['adult',1980],['teen2',TEEN],['none2',0]]){const v=w.mk(n,b);w.db.prepare("INSERT INTO friends VALUES (?,?,'accepted',?,1)").run(v.id,m.id,v.id);w.db.prepare("INSERT INTO friends VALUES (?,?,'accepted',?,1)").run(m.id,v.id,v.id);
      const d=(await w.W.call('GET','discover',undefined,v)).data;seen[n]=[d.know.map(x=>x.handle).filter(h=>['teena','nil','ann'].includes(h)).sort(),d.active.map(x=>x.handle).sort()]}
    is(seen.adult,[['ann'],['ann']]);is(seen.none2,[['ann'],['ann']]);is(seen.teen2,[['ann','nil','teena'],['ann','nil','teena']]);
  });
  await t('what an adult is told about a person of 16–17 holds no age, birth year or city',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('teena',TEEN);
    const said=JSON.stringify([await w.look(a,b),(await w.ask(a,b)).data,(await w.follow(a,b)).data,(await w.send(a,b)).data]);
    ok(!/born|bday|age|teen_|minor|city|18|1[67]\b/.test(said.replace(/teena/gi,'')),said); ok(!said.includes(String(TEEN)));
  });
  await t('a blocked person is told what they are told today, not the hint',async()=>{
    const w=await world(1), a=w.mk('ann',1990), b=w.mk('teena',TEEN); await w.W.call('POST','blocks',{handle:'ann'},b); is((await w.ask(a,b)).status,404);
  });
  await t('erasing an account erases the noes it gave and was given',async()=>{
    const {ERASE}=await import('../worker/account.js'), row=ERASE.find(x=>x[0]==='request_nos'); ok(row,'erasure misses request_nos');
    const w=await world(1), a=w.mk('ann',TEEN), b=w.mk('bob',TEEN), c=w.mk('cat',TEEN); await w.ask(a,b);await w.answer(b,a,false);await w.ask(b,c);await w.answer(c,b,false);
    w.db.prepare(row[1].replace(/\?1/g,'?')).run(b.id,b.id); is(w.db.prepare('SELECT COUNT(*) n FROM request_nos').get().n,0);
  });

  /* ---------- the switch is off ---------- */
  await t('the switch off, as on the site: a yes to a follower still opens the chat, an adult\'s request still arrives, the link lasts',async()=>{
    const w=await world(0), a=w.mk('ann',1990), b=w.mk('bob',1988), c=w.mk('teena',TEEN);
    await w.vis(b,'approve');await w.follow(a,b);await w.yesFollow(b,a); is((await w.send(a,b)).status,200);
    is((await w.ask(a,c)).data,{status:'pending'}); is(await w.incoming(c),['ann']); ok(!('mutual' in (await w.list(c)).friends[0]));
    is((await w.answer(c,a,false)).data,{status:'none'}); is((await w.look(a,c)).relation,'none');
    const l=(await link(w,c)).data; is(Object.keys(l),['token']); for(const x of [a,b])is((await open(w,x,l.token)).data.status,'friends');
    is(w.db.prepare('SELECT COUNT(*) n FROM request_nos').get().n,0);
  });
  await t('the switch is not set in wrangler.toml',async()=>{ok(!/^\s*SOCIAL_FRIENDS/m.test(require('fs').readFileSync(H.ROOT+'/wrangler.toml','utf8')))});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
