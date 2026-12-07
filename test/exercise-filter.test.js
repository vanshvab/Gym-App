/* The exercise filters, opened (screen-exercise.js fltSheet).

   What Ivan saw, English build: the equipment filter listed «Гиря», «Диск»,
   «Тренажер» and «Block» (the app says Cable), and the muscle filter had a
   "Back" under "Back" that gave the whole group.

   Why test/ui-en.test.js did not catch it: it draws every screen in its
   resting state, and the filter's options were behind a tap, in a panel that
   was never open. A check that never opens the thing cannot see inside it. So
   this opens every option of both filters, in the list and in the picker, in
   both languages, and reads what it says and what it does.

   Expected names are written out here from the English catalogue naming
   (EQ_EN and the muscle names in data/strings/mus.js), not read back from the
   functions under test.

     node test/exercise-filter.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const CYR=/[Ѐ-ӿ]/, LAT=/[A-Za-z]{3,}/;
const EQ_PARTS={free:['barbell','dumbbell','kettlebell','plate'],machine:['machine','cable','smith']};
const EN_EQ={barbell:'Barbell',dumbbell:'Dumbbell',kettlebell:'Kettlebell',plate:'Plate',machine:'Machine',cable:'Cable',smith:'Smith machine'};
const MUS_PARTS={back:['back','traps','erectors'],shoulders:['fdelt','sdelt','rdelt','cuff'],arms:['biceps','triceps','forearm'],
  legs:['quads','hams','glutes','calves','abduct','adduct','tibialis'],core:['abs','obliques']};
const GROUPS_M=['chest','back','shoulders','arms','legs','core','neck'], GROUPS_EQ=['free','machine','own','band','other'];

/* The sheet's own text: every visible text node, the buttons and the headings. */
const sheetText=p=>p.page.evaluate(()=>{
  const o=[],w=document.createTreeWalker(document.querySelector('#scrim'),NodeFilter.SHOW_TEXT);
  let n;while(n=w.nextNode()){const s=n.nodeValue.trim();if(s)o.push(s)}return o});
