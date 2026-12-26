/* Reporting and blocking between people (worker/safety.js; legal R8, App Store
   1.2) — against the real Worker and the real schema (test/worker-harness.js).

   The expected behaviour is the one agreed in docs (claude/handoff/stores.md,
   worker/safety.js header), not read off the code: a block is mutual and
   total and ends the friendship; a report is only of what the reporter can
   see, keeps a copy, is one report however often it is sent, and writes the
   owner one letter; only the owner acts on reports.

     node test/worker-safety.test.js                                         */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Resend stood in at the network edge, answering the way Resend does. */
function mailbox(){
  const sent=[];
  const net=async(url,init)=>{
    if(String(url).indexOf('api.resend.com/emails')<0)throw new Error('network unavailable in tests');
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({id:'re_'+sent.length}),{status:200,headers:{'content-type':'application/json'}});
  };
  return{sent,net};
}
async function world(){
  const mb=mailbox();
  const W=await boot({net:mb.net,env:{RESEND_API_KEY:'re_test',ALERT_EMAIL:'hello@overhuman.app'}});
  W.mail=mb.sent;
  W.friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  W.workout=async(who,id,title)=>{await W.call('POST','workouts',{workouts:[{id,date:'2026-12-08',title:title||'Push',payload:{}}]},who);return id};
  W.comment=async(who,wid,text)=>(await W.call('POST','comments',{workout_id:wid,body:text},who)).data.id;
  return W;
}
const rows=(W,sql,...a)=>W.DB.db.prepare(sql).all(...a);

t('blocking ends the friendship both ways, the feed, messages and a new request',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn');
  await W.friends(a,b);
  await W.workout(b,'wb1','Legs');
  ok((await W.call('GET','feed',undefined,a)).data.feed.some(w=>w.id==='wb1'),'precondition: a friend\'s workout is in the feed');
  is((await W.call('POST','blocks',{handle:'bjorn'},a)).data,{status:'blocked'});
  is(rows(W,'SELECT * FROM friends WHERE user_id IN (?,?)',a.id,b.id).length,0,'no friendship row left in either direction');
  ok(!(await W.call('GET','feed',undefined,a)).data.feed.some(w=>w.id==='wb1'),'the blocked person\'s workout is still in the feed');
  is((await W.call('POST','messages',{to:'anna',body:'hei'},b)).status,403,'the blocked person can still write');
  const r1=await W.call('POST','friends/request',{handle:'anna'},b);
  is(r1.status,404,'the blocked person learns more than a stranger would');
  const r2=await W.call('POST','friends/request',{handle:'bjorn'},a);
  is([r2.status,r2.data.error],[409,'block.first'],'the one who blocked is not told to unblock first');
});

t('a block hides each other\'s comments under a friend they share, both ways, counts included',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await W.friends(a,c);await W.friends(b,c);
  await W.workout(c,'wc1');
  await W.comment(a,'wc1','fra anna');await W.comment(b,'wc1','fra bjorn');await W.comment(c,'wc1','fra carl');
  await W.call('POST','blocks',{handle:'bjorn'},a);
  const seenA=(await W.call('GET','comments?workout_id=wc1',undefined,a)).data.comments.map(x=>x.body);
  const seenB=(await W.call('GET','comments?workout_id=wc1',undefined,b)).data.comments.map(x=>x.body);
  const seenC=(await W.call('GET','comments?workout_id=wc1',undefined,c)).data.comments.map(x=>x.body);
  is(seenA,['fra anna','fra carl'],'the blocker');
  is(seenB,['fra bjorn','fra carl'],'the blocked');
  is(seenC,['fra anna','fra bjorn','fra carl'],'the friend they share sees everything');
  is((await W.call('GET','feed',undefined,a)).data.feed.find(w=>w.id==='wc1').comments,2,'the count under the card counts hidden words');
});

t('a block takes them off each other\'s invites and out of a third person\'s guest list',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await W.friends(a,b);await W.friends(a,c);await W.friends(b,c);
  const at=Date.now()+86400000;
  await W.call('POST','invites',{starts_at:at,guests:['bjorn']},a);
  await W.call('POST','invites',{starts_at:at,guests:['anna','bjorn']},c);
  await W.call('POST','blocks',{handle:'anna'},b);
  const forB=(await W.call('GET','invites',undefined,b)).data.invites;
  ok(!forB.some(i=>i.host==='anna'),'the blocker still has the blocked person\'s invite');
  const third=(await W.call('GET','invites',undefined,a)).data.invites.find(i=>i.host==='carl');
  is(third.guests.map(g=>g.handle).sort(),['anna'],'the blocked person is still named in a guest list');
});

