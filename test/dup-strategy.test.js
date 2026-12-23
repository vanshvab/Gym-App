/* OVERHUMAN — Strategy offered the week's analysis and the goal twice

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». The programme's card ended in «Week analysis»
   and «Change goal» while the analysis is the card at the top of the same screen and the goal its tile. One way in
   each now, in all three states of the card: nothing measured yet, targets with no programme started, a programme
   that runs. What is the card's own stays: make a programme, or start it over (asked first).

   The owner's real week of food (food-week-ivan.json). Boots through test/probe.js. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','food-week-ivan.json'),'utf8'));
const GOALS="ST.food.goals="+JSON.stringify(FOOD.goals)+";";

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T12:00:00+01:00',page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  /* the ways in, wherever on the page they stand, and the buttons left in the programme's card */
  const ways=js=>pg.evaluate(js=>{if(SHEET)closeSheet();eval(js);viewSet('food.scope','strategy');TAB='food';NAV=[];render();
    const v=document.querySelector('#view'),n=s=>v.querySelectorAll('[onclick="'+s+'"]').length;
    return{week:n('weekAnOpen()'),goal:n('phaseSheet()'),start:n('wizStart()'),over:n('wizRestartAsk()'),started:!!curPhase().start,kcal:ST.food.goals.kcal>0}},js);
  await t('nothing measured yet: one way to the week, one to the goal',async()=>{
    is(await ways("ST.food.goals={kcal:0,p:0,f:0,c:0}"),{week:1,goal:1,start:0,over:0,started:false,kcal:false});
  });
  await t('targets and no programme started: the same two, and making a programme',async()=>{
    is(await ways(GOALS),{week:1,goal:1,start:1,over:0,started:false,kcal:true});
  });
  await t('a programme that runs: the same two, and starting it over',async()=>{
    is(await ways(GOALS+"ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)})"),{week:1,goal:1,start:0,over:1,started:true,kcal:true});
  });
  await t('each of them leads where it says; starting over asks first',async()=>{
    const go=s=>pg.evaluate(s=>{NAV=[];render();document.querySelector('#view [onclick="'+s+'"]').click();
      const r=[NAV.map(x=>x.screen).join('>'),!!SHEET];if(SHEET)closeSheet();return r},s);
    is(await go('weekAnOpen()'),['weekAn',false]);is(await go('phaseSheet()'),['phase',false]);is(await go('wizRestartAsk()'),['',true]);
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
