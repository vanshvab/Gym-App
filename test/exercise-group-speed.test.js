/* OVERHUMAN — opening a muscle group shows its exercises at once.
   @serial: measures time from a tap to the frame that shows it.

   Ivan, 15 Dec: «з пошуку вправ, коли ти заходиш в папку, саме групу, там де
   руку обираєш, вправи на біцепс, на тріцепс чи на щось інше, або на спину і
   так далі, воно лагало, був просто сірий екран чи щось довго думало».

   What it was: "Show N exercises" drew the list's sixty rows, each a masked
   mannequin, and Chrome styled, laid out, painted and layerized every one of
   them — the fifty below the fold too — while the grey sheet was still
   fading over the list (3190 elements restyled in one go for the biceps,
   4719 for the legs; 300–770 ms on this machine at 4× CPU). Every frame of
   the fade then layerized the sixty masks again (~100 ms each).

   iPhone 13, the CPU slowed four times (a phone, not this machine), the
   picker (logger → Add exercise) and the exercise list, both languages:
     - Arms → Biceps → Show: the first frame after the tap already has the
       biceps rows on screen — never an empty list or the grey sheet alone —
       and the first row is the first biceps exercise of the catalogue;
     - tap → that frame, the median of five, at most 180 ms: on a quiet
       machine the old code took a median of 155–220 ms (300–770 under
       load), the new one 100–155 (the exercise list redraws its whole
       screen, the picker only the list);
       entering a group (the parts sliding in) the same;
     - the grey sheet then fades off the list with no frame longer than
       100 ms (the old code: ~90–140 ms frames, the list stuck under grey);
     - the count that does not depend on how busy the machine is: with the
       whole Legs group (sixty rows), one style recalculation after Show
       touches no element of a row a screen or more below the fold (Chrome's own UpdateLayoutTree elementCount, as in
       logger-pad-speed). The old code restyled every row.

     node test/exercise-group-speed.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const BUDGET=180, FRAME=100;
const OPEN={
  pick:["window.__pick=function(){};window.__pickm='';window.__pickeq='';window.__pickn=0;NAV=[{screen:'search',params:{id:'exercise'}}]",'#sq'],
  ex:["window.__exm='';window.__exeq='';window.__exn=0;NAV=[{screen:'exList',params:{}}]",'.exqbtn']
};
/* A row of the list of movements: a kit row whose picture is an exercise
   thumbnail — the same on the old code and the new. */
const ROW='#slocal .k-row:has(>.k-pic .exthumb), .k-screen .k-row:has(>.k-pic .exthumb)';
/* A tap in the page, timed on the page's own clock: from the click to the
   end of the first frame drawn after it (a rAF, then a task after that
   frame's paint). The frame's verdict is read in that task. */
