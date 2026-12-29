/* OVERHUMAN — "last time" for every kind of set, and the numbers a row takes when its kind changes.

   What Ivan saw (20 Dec 2026), a leg machine in the live logger: the working sets showed last time's
   numbers; the warm-up row (W) showed "–" under PREVIOUS. His words: «Круто що пам'ятає
   попередні результати і радить. Але також було б гарно щоб памʼятало і звичайні сети і warmup і інші
   типи. І коли ти замінюєш звичайний, до прикладу на розминочний, воно автоматично підставляло
   правильні числа.» The way Hevy does it: a row lines up with last time's set of the same kind at the
   same place among that kind; a row whose kind changes takes that kind's numbers, in a box the lifter
   has not typed in.

   Worked by hand from test/fixtures/made/hevy-full.csv:
     Leg Extension, last session 9 Apr 2026:  warmup 45×6, normal 55×16, normal 55×15, normal 55×15.
       today W, 1, 2           → PREVIOUS 45 × 6 | 55 × 16 | 55 × 15
     Bench Press - Close Grip (Barbell), 24 May 2025 (history cut to that day, as it stood then):
       warmup 30×12, 45×8; normal 62.5×8, 62.5×7, 60×8; dropset 45×9.
       today 1, D, 3           → PREVIOUS 62.5 × 8 | 45 × 9 | 62.5 × 7   (the 3rd row is the 2nd working set;
                                 the logger's own mark counts the drop among the numbers)
       (before: the D row took the 2nd working set, 62.5 × 7, and row 2 the 3rd, 60 × 8)
   The switch, Leg Extension, three rows the app filled:
       row 1 → warm-up         → 45 kg × 6 (last time's 1st warm-up)
       row 1 → back to working → 55 kg × 16 (last time's 1st working set)
       row 2: 40 typed in kg, then → warm-up: the 40 stays, reps take 6 (45 × 6's reps)
       a real reload: 40 and 6 are still there, and row 2 still reads W with PREVIOUS 45 × 6.

     node test/logger-prev-types.test.js                                                     */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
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
    const LC=await a.value("(CAT.find(e=>e.name==='Leg Extension')||{}).id");
    const CG=await a.value("(CAT.find(e=>e.name==='Close-Grip Bench Press')||CAT.find(e=>/close.?grip bench/i.test(e.name))||{}).id");
    await t(lang+': precondition — the last Leg Extension is 9 Apr 2026: 45×6 warm-up, 55×16, 55×15, 55×15',async()=>{
      ok(LC,'no Leg Extension in the catalogue');
      is(await a.value("(function(){const l=lastPerf('"+LC+"');return[l.date,l.entry.sets.map(s=>[!!s.warm,s.w,s.reps])]})()"),
        ['2026-04-09',[[true,45,6],[false,55,16],[false,55,15],[false,55,15]]]);
    });

    await t(lang+': a warm-up row remembers last time\'s warm-up (it showed "–")',async()=>{
      await a.screen(START(LC,3),'.exblock .setrow');
      await setKind(a,0,'warm');
      is(await a.value(ROWS),[['W','45 × 6'],['1','55 × 16'],['2','55 × 15']]);
    });

    await t(lang+': a warm-up row\'s tap on last time puts 45 × 6 in it',async()=>{
      await p.evaluate(()=>{const en=ST.draft.entries[0];en.sets[0].w='';en.sets[0].reps='';en.sets[0].as={w:false,reps:false};save();render()});
      await p.evaluate(()=>document.querySelectorAll('.exblock')[0].querySelectorAll('.setrow')[0].querySelector('button.prev').click());
      is(await a.value("[ST.draft.entries[0].sets[0].w,ST.draft.entries[0].sets[0].reps]"),[45,6]);
    });

    await t(lang+': the 2nd working set shows last time\'s 2nd working set, a drop set last time\'s drop',async()=>{
      ok(CG,'no close-grip bench in the catalogue');
      await p.evaluate(()=>{ST.draft=null;save()});
      /* The history as it stood on 24 May 2025: everything later is not yet there. */
      await p.evaluate(()=>{window.__all=ST.sessions;ST.sessions=ST.sessions.filter(s=>s.date<='2025-05-24')});
      is(await a.value("(function(){const l=lastPerf('"+CG+"');return[l.date,l.entry.sets.map(s=>[s.warm?'w':s.drop?'d':'n',s.w,s.reps])]})()"),
        ['2025-05-24',[['w',30,12],['w',45,8],['n',62.5,8],['n',62.5,7],['n',60,8],['d',45,9]]],'the 24 May 2025 close-grip bench');
      try{
        await a.screen(START(CG,3),'.exblock .setrow');
        await setKind(a,1,'drop');
        /* The marks are the logger's own (setMark counts a drop among the numbers): the third row
           is the 2nd working set. */
        const KG=n=>lang==='uk'?n.replace('.',','):n;
        is(await a.value(ROWS),[['1',KG('62.5')+' × 8'],['D','45 × 9'],['3',KG('62.5')+' × 7']]);
      }finally{await p.evaluate(()=>{ST.draft=null;ST.sessions=window.__all;save()})}
    });

    await t(lang+': switching a row to warm-up refills the numbers the app put in, and back again',async()=>{
      await a.screen(START(LC,3),'.exblock .setrow');
      await setKind(a,0,'warm');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[0];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[true,45,6,true,true]);
      await setKind(a,0,'work');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[0];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[false,55,16,true,true]);
    });

    await t(lang+': a weight typed in the row is kept when its kind changes; only the empty reps are filled',async()=>{
      await p.evaluate(()=>{const el=document.getElementById('sw_0_1');el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}))});
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.w,s.reps]})()"),[40,''],'typed');
      await setKind(a,1,'warm');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.warm,s.w,s.reps,s.as.w,s.as.reps]})()"),[true,40,6,false,true]);
    });

    await t(lang+': after a real reload the typed 40, the filled 6 and the W row with last time\'s 45 × 6 are all still there',async()=>{
      await p.reload({waitUntil:'load'});
      await p.waitForTimeout(700);
      await a.screen("NAV=[{screen:'log',params:{}}];TAB='train'",'.exblock .setrow');
      is(await a.value("(function(){const s=ST.draft.entries[0].sets[1];return[s.warm,s.w,s.reps]})()"),[true,40,6]);
      is(await a.value("[document.getElementById('sw_0_1').value,document.getElementById('sr_0_1').placeholder]"),['40','6'],'the boxes: 40 typed, 6 greyed');
      is((await a.value(ROWS))[1],['W','45 × 6']);
    });

    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
