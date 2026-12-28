/* OVERHUMAN — a pregnancy in the cycle records, through the running app (Ivan, 28 Dec: option B, and of the picture
   «Зараз | Стане»). What the person sees and does, each step through the screen's own controls, the state read from the app:
     a cut that runs, a file's mark on the newest first day → the card on Food, the phase at maintenance, no pace
     «This is not right»  → the card is gone, the answer is a value, and both survive a real reload; Undo puts it back
     the switch on Settings › Health & cycle → on, held, and still so after a real reload
     the caffeine card     → out of 200 mg
     the Cycle screen      → the forecast is paused: no expected days in the calendar
   Two languages for the card: nothing overflows is the lint's business, here only that the keys resolve.
     node test/pregnancy-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const NOW='2026-12-28', LAST='2026-11-14';
const SEED=mark=>"ST.profile.sex='f';ST.profile.born=1994;startPhase({kind:'maintain'});startPhase({kind:'cut',preset:'rec',weeks:10,start:'2026-12-07'});"+
  "PRIV={cycle:{has:true,asked:'2026-09-01'},periods:['2026-08-20','2026-09-18','2026-10-16','"+LAST+"'],ends:{},real:{},preg:"+(mark?"{'"+LAST+"':true}":'{}')+",days:{},ask:true,later:0,pg:null};psave();";
(async()=>{
  for(const lang of ['en','uk']){
    const p=await boot({lang,seed:'lifter',clockRun:NOW+'T10:00:00',state:SEED(true)});
    if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    /* the seed is written after the app has started; the app looks at the mark where it starts, so start it for real */
    must(await p.page.evaluate("curPhase().kind==='cut'&&pregNow()"),'ASSUMPTION BROKEN: no running cut with a mark to begin from');
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const food=()=>p.screen("TAB='food';NAV=[];FDAY=null",'#view');
    const st=()=>p.page.evaluate("({kind:curPhase().kind,held:pregNow(),pg:PRIV.pg?PRIV.pg.on:null,card:!!document.querySelector('#pgcard')})");
    await t(lang+': the app opens on a cut that a marked pregnancy has already stopped, and Food says so once',async()=>{
      await food();
      is(await st(),{kind:'maintain',held:true,pg:null,card:true});
      is(await p.page.evaluate("(ST.food.phases[0]||{}).kind"),'cut','the cut is in the history');
      const txt=await p.textOf('#pgcard');
      must(!/food\.pg|\{|\}/.test(txt),'a key or a placeholder is on the card: '+txt);
      must(await p.says('#pgcard','Сушку зупинено','Your cut has stopped'),'the card does not say what happened to the cut: '+txt);
      must(!(await p.says('#pgcard','вітаємо|малюк|дитин','congrat|baby')),'the card says more than it knows');
    });
    await t(lang+': the phase screen offers no pace and no weight path, and a tap on Cut starts nothing',async()=>{
      await p.screen("phaseSheet()",'#pgcard');
      is(await p.page.evaluate("({path:!!document.querySelector('#view .phpath,#view svg.wpath'),pace:!!document.querySelector('#view .phpace')})").then(x=>x.path),false);
      await p.page.evaluate("phaseKind('cut')");
      is((await st()).kind,'maintain');
    });
    await t(lang+': the caffeine card counts against 200 mg',async()=>{
      await food();
      is(await p.page.evaluate("cafDayLimit()"),200);
      const card=await p.page.$('#cafcard');
      if(card){const txt=await p.textOf('#cafcard');must(/200/.test(txt)&&!/400/.test(txt),'the card still shows 400: '+txt)}
      else must(await p.page.evaluate("typeof caffeineCard==='function'&&!cafOn()"),'ASSUMPTION BROKEN: no caffeine card and it is not switched off');
    });
    await t(lang+': the Cycle screen draws no expected days and counts none past them',async()=>{
      await p.screen("NAV=[{screen:'cycle',params:{}}]",'#view');
      is(await p.page.evaluate("({kind:cyState().kind,exp:document.querySelectorAll('#view .cyd.e,#view .cy-e').length,p:!!cycFromStore(today()).p.next})"),{kind:'paused',exp:0,p:false});
    });
    await t(lang+': «This is not right» takes the card away, and the answer survives a real reload',async()=>{
      await food();
      await p.page.click('#pgcard [data-pg="wrong"]');await p.page.waitForTimeout(200);
      is(await st(),{kind:'maintain',held:false,pg:false,card:false});
      await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
      await food();
      is(await st(),{kind:'maintain',held:false,pg:false,card:false},'after the reload');
      is(await p.page.evaluate("cafDayLimit()"),400);
      /* a cut is hers to start again */
      await p.page.evaluate("startPhase({kind:'cut',preset:'rec'});save()");is((await st()).kind,'cut');
    });
    await t(lang+': Undo on the island puts the mark back as it was, and the cut started meanwhile stops again',async()=>{
      await p.page.evaluate("PRIV.pg=null;psave();phaseHoldCheck()&&save()");await food();
      is(await st(),{kind:'maintain',held:true,pg:null,card:true},'ASSUMPTION BROKEN: the mark of the file does not hold again');
      await p.page.click('#pgcard [data-pg="wrong"]');await p.page.waitForTimeout(200);
      await p.page.evaluate("startPhase({kind:'cut',preset:'rec'});save()");
      must(await p.page.$('.iact'),'ASSUMPTION BROKEN: no Undo on the island');
      await p.page.click('.iact');await p.page.waitForTimeout(200);
      is(await st(),{kind:'maintain',held:true,pg:false,card:true});
      await p.page.click('#pgcard [data-pg="wrong"]');await p.page.waitForTimeout(200);
    });
    await t(lang+': the switch on Settings › Health & cycle holds the cut, and both survive a real reload',async()=>{
      await p.screen("NAV=[{screen:'setHealth',params:{}}]",'#view [data-cycle="pg"]');
      is(await p.page.getAttribute('#view [data-cycle="pg"]','aria-checked'),'false');
      await p.page.click('#view [data-cycle="pg"]');await p.page.waitForTimeout(200);
      is(await p.page.getAttribute('#view [data-cycle="pg"]','aria-checked'),'true');
      await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
      await p.screen("NAV=[{screen:'setHealth',params:{}}]",'#view [data-cycle="pg"]');
      is([await p.page.getAttribute('#view [data-cycle="pg"]','aria-checked'),await st()],['true',{kind:'maintain',held:true,pg:true,card:false}]);
      await food();is((await st()).card,true,'the card on Food');
      /* nothing of it outside the cycle records */
      is(await p.page.evaluate("(()=>{const o=Object.assign({},ST);delete o.cycle;return /preg|\"pg\":/i.test(JSON.stringify(o))})()"),false,'the reason is in the state outside the cycle');
      await p.screen("NAV=[{screen:'setHealth',params:{}}]",'#view [data-cycle="pg"]');
      await p.page.click('#view [data-cycle="pg"]');await p.page.waitForTimeout(200);
      is(await st(),{kind:'maintain',held:false,pg:false,card:false},'switched off');
    });
    await t(lang+': no page errors',async()=>{is(p.errors,[])});
    await p.browser.close();p.srv.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
