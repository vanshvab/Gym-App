/* OVERHUMAN — what the free plan holds, at each boundary (Ivan, 22 Dec: «якщо ти маєш… більше ніж 5 програм, ти теж
   маєш мати ПРО»; «до 3 місяців в тебе може бути, статистика без нього. Але річні і місячні зводки повинні бути»)

   In the running app with a real history, the server's answers from test/pro-seed.js. Held here: nothing is limited
   before the launch, while nothing can be bought, or before the answer is known; the 5th program is free and the 6th is
   not; over the limit everything stays and works; a program from a file and the next block are never asked about;
   nothing is asked while a workout is on; the last 3 months are open and what is older leads to Pro; the recaps, the
   export and the stored choice of a period know nothing of the limit.

     node test/pro-limits.test.js
*/
const {boot}=require('./probe.js');
const {proAnswers,proSet}=require('./pro-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2026-12-22T12:00:00+01:00', A=proAnswers(NOW);
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:NOW,state:"CL().token='tok';CL().user={handle:'anna',name:'Anna'};ST.profile.born=1995;",page:{viewport:{width:390,height:844},serviceWorkers:'block',timezoneId:'Europe/Oslo'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  let ME=A.free;
  await pg.route('**/api/billing/me',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ME)}));
  const as=async me=>{ME=me;await ev(js=>{(0,eval)(js)},"if(SHEET)closeSheet();ST.draft=null;NAV=[];TAB='train';"+(me?proSet(me):"PRO={tok:null};")+"render()")};
  /* n unfinished programs, copied from the person's own one */
  const own=n=>ev(n=>{const m=ST.mesos.find(x=>x.active)||ST.mesos[0];ST.mesos=[m];while(ST.mesos.length<n){const c=newMeso({name:'P'+ST.mesos.length,days:weekOneDays(m),plain:true});c.active=false;ST.mesos.push(c)}save();return planOwnCount()},n);
  /* a closed door says so in the one short window (Ivan, 29 Dec: «буде попап: перейдіть на Pro або Max»), and its button leads on */
  const at=()=>ev(()=>{const b=document.querySelector('#pro_popgo');if(b)b.click();return{scr:NAV.length?NAV[NAV.length-1].screen:null,why:PROUI.why,n:ST.mesos.length}});

  await t('nothing is limited before the launch, before payments are open, with Pro, and while the answer is not known',async()=>{
    await own(9);
    for(const k of ['off','early','trial','paid','failing','gift']){await as(A[k]);eq(await ev(()=>[planRoom(),statsSince(),statsOpen(null)]),[true,null,true],k)}
    ME=Object.assign({},A.free,{enforced:false});await as(ME);eq(await ev(()=>[planRoom(),statsSince()]),[true,null],'launched, nothing can be bought');
    await ev(()=>{PRO={tok:null,me:null}});eq(await ev(()=>{const r=[planRoom(),statsSince()];return r}),[true,null],'not known yet')});
  await t('the 5th program is free, the 6th needs Pro',async()=>{
    await as(A.free);eq([await own(4),await ev(()=>planRoom())],[4,true]);eq([await own(5),await ev(()=>planRoom())],[5,false])});
  await t('every way to begin a new program at 5 leads to the Pro screen and adds nothing; Back returns',async()=>{
    for(const [k,js] of Object.entries({library:"startProgram('fb3')",'library, edited':"editProgram('fb3')",'from nothing':"mbQuick()",copy:"planDo('dup',ST.mesos[1].id)",'by hand, from the import':"piByHand()",'a drafted block':"ST.draftIn=Object.assign(draftInputs(),{res:{days:[freeWorkoutDay(ST.sessions[ST.sessions.length-1],'A')]},at:1});draftOpen()"})){
      await as(A.free);await own(5);await ev(js=>{(0,eval)(js)},js);
      eq(await at(),{scr:'pro',why:'programs',n:5},k);ok(await ev(()=>/5/.test(document.querySelector('#pro_why').innerText)),k+': does not say why');
      await pg.click(':is(#view,#pinhost) .k-back');eq((await at()).scr,null,k+': Back')}});
  await t('the same ways at 4 begin the program as always',async()=>{
    await as(A.free);await own(4);await ev(()=>startProgram('fb3'));eq((await at()).scr,'run');
    await as(A.free);await ev(()=>planDo('dup',ST.mesos[1].id));eq(await at().then(x=>[x.scr,x.n]),[null,5],'the copy was not made')});
  await t('over the limit (7 programs, Pro has ended) all of them stay, and each is switched on, edited, brought back from the archive and trained',async()=>{
    await as(A.free);await own(7);const ids=await ev(()=>ST.mesos.map(m=>m.id));
    const r=await ev(()=>{const bad=[];
      ST.mesos.slice().forEach(m=>{if(!planResume(m)||!m.active)bad.push('not on: '+m.name);beginDay(m,0,mesoWeek(m));if(!ST.draft||ST.draft.mesoId!==m.id)bad.push('no workout: '+m.name);ST.draft=null});
      const x=ST.mesos[3];planArchive(x,true);planDo('unarchive',x.id);if(x.archived)bad.push('stays in the archive');
      NAV=[];go('mesoEdit',{id:x.id});if(NAV[NAV.length-1].screen!=='mesoEdit')bad.push('cannot be edited');
      NAV=[];return bad});
    eq(r,[]);eq(await ev(()=>ST.mesos.map(m=>m.id)),ids,'the list');
    await ev(()=>runFromPlan(ST.mesos[2].id));eq((await at()).scr,'run','the same program from week one')});
  await t('a program from a file is never asked about, and the export holds all 7',async()=>{
    await as(A.free);await own(7);
    await ev(()=>openBuilder({name:'From a file',kind:'custom',src:'Hevy',days:[freeWorkoutDay(ST.sessions[ST.sessions.length-1],'A')]}));eq((await at()).scr,'mesoNew');
    await ev(()=>{runOpen(MB);runStartNow(true)});eq(await ev(()=>ST.mesos.length),8,'the program was not added')});
  await t('a finished block and an archived program take no place',async()=>{
    await as(A.free);await own(5);eq(await ev(()=>{ST.mesos[4].archived=true;return planRoom()}),true);
    eq(await ev(()=>{const m=ST.mesos[1];ST.mesos[4].archived=false;m.plain=false;m.weeks=1;const w=totalWeeks(m);for(let k=1;k<=w;k++)m.days.forEach((d,i)=>ST.sessions.push({id:'f'+k+i,mesoId:m.id,week:k,dayIdx:i,day:i,date:'2026-12-0'+k,entries:[]}));return[mesoFinished(m),planRoom()]}),[true,true]);
    await ev(()=>{ST.sessions=ST.sessions.filter(s=>!/^f\d/.test(s.id))})});
  await t('nothing is asked while a workout is on',async()=>{
    await as(A.free);await own(6);await ev(()=>{const m=ST.mesos[0];beginDay(m,0,mesoWeek(m))});eq(await ev(()=>[planRoom(),proDoor()]),[true,false]);await ev(()=>{ST.draft=null})});

  /* 22 December 2026 − 93 days (3 × 31) = 20 September 2026, by the calendar */
  await t('statistics: the last 3 months are open, a year and all of it are not',async()=>{
    await as(A.free);eq(await ev(()=>[statsSince(),statsOpen(30),statsOpen(91),statsOpen(94),statsOpen(95),statsOpen(365),statsOpen(null)]),['2026-09-20',true,true,true,false,false,false])});
  await t('"3 months" is open on every day of the year',async()=>{
    eq(await ev(()=>{const real=today,bad=[];try{for(let i=0;i<366;i++){const d=addDays('2027-01-01',i);window.today=()=>d;if(!statsOpen(91))bad.push(d)}}finally{window.today=real}return bad}),[])});
  await t('Statistics: 3 months draws, a year leads to Pro and the choice stays; with Pro it opens',async()=>{
    await as(A.free);await ev(()=>{ST.settings.stats=null;go('stats')});
    eq(await ev(()=>document.querySelectorAll('.pro-mark').length),1);
    await ev(()=>statsPer('m3'));eq(await ev(()=>[statsPref().per,NAV[NAV.length-1].screen]),['m3','stats']);
    await ev(()=>statsPer('y1'));eq(await at().then(x=>[x.scr,x.why]),['pro','stats']);await pg.click(':is(#view,#pinhost) .k-back');eq((await at()).scr,'stats');
    await as(A.paid);await ev(()=>{go('stats');statsPer('y1')});eq(await ev(()=>[statsPref().per,document.querySelectorAll('.pro-mark').length]),['y1',0])});
  await t('a year chosen with Pro: three months are drawn when Pro ends, another choice does not lose it, and it is back with Pro',async()=>{
    await as(A.free);await ev(()=>{go('stats')});eq(await ev(()=>statsPref().per),'m3');
    await ev(()=>statsStep('m'));eq(await ev(()=>[ST.settings.stats.per,ST.settings.stats.step]),['y1','m']);
    await as(A.paid);eq(await ev(()=>statsPref().per),'y1')});
  await t('weeks back: the week that holds the first open day is drawn, the one before leads to Pro',async()=>{
    /* 20 September 2026 is a Sunday: its week is 14–20 September */
    await as(A.free);await ev(()=>{STATS_UI.ws='2026-09-21';go('stats');statsWeek(-1)});eq(await ev(()=>[STATS_UI.ws,NAV[NAV.length-1].screen]),['2026-09-14','stats']);
    await ev(()=>{statsWeek(-1);const b=document.querySelector('#pro_popgo');if(b)b.click();});eq(await ev(()=>[STATS_UI.ws,NAV[NAV.length-1].screen]),['2026-09-14','pro']);await ev(()=>{STATS_UI.ws=null})});
  await t('the trend and the zones: 12 weeks and the block are open, 6 months and a year lead to Pro',async()=>{
    await as(A.free);
    for(const [js,open] of [["progRange('12w')",1],["progRange('6m')",0],["progRange('1y')",0],["dzSetPer('block')",1],["dzSetPer('year')",0]]){
      await ev(()=>{NAV=[];TAB='prog';render()});await ev(js=>{(0,eval)(js)},js);eq((await at()).scr,open?null:'pro',js)}
    await ev(()=>{NAV=[];viewSet('prog.period','1y');viewSet('dist.period','year')});eq(await ev(()=>[TRDPER(),dzPer()]),['12w','block']);
    await as(A.paid);eq(await ev(()=>[TRDPER(),dzPer()]),['1y','year']);await ev(()=>{viewSet('prog.period','12w');viewSet('dist.period','week')})});
  await t('the recaps and the stored history are word for word the same with the limit and without',async()=>{
    const all=()=>ev(()=>JSON.stringify([recapMonths(),recapMonths().map(m=>recapMonth(m)),ST.sessions]));
    await as(A.paid);const a=await all();await as(A.free);const b=await all();ok(a.length>1000,'nothing to compare');ok(a===b,'they differ')});
  /* ---------- connected services ---------- */
  await pg.route('**/api/claude/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({url:'https://overhuman.app/mcp',services:HELD,grants:HELD.map((n,i)=>({id:'g'+i,name:n,since:1797937200000,used:null}))})}));
  let HELD=[];
  /* Connect tapped on the Claude screen: what opened, or the Pro screen */
  const conn=async held=>{HELD=held;return ev(async()=>{CSTAT=null;await claudeLoad();NAV=[];go('claude');const o=window.open;let u=null;window.open=x=>{u=x;return null};claudeConnect();window.open=o;const b=document.querySelector('#pro_popgo');if(b)b.click();return u?'opened':NAV[NAV.length-1].screen+':'+PROUI.why})};
  await t('connected services: 2 are free, a further one leads to the Pro screen that says 2 of 2, and one already connected is not a further one',async()=>{
    await as(A.free);
    eq(await conn([]),'opened');eq(await conn(['one app']),'opened');eq(await conn(['claude','one app']),'opened','Claude again');
    eq(await conn(['one app','two app']),'pro:integrations');const s=await ev(()=>document.querySelector('#pro_why').innerText);ok(/^2 of 2/.test(s)&&/Garmin is always free/.test(s),s);
    await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>NAV[NAV.length-1].screen),'claude');
    await as(A.paid);eq(await conn(['a','b','c']),'opened');await as(A.off);eq(await conn(['a','b','c']),'opened','before the launch')});
  await t('Polar and Hammerhead count too: the third service leads to the Pro screen, one that dropped us connects again; Wahoo never counts',async()=>{
    let asked=[],LINKS=[];
    await pg.route('**/api/links/**',r=>{const u=r.request().url();asked.push(u.split('/api/')[1]);
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/status/.test(u)?{services:HELD,links:LINKS}:{url:'javascript:void 0'})})});
    const tap=async(held,lost,p)=>{p=p||'hammerhead';HELD=held;LINKS=[{id:p,name:p,ready:true,on:false,lost:!!lost,free:p==='wahoo'}];asked=[];
      await ev(async p=>{NAV=[];LINKSTAT=null;await linksFetch();linkOpen(p);render()},p);await pg.click('#view .k-btn.primary, #view button.primary');await pg.waitForTimeout(250);
      return(asked.indexOf('links/'+p+'/connect')>=0?'asked':'not asked')+':'+await ev(()=>{const b=document.querySelector('#pro_popgo');if(b)b.click();return NAV[NAV.length-1].screen})};
    await as(A.free);
    eq(await tap(['claude']),'asked:link');eq(await tap(['claude','polar']),'not asked:pro');ok(/^2 of 2/.test(await ev(()=>document.querySelector('#pro_why').innerText)));
    eq(await tap(['claude','polar'],true),'asked:link','dropped before');eq(await tap(['claude','polar'],false,'wahoo'),'asked:link','Wahoo with a full plan');await pg.unroute('**/api/links/**')});
  await t('three connected when Pro ends: all three stay on the list, each with Disconnect, and Garmin opens as ever',async()=>{
    await as(A.free);eq(await conn(['a','b','c']),'pro:integrations');await pg.click(':is(#view,#pinhost) .k-back');
    eq(await ev(()=>document.querySelectorAll('#c_list button[onclick*="claudeRevokeAsk"]').length),3);
    await ev(()=>{NAV=[];connectOpen()});await ev(()=>garminOpen());eq((await at()).scr,'garmin')});

  /* ---------- one's own things (Ivan, 25 Dec) ---------- */
  /* k: the item; free: what the free plan holds, by the decision; fill(n): n of them by hand; more: every way to begin one more */
  const OWN={
    exercises:{free:5,fill:n=>{ST.customEx=[];for(let i=0;i<n;i++)addCustomEx({name:'Mine '+i,pri:['chest'],eq:'other',t:'isolation',track:'wr'});return ST.customEx.length},
      more:{'the form':"newExSheet()",'what the watch named':"newExSheet({from:{name:'Odd lift',pri:['chest'],eq:'other',t:'isolation'}})",'from the picker':"newExSheet({cb:()=>{},q:1})"},opens:'newEx'},
    recipes:{free:5,fill:n=>{ST.food.custom=[];for(let i=0;i<n;i++)saveDish(recipeFood({name:'Dish '+i,items:[rcItem(baseById('oats-r'),80)],servings:1}));return dishList().length},
      more:{'from nothing':"openRecipe(null)",'an hour of the diary':"dishFromHour('2026-12-22',8)"},opens:'recipe'},
    gyms:{free:2,fill:n=>{gymIds().slice(1).forEach(gymDrop);while(gymIds().length<n)gymAdd('Gym '+gymIds().length,'');return gymIds().length},more:{'the plus':"gyNew()"},opens:'gymName'}
  };
  const why=()=>ev(()=>{const e=document.querySelector('#pro_why');return e?e.innerText:''});
  for(const [k,o] of Object.entries(OWN)){
    const fill=n=>ev(([f,n])=>(0,eval)('('+f+')')(n),[o.fill.toString(),n]);
    await t(k+': '+o.free+' are free; at the limit every way to begin one more leads to the Pro screen that says so, and Back returns; one below, or with Pro, it opens as always',async()=>{
      await ev(()=>{ST.food.log=[{id:'l1',date:'2026-12-22',t:490,g:80,meal:'Прийом',name:'Oats',per:{kcal:379,p:13,c:68,f:7}},{id:'l2',date:'2026-12-22',t:490,g:100,meal:'Прийом',name:'Milk',per:{kcal:60,p:3,c:5,f:3}}]});
      for(const [n,js] of Object.entries(o.more)){
        await as(A.free);eq(await fill(o.free),o.free);await ev(js=>{(0,eval)(js)},js);
        eq(await at().then(x=>[x.scr,x.why]),['pro',k],n);ok((await why()).startsWith(o.free+' of '+o.free),n+': '+await why());
        await pg.click(':is(#view,#pinhost) .k-back');eq((await at()).scr,null,n+': Back');
        await as(A.free);await fill(o.free-1);await ev(js=>{(0,eval)(js)},js);eq((await at()).scr,o.opens,n+': one below');
        for(const m of ['paid','trial','early','off']){await as(A[m]);await fill(o.free+3);await ev(js=>{(0,eval)(js)},js);eq((await at()).scr,o.opens,n+': '+m)}}});
    await t(k+': nothing is asked while a workout is on',async()=>{
      await as(A.free);await fill(o.free+1);eq(await ev(k=>{beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));const r=[!!ST.draft,ownRoom(k),proDoor(k)];ST.draft=null;return r},k),[true,true,false])})}
  await t('exercises: over the limit all stay in the list and in the picker, and are edited, renamed and deleted; the 6th typed before the place was taken is kept through the Pro screen',async()=>{
    await as(A.free);eq(await ev(()=>{ST.customEx=[];for(let i=0;i<9;i++)addCustomEx({name:'Mine '+i,pri:['chest'],eq:'other',t:'isolation',track:'wr'});return[ownRoom('exercises'),updateCustomEx(ST.customEx[8].id,{name:'Renamed',pri:['back'],eq:'other',t:'isolation',track:'wr'}).err||'',ST.customEx.length]}),[false,'',9]);
    await ev(()=>newExSheet({id:ST.customEx[8].id}));eq((await at()).scr,'newEx');
    eq(await ev(()=>ST.customEx.every(e=>exById(e.id))),true);
    await as(A.free);await ev(()=>{ST.customEx=ST.customEx.slice(0,4);newExSheet()});await pg.fill('#nx_name','Sixth one');
    await ev(()=>{NX.pri=['chest'];NX.eq='other';NX.t='isolation';NX.track='wr';nxRedraw();addCustomEx({name:'Meanwhile',pri:['chest'],eq:'other',t:'isolation',track:'wr'});saveNewEx()});
    eq(await at().then(x=>[x.scr,x.why]),['pro','exercises']);eq(await ev(()=>ST.customEx.length),5);
    await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>[NAV[NAV.length-1].screen,document.querySelector('#nx_name').value,NX.pri]),['newEx','Sixth one',['chest']],'the typing was lost');
    await as(A.paid);await ev(()=>{NX=null})});
  await t('exercises: an import adds as many as its file has, and they take no place',async()=>{
    await as(A.free);eq(await ev(()=>{ST.customEx=[];for(let i=0;i<20;i++)ST.customEx.push({id:'h'+i,name:'From Hevy '+i,pri:['chest'],sec:[],eq:'other',t:'isolation',custom:true,imported:true,track:'wr'});return[ownHeld('exercises'),ownRoom('exercises')]}),[0,true])});
  await t('recipes: drinks take no place and are never refused; over the limit each dish opens, is changed and eaten; a changed recipe can be eaten without being kept',async()=>{
    await as(A.free);await ev(([f])=>{(0,eval)('('+f+')')(7)},[OWN.recipes.fill.toString()]);
    await ev(()=>openDrink());eq((await at()).scr,'recipe');
    eq(await ev(()=>{const l=dishList();l.forEach(d=>{d.drink=true});const r=[ownHeld('recipes'),ownRoom('recipes')];l.forEach(d=>{delete d.drink});return r}),[0,true],'seven drinks');
    await as(A.free);eq(await ev(()=>{const d=dishList()[6];openRecipe(d);RC.name='Changed';RC.dirty=true;document.querySelector('#rc_n').value='Changed';rcSave();return[dishList().length,dishById(d.id).name,NAV[NAV.length-1].screen]}),[7,'Changed','portion']);
    await as(A.free);const id=await ev(()=>{const r=RECIPES[0].id;rcpMake(r);const x=RC.items[0];x.g=x.g*2;rcpOwnKeep();render();return r});
    eq(await ev(()=>document.querySelectorAll('#view .k-bar button').length),2,'no way to eat it without keeping it');
    await ev(()=>rcpOwnSave());eq(await at().then(x=>[x.scr,x.why]),['pro','recipes'],id);await pg.click(':is(#view,#pinhost) .k-back');eq((await at()).scr,'recipe');
    await ev(()=>rcpOwnAdd());eq([(await at()).scr,await ev(()=>dishList().length)],['portion',7])});
  await t('two periods: closed by the plan the row says Pro and leads there, a screen opened again shows no figures; open, it opens; nothing is asked before the plan is known',async()=>{
    const row=()=>ev(()=>{const d=document.createElement('div');d.innerHTML=progStrip('all');const b=d.querySelector('[data-pg=duo]');return[!!b,!!b&&!!b.querySelector('.k-pro')]});
    await as(A.free);await ev(()=>{const d=today();ST.bw=[{d:addDays(d,-1),kg:80},{d:addDays(d,-40),kg:81}]});eq(await row(),[true,true]);
    await ev(()=>periodsOpen());eq(await at().then(x=>[x.scr,x.why]),['pro','periods']);
    for(const s of ['periods','periodPick','periodChart','periodTune','periodArea','periodSet']){eq(await ev(s=>{NAV=[];go(s,{w:'a'});return[document.querySelectorAll('.pp-two,#ppform,#psform,.pp-r,.pp-ar').length,!!document.querySelector('.pro-mark')]},s),[0,true],s);await pg.click('.pro-mark');eq(await at().then(x=>[x.scr,x.why]),['pro','periods'],s)}
    await as(A.paid);eq(await row(),[true,false]);await ev(()=>{NAV=[];periodsOpen()});eq([(await at()).scr,await ev(()=>document.querySelectorAll('.pp-two').length)],['periods',1]);
    await ev(()=>{NAV=[];PRO={tok:PRO.tok,me:null,err:'',busy:null,at:0};go('periods')});eq(await ev(()=>document.querySelectorAll('.pp-two').length),1,'closed on a guess')});
  await t('my strength: closed by the plan the row says Pro and leads there, the screen opened again shows no figure, and with Pro it opens',async()=>{
    const row=()=>ev(()=>{const d=document.createElement('div');d.innerHTML=sfcOpenRow();return[!!d.querySelector('button'),!!d.querySelector('.k-pro')]}), figs=()=>ev(()=>document.querySelectorAll('.sf-big,.sf-ch,.sf-card').length);
    await as(A.free);eq(await row(),[true,true]);await ev(()=>strengthOpen());eq(await at().then(x=>[x.scr,x.why]),['pro','strength']);
    await ev(()=>{NAV=[];go('strength')});eq([await figs(),await ev(()=>!!document.querySelector('.pro-mark'))],[0,true]);await pg.click('.pro-mark');eq(await at().then(x=>[x.scr,x.why]),['pro','strength']);
    await as(A.paid);eq(await row(),[true,false]);await ev(()=>{NAV=[];strengthOpen()});eq((await at()).scr,'strength');ok(await figs()>1,'no figure with Pro')});
  /* Ivan, 28 Dec: Pro is the gym and food, Max adds the other sports; below Max they stay usable with a limit: one plan at
     a time, of at most 4 weeks (worker/billing.js startWeeks). A half marathon 16 weeks away is longer than that. */
  await t('a plan to a start below Max: the row is open, a 16-week half marathon leads to Max and is not made, with a ride plan on the run row says Pro; one already made opens and can be changed; Max makes it',async()=>{
    const S=require('./start-plan-seed.js'), run=js=>ev(js=>{(0,eval)(js)},js), row=()=>ev(()=>{const d=document.createElement('div');d.innerHTML=splanRow('run');return[!!d.querySelector('[onclick]'),!!d.querySelector('.k-pro')]});
    const half="formDraftPut('splan:run',"+JSON.stringify(S.HALF).replace(/"2027-03-28"/g,'addDays(weekStart(today()),111)')+');';
    for(const k of ['free','pro']){
      await as(A[k]);await run(S.FILL+';'+S.ZERO);eq(await row(),[true,false],k+': the row is locked');await ev(()=>{NAV=[];splanOpen('run')});eq((await at()).scr,'splan',k);
      await ev(()=>{NAV=[];splNew('run')});eq((await at()).scr,'splanSet',k+': a new plan is refused');
      await run(half);eq(await ev(()=>{NAV=[];splMake('run','easy');return prepList().length}),0,k+': a 16-week plan was made below Max');eq(await at().then(x=>[x.scr,x.why]),['pro','start'],k);
      await run(S.ZERO+S.BIKE);eq(await row(),[true,true],k+': a second sport at once');await ev(()=>{NAV=[];splanOpen('run')});eq(await at().then(x=>[x.scr,x.why]),['pro','start'],k);
      await run(S.ZERO+S.RUN);eq(await row(),[true,false],k+': a plan already made is closed');await ev(()=>{NAV=[];splanOpen('run')});eq([(await at()).scr,await ev(()=>document.querySelectorAll('.spl-wk').length)],['splan',1],k);
      eq(await ev(()=>{go('splanDays',{sc:'run'});return document.querySelectorAll('#splform').length}),1,k)}
    await as(A.paid);await run(S.ZERO+half);eq(await ev(()=>{NAV=[];splMake('run','easy');return prepList().length}),1,'Max makes the half marathon');
    await run(S.BIKE);eq(await row(),[true,false]);await ev(()=>{NAV=[];splanOpen('run');splNew('run')});eq((await at()).scr,'splanSet');await run(S.SPS_UNDO)});
  await t('the year plan: closed by the plan the row says Pro and leads there, a screen opened again shows no plan; one already made stays open and can be changed',async()=>{
    const Y=require('./year-plan-seed.js'), run=js=>ev(js=>{(0,eval)(js)},js);
    const row=()=>ev(()=>{const d=document.createElement('div');d.innerHTML=yearRow();return[!!d.querySelector('button'),!!d.querySelector('.k-pro')]});
    await as(A.free);await run(Y.FILL+';yearDrop()');eq(await row(),[true,true]);
    await ev(()=>yearPlanOpen());eq(await at().then(x=>[x.scr,x.why]),['pro','year']);
    for(const s of ['yearplan','yearper','yearorder']){eq(await ev(s=>{NAV=[];go(s,{id:''});return[document.querySelectorAll('.yp-top,.yp-form').length,!!document.querySelector('.pro-mark')]},s),[0,true],s);await pg.click('.pro-mark');eq(await at().then(x=>[x.scr,x.why]),['pro','year'],s)}
    await run(Y.PLAN());eq(await row(),[true,false],'a plan already made is closed');await ev(()=>{NAV=[];yearPlanOpen()});eq([(await at()).scr,await ev(()=>document.querySelectorAll('.yp-top').length)],['yearplan',1]);
    eq(await ev(()=>{go('yearper',{id:'a'});return document.querySelectorAll('.yp-form').length}),1);
    await as(A.paid);await run('yearDrop()');eq(await row(),[true,false]);await ev(()=>{NAV=[];yearPlanOpen()});eq((await at()).scr,'yearplan');await run(Y.UNDO)});
  await t('interval workouts: with 5 kept a new one still goes to the calendar and is not kept; the box to keep it leads to Pro and the work is there on Back; one from a file takes no place',async()=>{
    const fill=n=>ev(n=>{ST.stw=[];for(let i=0;i<n;i++)stwSave(Object.assign(stwFromTpl(calTplKeys('bike')[0],'bike'),{id:'w'+i,sport:'bike',tpl:'',name:'W'+i}));return stwList().length},n);
    const build=()=>ev(()=>{NAV=[{screen:'sport',params:{}}];go('calEdit',{sport:'bike',date:today()});return NAV.length});
    await as(A.free);eq(await fill(5),5);await build();const c=await ev(()=>calList().length);
    /* a new workout with no day chosen asks for its day first (the player's builder, 28 Dec): today */
    const saveNew=()=>ev(()=>{sbSave();if(document.querySelector('#sb_today')){closeSheet();sbSaveOn(today())}});
    await saveNew();eq([await ev(()=>calList().length),await ev(()=>stwList().length)],[c+1,5],'the calendar refused it, or it was kept');
    await as(A.free);await build();await ev(()=>sbMore());eq(await ev(()=>document.querySelector('.sheet [role=checkbox]').getAttribute('aria-checked')),'false');
    await ev(()=>{const e=document.querySelector('#sb_n');e.value='Long one';sbName(e);sbMore()});await pg.click('.sheet [role=checkbox]');eq(await at().then(x=>[x.scr,x.why]),['pro','workouts']);
    await pg.click(':is(#view,#pinhost) .k-back');eq(await ev(()=>[NAV[NAV.length-1].screen,document.querySelector('#sb_n').value]),['calEdit','Long one'],'the work was lost');
    await as(A.free);await ev(()=>{go('calEdit',{id:'w0'});document.querySelector('#sb_n').value='Renamed';sbSave()});eq(await ev(()=>[stwList().length,stwList().find(w=>w.id==='w0').name]),[5,'Renamed']);
    await as(A.free);await fill(4);await build();await saveNew();eq(await ev(()=>stwList().length),5,'the 5th was not kept');
    eq(await ev(()=>{stwList().forEach(w=>{w.imp='b1'});return ownRoom('workouts')}),true);
    await as(A.free);await ev(()=>{go('calEdit',{id:stwList()[0].id});sbSave()});eq(await ev(()=>stwList().filter(w=>!w.imp).length),0,'edited, one from a file became one by hand')});
  /* the program that is on, in the second week of eight, and another one beside it */
  const two=async()=>ev(()=>{const m=ST.mesos.find(x=>x.active)||ST.mesos[0];m.active=true;m.archived=false;m.plain=false;m.weeks=8;ST.mesos=[m];
    if(!ST.sessions.some(s=>s.mesoId===m.id))ST.sessions.push({id:'mz',mesoId:m.id,week:1,dayIdx:0,day:0,date:'2026-12-14',entries:[]});
    const o=newMeso({name:'Second',days:weekOneDays(m)});o.active=false;ST.mesos.push(o);save();return[m.id,o.id,planLeaveCheck(m).kind]});
  await t('a mesocycle: while one runs, beginning another leads to the Pro screen that names the one running; without a mesocycle it begins, and Back is at the choice',async()=>{
    await as(A.free);const [a,b,kind]=await two();eq(kind,'stop');const name=await ev(a=>ST.mesos.find(m=>m.id===a).name,a);
    await ev(b=>{runFromPlan(b);runPick('meso');runStart()},b);eq(await at().then(x=>[x.scr,x.why,x.n]),['pro','meso',2]);ok((await why()).includes(name),await why());
    await pg.click(':is(#view,#pinhost) .k-back');eq((await at()).scr,'run');await ev(()=>{runPick('plain');runStart()});eq((await at()).scr,'run');ok(await ev(()=>!!SHEET),'the usual question about leaving a block');
    await as(A.free);await ev(b=>planDo('resume',b),b);eq((await at()).why,'meso','one never begun, from the list');
    for(const k of ['paid','trial','off']){await as(A[k]);await ev(b=>{runFromPlan(b);runPick('meso');runStart()},b);eq((await at()).scr,'run',k)}});
  await t('a mesocycle that runs is trained to its end; the same program again, the next one after the end, one stopped before and one saved for later are never asked about',async()=>{
    await as(A.free);const [a,b]=await two();
    eq(await ev(a=>{const m=ST.mesos.find(x=>x.id===a);beginDay(m,0,mesoWeek(m));const ok=!!ST.draft&&ST.draft.mesoId===a;ST.draft=null;return ok},a),true);
    await ev(a=>{runFromPlan(a);runPick('meso');runStart()},a);eq((await at()).scr,'run','a new round of the same program');
    await as(A.free);await ev(b=>{ST.sessions.push({id:'mb',mesoId:b,week:1,dayIdx:0,day:0,date:'2026-12-01',entries:[]});planDo('resume',b)},b);eq((await at()).scr,null,'one begun before');
    await as(A.free);await ev(b=>{ST.sessions=ST.sessions.filter(s=>s.id!=='mb');runFromPlan(b);runPick('meso');runStartNow(true)},b);eq(await at().then(x=>[x.scr,x.n]),['plans',3],'save for later');
    for(const [n,js] of [['its last week',"m.weeks=mesoWeek(m)"],['without a mesocycle',"m.plain=true"],['switched off',"m.active=false"]]){
      await as(A.free);const [x]=await two();eq(await ev(([x,js])=>{const m=ST.mesos.find(y=>y.id===x);(0,eval)('(m=>{'+js+'})')(m);return ownRoom('mesocycles')},[x,js]),true,n)}});
  await t('what another device sends arrives whole, whatever the free plan holds',async()=>{
    await as(A.free);const n=await ev(()=>{const o=JSON.parse(JSON.stringify(ST));o.customEx=[];for(let i=0;i<12;i++)o.customEx.push({id:'sent_'+i,name:'Z'+i,pri:['chest'],sec:[],eq:'other',t:'isolation',custom:true,track:'wr'});
      o.stw=[];for(let i=0;i<9;i++)o.stw.push(Object.assign(stwFromTpl(calTplKeys('bike')[0],'bike'),{id:'sent_'+i,sport:'bike',name:'Q'+i,at:Date.now()+i}));
      const r=syncMerge(o,JSON.parse(JSON.stringify(ST)));return[r.customEx.filter(e=>/^sent_/.test(e.id)).length,r.stw.filter(e=>/^sent_/.test(e.id)).length]});eq(n,[12,9])});

  /* Ivan, 22 Dec: «Та взагалі не будемо експорт закривати даних» */
  await t('no plan, state or limit closes the export: every state of the plan, over every limit, gives the whole copy',async()=>{
    await as(A.free);await own(9);HELD=['a','b','c'];let first=null;
    for(const k of [...Object.keys(A),'unknown']){
      await as(k==='unknown'?null:A[k]);
      const got=await ev(async()=>{NAV=[];go('dataio');const row=document.querySelector('#view [onclick="exportData()"]');if(!row)return'no row';
        let blob=null,name='';const mk=URL.createObjectURL,cl=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{blob=b;return'blob:x'};HTMLAnchorElement.prototype.click=function(){name=this.download};
        try{row.click()}finally{URL.createObjectURL=mk;HTMLAnchorElement.prototype.click=cl}
        if(!blob)return'nothing saved';const o=JSON.parse(await blob.text());return[name,NAV[NAV.length-1].screen,o.mesos.length,o.sessions.length,JSON.stringify(o.sessions)===JSON.stringify(ST.sessions),'cloud'in o]});
      if(!first)first=got;
      eq(got,first,k)}
    eq([first[0],first[1],first[2],first[4],first[5]],['overhuman-2026-12-22.json','dataio',9,true,false]);ok(first[3]>5,'no workouts in it: '+first[3])});
  await t('no errors in the page',async()=>eq(P.errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
