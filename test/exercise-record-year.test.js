/* OVERHUMAN — a record from last year says its year (audit U6)

   Ivan, 15 Dec: «Чи вся статистика правильна і зрозуміла». What he saw on the exercise page: rep
   records dated "16 Dec" on 15 Dec 2026 — really December 2025, read as tomorrow. The dates there
   now carry the year when it is not this year. Worked by hand from
   test/fixtures/real/hevy-ivan-full-anon.csv, Bench Press (Barbell), clock 15 Dec 2026:
     1 rep: 125 kg, first 18 Dec 2025 → "18 Dec 2025" (without the year: three days from now)
     9 reps: 100 kg, first 8 Feb 2026 → "08 Feb", this year, no year added
     real best 125 × 1, 18 Dec 2025 → "18 Dec 2025"
   The "Best set" tile writes its weight as the rest of the page does (the coordinator, 15 Dec: the
   assisted pull-up's tile read "13.6" beside "13,6"): Assisted Pull Up, least help 13.6 kg × 10
   (3 May 2025) → "13,6" in Ukrainian, "13.6" in English. On the signed scale (Ivan, 15 Dec: «В гравітрона
   там мінусові данні -5 чи 13 кг це треба вказувати») help reads minus: "−13,6" / "−13.6" (U+2212).
   Both languages.

     node test/exercise-record-year.test.js                                                     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const WANT={en:{dec:/^18 Dec 2025$/,feb:/^08 Feb$/,bset:/^\u221213\.6\s*kg × 10$/},uk:{dec:/^18 груд\. 2025$/,feb:/^08 лют\.$/,bset:/^\u221213,6\s*кг × 10$/}};

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2026-12-15T12:00:00Z'});
    if(!a){console.log('SKIP no playwright');process.exit(1)}
    const W=WANT[lang];
    await a.page.evaluate(csv=>{ST.sessions=[];hevyImport(csv);save();render()},CSV);
    await t(lang+': precondition — today is 15 Dec 2026 and the 18 Dec 2025 bench single is in',async()=>{
      ok(await a.value("today()==='2026-12-15'"),'clock '+await a.value('today()'));
      ok(await a.value("ST.sessions.some(s=>s.date==='2025-12-18'&&s.entries.some(e=>e.exId==='s_bench_press'&&e.sets.some(x=>x.w===125&&x.reps===1)))"),'missing');
    });
    await t(lang+': a rep record of 18 Dec 2025 reads "18 Dec 2025", not "18 Dec" as if it were in three days',async()=>{
      await a.screen("NAV=[];go('ex',{id:'s_bench_press'})",'.exreps');
      const d1=await a.textOf('.exreps [data-n="1"] .tiny:last-child'), d9=await a.textOf('.exreps [data-n="9"] .tiny:last-child');
      ok(W.dec.test(d1.trim()),'1 rep: '+d1);
      ok(W.feb.test(d9.trim()),'9 reps, this year: '+d9);
    });
    await t(lang+': the real best of 18 Dec 2025 carries its year too',async()=>{
      const r=await a.textOf('.exbest [data-k="real"]');
      ok(/2025/.test(r),'real: '+r);
    });
    await t(lang+': the "Best set" tile writes 13.6 the way the language does, as the real best beside it',async()=>{
      await a.screen("NAV=[];go('ex',{id:'s_assisted_pull_up'})",'.exbest');
      const b=(await a.textOf('.exrecs:not(.exbest) .exrec:first-child b')).trim(), r=(await a.textOf('.exbest [data-k="real"] b')).trim();
      ok(W.bset.test(b),'best set: '+b);
      ok(r.split(/\s/)[0].replace(/kg|кг/,'')===b.split(/\s/)[0].replace(/kg|кг/,''),'real '+r+' vs best set '+b);
    });
    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
