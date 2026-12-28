/* OVERHUMAN — the assisted machine reads minus, bodyweight 0, added weight plus

   Ivan, 15 Dec: «В гравітрона там мінусові данні -5 чи 13 кг це треба вказувати»,
   «Підтягування йде також або з власною вагою, або з додатковою або в гравітроні», then
   «Роби як вважаю за потрібним … буде професійно». What he saw: Assisted Pull Up's real best
   read "16 kg × 10", the same figure as a 16 kg belt, and its estimate "~0 kg".

   Worked by hand from test/fixtures/made/hevy-full.csv (bodyweight from
   hevy-measures.csv), the clock at 25 Apr 2026:
     Assisted Pull Up: the least help is 16 kg, 10 reps, first on 8 May 2025 → −16 kg × 10.
       Estimate (Epley, S15; ≤ 10 reps, S16) from 16 × 10 on 22 May 2025, bodyweight 76.8:
       (76.8 − 16) × (1 + 10/30) − 76.8 = 60.8 × 4/3 − 76.8 = 81.07 − 76.8 = +4.3 kg.
       19 Jun 2025 (16 × 9, 16 × 8, 22.5 × 8), bodyweight 78.9: (78.9 − 16) × 39/30 − 78.9 = 81.77 − 78.9
       = +2.9 — the chart point, on the same scale as the tile (not 81.8).
     Weighted Pull Up: best 12.5 kg × 9 (14 Apr 2026) → +12.5 kg × 9; estimate from the same set,
       bodyweight 78.6: 91.1 × 39/30 − 78.6 = 118.43 − 78.6 = +39.8 kg.
     All pull-ups (the two trained): the best set is +12.5 × 9 (weighted); the estimate +39.8.
     A summary with 13.5 kg × 9 of help, 1 in reserve (9 + 1 = 10 reps, inside S16), today
       (weigh-in of 25 Apr 2026, 78.8): (78.8 − 13.5) × (1 + 10/30) − 78.8 = 65.3 × 4/3 − 78.8
       = 87.07 − 78.8 = +8.3 kg. Less help than 16, so it is the new real best.
   Display only: the set keeps the 16 Hevy logged.

     node test/assisted-signed.test.js                                                        */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
const MS=fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const M='−', AP='s_assisted_pull_up', WP='s_weighted_pull_up';

