/* OVERHUMAN — the exercise page opens on Statistics; Technique is its own tab

   Ivan, 15 Dec, on Dumbbell Bench Press opened from his running program: «Зверху
   техніка … Техніка має бути окремим свічем. Завжди має показуватися статистика
   перша. Є свіч статистика і є свіч з технікою. Не все відразу, не все в одну кашу.»
   And on its History: «має дуже великі відступи, кожна історія від іншої … зроби,
   щоб вона відкривалася по кліку, а не відразу вся історія».

   Through the running app (test/probe.js), with real taps on the controls the
   person taps: the page is opened from the running plan, the logger, the records
   in Analytics and the exercise list and lands on Statistics each time; the switch shows the
   technique; the tab picked survives a real reload while on the page; a new open
   starts on Statistics again. History is one folded row that opens on a tap,
   one row per session, a session opening to its sets; folded again on a new
   open. A movement never done offers the technique in one tap.

     node test/exercise-tabs.test.js                                              */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* What the page shows: which tab is selected, and which blocks are drawn. */
const STATE=`(()=>{const e=NAV[NAV.length-1];return {screen:e&&e.screen,
  tab:[...document.querySelectorAll('#seg-extab [role=tab]')].findIndex(b=>b.getAttribute('aria-selected')==='true'),
  prog:!!document.querySelector('#view .exprog'),recs:!!document.querySelector('#view .exbest'),note:!!document.querySelector('#exnote'),
  tech:!!document.querySelector('#view .extech'),map:!!document.querySelector('#view .exbody'),
  hist:!!document.querySelector('#exhist'),rows:document.querySelectorAll('#view .exhrow').length,sets:document.querySelectorAll('#view .exhsets').length,
  edit:!!document.querySelector('#exedit')}})()`;
const STATS={tab:0,prog:true,recs:true,note:true,tech:false,map:true};   // the map is on both tabs (Ivan: «схему можна дублювати у статистиці»)
const TECH={tab:1,prog:false,recs:false,note:false,tech:true,map:true};
const pick=(s,o)=>Object.fromEntries(Object.keys(o).map(k=>[k,s[k]]));

