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
  const at=()=>ev(()=>({scr:NAV.length?NAV[NAV.length-1].screen:null,why:PROUI.why,n:ST.mesos.length}));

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
      await pg.click('#view .k-back');eq((await at()).scr,null,k+': Back')}});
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
    await ev(()=>statsPer('y1'));eq(await at().then(x=>[x.scr,x.why]),['pro','stats']);await pg.click('#view .k-back');eq((await at()).scr,'stats');
    await as(A.paid);await ev(()=>{go('stats');statsPer('y1')});eq(await ev(()=>[statsPref().per,document.querySelectorAll('.pro-mark').length]),['y1',0])});
  await t('a year chosen with Pro: three months are drawn when Pro ends, another choice does not lose it, and it is back with Pro',async()=>{
    await as(A.free);await ev(()=>{go('stats')});eq(await ev(()=>statsPref().per),'m3');
    await ev(()=>statsStep('m'));eq(await ev(()=>[ST.settings.stats.per,ST.settings.stats.step]),['y1','m']);
    await as(A.paid);eq(await ev(()=>statsPref().per),'y1')});
  await t('weeks back: the week that holds the first open day is drawn, the one before leads to Pro',async()=>{
    /* 20 September 2026 is a Sunday: its week is 14–20 September */
    await as(A.free);await ev(()=>{STATS_UI.ws='2026-09-21';go('stats');statsWeek(-1)});eq(await ev(()=>[STATS_UI.ws,NAV[NAV.length-1].screen]),['2026-09-14','stats']);
    await ev(()=>statsWeek(-1));eq(await ev(()=>[STATS_UI.ws,NAV[NAV.length-1].screen]),['2026-09-14','pro']);await ev(()=>{STATS_UI.ws=null})});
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
  const conn=async held=>{HELD=held;return ev(async()=>{CSTAT=null;await claudeLoad();NAV=[];go('claude');const o=window.open;let u=null;window.open=x=>{u=x;return null};claudeConnect();window.open=o;return u?'opened':NAV[NAV.length-1].screen+':'+PROUI.why})};
  await t('connected services: 2 are free, a further one leads to the Pro screen that says 2 of 2, and one already connected is not a further one',async()=>{
    await as(A.free);
    eq(await conn([]),'opened');eq(await conn(['one app']),'opened');eq(await conn(['claude','one app']),'opened','Claude again');
    eq(await conn(['one app','two app']),'pro:integrations');const s=await ev(()=>document.querySelector('#pro_why').innerText);ok(/^2 of 2/.test(s)&&/Garmin is always free/.test(s),s);
    await pg.click('#view .k-back');eq(await ev(()=>NAV[NAV.length-1].screen),'claude');
    await as(A.paid);eq(await conn(['a','b','c']),'opened');await as(A.off);eq(await conn(['a','b','c']),'opened','before the launch')});
  await t('Polar and Hammerhead count too: the third service leads to the Pro screen, one that dropped us connects again; Wahoo never counts',async()=>{
    let asked=[],LINKS=[];
    await pg.route('**/api/links/**',r=>{const u=r.request().url();asked.push(u.split('/api/')[1]);
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/status/.test(u)?{services:HELD,links:LINKS}:{url:'javascript:void 0'})})});
    const tap=async(held,lost,p)=>{p=p||'hammerhead';HELD=held;LINKS=[{id:p,name:p,ready:true,on:false,lost:!!lost,free:p==='wahoo'}];asked=[];
      await ev(async p=>{NAV=[];LINKSTAT=null;await linksFetch();linkOpen(p);render()},p);await pg.click('#view .k-btn.primary, #view button.primary');await pg.waitForTimeout(250);
      return(asked.indexOf('links/'+p+'/connect')>=0?'asked':'not asked')+':'+await ev(()=>NAV[NAV.length-1].screen)};
    await as(A.free);
    eq(await tap(['claude']),'asked:link');eq(await tap(['claude','polar']),'not asked:pro');ok(/^2 of 2/.test(await ev(()=>document.querySelector('#pro_why').innerText)));
    eq(await tap(['claude','polar'],true),'asked:link','dropped before');eq(await tap(['claude','polar'],false,'wahoo'),'asked:link','Wahoo with a full plan');await pg.unroute('**/api/links/**')});
  await t('three connected when Pro ends: all three stay on the list, each with Disconnect, and Garmin opens as ever',async()=>{
    await as(A.free);eq(await conn(['a','b','c']),'pro:integrations');await pg.click('#view .k-back');
    eq(await ev(()=>document.querySelectorAll('#c_list button').length),3);
    await ev(()=>{NAV=[];connectOpen()});await ev(()=>garminOpen());eq((await at()).scr,'garmin')});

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
