/* OVERHUMAN — the Feed like Hevy (Ivan, 15 Dec: «Ці ок»): the post card, the
   one-time «Хто бачить твої тренування», and the choice in Settings. The running
   app (test/probe.js, real reloads) talks to the REAL Worker over the real schema
   (test/worker-harness.js); the sessions posted are the lifter fixture's own,
   built by the app's own toPayload.

   WHAT THIS CHECKS
     - Ivan's screenshot of the old card: a big «you» pill, the programme as a
       huge pill, the movements as one run-on paragraph. Now: who and when, the
       title, Time / Volume / Sets with each name OVER its figure, the first three
       movements as rows with the mannequin and "N sets · Name", "N more", the
       likes and comments in words, the like / comment / message icons, the ⋯
       beside the name — nothing past the card's edge on SE, 13 and Pro Max, in
       Ukrainian and English;
     - the first time the Feed opens, the question is asked once, with Everyone
       chosen; Confirm stores {v, at}, the server gets the same; after a real
       reload the Feed opens with no question;
     - Settings → Privacy says the choice and changes it; the change survives a
       reload and reaches the server;
     - the choice is a decision for the sync: a device holding an older one does
       not take the newer back (syncKeepDecisions), and a newer one arriving wins. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push([init.method+' '+u.pathname,body]);
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;

/* The card as drawn: its parts and their boxes. */
function cards(){
  const box=e=>{const r=e.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom}};
  return[...document.querySelectorAll('.fcard')].map(function(c){
    const cb=box(c);
    const out=[...c.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().width>0).some(e=>{const b=box(e);return b.r>cb.r+0.5||b.l<cb.l-0.5});
    return{
      id:c.getAttribute('data-w'),
      head:!!c.querySelector('.fhead .fava')&&!!c.querySelector('.fhead .fname')&&!!c.querySelector('.fhead .fwhen'),
      menu:!!c.querySelector('.fhead [aria-label]'),
      cols:[...c.querySelectorAll('.fcol')].map(x=>{const s=x.children[0],b=x.children[1];return{over:box(s).b<=box(b).t+0.5,label:s.textContent}}),
      rows:[...c.querySelectorAll('.fexr')].map(x=>({fig:!!x.querySelector('.exthumb .bpl-t'),text:x.textContent.trim()})),
      more:(c.querySelector('.fmore')||{}).textContent||'',
      count:(c.querySelector('.fcount')||{}).textContent||'',
      acts:[...c.querySelectorAll('.ffoot .fact')].map(b=>b.getAttribute('aria-label')),
      pills:c.querySelectorAll('.pill').length, para:!!c.querySelector('.fexs'),
      out:out, wide:document.documentElement.scrollWidth>innerWidth+1,
    };
  });
}

