/* A friend never sees someone else's email (Ivan, 11 Dec; queue.md "Friends", item 1, P0).

   Two layers, because either one can leak:

   1. THE SERVER - the real Worker over the real schema (test/worker-harness.js). Ivan has a
      distinctive private address; Masha (his friend), Olga (a pending requester) and a stranger
      call every route that returns people. Not one response, for any of them, contains the
      address, its local part or its domain. The expected value is "absent", worked out from what
      was put in the database, never read off a response.
   2. THE SCREEN - the friends list is drawn from a payload that DOES carry an `email` field
      (a hostile or buggy server); the screen must still show only the name and the handle.

   Mutation checked by hand: selecting u.email in the friends query, or drawing f.email in
   clFriends (ui/crew-look.js; the classic renderFriends went with the classic design, 15 Dec),
   turns the matching case red. */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const SECRET_LOCAL='ivan.private.person', SECRET_DOMAIN='mailbox-private.example', SECRET=SECRET_LOCAL+'@'+SECRET_DOMAIN;
const NEEDLES=[SECRET,SECRET_LOCAL,SECRET_DOMAIN];
function leaks(what,res){
  const s=JSON.stringify(res.data);
  NEEDLES.forEach(function(n){ok(s.indexOf(n)<0,what+' ('+res.status+') leaks "'+n+'": '+s.slice(0,200))});
}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olga=W.user('olga','Olga'), zed=W.user('zed','Zed');
  W.DB.db.prepare('UPDATE users SET email=? WHERE id=?').run(SECRET,ivan.id);
  ok(W.DB.db.prepare('SELECT email FROM users WHERE id=?').get(ivan.id).email===SECRET,'the test setup did not store the address');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  await W.call('POST','friends/request',{handle:'ivan'},olga);          // pending, incoming for Ivan
  await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-01',title:'Push',sets:10}]},ivan);
  await W.call('POST','comments',{workout_id:'w1',body:'nice'},masha);
  await W.call('POST','messages',{to:'masha',body:'hi'},ivan);
  await W.call('POST','invites',{starts_at:Date.now()+86400000,place:'gym',guests:['masha']},ivan);
  const all=[];
  const hit=async function(who,label,method,p,body){const r=await W.call(method,p,body,who);all.push(label);leaks(label,r);return r};

  await t('the friend sees no email on any route',async function(){
    for(const [m,p,b] of [['GET','friends'],['GET','feed'],['GET','comments?workout_id=w1'],['GET','messages'],['GET','messages?with=ivan'],
      ['GET','invites'],['GET','pulse'],['GET','blocks']])
      await hit(masha,'masha '+m+' '+p,m,p,b);
  });
  await t('the pending requester sees no email',async function(){
    for(const [m,p] of [['GET','friends'],['GET','feed'],['GET','invites'],['GET','pulse']])await hit(olga,'olga '+m+' '+p,m,p);
    await hit(olga,'olga request again','POST','friends/request',{handle:'ivan'});
  });
  await t('a stranger sees no email, even asking for him',async function(){
    for(const [m,p] of [['GET','friends'],['GET','feed'],['GET','messages?with=ivan'],['GET','comments?workout_id=w1']])await hit(zed,'zed '+m+' '+p,m,p);
    await hit(zed,'zed request','POST','friends/request',{handle:'ivan'});
    await hit(zed,'zed message','POST','messages',{to:'ivan',body:'x'});
  });
  await t('the owner of the address still gets it from /me (it is theirs)',async function(){
    const r=await W.call('GET','me',undefined,ivan);ok(r.data.email===SECRET,'Ivan must still see his own address');
  });
  await t('the checks covered the people-returning routes',async function(){ok(all.length>=15,'only '+all.length+' calls were checked')});

  /* the screen */
  const A=await boot({lang:'en',seed:'none',state:"CL().token='t';CL().user={handle:'masha',name:'Masha'};"});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  await t('the friends list draws the name and handle, never an email, even if the payload carries one',async function(){
    const out=await A.page.evaluate(function(a){
      const d={friends:[{handle:'ivan',name:'Ivan',status:'accepted',email:a.e,mail:a.e,ava:null},
                        {handle:'olga',name:'Olga',status:'pending',incoming:true,email:a.e}]};
      const box=document.createElement('div');box.innerHTML=clFriends(d);
      /* usr() fences a person's own words with U0 / U1 so the translation pass leaves them alone; the pass takes the fences out */
      return (box.innerHTML+' '+box.textContent).split(U0).join('').split(U1).join('');
    },{e:SECRET});
    NEEDLES.forEach(function(n){ok(out.indexOf(n)<0,'the friends list shows "'+n+'"')});
    ok(/Ivan/.test(out)&&/@ivan/.test(out),'the list lost the name or handle');
  });
  await A.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
