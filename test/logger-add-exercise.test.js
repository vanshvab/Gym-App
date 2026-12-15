/* OVERHUMAN — coming back to the workout logger from "Add exercise".

   Ivan, 15 Dec: «Коли додаєш вправу завжди гортає сторінку в сами верх,
   замість того щоб залишитись там де було/ опуститись вниз на додану вправу».
   The logger remembered its scroll only after the search had locked the page
   (a screen's height, so a scroll of 0), and came back at its very top.

   On iPhone 13, both languages, a real workout from the seed:
     - picking a movement brings the logger back where it was, then down to
       the movement just added: its header and first set row in sight, between
       the header and the tab bar — and on the way never at the top;
     - Back from the search with nothing picked is the same place, exactly;
     - Back from the swap screen is the same place, exactly. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const SETUP=()=>{
  ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
  save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
};
/* The "Add exercise" button and the place the logger is scrolled to. */
const ADDBTN='#view button[onclick^="pickExercise("]';

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, at='13 · '+lang;
    await pg.evaluate(SETUP);await pg.waitForTimeout(300);
    const toAdd=async()=>{
      await pg.evaluate(()=>{TAB='train';NAV=[{screen:'log',params:{}}];render()});
      await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),ADDBTN);await pg.waitForTimeout(200);
      return pg.evaluate(()=>scrollY);
    };
    /* Every frame's scroll once the logger is back, to see the way down as well as where it ends. */
    const watch=()=>pg.evaluate(()=>{window.__ys=[];let k=0;const f=()=>{if(NAV.length&&NAV[NAV.length-1].screen==='log')__ys.push(Math.round(scrollY));if(++k<90)requestAnimationFrame(f)};requestAnimationFrame(f)});

    await t('adding an exercise threw the logger to the very top: it comes back where it was and goes down to the new movement · '+at,async()=>{
      const y0=await toAdd();
      ok(y0>800,'the logger is not scrolled far enough to judge: '+y0);
      const n0=await pg.evaluate(()=>ST.draft.entries.length);
      await pg.tap(ADDBTN);await pg.waitForTimeout(500);
      is(await pg.evaluate(()=>NAV[NAV.length-1].screen),'search','the search did not open');
      await watch();
      await pg.tap('#slocal [onclick^="pickTake("]');await pg.waitForTimeout(1500);
      const r=await pg.evaluate(()=>{
        const ei=ST.draft.entries.length-1, hd=document.querySelector('.exhead[data-ei="'+ei+'"]'), row=document.getElementById('sw_'+ei+'_0')||document.getElementById('sr_'+ei+'_0');
        const top=document.querySelector('.appbar').getBoundingClientRect().bottom, tb=document.getElementById('tabbar').getBoundingClientRect().top;
        return{n:ST.draft.entries.length,screen:NAV[NAV.length-1].screen,ys:__ys,y:scrollY,
          h:hd.getBoundingClientRect().top,r:row.closest('.setrow').getBoundingClientRect().bottom,top,tb}});
      is([r.n,r.screen],[n0+1,'log'],'the movement was not added');
      ok(r.ys.length>=10,'too few frames of the logger to judge: '+r.ys.length);
      ok(r.ys.every(y=>y>=y0-1),'on the way back the logger was at '+Math.min(...r.ys)+', above where it was ('+y0+'): '+r.ys.slice(0,12).join(','));
      ok(r.y>=y0-1,'it ended at '+r.y+', above where it was ('+y0+')');
      ok(r.h>=r.top-0.5&&r.r<=r.tb+0.5,'the new movement is not in sight: header at '+Math.round(r.h)+', first set ends at '+Math.round(r.r)+', free part '+Math.round(r.top)+'…'+Math.round(r.tb));
    });
    await t('Back from the exercise search with nothing picked is exactly where the logger was · '+at,async()=>{
      const y0=await toAdd();
      await pg.tap(ADDBTN);await pg.waitForTimeout(500);
      await pg.tap('.srchback');await pg.waitForTimeout(600);
      is([await pg.evaluate(()=>NAV[NAV.length-1].screen),await pg.evaluate(()=>scrollY)],['log',y0]);
    });
    await t('Back from swapping a movement is exactly where the logger was · '+at,async()=>{
      const y0=await toAdd();
      await pg.evaluate(()=>go('swap',{ei:0}));await pg.waitForTimeout(500);
      is(await pg.evaluate(()=>NAV[NAV.length-1].screen),'swap','the swap screen did not open');
      await pg.evaluate(()=>back());await pg.waitForTimeout(600);
      is([await pg.evaluate(()=>NAV[NAV.length-1].screen),await pg.evaluate(()=>scrollY)],['log',y0]);
    });
    await t('nothing threw · '+at,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