(async()=>{
  const a=await boot({lang:'en',clock:'2026-04-25T12:00:00'});
  if(!a){console.log('SKIP no playwright');process.exit(1)}
  await a.page.evaluate(o=>{hevyImport(o.csv);measureImport(o.ms);save();render()},{csv:CSV,ms:MS});

  await t('precondition: the assisted sets are stored as Hevy logged them, the help positive',async()=>{
    ok(await a.value("ST.sessions.some(s=>s.date==='2025-05-08'&&s.entries.some(e=>e.exId==='"+AP+"'&&e.sets.some(x=>x.w===16&&x.reps===10)))"),'16 × 10 on 8 May 2025');
    ok(await a.value("bwOn('2025-05-22')")===76.8&&await a.value("bwOn('2026-04-14')")===78.6,'bodyweight');
  });

  await t('Assisted Pull Up page: the real best reads −16 kg × 10, not 16',async()=>{
    await a.screen("NAV=[];go('ex',{id:'"+AP+"'})",'.exbest');
    const real=await a.textOf('.exbest [data-k="real"]');
    ok(real.indexOf(M+'16')>=0,'real: '+real);
  });
  /* last done 19 Jun 2025: on 25 Apr 2026 nothing is "now" (estimate-now-recent.test.js); the +4.3 is the best single */
  await t('Assisted Pull Up page: the best estimated single reads +4.3 kg, from −16 kg × 10, not ~0 kg; now says when it was last done',async()=>{
    const b1=await a.textOf('.exbest [data-k="best1"]'), est=await a.textOf('.exbest [data-k="est"]');
    ok(b1.indexOf('+4.3 kg')>=0&&b1.indexOf('from '+M+'16 kg × 10')>=0,'best1: '+b1);
    ok(!/~0/.test(b1),'best1: '+b1);
    ok(/No sets in the last 6 weeks\. Last done 19 Jun 2025/.test(est),'est: '+est);
  });
  await t('Assisted Pull Up page: the rep records and the best set are minus too',async()=>{
    ok((await a.textOf('.exrep[data-n="10"]')).indexOf(M+'16')>=0,'10 reps');
    ok(await a.value("[...document.querySelectorAll('.exrecs:not(.exbest) .exrec')].some(e=>e.textContent.indexOf('\\u221216')>=0)"),'best set');
  });
  await t('Assisted Pull Up page: the chart and its number are the estimate above bodyweight, +2.9 on 19 Jun 2025',async()=>{
    const p=await a.value("exTrend('"+AP+"',400).filter(r=>r.date==='2025-06-19').map(r=>r.e1c)[0]");
    ok(p===2.9,'point '+p);
    await a.page.evaluate(()=>{exSet('m','e1rm');exSet('p','session')});
    ok(/on top of bodyweight/.test(await a.textOf('.exprog')),'label');
    ok((await a.textOf('.exprog .exhv')).indexOf('+2.9')>=0,'hero '+await a.textOf('.exprog .exhv'));
    ok((await a.textOf('.extab')).indexOf(M+'16')>=0,'table max');
  });
  await t('the (i) beside the estimate says what +, 0 and − mean',async()=>{
    await a.page.evaluate(()=>document.querySelector('.exbest [data-k="est"] .k-info').click());
    await a.page.waitForTimeout(300);
    const s=await a.textOf('#scrim');
    ok(s.indexOf('+11 kg')>=0&&s.indexOf(M+'5 kg')>=0&&/0: exactly your bodyweight/.test(s),'sheet: '+s);
    await a.page.evaluate(()=>closeSheet());await a.page.waitForTimeout(300);
  });
  await t('Weighted Pull Up page: the tiles carry a plus — +12.5 kg × 9, +39.8 kg',async()=>{
    await a.screen("NAV=[];go('ex',{id:'"+WP+"'})",'.exbest');
    const real=await a.textOf('.exbest [data-k="real"]'), est=await a.textOf('.exbest [data-k="est"]');
    ok(real.indexOf('+12.5')>=0,'real: '+real); ok(est.indexOf('+39.8 kg')>=0,'est: '+est);
  });
  await t('All pull-ups: one card joins the assisted and the weighted — best +12.5 × 9 weighted, estimate +39.8',async()=>{
    const c=await a.textOf('.exfam[data-fam="pullup"]');
    ok(c.indexOf('+12.5')>=0&&/weighted/.test(c)&&c.indexOf('+39.8 kg')>=0,'card: '+c);
    ok(/All pull-ups/.test(await a.value("document.querySelector('.exfam').previousElementSibling.textContent")),'title');
    ok(await a.value("document.querySelectorAll('.exfam svg circle').length")>=2,'chart points');
  });
  await t('Analytics and the summary read one line: Best −16 kg × 10 · estimate +4.3 kg',async()=>{
    /* as Analytics asks for a lift not done lately: as of its last session */
    const l=await a.value("liftLine(liftBests('"+AP+"','2025-06-19'))");
    ok(l==='Best '+M+'16 kg × 10 · estimate +4.3 kg','line '+l);
  });
  await t('the session summary: −13.5 kg × 9 said once, estimate +8.3 kg',async()=>{
    ok(await a.value("bwOn('2026-04-25')")===78.8,'bodyweight today');
    await a.page.evaluate(()=>{ST.draft={id:'q_as',date:'2026-04-25',start:Date.now()-3600e3,dayName:'',entries:[
      {exId:'s_assisted_pull_up',sets:[{w:13.5,reps:9,done:true,rir:1}]}]};NAV=[{screen:'finish',params:{}}];render()});
    await a.page.waitForTimeout(200);
    const r=await a.textOf('.finstr [data-ex="'+AP+'"]');
    ok(r.indexOf('Best '+M+'13.5 kg × 9 · estimate +8.3 kg')>=0,'row: '+r);
    ok(!/Heaviest set yet/.test(r),'said twice: '+r);
  });
  await t('the logger\'s record toast: −13.5 kg × 10',async()=>{
    await a.page.evaluate(()=>{ST.draft={id:'q_t',date:'2026-04-25',start:Date.now()-600e3,entries:[{exId:'s_assisted_pull_up',rest:0,sets:[{w:13.5,reps:10,rir:1}]}]};
      NAV=[{screen:'train',params:{}}];render();doneSet(0,0)});
    await a.page.waitForTimeout(500);
    const s=await a.textOf('#island');
    ok(s.indexOf(M+'13.5 kg × 10')>=0,'toast: '+s);
    ok(await a.value("ST.draft.entries[0].sets[0].w")===13.5,'stored as logged');
  });
  await a.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
