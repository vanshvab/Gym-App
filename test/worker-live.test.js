/* OVERHUMAN — where you are now, for the family you pick (worker/live.js), through the real Worker over the real schema
   (test/worker-harness.js). The rules proposed 29 Dec (Claude Doc «Показувати рідним, де ти зараз»), before Ivan's yes:

     1. switched off: every route says live.off and keeps nothing;
     2. no session → 401; only people of my own family can be picked, never a friend outside it or a stranger;
     3. a picked member sees the sport, time, distance and places; a member not picked, a friend and a stranger see nothing;
     4. places closer than 10 s apart add nothing; a place from before Start or from the future is refused;
     5. Stop deletes the row at once; 24 h after Start it is gone even if the phone never spoke again;
     6. someone who leaves the family sees nothing any more;
     7. erasing the account deletes the row;
     8. relatives without the app: up to five addresses; a letter at Start with a link only that address has, which reads
        the map until Finish and nothing after; a letter at Finish without a link; one tap in a letter stops every letter
        from that person to that address; the letters name the sport, never a place.

     node test/worker-live.test.js                                            */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const box=[];
  const net=async(url,init)=>{if(String(url)==='https://api.resend.com/emails'){box.push(JSON.parse(init.body));return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}throw new Error('network unavailable in tests')};
  const W=await H.boot({env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'},net:net});
  const {eraseUser}=await import(require('path').join(H.ROOT,'worker','account.js'));
  const ivan=W.user('ivan','Ivan'), olia=W.user('olia','Olia'), max=W.user('max','Max'), pal=W.user('pal','Pal'), stranger=W.user('stranger','Stranger');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  for(const x of [olia,max,pal])await friends(ivan,x);
  await W.call('POST','family/create',{},ivan);
  for(const x of [olia,max]){await W.call('POST','family/invite',{handle:x.handle},ivan);const r=await W.call('GET','family',undefined,x);await W.call('POST','family/respond',{id:r.data.incoming[0].id,accept:true},x)}
  const see=who=>W.call('GET','live',undefined,who);

  await t('switched off: live.off, nothing kept',async()=>{
    const r=await W.call('POST','live/start',{sport:'run',to:['olia']},ivan);
    is(r.status,404); is(r.data.error,'live.off');
    const tb=await W.DB.prepare("SELECT name FROM sqlite_master WHERE name='family_live'").first();
    if(tb)is((await W.DB.prepare('SELECT COUNT(*) AS n FROM family_live').first()).n,0,'a row kept while off');
    is((await W.call('GET','live',undefined,olia)).data.error,'live.off');
  });

  W.env.LIVE_TEST=1;

  await t('no session: 401',async()=>{
    is((await W.call('GET','live')).status,401);
    is((await W.call('POST','live/start',{sport:'run',to:['olia']})).status,401);
  });

  await t('only my family can be picked: a friend outside it and a stranger are refused',async()=>{
    is((await W.call('POST','live/start',{sport:'run',to:['pal']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['stranger']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['olia','pal']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:[]},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['ivan']},stranger)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'car',to:['olia']},ivan)).data.error,'live.bad');
  });

  let t0;
  await t('start: picked Olia sees it; Max (family, not picked), Pal and a stranger see nothing',async()=>{
    const r=await W.call('POST','live/start',{sport:'ride',to:['olia']},ivan);
    is(r.status,200); is(r.data.live.sport,'ride'); is(r.data.live.to,1); t0=r.data.live.started;
    is(r.data.live.ends-t0,24*36e5,'ends 24 h after Start');
    const o=await see(olia); is(o.data.them.map(x=>[x.handle,x.sport,x.km]),[['ivan','ride',0]]);
    is((await see(max)).data.them,[]); is((await see(pal)).data.them,[]); is((await see(stranger)).data.them,[]);
  });

  await t('places: 10 s apart or more are kept, closer ones add nothing, before Start or future refused; time and km follow',async()=>{
    const now=Date.now();
    const pts=[{t:t0-5e3,lat:59.9,lon:10.7},{t:now,lat:59.91,lon:10.75},{t:now+3e3,lat:59.911,lon:10.751},
               {t:now+12e3,lat:59.912,lon:10.752},{t:now+36e5,lat:1,lon:1},{t:now,lat:95,lon:0}];
    // the 12 s one is "from the future" by under a minute only when now+12e3 <= server now + 60 s: allowed
    const r=await W.call('POST','live/at',{pts:pts,km:3.25,s:600},ivan);
    is(r.status,200); is(r.data.live.km,3.25); is(r.data.live.s,600);
    const o=(await see(olia)).data.them[0];
    is(o.pts.map(p=>[p[0],p[1]]),[[59.91,10.75],[59.912,10.752]]);
    is(o.km,3.25); is(o.s,600);
  });

  await t('nothing about health goes out: only these fields',async()=>{
    const o=(await see(olia)).data.them[0];
    is(Object.keys(o).sort(),['at','ava','handle','km','name','pts','s','sport','started']);
  });

  await t('stop: deleted at once, Olia sees nothing',async()=>{
    is((await W.call('POST','live/stop',{},ivan)).data.live,null);
    is((await see(olia)).data.them,[]);
    is((await W.DB.prepare('SELECT COUNT(*) AS n FROM family_live').first()).n,0);
    is((await W.call('POST','live/at',{pts:[]},ivan)).data.error,'live.none');
  });

  await t('24 h after Start the row is gone though the phone never spoke again',async()=>{
    await W.call('POST','live/start',{sport:'hike',to:['olia','max']},ivan);
    await W.DB.prepare('UPDATE family_live SET started_at = started_at - ?1').bind(24*36e5+1000).run();
    is((await see(olia)).data.them,[]);
    is((await W.DB.prepare('SELECT COUNT(*) AS n FROM family_live').first()).n,0);
  });

  await t('someone who leaves the family sees nothing any more',async()=>{
    await W.call('POST','live/start',{sport:'run',to:['olia','max']},ivan);
    is((await see(max)).data.them.length,1);
    await W.call('POST','family/leave',{},max);
    is((await see(max)).data.them,[]);
    is((await see(olia)).data.them.length,1);
  });

  const pub=(path)=>W.fetchRaw(new Request('https://overhuman.app/api/'+path,{method:path.indexOf('live/out')===0?'POST':'GET'})).then(async r=>({status:r.status,data:await r.json()}));
  const linkOf=m=>{const x=(m.html.match(/live\.html#k=([0-9a-f]{48})/)||[])[1];return x};
  const outOf=m=>(m.html.match(/live\.html#out=([0-9a-f]{48})/)||[])[1];
  let ids;
  await t('addresses: a bad one, a sixth and the same one twice are refused',async()=>{
    await W.call('POST','live/stop',{},ivan);
    is((await W.call('POST','live/contacts',{email:'not an address'},ivan)).data.error,'live.mail');
    for(const e of ['mama@example.no','tato@example.no','sis@example.no','bro@example.no','gran@example.no'])
      is((await W.call('POST','live/contacts',{email:e},ivan)).status,200);
    is((await W.call('POST','live/contacts',{email:'six@example.no'},ivan)).data.error,'live.full');
    is((await W.call('POST','live/contacts',{email:'MAMA@example.no'},ivan)).data.error,'live.have');
    ids=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts.map(c=>c.id);
    is(ids.length,5);
    is((await W.call('POST','live/start',{sport:'ride',mail:['nope']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'ride',mail:[ids[0]]},olia)).data.error,'live.to','someone else\'s address');
  });

  let k1,k2,out1;
  await t('Start: one letter per picked address, its own link, sport named, no place',async()=>{
    box.length=0;
    const r=await W.call('POST','live/start',{sport:'ride',to:['olia'],mail:[ids[0],ids[1]],lang:'en'},ivan);
    is(r.data.sent,2); is(box.map(m=>m.to[0]).sort(),['mama@example.no','tato@example.no']);
    ok(/started a ride/.test(box[0].subject),box[0].subject);
    const mama=box.find(m=>m.to[0]==='mama@example.no'), tato=box.find(m=>m.to[0]==='tato@example.no');
    k1=linkOf(mama); k2=linkOf(tato); out1=outOf(mama); ok(k1&&k2&&k1!==k2,'two different links'); ok(out1,'a stop key');
    ok(!/59\.9|10\.7/.test(box[0].html),'a place in the letter');
    const n=await W.DB.prepare('SELECT COUNT(*) AS n FROM live_links WHERE token_hash = ?1').bind(k1).first(); is(n.n,0,'the link itself is kept');
  });

  await t('the link shows the map while it runs; a made-up one shows nothing',async()=>{
    await W.call('POST','live/at',{pts:[{t:Date.now(),lat:60.1,lon:10.2}],km:1,s:60},ivan);
    const o=await pub('live/open?k='+k1); is(o.data.sport,'ride'); is(o.data.pts.map(p=>[p[0],p[1]]),[[60.1,10.2]]);
    is((await pub('live/open?k='+'0'.repeat(48))).data,{done:true});
    is((await pub('live/open?k=xyz')).status,410);
  });

  await t('Finish: a letter without a link to each, and the links read nothing after',async()=>{
    box.length=0;
    await W.call('POST','live/stop',{done:true,lang:'en'},ivan);
    is(box.length,2); ok(/finished a ride/.test(box[0].subject)); ok(!linkOf(box[0]),'a map link at Finish');
    is((await pub('live/open?k='+k1)).data,{done:true});
  });

  await t('one tap stops every letter from Ivan to that address; the others still get theirs',async()=>{
    is((await pub('live/out?k='+out1)).data.out,true);
    box.length=0;
    const r=await W.call('POST','live/start',{sport:'walk',mail:[ids[0],ids[1]],lang:'uk'},ivan);
    is(r.data.sent,1); is(box.map(m=>m.to[0]),['tato@example.no']);
    await W.call('POST','live/stop',{},ivan);
  });

  await t('erasing the account deletes the row',async()=>{
    await eraseUser(W.env,{id:ivan.id,email:'ivan@example.no'});
    is((await W.DB.prepare('SELECT COUNT(*) AS n FROM family_live').first()).n,0);
    for(const tb of ['live_contacts','live_links','live_optout'])is((await W.DB.prepare('SELECT COUNT(*) AS n FROM '+tb).first()).n,0,tb);
    is((await see(olia)).data.them,[]);
  });

  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
