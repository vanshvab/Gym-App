/* OVERHUMAN — invite links and the exact-nickname lookup (worker/invite.js),
   against the real Worker and the real schema (test/worker-harness.js).

   WHAT THIS CHECKS
     - rule 2 order: no session is 401 before anything else; a malformed token
       or nickname is 400; an unknown, revoked, own or blocked link is the same 404;
     - one live link per person; revoking issues a new one and kills the old;
     - accepting makes both people friends (both rows accepted), even over a
       pending request, and says so only once;
     - who brought whom is written once, for a new account only, never changed;
     - the lookup answers an exact nickname only, never a partial one, never an
       email, nothing for a blocked person, and is rate-limited per person;
     - accepts are rate-limited per person. */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), stranger=W.user('olena','Olena'), blocked=W.user('petro','Petro');
  /* Masha and Petro are new accounts (made now); Olena is old (the harness makes created_at 1). */
  W.DB.db.prepare('UPDATE users SET created_at=? WHERE id IN (?,?)').run(Date.now(),masha.id,blocked.id);
  const rows=(a,b)=>W.DB.db.prepare('SELECT user_id,friend_id,status FROM friends WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?) ORDER BY user_id').all(a.id,b.id,b.id,a.id);

  await t('no session: every invite route is 401',async()=>{
    for(const [m,p,b] of [['GET','invite/link'],['POST','invite/link',{revoke:true}],['GET','invite/peek?token='+'a'.repeat(32)],['POST','invite/accept',{token:'a'.repeat(32)}],['GET','users/lookup?handle=ivan']])
      is((await W.call(m,p,b)).status,401,m+' '+p);
  });

  const l1=(await W.call('GET','invite/link',undefined,ivan)).data.token;
  await t('a link is a 32-hex random token, and asking again gives the same live one',async()=>{
    ok(/^[0-9a-f]{32}$/.test(l1),'token '+l1);
    is((await W.call('GET','invite/link',undefined,ivan)).data.token,l1);
  });

  await t('malformed input is 400, never 500',async()=>{
    is((await W.call('POST','invite/accept',{token:'nope'},masha)).status,400);
    is((await W.call('POST','invite/accept','null',masha)).status,400);
    is((await W.call('POST','invite/accept','[]',masha)).status,400);
    is((await W.call('GET','invite/peek?token=x',undefined,masha)).status,400);
    is((await W.call('POST','invite/link',{},ivan)).status,400,'link POST without revoke');
    is((await W.call('GET','users/lookup?handle=a',undefined,masha)).status,400,'one letter');
  });

  await t('an unknown token and one\'s own token are the same 404',async()=>{
    is((await W.call('GET','invite/peek?token='+'0'.repeat(32),undefined,masha)).status,404);
    is((await W.call('POST','invite/accept',{token:l1},ivan)).status,404,'own link');
  });

  await t('peek names the inviter and says they are not friends yet, with no email anywhere',async()=>{
    const r=await W.call('GET','invite/peek?token='+l1,undefined,masha);
    is(r.status,200);is(r.data,{handle:'ivan',name:'Ivan',friends:false});
    ok(JSON.stringify(r.data).indexOf('@example')<0,'an email in the answer');
  });

  await t('invite/who needs no session: the name and nickname behind a live token, nothing else',async()=>{
    const r=await W.call('GET','invite/who?token='+l1);
    is(r.status,200);is(r.data,{handle:'ivan',name:'Ivan'});
    is((await W.call('GET','invite/who?token='+'0'.repeat(32))).status,404,'unknown');
    is((await W.call('GET','invite/who?token=x')).status,400,'malformed');
    is((await W.call('GET','invite/who')).status,400,'missing');
  });
  await t('invite/who is limited per network (30 in 15 minutes, then 429)',async()=>{
    let last=0;const ip={'cf-connecting-ip':'203.0.113.7'};
    for(let i=0;i<31;i++)last=(await W.call('GET','invite/who?token='+'0'.repeat(32),undefined,null,ip)).status;
    is(last,429);
    is((await W.call('GET','invite/who?token='+l1,undefined,null,{'cf-connecting-ip':'203.0.113.8'})).status,200,'another network');
  });

  /* Masha had sent Ivan a request before; the invite turns it into a friendship. */
  await W.call('POST','friends/request',{handle:'ivan'},masha);
  await t('accepting makes both friends, over a pending request',async()=>{
    const r=await W.call('POST','invite/accept',{token:l1},masha);
    is(r.status,200);is(r.data.status,'friends');
    is(rows(ivan,masha).map(x=>x.status),['accepted','accepted']);
  });
  await t('who brought her is written once, for a new account',async()=>{
    const a=W.DB.db.prepare('SELECT invited_by,token FROM invite_attr WHERE user_id=?').get(masha.id);
    ok(a,'no attribution row');is(a.invited_by,ivan.id);is(a.token,l1);
    await W.call('POST','invite/accept',{token:l1},masha);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM invite_attr WHERE user_id=?').get(masha.id).n,1,'rows');
  });
  await t('an old account becomes a friend but is not attributed',async()=>{
    is((await W.call('POST','invite/accept',{token:l1},stranger)).status,200);
    is(rows(ivan,stranger).map(x=>x.status),['accepted','accepted']);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM invite_attr WHERE user_id=?').get(stranger.id).n,0);
  });

  const l2=(await W.call('POST','invite/link',{revoke:true},ivan)).data.token;
  await t('revoking issues a new link and the old one is a 404 at once',async()=>{
    ok(l2&&l2!==l1,'same token');
    is((await W.call('GET','invite/peek?token='+l1,undefined,blocked)).status,404);
    is((await W.call('GET','invite/peek?token='+l2,undefined,blocked)).status,200);
  });

  await W.call('POST','blocks',{handle:'petro'},ivan);
  await t('a blocked person gets the same 404 for the link and nothing from the lookup',async()=>{
    is((await W.call('GET','invite/peek?token='+l2,undefined,blocked)).status,404);
    is((await W.call('POST','invite/accept',{token:l2},blocked)).status,404);
    is((await W.call('GET','users/lookup?handle=ivan',undefined,blocked)).data,{user:null});
    is(rows(ivan,blocked).length,0,'a friendship row appeared');
  });

  await t('the lookup answers an exact nickname only, with the relation and no email',async()=>{
    is((await W.call('GET','users/lookup?handle=@Masha',undefined,ivan)).data,{user:{handle:'masha',name:'Masha',relation:'friends',follow:'none',chat:'friend'}});
    is((await W.call('GET','users/lookup?handle=mash',undefined,ivan)).data,{user:null},'a partial nickname found someone');
    is((await W.call('GET','users/lookup?handle=ivan',undefined,ivan)).data,{user:null},'oneself');
  });

  await t('lookups are limited per person (60 an hour, then 429)',async()=>{
    const who=W.user('lookerx','L');let last=0;
    for(let i=0;i<61;i++)last=(await W.call('GET','users/lookup?handle=masha',undefined,who)).status;
    is(last,429);
  });
  await t('accepts are limited per person (20 a day, then 429)',async()=>{
    const who=W.user('acceptx','A');let last=0;
    for(let i=0;i<21;i++)last=(await W.call('POST','invite/accept',{token:'f'.repeat(32)},who)).status;
    is(last,429);
  });

  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
