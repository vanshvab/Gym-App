/* OVERHUMAN — a phase planned to start on a later day (Food → Strategy → Phase → When).

   What Ivan saw (13 Dec, iPhone): the start date of a phase could not be set
   after today, so a phase that should begin next Monday could not be planned;
   the start sat in a half column with a three-wheel date picker that offered
   years back to 2024.

   Real data: Ivan's weigh-ins (fixtures/real/hevy-bodyweight-anon.json) and his
   phase at the time, a cut from 3 Dec (fixtures/real/tape-ivan.json). The page's
   clock is Sunday 13 Dec 2026, 18:04 in Oslo — the moment of the report.

   Expected values are worked out by hand here, not read off the code:
     next Monday after Sun 13 Dec            2026-12-14
     13 Dec − 8 weeks (56 days)              2026-10-18
     13 Dec + 12 weeks (84 days)             2027-03-07  (18 days of Dec, 31 Jan, 28 Feb, 7 Mar = 84)
     a maintenance target, with no measured expenditure yet, is the starting
     estimate: Mifflin–St Jeor, 10·kg + 6.25·cm − 5·age − 78 (sex not given),
     with the app's stated defaults 171 cm and 30 years, × 1.55, rounded to ten.

     node test/phase-plan.test.js                                              */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');

const BW=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8');
const TAPE=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','tape-ivan.json'),'utf8'));
const NOW='2026-12-13T18:04:00+01:00', MON='2026-12-14T07:00:00+01:00';
const SEED='ST.settings.newDesign=true;'+
  '(function(){const b=JSON.parse('+JSON.stringify(BW)+');b.weighins.forEach(function(r){ST.profile.bw.push({date:addDays(today(),-r.daysAgo),kg:r.kg})})})();'+
  'ST.profile.goal="cut";startPhase({kind:"cut",preset:"rec",weeks:12,start:'+JSON.stringify(TAPE.phase.start)+'});';

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* The independent maintenance figure for a trend weight w (see the header). */
const mifflinMaint=w=>Math.round((10*w+6.25*171-5*30-78)*1.55/10)*10;

async function tapPlanMaintFromMonday(p){
  await p.page.evaluate("TAB='food';NAV=[];phaseSheet()");
  await p.page.waitForTimeout(200);
  await p.page.evaluate("phaseKind('maintain')");
  await p.page.waitForTimeout(150);
  /* Monday 14 Dec on the wheels: tap the Start row, turn the day wheel one step on, Done */
  await p.page.click('#dtb_ph_s');
  await p.page.waitForTimeout(150);
  /* Done is tapped once the wheel rests on the 14th, as a person does, not 0 ms after it was pushed: a wheel that slid
     back to the 13th is today, and Save then asks about another goal instead of planning (27 Dec, seen once on CI) */
  await p.page.waitForFunction("(function(){const w=document.getElementById('dtd_ph_s');if(Math.round(w.scrollTop/WH_ROW)!==13)w.scrollTop=13*WH_ROW;return document.getElementById('ph_s').value==='2026-12-14'})()",null,{polling:200,timeout:10000});
  await p.page.click('#dtw_ph_s .btn');
  await p.page.waitForTimeout(150);
  await p.page.click('button[onclick="phaseSave()"]');
  await p.page.waitForTimeout(200);
}