(async function(){
  const W=await H.boot({gate:false});      // the limits under the 18+ door (test/adults-only.test.js), by themselves
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha Kovalenko-Sydorenko');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);

  for(const lang of ['uk','en']){
    /* Wired before the page opens (probe.js, o.wire): after it, the service worker taking control could send the page's
       requests past the route, and the Feed then never loaded (CI, 23 Dec, twice). */
    const calls=[];
    const P=await boot({lang,seed:'lifter',state:SIGNIN(ivan),wire:page=>wire(page,W,calls)});
    if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
    /* Masha's session: the fixture's longest one, through the app's own toPayload. */
    if(lang==='uk'){
      const pay=await P.value("(function(){const s=ST.sessions.slice().sort((a,b)=>b.entries.length-a.entries.length)[0];const p=toPayload(s);p.id='m-'+s.id;p.date=today();return p})()");
      ok(pay.payload.exercises.length>3&&pay.payload.exercises.every(x=>x.id),'the fixture session has no exercise ids');
      await W.call('POST','workouts',{workouts:[pay]},masha);
      W.DB.db.prepare('UPDATE workouts SET created_at=? WHERE id=?').run(Date.now()-5*3600e3,pay.id);
    }
    const nEx=W.DB.db.prepare("SELECT payload FROM workouts WHERE user_id=?").all(masha.id).map(r=>JSON.parse(r.payload).exercises.length)[0];

    /* 0. Another question is on screen (the consents, right after signing in): the Feed's waits for it, and neither
       takes the other's place. */
    if(lang==='uk'){
      await P.page.evaluate("CL().consent={sync:null,ai:null};consentAsk()");
      await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')",'.crewseg');
      await P.page.waitForSelector('.fcard',{timeout:8000});await P.page.waitForTimeout(300);
      const on=()=>P.value("(document.querySelector('#scrim .cnsheet')?'consent':document.querySelector('#vissh')?'feed':'none')");
      const first=await on();
      await P.page.evaluate("CL().consent={sync:{granted:true},ai:{granted:true}};closeSheet()");
      await P.page.waitForSelector('#vissh',{timeout:8000});
      await P.page.evaluate("CONSENTQ='sync';CL().consent={sync:null,ai:null};consentAsk()");await P.page.waitForTimeout(300);
      const after=await on();
      t('the Feed question waits for the consents, and the consents do not take its place',function(){is([first,after],['consent','feed'])});
      await P.page.evaluate("CONSENTTRY=99;CL().consent={sync:{granted:true},ai:{granted:true}};closeSheet();VISASKED=false");
    }
    /* 1. The first time the Feed opens: the question, once, Everyone chosen. */
    await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')",'.crewseg');
    await P.page.waitForSelector('#vissh',{timeout:8000});
    const first=await P.value("({on:[...document.querySelectorAll('#scrim .visopt')].map(b=>b.getAttribute('aria-checked')),go:!!document.querySelector('#scrim .visgo .k-btn'),rec:ST.settings.feedVis||null})");
    if(lang==='uk')t('the first open of the Feed asks who sees the workouts, with Everyone chosen and nothing stored yet',function(){
      is(first.on,['true','false']);ok(first.go,'no Confirm');is(first.rec,null,'a choice was stored before anyone confirmed it');
    });
    if(lang==='uk'){
      await P.page.click('#scrim .visgo .k-btn');
      await P.page.waitForFunction(()=>!document.querySelector('#vissh'),null,{timeout:4000});
      await P.page.waitForTimeout(400);
      const rec=await P.value('ST.settings.feedVis');
      const row=W.DB.db.prepare('SELECT vis,vis_at FROM social_prefs WHERE user_id=?').get(ivan.id);
      t('Confirm stores Everyone with the moment it was chosen, and the server holds the same',function(){
        is(rec.v,'all');ok(rec.at>0,'no time');is(row,{vis:'all',vis_at:rec.at});
      });
      await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
      await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')",'.crewseg');
      await P.page.waitForSelector('.fcard',{timeout:8000});await P.page.waitForTimeout(500);
      const again=await P.value("!!document.querySelector('#vissh')");
      t('after a real reload the Feed opens with no question',function(){is(again,false,'the question came back after a reload')});
    }else{
      /* the English pass: the question answered in this browser's own state */
      await P.page.evaluate("closeSheet();ST.settings.feedVis={v:'all',at:Date.now()};save();render()");
      await P.page.waitForSelector('.fcard',{timeout:8000});await P.page.waitForTimeout(300);
    }

    /* 2. The card, on three iPhones. */
    for(const [dev,w,h] of [['se',375,667],['13',390,844],['pm',430,932]]){
      await P.page.setViewportSize({width:w,height:h});await P.page.waitForTimeout(250);
      const cs=await P.page.evaluate(cards), m=cs.find(c=>c.id&&c.id.indexOf('m-')===0);
      t(lang+' '+dev+': the old card is gone — no «you» pill, no programme pill, no run-on paragraph of movements',function(){
        ok(m,'Masha\'s post is not in the feed');ok(cs.every(c=>c.pills===0),'a pill on a card');ok(cs.every(c=>!c.para),'the movements as a paragraph');
      });
      t(lang+' '+dev+': who and when, the ⋯ beside them; Time / Volume / Sets with each name over its figure',function(){
        ok(m.head,'no avatar, name or time');ok(m.menu,'no ⋯ on a friend\'s post');
        const L=lang==='uk'?['Час','Обʼєм','Сети']:['Time','Volume','Sets'];
        is(m.cols.slice(0,3).map(c=>c.label),L);ok(m.cols.every(c=>c.over),'a figure beside its name, not under it');
      });
      t(lang+' '+dev+': the first three movements as the mannequin with "N sets · Name", then how many more',function(){
        is(m.rows.length,3);ok(m.rows.every(r=>r.fig),'a row without the mannequin');
        ok(m.rows.every(r=>/^\d+ (сет|сети|сетів|set|sets) · \S/.test(r.text)),'not "N sets · Name": '+JSON.stringify(m.rows.map(r=>r.text)));
        const more=nEx-3;
        ok(new RegExp(lang==='uk'?'^Ще '+more+' вправ':'^See '+more+' more exercise').test(m.more),'"more" says '+JSON.stringify(m.more)+' for '+nEx+' movements');
      });
      t(lang+' '+dev+': likes and comments in words; like, comment and message as icons; nothing past the card or the screen',function(){
        is(m.acts.length,3,'the icons under a friend\'s post');is(m.count,'','counts for a post nobody liked yet');
        ok(cs.every(c=>!c.out),'something past the edge of a card');ok(!m.wide,'the page scrolls sideways');
      });
    }
    await P.page.setViewportSize({width:390,height:844});
    /* a like: the count moves into the words */
    await P.page.click('.fcard[data-w^="m-"] .ffoot .fact');
    await P.page.waitForTimeout(500);
    const liked=await P.value("document.querySelector('.fcard[data-w^=\"m-\"] .fcount').textContent");
    t(lang+': a like is counted in words beside the icons',function(){is(liked,lang==='uk'?'1 вподобання':'1 like')});
    await W.call('DELETE','likes',{workout_id:W.DB.db.prepare("SELECT id FROM workouts WHERE user_id=?").get(masha.id).id},ivan);

    /* 3. Settings → Access and privacy (the old Privacy panel's home since 21 Dec): the row, the change, a reload, the server. */
    if(lang==='uk'){
      await P.page.evaluate("setSheet();go('access')");await P.page.waitForSelector('#view [onclick="visSheet(false)"]');
      const row=await P.value("document.querySelector('#view [onclick=\"visSheet(false)\"] .k-value').textContent");
      await P.page.click('#view [onclick="visSheet(false)"]');await P.page.waitForSelector('#vissh');
      await P.page.click('#scrim .visopt:nth-of-type(2)');await P.page.waitForTimeout(500);
      await P.page.evaluate('closeSheet()');
      await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
      await P.page.evaluate("setSheet();go('access')");await P.page.waitForSelector('#view [onclick="visSheet(false)"]');
      const after=await P.value("({row:document.querySelector('#view [onclick=\"visSheet(false)\"] .k-value').textContent,rec:ST.settings.feedVis})");
      const srv=W.DB.db.prepare('SELECT vis FROM social_prefs WHERE user_id=?').get(ivan.id);
      t('Settings → Access says Everyone, changes to On request (only people I approve), and keeps it after a reload',function(){
        is(row,'Усі');is(after.row,'За запитом');is(after.rec.v,'approve');
      });
      t('the change reaches the server: new follows of Ivan wait for his yes',function(){is(srv,{vis:'approve'})});
      /* 4. The sync: an older copy arriving does not take the newer choice back; a newer one wins. */
      const sync=await P.value("(function(){CL().rev=CL().rev||1;const mine=ST.settings.feedVis;"+
        "const old={settings:{feedVis:{v:'all',at:mine.at-60000}}};const kept=syncKeepDecisions(old,{settings:{feedVis:mine}}).settings.feedVis;"+
        "const newer={settings:{feedVis:{v:'all',at:mine.at+60000}}};const took=syncKeepDecisions(newer,{settings:{feedVis:mine}}).settings.feedVis;"+
        "return{kept:kept.v,took:took.v}})()");
      t('the sync keeps the newer choice: an older device cannot take it back, a newer one wins',function(){is(sync,{kept:'approve',took:'all'})});
    }
    if(!P.clean())t(lang+': no page errors',function(){throw new Error(P.errors.slice(0,3).join(' | '))});
    await P.close();
  }
  /* 5. Under 18 (Ivan, 15 Dec, «Це ок», as on Instagram): one more answer, shown only
     to an under-18 — whether to appear among Active athletes, off until turned on. */
  {
    /* An account under 18 is stopped (adults-only.test.js); here the calmer rules under that screen are seen to hold by themselves. */
    const teen=W.user('teen','Teen Lifter',{born:2009});
    const calls=[];
    const P=await boot({lang:'uk',seed:'none',state:SIGNIN(teen)+"window.ageBlocked=()=>false;ST.profile.born=2009;ST.settings.feedVis={v:'all',at:1,teen:false};",wire:page=>wire(page,W,calls)});
    const adultSees=await P.value("(function(){const b=ST.profile.born;ST.profile.born=1990;visSheet(false);const n=document.querySelectorAll('#scrim .visteen').length;closeSheet();ST.profile.born=b;return n})()");
    await P.page.evaluate("setSheet();go('access')");await P.page.waitForSelector('#view [onclick="visSheet(false)"]');
    await P.page.click('#view [onclick="visSheet(false)"]');await P.page.waitForSelector('#vissh');
    const before=await P.value("({sw:(document.querySelector('#scrim .visteen [role=switch]')||{getAttribute:()=>null}).getAttribute('aria-checked'),sub:document.querySelector('#scrim .visopt small').textContent})");
    await P.page.click('#scrim .visteen [role=switch]');await P.page.waitForTimeout(500);
    const after=await P.value("({sw:document.querySelector('#scrim .visteen [role=switch]').getAttribute('aria-checked'),rec:ST.settings.feedVis})");
    const row=W.DB.db.prepare('SELECT vis,teen_open FROM social_prefs WHERE user_id=?').get(teen.id);
    t('an adult is not asked the under-18 question',function(){is(adultSees,0)});
    t('under 18: «Show me in Active athletes» is there, off, and Everyone says each follow is approved',function(){
      is(before.sw,'false','the switch is missing or on by default');is(before.sub,'Будь-хто може попросити стежити за тобою, а схвалюєш кожен запит ти');
    });
    t('turning it on is stored with its moment and reaches the server',function(){
      is(after.sw,'true');is(after.rec.teen,true);ok(after.rec.at>1,'no new moment');is(row,{vis:'all',teen_open:1});
    });
    if(!P.clean())t('teen: no page errors',function(){throw new Error(P.errors.slice(0,3).join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
