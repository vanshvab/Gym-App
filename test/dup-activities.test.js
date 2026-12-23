/* OVERHUMAN — Activities repeated three blocks of other screens

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». Analytics · Overall → «All activities» opened a
   page that drew Recovery (Health's), This week and Triathlon (both on the very page it was opened from) before it
   got to the history. docs/redesign/ia.md 3.3 had moved the three already. Now it is the log alone: «+», the last
   five and the whole history; each of the three stays on its one screen.

   Six activities typed in through the app's own addAct, eight nights of the Garmin fixture through the real importer.
   Boots through test/probe.js. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const NIGHTS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','garmin-format','week-bad-night.json'),'utf8'));

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  await pg.evaluate(g=>{ST.daily=garminDays(g);ST.activities=[];
    [['swim',1.1,25],['run',5.2,30],['bike',23.7,70],['run',8.3,47],['swim',1.4,42],['walk',4,50]].forEach((x,i)=>addAct({type:x[0],dist:x[1],dur:x[2],date:addDays(today(),-2*i)}));save()},NIGHTS);
  /* where each block is drawn: recovery by its period switch, the week by its own markup, triathlon by its icons */
  const seen=go=>pg.evaluate(go=>{if(SHEET)closeSheet();eval(go);render();const v=document.querySelector('#view'),wk=document.createElement('div');wk.innerHTML=tr(actWeekCard());
    return{rec:v.querySelectorAll('.recseg').length,week:[...v.querySelectorAll('.card')].filter(c=>c.outerHTML===wk.querySelector('.card').outerHTML).length,tri:v.querySelectorAll('.triic').length,
      nav:NAV.map(x=>x.screen)}},go);

  await t('All activities is the history alone: no recovery, no week, no triathlon on it',async()=>{
    is(await seen("TAB='prog';viewSet('stats.scope','all');NAV=[{screen:'acts',params:{}}]"),{rec:0,week:0,tri:0,nav:['acts']});
  });
  await t('each of the three is still on its one screen: Recovery on Health, the week and triathlon on Overall',async()=>{
    is(await seen("TAB='health';NAV=[]"),{rec:1,week:0,tri:0,nav:[]},'Health');
    is(await seen("TAB='prog';NAV=[]"),{rec:0,week:1,tri:3,nav:[]},'Overall');
  });
  await t('its own controls stay: «+», an activity opens, the whole history opens',async()=>{
    await seen("TAB='prog';NAV=[{screen:'acts',params:{}}]");
    const tap=s=>pg.evaluate(s=>{document.querySelector(s).click();const e=document.querySelector('#scrim .sheet'),r={rows:e?e.querySelectorAll('.actrow').length:-1,form:!!(e&&e.querySelector('#a_dur'))};closeSheet();return r},s);
    is(await pg.evaluate(()=>document.querySelectorAll('#view .actrow').length),5,'the last five');
    is(await tap('#view [onclick="actAllSheet()"]'),{rows:6,form:false},'the whole history');
    is(await tap('#view [onclick="actSheet()"]'),{rows:0,form:true},'the + form');
    is(await pg.evaluate(()=>{document.querySelector('#view .actrow').click();const n=NAV.map(x=>x.screen);back();return n}),['acts','act'],'one activity');
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
