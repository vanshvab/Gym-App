/* Where the app opens after iOS killed it — redesign T05 (docs/redesign/flows.md
   § 4.5). Every case is a REAL reload of the page, with the page's clock moved
   on between leaving and coming back, so the record is written by the app
   itself (navigation, a stopped scroll) and read by the app itself at start.

   The nine cases, as flows.md writes them. The cold tab is Health, the first
   tab (Ivan, 11 Dec), written out here by hand; a workout left open still
   opens the logger on the gym tab, 'train'.

   Case 3 uses the folder form of Programs: of the screens that keep what is
   typed in a draft, it is one drawn as a screen of its own. The portion
   screen named in flows.md keeps no draft yet (🍽, food tracker). */
const {boot,must}=require('./probe.js');
const T0=Date.parse('2026-12-07T14:00:00+01:00');
const MIN=60000, COLD='health';
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  /* One design for everyone since 15 Dec (Ivan: «старого дизайну не повинно бути взагалі ні в
     кого»): the account still carries newDesign false from the days of the switch, and that
     changes nothing — the cold tab is Health. */
  const P=await boot({lang:'uk',seed:'lifter',clock:new Date(T0).toISOString(),page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'},
    state:'ST.settings.newDesign=false;ST.settings.newDesignAll=1;'});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  let clock=T0;
  const at=async function(ms){clock=ms;await pg.clock.setFixedTime(new Date(ms))};
  /* A real reload: the page is thrown away and the app starts from storage. */
  /* The page is left at the old time (it writes its last word on pagehide),
     then the clock moves on and the app starts again from storage. */
  /* rec: a record to find in storage at the start instead of the one the
     page left — written before the app's scripts run, so the leaving page's
     pagehide cannot overwrite it. */
  let RECN=0;
  const reload=async function(ms,rec){
    const url=pg.url().split('?')[0];
    await pg.goto('about:blank');
    await at(ms);
    if(rec!=null){const mark='resume-rec-'+(++RECN);
      await pg.addInitScript(function(a){try{if(!sessionStorage.getItem(a.mark)){sessionStorage.setItem(a.mark,'1');localStorage.setItem('overhuman.ui',a.rec)}}catch(e){}},{mark,rec});}
    await pg.goto(url,{waitUntil:'load'});
    await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view')&&document.getElementById('view').children.length>0});
    await pg.waitForTimeout(900);          // past the "carry on?" offer's 600 ms
  };
  const where=function(){return pg.evaluate(function(){
    return {tab:TAB,nav:NAV.map(function(x){return x.screen}),y:Math.round(window.scrollY),
      sheet:!!(SHEET&&document.querySelector('#scrim .sheetc')),draft:!!ST.draft}})};
  /* Each case starts from nothing: no place recorded, no workout, no drafts. */
  const fresh=async function(){
    await at(T0);
    await pg.evaluate(function(){
      localStorage.removeItem(UIKEY);ST.draft=null;
      Object.keys(formsAll()).forEach(function(k){formDraftDrop(k)});
      if(SHEET)closeSheet();save();TAB='train';NAV=[];render();window.scrollTo(0,0)});
    await pg.waitForTimeout(400);
    await pg.evaluate(function(){localStorage.removeItem(UIKEY)});
  };
  /* A scroll the way a finger leaves it: the page moves, then rests. */
  const scroll=async function(y){
    await pg.evaluate(function(y){window.scrollTo(0,y)},y);
    await pg.waitForTimeout(500);            // the record is written 300 ms after a scroll stops
    const got=await pg.evaluate(function(){return Math.round(window.scrollY)});
    must(Math.abs(got-y)<=1,'the page is too short to scroll to '+y+' (it went to '+got+') — the case would measure nothing');
  };

  try{
    await t('the cold tab is Health, the first tab; a workout opens on the gym tab',async function(){
      eq(await pg.evaluate(function(){return [TABS[0].id,RESUME_COLD_TAB]}),[COLD,'train'],'first tab, gym tab');
    });

    await t('1. nothing recorded -> the cold tab, at the top',async function(){
      await fresh();
      /* the leaving page's pagehide records where it was; take that away before the app's scripts
         run, so the start really finds nothing (until 15 Dec the gym was both that place and the
         cold tab, and this case could not tell them apart) */
      await pg.addInitScript(function(){try{if(!sessionStorage.getItem('resume-none')){sessionStorage.setItem('resume-none','1');localStorage.removeItem('overhuman.ui')}}catch(e){}});
      await reload(T0+5*MIN);
      const w=await where();
      eq([w.tab,w.nav,w.y,w.sheet],[COLD,[],0,false],'place');
    });

    await t('2. Food with its week view switched, scrolled to 600, back in 10 min -> the same tab, view and scroll',async function(){
      await fresh();
      await pg.evaluate(function(){TAB='food';NAV=[];viewSet('food.week','left');render()});
      await pg.waitForTimeout(300);
      await scroll(600);
      await reload(T0+10*MIN);
      const w=await where();
      eq([w.tab,w.nav],['food',[]],'place');
      if(Math.abs(w.y-600)>1)throw new Error('scroll '+w.y+', expected 600 ± 1');
      eq(await pg.evaluate(function(){return WGMODE()}),'left','the week view');
    });

    await t('3. a form screen with a name typed in, back in 10 min -> the same screen, the name in its field, no question',async function(){
      await fresh();
      await pg.evaluate(function(){TAB='train';NAV=[{screen:'plans',params:{}}];render()});
      await pg.waitForTimeout(200);
      await pg.evaluate(function(){go('planFolder')});
      await pg.waitForSelector('#pf_name');
      await pg.fill('#pf_name','Ноги й спина');
      await pg.waitForTimeout(400);
      await reload(T0+10*MIN);
      const w=await where();
      eq([w.tab,w.nav,w.sheet],['train',['plans','planFolder'],false],'place');
      eq(await pg.evaluate(function(){const e=document.querySelector('#pf_name');return e&&e.value}),'Ноги й спина','the field');
    });

    await t('4. the same, back in 31 min -> the cold tab; the draft is whole and the question is asked',async function(){
      /* the record was last written at the start of case 3's return, T0 + 10 min */
      await reload(T0+10*MIN+31*MIN);
      const w=await where();
      eq([w.tab,w.nav,w.sheet],[COLD,[],true],'place');
      const d=await pg.evaluate(function(){return formDraftList().map(function(x){return x.id.split(':')[0]})});
      if(d.indexOf('pf')<0)throw new Error('the folder form\'s draft is gone: '+JSON.stringify(d));
      await pg.evaluate(function(){if(SHEET)closeSheet()});
    });

    await t('5. a workout open, the logger scrolled to 900, back in 3 hours -> the logger at 900',async function(){
      await fresh();
      await pg.evaluate(function(){const m=ST.mesos.find(function(x){return x.active});startDay(m.id,0,viewWeek(m))});
      await pg.waitForTimeout(400);
      const top=await pg.evaluate(function(){return NAV.length?NAV[NAV.length-1].screen:null});
      must(top==='log','startBlank() did not open the logger (top is '+top+')');
      await scroll(900);
      await reload(T0+3*60*MIN);
      const w=await where();
      eq([w.draft,w.nav[w.nav.length-1]],[true,'log'],'place');
      if(Math.abs(w.y-900)>1)throw new Error('logger scroll '+w.y+', expected 900 ± 1');
    });

    await t('6. a workout open, the person in Food: back in 5 min -> Food with the workout bar; in 40 min -> the logger',async function(){
      /* still case 5's workout */
      await pg.evaluate(function(){TAB='food';NAV=[];render()});
      await pg.waitForTimeout(400);
      await reload(clock+5*MIN);
      let w=await where();
      eq([w.tab,w.nav,w.draft],['food',[],true],'after 5 min');
      const bar=await pg.evaluate(function(){const b=document.querySelector('#wkbar');return !!(b&&b.offsetHeight>0)});
      if(!bar)throw new Error('no workout bar over Food');
      await reload(clock+40*MIN);
      w=await where();
      eq(w.nav[w.nav.length-1],'log','after 40 min, the top screen');
      await pg.evaluate(function(){ST.draft=null;save()});
    });

    await t('7. a link in the address over a fresh place -> the link decides',async function(){
      await fresh();
      await pg.evaluate(function(){TAB='food';NAV=[];render()});
      await pg.waitForTimeout(400);
      const base=pg.url().split('?')[0];
      await at(T0+2*MIN);
      await pg.goto(base+'?open=water-add',{waitUntil:'load'});
      await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view').children.length>0});
      await pg.waitForTimeout(900);
      /* restoreUI left the place alone: what the link does is the link's own
         business (data/pulse.js); the recorded Food is not forced over it */
      eq(await pg.evaluate(function(){return RESUMED_BY}),'link','why the start opened where it did');
      await pg.goto(base,{waitUntil:'load'});
      await pg.waitForTimeout(700);
    });

    await t('8. the place is the photo camera -> its parent, and the camera stays off',async function(){
      await fresh();
      await pg.evaluate(function(){TAB='me';NAV=[{screen:'body',params:{}}];render()});
      await pg.waitForTimeout(200);
      /* the record as the camera screen writes it, without opening a camera in a test browser */
      await pg.evaluate(function(){NAV.push({screen:'bpCam',params:{}});saveUI()});
      await reload(T0+3*MIN);
      const w=await where();
      eq([w.tab,w.nav],['me',['body']],'place');
      const cam=await pg.evaluate(function(){return !!document.querySelector('video')});
      if(cam)throw new Error('a camera element is on the page');
    });

    await t('9. a broken record, or one naming a screen the app does not have -> the cold tab, no error',async function(){
      for(const bad of ['{not json','{"v":2,"tab":"food","nav":[{"screen":"nonesuch","params":{}}],"ys":[0,0],"logY":0,"at":'+(T0)+'}','[1,2]','{"v":2,"tab":5}']){
        await fresh();
        const before=P.errors.length;
        await reload(T0+MIN,bad);
        const w=await where();
        eq([w.tab,w.nav],[COLD,[]],'place after '+bad.slice(0,30));
        if(P.errors.length>before)throw new Error('page error after '+bad.slice(0,30)+': '+P.errors[P.errors.length-1]);
      }
    });

    await t('an old v:1 record (the logger\'s place, no time) still opens the logger at its scroll',async function(){
      await fresh();
      await pg.evaluate(function(){const m=ST.mesos.find(function(x){return x.active});startDay(m.id,0,viewWeek(m));TAB='food';NAV=[];render()});
      await pg.waitForTimeout(400);
      await reload(T0+MIN,JSON.stringify({tab:'train',at:'log',y:0}));
      const w=await where();
      eq([w.tab,w.nav],['train',['log']],'place');
      await pg.evaluate(function(){ST.draft=null;save()});
    });

    if(P.errors.length)throw new Error('page errors: '+P.errors.slice(0,3).join(' | '));
  }catch(e){console.log('FAIL '+e.message);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
