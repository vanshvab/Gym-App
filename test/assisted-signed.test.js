/* OVERHUMAN — the assisted machine reads minus, bodyweight 0, added weight plus

   Ivan, 15 Dec: «В гравітрона там мінусові данні -5 чи 13 кг це треба вказувати»,
   «Підтягування йде також або з власною вагою, або з додатковою або в гравітроні», then
   «Роби як вважаю за потрібним … буде професійно». What he saw: Assisted Pull Up's real best
   read "13.6 kg × 10", the same figure as a 13.6 kg belt, and its estimate "~0 kg".

   Worked by hand from test/fixtures/made/hevy-full.csv (bodyweight from
   hevy-measures.csv), the clock at 12 Apr 2026:
     Assisted Pull Up: the least help is 13.6 kg, 10 reps, first on 3 May 2025 → −13.6 kg × 10.
       Estimate (Epley, S15; ≤ 10 reps, S16) from 13.6 × 10 on 20 May 2025, bodyweight 88:
       (88 − 13.6) × (1 + 10/30) − 88 = 74.4 × 4/3 − 88 = 99.2 − 88 = +11.2 kg.
       10 Jun 2025 (13.6 × 9, 13.6 × 8, 20 × 8): (88 − 13.6) × 39/30 − 88 = 96.72 − 88 = +8.7 —
       the chart point, on the same scale as the tile (not 96.7).
     Weighted Pull Up: best 10 kg × 6 (22 Jan 2026) → +10 kg × 6; estimate from 5 × 8 on
       14 Mar 2026, bodyweight 86.5: 91.5 × 38/30 − 86.5 = 115.9 − 86.5 = +29.4 kg.
     All pull-ups (the two trained): the best set is +10 × 6 (weighted); the estimate +29.4.
     A summary with 11.3 kg × 9 of help, 1 in reserve (9 + 1 = 10 reps, inside S16), today
       (weigh-in of 12 Apr 2026, 82.6): (82.6 − 11.3) × (1 + 10/30) − 82.6 = 71.3 × 4/3 − 82.6
       = 95.07 − 82.6 = +12.5 kg. Less help than 13.6, so it is the new real best.
   Display only: the set keeps the 13.6 Hevy logged.

     node test/assisted-signed.test.js                                                        */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const FX=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
const MS=fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const M='−', AP='s_assisted_pull_up', WP='s_weighted_pull_up';

