/* OVERHUMAN — the same real best and estimated max on all three screens (rule E)

   Ivan, 14 Dec: one "1RM" mixed what he lifted with what a formula guessed. The exercise
   page, Analytics (the progress list) and the session summary now read one selector,
   liftBests, and must say the same two numbers. On a Hevy export, the clock
   at 14 Apr 2026, the bench (worked by hand in test/lift-bests.test.js):
     real best 97.5 kg × 1 (16 Mar 2026); estimate ~107.3 kg from 82.5 × 9 on 13 Apr, the best estimated
     single yet (82.5 × 39/30 = 107.25, first done 6 Apr; held against estimates, not the 97.5 kg set — Ivan, 15 Dec);
     a 102.5–105 kg single within reach.
   A session summed up that day with a 100 kg single beats the 97.5 kg single: a real record,
   starred; its estimate stays an estimate. Both languages.

     node test/lift-bests-screens.test.js                                                     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

const WANT={
  en:{real:/97\.5\s*kg × 1/, est:/~107\.3 kg/, from:/from 82\.5 kg × 9, 13 Apr/, above:/Your best yet/, best1:/~107\.3 kg\s*from 82\.5 kg × 9, 0?6 Apr/,
      target:/A 102\.5–105 kg single is within reach/, line:'Best 97.5 kg × 1 · estimate ~107.3 kg', star:/New best/,
      top:/Heaviest set yet/, rec:/Best 100 kg × 1/},
  uk:{real:/97,5\s*кг × 1/, est:/~107,3 кг/, from:/з 82,5 кг × 9, 13 квіт/, above:/Твій найкращий досі/, best1:/~107,3 кг\s*з 82,5 кг × 9, 0?6 квіт/,
      target:/102,5–105 кг на один повтор/, line:'Рекорд 97,5 кг × 1 · оцінка ~107,3 кг', star:/Новий рекорд/,
      top:/Найважчий сет/, rec:/Рекорд 100 кг × 1/},
};

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2026-04-14T12:00:00Z'});
    if(!a){console.log('SKIP no playwright');process.exit(1)}
    const W=WANT[lang];
    await a.page.evaluate(csv=>{hevyImport(csv);save();render()},CSV);
    await t(lang+': precondition — the export is in, the bench among it',async()=>{
      ok(await a.value("ST.sessions.some(s=>s.date==='2026-03-16'&&s.entries.some(e=>e.exId==='s_bench_press'&&e.sets.some(x=>x.w===97.5&&x.reps===1)))"),'the 16 Mar 2026 bench single is missing');
    });

    await t(lang+': exercise page shows the real best and the estimate apart, with the set and the gap',async()=>{
      await a.screen("NAV=[];go('ex',{id:'s_bench_press'})",'.exbest');
      const real=await a.textOf('.exbest [data-k="real"]'), est=await a.textOf('.exbest [data-k="est"]');
      ok(W.real.test(real),'real: '+real);
      ok(W.est.test(est)&&W.from.test(est)&&W.above.test(est),'est: '+est);
      ok(!/~/.test(real),'the real best carries no estimate mark: '+real);
      const b1=await a.textOf('.exbest [data-k="best1"]');ok(W.best1.test(b1),'best estimated single: '+b1);
      ok(!/real best|реальний рекорд/.test(est),'the estimate is not set against the real best: '+est);
      ok(W.target.test(await a.textOf('[data-k="target"]')),'target');
    });

    await t(lang+': Analytics says the same two numbers for the bench',async()=>{
      await a.page.evaluate(()=>{NAV=[];TAB='prog';ST.settings.exProgAll=true;viewSet('prog.exOpen',1);render()});
      await a.page.waitForTimeout(150);
      const row=await a.textOf('#progex [data-ex="s_bench_press"]');
      ok(row.indexOf(W.line)>=0,'row: '+row);
    });

    await t(lang+': the session summary stars a real record once and keeps the estimate an estimate',async()=>{
      await a.page.evaluate(()=>{
        ST.sessions.push({id:'q_long',date:'2026-04-07',started:Date.parse('2026-04-07T18:00:00Z'),dayName:'',entries:[{exId:'s_iso_lateral_lat_pulldown',sets:[{w:68,reps:10,done:true}]}]});
        ST.draft={id:'q_sum',date:'2026-04-14',start:Date.now()-3600e3,dayName:'',entries:[
          {exId:'s_bench_press',sets:[{w:100,reps:1,done:true,rir:0},{w:80,reps:6,done:true,rir:2}]},
          {exId:'s_deadlift',sets:[{w:110,reps:5,done:true}]},
          {exId:'s_iso_lateral_lat_pulldown',sets:[{w:70,reps:10,done:true}]}]};
        NAV=[{screen:'finish',params:{}}];render()});
      await a.page.waitForTimeout(150);
      const bench=await a.textOf('.finstr [data-ex="s_bench_press"]');
      ok(W.star.test(bench),'bench: '+bench);
      /* said once (Ivan, 15 Dec, the summary without the repeat): the line names 100 × 1 as the
         best, beside its star, and no second "Heaviest set yet" line repeats it */
      ok(!W.top.test(bench),'the new top set is said twice: '+bench);
      ok(await a.value("!!document.querySelector('.finstr [data-ex=\"s_bench_press\"][data-best]')"),'no star mark');
      const dl=await a.textOf('.finstr [data-ex="s_deadlift"]');
      ok(!W.star.test(dl),'110 × 5 beats nothing of 127.5 × 2 — no star: '+dl);
      /* the summary's line equals the exercise page's selector, the session counted */
      const want=await a.value("liftLine(liftBests('s_bench_press','2026-04-14',{add:[Object.assign({},draftDone(),{date:'2026-04-14'})],skip:'q_sum'}))");
      ok(bench.indexOf(want)>=0&&/100 (kg|кг) × 1/.test(want),'line '+want+' in '+bench);
    });
    /* What Ivan saw (15 Dec): «Рекорд 55 кг × 8 · …» and under it «Найважчий сет: 55 кг × 8» —
       the same set twice. Asked whether to leave it out when the numbers are equal: «Да, звісно». */
    await t(lang+': a new record is said once — no "heaviest set" line repeating the record line\'s numbers',async()=>{
      const bench=await a.textOf('.finstr [data-ex="s_bench_press"]');
      ok(W.rec.test(bench),'record line missing: '+bench);
      ok(!W.top.test(bench),'the heaviest set repeats the record: '+bench);
    });
    /* What Ivan saw (15 Dec): the «☆ Новий рекорд» pill floating in the vertical middle of the row,
       beside the grey and green lines. Picked variant B: right after the name, on its line; under a
       name too long to leave room. The long one is 70 × 10 over a 68 × 10 of a week earlier, put in here. */
    await t(lang+': the new-record badge sits on the name\'s line, not in the middle of the row',async()=>{
      const g=await a.value(`(function(){const r=document.querySelector('.finstr [data-ex="s_bench_press"]'),
        n=r.querySelector('.nm'),b=r.querySelector('.finpr,.pill');if(!b)return null;
        const R=r.getBoundingClientRect(),N=n.getBoundingClientRect(),B=b.getBoundingClientRect();
        return {nc:(N.top+N.bottom)/2,bc:(B.top+B.bottom)/2,rc:(R.top+R.bottom)/2,bl:B.left,nr:N.right}})()`);
      ok(g,'no badge on the bench row');
      ok(Math.abs(g.bc-g.nc)<=3,'badge not on the name line: '+JSON.stringify(g));
      ok(g.bl>=g.nr,'badge not after the name: '+JSON.stringify(g));
      ok(Math.abs(g.bc-g.rc)>6,'badge in the middle of the row: '+JSON.stringify(g));
    });
    await t(lang+': under a long name the badge drops below the name, left-aligned with it',async()=>{
      const g=await a.value(`(function(){const r=document.querySelector('.finstr [data-ex="s_iso_lateral_lat_pulldown"]'),
        n=r.querySelector('.nm'),b=r.querySelector('.finpr,.pill'),l=r.querySelector('.tiny.dim');if(!b)return null;
        const N=n.getBoundingClientRect(),B=b.getBoundingClientRect(),L=l.getBoundingClientRect();
        return {nb:N.bottom,nl:N.left,nr:N.right,bt:B.top,bb:B.bottom,bl:B.left,lt:L.top}})()`);
      ok(g,'no badge on the long-name row');
      const under=g.bt>=g.nb-1&&g.bb<=g.lt+1&&Math.abs(g.bl-g.nl)<=1, beside=g.bl>=g.nr&&g.bb<=g.nb+3&&g.bt>=g.nb-24;
      /* «Вертикальна тяга в тренажері з незалежними важелями» leaves no room on a 390 pt screen;
         the English name is short enough to keep the badge beside it */
      ok(lang==='uk'?under:(under||beside),'badge neither beside nor under the name: '+JSON.stringify(g));
    });
    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
