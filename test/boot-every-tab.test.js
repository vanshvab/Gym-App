/* «The app opened on More showed "The app is updating" with Cannot access 'APPVER'
   before initialization» (Ivan, iPhone, 21 Dec 07:36 — he had been in Settings →
   Account just before).

   app.js drew the first screen (render(), boot) about 70 lines above its own
   `let APPVER=''`, and Settings prints the version: a page restored onto Settings
   read the name in its temporal dead zone and threw a ReferenceError. shell.js's
   brokenCode() took every ReferenceError for "two versions loaded" and showed the
   update screen, whose "Reload the app" can never cure a bug in one version.

   Here the place is written to storage as the app writes it (overhuman.ui, v2),
   the page is really reloaded, and the first drawing must be the screen itself:
   no update screen (.upd), no "couldn't draw this screen" fallback, no page error.
   Every tab of both designs, Settings, each of its sections over it, signed in
   and signed out. Then brokenCode() itself: a dead-zone error is our bug, not an
   update, in each browser's wording. */
const {boot,must}=require('./probe.js');
const T0=Date.parse('2026-12-21T07:30:00+01:00');
const MIN=60000;
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:new Date(T0).toISOString(),page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  /* The place to open on is handed over in sessionStorage and written to
     localStorage before the app's scripts run, so the leaving page's pagehide
     (saveUI) cannot overwrite it. */
  await pg.addInitScript(function(){try{const r=sessionStorage.getItem('boot-place');if(r){sessionStorage.removeItem('boot-place');localStorage.setItem('overhuman.ui',r)}}catch(e){}});
  const errs0=function(){return P.errors.length};
  /* Open on `nav` over `tab`, after a real reload two minutes later. */
  const openOn=async function(nd,signed,tab,nav){
    await pg.clock.setFixedTime(new Date(T0));
    await pg.evaluate(function(a){
      ST.draft=null;if(SHEET)closeSheet();ST.settings.newDesign=a.nd;
      if(a.signed){CL().token='t';CL().user={handle:'ivan',name:'Ivan'}}else{CL().token=null;CL().user=null}
      save();
      sessionStorage.setItem('boot-place',JSON.stringify({v:2,tab:a.tab,nav:a.nav.map(function(s){return {screen:s,params:{}}}),ys:[],logY:0,at:Date.now()}));
    },{nd:nd,signed:signed,tab:tab,nav:nav});
    const url=pg.url().split('?')[0];
    await pg.goto('about:blank');
    await pg.clock.setFixedTime(new Date(T0+2*MIN));
    /* generous: under a parallel run a cold page load takes seconds, and a goto that
       gives up leaves about:blank for every check after it */
    await pg.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view')&&document.getElementById('view').children.length>0},null,{timeout:120000});
    await pg.waitForTimeout(200);
    return pg.evaluate(function(){
      const v=document.getElementById('view');
      return {tab:TAB,nav:NAV.map(function(x){return x.screen}),signed:signedIn(),nd:ST.settings.newDesign,   // the stored value: there is one design (Ivan, 21 Dec), a false from an old phone is only kept

        upd:!!v.querySelector('.upd'),
        /* viewBroken's plain fallback: an .empty whose way out sends the person to the start */
        broken:!!v.querySelector('.empty button[onclick^="NAV=[];TAB="]'),
        err:((v.querySelector('.upd-err, .empty .tiny.dim')||{}).textContent||'').trim(),
        ver:!!v.querySelector('#appver')};
    });
  };
  const clean=function(w,where){
    if(w.upd)throw new Error(where+' showed "The app is updating": '+w.err);
    if(w.broken)throw new Error(where+' showed "couldn\'t draw this screen": '+w.err);
  };

  /* Ivan's own: the new design, signed in, Settings → Account, and Settings itself. */
  await t('the app opened on More showed "The app is updating" with Cannot access \'APPVER\' before initialization',async function(){
    const e0=errs0();
    let w=await openOn(true,true,'me',['settings']);
    eq([w.nd,w.signed,w.tab,w.nav],[true,true,'me',['settings']],'the place put back');
    clean(w,'Settings');
    must(w.ver,'Settings drew without its version line (#appver), so the read this is about did not happen');
    w=await openOn(true,true,'me',['settings','setId']);
    eq([w.tab,w.nav],['me',['settings','setId']],'the place put back');
    clean(w,'Settings → Account');
    w=await openOn(true,true,'me',[]);
    eq([w.tab,w.nav],['me',[]],'the place put back');
    clean(w,'More');
    eq(P.errors.slice(e0),[],'page errors');
  });

  /* Every tab and every Settings place, signed in as Ivan was; Settings itself
     signed out, and with a false stored by an old phone from the classic design
     (there is one design now, Ivan, 21 Dec: «у всіх користувачів завжди має бути лише новий дизайн»). Each reload costs
     seconds, and the whole file must stay well inside the runner's limit. */
  const SET=['settings','setId','setApp','setNotif','tabsc','connect','dataio','garmin','day'];
  await t('new design, signed in: every tab opened as the restored place draws without throwing',async function(){
    const e0=errs0(), bad=[];
    await pg.evaluate(function(){ST.settings.newDesign=true;save()});
    const tabs=await pg.evaluate(function(){return TABS.filter(function(x){return x.restore}).map(function(x){return x.id})});
    must(tabs.length>=4,'the table of tabs has '+tabs.length+' restorable tabs');
    for(const id of tabs){
      const w=await openOn(true,true,id,[]);
      if(w.tab!==id||w.nav.length){bad.push(id+': opened '+w.tab+'>'+w.nav.join('>'));continue}
      try{clean(w,id)}catch(e){bad.push(e.message)}
    }
    eq(bad,[],'tabs that did not draw');
    eq(P.errors.slice(e0),[],'page errors');
  });
  /* (Claude's screen is not put back by design — NOT_RESUMABLE, core/resume.js.) */
  await t('new design, signed in: Settings and each section over it, as the restored place',async function(){
    const e0=errs0(), bad=[];
    for(const s of SET){
      const nav=s==='settings'?['settings']:['settings',s];
      const w=await openOn(true,true,'me',nav);
      if(w.tab!=='me'||JSON.stringify(w.nav)!==JSON.stringify(nav)){bad.push(nav.join('>')+': opened '+w.tab+'>'+w.nav.join('>'));continue}
      try{clean(w,nav.join(' → '))}catch(e){bad.push(e.message)}
    }
    eq(bad,[],'places that did not draw');
    eq(P.errors.slice(e0),[],'page errors');
  });
  for(const [nd,signed] of [[true,false],[false,true]]){
    await t((nd?'new design':'a stored newDesign false')+', '+(signed?'signed in':'signed out')+': Settings as the restored place',async function(){
      const e0=errs0();
      const w=await openOn(nd,signed,'me',['settings']);
      eq([w.nd,w.signed,w.tab,w.nav],[nd,signed,'me',['settings']],'the place put back');
      clean(w,'Settings');
      eq(P.errors.slice(e0),[],'page errors');
    });
  }

  /* A name read before its `let` is our bug: "Reload the app" cannot cure it. */
  await t('a dead-zone error is not taken for an update, in Chrome\'s, Safari\'s and Firefox\'s words',async function(){
    const r=await pg.evaluate(function(){
      let tdz=null;try{eval('(function(){X1;let X1=1})()')}catch(e){tdz=e}
      return {real:brokenCode(tdz),realName:tdz&&tdz.name,
        chrome:brokenCode(new ReferenceError("Cannot access 'APPVER' before initialization")),
        safari:brokenCode(new ReferenceError('Cannot access uninitialized variable.')),
        firefox:brokenCode(new ReferenceError("can't access lexical declaration 'APPVER' before initialization")),
        missingChrome:brokenCode(new ReferenceError('uiStep is not defined')),
        missingSafari:brokenCode(new ReferenceError("Can't find variable: uiStep")),
        fallbackUpd:viewBroken(new ReferenceError("Cannot access 'APPVER' before initialization")).indexOf('class="upd"')>=0};
    });
    eq(r,{real:false,realName:'ReferenceError',chrome:false,safari:false,firefox:false,missingChrome:true,missingSafari:true,fallbackUpd:false},'brokenCode');
  });
  await t('the plain fallback\'s way to the start opens a tab',async function(){
    /* Put in, found under a finger and tapped in one go: a drawing nobody asked for (a sync answer that came late) would
       otherwise take the page put in by hand away before the tap. */
    const hit=await pg.evaluate(function(){NAV=[];document.getElementById('view').innerHTML=viewBroken(new ReferenceError("Cannot access 'APPVER' before initialization"));
      const b=document.querySelector('#view .empty button[onclick^="NAV=[];TAB="]');b.scrollIntoView({block:'center'});
      const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!b.contains(e))return false;e.click();return true});
    eq(hit,true,'the button is there and nothing covers it');
    await pg.waitForTimeout(300);
    const w=await pg.evaluate(function(){const v=document.getElementById('view');return {nav:NAV.length,upd:!!v.querySelector('.upd'),broken:!!v.querySelector('.empty button[onclick^="NAV=[];TAB="]')}});
    eq(w,{nav:0,upd:false,broken:false},'after the tap');
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
