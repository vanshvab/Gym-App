/* OVERHUMAN — one activity's figures are never cut

   Seen on an iPhone SE, 22 Dec: the Time of a run read "27 min 1…" in the activity's sheet. On the history it was
   far more than that: the time and the pace on an iPhone 13 too, and in Ukrainian "1 год 21 …", "10,5 км/г…".
   Every activity of the Garmin history is opened, in both languages, on the three iPhones: no figure is cut, and
   the row is no wider than its sheet.

     node test/activity-sheet-fits.test.js                                      */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const ACTS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8')).acts.map((a,i)=>Object.assign({id:'f'+i},a));
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+' — '+(e&&e.message||e))}};
const ok=(c,m)=>{if(!c)throw new Error(m)};
(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',clock:'2025-02-27T12:00:00',page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true},
      state:'ST.settings.newDesign=true;ST.activities='+JSON.stringify(ACTS)});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    for(const [dev,w,h] of [['SE',375,667],['13',390,844],['Pro Max',430,932]]){
      await P.page.setViewportSize({width:w,height:h});
      await t(lang+' · '+dev+': "27 min 18 s" is read whole, and so is every other figure of every activity',async()=>{
        const r=await P.page.evaluate(()=>{const o={n:0,figures:0,sec:0,cut:[],wide:[]};
          for(const a of acts()){NAV=[];if(SHEET)closeSheet();actDetail(safeId(a.id));if(a.type!=='strength')render();
            /* a strength workout opens as a sheet, any other as a screen; a day on snow has tiles of its own (ui/snow.js) */
            const g=a.type==='strength'?document.querySelector('#scrim .actgrid'):document.querySelector(snowIs(a)?'#sn_tiles':'#view .actgrid');o.n++;
            const right=g.getBoundingClientRect().right+.5;if([...g.querySelectorAll('*')].some(e=>e.getBoundingClientRect().right>right))o.wide.push(g.textContent);
            g.querySelectorAll('b').forEach(b=>{o.figures++;if(/\d+ (min|хв) \d+ (s|с)$/.test(b.textContent))o.sec++;
              if(b.scrollWidth>b.clientWidth)o.cut.push(b.textContent)})}
          NAV=[];render();return o});
        ok(r.n===ACTS.length&&r.figures>r.n*3&&r.sec>100,'ASSUMPTION BROKEN: '+[r.n,r.figures,r.sec]);
        ok(!r.cut.length,r.cut.length+' cut: '+[...new Set(r.cut)].slice(0,6).join(' | '));
        ok(!r.wide.length,r.wide.length+' rows wider than the sheet: '+r.wide[0]);
      });
    }
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
