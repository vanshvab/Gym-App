/* OVERHUMAN — a family and its one shopping list on the server (worker/family.js), through the real Worker over the
   real schema (test/worker-harness.js).

   Ivan, 28 Dec: «створити сім'ю в нашому Overhuman і бачити там, умовно, свою дружину, що вона хоче купити»; the
   pictures of steps 1–3 approved that day: a family is five people, not six; the one who runs it asks people in and
   takes them out, anyone may leave; a family sees the list and nothing else.

     1. no session → 401; no family → 404 on the list;
     2. only a friend can be asked in, by the one who runs the family; five seats, invitations included;
     3. a link is for one person: once taken by someone it is nobody else's; it ends after seven days;
     4. a member sees the same list, with who put a line on and who has it in the bag;
     5. two phones: the later decision about a line wins; ticking what is already in the bag keeps both names;
        a phone back from a shop with old changes does not undo a newer one;
     6. what is taken off can be put back, and the log says who did what;
     7. remove and leave: only the one who runs it removes; leaving hands it on; the last one out takes it all;
     8. a family never sees a diary: the list answers only lines, names and changes;
     9. erasing an account takes it out of its family, and a family with nobody else is gone whole.

     node test/worker-family.test.js                                        */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const {eraseUser}=await import(require('path').join(H.ROOT,'worker','account.js'));
  W.erase=u=>eraseUser(W.env,{id:u.id,email:u.handle+'@example.no'});
  const ivan=W.user('ivan','Ivan'), olia=W.user('olia','Olia'), max=W.user('max','Max'), kat=W.user('kat','Kat'),
        dan=W.user('dan','Dan'), eva=W.user('eva','Eva'), stranger=W.user('stranger','Stranger');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  for(const x of [olia,max,kat,dan,eva])await friends(ivan,x);
  const fam=who=>W.call('GET','family',undefined,who);
  const list=who=>W.call('GET','family/list',undefined,who);
  const ops=(who,o)=>W.call('POST','family/list',{ops:o},who);
  const accept=async who=>{const r=await fam(who);ok(r.data.incoming.length,'no invitation for '+who.handle);return W.call('POST','family/respond',{id:r.data.incoming[0].id,accept:true},who)};
  const item=(r,id)=>r.data.items.find(x=>x.id===id);

  await t('no session: 401; no family: the list is 404 and family is null',async()=>{
    is((await W.call('GET','family')).status,401);
    is((await W.call('GET','family/list')).status,401);
    is((await list(ivan)).status,404);
    is((await fam(ivan)).data.fam,null);
  });

  await t('making one: I run it, alone; a second one is refused',async()=>{
    const r=await W.call('POST','family/create',{},ivan);
    is(r.status,200); is(r.data.fam.members.map(m=>[m.handle,m.runs,m.me]),[['ivan',true,true]]); is(r.data.fam.mine,true);
    is((await W.call('POST','family/create',{},ivan)).data.error,'family.have');
  });

  await t('only a friend is asked in; a stranger is refused and gets nothing',async()=>{
    is((await W.call('POST','family/invite',{handle:'stranger'},ivan)).data.error,'family.friend');
    is((await fam(stranger)).data.incoming.length,0);
    const r=await W.call('POST','family/invite',{handle:'olia'},ivan);
    is(r.data.fam.sent.map(s=>s.handle),['olia']);
    is((await fam(olia)).data.incoming.map(i=>i.from.handle),['ivan']);
  });

  await t('before saying yes the person sees nothing of the list',async()=>{
    is((await list(olia)).status,404);
  });

  await t('yes: in the family, the same list, the invitation gone',async()=>{
    const r=await accept(olia);
    is(r.data.fam.members.map(m=>m.handle),['ivan','olia']); is(r.data.fam.mine,false); is(r.data.incoming.length,0);
    is((await fam(ivan)).data.fam.sent.length,0);
  });

  await t('only the one who runs it asks people in',async()=>{
    is((await W.call('POST','family/invite',{handle:'max'},olia)).data.error,'family.runs');
  });

  await t('five seats, the open invitations counted: a sixth is refused',async()=>{
    await W.call('POST','family/invite',{handle:'max'},ivan); await W.call('POST','family/invite',{handle:'kat'},ivan); await W.call('POST','family/invite',{handle:'dan'},ivan);
    is((await W.call('POST','family/invite',{handle:'eva'},ivan)).data.error,'family.full');
    is((await W.call('POST','family/link',{},ivan)).data.error,'family.full');
    const s=(await fam(ivan)).data.fam.sent; is(s.map(x=>x.handle),['max','kat','dan']);
    await W.call('POST','family/cancel',{id:s[2].id},ivan);                       // dan's taken back: a seat again
    is((await fam(dan)).data.incoming.length,0,'a taken-back invitation still shows');
  });

  await t('a link is for one person: the first to open it has it; another gets family.gone',async()=>{
    const {token}=(await W.call('POST','family/link',{},ivan)).data; ok(token&&token.length>=30,'token');
    const r=await W.call('POST','family/join',{token},eva);
    is(r.data.incoming.map(i=>i.from.handle),['ivan']);
    is((await W.call('POST','family/join',{token},stranger)).data.error,'family.gone');
    is((await W.call('POST','family/join',{token:'nope'},stranger)).status,410);
  });

  await t('a link older than seven days is gone',async()=>{
    const {token}=(await W.call('POST','family/link',{},ivan)).data;
    W.DB.db.prepare('UPDATE family_invites SET expires_at = ?1 WHERE to_id IS NULL').run(Date.now()-1);
    is((await W.call('POST','family/join',{token},stranger)).data.error,'family.gone');
  });

  const t0=Date.now()-6e4;                                                        // a minute back: every change stays in the past
  await t('a line from one phone is on the other with who put it on',async()=>{
    await ops(olia,[{op:'put',id:'milk',at:t0,data:{b:'milk',name:'Milk'},g:2000}]);
    const r=await list(ivan), m=item(r,'milk');
    is([m.on,m.got,m.by,m.g,m.mine],[1,0,'olia',2000,0]);
    const l=r.data.log.filter(x=>x.id==='milk'); is(l[0].who+':'+l[0].kind,'olia:add');
  });

  await t('grams for the same food from two people add up, each keeps their own',async()=>{
    await ops(ivan,[{op:'put',id:'milk',at:t0+1,data:{b:'milk',name:'Milk'},g:1000}]);
    const m=item(await list(ivan),'milk'); is([m.g,m.mine,m.by],[3000,1000,'olia']);
  });

  await t('both tick the same line: in the bag once, with both names',async()=>{
    await ops(olia,[{op:'got',id:'milk',on:1,at:t0+10}]);
    await ops(ivan,[{op:'got',id:'milk',on:1,at:t0+11}]);
    const m=item(await list(ivan),'milk'); is([m.got,m.gotBy,m.also],[1,'olia','ivan']);
  });

  await t('a phone back from a shop with an older change does not undo a newer one',async()=>{
    await ops(olia,[{op:'got',id:'milk',on:0,at:t0+20}]);                         // Olia put it back at +20
    await ops(ivan,[{op:'got',id:'milk',on:1,at:t0+15}]);                         // Ivan's offline tick from +15 arrives late
    is(item(await list(ivan),'milk').got,0);
    await ops(ivan,[{op:'got',id:'milk',on:1,at:t0+30}]);                         // a later tick wins
    is(item(await list(olia),'milk').gotBy,'ivan');
  });

  await t('taken off and put back; the log says who and what',async()=>{
    await ops(olia,[{op:'put',id:'txt:soap',at:t0+40,data:{t:'Soap'}},{op:'put',id:'txt:мило дитяче',at:t0+40,data:{t:'Мило дитяче'}}]);
    await ops(ivan,[{op:'off',id:'txt:soap',at:t0+41}]);
    let s=item(await list(olia),'txt:soap'); is(s.on,0,'off');
    await ops(olia,[{op:'back',id:'txt:soap',at:t0+42}]);
    s=item(await list(olia),'txt:soap'); is([s.on,s.got],[1,0]);
    const log=(await list(olia)).data.log.filter(l=>l.id==='txt:soap').map(l=>l.who+':'+l.kind+':'+l.name);
    is(log,['olia:back:Soap','ivan:off:Soap','olia:add:Soap']);
  });

  await t('a new list takes off only what is in the bag',async()=>{
    await ops(ivan,[{op:'new',at:t0+50}]);
    const r=await list(ivan); is([item(r,'milk').on,item(r,'txt:soap').on],[0,1]);
  });

  await t('the list answers lines, names and changes, never anything of a diary or a body',async()=>{
    const r=await list(olia), keys=new Set();
    r.data.items.forEach(x=>Object.keys(x).forEach(k=>keys.add(k)));
    for(const k of keys)ok(['id','g','mine','n','on','got','by','gotBy','also','gotAt','at','b','f','t','name','rc'].indexOf(k)>=0,'unexpected field '+k);
    is(Object.keys(r.data).sort(),['at','items','log','people']);
    r.data.people.forEach(p=>is(Object.keys(p).sort(),['ava','handle','me','name']));
  });

  await t('bad lines are refused, nothing kept',async()=>{
    const before=W.DB.db.prepare('SELECT COUNT(*) AS n FROM family_items').get().n;
    await ops(olia,[{op:'put',id:'x',data:{}},{op:'put',id:'x'.repeat(121),data:{t:'Too long'}},{op:'put',id:'',data:{t:'No id'}},{op:'drop',id:'milk'}]);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM family_items').get().n,before);
    is((await W.call('POST','family/list',{ops:'x'},olia)).data.error,'family.bad');
  });

  await t('only the one who runs it takes someone out; then they see nothing',async()=>{
    await accept(max);
    is((await W.call('POST','family/remove',{handle:'max'},olia)).data.error,'family.runs');
    const r=await W.call('POST','family/remove',{handle:'max'},ivan);
    is(r.data.fam.members.map(m=>m.handle),['ivan','olia']);
    is((await list(max)).status,404);
  });

  await t('leaving hands the family on to the person named',async()=>{
    const r=await W.call('POST','family/leave',{to:'olia'},ivan);
    is(r.data.fam,null);
    const o=(await fam(olia)).data.fam; is(o.mine,true); is(o.members.map(m=>[m.handle,m.runs]),[['olia',true]]);
    is((await list(olia)).data.items.length>0,true,'the list stays with the family');
  });

  await t('someone already in a family is asked to leave it first',async()=>{
    await friends(olia,kat); await W.call('POST','family/invite',{handle:'kat'},olia);
    await W.call('POST','family/create',{},kat);                                // kat has one of their own now
    const r=await fam(kat); ok(r.data.incoming.length,'the invitation is still there to see');
    is((await W.call('POST','family/respond',{id:r.data.incoming[0].id,accept:true},kat)).data.error,'family.have');
  });

  await t('the last one out takes it all: no lines, no changes, no invitations left',async()=>{
    const id=(await fam(olia)).data.fam.id;
    await W.call('POST','family/leave',{},olia);
    for(const tb of ['family_items','family_log','family_invites','family_members'])
      is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM '+tb+' WHERE family_id = ?').get(id).n,0,tb);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM families WHERE id = ?').get(id).n,0);
  });

  await t('erasing an account: out of its family, the family runs on under the next person, its name off the lines',async()=>{
    await W.call('POST','family/create',{},dan);
    await friends(dan,eva); await W.call('POST','family/invite',{handle:'eva'},dan); await accept(eva);
    await ops(dan,[{op:'put',id:'bread',at:Date.now(),data:{b:'bread',name:'Bread'},g:500}]);
    const fid=(await fam(eva)).data.fam.id;
    await W.erase(dan);
    is(W.DB.db.prepare('SELECT owner_id FROM families WHERE id = ?').get(fid).owner_id,eva.id);
    is(W.DB.db.prepare("SELECT by_id FROM family_items WHERE family_id = ? AND id = 'bread'").get(fid).by_id,'erased');
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM family_members WHERE user_id = ?').get(dan.id).n,0);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM family_log WHERE user_id = ?').get(dan.id).n,0);
  });

  await t('erasing the only member takes the whole family',async()=>{
    const fid=(await fam(kat)).data.fam.id;
    await W.erase(kat);
    is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM families WHERE id = ?').get(fid).n,0);
  });

  await t('what the privacy page says is kept: changes and lines taken off 30 days, an unanswered invitation 7 + 30 days',async()=>{
    const fs=require('fs'), PAGE=fs.readFileSync(require('path').join(H.ROOT,'public','privacy.html'),'utf8');
    for(const s of ['What changed on the list is kept 30 days','works for one person for 7 days','ends after 7 days and is deleted 30 days later'])ok(PAGE.indexOf(s)>=0,'privacy.html no longer says «'+s+'»');
    const {retentionSweep}=await import(require('path').join(H.ROOT,'worker','retention.js'));
    const db=W.DB.db, now=Date.now(), D=864e5;
    db.prepare("INSERT INTO family_log (family_id, at, user_id, kind) VALUES ('fx', ?, 'u', 'add')").run(now-31*D);
    db.prepare("INSERT INTO family_log (family_id, at, user_id, kind) VALUES ('fx', ?, 'u', 'add')").run(now-29*D);
    db.prepare("INSERT INTO family_items (family_id, id, data, on_, by_id, at, created_at) VALUES ('fx','old','{}',0,'u',?,?)").run(now-31*D,now-31*D);
    db.prepare("INSERT INTO family_items (family_id, id, data, on_, by_id, at, created_at) VALUES ('fx','on','{}',1,'u',?,?)").run(now-90*D,now-90*D);
    db.prepare("INSERT INTO family_invites (id, family_id, from_id, state, created_at, expires_at) VALUES ('iold','fx','u','open',?,?)").run(now-38*D,now-31*D);
    db.prepare("INSERT INTO family_invites (id, family_id, from_id, state, created_at, expires_at) VALUES ('inew','fx','u','open',?,?)").run(now-36*D,now-29*D);
    await retentionSweep(W.env,now);
    is(db.prepare("SELECT COUNT(*) AS n FROM family_log WHERE family_id='fx'").get().n,1,'log');
    is(db.prepare("SELECT id FROM family_items WHERE family_id='fx'").all().map(r=>r.id),['on'],'a line still on the list stays, however old');
    is(db.prepare("SELECT id FROM family_invites WHERE family_id='fx'").all().map(r=>r.id),['inew'],'invites');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
