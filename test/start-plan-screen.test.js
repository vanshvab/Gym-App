/* OVERHUMAN — the plan to a start, as a person walks it (Ivan, 25 Dec, of the picture): the way in from Sport, a new plan
   question by question, the plan, its menu, a week that went differently, other days, and what closes it.
   The data is test/start-plan-seed.js: a week is 5 + 6 + 9 = 20 km, the longest of thirty days 10 km. By hand from it:
   the usual week is (20 + 20 + 20 + 21) / 4 = 20.25 km; a medium half marathon starts at 20.25 + 2 = 22.25 -> 22 km with a
   longest of 10 × 1.1 = 11 km; "now" is 3300 s × 2.11^1.06 = 7282 s = 2:01, against 1:55 that is 382 s, 6 min, 18 s a km.
     node test/start-plan-screen.test.js                                                                     */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled(), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel);await wait()};
  const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
  const nav=()=>ev(()=>NAV.map(x=>x.screen+((x.params||{}).step?':'+x.params.step:''))), show=id=>run(S.SCREENS.find(x=>x.id===id).go);
  const rows=()=>ev(()=>[...document.querySelectorAll('.spl-wk .spl-r')].map(r=>[r.querySelector('.d').textContent,r.querySelector('.n b').textContent,r.querySelector('.v b').textContent]));

  await t('one row on Run and one on Bike opens it, none on the gym; Back returns there',async()=>{
    await run(S.FILL+';'+S.ZERO+"TAB='train';NAV=[];viewSet('sport.scope','gym')");is(await ev(()=>document.querySelectorAll('#view [onclick^="splanOpen"]').length),0);
    for(const sc of ['bike','run']){await run("viewSet('sport.scope','"+sc+"')");is(await ev(()=>document.querySelectorAll('#view [onclick^="splanOpen"]').length),1,sc)}
    await tap('#view [onclick^="splanOpen"]');is(await nav(),['splan']);await tap('.k-back');is(await nav(),[]);
  });
  await t('a new plan: distance, date, days, pain, size; each Back is one question, and the answers are still there',async()=>{
    await run("NAV=[];splanOpen('run')");await tap('.k-bar .k-btn');await tap('#view [onclick*="splDist"][onclick*="21.1"]');
    await pg.fill('#sp_date','2027-03-28');await pg.fill('#sp_name','Oslo');await tap('.k-bar .k-btn');
    is(await ev(()=>[...document.querySelectorAll('.spl-days [aria-pressed="true"]')].map(b=>b.textContent)),['Tue','Thu','Sun'],'the days used so far');
    await tap('.k-bar .k-btn');await tap('.k-row[onclick*="\'no\'"]');is(await nav(),['splan','splanSet:dist','splanSet:date','splanSet:days','splanSet:pain','splanSet:size']);
    await tap('.k-back');await tap('.k-back');await tap('.k-back');is(await ev(()=>[document.getElementById('sp_date').value,document.getElementById('sp_name').value]),['2027-03-28','Oslo']);
    await tap('.k-bar .k-btn');await tap('.k-bar .k-btn');await tap('.k-row[onclick*="\'no\'"]');
    ok(/Calm Suggested/.test(await text('.spl-size')),await text('.spl-size'));/* the demanding one says what it asks for and is open all the same (Ivan, 30 Dec) */
    ok(/Needs about 30 km a week now; yours is 20.3/.test(await text('button.spl-size[onclick*="hard"]')),await text('button.spl-size[onclick*="hard"]'));is(await ev(()=>document.querySelectorAll('.spl-size.shut').length),0);
  });
  await t('a wrong goal time is refused and nothing is made; every answer is in the draft (the reload is in test/state-persists.test.js)',async()=>{
    await tap('.spl-size[onclick*="mid"]');await ev(()=>{const e=document.getElementById('sp_goal');e.value='155';e.dispatchEvent(new Event('input',{bubbles:true}))});
    await tap('.k-bar .k-btn');is(await ev(()=>prepList().length),0);
    await ev(()=>{const e=document.getElementById('sp_goal');e.value='1:55';e.dispatchEvent(new Event('input',{bubbles:true}));uiFormKeep()});
    is(await ev(()=>{const D=splDraft('run');return[D.km,D.date,D.name,D.days,D.pain,D.size,D.sec]}),[21.1,'2027-03-28','Oslo',[1,3,6],'no','mid','1:55']);
  });
  await t('made: Back from the plan is Sport, one start in the calendar, and the figures are the ones worked out by hand',async()=>{
    await tap('.k-bar .k-btn');is(await nav(),['splan']);is(await ev(()=>calList().filter(x=>x.kind==='race').map(x=>[x.date,x.dist,x.name])),[['2027-03-28',21.1,'Oslo']]);is(await ev(()=>formDraftOf('splan:run')),null);
    is(await text('.spl-hero > b'),'16');is(await ev(()=>[...document.querySelectorAll('.spl-k3 b')].map(b=>b.textContent)),['1:55','≈ 2:01','6 min']);ok(/18 s per km/.test(await text('.spl-k3')),await text('.spl-k3'));
    ok(/^Week 1, base 22 km/.test(await text('.spl-wk .spl-hd')),await text('.spl-wk .spl-hd'));is((await rows()).filter(r=>r[1]==='Long run'),[['Sun','Long run','11 km']]);
    const pct=await ev(()=>[...document.querySelectorAll('.spl-lg.wide b')].map(b=>parseInt(b.textContent)));is(pct.reduce((a,b)=>a+b),100);ok(pct[0]>=80,pct.join());
  });
  await t('a tap on the last bar shows its week with the start in it; the cards above do not move',async()=>{
    const y=()=>ev(()=>document.querySelector('.spl-wk').offsetTop), y0=await y(), b=await (await pg.$('.spl-svg')).boundingBox();
    await pg.touchscreen.tap(b.x+b.width-6,b.y+60);await wait();ok(/^Week 16, taper/.test(await text('.spl-wk .spl-hd')),await text('.spl-wk .spl-hd'));is((await rows()).pop(),['Sun','Start','21.1 km']);is(await y(),y0);
    await run("splMore('run')");await tap('.sheet [onclick*="splanWeeks"]');is(await ev(()=>document.querySelectorAll('.k-row').length),16);await tap('.k-row[onclick="splShow(1)"]');is(await nav(),['splan']);ok(/^Week 2,/.test(await text('.spl-wk .spl-hd')));
  });
  await t('a planned run opens as a calendar entry named by what it is',async()=>{
    await run("NAV=[];splanOpen('run')");await tap('.spl-r[onclick*="calItem"][data-sport], .spl-wk .spl-r[onclick*="p%3A"]');is(await nav(),['splan','calItem']);await tap('.k-back');is(await nav(),['splan']);
    ok(await ev(()=>calList().filter(x=>x.prep).every(x=>/Easy|Tempo|Long|Intervals/.test(calName(x)))),'an entry has no kind in its name');
  });
  await t('other days: Save only after a change; the plan then stands on them',async()=>{
    await run("splGo('splanDays','run')");ok(await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),'Save before a change');
    await tap('.spl-days button:nth-child(5)');ok(!await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),'no Save after it');await tap('[data-save]');
    is(await ev(()=>stpOn('run').days),[1,3,4,6]);is(await nav(),['splan']);
  });
  await t('the list of programs says what each distance asks for beside what the person has',async()=>{
    await show('splanSet dist');/* the usual week is 20.25 km, the marathon asks for 22 */
    const said=await ev(()=>[...document.querySelectorAll('#view [onclick*="splDist("]')].map(e=>e.innerText.replace(/\s+/g,' ')));is(said.length,7,said.join('|'));
    ok(/^Fits you now Half marathon/.test(said[0]),said[0]);ok(/^5 km From 6 km a week Ready/.test(said[1]),said[1]);ok(/^10 km From 8 km a week Ready/.test(said[2]),said[2]);ok(/^Marathon From 22 km a week Now 20.3 km/.test(said[3]),said[3]);ok(/^50 km From 30 km a week Now 20.3 km/.test(said[4]),said[4]);ok(/^161 km From 55 km a week/.test(said[6]),said[6]);
    await tap('#seg-splprog button:nth-of-type(2)');is(await ev(()=>document.querySelectorAll('#view [onclick*="splDist("]').length),0);await ev(()=>viewSet('splan.prog','race'));
  });
  await t('set up: a choice is a draft, Save shows the weeks first, and only its button changes the plan',async()=>{
    const TUNE=S.FILL+';'+S.ZERO+S.RUN+S.WEEK6+S.at('splan',{sc:'run'})+";go('splanTune',{sc:'run'})", idle=()=>ev(()=>document.querySelector('[data-save]').classList.contains('k-idle'));
    await run(TUNE);ok(await idle(),'Save before a change');const was=await ev(()=>JSON.stringify([ST.prep,ST.cal]));
    const seg=(id,n)=>tap('#seg-'+id+' .k-segrow button:nth-of-type('+n+')'), back=()=>tap('.k-back');
    await tap('.k-row[onclick*="splProGo"][onclick*="fast"]');is(await nav(),['splan','splanTune','splanPro']);await seg('splfast',2);await back();ok(!await idle(),'no Save after it');
    await tap('.k-row[onclick*="splProGo"][onclick*="fast"]');await seg('splfast',1);await back();ok(await idle(),'Save with nothing changed');is(await ev(()=>Object.keys(ST.forms||{}).filter(k=>/^splanTune/.test(k))),[]);
    await tap('.k-row[onclick*="splProGo"][onclick*="fast"]');await seg('splfast',2);await back();await tap('.k-row[onclick*="splanWeek"]');
    await tap('.spw-w > div:nth-child(6) button');await tap('.sheet [onclick*="splWeekSet"]');await tap('.spw-w > div:nth-child(6) button');await tap('.sheet [onclick*="\'long\'"]');await back();
    is(await ev(()=>{const c=splTuneNow(stpOn('run')).c;return[c.days,c.longOn,c.fast]}),[[1,3,5,6],5,0]);
    is(await ev(()=>JSON.stringify([ST.prep,ST.cal])),was,'the plan moved before Save');await tap('[data-save]');ok(/Sat: Long run/.test(await text('.sheet')),await text('.sheet'));is(await ev(()=>JSON.stringify([ST.prep,ST.cal])),was);
    await tap('.sheet .k-btn.primary');is(await nav(),['splan']);is(await ev(()=>{const p=stpOn('run');return[p.days,p.longOn,p.fast,p.goal.sec]}),[[1,3,5,6],5,0,6900]);
    ok(await ev(()=>calList().filter(x=>x.prep&&x.date>=today()).every(x=>x.kind==='easy'||x.kind==='long'&&wdOf(x.date)===5)),'the calendar has another plan');
  });
  await t('set up: the goal time taken out alone is kept at once; a wrong one is refused; another date moves the start in the calendar',async()=>{
    const put=(id,v)=>ev(([i,v])=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},[id,v]), open=()=>run("go('splanTune',{sc:'run'})");
    await open();await put('st_goal','155');await tap('[data-save]');is(await nav(),['splan','splanTune']);is(await ev(()=>stpOn('run').goal.sec),6900);
    const weeks=await ev(()=>JSON.stringify(stpOn('run').weeks));await put('st_goal','');await tap('[data-save]');is(await nav(),['splan']);is(await ev(()=>[stpOn('run').goal.sec,JSON.stringify(stpOn('run').weeks)]),[null,weeks]);
    await open();const to=await ev(()=>addDays(stpOn('run').to,14));await put('st_date',to);await tap('[data-save]');await tap('.sheet .k-btn.primary');
    is(await ev(()=>[stpOn('run').to,calList().filter(x=>x.kind==='race').map(x=>x.date),stpAsk(stpOn('run'))]),[to,[to],null]);
  });
  await t('the week by hand: a run dragged to another day goes there; a fast one is not let stand before the long one',async()=>{
    await show('splanWeek');const days=()=>ev(()=>splTuneNow(stpOn('run')).c.days), drag=async(a,b)=>{const p=await ev(([a,b])=>[a,b].map(n=>{const r=document.querySelector('.spw-w > div:nth-child('+n+')').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}),[a+1,b+1]);
      await pg.mouse.move(...p[0]);await pg.mouse.down();await pg.waitForTimeout(650);await pg.mouse.move(p[0][0],(p[0][1]+p[1][1])/2,{steps:5});await pg.mouse.move(p[1][0],p[1][1]+(b>a?12:-12),{steps:5});await pg.mouse.up();await pg.waitForTimeout(400);await wait()};
    is(await days(),[1,3,6]);await drag(3,4);is(await days(),[1,4,6]);await drag(1,5);is(await days(),[1,4,6],'fast work the day before the long one');
  });
  await t('for the experienced: the longest run by its slider and a start on the way go in only with Save, and the start is then in the calendar',async()=>{
    await show('splanTune');await run("ST.forms={};splProGo('run','len')");const slide=(id,v)=>ev(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);
    await slide('spw_long',17);await wait();ok(/^17 km/.test(await text('#spw_long_o')),await text('#spw_long_o'));is(await ev(()=>Math.max(...splTuned(stpOn('run')).weeks.map(w=>Math.max(...w.slots.map(s=>s.km))))),17);
    await run("viewSet('splan.pro','ev')");await tap('[onclick*="splanEvent"][onclick*="race"]');await pg.fill('#se_km','10');await pg.fill('#se_date','2027-01-17');await tap('[data-save]');is(await ev(()=>document.querySelectorAll('.spw-ev .spw-b').length),1);
    is(await ev(()=>calList().filter(x=>x.kind==='race').length),1,'in the calendar before Save');await run("NAV=[{screen:'splan',params:{sc:'run'}},{screen:'splanTune',params:{sc:'run'}}]");await tap('[data-save]');await tap('.sheet .k-btn.primary');
    is(await ev(()=>calList().filter(x=>x.kind==='race').map(x=>[x.date,x.dist]).sort()),[['2027-01-17',10],['2027-02-21',21.1]]);is(await ev(()=>{const p=stpOn('run');return[p.own.longMax,p.own.add]}),[17,[]]);
  });
  await t('two hard ones in a row: the next fast one is offered softer, changes on the button and is not offered again',async()=>{
    await show('splanFeel');ok(/4 × 600 m/.test(await text('.spl-ask'))&&/3 × 600 m/.test(await text('.spl-ask')),await text('.spl-ask'));const was=await ev(()=>JSON.stringify(stpOn('run').weeks));
    await tap('[onclick*="splFeel"][onclick*="\'ok\'"]');is(await text('.spl-ask'),null);await tap('[onclick*="splFeel"][onclick*="\'hard\'"]');is(await ev(()=>JSON.stringify(stpOn('run').weeks)),was);
    await tap('.k-bar .primary');is(await ev(()=>[].concat(...stpOn('run').weeks.map(w=>w.slots)).filter(s=>s.soft).length),1);await run(S.FELT.replace(/^[\s\S]*TAB=/,"{const l=calList().filter(x=>x.feel);TAB="));is(await text('.spl-ask'),null);
  });
  await t('two lighter weeks: the plan says so, shows before and after, and changes only on the button',async()=>{
    await show('splan asks');ok(/too long/.test(await text('.spl-ask')),await text('.spl-ask'));const was=await ev(()=>JSON.stringify(ST.prep));
    await tap('.spl-ask .k-btn');ok(/Week 3/.test(await text('.sheet'))&&/→/.test(await text('.sheet')),await text('.sheet'));is(await ev(()=>JSON.stringify(ST.prep)),was);
    await tap('.sheet .k-btn.primary');ok(await ev(()=>ST.prep&&stpOn('run').rev>0));is(await text('.spl-ask'),null);
  });
  await t('stopping asks first; then the workouts ahead are gone and the start stays',async()=>{
    await show('splan');await run("splStop('run')");ok(await ev(()=>!!stpOn('run')));await tap('.sheet .btn.danger');is(await ev(()=>[!!stpOn('run'),calList().filter(x=>x.prep).length,calList().filter(x=>x.kind==='race').length]),[false,0,1]);
  });
  await t('no workouts: it says so and the plan can still be made; a sore knee, pain now: a plain reason, no button that makes a plan',async()=>{
    await show('splan few');ok(/few workouts to count from/.test(await text('#view')),await text('#view'));ok(/Make a plan/.test(await text('.k-bar')),'no way on (Ivan, 30 Dec)');
    await run(S.FILL+';'+S.ZERO+"ST.profile.inj=[{area:'knee',at:1}];NAV=[{screen:'splan',params:{sc:'run'}}]");ok(/Knee/i.test(await text('.spl-ask')),await text('.spl-ask'));is(await text('.k-bar'),null);
    await run("ST.profile.inj=[]");await show('splanSet pain');is(await text('.k-bar'),null);ok(/no plan yet/.test(await text('.spl-ask')));
    await run(S.SPS_UNDO);
  });
  await t('nothing threw',async()=>is(errs,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e));process.exit(1)});
