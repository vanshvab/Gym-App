/* OVERHUMAN — the weaker-side cue on movements done one side at a time.

   Ivan, 15 Dec, on a screenshot of Cable Lateral Raise in the logger: one arm
   can be stronger than the other. Of the options he picked only the cue:
   «Підказка «Почни зі слабшої і зроби сильнішою стільки ж»… Давай тільки це».

   The cue is the second line of the Target box while none of the movement's
   working sets is ticked. Cable Lateral Raise says nothing about one side in
   its name, so the catalogue list ONE_SIDE (domain/training.js) carries it; a
   one-arm cable row is caught by its name; a barbell bench press, both arms at
   once, has no cue. After the first ticked set the cue is gone. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const CUE={en:'Start with your weaker side, then match its reps with the stronger one',
  uk:'Почни зі слабшої сторони, а сильнішою зроби стільки ж повторів'};
const IDS=['s_cable_lateral_raise','s_single_arm_cable_row','s_bench_press'];
const cues=pg=>pg.evaluate(()=>[...document.querySelectorAll('.exblock')].map(b=>{
  const c=b.querySelector('.extarget .exweak');return c?c.textContent.trim():null}));

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    is(await pg.evaluate(ids=>ids.filter(id=>!exById(id)),IDS),[],'not in the catalogue');
    await pg.evaluate(ids=>{ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      ST.draft.entries=ids.map(id=>({exId:id,src:null,sets:[Object.assign(newSetFor('wr',''),{w:10,reps:12}),newSetFor('wr','')],note:'',rest:90,hint:null,ss:null,tgt:{w:10,reps:12,rir:3,lo:8,hi:12}}));
      save();TAB='train';NAV=[{screen:'log',params:{}}];render()},IDS);
    await pg.waitForSelector('.exblock');
    is(await pg.evaluate(()=>document.querySelectorAll('.exblock').length),3,'the logger did not draw the three movements');

    await t('Cable Lateral Raise and a one-arm row showed nothing about the weaker side; a bench press shows no cue · '+lang,async()=>{
      is(await cues(pg),[CUE[lang],CUE[lang],null]);
    });
    await t('the cue sits in the Target box, under the target line · '+lang,async()=>{
      const r=await pg.evaluate(()=>{const b=document.querySelector('.exblock .extarget');return[...b.children].map(x=>x.tagName+(x.className?'.'+x.className:''))});
      is(r,['B.num','SPAN.exweak']);
    });
    await t('after the first ticked set of Cable Lateral Raise its cue is gone, the row keeps its own · '+lang,async()=>{
      await pg.locator('.exblock').first().locator('.ck').first().click();
      await pg.waitForFunction(()=>ST.draft.entries[0].sets[0].done===true);
      await pg.waitForTimeout(200);
      const c=await cues(pg);
      is([c[0],c[1]],[null,CUE[lang]]);
    });
    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
