/* OVERHUMAN — the history summary of an assisted pull-up names the set with the least help.

   What the person saw: the folded History on the exercise page summed up a session by its
   "best" set, the heaviest weight. On an assisted movement the weight is the help, so the
   heaviest set is the one with the most help: the worst set of the day was named the best.
   On Ivan's signed scale (15 Dec: «В гравітрона там мінусові данні -5 чи 13 кг це треба
   вказувати») help reads minus, and the best set is the highest signed value: −5 beats −13
   (the coordinator, 20 Dec).

   Real data: Ivan's Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv), Assisted Pull
   Up on 10 Jun 2025: 13.6 kg × 9, 13.6 kg × 8, 20 kg × 8 (kg of help).
   Worked by hand: signed −13.6, −13.6, −20 → the highest is −13.6; of the two, 9 reps
   beats 8 → "3 sets · best −13.6 kg × 9" (en), "3 сети · найкращий −13,6 кг × 9" (uk; 3 is
   the "few" form). The heaviest-weight rule gave "20 kg × 8". */
const fs=require('fs'), path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const WANT={en:/^3 sets · best \u221213\.6\s*kg × 9$/, uk:/^3 сети · найкращий \u221213,6\s*кг × 9$/};
const ID='s_assisted_pull_up', DAY='2025-06-10';

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2026-12-15T12:00:00Z',page:{hasTouch:true,isMobile:true}});
    if(!a){console.log('SKIP no playwright');console.log('\n0 passed, 1 failed');process.exit(1)}
    try{
      /* the import says "Import finished" in a sheet; the person closes it */
      await a.page.evaluate(csv=>{ST.sessions=[];hevyImport(csv);save();closeSheet();render()},CSV);
      await t(lang+': precondition — 10 Jun 2025 holds the assisted pull-up as 13.6 × 9, 13.6 × 8, 20 × 8',async()=>{
        const sets=await a.page.evaluate(([id,d])=>{const s=ST.sessions.find(x=>x.date===d&&x.entries.some(e=>e.exId===id));
          return s?[].concat(...s.entries.filter(e=>e.exId===id).map(e=>e.sets.filter(x=>!x.warm).map(x=>x.w+'x'+x.reps))):null},[ID,DAY]);
        ok(JSON.stringify(sets)==='["13.6x9","13.6x8","20x8"]','sets '+JSON.stringify(sets));
      });
      await t(lang+': the history summary of an assisted pull-up names the set with the least help',async()=>{
        await a.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#exhist');
        if(await a.page.getAttribute('#exhist','aria-expanded')!=='true'){
          await a.page.evaluate(()=>document.querySelector('#exhist').scrollIntoView({block:'center'}));
          await a.tap('#exhist');
        }
        ok(await a.page.getAttribute('#exhist','aria-expanded')==='true','History did not open');
        const sub=await a.page.evaluate(([id,d])=>{const s=ST.sessions.find(x=>x.date===d&&x.entries.some(e=>e.exId===id));
          const r=s&&document.querySelector('#view .exhrow[data-s="'+String(s.id||s.date)+'"] .k-sub');return r?r.textContent.trim():null},[ID,DAY]);
        ok(sub,'no history row for '+DAY);
        ok(WANT[lang].test(sub.split(' · ').slice(-2).join(' · ')),'summary: '+sub);
      });
      await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    }finally{await a.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