(async()=>{
  const a=await boot({lang:'en',clock:'2026-04-12T12:00:00'});
  if(!a){console.log('SKIP no playwright');process.exit(1)}
  await a.page.evaluate(o=>{hevyImport(o.csv);measureImport(o.ms);save();render()},{csv:CSV,ms:MS});

  await t('precondition: the assisted sets are stored as Hevy logged them, the help positive',async()=>{
    ok(await a.value("ST.sessions.some(s=>s.date==='2025-05-03'&&s.entries.some(e=>e.exId==='"+AP+"'&&e.sets.some(x=>x.w===13.6&&x.reps===10)))"),'13.6 × 10 on 3 May 2025');
    ok(await a.value("bwOn('2025-05-20')")===88&&await a.value("bwOn('2026-03-14')")===86.5,'bodyweight');
  });

  await t('Assisted Pull Up page: the real best reads −13.6 kg × 10, not 13.6',async()=>{
    await a.screen("NAV=[];go('ex',{id:'"+AP+"'})",'.exbest');
    const real=await a.textOf('.exbest [data-k="real"]');
    ok(real.indexOf(M+'13.6')>=0,'real: '+real);
  });
  /* last done 10 Jun 2025: on 12 Apr 2026 nothing is "now" (estimate-now-recent.test.js); the +11.2 is the best single */
  await t('Assisted Pull Up page: the best estimated single reads +11.2 kg, from −13.6 kg × 10, not ~0 kg; now says when it was last done',async()=>{
    const b1=await a.textOf('.exbest [data-k="best1"]'), est=await a.textOf('.exbest [data-k="est"]');
    ok(b1.indexOf('+11.2 kg')>=0&&b1.indexOf('from '+M+'13.6 kg × 10')>=0,'best1: '+b1);
    ok(!/~0/.test(b1),'best1: '+b1);
    ok(/No sets in the last 6 weeks\. Last done 10 Jun 2025/.test(est),'est: '+est);
  });
  await t('Assisted Pull Up page: the rep records and the best set are minus too',async()=>{
    ok((await a.textOf('.exrep[data-n="10"]')).indexOf(M+'13.6')>=0,'10 reps');
    ok(await a.value("[...document.querySelectorAll('.exrecs:not(.exbest) .exrec')].some(e=>e.textContent.indexOf('\\u221213.6')>=0)"),'best set');
  });
  await t('Assisted Pull Up page: the chart and its number are the estimate above bodyweight, +8.7 on 10 Jun 2025',async()=>{
    const p=await a.value("exTrend('"+AP+"',400).filter(r=>r.date==='2025-06-10').map(r=>r.e1c)[0]");
    ok(p===8.7,'point '+p);
    await a.page.evaluate(()=>{exSet('m','e1rm');exSet('p','session')});
    ok(/on top of bodyweight/.test(await a.textOf('.exprog')),'label');
    ok((await a.textOf('.exprog .exhv')).indexOf('+8.7')>=0,'hero '+await a.textOf('.exprog .exhv'));
    ok((await a.textOf('.extab')).indexOf(M+'13.6')>=0,'table max');
  });
  await t('the (i) beside the estimate says what +, 0 and − mean',async()=>{
    await a.page.evaluate(()=>document.querySelector('.exbest [data-k="est"] .k-info').click());
    await a.page.waitForTimeout(300);
    const s=await a.textOf('#scrim');
    ok(s.indexOf('+11 kg')>=0&&s.indexOf(M+'5 kg')>=0&&/0: exactly your bodyweight/.test(s),'sheet: '+s);
    await a.page.evaluate(()=>closeSheet());await a.page.waitForTimeout(300);
  });
  await t('Weighted Pull Up page: the tiles carry a plus — +10 kg × 6, +29.4 kg',async()=>{
    await a.screen("NAV=[];go('ex',{id:'"+WP+"'})",'.exbest');
    const real=await a.textOf('.exbest [data-k="real"]'), est=await a.textOf('.exbest [data-k="est"]');
    ok(real.indexOf('+10')>=0,'real: '+real); ok(est.indexOf('+29.4 kg')>=0,'est: '+est);
  });
  await t('All pull-ups: one card joins the assisted and the weighted — best +10 × 6 weighted, estimate +29.4',async()=>{
    const c=await a.textOf('.exfam[data-fam="pullup"]');
    ok(c.indexOf('+10')>=0&&/weighted/.test(c)&&c.indexOf('+29.4 kg')>=0,'card: '+c);
    ok(/All pull-ups/.test(await a.value("document.querySelector('.exfam').previousElementSibling.textContent")),'title');
    ok(await a.value("document.querySelectorAll('.exfam svg circle').length")>=2,'chart points');
  });
  await t('Analytics and the summary read one line: Best −13.6 kg × 10 · estimate +11.2 kg',async()=>{
    /* as Analytics asks for a lift not done lately: as of its last session */
    const l=await a.value("liftLine(liftBests('"+AP+"','2025-06-10'))");
    ok(l==='Best '+M+'13.6 kg × 10 · estimate +11.2 kg','line '+l);
  });
  await t('the session summary: −11.3 kg × 9 said once, estimate +12.5 kg',async()=>{
    ok(await a.value("bwOn('2026-04-12')")===82.6,'bodyweight today');
    await a.page.evaluate(()=>{ST.draft={id:'q_as',date:'2026-04-12',start:Date.now()-3600e3,dayName:'',entries:[
      {exId:'s_assisted_pull_up',sets:[{w:11.3,reps:9,done:true,rir:1}]}]};NAV=[{screen:'finish',params:{}}];render()});
    await a.page.waitForTimeout(200);
    const r=await a.textOf('.finstr [data-ex="'+AP+'"]');
    ok(r.indexOf('Best '+M+'11.3 kg × 9 · estimate +12.5 kg')>=0,'row: '+r);
    ok(!/Heaviest set yet/.test(r),'said twice: '+r);
  });
  await t('the logger\'s record toast: −11.3 kg × 10',async()=>{
    await a.page.evaluate(()=>{ST.draft={id:'q_t',date:'2026-04-12',start:Date.now()-600e3,entries:[{exId:'s_assisted_pull_up',rest:0,sets:[{w:11.3,reps:10,rir:1}]}]};
      NAV=[{screen:'train',params:{}}];render();doneSet(0,0)});
    await a.page.waitForTimeout(500);
    const s=await a.textOf('#island');
    ok(s.indexOf(M+'11.3 kg × 10')>=0,'toast: '+s);
    ok(await a.value("ST.draft.entries[0].sets[0].w")===11.3,'stored as logged');
  });
  await a.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
