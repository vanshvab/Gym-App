/* OVERHUMAN — Suggested changes on Food, in the running app (Ivan, 21 Dec:
   «A — на екрані Їжі»). What the person does: on the check-in day, taps Not
   now on the calorie change, Apply on the carb change, reloads the app, finds
   both answers kept, and takes the carb change back.

   Hand-set targets of 2 500 kcal on a cut, 30 finished days of 2 500 kcal,
   the carbohydrate split switched off; the owner's real history (seed lifter).
   Boots through test/probe.js. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const STATE="ST.profile.sex='m';ST.profile.height=181;ST.profile.born=1996;"+
  "ST.food.log=[];for(var i=1;i<=30;i++){var d=addDays(today(),-i);ST.food.log.push({id:'m'+i,date:d,name:'Lunch',g:100,per:{kcal:2500,p:180,c:280,f:72}})}"+
  "startPhase({kind:'cut',preset:'rec'});setManualTargets({kcal:2500,p:180,c:280,f:72});ST.settings.cycleCarbs=false;save();";
const ids=()=>[...document.querySelectorAll('#sugg [id], #suggnext')].map(e=>e.id).join(',');

(async function(){
  const p=await boot({lang:'en',seed:'lifter',state:STATE,page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  const errs=[]; p.page.on('pageerror',e=>errs.push(String(e)));
  async function food(){
    await p.page.evaluate(()=>{TAB='food';NAV=[];render()});
    const M='button[onclick="addAt(null)"]';               // the Food diary, by its Add button
    await p.page.waitForSelector(M,{timeout:8000});
    await p.screen("TAB='food';NAV=[]",M);
    return p.page.evaluate(ids);
  }
  const first=await food();
  await p.tap('#sugg-kcal .row button:first-child');                 // Not now
  const afterNo=await food();
  await p.tap('#sugg-carb .row button.primary');                      // Apply
  const afterApply=await food();
  const split=await p.value("ST.settings.cycleCarbs");
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForFunction(()=>typeof render==='function'&&typeof ST==='object',null,{timeout:15000});
  await p.page.waitForTimeout(700);
  const reloaded=await food();
  if(reloaded.indexOf('suggdone-carb')>=0)await p.tap('#suggdone-carb button');   // Back
  const undone=await food();
  const splitBack=await p.value("ST.settings.cycleCarbs");
  await p.close();

  t('check-in day: both changes are offered, calories first',()=>is(first,'sugg-kcal,sugg-carb'));
  t('Not now on calories takes that card away and leaves the carb change',()=>is(afterNo,'sugg-carb'));
  t('Apply on carbs turns the split on and shows what changed',()=>{is(afterApply,'suggdone-carb');is(split,true)});
  t('after a reload both answers are still there',()=>is(reloaded,'suggdone-carb'));
  t('Back returns the carbs to the same every day, and the change is not offered again this week',()=>{is(undone,'');is(splitBack,false)});
  t('no page errors',()=>is(errs.join(' | '),''));

  /* Ivan, 21 Dec: «обрав щось, клікнув, але в мене було схуднення, а зараз в
     мене балк. Чому так сталося?» The quick plan's "what are we doing with
     weight?" switched the diet goal on the spot; now the change is named and
     waits for a yes. Then the bridge he asked for, and a real reload in it. */
  const q=await boot({lang:'en',seed:'lifter',state:STATE,page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  const errs2=[]; q.page.on('pageerror',e=>errs2.push(String(e)));
  const kind0=await q.value("curPhase().kind");
  await q.page.evaluate(()=>{mbQuick();mbGoalSheet();document.querySelector('#scrim .choice').click()});
  await q.page.waitForTimeout(400);
  const asked=await q.page.evaluate(()=>({kind:curPhase().kind,goal:ST.profile.goal,sheet:!!document.getElementById('goalcf'),
    opts:[...document.querySelectorAll('#scrim [role=radio]')].length}));
  if(asked.sheet){await q.tap('#scrim button[onclick="goalPick(2)"]');await q.tap('#scrim button[onclick="goalDo()"]')}
  const bridged=await q.page.evaluate(()=>({kind:curPhase().kind,next:curPhase().next&&curPhase().next.kind,b:bridgeNow()}));
  await q.page.reload({waitUntil:'load'});
  await q.page.waitForFunction(()=>typeof render==='function'&&typeof ST==='object',null,{timeout:15000});
  await q.page.waitForTimeout(700);
  const after=await q.page.evaluate(()=>({kind:curPhase().kind,b:bridgeNow(),card:!!(()=>{TAB='food';NAV=[];render();return document.getElementById('suggbridge')})()}));
  await q.close();

  t('a tap on a suggestion turned a cut into a bulk',()=>{
    is(kind0,'cut','the seed is on a cut');
    is([asked.kind,asked.goal],['cut','cut'],'the own plan\'s answer changed nothing by itself');
    ok(asked.sheet,'the change is named in a confirmation');
    is(asked.opts,3,'2 weeks, 4 weeks, no break');
  });
  t('a 2-week bridge chosen: maintenance now, the bulk planned, and the card says the week',()=>{
    is([bridged.kind,bridged.next,bridged.b&&bridged.b.week,bridged.b&&bridged.b.weeks],['maintain','bulk',1,2]);
  });
  t('after a reload the bridge and its week are still there',()=>{
    is(JSON.stringify(after.b),JSON.stringify(bridged.b));is(after.kind,'maintain');ok(after.card,'the bridge card on Food');
  });
  t('no page errors in the change of goal',()=>is(errs2.join(' | '),''));
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
