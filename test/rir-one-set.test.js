/* OVERHUMAN — "the RIR sheet lists every set, inconvenient format" (Ivan,
   20 Dec, who then picked variant A: «Цей»).

   Tapping a set's RIR key in the logger used to open one sheet with every set
   of the movement in it; the set just done had to be found among them. Now
   the key opens a short sheet for THAT set: its name as the logger row
   numbers it, one row of keys, and the way on to every set. Choosing a value
   records it and ticks the set, as the old sheet did (test/rest-cues-rir),
   and the sheet closes. The sheet of every set is still one tap away, warm-ups
   included, and pulling it down steps back to the set it came from.

   Driven through the running app with real taps (test/probe.js), on RIR and
   on RPE. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  for(const [lang,eff] of [['en','rir'],['uk','rpe']]){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||250);
    /* A day of the active block with its warm-ups: three W rows, then the working sets. */
    const fx=await pg.evaluate(eff=>{ST.settings.autoWarm=true;ST.settings.effort=eff;ST.draft=null;
      const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const en=ST.draft.entries[0];en.sets.forEach(s=>{s.done=false});
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();
      return{n:en.sets.length,warm:en.sets.filter(s=>s.warm).length,choices:effortChoices()}},eff);
    if(fx.warm<1||fx.n-fx.warm<2)throw new Error('ASSUMPTION BROKEN — the fixture day has no warm-ups or fewer than two working sets: '+JSON.stringify(fx));
    const W=fx.warm;                       // the second working set sits at index W+1
    const tap=async sel=>{await pg.evaluate(s=>{const e=document.querySelector(s);e&&e.scrollIntoView({block:'center'})},sel);await pg.tap(sel);await wait()};

    await t('the RIR sheet lists every set, inconvenient format: a set\'s RIR key opens a sheet for that set only · '+lang+' '+eff,async()=>{
      await tap('#sf_0_'+(W+1));
      const r=await pg.evaluate(()=>({one:!!document.querySelector('#scrim .rirset'),all:!!document.querySelector('#scrim .rirpad'),
        keys:[...document.querySelectorAll('#scrim .rs-key')].map(b=>b.textContent),
        title:(document.querySelector('#scrim .rs-hd h3')||{}).textContent}));
      ok(r.one,'no sheet for the one set opened');
      ok(!r.all,'the sheet of every set opened instead');
      is(r.keys.length,fx.choices.length,'not one row of keys');
      is(r.keys,await pg.evaluate(()=>effortChoices().map(effortLabel)),'the keys are not the scale\'s values');
      /* the logger numbers working sets without the warm-ups: the second one is "2" */
      const mark=await pg.evaluate(i=>document.querySelectorAll('.setrow .n')[i].textContent,W+1);
      is(mark,'2','the logger row is not numbered 2 — the case is out of date');
      is(r.title,lang==='en'?'Set 2':'Сет 2','the sheet names another set than the row');
    });
    await t('choosing a value records it, ticks the set, and closes the sheet · '+lang+' '+eff,async()=>{
      const v=fx.choices[2];                // RIR 2 / RPE 8 — two reps left either way
      await tap('#scrim .rs-key:nth-child(3)');
      const r=await pg.evaluate(i=>{const s=ST.draft.entries[0].sets[i];return{done:s.done,rir:s.rir,open:!!document.querySelector('#scrim .sheet'),
        others:ST.draft.entries[0].sets.filter((x,j)=>j!==i&&x.done).length}},W+1);
      is([r.done,r.rir],[true,2],'the set was not ticked with two reps in reserve (key '+v+')');
      is(r.others,0,'another set was ticked');
      ok(!r.open,'the sheet stayed open');
      await pg.evaluate(()=>{typeof skipRest==='function'&&skipRest()});
    });
    await t('the chosen value is filled in the sheet when it opens again, and the row\'s key shows it · '+lang+' '+eff,async()=>{
      const key=await pg.evaluate(i=>document.querySelector('#sf_0_'+i).textContent,W+1);
      is(key,String(fx.choices[2]),'the row\'s key does not show the value');
      await tap('#sf_0_'+(W+1));
      const on=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .rs-key[aria-pressed="true"]')].map(b=>b.textContent));
      is(on,[String(fx.choices[2])],'the chosen key is not the one pressed');
    });
    await t('a warm-up keeps its RIR key and is rated the same way · '+lang+' '+eff,async()=>{
      await pg.evaluate(()=>closeSheet());await wait();
      ok(await pg.evaluate(()=>!!document.querySelector('#sf_0_0')),'the warm-up lost its RIR key');
      await tap('#sf_0_0');
      const title=await pg.evaluate(()=>(document.querySelector('#scrim .rs-hd h3')||{}).textContent);
      is(title,lang==='en'?'Warm-up 1':'Розминка 1','the warm-up is not named as one');
      await tap('#scrim .rs-key:nth-child(4)');
      const s=await pg.evaluate(()=>{const s=ST.draft.entries[0].sets[0];return[s.done,s.rir]});
      is(s,[true,3],'the warm-up was not rated');
      await pg.evaluate(()=>{typeof skipRest==='function'&&skipRest()});
    });
    await t('"All sets of this exercise" still reaches every set, warm-ups included, numbered as the logger · '+lang+' '+eff,async()=>{
      await tap('#sf_0_'+(W+1));
      await tap('#scrim .rs-all');
      const r=await pg.evaluate(()=>({all:!!document.querySelector('#scrim .rirpad'),one:!!document.querySelector('#scrim .rirset'),
        sheets:document.querySelectorAll('#scrim .sheet').length,
        rows:[...document.querySelectorAll('#scrim .lrow .grow')].map(x=>x.textContent)}));
      ok(r.all&&!r.one,'the sheet of every set did not open in place of the one set');
      is(r.sheets,1,'a second sheet opened over the first');
      const want=[];for(let i=0;i<fx.n;i++)want.push(i<W?(lang==='en'?'Warm-up ':'Розминка ')+(i+1):(lang==='en'?'Set ':'Сет ')+(i-W+1));
      is(r.rows,want,'not every set, or not numbered as the logger');
      /* a value set there for a warm-up is recorded, and the sheet stays */
      await pg.evaluate(()=>document.querySelectorAll('#scrim .lrow')[1].querySelectorAll('button')[1].click());await wait();
      const s=await pg.evaluate(eff=>({rir:ST.draft.entries[0].sets[1].rir,want:shownToRir(effortChoices()[1]),open:!!document.querySelector('#scrim .rirpad')}),eff);
      is(s.rir,s.want,'the warm-up\'s value was not recorded from the sheet of every set');
      ok(s.open,'the sheet of every set closed under the finger');
    });
    await t('pulling the sheet of every set down steps back to the one set · '+lang+' '+eff,async()=>{
      await pg.evaluate(()=>sheetSoftClose());await wait();
      const r=await pg.evaluate(()=>({one:!!document.querySelector('#scrim .rirset'),title:(document.querySelector('#scrim .rs-hd h3')||{}).textContent}));
      ok(r.one,'it did not return to the set it was opened from');
      is(r.title,lang==='en'?'Set 2':'Сет 2');
      await pg.evaluate(()=>closeSheet());
    });
    await t('nothing threw · '+lang+' '+eff,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
