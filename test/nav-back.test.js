/* "I close a screen and land on the tab's main page, not where I came from"
   — Ivan, 11 Dec, in the old design and in the beta. One stack: Back, the
   cross, a pull-down of a sheet and the browser's own back return to exactly
   the previous place, with its scroll.

   1. Every screen that opens over another (each one layout-lint walks with a
      stack under it), in the old design and the new: open it from its parent
      scrolled down, close it with its own Back button, and the parent is there
      at the same scroll (± 4 px).
   2. What Ivan saw: More → Settings → Units / Notifications (a section of the
      Settings sheet) — pulled down, it returns to Settings at its scroll; and
      Settings → Garmin Connect (a screen opened from the sheet) — Back returns
      to More with Settings open again at its scroll.
   3. The browser's back does the same as Back, and a deep link opened with no
      history behind it goes back to its logical parent, not out of the app. */
const {boot,must}=require('./probe.js');
const {SCREENS}=require('./layout-lint.test.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const near=(a,b)=>Math.abs(a-b)<=4;

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const settle=()=>pg.waitForTimeout(450);
  const at=()=>pg.evaluate(function(){return {tab:TAB,nav:NAV.map(function(x){return x.screen}),y:Math.round(window.scrollY),
    sheet:SHEET?((document.querySelector('#scrim .sheetc h3')||{}).textContent||'?'):null,
    sy:(document.querySelector('#scrim .sheet')||{}).scrollTop|0}});
  /* the sheet's own scroller, moved the way a finger moves it */
  const sheetScroll=async function(y){
    await pg.evaluate(function(y){const s=document.querySelector('#scrim .sheet');s.scrollTop=y},y);
    await pg.waitForTimeout(150);
    const got=await pg.evaluate(function(){return document.querySelector('#scrim .sheet').scrollTop|0});
    must(got>=y-1,'the Settings sheet is too short to scroll to '+y+' (went to '+got+')');
  };
  const clickIn=async function(sel){
    const ok=await pg.evaluate(function(s){const e=document.querySelector(s);if(!e)return false;e.click();return true},sel);
    must(ok,'nothing to tap at '+sel);await settle();
  };
  const home=async function(nd){
    await pg.evaluate(function(nd){if(SHEET)closeSheet();TAB='me';NAV=[];render();window.scrollTo(0,0)},nd);
    await settle();
  };

  try{
    /* one design since 15 Dec (Ivan: «Тут повинен бути просто один дизайн»): the old design's pass went with it */
    for(const nd of [true]){
      const D='one design';
      await t(D+': every screen opened over another closes back onto it, at its scroll',async function(){
        const bad=[];let n=0;
        for(const S of SCREENS){
          await home(nd);
          /* the stack layout-lint opens this screen with */
          const stack=await pg.evaluate(function(go){try{eval(go)}catch(e){return null}return NAV.map(function(x){return {screen:x.screen,params:x.params||{}}})},S.go);
          if(!stack||!stack.length)continue;
          const parent=stack.slice(0,-1), top=stack[stack.length-1];
          /* the parent, scrolled as far as it goes up to 300 px */
          const y=await pg.evaluate(function(a){if(SHEET)closeSheet();NAV=a.parent;render();
            const m=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);window.scrollTo(0,Math.min(300,m));return Math.round(window.scrollY)},{parent});
          await settle();
          const tab=await pg.evaluate(function(){return TAB});
          await pg.evaluate(function(top){go(top.screen,top.params)},top);
          await settle();
          const opened=await pg.evaluate(function(){return NAV.length?NAV[NAV.length-1].screen:null});
          if(opened!==top.screen)continue;          // the screen redirects itself (no workout, nothing to show)
          n++;
          /* its own way back: the header's Back, or the old text link */
          await pg.evaluate(function(){const b=document.querySelector('#view .k-back, #view .backlink, #view [data-back]');if(b)b.click();else back()});
          await settle();
          const w=await at();
          if(JSON.stringify(w.nav)!==JSON.stringify(parent.map(function(x){return x.screen}))||w.tab!==tab)bad.push(S.id+': landed on '+w.tab+'/'+w.nav.join('>')+' instead of '+tab+'/'+parent.map(function(x){return x.screen}).join('>'));
          else if(!near(w.y,y))bad.push(S.id+': the parent is at '+w.y+' px, it was left at '+y);
        }
        must(n>=15,'only '+n+' screens could be opened over a parent — the walk measures nothing');
        if(bad.length)throw new Error(bad.length+' of '+n+':\n    '+bad.join('\n    '));
      });

      await t(D+': Settings → Units, pulled down → Settings, at its scroll',async function(){
        await home(nd);
        await pg.evaluate(function(){setSheet()});await settle();
        await sheetScroll(260);
        const y0=(await at()).sy;
        await pg.evaluate(function(){appSheet()});await settle();
        must((await at()).sheet!==null,'the Units section did not open');
        await pg.evaluate(function(){sheetSoftClose()});await settle();
        const w=await at();
        eq([w.tab,w.nav,!!w.sheet],['me',[],true],'after closing Units');
        if(!/Налаштування|Settings/.test(w.sheet))throw new Error('the sheet open is "'+w.sheet+'", not Settings');
        if(!near(w.sy,y0))throw new Error('Settings is at '+w.sy+' px, it was left at '+y0);
      });

      await t(D+': Settings → Notifications, back by the "‹ Settings" link → Settings, at its scroll',async function(){
        await home(nd);
        await pg.evaluate(function(){setSheet()});await settle();
        await sheetScroll(200);
        const y0=(await at()).sy;
        await pg.evaluate(function(){notifSheet()});await settle();
        await clickIn('#scrim .backlink');
        const w=await at();
        if(!/Налаштування|Settings/.test(w.sheet||''))throw new Error('the sheet open is "'+w.sheet+'", not Settings');
        if(!near(w.sy,y0))throw new Error('Settings is at '+w.sy+' px, it was left at '+y0);
      });

      /* beta: Settings' Integrations is one row, Connections (More · Data, Ivan 11 Dec) */
      await t(D+': Settings → '+(nd?'Connections':'Garmin Connect')+', Back → More with Settings open at its scroll',async function(){
        await home(nd);
        await pg.evaluate(function(){setSheet()});await settle();
        await sheetScroll(300);
        const y0=(await at()).sy;
        await clickIn(nd?'#p_conn':'#p_garmin');
        let w=await at();
        eq([w.nav,w.sheet],[[nd?'connect':'garmin'],null],(nd?'Connections':'Garmin')+' opened as a screen');
        await clickIn('#view .k-back, #view .backlink');
        w=await at();
        eq([w.tab,w.nav],['me',[]],'after Back');
        if(!/Налаштування|Settings/.test(w.sheet||''))throw new Error('the sheet open is "'+w.sheet+'", not Settings');
        if(!near(w.sy,y0))throw new Error('Settings is at '+w.sy+' px, it was left at '+y0);
      });

      /* Location in the profile (Ivan, 14 Dec), a line of the Profile sheet since 15 Dec («Це треба щоб було
         в налаштуванні профілю»): signed in only, it opens a screen whose Back returns to Profile, and
         Settings no longer lists it. */
      await t(D+': Profile → Location, Back → Profile; Settings has no Location row',async function(){
        await home(nd);
        await pg.evaluate(function(){CL().token='t';CL().user={handle:'ivan',name:'Ivan'};
          ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};setSheet()});await settle();
        must(await pg.evaluate(function(){return !!document.querySelector('#scrim .idsum')&&!document.getElementById('p_loc')}),
          'Settings still lists Location: it belongs to Profile now');
        await pg.evaluate(function(){idSheet()});await settle();
        const y=await pg.evaluate(function(){const r=document.getElementById('p_loc');if(!r||!r.closest('.idlist'))return -1;
          const s=document.querySelector('#scrim .sheet');s.scrollTop=Math.max(0,r.offsetTop-120);return s.scrollTop|0});
        must(y>=0,'Profile has no Location row in its card while signed in');
        await pg.waitForTimeout(150);
        const y0=(await at()).sy;
        await clickIn('#p_loc');
        let w=await at();
        eq([w.nav,w.sheet],[['loc'],null],'Location opened as a screen');
        await clickIn('#view .k-back, #view .backlink');
        w=await at();
        eq([w.tab,w.nav],['me',[]],'after Back');
        if(!/^(Профіль|Profile)$/.test(w.sheet||''))throw new Error('the sheet open is "'+w.sheet+'", not Profile');
        must(await pg.evaluate(function(){return !!document.querySelector('#scrim #p_loc')}),'Back did not return to the Profile sheet');
        if(!near(w.sy,y0))throw new Error('Profile is at '+w.sy+' px, it was left at '+y0);
        await pg.evaluate(function(){CL().token='';CL().user=null});
      });
    }

    /* What the person saw (20 Dec): the caffeine card's list → a drink's pencil → the entry, and Back
       landed on Food with the list gone — CLAUDE.md's one way back says it returns to the list. */
    await t('caffeine list → edit a drink, Back → the caffeine list again',async function(){
      await pg.evaluate(function(){if(SHEET)closeSheet();ST.settings.newDesign=false;save();TAB='food';NAV=[];FDAY=null;render()});await settle();
      const id=await pg.evaluate(function(){const e=cafDrinkAdd('coffee',today());return e&&e.id});
      must(id,'the coffee was not logged');
      await pg.evaluate(function(){caffeineInfo(today())});await settle();
      must(await pg.evaluate(function(){return !!document.querySelector('#scrim .cafed')}),'the caffeine list did not open');
      await clickIn('#scrim .cafed button:not(.del)');
      let w=await at();
      eq([w.nav,w.sheet],[['foodedit'],null],'the pencil opened the entry as a screen');
      await clickIn('#view .k-back, #view .backlink');
      w=await at();
      eq([w.tab,w.nav],['food',[]],'after Back');
      if(!await pg.evaluate(function(){return !!document.querySelector('#scrim .cafed')}))
        throw new Error('Back did not return to the caffeine list (the sheet open is "'+w.sheet+'")');
      await pg.evaluate(function(id){closeSheet();rmFood(id)},id);await settle();
    });

    await t('the browser\'s back returns to the previous screen, then to the parent sheet',async function(){
      await pg.evaluate(function(){if(SHEET)closeSheet();TAB='me';NAV=[];render()});await settle();
      await pg.evaluate(function(){go('body')});await settle();
      await pg.evaluate(function(){go('day')});await settle();
      await pg.goBack();await settle();
      let w=await at();
      eq(w.nav,['body'],'after the browser\'s back');
      await pg.evaluate(function(){if(SHEET)closeSheet();NAV=[];render();setSheet()});await settle();
      await pg.evaluate(function(){appSheet()});await settle();
      await pg.goBack();await settle();
      w=await at();
      if(!/Налаштування|Settings/.test(w.sheet||''))throw new Error('after the browser\'s back the sheet is "'+w.sheet+'"');
      await pg.goBack();await settle();
      w=await at();
      eq([w.nav,w.sheet],[[],null],'a second back closes Settings');
      if(!/127\.0\.0\.1|localhost/.test(pg.url()))throw new Error('the browser left the app: '+pg.url());
    });

    await t('a deep link with no history behind it goes back to its parent, not out of the app',async function(){
      const base=pg.url().split('?')[0].split('#')[0];
      /* the app opened afresh at the link: its first page has no step of the app's own behind it */
      await pg.evaluate(function(){if(SHEET)closeSheet();NAV=[];TAB='train';render()});
      await pg.goto(base+'?open=body',{waitUntil:'load'});
      await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view').children.length>0});
      await pg.waitForTimeout(900);
      const top=await pg.evaluate(function(){return NAV.length?NAV[NAV.length-1].screen:null});
      must(top==='body','the link did not open Body (top is '+top+')');
      await pg.goBack().catch(function(){});
      await pg.waitForTimeout(600);
      const w=await pg.evaluate(function(){return {tab:TAB,nav:NAV.map(function(x){return x.screen})}}).catch(function(e){return {left:String(e)}});
      if(w.left||!/127\.0\.0\.1|localhost/.test(pg.url()))throw new Error('Back left the app: '+pg.url());
      eq([w.tab,w.nav],['me',[]],'after Back from the link: Body\'s parent, More');
    });
    if(P.errors.length)throw new Error('page errors: '+P.errors.slice(0,3).join(' | '));
  }catch(e){console.log('FAIL '+e.message);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
