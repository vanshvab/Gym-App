/* The shared full-screen search: matching as you type, and the ✕ in the field.

   A friend of Ivan's, 15 Dec, Add exercise in a workout:
     · typing "triceps extentio" showed "Nothing found" — the movements
       appeared only once the word was finished;
     · «Хоча б хрестик для обнулення, щоб не прибирати руками» — there was no
       way to empty the field but to delete letter by letter.
   The query still survives adding a movement and leaving (CLAUDE.md: the query
   and filters survive); the ✕ is the way to clear it.

   Through the running app (probe.js), on an iPhone SE, both languages. The
   ✕ belongs to the shared search, so it is checked on every kind of search
   that the app opens the same way: exercises, food, friends. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:568},reducedMotion:'reduce'}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.screen("pickExercise(function(){})",'#sq');

    await t(lang+': "triceps extentio" typed letter by letter lists Triceps Extension movements at every step',async()=>{
      await P.page.click('#sq');
      const q='triceps extentio';
      const empty=[];
      for(let i=0;i<q.length;i++){
        await P.page.keyboard.type(q.charAt(i));
        if(i>='triceps e'.length-2){
          const rows=await P.value("document.querySelectorAll('#slocal .k-row').length");
          if(!rows)empty.push(q.slice(0,i+1));
        }
      }
      ok(!empty.length,'Nothing found at: '+empty.join(' / '));
      /* the first row is a triceps extension: ids are the app's own, not words */
      const first=await P.value("(function(){var r=exFilter(searchNow(),'','');return r.length?r[0].pri.indexOf('triceps')>=0&&/Triceps Extension/.test(r[0].name):false})()");
      ok(first,'the best match is not a triceps extension');
    });

    await t(lang+': the ✕ shows with text, is a 44 px named button, and empties the field keeping the focus',async()=>{
      const b=await P.value("(function(){var b=document.querySelector('#srch .srchclr');if(!b||b.classList.contains('off'))return null;var r=b.getBoundingClientRect();return{w:r.width,h:r.height,name:b.getAttribute('aria-label')}})()");
      ok(b,'no ✕ in the field while it holds text');
      ok(b.w>=44&&b.h>=44,'the ✕ is '+b.w+'×'+b.h);
      ok(b.name===(lang==='uk'?'Очистити пошук':'Clear search'),'the ✕ is named "'+b.name+'"');
      await P.page.click('#srch .srchclr');
      await P.page.waitForTimeout(100);
      const r=await P.value("({v:document.querySelector('#sq').value,focus:document.activeElement&&document.activeElement.id,hid:document.querySelector('#srch .srchclr').classList.contains('off')&&document.querySelector('#srch .srchclr').getAttribute('aria-hidden')==='true'&&getComputedStyle(document.querySelector('#srch .srchclr')).visibility==='hidden',kept:SEARCHQ.exercise,rows:document.querySelectorAll('#slocal .k-row').length,all:exFilter('','','').length})");
      ok(r.v==='','the field still says "'+r.v+'"');
      ok(r.focus==='sq','the field lost the focus (keyboard would drop): '+r.focus);
      ok(r.hid,'the ✕ is still shown on an empty field');
      ok(r.kept==='','the kept query is still "'+r.kept+'"');
      ok(r.rows>13,'the list did not go back to the whole catalogue: '+r.rows+' rows');
    });

    await t(lang+': an empty field opens with no ✕; typing shows it',async()=>{
      ok(await P.value("document.querySelector('#srch .srchclr').classList.contains('off')"),'✕ on an empty field');
      await P.page.keyboard.type('row');
      ok(!(await P.value("document.querySelector('#srch .srchclr').classList.contains('off')")),'no ✕ after typing');
    });

    await t(lang+': adding a movement keeps the query, as before (the ✕ is how it is cleared)',async()=>{
      await P.page.evaluate(()=>{const e=exFilter(searchNow(),'','')[0];pickTake(e.id)});
      await P.page.waitForTimeout(100);
      ok(await P.value("SEARCHQ.exercise==='row'"),'the query was thrown away on adding');
    });

    await t(lang+': the ✕ is in the food and the friends search too',async()=>{
      for(const id of ['food','crew']){
        await P.page.evaluate(id=>{SEARCHQ[id]='egg';closeSearch();},id);
        await P.page.waitForTimeout(100);
        await P.screen("openSearch('"+id+"')",'#sq');
        const b=await P.value("(function(){var b=document.querySelector('#srch .srchclr');return !!b&&!b.classList.contains('off')})()");
        ok(b,id+': no ✕ beside a kept query');
      }
    });
    ok(P.clean(),P.errors.join('\n'));
    await P.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