(async()=>{
for(const lang of ['uk','en']){
  const P=await boot({lang,seed:'lifter',page:{hasTouch:true,isMobile:true}});
  if(!P){console.log('FAIL playwright is not installed');fail++;break}
  const ID='s_incline_dumbbell_press';
  ok(await P.value(`ST.sessions.some(s=>s.entries.some(e=>e.exId==='${ID}'))`),'ASSUMPTION: the lifter seed has done '+ID);

  /* the three ways in: each is the screen's own button, tapped */
  const WAYS=[
    ['the running plan (a slot\'s sheet)',"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];TAB='train';render();peSlot(0,0)",'.peshpic'],
    ['the logger',"NAV=[];TAB='train';ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))",'#view .exhead .k-exbtn'],
    ['the records in Analytics',"NAV=[];TAB='prog';exProgScope('all')",'#view .pxpbtn'],
    ['the exercise list',"NAV=[{screen:'exList',params:{}}];TAB='train'",'#view [onclick*="go(\'ex\'"]'],
  ];
  for(const [way,open,sel] of WAYS){
    await t(lang+': opened from '+way+', the page shows Statistics first, technique behind its tab',async()=>{
      /* a Technique picked on an earlier visit must not carry over */
      await P.page.evaluate(()=>{NAV=[{screen:'ex',params:{id:'s_bench_press'}}];render();exTabSet('tech')});
      await P.screen(open,sel);
      await P.tap(sel);
      const s=await P.value(STATE);
      is(s.screen,'ex','the tap opened the exercise page');
      is(pick(s,STATS),STATS,'what is on the page');
      ok(s.edit,'the edit control is below the tab');
    });
  }

  await t(lang+': the Technique switch shows the video or frames, the steps and the muscles; Statistics brings the numbers back',async()=>{
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#seg-extab');
    await P.tap('#seg-extab [role=tab][data-i="1"]');
    let s=await P.value(STATE);
    is(pick(s,TECH),TECH,'technique tab');
    ok(s.edit,'the edit control is below the technique too');
    ok(await P.value(`!!document.querySelector('#view .exvid, #view .exframe')`),'the video or the frames');
    await P.tap('#seg-extab [role=tab][data-i="0"]');
    s=await P.value(STATE);
    is(pick(s,STATS),STATS,'back on statistics');
  });

  await t(lang+': on Technique, a reload (iOS stopping the app) comes back to Technique; a new open is Statistics',async()=>{
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#seg-extab');
    await P.tap('#seg-extab [role=tab][data-i="1"]');
    await P.page.reload({waitUntil:'load'});
    await P.page.waitForTimeout(700);
    let s=await P.value(STATE);
    is(s.screen,'ex','the page itself came back');
    is(pick(s,TECH),TECH,'the tab after the reload');
    /* Back, and the same movement opened again from the list */
    await P.screen(`NAV=[{screen:'exList',params:{}}];TAB='train'`,'#view [onclick*="go(\'ex\'"]');
    await P.page.evaluate(id=>go('ex',{id}),ID);
    s=await P.value(STATE);
    is(pick(s,STATS),STATS,'a new open of the same movement');
  });

  await t(lang+': History is one folded row; a tap opens one row per session, a session opens to its sets; it survives a reload and folds on a new open',async()=>{
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#exhist');
    const n=await P.value(`ST.sessions.filter(s=>s.entries.some(e=>e.exId==='${ID}')).length`);
    let s=await P.value(STATE);
    is([s.hist,s.rows,s.sets],[true,0,0],'folded');
    is(await P.page.getAttribute('#exhist','aria-expanded'),'false');
    const label=(await P.page.textContent('#exhist')).trim();
    ok(label.includes(String(n)),'the folded row counts '+n+' sessions: '+label);
    await P.tap('#exhist');
    s=await P.value(STATE);
    is([s.rows,s.sets],[n,0],'one row per session');
    await P.tap('#view .exhrow');
    s=await P.value(STATE);
    is(s.sets,1,'the session\'s sets');
    /* the sets are the ones the session holds, warm-ups and reserve included */
    const want=await P.value(`(()=>{const s=ST.sessions.find(s=>s.entries.some(e=>e.exId==='${ID}'));return exEntryOf(s,'${ID}').sets.map(x=>fmtNum(x.w)+'×'+x.reps)})()`);
    const shown=await P.page.textContent('#view .exhsets');
    for(const w of want)ok(shown.includes(w),'set '+w+' not in '+shown);
    await P.page.reload({waitUntil:'load'});
    await P.page.waitForTimeout(700);
    s=await P.value(STATE);
    is([s.screen,s.rows,s.sets],['ex',n,1],'after a reload');
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#exhist');
    s=await P.value(STATE);
    is([s.rows,s.sets],[0,0],'a new open is folded');
  });

  await t(lang+': a movement never done says so on Statistics and opens the technique in one tap',async()=>{
    const id=await P.value(`CAT.find(e=>exDetail(e.id,'en')&&!ST.sessions.some(s=>s.entries.some(x=>x.exId===e.id))).id`);
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${id}'})`,'.extotech button');
    const s=await P.value(STATE);
    is(pick(s,STATS),STATS,'opens on statistics');
    ok(await P.says('#view .exprog','Ще не виконувалась','Not performed yet'),'the not-done message');
    await P.tap('.extotech button');
    is(pick(await P.value(STATE),TECH),TECH,'one tap to the technique');
  });

  /* Ivan, 15 Dec, Incline Dumbbell Press: the 1RM chart said "Потрібно щонайменше
     2 записи" over a table of three weeks. The weeks of 30 kg × 10 with 2-3 in
     reserve have an estimate only without the reserve (12-13 reps counting it, past
     ten), and the chart asked only the week that had one with it. */
  await t(lang+': the 1RM chart said it needs at least 2 records while the table showed three weeks of sets',async()=>{
    await P.screen(`NAV=[];TAB='train';EXMETRIC='e1rm';EXPER='week';go('ex',{id:'${ID}'})`,'#view .exprog');
    const weeks=await P.value(`exSeries('${ID}','week',12).filter(r=>r.sets>0).length`);
    const pts=await P.value(`exSeries('${ID}','week',12).filter(r=>r.sets>0&&r.e1rm>0).length`);
    ok(weeks>=2,'ASSUMPTION: the seed has at least two weeks of the lift: '+weeks);
    is(pts,weeks,'a 1RM point for every week the table shows');
    ok(!(await P.says('#view .exprog','щонайменше 2','at least 2')),'the chart still asks for two records');
  });

  await t(lang+': Bests and All time count what the history holds',async()=>{
    await P.screen(`NAV=[];TAB='train';go('ex',{id:'${ID}'})`,'#view .exlife');
    /* worked from the seed's sets: every working set of the lift, summed by hand in the page; it is done with two
       dumbbells of the logged weight, so its volume is twice that (Ivan, 23 Dec 2026) */
    const want=await P.value(`(()=>{let n=0,sets=0,reps=0,vol=0;ST.sessions.forEach(s=>{const ws=[].concat(...s.entries.filter(e=>e.exId==='${ID}').map(e=>e.sets)).filter(x=>!x.warm);if(!ws.length)return;n++;sets+=ws.length;ws.forEach(x=>{reps+=x.reps;vol+=2*x.w*x.reps})});return [n,sets,reps,Math.round(vol)]})()`);
    const got=await P.page.$$eval('#view .exlife .exrec b',b=>b.map(x=>+x.firstChild.textContent.replace(/[^0-9]/g,'')));
    is(got,want,'sessions, sets, reps, volume');
    ok(await P.value(`!!document.querySelector('#view .exbests [data-k=hw]')`),'heaviest weight');
  });

  await t(lang+': no page errors',async()=>{ok(P.clean(),P.errors.join(' ; '))});
  await P.close();
}
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
