/* OVERHUMAN — a record from last year says its year (audit U6)

   Ivan, 15 Dec: «Чи вся статистика правильна і зрозуміла». What he saw on the exercise page: rep
   records of a year ago dated by day and month alone, read as tomorrow. The dates there
   now carry the year when it is not this year. Worked by hand from
   test/fixtures/made/hevy-full.csv, Bench Press (Barbell), clock 18 May 2026:
     2 reps: 90 kg, first 19 May 2025 → "19 May 2025" (without the year: tomorrow)
     9 reps: 82.5 kg, first 6 Apr 2026 → "06 Apr", this year, no year added
     Assisted Pull Up, real best −16 × 10, 8 May 2025 → with its year
   The "Best set" tile writes its weight as the rest of the page does (the coordinator, 15 Dec: the
   assisted pull-up's tile wrote its decimals the English way in Ukrainian): Assisted Pull Up, the help laid here as 13.6 kg × 10
   on 8 May 2025 → "13,6" in Ukrainian, "13.6" in English. On the signed scale (Ivan, 15 Dec: «В гравітрона
   там мінусові данні -5 чи 13 кг це треба вказувати») help reads minus: "−13,6" / "−13.6" (U+2212).
   Both languages.

     node test/exercise-record-year.test.js                                                     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const WANT={en:{old:/^19 May 2025$/,now:/^06 Apr$/,bset:/^\u221213\.6\s*kg × 10$/},uk:{old:/^19 трав\. 2025$/,now:/^06 квіт\.$/,bset:/^\u221213,6\s*кг × 10$/}};

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2026-05-18T12:00:00Z'});
    if(!a){console.log('SKIP no playwright');process.exit(1)}
    const W=WANT[lang];
    await a.page.evaluate(csv=>{ST.sessions=[];hevyImport(csv);
      ST.sessions.forEach(s=>s.entries.forEach(e=>{if(e.exId==='s_assisted_pull_up')e.sets.forEach(x=>{if(x.w===16)x.w=13.6})}));save();render()},CSV);
    await t(lang+': precondition — today is 18 May 2026 and the 19 May 2025 bench of 90 kg is in',async()=>{
      ok(await a.value("today()==='2026-05-18'"),'clock '+await a.value('today()'));
      ok(await a.value("ST.sessions.some(s=>s.date==='2025-05-19'&&s.entries.some(e=>e.exId==='s_bench_press'&&e.sets.some(x=>x.w===90&&x.reps>=2)))"),'missing');
    });
    await t(lang+': a rep record of 19 May 2025 reads "19 May 2025", not "19 May" as if it were tomorrow',async()=>{
      await a.screen("NAV=[];go('ex',{id:'s_bench_press'})",'.exreps');
      const d2=await a.textOf('.exreps [data-n="2"] .tiny:last-child'), d9=await a.textOf('.exreps [data-n="9"] .tiny:last-child');
      ok(W.old.test(d2.trim()),'2 reps: '+d2);
      ok(W.now.test(d9.trim()),'9 reps, this year: '+d9);
    });
    await t(lang+': the real best of 8 May 2025 carries its year too',async()=>{
      await a.screen("NAV=[];go('ex',{id:'s_assisted_pull_up'})",'.exbest');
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