t('unblocking allows a new request and does not bring the friendship back',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn');
  await W.friends(a,b);await W.call('POST','blocks',{handle:'bjorn'},a);
  is((await W.call('GET','blocks',undefined,a)).data.blocked.map(x=>x.handle),['bjorn']);
  is((await W.call('GET','friends',undefined,a)).data.blocked,1,'the friends list does not count the blocked');
  is((await W.call('DELETE','blocks',{handle:'bjorn'},a)).data,{status:'none'});
  is((await W.call('GET','friends',undefined,a)).data.friends.length,0,'the friendship came back by itself');
  is((await W.call('POST','friends/request',{handle:'anna'},b)).data.status,'pending');
});

t('blocking refuses nonsense: no session, yourself, nobody, an empty body',async()=>{
  const W=await world(), a=W.user('anna');
  is((await W.call('POST','blocks',{handle:'bjorn'})).status,401);
  is((await W.call('POST','blocks',{handle:'anna'},a)).data.error,'block.self');
  is((await W.call('POST','blocks',{handle:'nobody'},a)).status,404);
  const e=await W.call('POST','blocks','',a);ok(e.status===400,'empty body: '+e.status);
  is((await W.call('POST','blocks','[1,2]',a)).status,400);
});

t('a comment report keeps a copy, is one report however often sent, and writes the owner one letter',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn');
  await W.friends(a,b);await W.workout(a,'wa1');
  const cid=await W.comment(b,'wa1','stygg kommentar');
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'abuse'},a)).data,{ok:true});
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'spam'},a)).data,{ok:true},'a repeat is refused instead of being one report');
  const r=rows(W,'SELECT kind,target_id,target_user_id,reason,content,status FROM reports');
  is(r,[{kind:'comment',target_id:cid,target_user_id:b.id,reason:'abuse',content:'stygg kommentar',status:'open'}]);
  await W.settle();
  is(W.mail.length,1,'letters to the owner');
  ok(W.mail[0].to[0]==='hello@overhuman.app'&&/stygg kommentar/.test(W.mail[0].text)&&/@bjorn/.test(W.mail[0].text),'the letter does not say what and who');
  await W.call('DELETE','comments',{workout_id:'wa1',id:cid},b);
  is(rows(W,'SELECT content FROM reports')[0].content,'stygg kommentar','the copy went with the comment');
});

t('only what the reporter can see can be reported; own words and bad input are refused',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'), s=W.user('stranger');
  await W.friends(a,b);await W.workout(a,'wa1');
  const cid=await W.comment(b,'wa1','hei');
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'spam'},s)).status,404,'a stranger reports a comment they cannot see');
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'spam'},b)).data.error,'report.own');
  is((await W.call('POST','reports',{kind:'workout',id:'wa1',reason:'spam'},s)).status,404);
  is((await W.call('POST','reports',{kind:'workout',id:'wa1',reason:'spam'},a)).data.error,'report.own');
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'boring'},a)).data.error,'report.reason');
  is((await W.call('POST','reports',{kind:'post',id:cid,reason:'spam'},a)).data.error,'report.kind');
  is((await W.call('POST','reports',{kind:'comment',reason:'spam'},a)).data.error,'report.id');
  is((await W.call('POST','reports',{kind:'comment',id:'nope',reason:'spam'},a)).status,404);
  is((await W.call('POST','reports',{kind:'comment',id:cid,reason:'spam'})).status,401);
  is((await W.call('POST','reports','',a)).status,400);
  is(rows(W,'SELECT COUNT(*) n FROM reports')[0].n,0,'something was stored');
});

t('a message report: only one sent to the reporter; a user report carries their last messages',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await W.friends(a,b);await W.friends(b,c);
  await W.call('POST','messages',{to:'anna',body:'en'},b);await W.call('POST','messages',{to:'anna',body:'to'},b);
  await W.call('POST','messages',{to:'carl',body:'privat'},b);
  const toA=rows(W,'SELECT id,to_id FROM messages WHERE body=?','to')[0].id, toC=rows(W,'SELECT id FROM messages WHERE body=?','privat')[0].id;
  is((await W.call('POST','reports',{kind:'message',id:toC,reason:'spam'},a)).status,404,'someone else\'s message');
  is((await W.call('POST','reports',{kind:'message',id:toA,reason:'spam'},b)).data.error,'report.own');
  is((await W.call('POST','reports',{kind:'message',id:toA,reason:'abuse'},a)).data,{ok:true});
  is((await W.call('POST','reports',{kind:'user',id:'@Bjorn',reason:'abuse'},a)).data,{ok:true});
  const u=rows(W,"SELECT target_id,content FROM reports WHERE kind='user'")[0];
  is(u.target_id,'bjorn');
  ok(/> en\n> to$/.test(u.content)&&!/privat/.test(u.content),'the copy: '+u.content);
});

