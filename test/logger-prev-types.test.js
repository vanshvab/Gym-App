/* OVERHUMAN — "last time" for every kind of set, and the numbers a row takes when its kind changes.

   What Ivan saw (20 Dec 2026), Seated Leg Curl in the live logger: the working sets showed last time's
   "54 × 9", "54 × 6"; the warm-up row (W) showed "–" under PREVIOUS. His words: «Круто що пам'ятає
   попередні результати і радить. Але також було б гарно щоб памʼятало і звичайні сети і warmup і інші
   типи. І коли ти замінюєш звичайний, до прикладу на розминочний, воно автоматично підставляло
   правильні числа.» The way Hevy does it: a row lines up with last time's set of the same kind at the
   same place among that kind; a row whose kind changes takes that kind's numbers, in a box the lifter
   has not typed in.

   Worked by hand from test/fixtures/real/hevy-ivan-full-anon.csv:
     Seated Leg Curl, last session 8 Apr 2026:  warmup 36×12, normal 54×10, normal 50×10.
       today W, 1, 2           → PREVIOUS 36 × 12 | 54 × 10 | 50 × 10
     Bench Press - Close Grip (Barbell), 9 Jun 2025 (history cut to that day, as it stood then):
       warmup 50×12, 70×12, 80×11; normal 100×3, 90×5, 80×9; dropset 50×8.
       today 1, D, 3           → PREVIOUS 100 × 3 | 50 × 8 | 90 × 5   (the 3rd row is the 2nd working set;
                                 the logger's own mark counts the drop among the numbers)
       (before: the D row took the 2nd working set, 90 × 5, and row 2 the 3rd, 80 × 9)
   The switch, Seated Leg Curl, three rows the app filled:
       row 1 → warm-up         → 36 kg × 12 (last time's 1st warm-up)
       row 1 → back to working → 54 kg × 10 (last time's 1st working set)
       row 2: 40 typed in kg, then → warm-up: the 40 stays, reps take 12 (36 × 12's reps)
       a real reload: 40 and 12 are still there, and row 2 still reads W with PREVIOUS 36 × 12.

     node test/logger-prev-types.test.js                                                     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* PREVIOUS cells and the marks of the first movement, as drawn. */
const ROWS="[...document.querySelectorAll('.exblock')[0].querySelectorAll('.setrow')].map(r=>[r.querySelector('.n').textContent.trim(),r.querySelector('.prev').textContent.replace(/\\s+/g,' ').trim()])";
/* One movement, `n` rows, in an empty workout, through the logger's own add. */
const START=(exId,n)=>"(function(){ST.draft=null;beginEmpty();addEntry('"+exId+"');for(let i=1;i<"+n+";i++)addSet(0);NAV=[{screen:'log',params:{}}];TAB='train';render()})()";

