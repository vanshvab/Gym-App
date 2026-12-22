/* OVERHUMAN — the "⋯" of a post in the Feed.

   Ivan, 22 Dec: «коли ти натискаєш на 3 кнопки, тебе тільки заблокувати, репорт. Це херня… багато негативу. Ти
   повинен заблокувати користувача, коли ти переходиш на нього, не з поста. Пост ти можеш або приховати, або не
   показувати і вибрати чому, але там повинно бути і дуже багато інших функцій… why am I seeing this, not interested,
   report.» His reasons are written out below, in his order.

   Part 1, the real Worker over the real schema (test/worker-harness.js): a post put away or a person muted leaves
   the reader's own feed and nobody else's, is undone, needs the right to see it, is one row, goes with either
   account; his new reasons are accepted and reach the owner's queue; a report about self-harm is urgent.
   Part 2, the running app (test/probe.js) over that Worker, uk and en, with the lifter fixture's own sessions as
   posts: the sheet, "why", Undo, a second phone, a reload, the reasons, and the way to Block — one tap from the post
   to the profile — for a friend and for someone only followed. SHOTS=<dir> saves the pictures. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const q=(W,sql,...a)=>W.DB.db.prepare(sql).all(...a);
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;
/* Ivan's list, first to last; "a risk to a minor" and "something else" were there before and stay after it. */
const HIS={en:['I just don’t like it','Bullying or unwanted contact','Suicide, self-injury or eating disorders','Violence, hate or exploitation',
  'Selling or promoting restricted items','Nudity or sexual activity','Scam, fraud or spam','False information','Intellectual property']};
const CODES=['bullying','selfharm','harm','restricted','sexual','fraud','falseinfo','ip'];
const OLD=['spam','selling','abuse','hate','propaganda','sexual','violence','impersonation','minor','other'];