t('only the owner sees and acts on reports; remove takes the content, closing every report about it',async()=>{
  const W=await world(), o=W.owner('owner'), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await W.friends(a,b);await W.friends(c,a);await W.workout(a,'wa1');
  const cid=await W.comment(b,'wa1','stygg');
  await W.call('POST','reports',{kind:'comment',id:cid,reason:'abuse'},a);
  await W.call('POST','reports',{kind:'comment',id:cid,reason:'hate'},c);
  await W.call('POST','reports',{kind:'user',id:'bjorn',reason:'abuse'},a);
  is((await W.call('GET','reports',undefined,a)).status,403);
  is((await W.call('POST','reports/resolve',{id:'x',action:'dismiss'},a)).status,403);
  is((await W.call('GET','friends',undefined,a)).data.reports,null,'a person who is not the owner is told the count');
  is((await W.call('GET','friends',undefined,o)).data.reports,3);
  const list=(await W.call('GET','reports',undefined,o)).data.reports;
  is(list.map(r=>[r.kind,r.reason,r.by,r.about]),[['comment','abuse','anna','bjorn'],['comment','hate','carl','bjorn'],['user','abuse','anna','bjorn']]);
  is((await W.call('POST','reports/resolve',{id:list[2].id,action:'remove'},o)).data.error,'report.action','a person cannot be "removed"');
  is((await W.call('POST','reports/resolve',{id:list[0].id,action:'delete'},o)).data.error,'report.action');
  is((await W.call('POST','reports/resolve',{id:list[0].id,action:'remove'},o)).data,{ok:true});
  is(rows(W,'SELECT COUNT(*) n FROM comments')[0].n,0,'the comment is still there');
  is(rows(W,"SELECT COUNT(*) n FROM reports WHERE status='open'")[0].n,1,'both reports on the comment closed, the user one open');
  is((await W.call('POST','reports/resolve',{id:list[0].id,action:'dismiss'},o)).status,404,'a closed report acted on twice');
  is((await W.call('POST','reports/resolve',{id:list[2].id,action:'dismiss'},o)).data,{ok:true});
  is((await W.call('GET','reports',undefined,o)).data.reports.length,0);
});

t('removing a reported workout takes its likes and comments with it',async()=>{
  const W=await world(), o=W.owner('owner'), a=W.user('anna'), b=W.user('bjorn');
  await W.friends(a,b);await W.workout(b,'wb1','tittel');
  await W.call('POST','likes',{workout_id:'wb1'},a);await W.comment(a,'wb1','hei');
  await W.call('POST','reports',{kind:'workout',id:'wb1',reason:'spam'},a);
  const id=(await W.call('GET','reports',undefined,o)).data.reports[0].id;
  ok(/tittel/.test((await W.call('GET','reports',undefined,o)).data.reports[0].content));
  await W.call('POST','reports/resolve',{id,action:'remove'},o);
  is(['workouts','likes','comments'].map(x=>rows(W,'SELECT COUNT(*) n FROM '+x)[0].n),[0,0,0]);
});

t('removing a reported workout leaves it alone once it is no longer the reported person\'s',async()=>{
  const W=await world(), o=W.owner('owner'), a=W.user('anna'), b=W.user('bjorn'), c=W.user('carl');
  await W.friends(a,b);await W.workout(b,'wb1','tittel');
  await W.call('POST','likes',{workout_id:'wb1'},a);await W.comment(a,'wb1','hei');
  await W.call('POST','reports',{kind:'workout',id:'wb1',reason:'spam'},a);
  const id=(await W.call('GET','reports',undefined,o)).data.reports[0].id;
  /* The row now stands for another person's workout under the same id. */
  W.DB.db.prepare('UPDATE workouts SET user_id=? WHERE id=?').run(c.id,'wb1');
  is((await W.call('POST','reports/resolve',{id,action:'remove'},o)).data,{ok:true});
  is(['workouts','likes','comments'].map(x=>rows(W,'SELECT COUNT(*) n FROM '+x)[0].n),[1,1,1],'carl\'s workout and what is on it stay');
  is((await W.call('GET','reports',undefined,o)).data.reports.length,0,'the report is closed');
});

t('removing a reported comment or message takes only what the reported person wrote',async()=>{
  const W=await world(), o=W.owner('owner'), a=W.user('anna'), b=W.user('bjorn');
  await W.friends(a,b);await W.workout(a,'wa1','Legs');
  const cid=await W.comment(b,'wa1','stygt');
  await W.call('POST','reports',{kind:'comment',id:cid,reason:'abuse'},a);
  W.DB.db.prepare('UPDATE comments SET user_id=? WHERE id=?').run(a.id,cid);
  const id=(await W.call('GET','reports',undefined,o)).data.reports[0].id;
  await W.call('POST','reports/resolve',{id,action:'remove'},o);
  is(rows(W,'SELECT COUNT(*) n FROM comments')[0].n,1,'a comment that is not bjorn\'s stays');
});
t('more than 30 reports a day from one person is refused',async()=>{
  const W=await world(), a=W.user('anna');
  for(let i=0;i<30;i++){W.user('u'+i);is((await W.call('POST','reports',{kind:'user',id:'u'+i,reason:'spam'},a)).status,200)}
  W.user('one_more');
  is((await W.call('POST','reports',{kind:'user',id:'one_more',reason:'spam'},a)).status,429);
});

