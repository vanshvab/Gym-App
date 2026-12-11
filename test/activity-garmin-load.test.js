/* OVERHUMAN — an activity's sheet does not pass Garmin's number off as the app's Load

   What was on screen: the activity sheet printed Garmin's own "training
   load" (activityTrainingLoad, kept as `a.load` by domain/garmin.js) under
   the word "Load" / "Навантаження" — the name of the app's own model
   (docs/redesign/load-model.md 2.1, L12: Garmin's number is shown as
   "Garmin", never as the model's Load). The owner's 75-min run of
   2025-01-05 (real fixture, dates moved back 210 days) read "Load 192";
   the app's Load of that run is 97.2 (test/train-load-real.test.js), so the
   person saw two different numbers under one name on two screens.

   Expected, from the fixture record itself: the cell holding 192 is named
   "Garmin load" in English and "Навантаження Garmin" in Ukrainian; no cell
   is named the bare model word.

     node test/activity-garmin-load.test.js                                 */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
const RUN=FIX.acts.find(a=>a.date==='2025-01-05'&&a.type==='run');

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'none',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
    try{
      await t(lang+': the fixture run is the one with Garmin load 192',async()=>{ok(RUN&&RUN.load===192,'fixture run not found or changed: '+JSON.stringify(RUN&&RUN.load))});
      await P.screen("NAV=[];TAB='me'",'#view');
      const cells=await P.page.evaluate(a=>{
        ST.activities=[Object.assign({id:'g1'},a)];save();
        actDetail(safeId('g1'));
        return[...document.querySelectorAll('#scrim .actgrid > div')].map(d=>({l:d.querySelector('span').textContent.trim(),v:d.querySelector('b').textContent.trim()}));
      },RUN);
      const want=lang==='en'?'Garmin load':'Навантаження Garmin', bare=lang==='en'?/^Load$/i:/^Навантаження$/;
      await t(lang+': the cell with 192 is named "'+want+'"',async()=>{
        const c=cells.find(x=>x.v==='192');
        ok(c,'no cell shows 192: '+JSON.stringify(cells));
        ok(c.l===want,'the cell with Garmin\'s 192 is named "'+c.l+'"');
      });
      await t(lang+': no cell carries the bare word of the app\'s own Load',async()=>{
        const c=cells.find(x=>bare.test(x.l));
        ok(!c,'"'+(c&&c.l)+'" '+(c&&c.v));
      });
    }finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
