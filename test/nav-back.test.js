/* "I close a screen and land on the tab's main page, not where I came from"
   — Ivan, 11 Dec, in the old design and in the beta. One stack: Back, the
   cross, a pull-down of a sheet and the browser's own back return to exactly
   the previous place, with its scroll.

   1. Every screen that opens over another (each one layout-lint walks with a
      stack under it), in the old design and the new: open it from its parent
      scrolled down, close it with its own Back button, and the parent is there
      at the same scroll (± 4 px).
   2. What Ivan saw (20 Dec): More → Settings → Theme, language, units — the
      Settings sheet swapped for a short one and hopped on a theme switch.
      Settings is a screen now: each section opens over it, Back returns to it
      at its scroll, and its own Back to More; a sheet asked from one of its
      rows closes back onto it.
   3. The browser's back does the same as Back, and a deep link opened with no
      history behind it goes back to its logical parent, not out of the app. */
const {boot,must,SIGNBACK}=require('./probe.js');
const Q=require('./quiet.js');
const {SCREENS}=require('./layout-lint.test.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const near=(a,b)=>Math.abs(a-b)<=4;

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  /* what the page does in 450 ms, and no longer than it takes (test/quiet.js); watched again after a reload */
  await Q.watch(pg);
  const settle=()=>Q.quiet(pg,450);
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
  /* the page's own scroll, moved the way a finger moves it */
  const winScroll=async function(y){
    await pg.evaluate(function(y){window.scrollTo(0,y)},y);
    await pg.waitForTimeout(150);
    const got=await pg.evaluate(function(){return Math.round(window.scrollY)});
    must(got>=y-1,'the Settings screen is too short to scroll to '+y+' (went to '+got+')');
  };
  /* where the screen's title is drawn on the glass */
  const titleTop=()=>pg.evaluate(function(){const h=document.querySelector('#view .k-title');return h?Math.round(h.getBoundingClientRect().top):null});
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
          await pg.evaluate(function(a){if(SHEET)closeSheet();NAV=a.parent;render()},{parent});
          await settle();                             // measured at rest: until the transition ends the page still holds the old screen's app bar, 55 px of it
          const y=await pg.evaluate(function(){
            const m=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);window.scrollTo(0,Math.min(300,m));return Math.round(window.scrollY)});
          await settle();
          const tab=await pg.evaluate(function(){return TAB});
          await pg.evaluate(function(top){go(top.screen,top.params)},top);
          await settle();
          const opened=await pg.evaluate(function(){return NAV.length?NAV[NAV.length-1].screen:null});
          if(opened!==top.screen)continue;          // the screen redirects itself (no workout, nothing to show)
          n++;
          /* its own way back: the header's Back, or the old text link */
          await pg.evaluate(function(){const b=document.querySelector(':is(#view,#pinhost) .k-back, #view .backlink, #view [data-back]');if(b)b.click();else back()});
          await settle();
          const w=await at();
          if(JSON.stringify(w.nav)!==JSON.stringify(parent.map(function(x){return x.screen}))||w.tab!==tab)bad.push(S.id+': landed on '+w.tab+'/'+w.nav.join('>')+' instead of '+tab+'/'+parent.map(function(x){return x.screen}).join('>'));
          else if(!near(w.y,y))bad.push(S.id+': the parent is at '+w.y+' px, it was left at '+y);
        }
        must(n>=15,'only '+n+' screens could be opened over a parent — the walk measures nothing');
        if(bad.length)throw new Error(bad.length+' of '+n+':\n    '+bad.join('\n    '));
      });

      /* Ivan, 20 Dec, of the old Settings sheet: «Дивно працює. Попереднє меню тоді не має напевно бути
         попапом. Треба виправити.» — the sheet was full height, a section replaced it with a short one,
         a theme switch made it hop, and going back reopened it at another scroll. Settings is a screen
         now and every section is a screen pushed over it. */
      await t(D+': settings is a screen and its sections open over it without jumping',async function(){
        await home(nd);
        await clickIn('#view .mehgear');
        let w=await at();
        eq([w.tab,w.nav,w.sheet],['me',['settings'],null],'the gear on More');
        await winScroll(120);   // the iPhone-style Settings (21 Dec) is one screen shorter than the old cards
        const y0=(await at()).y;
        await clickIn('#view #p_look');
        w=await at();
        eq([w.nav,w.sheet],[['settings','setApp'],null],'Theme, language, units opened as a screen over Settings');
        const top0=await titleTop();
        /* the theme switched both ways: the screen stays, nothing on it moves */
        for(const k of ['light','dark','']){
          await clickIn('#view button[onclick="setThemeS(\''+k+'\')"]');
          w=await at();
          eq([w.nav,w.sheet],[['settings','setApp'],null],'after the theme '+(k||'system'));
          const tp=await titleTop();
          if(!near(tp,top0))throw new Error('the title moved from '+top0+' to '+tp+' px on the theme '+(k||'system'));
        }
        await clickIn(':is(#view,#pinhost) .k-back');
        w=await at();
        eq([w.nav,w.sheet],[['settings'],null],'Back from Theme');
        if(!near(w.y,y0))throw new Error('Settings is at '+w.y+' px, it was left at '+y0);
        await clickIn(':is(#view,#pinhost) .k-back');
        w=await at();
        eq([w.tab,w.nav,w.sheet],['me',[],null],'Back from Settings');
      });

      /* every section: from Settings scrolled down, Back returns to it at that scroll, and its Back to More */
      await t(D+': Settings → each section → Back → Back, with the scroll kept',async function(){
        const bad=[];
        /* the iPhone's sections (Ivan, 21 Dec: «Тема варіант 2… от це подобається», «Да, підходить тоді.») */
        const rows=[['Profile','#p_me','setId'],['Training','#p_train','setTrain'],['Nutrition','#p_food','setFood'],
          ['Health & cycle','#p_health','setHealth'],['My day','#p_day','day'],
          ['Theme, language, units','#p_look','setApp'],['Notifications','#p_notif','setNotif'],
          [nd?'Connections':'Garmin Connect',nd?'#p_conn':'#p_garmin',nd?'connect':'garmin'],['Access and privacy','#p_access','access'],
          ['Account','#p_acc','setId']].concat(nd?[['Tab shortcuts','#p_tabsc','tabsc']]:[['Claude','#p_claude','claude']]);
        for(const [name,sel,scr] of rows){
          await home(nd);
          await pg.evaluate(function(){CL().token='t';CL().user={handle:'ivan',name:'Ivan'};ST.profile.sex='f';setSheet()});await settle();
          const r=await pg.evaluate(function(s){const e=document.querySelector('#view '+s);if(!e)return -1;
            window.scrollTo(0,Math.max(0,e.getBoundingClientRect().top+window.scrollY-200));return Math.round(window.scrollY)},sel);
          if(r<0){bad.push(name+': no row in Settings');continue}
          await pg.waitForTimeout(150);
          const y0=(await at()).y;
          await clickIn('#view '+sel);
          let w=await at();
          if(JSON.stringify([w.nav,w.sheet])!==JSON.stringify([['settings',scr],null])){bad.push(name+': opened '+w.nav.join('>')+(w.sheet?' with a sheet "'+w.sheet+'"':''));continue}
          await clickIn(':is(#view,#pinhost) .k-back, #view .backlink');
          w=await at();
          if(JSON.stringify([w.nav,w.sheet])!==JSON.stringify([['settings'],null])){bad.push(name+': Back landed on '+w.nav.join('>'));continue}
          if(!near(w.y,y0))bad.push(name+': Settings is at '+w.y+' px, it was left at '+y0);
          await clickIn(':is(#view,#pinhost) .k-back');
          w=await at();
          if(JSON.stringify([w.tab,w.nav])!==JSON.stringify(['me',[]]))bad.push(name+': the second Back landed on '+w.tab+'/'+w.nav.join('>'));
        }
        await pg.evaluate(SIGNBACK);
        if(bad.length)throw new Error(bad.join('\n    '));
      });

      /* My API (ui/screen-own-api.js): Import and export → the keys → a new one, and Back the same way */
      await t(D+': Import and export → My API → a new key → Back, Back',async function(){
        await home(nd);
        await pg.evaluate(function(js){const real=ownApiLoad;ownApiLoad=async function(){(0,eval)(js)};window.__oaReal=real;go('dataio')},require('./own-api-seed.js').stat(1));await settle();
        const seen=[];
        for(const s of ['[onclick="ownApiOpen()"]','[onclick="go(\'ownapiNew\')"]','.k-back','.k-back','.k-back']){await clickIn(':is(#view,#pinhost) '+s);await settle();seen.push((await at()).nav.join('>'))}
        await pg.evaluate(function(){ownApiLoad=window.__oaReal;OASTAT=null});
        eq(seen,['dataio>ownapi','dataio>ownapi>ownapiNew','dataio>ownapi','dataio',''],'the way');
      });

      /* a section's own screens: each opens over its section, and Back returns to the section, then Settings */
      await t(D+': Settings → a section → its screen → Back, Back',async function(){
        const bad=[];
        /* notifications allowed on this phone (pushState 'on'), so Notifications lists its quiet hours */
        const rows=[['#p_train','setTrain','#p_eff','setEff'],['#p_train','setTrain','#p_rest','setRest'],
          ['#p_food','setFood','#p_fmode','setFoodMode'],['#p_notif','setNotif','#p_quiet','setQuiet'],['#p_day','day','#day_wd','dayDays'],
          ['#p_food','setFood','#p_meals','mealTimes']];
        for(const [r1,s1,r2,s2] of rows){
          await home(nd);
          await pg.evaluate(function(){CL().token='t';CL().user={handle:'ivan',name:'Ivan'};notifPrefs().quiet.on=true;window.navPS=window.navPS||pushState;pushState=function(){return'on'};setSheet()});await settle();
          if(!await pg.$('#view '+r1)){bad.push(s1+': no row in Settings');continue}
          await clickIn('#view '+r1);
          if(!await pg.$('#view '+r2)){bad.push(s2+': no row on '+s1);continue}
          await clickIn('#view '+r2);
          let w=await at();
          if(JSON.stringify([w.nav,w.sheet])!==JSON.stringify([['settings',s1,s2],null])){bad.push(s2+': opened '+w.nav.join('>'));continue}
          await clickIn(':is(#view,#pinhost) .k-back');
          w=await at();
          if(JSON.stringify(w.nav)!==JSON.stringify(['settings',s1])){bad.push(s2+': Back landed on '+w.nav.join('>'));continue}
          await clickIn(':is(#view,#pinhost) .k-back');
          w=await at();
          if(JSON.stringify(w.nav)!==JSON.stringify(['settings']))bad.push(s1+': Back landed on '+w.nav.join('>'));
        }
        await pg.evaluate(function(){CL().token='';CL().user=null;notifPrefs().quiet.on=false;pushState=window.navPS});
        if(bad.length)throw new Error(bad.join('\n    '));
      });

      /* Settings › Access and privacy › AI › one feature, and Back three times to Settings (Ivan, 20 Dec:
         «Повинні бути категорії, підкатегорії, все дуже зручно і якісно розбито»). */
      await t(D+': Access and privacy → AI → a feature → Back, Back, Back to Settings',async function(){
        await home(nd);
        await pg.evaluate(function(){CL().token='t';CL().user={handle:'ivan',name:'Ivan'};setSheet()});await settle();
        await clickIn('#view #p_access');
        let w=await at();
        eq([w.nav,w.sheet],[['settings','access'],null],'Access opened over Settings');
        await clickIn('#view [onclick="go(\'accAi\')"]');
        w=await at();
        eq([w.nav,w.sheet],[['settings','access','accAi'],null],'AI opened over Access');
        await clickIn('#view [onclick="go(\'accDet\',{k:\'swap\'})"]');
        w=await at();
        eq([w.nav,w.sheet],[['settings','access','accAi','accDet'],null],'Exercise swap opened over AI');
        for(const back of [['settings','access','accAi'],['settings','access'],['settings']]){
          await clickIn(':is(#view,#pinhost) .k-back');
          w=await at();
          eq([w.nav,w.sheet],[back,null],'Back to '+back[back.length-1]);
        }
        await pg.evaluate(SIGNBACK);
      });

      /* a short answer asked from a row stays a sheet — over the Settings screen, which never moves under it */
      await t(D+': a sheet opened from Settings closes back onto the Settings screen, at its scroll',async function(){
        await home(nd);
        await pg.evaluate(function(){setSheet();go('setTrain')});await settle();
        const r=await pg.evaluate(function(){const e=document.querySelector('#view #p_wc');if(!e)return -1;
          window.scrollTo(0,Math.max(0,e.getBoundingClientRect().top+window.scrollY-200));return 1});
        must(r>0,'Settings has no warm-up row');
        await pg.waitForTimeout(150);
        const y0=(await at()).y;
        await clickIn('#view #p_wc');
        let w=await at();
        must(w.sheet!==null,'the warm-up question did not open');
        eq(w.nav,['settings','setTrain'],'Settings › Training under the sheet');
        await pg.evaluate(function(){sheetSoftClose()});await settle();
        w=await at();
        eq([w.nav,w.sheet],[['settings','setTrain'],null],'pulled down');
        if(!near(w.y,y0))throw new Error('Training is at '+w.y+' px, it was left at '+y0);
        await clickIn('#view #p_wc');
        await clickIn('#scrim .backlink');
        w=await at();
        eq([w.nav,w.sheet],[['settings','setTrain'],null],'its "‹ Settings" link');
        if(!near(w.y,y0))throw new Error('Settings is at '+w.y+' px after the link, it was left at '+y0);
      });

      /* Location in the profile (Ivan, 14 Dec), a line of Profile since 15 Dec («Це треба щоб було
         в налаштуванні профілю»): signed in only, it opens a screen whose Back returns to Profile, and
         Settings no longer lists it. */
      await t(D+': Profile → Location, Back → Profile; Settings has no Location row',async function(){
        await home(nd);
        await pg.evaluate(function(){CL().token='t';CL().user={handle:'ivan',name:'Ivan'};
          ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'pick',confirmed:1,at:1,checkedAt:Date.now()};setSheet()});await settle();
        must(await pg.evaluate(function(){return !!document.querySelector('#view #p_me')&&!document.getElementById('p_loc')}),
          'Settings still lists Location: it belongs to Profile now');
        await clickIn('#view #p_me');
        const y=await pg.evaluate(function(){const r=document.getElementById('p_loc');if(!r||!r.closest('.idlist'))return -1;
          window.scrollTo(0,Math.max(0,r.getBoundingClientRect().top+window.scrollY-120));return 1});
        must(y>=0,'Profile has no Location row in its card while signed in');
        await pg.waitForTimeout(150);
        const y0=(await at()).y;
        await clickIn('#p_loc');
        let w=await at();
        eq([w.nav,w.sheet],[['settings','setId','loc'],null],'Location opened as a screen');
        await clickIn(':is(#view,#pinhost) .k-back, #view .backlink');
        w=await at();
        eq([w.tab,w.nav,w.sheet],['me',['settings','setId'],null],'after Back');
        must(await pg.evaluate(function(){return !!document.querySelector('#view #p_loc')}),'Back did not return to Profile');
        if(!near(w.y,y0))throw new Error('Profile is at '+w.y+' px, it was left at '+y0);
        await pg.evaluate(SIGNBACK);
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
      await clickIn(':is(#view,#pinhost) .k-back, #view .backlink');
      w=await at();
      eq([w.tab,w.nav],['food',[]],'after Back');
      if(!await pg.evaluate(function(){return !!document.querySelector('#scrim .cafed')}))
        throw new Error('Back did not return to the caffeine list (the sheet open is "'+w.sheet+'")');
      await pg.evaluate(function(id){closeSheet();rmFood(id)},id);await settle();
    });

    /* Sport modes (Ivan, 21 Dec): a mode with nothing yet says how its sessions can arrive and leads to Connections;
       Back from there, and from «Record a past one», lands on the same mode at the same scroll. The Garmin row stays
       reachable in Connections. */
    await t('beta: a mode with nothing yet → Connections, Back → the mode; → Record past, Back → the mode',async function(){
      await pg.evaluate(function(){if(SHEET)closeSheet();ST.settings.newDesign=true;ST.settings.sportModes='run,swim,bike,padel';
        viewSet('sport.scope','padel');viewSet('cards.edit','');save();TAB='train';NAV=[];render();window.scrollTo(0,0)});await settle();
      must(await pg.evaluate(function(){return !!document.querySelector('#smo_conn')&&!!document.querySelector('#smo_past')}),'Padel is not drawn empty');
      await pg.evaluate(function(){window.scrollTo(0,40)});await pg.waitForTimeout(150);
      const y0=(await at()).y;
      await clickIn('#smo_conn');
      let w=await at();
      eq(w.nav,['connect'],'the empty state opened Connections');
      must(await pg.evaluate(function(){return /garmin/i.test(document.querySelector('#view').textContent)}),'Connections lost its Garmin row');
      await clickIn(':is(#view,#pinhost) .k-back, #view .backlink');
      w=await at();
      eq([w.tab,w.nav],['train',[]],'after Back from Connections');
      must(near(w.y,y0),'the mode came back at '+w.y+', not at '+y0);
      await clickIn('#smo_past');
      w=await at(); eq(w.nav,['slog'],'Record past opened its screen');
      await clickIn(':is(#view,#pinhost) .k-back, #view .backlink');
      w=await at();
      eq([w.tab,w.nav],['train',[]],'after Back from Record past');
      eq(await pg.evaluate(function(){return viewOf('sport.scope','')}),'padel','Back did not land on Padel');
      await pg.evaluate(function(){ST.settings.sportModes='';viewSet('sport.scope','gym');save()});
    });

    await t('the browser\'s back returns to the previous screen, and from a Settings section to Settings',async function(){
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
      eq([w.nav,w.sheet],[['settings'],null],'after the browser\'s back from Theme, language, units');
      await pg.goBack();await settle();
      w=await at();
      eq([w.nav,w.sheet],[[],null],'a second back closes Settings');
      if(!/127\.0\.0\.1|localhost/.test(pg.url()))throw new Error('the browser left the app: '+pg.url());
    });

    await t('a deep link with no history behind it goes back to its parent, not out of the app',async function(){
      const base=pg.url().split('?')[0].split('#')[0];
      /* the app opened afresh at the link: its first page has no step of the app's own behind it */
      /* a form the walk above left unsaved (the photo of a display) would be offered in a sheet over the link, and Back
         then closes that sheet first, as it should: not what is measured here */
      await pg.evaluate(function(){formDraftList().forEach(function(d){formDraftDrop(d.id)});if(SHEET)closeSheet();NAV=[];TAB='train';render()});
      await pg.goto(base+'?open=body',{waitUntil:'load'});
      await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view').children.length>0});
      /* until the app has put its own step into the history (navHistory): on a loaded machine 900 ms ended before it, Back went
         to the page before the link, and that page was measured (30 Dec, CI; the same with the processor slowed 12 times) */
      await pg.waitForFunction(function(){return NAVPUSHED},null,{timeout:30000});
      const top=await pg.evaluate(function(){return NAV.length?NAV[NAV.length-1].screen:null});
      must(top==='body','the link did not open Body (top is '+top+')');
      await pg.goBack().catch(function(){});
      await pg.waitForFunction(function(){return !NAV.length},null,{timeout:10000}).catch(function(){});
      const w=await pg.evaluate(function(){return {tab:TAB,nav:NAV.map(function(x){return x.screen})}}).catch(function(e){return {left:String(e)}});
      if(w.left||!/127\.0\.0\.1|localhost/.test(pg.url()))throw new Error('Back left the app: '+pg.url());
      eq([w.tab,w.nav],['me',[]],'after Back from the link: Body\'s parent, More');
    });
    if(P.errors.length)throw new Error('page errors: '+P.errors.slice(0,3).join(' | '));
  }catch(e){console.log('FAIL '+e.message);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