/* Ivan, 21 Dec: his main account and a backup both act on reports. The
   secret holds several ids separated by commas (worker/admin.js ownerIds);
   the stand's ids are u1, u2 … so u1 is a real prefix of u10. */
t('two owners in OWNER_USER_ID both see the reports; blanks and a trailing comma ignored; ",," nobody; a prefix never',async()=>{
  const W=await world(), o=W.owner('owner'), a=W.user('anna');
  for(let i=0;i<7;i++)W.user('p'+i);
  const ten=W.user('tenth');
  is([o.id,ten.id],['u1','u10'],'the stand\'s ids');
  const setOwners=v=>{W.env.OWNER_USER_ID=v};
  const q=async who=>(await W.call('GET','reports',undefined,who)).status;
  setOwners(o.id);is([await q(o),await q(a)],[200,403],'one id');
  setOwners(o.id+','+a.id);is([await q(o),await q(a),await q(ten)],[200,200,403],'two ids');
  setOwners('  '+o.id+' ,  '+a.id+'  ');is([await q(o),await q(a)],[200,200],'"a, b" with blanks');
  setOwners(a.id+',');is([await q(a),await q(o)],[200,403],'a trailing comma');
  for(const v of [',,','',' , ']){setOwners(v);is([await q(o),await q(a),await q(ten)],[403,403,403],JSON.stringify(v)+' made someone the owner')}
  setOwners(o.id);is(await q(ten),403,'u10 passed for the owner u1');
  setOwners(ten.id);is([await q(ten),await q(o)],[200,403],'u1 passed for the owner u10');
});

t('no owner configured: nobody is the owner',async()=>{
  const W=await boot({}), a=W.user('owner');
  is((await W.call('GET','reports',undefined,a)).status,403);
});

t('a post and a message held by moderation are hidden wherever they can be read',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'); await W.friends(a,b);
  await W.workout(a,'w1','Legs');
  await W.call('POST','messages',{to:'bjorn',body:'first'},a); await W.call('POST','messages',{to:'bjorn',body:'second'},a);
  is((await W.call('GET','workout?id=w1',undefined,b)).status,200,'precondition: ');
  const ids=rows(W,'SELECT id FROM messages WHERE body = ?','second');
  is(ids.length,1,'precondition: the message is stored');
  W.DB.db.prepare("INSERT INTO mod_holds VALUES ('workout','w1',?,1)").run(a.id);
  W.DB.db.prepare("INSERT INTO mod_holds VALUES ('message',?,?,1)").run(ids[0].id,a.id);
  is((await W.call('GET','workout?id=w1',undefined,b)).status,404,'the post by its address: ');
  const th=async who=>(await W.call('GET','messages',undefined,who)).data.threads.map(x=>x.last_body);
  is(await th(b),['first'],'the list of chats: ');
  /* the author sees their own, as in the feed and the chat */
  is((await W.call('GET','workout?id=w1',undefined,a)).status,200,'the author: '); is(await th(a),['second'],'the author: ');
});
t('an invitation and a friend request follow the rules of a message: a banned person, the words, a count a day',async()=>{
  const W=await world(), a=W.user('anna'), b=W.user('bjorn'); W.user('carl'); await W.friends(a,b);
  const inv=(note,place)=>W.call('POST','invites',{starts_at:Date.now()+9e6,guests:['bjorn'],note,place},a);
  is((await inv('Legs at six','Gym')).status,200,'precondition: ');
  const {sexualText}=await import('../worker/moderation.js'), bad=['sex tonight','porn','nudes'].find(sexualText);
  ok(bad,'precondition: a phrase the filter knows');
  is((await inv(bad)).data.error,'text.sexual','the note: '); is((await inv('ok',bad)).data.error,'text.sexual','the place: ');
  let n=1; while(n<100&&(await inv('n '+n)).status===200)n++;
  ok(n<=30,'no more than 30 a day, got '+n);
  W.DB.db.prepare("INSERT INTO mod_actions (id,user_id,action,reason,created_at) VALUES ('x',?,'ban','spam',1)").run(a.id);
  is((await inv('hi')).data.error,'mod.banned','an invitation: ');
  is((await W.call('POST','friends/request',{handle:'carl'},a)).data.error,'mod.banned','a friend request: ');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