const friends=async(W,a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
const follow=async(W,a,b)=>{await W.call('POST','follow',{handle:b.handle},a);const r=await W.call('POST','follow/respond',{handle:a.handle,accept:true},b);is(r.data.status,'accepted','precondition: the follow')};
const post=(W,who,id,title)=>W.call('POST','workouts',{workouts:[{id,date:'2026-12-20',title,sets:10,payload:{}}]},who);
const feed=async(W,who)=>((await W.call('GET','feed',undefined,who)).data.feed||[]).map(w=>w.id).sort();

async function server(){
  const stage=async()=>{
    const W=await H.boot(), u={};
    ['anna','bjorn','carl','dina','zed'].forEach(h=>u[h]=W.user(h,h)); u.owner=W.owner('owner','Owner');
    await friends(W,u.anna,u.bjorn);await friends(W,u.carl,u.bjorn);await follow(W,u.anna,u.dina);
    await post(W,u.bjorn,'b1','Push');await post(W,u.bjorn,'b2','Pull');await post(W,u.dina,'d1','Legs');await post(W,u.anna,'a1','Mine');
    return{W,u};
  };
  await t('server: "not interested" takes the post out of my feed, from nobody else\'s, and Undo brings it back',async()=>{
    const {W,u}=await stage();
    is(await feed(W,u.anna),['a1','b1','b2','d1'],'before');
    is((await W.call('POST','feed/hide',{id:'b1'},u.anna)).data,{hidden:true});
    await W.call('POST','feed/hide',{id:'b1'},u.anna);
    is(q(W,'SELECT kind,target_id FROM feed_hides'),[{kind:'workout',target_id:'b1'}],'twice is one row');
    is(await feed(W,u.anna),['a1','b2','d1']);is(await feed(W,u.carl),['b1','b2'],'Carl');is(await feed(W,u.bjorn),['a1','b1','b2'],'its author');
    is(q(W,'SELECT COUNT(*) n FROM reports')[0].n,0,'it is no report');
    is((await W.call('DELETE','feed/hide',{id:'b1'},u.anna)).data,{hidden:false});
    is(await feed(W,u.anna),['a1','b1','b2','d1'],'after Undo');
  });
  await t('server: muting a person takes all their posts out, new ones too; the friendship stays and the feed says who is muted',async()=>{
    const {W,u}=await stage();
    is((await W.call('POST','feed/mute',{handle:'bjorn'},u.anna)).data,{muted:true});
    await post(W,u.bjorn,'b3','New');
    is(await feed(W,u.anna),['a1','d1']);
    is((await W.call('GET','feed',undefined,u.anna)).data.muted,['bjorn']);
    is((await W.call('GET','feed',undefined,u.carl)).data.muted,[]);
    ok((await W.call('GET','friends',undefined,u.anna)).data.friends.some(f=>f.handle==='bjorn'&&f.status==='accepted'),'still friends');
    is((await W.call('GET','feed/hide',undefined,u.anna)).data.muted.map(x=>x.handle),['bjorn'],'what I put away can be read back');
    is((await W.call('DELETE','feed/mute',{handle:'bjorn'},u.anna)).data,{muted:false});
    is(await feed(W,u.anna),['a1','b1','b2','b3','d1']);
  });
  await t('server: only a post I can see, and never my own; a stranger learns nothing',async()=>{
    const {W,u}=await stage();
    const a=async(m,b,who)=>{const r=await W.call('POST','feed/'+m,b,who);return[r.status,r.data.error]};
    is(await a('hide',{id:'b1'},u.zed),[404,'feed.gone']);is(await a('hide',{id:'nope'},u.zed),[404,'feed.gone'],'the same answer as for no post');
    is(await a('mute',{handle:'bjorn'},u.zed),[404,'feed.gone']);is(await a('mute',{handle:'nobody'},u.zed),[404,'feed.gone']);
    is(await a('hide',{id:'a1'},u.anna),[400,'feed.own']);is(await a('mute',{handle:'anna'},u.anna),[400,'feed.own']);
    is((await W.call('POST','feed/hide',{id:'b1'})).status,401,'signed out');
    is(q(W,'SELECT * FROM feed_hides'),[]);
  });
  await t('server: what was put away goes with the post, with a block, and with either account',async()=>{
    const {W,u}=await stage();
    await W.call('POST','feed/hide',{id:'b1'},u.anna);await W.call('DELETE','workouts',{id:'b1'},u.bjorn);
    is(q(W,'SELECT * FROM feed_hides').length,0,'with the post');
    await W.call('POST','feed/mute',{handle:'dina'},u.anna);await W.call('POST','blocks',{handle:'dina'},u.anna);
    is(q(W,'SELECT * FROM feed_hides').length,0,'with a block: friends again later are not silently muted');
    const {eraseUser}=await import('../worker/account.js');
    await W.call('POST','feed/mute',{handle:'bjorn'},u.anna);await W.call('POST','feed/hide',{id:'b2'},u.carl);
    await eraseUser(W.env,{id:u.carl.id,email:'carl@example.no'});
    is(q(W,'SELECT user_id FROM feed_hides').map(r=>r.user_id),[u.anna.id],'mine with my account');
    await eraseUser(W.env,{id:u.bjorn.id,email:'bjorn@example.no'});
    is(q(W,'SELECT * FROM feed_hides').length,0,'and about them with theirs');
  });
  await t('server: every reason he listed is accepted and reaches the owner\'s queue; the ten from before still are',async()=>{
    const W=await H.boot(), owner=W.owner('owner','Owner');
    const all=CODES.concat(OLD.filter(k=>CODES.indexOf(k)<0));
    for(const [i,k] of all.entries()){
      const a=W.user('a'+i),b=W.user('b'+i);await friends(W,a,b);await post(W,b,'p'+i,'T'+i);
      is((await W.call('POST','reports',{kind:'workout',id:'p'+i,reason:k},a)).status,200,k);
      is(await feed(W,a),[],k+': hidden from the reporter');
    }
    const list=(await W.call('GET','reports',undefined,owner)).data.reports;
    is(list.map(r=>r.reason).sort(),all.slice().sort());
    is(list.filter(r=>r.urgent).map(r=>r.reason).sort(),['minor','selfharm','sexual'],'looked at first');
    is((await W.call('POST','reports',{kind:'workout',id:'p0',reason:'dislike'},W.user('zz'))).status,400,'"I just don\'t like it" is no report');
  });
}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const r=route.request(), u=new URL(r.url()), init={method:r.method(),headers:r.headers()}, body=r.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
const FEED="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')";

async function client(lang,theme){
  const L=lang+' '+theme+': ';
  const W=await H.boot();
  const anna=W.user('anna','Anna'), bjorn=W.user('bjorn','Bjorn Hansen'), dina=W.user('dina','Dina Berg');
  await friends(W,anna,bjorn);await follow(W,anna,dina);
  /* the posts: four of the fixture's own sessions, as the app sends them */
  const F=await boot({lang:'en',seed:'lifter',state:SIGNIN(bjorn)});
  if(!F){console.log('FAIL playwright is not installed here');process.exit(1)}
  const pay=await F.value("ST.sessions.slice().sort((a,b)=>b.date<a.date?-1:1).slice(0,5).map(s=>{const p=toPayload(s);p.date=today();return p})");
  await F.close();
  await W.call('POST','workouts',{workouts:pay.slice(0,3)},bjorn);await W.call('POST','workouts',{workouts:pay.slice(3,5)},dina);
  const B1=pay[0].id,B2=pay[1].id,B3=pay[2].id,D1=pay[3].id,D2=pay[4].id;

  const phone=async()=>{const P=await boot({lang,seed:'none',state:SIGNIN(anna)+`ST.settings.theme=${JSON.stringify(theme)};`,page:{deviceScaleFactor:2}});await wire(P.page,W);await P.page.evaluate(()=>applyTheme());return P};
  const A=await phone(), pg=A.page;
  const text=()=>pg.evaluate(()=>{const s=document.querySelector('#scrim .sheetc');return s?s.innerText:''});
  const ids=()=>pg.evaluate(()=>[...document.querySelectorAll('.fcard')].map(c=>c.dataset.w).sort());
  const nav=()=>pg.evaluate(()=>NAV.map(x=>x.screen));
  const wait=ms=>pg.waitForTimeout(ms);
  const shot=async n=>{if(process.env.SHOTS){await wait(500);await pg.screenshot({path:process.env.SHOTS+`/pm-${n}-${lang}-${theme}.png`})}};
  const openFeed=async()=>{await A.screen(FEED,'.crewseg');await pg.waitForSelector('.fcard .fopen',{timeout:8000});await wait(300)};
  const dots=async id=>{await pg.click(`.fcard[data-w="${id}"] .fmenu`);await pg.waitForSelector('#scrim .safpost',{timeout:4000});await wait(350)};
  const seen=[];

  await openFeed();
  await dots(B1);
  const rows=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .k-row')].map(r=>(r.className.match(/saf\w+/)||[])[0]));
  seen.push(await text());await shot('sheet');
  await t(L+'a post\'s ⋯: useful things first, Report last, and no Block',()=>is(rows,['safsave','safcompare','safprofile','safseen','safmute','safhide','safreport']));
  const pics=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .safpost .k-pic svg')].map(s=>{const r=s.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)}));
  await t(L+'every row has its icon, all of one size',()=>{is(pics.length,7);is([...new Set(pics)].length,1)});

  await pg.click('#scrim .safseen');await wait(350);
  const whyF=await text();seen.push(whyF);await shot('why');
  await t(L+'why I see a friend\'s post: we are friends',()=>ok((lang==='en'?/You are friends with @bjorn/:/Ви з @bjorn друзі/).test(whyF),whyF));
  await t(L+'one sheet at a time',async()=>is(await pg.evaluate(()=>document.querySelectorAll('#scrim .sheetc').length),1));
  await pg.evaluate('safDone()');await wait(300);
  await dots(D1);await pg.click('#scrim .safseen');await wait(300);
  const whyD=await text();await t(L+'why I see the post of someone I follow: I follow them',()=>ok((lang==='en'?/You follow @dina/:/Ти стежиш за @dina/).test(whyD),whyD));
  await pg.evaluate('safDone()');await wait(300);

  /* Not interested, Undo, not interested again, and from the post's own screen */
  await dots(B1);await pg.click('#scrim .safhide');await pg.waitForSelector('#island .iact',{timeout:6000});await wait(300);
  const after=await ids();await shot('hidden');
  await t(L+'"Not interested" takes the card away at once',()=>is(after,[B2,B3,D1,D2].sort()));
  await pg.click('#island .iact');await pg.waitForSelector(`.fcard[data-w="${B1}"]`,{timeout:6000}).catch(()=>{});
  const undone=await ids();
  await t(L+'Undo brings it back, here and on the server',()=>{is(undone,[B1,B2,B3,D1,D2].sort());is(q(W,'SELECT * FROM feed_hides').length,0)});
  await pg.evaluate(id=>postOpen(id),B1);await pg.waitForSelector('.pd .pd-ex',{timeout:8000});await wait(300);
  await pg.click('.pd .k-head .safmenu');await pg.waitForSelector('#scrim .safhide',{timeout:4000});await wait(350);
  await pg.click('#scrim .safhide');await pg.waitForSelector('.fcard .fopen',{timeout:6000});await wait(300);
  const left=[await nav(),await ids()];
  await t(L+'on the post\'s own screen it closes the post, and the feed is without it',()=>{is(left[0],['crew']);is(left[1],[B2,B3,D1,D2].sort())});
  const Z=await phone();await Z.screen(FEED,'.crewseg');await Z.page.waitForSelector('.fcard .fopen',{timeout:8000});
  const other=await Z.page.evaluate(()=>[...document.querySelectorAll('.fcard')].map(c=>c.dataset.w).sort());await Z.close();
  await t(L+'it stays hidden on another phone',()=>is(other,[B2,B3,D1,D2].sort()));

  /* "I just don't like it" hides; a real reason reports, thanks and hides */
  await dots(B2);await pg.click('#scrim .safreport');await pg.waitForSelector('#scrim .safwhy',{timeout:4000});await wait(400);
  const why=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .safwhy')].map(r=>({k:r.dataset.why,l:r.querySelector('.k-label').innerText.trim()})));
  seen.push(await text());await shot('reasons');
  await t(L+'the reasons are his, in his order, then a minor\'s safety and "something else"',()=>{
    is(why.map(x=>x.k),['dislike'].concat(CODES,['minor','other']));if(HIS[lang])is(why.slice(0,9).map(x=>x.l),HIS[lang]);});
  await pg.click('#scrim .safwhy[data-why="dislike"]');await pg.waitForSelector('#island .iact',{timeout:6000});await wait(200);
  const dis=await ids();
  await t(L+'"I just don\'t like it" hides the post and reports nobody',()=>{is(dis,[B3,D1,D2].sort());is(q(W,'SELECT * FROM reports').length,0)});
  await dots(B3);await pg.click('#scrim .safreport');await pg.waitForSelector('#scrim .safwhy',{timeout:4000});await wait(400);
  await pg.click('#scrim .safwhy[data-why="selfharm"]');await pg.waitForSelector('#scrim .safthanks',{timeout:6000});await wait(300);
  const th=await text();seen.push(th);await shot('thanks');
  const thAct=await pg.evaluate(()=>({care:!!document.querySelector('#scrim .safcare'),block:/safBlock/.test(document.querySelector('#scrim .sheetc').innerHTML)}));
  await t(L+'a report about self-harm: thanks, when we look, a kind line with where to get help, no block pushed',()=>{is(thAct,{care:true,block:false});ok(/24/.test(th),th);
    is(q(W,'SELECT kind,target_id,reason FROM reports'),[{kind:'workout',target_id:B3,reason:'selfharm'}])});
  await t(L+'no phone number is named in it',()=>ok(!/\d{3}/.test(th),th));
  await pg.evaluate('safThanksGo(false)');await wait(300);
  const rep=await ids();await t(L+'the reported post is gone from the feed',()=>is(rep,[D1,D2].sort()));

  /* from a post to the profile: one tap; Block is there. Someone only followed first. */
  await pg.click(`.fcard[data-w="${D1}"] .fwho`);await pg.waitForSelector('.cl-prof .cl-pname',{timeout:6000});await wait(500);
  const prof=await pg.evaluate(()=>({name:document.querySelector('.cl-pname').textContent,rows:document.querySelectorAll('.cl-prof .k-group .k-row').length,invite:/newInvite/.test(document.querySelector('.cl-prof').innerHTML)}));
  await shot('profile');
  await t(L+'a tap on the face of someone I follow opens their profile with their name and workouts; no joint session, that is for friends',()=>{is(prof.name,'Dina Berg');ok(prof.rows>=2,JSON.stringify(prof));is(prof.invite,false)});
  await pg.click('.cl-prof .k-head .cl-more');await pg.waitForSelector('#scrim .safblock',{timeout:4000});await wait(350);
  const pr=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .k-row')].map(r=>(r.className.match(/saf\w+/)||[])[0]));
  seen.push(await text());await shot('profile-menu');
  await t(L+'its ⋯ has mute, report, block and unfollow',()=>is(pr,['safmute','safreport','safblock','safunfollow']));
  await pg.click('#scrim .safmute');await pg.waitForSelector('.cl-prof .cl-muted',{timeout:6000});await wait(300);
  const mutedDb=q(W,"SELECT kind FROM feed_hides WHERE kind='user'").length;await shot('profile-muted');
  await pg.evaluate(()=>[...document.querySelectorAll('.cl-prof .k-btn')].find(b=>/safMute/.test(b.getAttribute('onclick'))).click());
  await pg.waitForFunction(()=>!document.querySelector('.cl-muted'),null,{timeout:6000});
  await t(L+'muted there, the profile says so and turns it back on',()=>{is(mutedDb,1);is(q(W,"SELECT * FROM feed_hides WHERE kind='user'").length,0)});
  await wait(300);await pg.click('.cl-prof .k-head .cl-more');await pg.waitForSelector('#scrim .safblock',{timeout:4000});await wait(350);
  await pg.click('#scrim .safblock');await pg.waitForSelector('#scrim .btn.danger',{timeout:4000});await wait(300);
  await pg.click('#scrim .btn.danger');await pg.waitForFunction(()=>!NAV.some(x=>x.screen==='friend'),null,{timeout:6000}).catch(()=>{});await wait(600);
  const bl=[await nav(),q(W,'SELECT COUNT(*) n FROM blocks WHERE user_id=?',anna.id)[0].n,await ids()];
  await t(L+'Block there blocks them, and leaves their profile for the feed, now without them',()=>{is(bl[0],['crew']);is(bl[1],1);is(bl[2],[])});

  /* a friend: through "Open profile" in the ⋯ of the post, on the post's own screen */
  await W.call('DELETE','feed/hide',{id:B1},anna);await openFeed();
  await pg.evaluate(id=>postOpen(id),B1);await pg.waitForSelector('.pd .pd-ex',{timeout:8000});await wait(300);
  await pg.click('.pd .k-head .safmenu');await pg.waitForSelector('#scrim .safprofile',{timeout:4000});await wait(350);
  await pg.click('#scrim .safprofile');await pg.waitForSelector('.cl-prof .cl-pname',{timeout:6000});await wait(600);
  const n2=await nav();
  await pg.click('.cl-prof .k-head .cl-more');await pg.waitForSelector('#scrim .safblock',{timeout:4000});await wait(350);
  const fr=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .k-row')].map(r=>(r.className.match(/saf\w+/)||[])[0]));
  await t(L+'a friend\'s profile, opened from the post, has block, report and unfriend',()=>{is(n2,['crew','post','friend']);is(fr,['safmute','safreport','safblock','safunfriend'])});
  await pg.evaluate('safDone();back()');await pg.waitForSelector('.pd .pd-ex',{timeout:6000});await wait(300);

  /* the workout as a programme of my own: its movements and working sets, never the weights */
  const n0=await A.value('ST.mesos.length');
  await pg.click('.pd .k-head .safmenu');await pg.waitForSelector('#scrim .safsave',{timeout:4000});await wait(350);
  await pg.click('#scrim .safsave');await pg.waitForFunction(()=>NAV.length&&NAV[NAV.length-1].screen==='run',null,{timeout:6000});await wait(300);
  const made=await A.value('({name:RUN.name,days:RUN.days.map(d=>d.slots.map(s=>[s.exId,s.sets])),w:JSON.stringify(RUN.days).indexOf("startW")>=0})');
  await t(L+'"Save as my program" opens the question of how to run it, with that workout as its day',()=>{
    is(made.name,pay[0].title);is(made.days,[pay[0].payload.exercises.map(x=>[x.id,Math.max(1,x.sets)])]);is(made.w,false);is(n0,0)});
  if(lang==='en')await t(L+'nothing in these sheets is left in Ukrainian',()=>seen.forEach(x=>ok(!CYR.test(x),x)));
  await t(L+'no page errors',()=>is(A.errors,[]));
  await A.close();
}
(async()=>{
  await server();
  await client('en','dark');await client('uk','light');
  if(process.env.SHOTS){await client('en','light');await client('uk','dark')}
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