const tap=(pg,sel)=>pg.evaluate(([sel,ROW])=>new Promise(res=>{
  const el=document.querySelector(sel); if(!el)return res({err:'no '+sel});
  const t0=performance.now(); el.click();
  requestAnimationFrame(()=>setTimeout(()=>{
    const ms=performance.now()-t0;
    /* The list's first row, read in that frame: on screen and drawn (a row
       content-visibility has not drawn yet reports itself unseen). */
    const lst=document.querySelector(ROW), r=lst&&lst.getBoundingClientRect(), vh=(window.visualViewport||window).height;
    const lab=lst&&lst.querySelector('.k-label');
    res({ms,row:!!r&&r.bottom>0&&r.top<vh,drawn:!!lab&&lab.checkVisibility({contentVisibilityAuto:true})&&lab.getBoundingClientRect().width>0,
      first:lab?lab.textContent:null});
  },0));
}),[sel,ROW]);
const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    for(const ctx of ['pick','ex']){
      const at='iPhone 13 · CPU ×4 · '+lang+' · '+(ctx==='pick'?'picker':'exercise list');
      await P.screen(OPEN[ctx][0],OPEN[ctx][1]);
      /* The first biceps exercise, worked out from the catalogue by name
         order in the shown language — not read off the list on screen. */
      const want=await pg.evaluate(()=>{
        const l=searchEx('').filter(e=>(e.pri||[]).indexOf('biceps')>=0)
          .map(e=>exShown(e)).sort((a,b)=>a.localeCompare(b,LANGUAGE()==='en'?'en':'uk'));
        return l;
      });
      const cdp=await pg.context().newCDPSession(pg);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      const grp=[],show=[],fade=[];let last=null;
      for(let i=0;i<5;i++){
        await tap(pg,'.fltbar .flt');await pg.waitForTimeout(500);
        if(i)await pg.evaluate(()=>fltBack()),await pg.waitForTimeout(500);
        const g=await tap(pg,'#scrim .fltpane[data-p="0"] .flttile[data-v="arms"]');grp.push(g.ms);await pg.waitForTimeout(500);
        await tap(pg,'#scrim .fltparts .flttile[data-v="=biceps"]');await pg.waitForTimeout(300);
        last=await tap(pg,'#fltshow');show.push(last.ms);
        /* the fade of the sheet over the list: its longest frame */
        fade.push(await pg.evaluate(()=>new Promise(res=>{let prev=performance.now(),max=0;
          const f=()=>{const n=performance.now();max=Math.max(max,n-prev);prev=n;if(!SHEET)setTimeout(()=>res(max),0);else requestAnimationFrame(f)};
          requestAnimationFrame(f)})));
        await pg.waitForTimeout(500);
      }
      await t(at+': the first frame after Show has the biceps rows on screen, the first one first',async()=>{
        ok(!last.err,last.err);
        ok(last.row,'the first exercise row is not on screen in the first frame');
        ok(last.drawn,'the row on screen was not drawn in the first frame');
        ok(want.length>3,'the catalogue has '+want.length+' biceps exercises');
        is(last.first,want[0],'first row');
      });
      await t(at+': entering a group is on screen within '+BUDGET+' ms (median of 5)',async()=>{
        const m=med(grp);console.log('   group taps',grp.map(Math.round).join(' '),'ms');
        ok(m<=BUDGET,'median '+Math.round(m)+' ms');
      });
      await t(at+': Show puts the list on screen within '+BUDGET+' ms (median of 5)',async()=>{
        const m=med(show);console.log('   show taps',show.map(Math.round).join(' '),'ms');
        ok(m<=BUDGET,'median '+Math.round(m)+' ms');
      });
      await t(at+': the sheet fades off the list with no frame over '+FRAME+' ms (median of 5)',async()=>{
        const m=med(fade);console.log('   longest fade frames',fade.map(Math.round).join(' '),'ms');
        ok(m<=FRAME,'median '+Math.round(m)+' ms');
      });
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});

      await t(at+': Show restyles no row below the fold',async()=>{
        /* Legs, the whole group: sixty rows, most of them below the fold. */
        await pg.evaluate(()=>document.querySelector('.fltbar .flt').click());await pg.waitForTimeout(400);
        await pg.evaluate(()=>fltBack());await pg.waitForTimeout(400);
        await pg.evaluate(()=>document.querySelector('#scrim .fltpane[data-p="0"] .flttile[data-v="legs"]').click());await pg.waitForTimeout(600);
        const ev=[];const h=d=>ev.push(...d.value);cdp.on('Tracing.dataCollected',h);
        await cdp.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline',transferMode:'ReportEvents'});
        await pg.evaluate(()=>new Promise(res=>{document.querySelector('#fltshow').click();
          requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(res,50)))}));
        const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));
        await cdp.send('Tracing.end');await done;cdp.off('Tracing.dataCollected',h);
        const n=ev.filter(e=>e.name==='UpdateLayoutTree'&&e.ph==='X').map(e=>(e.args&&e.args.elementCount)||0);
        /* The elements of the page that are not inside a row below the fold:
           a recalculation larger than that reached into those rows. */
        const pg2=await pg.evaluate(ROW=>{
          const vh=(window.visualViewport||window).height;
          const rows=[...document.querySelectorAll(ROW)];
          const below=rows.filter(r=>r.getBoundingClientRect().top>2*vh);
          return {all:document.getElementsByTagName('*').length,rows:rows.length,below:below.length,
            belowEls:below.reduce((a,r)=>a+r.getElementsByTagName('*').length,0)};
        },ROW);
        ok(pg2.below>=25,'only '+pg2.below+' of '+pg2.rows+' rows are below the fold — the check needs a long list');
        const max=Math.max(0,...n), room=pg2.all-pg2.belowEls;
        console.log('   recalcs',n.length,'largest',max,'elements; page',pg2.all,'rows below the fold',pg2.below,'('+pg2.belowEls+' elements)');
        ok(n.length>0,'no style recalculation traced');
        ok(max<room,'one recalculation touched '+max+' elements; the page outside the rows below the fold has '+room);
      });
      await cdp.detach();
      await pg.evaluate(()=>{window.__pickm=window.__pickeq=window.__exm=window.__exeq='';FLTOPEN=null;if(SHEET)closeSheet()});
    }
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
