/* OVERHUMAN — learning the app (ui/guide.js), through the running app with real taps and a real reload.

   What the person was promised (Vanshvab, 28 Dec): a beginner is shown how to start the first time, can see the tabs
   in half a minute when they ask, gets one short tip where a screen is empty, and can switch all of it on again later
   from Settings; nothing of it stays in the way of someone who already trains.

   1. A new install: "How to start" stands at the top of Health with its three steps, each a button to where it is
      done; the "?" beside the title leads to Settings › Learn the app.
   2. The tour lights the very tab it talks about on every step (the lit box covers that tab's button, measured), its
      text is that tab's, Escape ends it and leaves nothing behind.
   3. The card closed with × stays closed after a reload; Show tips you've read again brings it and the tip back.
   4. Analytics says "empty for now" before the third workout and not after; Tips on screens off hides it.
   5. Someone who trains: no card after a workout, no "?" after ten.

     node test/guide.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PHONE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};

(async function(){
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'none',page:PHONE});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const pg=P.page, L=(en,uk)=>lang==='en'?en:uk;
    await pg.evaluate(()=>{TAB='health';NAV=[];render();scrollTo(0,0)});await P.settled();

    /* 1 */
    const card=await pg.evaluate(()=>{const c=document.querySelector('#view .gd-card');return c&&{
      title:c.querySelector('h3').textContent, steps:[...c.querySelectorAll('.gd-step')].map(b=>b.getAttribute('onclick')),
      first:!!c.closest('.k-blk')&&c.closest('.k-blk')===document.querySelector('#view .k-blocks>.k-blk'),
      help:!!document.querySelector('#view .k-trow .gd-help')}});
    t(lang+': a new install opens on "How to start", first on Health, with three steps that lead somewhere',()=>{
      ok(card,'no card on Health');is(card.title,L('How to start','Як почати'));ok(card.first,'the card is not the first block');
      is(card.steps,["setTab('train')","setTab('train')",'guideToWeight()']);ok(card.help,'no "?" beside the title')});
    await P.tap('#view .gd-help');
    const opened=await pg.evaluate(()=>NAV.length&&NAV[NAV.length-1].screen);
    t(lang+': the "?" opens Learn the app',()=>is(opened,'guide'));

    /* 2 */
    await pg.evaluate(()=>{TAB='health';NAV=[];render();scrollTo(0,0)});await P.settled();
    await P.tap('#view .gd-tourbtn');await pg.waitForTimeout(500);
    const steps=[];
    for(let i=0;i<5;i++){
      steps.push(await pg.evaluate(()=>{const h=document.querySelector('#gtour .gt-hole').getBoundingClientRect(),
        b=document.querySelector('#tabbar [data-tab="'+GUIDE_TOUR[GUIDE_AT][0]+'"]').getBoundingClientRect();
        return {at:GUIDE_AT,tab:TAB,want:GUIDE_TOUR[GUIDE_AT][0],t:document.querySelector('#gtour .gt-t').textContent,
          covers:h.left<=b.left&&h.top<=b.top&&h.right>=b.right&&h.bottom>=b.bottom,
          focus:document.activeElement&&document.activeElement.closest('#gtour')!=null}}));
      if(i<4){await P.tap('#gtour .gt-btns .primary');await pg.waitForTimeout(500)}
    }
    const names=lang==='en'?['Health','Sport','Food','Analytics','More']:['Здоровʼя','Спорт','Їжа','Аналітика','Інше'];
    t(lang+': each step of the tour lights its own tab and opens it',()=>{
      steps.forEach((s,i)=>{is(s.at,i);is(s.tab,s.want,'step '+(i+1)+' opened another tab:');ok(s.covers,'step '+(i+1)+': the lit box misses its tab');
        is(s.t,names[i]);ok(s.focus,'step '+(i+1)+': the focus is not in the tour')})});
    await pg.keyboard.press('Escape');
    const gone=await pg.evaluate(()=>({at:GUIDE_AT,lay:!!document.querySelector('#gtour')}));
    t(lang+': Escape ends the tour and leaves nothing behind',()=>is(gone,{at:-1,lay:false}));

    /* 3 */
    await pg.evaluate(()=>{TAB='health';NAV=[];render();scrollTo(0,0)});await P.settled();
    await P.tap('#view .gd-card .gd-x');
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
    await pg.evaluate(()=>{TAB='health';NAV=[];render()});await P.settled();
    const closed=await pg.evaluate(()=>({card:!!document.querySelector('#view .gd-card'),v:ST.settings.guide.start}));
    t(lang+': the card closed with × stays closed after a reload',()=>is(closed,{card:false,v:false}));
    await pg.evaluate(()=>{NAV=[];go('guide')});await P.settled();
    await P.tap('#view .st-act');
    await pg.evaluate(()=>{TAB='health';NAV=[];render()});await P.settled();
    const back=await pg.evaluate(()=>!!document.querySelector('#view .gd-card'));
    t(lang+': Show tips you\'ve read again brings the card back',()=>ok(back,'the card did not come back'));

    /* 4 */
    const prog=async()=>{await pg.evaluate(()=>{TAB='prog';NAV=[];viewSet('stats.scope','gym');render()});await P.settled();
      return pg.evaluate(()=>!!document.querySelector('#view .gd-tip'))};
    const tip0=await prog();
    await pg.evaluate(()=>{NAV=[];go('guide')});await P.settled();
    await P.tap('#gd_tips');
    const tipOff=await prog();
    await pg.evaluate(()=>{NAV=[];go('guide')});await P.settled();
    await P.tap('#gd_tips');
    await pg.evaluate(()=>{for(let i=0;i<3;i++)ST.sessions.push({id:'gs'+i,date:addDays(today(),-i-1),ex:[]})});
    const tip3=await prog();
    t(lang+': Analytics says "empty for now" before the third workout, not after, and not with tips off',()=>{
      ok(tip0,'no tip on an empty Analytics');ok(!tipOff,'the tip stayed with tips off');ok(!tip3,'the tip is still there after three workouts')});

    /* 5 */
    await pg.evaluate(()=>{TAB='health';NAV=[];render()});await P.settled();
    const after3=await pg.evaluate(()=>({card:!!document.querySelector('#view .gd-card'),help:!!document.querySelector('#view .gd-help')}));
    await pg.evaluate(()=>{for(let i=3;i<10;i++)ST.sessions.push({id:'gs'+i,date:addDays(today(),-i-1),ex:[]});render()});await P.settled();
    const after10=await pg.evaluate(()=>!!document.querySelector('#view .gd-help'));
    const row=await pg.evaluate(()=>{NAV=[];go('settings');return !!document.querySelector('#p_guide')});
    t(lang+': someone who trains: no card after a workout, no "?" after ten, Learn the app still in Settings',()=>{
      is(after3,{card:false,help:true});ok(!after10,'the "?" is still on Health after ten workouts');ok(row,'Learn the app is gone from Settings')});

    t(lang+': no errors',()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
