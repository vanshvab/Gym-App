/* OVERHUMAN — where you are now, for the people you pick (worker/live.js), through the real Worker over the real schema
   (test/worker-harness.js). Ivan, 29 Dec: «місце і шлях … щоб можна було знайти і зрозуміти, куди йшов»; relatives «в
   застосунку, або просто їм повинні надсилатися мейли … як це робить Garmin». The conditions of the Fable check
   (project files family-live-2026-12-29/fable-check.md):

     1. switched off: every route says live.off and keeps nothing;
     2. no session → 401; only people of my own family can be picked, never a friend outside it or a stranger;
        only the five sports the text names;
     3. a picked member sees the sport, time, distance and places; a member not picked, a friend and a stranger see nothing;
     4. places closer than 10 s apart add nothing; a place from before Start, from the future or past 24 h is refused;
     5. Finish or Stop: the places go at once, and the map says which of the two it was;
     6. no Finish (the phone died): the last place and the way stay 72 h after the last signal, "quiet", never "finished";
        then gone; the cron sweeps it even if nobody calls;
     7. someone who leaves the family sees nothing any more;
     8. relatives without the app: up to five addresses; the first letter asks for a yes and says who we are, what we keep,
        who carries it and their rights, and no map goes before that yes; a letter at Start with a link only that address
        has; a letter at Finish without a link; stop from any letter, by a page's button (POST) or List-Unsubscribe-Post,
        stops every letter from that person, the person sees it, and cannot add the address again; at most 12 a day;
        no place and no invitation to install the app in any letter;
     9. erasing the account deletes every row of it.

     node test/worker-live.test.js                                            */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const HR=36e5;

