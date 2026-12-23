/* OVERHUMAN — Analytics · Gym drew the last twelve weeks twice

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». Under Trend («Динаміка») stood a second card,
   «12 weeks», with three of Trend's five metrics (time, volume, sets) over the same twelve weeks. Trend stays.

   What the second card said has to be readable in Trend: each of the twelve weeks' time, volume and sets, and this
   week's own figure (its headline). Checked on the real Hevy export; the expected figures are added up here, set by
   set, from the log, never taken from the screen's own functions. The clock stands on the evening of its last
   workout, Wednesday 6 May, so "this week" (from Monday 4 May) has something in it.

   Boots through test/probe.js. */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');

(async()=>{
  const P=await boot({lang:'uk',seed:'none',clock:'2026-05-06T20:00:00+02:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const n=await pg.evaluate(csv=>{importCommit([importInspect('workouts.csv',csv)],{});
    viewSet('stats.scope','gym');viewSet('prog.period','12w');TAB='prog';NAV=[];save();render();return ST.sessions.length},CSV);
  must(n===9,'the real export brought only '+n+' sessions');

  await t('one card of the last twelve weeks, not two',async()=>{
    const r=await pg.evaluate(()=>({trend:document.querySelectorAll('#progtrend').length,
      charts:[...document.querySelectorAll('#view svg.chart')].filter(e=>!e.closest('#progtrend,#progvol,#progex')).length,
      caps:[...document.querySelectorAll('#view .card')].filter(c=>!c.closest('#progtrend')&&/^(12 тижнів|12 weeks)$/m.test(c.innerText)).length}));
    is(r,{trend:1,charts:0,caps:0});
  });

  /* by hand: working sets with reps (the export's timed «Warm Up» block is minutes, not a set) and the minutes of
     each session, by week from Monday */
  const LOG=await pg.evaluate(()=>ST.sessions.map(s=>({date:s.date,min:s.durationMin||0,sets:[].concat.apply([],s.entries.map(e=>e.sets.map(x=>({w:x.w,reps:x.reps,done:x.done,warm:x.warm}))))})));
  const day=(d,k)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+k);return x.toISOString().slice(0,10)};
  const weeks=[];for(let i=11;i>=0;i--){const a=day('2026-05-04',-7*i),b=day(a,7),ss=LOG.filter(s=>s.date>=a&&s.date<b);
    weeks.push({dur:ss.reduce((x,s)=>x+s.min,0),sets:ss.reduce((x,s)=>x+s.sets.filter(e=>e.done&&!e.warm&&e.reps>0).length,0)})}

  await t('Trend holds every week of the card that went: time, sets, and a volume on every trained week',async()=>{
    const got=await pg.evaluate(()=>trdData('12w').cols.map(r=>({dur:r.dur,sets:r.sets,vol:r.vol})));
    is(got.map(r=>r.dur),weeks.map(w=>w.dur),'minutes');is(got.map(r=>r.sets),weeks.map(w=>w.sets),'sets');
    is(got.map(r=>r.vol>0),weeks.map(w=>w.sets>0),'volume');
  });
  await t('this week\'s figure is one tap away: the last column reads itself out',async()=>{
    const w=weeks[11];must(w.sets>0&&w.dur>0,'nothing was logged this week, so nothing is measured');
    const read=async m=>pg.evaluate(m=>{trdMetric(m);const s=document.querySelector('#progtrend .tndchart');
      s.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));return document.querySelector('#progtrend .tndbig b').textContent},m);
    is(await read('sets'),String(w.sets),'sets');
    is(await read('dur'),w.dur<60?String(w.dur):Math.floor(w.dur/60)+':'+String(w.dur%60).padStart(2,'0'),'time');
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