const chips=p=>p.page.evaluate(()=>[...document.querySelectorAll('#scrim .k-chip')].map(b=>b.textContent.trim()));
const reset=p=>p.page.evaluate(()=>{window.__exm=window.__exeq=window.__pickm=window.__pickeq='';FLTOPEN=null;closeSheet()});
const countOf=(p,ctx)=>p.value(ctx==='ex'
  ?"exFilter(window.__exq||'',window.__exm||'',window.__exeq||'').length"
  :"exFilter('',window.__pickm||'',window.__pickeq||'').length");

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:568}}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    for(const ctx of ['ex','pick']){
      const open=async()=>{
        if(ctx==='ex')await P.screen("NAV=[{screen:'exList',params:{}}]",'#exq');
        else await P.screen("window.__pick=function(){};window.__pickm='';window.__pickeq='';window.__pickn=0;NAV=[{screen:'search',params:{id:'exercise'}}]",'#sq');
      };
      await open();
      const tag=lang+'/'+ctx+': ';
      await t(tag+'no sheet text in the wrong script, in every state of both filters',async()=>{
        const states=[];
        for(const kind of ['m','eq']){
          const groups=kind==='m'?GROUPS_M:GROUPS_EQ;
          states.push([kind,'']);
          groups.forEach(g=>states.push([kind,g]));
        }
        for(const [kind,v] of states){
          await P.page.evaluate(a=>{fltOpen(a.c,a.k);if(a.v)fltTile(a.v)},{c:ctx,k:kind,v});
          await P.page.waitForTimeout(60);
          if(!(await P.page.$('#scrim .sheetc'))){ok(!v||(kind==='m'?!MUS_PARTS[v]:!EQ_PARTS[v]),'the sheet closed on '+v+' which has parts');continue}
          const txt=(await sheetText(P)).join(' | ');
          if(lang==='en')ok(!CYR.test(txt),kind+' '+(v||'all')+' shows Ukrainian: '+txt);
          else ok(!LAT.test(txt.replace(/\d+/g,'')),kind+' '+(v||'all')+' shows English: '+txt);
          await P.page.evaluate(()=>fltDone());
        }
      });
      await t(tag+'the parts are named as the reader expects',async()=>{
        if(lang!=='en')return;
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltTile('free')},ctx);
        is((await chips(P)).join(','),'All,Barbell,Dumbbell,Kettlebell,Plate');
        await P.page.evaluate(()=>fltTile('machine'));
        is((await chips(P)).join(','),'All,Machine,Cable,Smith machine','Block must read Cable');
        await P.page.evaluate(c=>{fltDone();fltOpen(c,'m');fltTile('back')},ctx);
        is((await chips(P)).join(','),'All,Lats & upper back,Traps,Spinal erectors','a second "Back" under "Back" is the bug');
        await P.page.evaluate(()=>fltDone());
      });
      await reset(P);
      await t(tag+'a part narrows to that part alone, and "All" back to the group',async()=>{
        const total=await P.value("CAT.length");
        /* Counted off the catalogue by hand, not through the matchers. */
        const want=await P.page.evaluate(()=>({
          lats:CAT.filter(e=>(e.pri||[]).indexOf('back')>=0).length,
          back:CAT.filter(e=>(e.pri||[]).some(m=>['back','traps','erectors'].indexOf(m)>=0)).length,
          mach:CAT.filter(e=>e.eq==='machine').length,
          machG:CAT.filter(e=>['machine','cable','smith'].indexOf(e.eq)>=0).length}));
        ok(want.lats<want.back&&want.mach<want.machG,'the premise: the catalogue has both');
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('back')},ctx);
        is(await countOf(P,ctx),want.back,'Back (group)');
        await P.page.evaluate(()=>fltSub('=back'));
        is(await countOf(P,ctx),want.lats,'the lats part');
        await P.page.evaluate(()=>fltSub('back'));
        is(await countOf(P,ctx),want.back,'All back');
        await P.page.evaluate(()=>fltTile(''));
        is(await countOf(P,ctx),total,'All muscles');
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltTile('machine')},ctx);
        is(await countOf(P,ctx),want.machG,'Machines (group)');
        await P.page.evaluate(()=>fltSub('=machine'));
        is(await countOf(P,ctx),want.mach,'the machine part');
        await P.page.evaluate(()=>fltTile(''));
        is(await countOf(P,ctx),total,'All equipment');
        ok(!(await P.page.$('#scrim')),'"All" closes the sheet');
      });
      await reset(P);
      await t(tag+'one sheet, never one over another; the button says how many it shows',async()=>{
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('legs')},ctx);
        is(await P.page.evaluate(()=>document.querySelectorAll('#scrim').length),1);
        const n=await countOf(P,ctx);
        const label=(await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .sheetc button')].pop().textContent)).trim();
        ok(label.indexOf(String(n))>=0,'the button says '+JSON.stringify(label)+' but the list has '+n);
        await P.page.evaluate(()=>{fltTile('');});
      });
      await reset(P);
      await t(tag+'with nothing chosen, both filter buttons say their whole name on a small phone',async()=>{
        await reset(P);await open();
        const cut=await P.page.evaluate(()=>[...document.querySelectorAll('.fltbar .flt span')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent));
        is(cut.join('|'),'','cut off: «All equipment» in Ukrainian lost its end on an iPhone SE');
      });
      await t(tag+'a filter that is on can be cleared from the list, and its button fits a small phone',async()=>{
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('back');fltSub('=back');fltDone()},ctx);
        const fits=await P.page.evaluate(()=>{const b=document.querySelector('.flt.on span');return b.scrollWidth<=b.clientWidth+1});
        ok(fits,'the label of the lats button is cut off: it must be short enough for the button');
        ok(await P.page.$('.fltclear'),'no way to clear the filter from the list');
        const total=await P.value("CAT.length");
        await P.page.evaluate(()=>document.querySelector('.fltclear').click());
        await P.page.waitForTimeout(80);
        is(await countOf(P,ctx),total,'cleared');
        ok(!(await P.page.$('.fltclear')),'the clear control stays after clearing');
      });
      await reset(P);
    }
    ok(P.clean(),'page errors: '+P.errors.join(' | '));
    await P.close();
  }
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