(async function(){
  const box=[];
  const net=async(url,init)=>{if(String(url)==='https://api.resend.com/emails'){box.push(JSON.parse(init.body));return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}throw new Error('network unavailable in tests')};
  const W=await H.boot({env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'},net:net});
  const {eraseUser}=await import(require('path').join(H.ROOT,'worker','account.js'));
  const {liveSweep}=await import(require('path').join(H.ROOT,'worker','live.js'));
  const ivan=W.user('ivan','Ivan'), olia=W.user('olia','Olia'), max=W.user('max','Max'), pal=W.user('pal','Pal'), stranger=W.user('stranger','Stranger');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  for(const x of [olia,max,pal])await friends(ivan,x);
  await W.call('POST','family/create',{},ivan);
  for(const x of [olia,max]){await W.call('POST','family/invite',{handle:x.handle},ivan);const r=await W.call('GET','family',undefined,x);await W.call('POST','family/respond',{id:r.data.incoming[0].id,accept:true},x)}
  const see=who=>W.call('GET','live',undefined,who);
  const rows=async tb=>(await W.DB.prepare('SELECT COUNT(*) AS n FROM '+tb).first()).n;
  const back=async ms=>W.DB.prepare('UPDATE family_live SET started_at = started_at - ?1, at = at - ?1, ended_at = CASE WHEN ended_at IS NULL THEN NULL ELSE ended_at - ?1 END').bind(ms).run();

  await t('switched on (Ivan, 29 Dec): with no test switch, Start reaches the consent check, not live.off',async()=>{
    const r=await W.call('POST','live/start',{sport:'run',to:['olia']},ivan);
    is([r.status,r.data.error],[403,'live.consent']);
    is((await W.call('GET','live',undefined,olia)).status,200);
    is(await rows('family_live'),0,'a row kept without the consent');
  });

  W.env.LIVE_TEST=1;

  await t('no Start without the person\'s own yes to the wording (consent kind live, with its version)',async()=>{
    const r=await W.call('POST','live/start',{sport:'run',to:['olia']},ivan); is([r.status,r.data.error],[403,'live.consent']);
    is(await rows('family_live'),0);
    is((await W.call('POST','consents',{kind:'live',granted:true,v:'1'},ivan)).status,200);
    for(const x of [olia,max,pal,stranger])await W.call('POST','consents',{kind:'live',granted:true,v:'1'},x);
  });

  await t('no session: 401',async()=>{
    is((await W.call('GET','live')).status,401);
    is((await W.call('POST','live/start',{sport:'run',to:['olia']})).status,401);
  });

  await t('only my family can be picked; only the five sports the text names',async()=>{
    is((await W.call('POST','live/start',{sport:'run',to:['pal']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['stranger']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['olia','pal']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:[]},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'run',to:['ivan']},stranger)).data.error,'live.to');
    for(const sp of ['car','swim','other'])is((await W.call('POST','live/start',{sport:sp,to:['olia']},ivan)).data.error,'live.bad',sp);
  });

  let t0;
  await t('start: picked Olia sees it; Max (family, not picked), Pal and a stranger see nothing',async()=>{
    const r=await W.call('POST','live/start',{sport:'ride',to:['olia']},ivan);
    is(r.status,200); is(r.data.live.sport,'ride'); is(r.data.live.to,1); t0=r.data.live.started;
    is(r.data.live.takes-t0,24*HR,'places taken 24 h from Start');
    const o=await see(olia); is(o.data.them.map(x=>[x.handle,x.sport,x.km,x.state]),[['ivan','ride',0,'live']]);
    is((await see(max)).data.them,[]); is((await see(pal)).data.them,[]); is((await see(stranger)).data.them,[]);
  });

  await t('places: 10 s apart or more are kept, closer ones add nothing, before Start, future or off the world refused',async()=>{
    const now=Date.now();
    const pts=[{t:t0-5e3,lat:59.9,lon:10.7},{t:now,lat:59.91,lon:10.75},{t:now+3e3,lat:59.911,lon:10.751},
               {t:now+12e3,lat:59.912,lon:10.752},{t:now+36e5,lat:1,lon:1},{t:now,lat:95,lon:0}];
    const r=await W.call('POST','live/at',{pts:pts,km:3.25,s:600},ivan);
    is(r.status,200); is(r.data.live.km,3.25); is(r.data.live.s,600);
    const o=(await see(olia)).data.them[0];
    is(o.pts.map(p=>[p[0],p[1]]),[[59.91,10.75],[59.912,10.752]]);
  });

  await t('nothing about health goes out: only these fields',async()=>{
    const o=(await see(olia)).data.them[0];
    is(Object.keys(o).sort(),['at','ava','handle','km','name','pts','s','sport','started','state']);
  });

  await t('Stop: the places go at once and the map says it was stopped, not finished',async()=>{
    await W.call('POST','live/stop',{},ivan);
    const o=(await see(olia)).data.them[0];
    is(o.state,'stopped'); ok(!o.pts,'places after Stop');
    is((await W.DB.prepare("SELECT pts FROM family_live").first()).pts,'[]');
    is((await W.call('POST','live/at',{pts:[]},ivan)).data.error,'live.none');
  });

  await t('Finish: the map says finished',async()=>{
    await W.call('POST','live/start',{sport:'run',to:['olia']},ivan);
    await W.call('POST','live/stop',{done:true},ivan);
    is((await see(olia)).data.them[0].state,'done');
  });

  await t('no Finish: the last place and the way stay 72 h after the last signal, quiet, never finished; then gone',async()=>{
    await W.call('POST','live/start',{sport:'hike',to:['olia','max']},ivan);
    await W.call('POST','live/at',{pts:[{t:Date.now(),lat:61.5,lon:8.3}]},ivan);
    await back(30*HR);                                                  // the phone died 30 h ago
    let o=(await see(olia)).data.them[0];
    is(o.state,'quiet'); is(o.pts.map(p=>[p[0],p[1]]),[[61.5,8.3]]);
    is((await W.call('POST','live/at',{pts:[{t:Date.now(),lat:61.6,lon:8.4}]},ivan)).data.live.at,o.at,'a place past 24 h moved the last signal');
    is((await see(olia)).data.them[0].pts.length,1,'a place past 24 h was taken');
    await back(41*HR);                                                  // 71 h after the last signal: still there
    is((await see(olia)).data.them[0].state,'quiet');
    await back(2*HR);                                                   // 73 h
    is((await see(olia)).data.them,[]); is(await rows('family_live'),0);
  });

  await t('the cron sweeps on time even if nobody calls',async()=>{
    await W.call('POST','live/start',{sport:'walk',to:['olia']},ivan);
    await back(73*HR);
    await liveSweep(W.env,Date.now());
    is(await rows('family_live'),0);
  });

  await t('someone who leaves the family sees nothing any more',async()=>{
    await W.call('POST','live/start',{sport:'run',to:['olia','max']},ivan);
    is((await see(max)).data.them.length,1);
    await W.call('POST','family/leave',{},max);
    is((await see(max)).data.them,[]);
    is((await see(olia)).data.them.length,1);
    await W.call('POST','live/stop',{},ivan);
  });

  const pub=(path,m,k)=>W.fetchRaw(new Request('https://overhuman.app/api/'+path,{method:m||'GET',headers:k?{'x-live-key':k}:{}})).then(async r=>({status:r.status,h:r.headers,data:await r.json()}));
  const keyIn=(m,what)=>(m.html.match(new RegExp('live\\.html#'+what+'=([0-9a-f]{48})'))||[])[1];
  const to=(addr)=>box.filter(m=>m.to[0]===addr);
  let ids, asks=[];
  await t('addresses: a bad one, a sixth and the same one twice are refused; each new one gets one asking letter',async()=>{
    box.length=0;
    is((await W.call('POST','live/contacts',{email:'not an address'},ivan)).data.error,'live.mail');
    for(const e of ['mama@example.no','tato@example.no','sis@example.no','bro@example.no','gran@example.no'])
      is((await W.call('POST','live/contacts',{email:e,lang:'en'},ivan)).status,200);
    is((await W.call('POST','live/contacts',{email:'six@example.no'},ivan)).data.error,'live.full');
    is((await W.call('POST','live/contacts',{email:'MAMA@example.no'},ivan)).data.error,'live.have');
    is(box.length,5,'one asking letter each'); asks=box.slice();
    const c=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts;
    ids=c.map(x=>x.id); is(c.map(x=>x.state),['wait','wait','wait','wait','wait']);
    is((await W.call('POST','live/start',{sport:'ride',mail:['nope']},ivan)).data.error,'live.to');
    is((await W.call('POST','live/start',{sport:'ride',mail:[ids[0]]},olia)).data.error,'live.to','someone else\'s address');
  });

  await t('the asking letter: who we are, what we keep, who carries it, rights, a yes button, a stop link; no install, no place',async()=>{
    const m=asks.find(x=>x.to[0]==='mama@example.no');
    for(const w of ['hello@overhuman.app','Resend','Datatilsynet','nothing else about you','privacy.html','112'])ok(m.html.indexOf(w)>=0,'missing: '+w);
    ok(keyIn(m,'yes'),'no yes button'); ok(keyIn(m,'out'),'no stop link');
    ok(m.headers['List-Unsubscribe-Post']==='List-Unsubscribe=One-Click','no one-click header');
    ok(!/App Store|Google Play|install|download/i.test(m.html),'an invitation to install');
  });

  await t('no map before the yes: Start sends nothing to an address still waiting',async()=>{
    box.length=0;
    const r=await W.call('POST','live/start',{sport:'ride',mail:[ids[0]],lang:'en'},ivan);
    is([r.data.sent,r.data.waiting],[0,1]); is(box.length,0);
    await W.call('POST','live/stop',{},ivan);
  });

  let k1,k2,out1;
  await t('after the yes: one letter per address at Start, its own link, sport named, no place',async()=>{
    for(const a of ['mama@example.no','tato@example.no']){const y=keyIn(asks.find(x=>x.to[0]===a),'yes');is((await pub('live/yes','POST',y)).data.yes,true)}
    box.length=0;
    const r=await W.call('POST','live/start',{sport:'ride',to:['olia'],mail:[ids[0],ids[1]],lang:'en'},ivan);
    is(r.data.sent,2); is(box.map(m=>m.to[0]).sort(),['mama@example.no','tato@example.no']);
    const mama=to('mama@example.no')[0], tato=to('tato@example.no')[0];
    ok(/started a ride/.test(mama.subject),mama.subject);
    k1=keyIn(mama,'k'); k2=keyIn(tato,'k'); out1=keyIn(mama,'out'); ok(k1&&k2&&k1!==k2,'two different links');
    is(await rows("live_links WHERE token_hash = '"+k1+"'"),0,'the link itself is kept');
  });

  await t('the link shows the map while it runs, with no-referrer and noindex; a made-up one shows nothing',async()=>{
    await W.call('POST','live/at',{pts:[{t:Date.now(),lat:60.1,lon:10.2}],km:1,s:60},ivan);
    is((await pub('live/open?k='+k1)).data,{state:'gone'},'the key in the address (what request logs keep) opened the map');
    const o=await pub('live/open','GET',k1); is(o.data.state,'live'); is(o.data.pts.map(p=>[p[0],p[1]]),[[60.1,10.2]]);
    is(o.h.get('referrer-policy'),'no-referrer'); is(o.h.get('x-robots-tag'),'noindex');
    is((await pub('live/open','GET','0'.repeat(48))).data,{state:'gone'});
    is((await pub('live/open','GET','xyz')).data,{state:'gone'});
    ok(!box.some(m=>/60\.1|10\.2/.test(m.html)),'a place in a letter');
  });

  await t('Finish: a letter without a link to each, and the link shows finished with no place',async()=>{
    box.length=0;
    await W.call('POST','live/stop',{done:true,lang:'en'},ivan);
    is(box.length,2); ok(/finished a ride/.test(box[0].subject)); ok(!keyIn(box[0],'k'),'a map link at Finish');
    const o=await pub('live/open','GET',k1); is(o.data.state,'done'); ok(!o.data.pts,'places after Finish');
  });

  await t('stop from a letter: every letter from Ivan to that address stops, Ivan sees it, cannot add it again',async()=>{
    ok((await pub('live/out?k='+out1,'GET')).status>=400,'a GET (a mail scanner) was taken');
    is(await rows('live_optout'),0,'a GET stopped letters');
    const u=await pub('live/out','POST','0'.repeat(48)); is([u.status,u.data.state],[404,'unknown'],'an unknown key said Done');
    is(await rows('live_optout'),0);
    /* the key of the very first (asking) letter still stops: one stable key per address and sender */
    is(keyIn(asks.find(x=>x.to[0]==='mama@example.no'),'out'),out1,'the stop key changed between letters');
    is((await pub('live/out?k='+out1,'POST')).data.out,true,'the mail\'s own one-click stop (List-Unsubscribe-Post)');
    box.length=0;
    const r=await W.call('POST','live/start',{sport:'walk',mail:[ids[0],ids[1]],lang:'uk'},ivan);
    is([r.data.sent,r.data.stopped],[1,1]); is(box.map(m=>m.to[0]),['tato@example.no']);
    is((await W.call('GET','live/contacts',undefined,ivan)).data.contacts[0].state,'out');
    await W.call('POST','live/contacts/drop',{id:ids[0]},ivan);
    is((await W.call('POST','live/contacts',{email:'mama@example.no'},ivan)).data.error,'live.out');
    await W.call('POST','live/stop',{},ivan);
  });

  await t('an address added and removed again and again is asked once a week, not every time',async()=>{
    box.length=0;
    for(let i=0;i<13;i++){await W.call('POST','live/contacts',{email:'stranger@example.no',lang:'en'},ivan);
      const c=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts.find(x=>x.email==='stranger@example.no');
      await W.call('POST','live/contacts/drop',{id:c.id},ivan)}
    is(to('stranger@example.no').length,1,'asking letters sent');
  });

  await t('a stop link keeps working after the sender removed the address; a yes link of a removed address is honest',async()=>{
    await W.call('POST','live/contacts',{email:'gone@example.no',lang:'en'},ivan);
    const m=to('gone@example.no')[0], o=keyIn(m,'out'), y=keyIn(m,'yes');
    const c=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts.find(x=>x.email==='gone@example.no');
    await W.call('POST','live/contacts/drop',{id:c.id},ivan);
    is((await pub('live/out','POST',o)).data.out,true);
    is((await W.call('POST','live/contacts',{email:'gone@example.no'},ivan)).data.error,'live.out');
    const r=await pub('live/yes','POST',y); is([r.status,r.data.state],[404,'unknown']);
  });

  await t('removed and added again within the week: the yes in the first letter still works',async()=>{
    await W.call('POST','live/contacts',{email:'niece@example.no',lang:'en'},ivan);
    const y=keyIn(to('niece@example.no')[0],'yes'); let c=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts.find(x=>x.email==='niece@example.no');
    await W.call('POST','live/contacts/drop',{id:c.id},ivan); await W.call('POST','live/contacts',{email:'niece@example.no'},ivan);
    is(to('niece@example.no').length,1,'a second asking letter within the week');
    is((await pub('live/yes','POST',y)).data.yes,true);
    c=(await W.call('GET','live/contacts',undefined,ivan)).data.contacts.find(x=>x.email==='niece@example.no'); is(c.state,'ok');
    await W.call('POST','live/contacts/drop',{id:c.id},ivan);
  });

  await t('the server keeps the address only, no name beside it',async()=>{
    await W.call('POST','live/contacts',{email:'aunt@example.no',name:'Tante Kari',lang:'en'},ivan);
    const cols=(await W.DB.prepare("SELECT name FROM pragma_table_info('live_contacts')").all()).results.map(x=>x.name);
    ok(cols.indexOf('name')<0,'a name column'); ok(!JSON.stringify((await W.call('GET','live/contacts',undefined,ivan)).data).includes('Kari'),'the name came back');
  });

  await t('the web version says the screen went dark instead of "lost signal or battery"',async()=>{
    await W.call('POST','live/start',{sport:'run',to:['olia']},ivan);
    await W.call('POST','live/at',{pts:[{t:Date.now(),lat:60.1,lon:10.2}],km:1,s:60},ivan);
    await W.call('POST','live/at',{pts:[],off:true},ivan);
    let o=(await see(olia)).data.them[0]; is([o.state,o.off],['quiet',true]);
    await W.call('POST','live/at',{pts:[{t:Date.now(),lat:60.11,lon:10.2}]},ivan);
    o=(await see(olia)).data.them[0]; is([o.state,o.off],['live',undefined]);
    await W.call('POST','live/stop',{},ivan);
  });

  await t('the people picked are kept on the server: Start with the sport alone shows it to them, and only to those still there',async()=>{
    box.length=0;
    const c=(await W.call('POST','live/picks',{to:['olia','pal'],mail:[ids[1],'nope']},ivan)).data;
    is(c.picks,{to:['olia','pal'],mail:[ids[1],'nope']});
    await W.call('POST','live/start',{sport:'run'},ivan);
    is((await see(olia)).data.them.length,1,'olia was picked'); is((await see(pal)).data.them,[],'pal is not in the family');
    is(to('tato@example.no').length,1,'the picked address got its Start letter');
    await W.call('POST','live/stop',{},ivan);
  });

  await t('a notice to each family member picked at Start, Finish and Stop: its own line per kind, the name in the title, never the place',async()=>{
    const {liveRoute,livePushLine}=await import(require('path').join(H.ROOT,'worker','live.js'));
    const sent=[], dep={notify:async(env,to,msg)=>{sent.push([to,msg])}};
    const me={id:ivan.id,handle:'ivan',name:'Ivan'}, url=new URL('https://overhuman.app/api/live/start'), go=(p,b)=>liveRoute(W.env,me,p,'POST',b,url,dep);
    await go('live/start',{sport:'hike',to:['olia']});
    is(sent.map(x=>[x[0],x[1].title,x[1].body.en,x[1].body.uk]),[[olia.id,'Ivan','Out on a hike','Похід почався']]);
    sent.length=0; await go('live/stop',{done:true});
    is(sent.map(x=>[x[0],x[1].body.en,x[1].body.uk]),[[olia.id,'Finished the hike','Похід завершено']]);
    sent.length=0; await go('live/start',{sport:'ride',to:['olia']}); sent.length=0; await go('live/stop',{});
    is(sent.map(x=>[x[0],x[1].body.en]),[[olia.id,'Stopped sharing their place']],'max was not picked and gets nothing');
    /* every kind the text names has both lines, in both languages, without he or she and without a place */
    for(const sp of ['run','ride','walk','hike','ski'])for(const k of ['go','done']){const l=livePushLine(k,sp);
      ok(l&&l.en&&l.uk,k+' '+sp); ok(!/\b(he|she|his|her)\b/i.test(l.en)&&!/(вирушив|вирушила|закінчив|закінчила|почав |почала )/.test(l.uk),'a gendered line: '+JSON.stringify(l))}
    is(new Set(['run','ride','walk','hike','ski'].map(sp=>livePushLine('go',sp).en)).size,5,'each kind its own line');
  });

  await t('at most 12 letters a day to one address',async()=>{
    let n=0; for(let i=0;i<14;i++){box.length=0;await W.call('POST','live/start',{sport:'run',mail:[ids[1]],lang:'en'},ivan);n+=box.length;await W.call('POST','live/stop',{},ivan)}
    ok(n<=12,'sent '+n);
  });

  await t('erasing the account deletes every row of it',async()=>{
    await W.call('POST','live/start',{sport:'run',to:['olia'],mail:[ids[1]]},ivan);
    await eraseUser(W.env,{id:ivan.id,email:'ivan@example.no'});
    for(const tb of ['family_live','live_contacts','live_links','live_optout','live_mail','live_picks'])is(await rows(tb),0,tb);
    is((await see(olia)).data.them,[]);
  });

  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
