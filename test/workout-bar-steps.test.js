/* OVERHUMAN — the running workout's bar, as Ivan saw it on 7 Dec: on the
   swap screen and in the search for a swap it lay over the last rows, with
   the keyboard up it hung over the keys, and it named "Dumbbell bench · Set
   1 of 3" while he was on the incline press with warm-ups and a set ticked.

   On iPhone SE and 13, light theme: no bar on the swap screen nor over the
   search; with the keyboard up it is not drawn; elsewhere it names the
   movement of the last ticked set and its next WORKING set, and the end of
   the page clears it. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

(async()=>{
  for(const [dev,w,h,lang] of [['se',375,667,'uk'],['13',390,844,'en']]){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:'light'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||250);
    const bar=()=>pg.evaluate(()=>{const e=document.querySelector('#wkbar');if(!e)return null;const r=e.getBoundingClientRect();
      return{shown:getComputedStyle(e).display!=='none'&&r.height>0,top:r.top,txt:e.innerText}});
    /* Movement 2 has its warm-ups and one working set ticked; movement 1 none. */
    const s=await pg.evaluate(async()=>{
      ST.settings.autoWarm=true;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const en=ST.draft.entries[1];en.sets.forEach(x=>{if(x.warm)x.done=true});
      const i=en.sets.findIndex(x=>!x.warm);if(en.sets[i].w==='')en.sets[i].w=40;if(en.sets[i].reps==='')en.sets[i].reps=10;en.sets[i].done=true;
      save();TAB='food';NAV=[];render();
      return{name:exTitle(en.exId),nameEn:exById(en.exId).name,work:en.sets.filter(x=>!x.warm).length,first:exTitle(ST.draft.entries[0].exId)};
    });
    await wait();

    await t('elsewhere the bar names the movement of the last ticked set and its next working set · '+dev,async()=>{
      const b=await bar();ok(b&&b.shown,'no bar on the food tab');
      ok(b.txt.indexOf(s.name)>=0||b.txt.indexOf(s.nameEn)>=0,'not the movement being trained: '+b.txt);
      ok(new RegExp('(Сет|Set) 2 (із|of) '+s.work).test(b.txt),'not its 2nd working set of '+s.work+': '+b.txt);
    });
    await t('the end of the page clears it · '+dev,async()=>{
      const r=await pg.evaluate(()=>{window.scrollTo(0,document.documentElement.scrollHeight);
        const b=document.querySelector('#wkbar').getBoundingClientRect().top;let low=0;
        document.querySelectorAll('#view *').forEach(e=>{const c=e.getBoundingClientRect();if(c.height>0&&getComputedStyle(e).position!=='fixed')low=Math.max(low,c.bottom)});
        window.scrollTo(0,0);return{b,low}});
      ok(r.low<=r.b+1,'the page ends under the bar: '+Math.round(r.low)+' > '+Math.round(r.b));
    });
    await t('with the keyboard up it is not drawn · '+dev,async()=>{
      await P.keyboard(300);const b=await bar();await P.keyboard(0);
      ok(!b||!b.shown,'the bar hangs over the keyboard');
    });
    await t('no bar on the swap screen · '+dev,async()=>{
      await pg.evaluate(()=>{TAB='train';NAV=[{screen:'log',params:{}},{screen:'swap',params:{ei:1}}];render()});await wait();
      const b=await bar();ok(!b||!b.shown,'the bar covers the swap list');
    });
    await t('no bar over the search reached from it · '+dev,async()=>{
      await pg.evaluate(()=>swapSearch());await wait();
      const b=await bar();ok(!b||!b.shown,'the bar covers the search results');
      await pg.evaluate(()=>closeSearch());
    });
    await t('nothing threw · '+dev,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
