/* OVERHUMAN — a friend's profile opens from wherever the friend is named.

   Ivan, 15 Dec: «Я також чомусь не можу перейти на профіль друга.» There was
   no profile at all: the face and the name in a conversation's header, the
   face beside their messages and their row in the friends list were not
   buttons. Ivan approved the profile's design the same day («всі дизайни
   круті»).

   Through the running app and the real Worker over the real schema
   (test/worker-harness.js), English and Ukrainian, light and dark:
     1. regression «I can't open a friend's profile»: a tap on the header's
        face and name opens Dmytro's profile; Back returns to the thread;
     2. the face beside his messages opens it too, and Back is the thread;
     3. his row in the friends list opens it, and Back is the list;
     4. the profile shows what the server serves: name, nickname, «Friends
        since» the day the request was accepted (the worker now returns it),
        and his shared workouts out of the feed — not Olena's, who is in the
        same feed;
     5. Message from a profile opened in the thread goes back to that thread,
        not a second one stacked on it;
     6. More is the safety sheet (report, block, unfriend).
   SHOTS=<dir> saves the profile on iPhone 13. If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const where=p=>p.evaluate(()=>({nav:NAV.map(x=>x.screen),handle:NAV.length?(NAV[NAV.length-1].params||{}).handle||null:null,
  chat:CHAT?CHAT.handle:null,crew:crewTab(),sheet:!!SHEET}));
const settle=p=>p.waitForTimeout(400);
const backTap=async p=>{await p.click(':is(#view,#pinhost) .k-back');await settle(p)};

(async function(){
  for(const lang of ['en','uk'])for(const theme of ['light','dark']){
    const W=await H.boot();
    const ivan=W.user('ivan','Ivan'), dm=W.user('dmytro','Dmytro Shevchenko'), ol=W.user('olena','Olena');
    for(const f of [dm,ol]){
      await W.call('POST','friends/request',{handle:f.handle},ivan);
      await W.call('POST','friends/respond',{handle:'ivan',accept:true},f);
    }
    /* the request was made 20 days ago; the answer, today: "since" is the answer */
    W.DB.db.prepare("UPDATE friends SET created_at=? WHERE status='pending'").run(Date.now()-20*86400000);
    const acc=W.DB.db.prepare('SELECT created_at FROM friends WHERE user_id=? AND friend_id=?').get(ivan.id,dm.id).created_at;
    await W.call('POST','messages',{to:'ivan',body:lang==='en'?'Are you at the gym today?':'Ти сьогодні в залі?'},dm);
    const ins=W.DB.db.prepare('INSERT INTO workouts (id,user_id,date,title,meso,week,duration_min,volume_kg,sets,payload,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    ins.run('w1',dm.id,'2026-12-14',lang==='en'?'Legs · heavy day':'Ноги · важкий день',null,null,62,9840,18,'{}',Date.now());
    ins.run('w2',dm.id,'2026-12-12',lang==='en'?'Chest and back':'Груди і спина',null,null,55,7210,16,'{}',Date.now());
    ins.run('w3',ol.id,'2026-12-13','Olena run',null,null,40,0,1,'{}',Date.now());
    const SIGN=`CL().token=${JSON.stringify(ivan.token)};CL().user={handle:'ivan',name:'Ivan'};ST.settings.theme=${JSON.stringify(theme)};`;
    const P=await boot({wire:pg=>wire(pg,W),lang,seed:'none',state:SIGN,page:{deviceScaleFactor:2}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.page.evaluate(()=>applyTheme());
    const at=`${lang} ${theme}`;
    const pg=P.page;

    /* 1. the header */
    await pg.evaluate(()=>openChat('dmytro'));
    await pg.waitForFunction(()=>CHAT&&CHAT.data&&document.querySelector('#chatv .clb'),null,{timeout:8000});
    await settle(pg);
    const hb=await pg.$('#chatv .cl-headbtn');
    t(`${at}: the header's face and name are a button`,()=>ok(hb,'no button in the header'));
    if(hb)await hb.click(); await settle(pg);
    const w1=await where(pg);
    t(`${at}: a tap on the header opens the friend's profile`,()=>{is(w1.nav,['crew','chat','friend']);is(w1.handle,'dmytro')});
    await pg.waitForFunction(()=>document.querySelector('.cl-prof .pv-h')||document.querySelector('.cl-prof .cl-quiet'),null,{timeout:8000}).catch(()=>{});
    await settle(pg);
    const prof=await pg.evaluate(()=>({name:(document.querySelector('.cl-pname')||{}).textContent,
      h:(document.querySelector('.cl-phero .cl-h')||{}).textContent,
      stat:[...document.querySelectorAll('.cl-pstat')].map(e=>e.textContent).join(' · '),
      rows:[...document.querySelectorAll('.cl-prof .pv-h b')].map(e=>e.textContent)}));
    const sinceTxt=await pg.evaluate(a=>new Date(a).toLocaleDateString(LOC(),{day:'numeric',month:'short',year:'numeric'}),acc);
    t(`${at}: the profile names him and his nickname`,()=>{is(prof.name,'Dmytro Shevchenko');is(prof.h,'@dmytro')});
    t(`${at}: «Friends since» is the day the request was accepted, not the day it was sent`,()=>ok(prof.stat.indexOf(sinceTxt)>=0,'status: '+prof.stat+' want '+sinceTxt));
    t(`${at}: his shared workouts are listed, and nobody else's`,()=>{
      ok(prof.rows.indexOf(lang==='en'?'Legs · heavy day':'Ноги · важкий день')>=0,'rows: '+prof.rows);
      ok(prof.rows.indexOf(lang==='en'?'Chest and back':'Груди і спина')>=0,'rows: '+prof.rows);
      ok(prof.rows.indexOf('Olena run')<0,'Olena\'s run is on his profile');
    });
    if(process.env.SHOTS){await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:process.env.SHOTS+`/profile-${lang}-${theme}.png`})}
    /* 6. More */
    await pg.click('.cl-prof .k-head .cl-more');await settle(pg);
    const saf=await pg.evaluate(()=>({rep:!!document.querySelector('#scrim .safreport'),blk:!!document.querySelector('#scrim .safblock'),un:!!document.querySelector('#scrim .safunfriend')}));
    t(`${at}: More on the profile is the safety sheet: report, block, unfriend`,()=>is(saf,{rep:true,blk:true,un:true}));
    await pg.evaluate(()=>closeSheet());await settle(pg);
    await backTap(pg);
    const b1=await where(pg);
    t(`${at}: Back from the profile returns to the thread`,()=>{is(b1.nav,['crew','chat']);is(b1.chat,'dmytro');ok(!!b1,'')});
    const thr=await pg.evaluate(()=>!!document.querySelector('#chatv #thread .clb'));
    t(`${at}: the thread is drawn again, messages and all`,()=>ok(thr));

    /* 2. the face beside his messages, and 5. Message goes back to the thread */
    await pg.click('#thread .cl-runava');await settle(pg);
    const w2=await where(pg);
    t(`${at}: the face beside his messages opens his profile`,()=>{is(w2.nav,['crew','chat','friend']);is(w2.handle,'dmytro')});
    await pg.click('.cl-prof .pv-act.primary');await settle(pg);
    const w5=await where(pg);
    t(`${at}: Message on a profile opened from the thread goes back to that thread`,()=>{is(w5.nav,['crew','chat']);is(w5.chat,'dmytro')});

    /* 3. the friends list */
    await pg.evaluate(()=>{TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('friends');render()});
    await pg.waitForFunction(()=>document.querySelector('.cl-popen'),null,{timeout:8000});
    await settle(pg);
    await pg.evaluate(()=>{const b=[...document.querySelectorAll('.cl-popen')].find(x=>/dmytro/.test(x.textContent));b.click()});
    await settle(pg);
    const w3=await where(pg);
    t(`${at}: his row in the friends list opens his profile`,()=>{is(w3.nav,['crew','friend']);is(w3.handle,'dmytro')});
    await backTap(pg);
    const b3=await where(pg);
    t(`${at}: Back from it is the friends list`,()=>{is(b3.nav,['crew']);is(b3.crew,'friends')});
    t(`${at}: no page errors`,()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