(async function(){
  for(const lang of ['en','uk']){
    const p=await boot({lang,seed:'none',clock:NOW,page:{timezoneId:'Europe/Oslo',viewport:{width:390,height:844}},state:SEED});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}

    const r=await p.value("({r:phaseStartRange('cut'),mon:addDays(today(),((8-new Date(today()+'T00:00:00').getDay())%7)||7),today:today()})");
    t(lang+': the start may be planned up to 12 weeks ahead and corrected up to 8 weeks back',()=>{
      is(r.today,'2026-12-13','the page clock');
      is(r.r.min,'2026-10-18','earliest start');
      is(r.r.max,'2027-03-07','latest start');
      is(r.mon,'2026-12-14','next Monday after Sunday 13 Dec');
    });

    const before=await p.value("JSON.parse(JSON.stringify(ST.food.goals))");
    await p.screen("TAB='food';NAV=[];phaseSheet()",'#ph_dur');
    const ui=await p.value("({half:!!document.querySelector('#ph_dur').closest('.row'),wheelsShut:document.getElementById('dtw_ph_s').hidden,"+
      "end:!!document.querySelector('.k-list .k-row:last-child .k-value')})");
    t(lang+': one card of rows — duration, start, end — no half columns, the wheels shut until Start is tapped',()=>{
      ok(!ui.half,'the duration still sits in a half-column row'); ok(ui.wheelsShut,'the wheels are open before a tap');
      ok(ui.end,'the computed end is not shown');
    });
    await p.page.click('#dtb_ph_s'); await p.page.waitForTimeout(200);
    const wh=await p.value("(function(){const card=document.querySelector('#ph_dur').closest('.k-list').getBoundingClientRect();"+
      "const cols=[].map.call(document.querySelectorAll('#dtw_ph_s .whcol'),c=>c.getBoundingClientRect());"+
      "return{years:[].map.call(document.querySelectorAll('#dty_ph_s .whit'),x=>x.textContent),"+
      "inside:cols.every(r=>r.left>=card.left-0.5&&r.right<=card.right+0.5),vw:innerWidth,"+
      "wide:document.getElementById('dtw_ph_s').getBoundingClientRect().width/card.width}})()");
    t(lang+': the wheels open across the whole card, inside it, with only the years that can be picked',()=>{
      is(wh.years,['2026','2027'],'years'); ok(wh.inside,'a wheel sticks out of the card');
      ok(wh.wide>0.85,'the wheels sit in a part of the card: '+wh.wide);
    });
    /* Into the future, to the edge: 8 Mar 2027 is walked back to 7 Mar, the last day allowed. */
    const edge=await p.value("(function(){const at=(id,i)=>document.getElementById(id).scrollTop=i*WH_ROW;at('dty_ph_s',1);at('dtm_ph_s',2);at('dtd_ph_s',7);return dtSync('ph_s')})()");
    t(lang+': the wheels go 12 weeks into the future and stop there',()=>is(edge,'2027-03-07'));
    await p.page.evaluate("dtDone('ph_s');NAV=[];render()");

    await tapPlanMaintFromMonday(p);
    const planned=await p.value("({kind:ST.food.phase.kind,start:ST.food.phase.start,next:ST.food.phase.next,goals:ST.food.goals,at:ST.food.phase.at,"+
      "card:(function(){TAB='food';NAV=[];render();const e=document.querySelector('.phnext');return e?e.textContent:''})()})");
    t(lang+': a start next Monday is a plan — the running cut and its targets stay',()=>{
      is(planned.kind,'cut','the running phase changed before its day');
      is(planned.start,TAPE.phase.start,'the running phase start moved');
      ok(planned.next&&planned.next.kind==='maintain'&&planned.next.start==='2026-12-14','no plan was written: '+JSON.stringify(planned.next));
      ok(planned.next.at>0&&planned.at===planned.next.at,'the plan is not stamped as a decision');
      is(planned.goals,before,'the targets moved before the phase began');
    });
    t(lang+': the phase card says what comes next and when',()=>{
      ok(/14/.test(planned.card)&&/(in 1 day|через 1 день)/.test(planned.card),'card line: '+planned.card);
    });

    /* Out of the allowed range: refused, nothing written. */
    const refused=await p.value("(function(){const was=JSON.stringify(ST.food.phase);"+
      "const a=planPhase({kind:'bulk',preset:'rec',start:addDays(today(),85)});"+
      "const b=planPhase({kind:'bulk',preset:'rec',start:today()});"+
      "const c=planPhase({kind:'bulk',preset:'rec',start:addDays(today(),-1)});"+
      "PH={kind:'bulk',was:'cut',preset:'rec',weeks:12,start:addDays(today(),-57),bf:'',meals:4};phaseSave();"+
      "return{a,b,c,same:JSON.stringify(ST.food.phase)===was}})()");
    t(lang+': a start beyond 12 weeks, or more than 8 weeks back, is refused and nothing is written',()=>{
      is(refused.a,null,'85 days ahead was planned');
      is(refused.b,null,'today is a start, not a plan');
      is(refused.c,null,'yesterday is a start, not a plan');
      ok(refused.same,'a refused choice still changed the phase');
    });

    /* Reload the same day: the plan is still there and has not begun. */
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    const kept=await p.value("({kind:ST.food.phase.kind,next:ST.food.phase.next&&ST.food.phase.next.start,goals:ST.food.goals})");
    t(lang+': the plan survives a reload, and the day before it the old targets still hold',()=>{
      is(kept.kind,'cut'); is(kept.next,'2026-12-14'); is(kept.goals,before);
    });

    /* Monday: the app opens and the plan has become the phase by itself. */
    const nextId=planned.next.id;
    await p.page.clock.setFixedTime(new Date(MON));
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    const began=await p.value("({today:today(),ph:ST.food.phase,old:ST.food.phases[0],goals:ST.food.goals,goal:ST.profile.goal,"+
      "w:trendAt(trendSeries(30),today()),plan:ST.food.plan})");
    t(lang+': on Monday the planned maintenance begins by itself, from the planned day',()=>{
      is(began.today,'2026-12-14');
      is(began.ph.kind,'maintain'); is(began.ph.start,'2026-12-14'); is(began.ph.id,nextId,'the phase is not the plan that was made');
      ok(!began.ph.next,'the plan is still waiting');
      is(began.goal,'maintain','the goal did not follow the phase');
      is(began.old&&began.old.kind,'cut','the cut was not archived'); is(began.old.end,'2026-12-14');
    });
    t(lang+': and its targets are maintenance, computed for that day',()=>{
      ok(!(began.plan&&began.plan.tdee>0),'this check assumes no measured expenditure');
      is(began.goals.kcal,mifflinMaint(began.w),'maintenance kcal at '+began.w+' kg');
    });
    const again=await p.value("phaseDue()");
    t(lang+': a planned phase begins once — opening the app again changes nothing',()=>is(again,false));
    await p.close();
  }

  /* The app left open in the background over the night: coming back to the
     screen is enough, no restart. */
  {
    const p=await boot({lang:'en',seed:'none',clock:NOW,page:{timezoneId:'Europe/Oslo'},state:SEED+
      'planPhase({kind:"maintain",preset:"hold",start:addDays(today(),((8-new Date(today()+"T00:00:00").getDay())%7)||7)});'});
    await p.page.clock.setFixedTime(new Date(MON));
    await p.page.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
    await p.page.waitForTimeout(300);
    const v=await p.value("({kind:ST.food.phase.kind,start:ST.food.phase.start,saved:JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/state|st/i.test(k))||'null'))})");
    t('back on the screen on the planned day, the phase begins without a restart',()=>{
      is(v.kind,'maintain'); is(v.start,'2026-12-14');
    });
    /* Starting a phase today answers the plan: it is cleared as a value. */
    const p2=await p.value("(function(){planPhase({kind:'bulk',preset:'rec',start:addDays(today(),7)});startPhase({kind:'maintain',preset:'hold',start:today()});return ST.food.phase.next})()");
    t('starting now clears a plan as a value (null), so the clearing travels',()=>is(p2,null));
    t('no page errors',()=>ok(p.clean(),p.errors.join(' ; ')));
    await p.close();
  }

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