async function setKind(a,si,k){
  await a.page.evaluate(si=>document.querySelectorAll('.exblock')[0].querySelectorAll('.setrow')[si].querySelector('.n').click(),si);
  await a.page.waitForSelector('#scrim .typerow');
  await a.page.click('#scrim .typerow[onclick*="\''+k+'\'"]');
  await a.page.waitForTimeout(150);
}

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2026-12-15T12:00:00Z'});
    if(!a){console.log('SKIP no playwright');process.exit(1)}
    const p=a.page;
    await p.evaluate(csv=>{ST.sessions=[];ST.settings.autoWarm=false;hevyImport(csv);save();render()},CSV);
    const LC=await a.value("(CAT.find(e=>e.name==='Seated Leg Curl')||{}).id");
    const CG=await a.value("(CAT.find(e=>e.name==='Close-Grip Bench Press')||CAT.find(e=>/close.?grip bench/i.test(e.name))||{}).id");
    await t(lang+': precondition — the last Seated Leg Curl is 8 Apr 2026: 36×12 warm-up, 54×10, 50×10',async()=>{
      ok(LC,'no Seated Leg Curl in the catalogue');
      is(await a.value("(function(){const l=lastPerf('"+LC+"');return[l.date,l.entry.sets.map(s=>[!!s.warm,s.w,s.reps])]})()"),
        ['2026-04-08',[[true,36,12],[false,54,10],[false,50,10]]]);
    });

    await t(lang+': a warm-up row remembers last time\'s warm-up (it showed "–")',async()=>{
      await a.screen(START(LC,3),'.exblock .setrow');
      await setKind(a,0,'warm');
      is(await a.value(ROWS),[['W','36 × 12'],['1','54 × 10'],['2','50 × 10']]);
    });

    await t(lang+': a warm-up row\'s tap on last time puts 36 × 12 in it',async()=>{
      await p.evaluate(()=>{const en=ST.draft.entries[0];en.sets[0].w='';en.sets[0].reps='';en.sets[0].as={w:false,reps:false};save();render()});
      await p.evaluate(()=>document.querySelectorAll('.exblock')[0].querySelectorAll('.setrow')[0].querySelector('button.prev').click());
      is(await a.value("[ST.draft.entries[0].sets[0].w,ST.draft.entries[0].sets[0].reps]"),[36,12]);
    });

    await t(lang+': the 2nd working set shows last time\'s 2nd working set, a drop set last time\'s drop',async()=>{
      ok(CG,'no close-grip bench in the catalogue');
      await p.evaluate(()=>{ST.draft=null;save()});
      /* The history as it stood on 9 Jun 2025: everything later is not yet there. */
      await p.evaluate(()=>{window.__all=ST.sessions;ST.sessions=ST.sessions.filter(s=>s.date<='2025-06-09')});
      is(await a.value("(function(){const l=lastPerf('"+CG+"');return[l.date,l.entry.sets.map(s=>[s.warm?'w':s.drop?'d':'n',s.w,s.reps])]})()"),
        ['2025-06-09',[['w',50,12],['w',70,12],['w',80,11],['n',100,3],['n',90,5],['n',80,9],['d',50,8]]],'the 9 Jun 2025 close-grip bench');
      try{
        await a.screen(START(CG,3),'.exblock .setrow');
        await setKind(a,1,'drop');
        /* The marks are the logger's own (setMark counts a drop among the numbers): the third row
           is the 2nd working set. */
        is(await a.value(ROWS),[['1','100 × 3'],['D','50 × 8'],['3','90 × 5']]);
      }finally{await p.evaluate(()=>{ST.draft=null;ST.sessions=window.__all;save()})}
    });

    await t(lang+': switching a row to warm-up refills the numbers the app put in, and back again',async()=>{
      await a.screen(START(LC,3),'.exblock .setrow');
      await setKind(a,0,'warm');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[0];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[true,36,12,true,true]);
      await setKind(a,0,'work');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[0];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[false,54,10,true,true]);
    });

    await t(lang+': a weight typed in the row is kept when its kind changes; only the empty reps are filled',async()=>{
      await p.evaluate(()=>{const el=document.getElementById('sw_0_1');el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}))});
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.w,s.reps]})()"),[40,''],'typed');
      await setKind(a,1,'warm');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[true,40,12,false,true]);
    });

    await t(lang+': after a real reload the typed 40, the filled 12 and the W row with last time\'s 36 × 12 are all still there',async()=>{
      await p.reload({waitUntil:'load'});
      await p.waitForTimeout(700);
      await a.screen("NAV=[{screen:'log',params:{}}];TAB='train'",'.exblock .setrow');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.warm,s.w,s.reps]})()"),[true,40,12]);
      is(await a.value("[document.getElementById('sw_0_1').value,document.getElementById('sr_0_1').placeholder]"),['40','12'],'the boxes: 40 typed, 12 greyed');
      is((await a.value(ROWS))[1],['W','36 × 12']);
    });

    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
