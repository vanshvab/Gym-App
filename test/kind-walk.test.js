/* Every bike, run and swim kind with a workout planned for today: from the plan's own card in Sport, by real taps, to the saved
   activity and the plan ticked (Ivan, 28 Dec: «Чому воно не працює?», «має працювати на всьому, на чому воно гіпотетично може
   працювати»). The workout holds each sort of step there is: by time, by distance and until the tap. The ready workouts on every
   kind are test/step-play-walk.test.js.

     node test/kind-walk.test.js        SHOTS=<folder> keeps a picture of every kind; PLT_LANG, PLT_THEME                    */
const {boot}=require('./probe.js'), SEED=require('./start-plan-seed.js');
let pass=0,fail=0; const SHOTS=process.env.SHOTS||'', LANG=process.env.PLT_LANG||'uk', THEME=process.env.PLT_THEME||'dark';
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,3).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
const KINDS={bike:['bike','trainer','airbike','ride'],run:['treadmill','run','trail'],swim:['pool','openwater']}, LEN={bike:5000,run:1000,swim:200};
(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{viewport:{width:390,height:844},deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true,colorScheme:THEME,serviceWorkers:'block'}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, E=(f,a)=>p.evaluate(f,a), tap=s=>p.click('#view '+s), go=async s=>{await p.clock.fastForward(s*1000);await p.clock.runFor(600)};
  const step=()=>E(()=>document.querySelector('#view .plr').dataset.i);
  await t('the kinds are the ones walked here',async()=>eq(await E(()=>['bike','run','swim'].map(s=>cardioOf(s).map(c=>c.k))),Object.values(KINDS)));
  for(const sc of Object.keys(KINDS))for(const k of KINDS[sc])await t(sc+' · '+k,async()=>{
    const next=sc==='swim'?'#sw_done':'#pl_go', km=LEN[sc]*2/1000;
    await E(([sc,m])=>{closeSheet();ST.cal={};ST.draft=null;ST.activities=[];ST.settings.sportRun='';const s=(k,t,v)=>({k:k,dur:{t:t,v:v},tgt:null});
      calPut({date:today()},{sport:sc,name:'',steps:stwIds([s('warm','time',300),{k:'rep',n:2,steps:[s('work','dist',m),s('rest','time',60)]},s('cool','lap')])});viewSet('sport.scope',sc);NAV=[];setTab('train');render()},[sc,LEN[sc]]);
    await p.click('#cd_entry'); await tap('#cd_kind'); await p.clock.runFor(600); await p.click('#scrim .cd-tile[data-k="'+k+'"]'); await p.clock.runFor(400);   /* the kinds slide in a popup now (Ivan, 29 Dec) */ await tap('#cd_start');
    eq([await E(()=>smoRun().c.k),await step()],[k,'0'],'it did not start'); await go(290); eq(await step(),'0'); await go(11); eq(await step(),'1','the time step did not move on');
    await go(400); eq(await step(),'1','a distance waits for the tap'); if(SHOTS){await p.waitForTimeout(700);await p.screenshot({path:SHOTS+'/k-'+k+'-'+LANG+'-'+THEME+'-390.png'})}
    await tap(next); eq(await step(),'2','the rest'); await go(61); eq(await step(),'3'); await go(380); await tap(next); await go(61); eq(await step(),'5','until the tap'); await go(120); await tap(next);
    eq(await E(()=>plrNow().pos.end),true,'the end'); await tap('#sr_stop'); await p.clock.runFor(300);
    if(sc==='swim')eq(await p.inputValue('#sr_dist'),'400','the metres of the plan are there'); else if(await p.$('#view #sr_dist'))await p.fill('#sr_dist',String(km));
    await tap('#sr_save'); await p.clock.runFor(300);
    const a=await E(()=>{const x=calList()[0],a=acts()[0];return{n:acts().length,k:a.mach,km:a.dist||0,min:a.dur,st:calStatus(x),same:calLink(today()).by[x.id].fact.id===a.id,run:smoRun()}});
    eq([a.n,a.k,a.km,a.st,a.same,a.run],[1,k,k==='airbike'&&!a.km?0:km,'done',true,null],'the result'); if(Math.abs(a.min-(300+400+60+380+60+120)/60)>.4)throw new Error('it lasted '+a.min+' min');
    await E(()=>{NAV=[];go('act',{id:acts()[0].id})}); if(!await p.$('#view .k-screen'))throw new Error('its page does not open');
  });
  for(const [id,sc,k] of [['nd-sport-run-day','run','run'],['nd-sport-bike-day','bike','ride'],['nd-sport-swim-day','swim','pool']])await t('a program: '+sc+', from its Today card to the result, a tap for each distance and nothing for a time',async()=>{
    await E(([go,sc])=>{closeSheet();ST.cal={};ST.draft=null;ST.activities=[];ST.settings.sportRun='';ST.prep=null;(0,eval)(go);viewSet(sc+'.place','');render()},[SEED.SCREENS.find(x=>x.id===id).go,sc]);
    const n0=await E(()=>acts().length); await p.click('#spdcard #spdstart'); if(await p.$('#view #cd_start'))await tap('#cd_start'); const run=await E(()=>smoRun()&&[smoRun().c.k,smoRun().c.plan]); eq([run&&run[0],!!(run&&run[1])],[k,true],'it did not start as planned');
    const want=await E(()=>plrNow().flat.length); let taps=0, i=0; for(;i<200;i++){const o=await E(()=>{const o=plrNow();return{end:o.pos.end,i:o.pos.i,d:o.pos.end?null:o.flat[o.pos.i].s.dur}}); if(o.end)break;
      if(o.d.t==='time'){await go(o.d.v+1);eq(await E(()=>plrNow().pos.end||plrNow().pos.i),i+1===want?true:o.i+1,'a time step moves alone')}else{await go(Math.round(o.d.v*{swim:1.2,run:.36,bike:.12}[sc]));await tap(sc==='swim'?'#sw_done':'#pl_go');taps++}}
    eq(i,want,'steps walked'); if(sc==='swim'&&taps<5)throw new Error('only '+taps+' taps'); await tap('#sr_stop'); await p.clock.runFor(300); if(sc!=='swim'&&await p.$('#view #sr_dist'))await p.fill('#sr_dist',String(await E(id=>calPlan(calGet(id)).dist||9,run[1])));
    await tap('#sr_save'); await p.clock.runFor(300); eq(await E(([n,id])=>{const x=calGet(id);return[acts().length-n,calStatus(x),smoRun()]},[n0,run[1]]),[1,'done',null]);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
