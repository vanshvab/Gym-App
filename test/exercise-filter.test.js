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
/* The parts of an open group: the captions of its tiles. */
const chips=p=>p.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltparts .fltcap')].map(b=>b.textContent.trim()));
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
          await P.page.evaluate(a=>{fltOpen(a.c,a.k);fltBack();if(a.v)fltTile(a.v)},{c:ctx,k:kind,v});
          await P.page.waitForTimeout(60);
          if(!(await P.page.$('#scrim .sheetc'))){ok(!v||(kind==='m'?!MUS_PARTS[v]:!EQ_PARTS[v]),'the sheet closed on '+v+' which has parts');continue}
          const txt=(await sheetText(P)).join(' | ');
          if(lang==='en')ok(!CYR.test(txt),kind+' '+(v||'all')+' shows Ukrainian: '+txt);
          else ok(!LAT.test(txt.replace(/\d+/g,'')),kind+' '+(v||'all')+' shows English: '+txt);
          await P.page.evaluate(()=>fltDone());
        }
        await reset(P);
      });
      await t(tag+'every tile has a picture, and the equipment is drawn in the body map\'s three tones',async()=>{
        for(const kind of ['m','eq']){
          for(const v of ['',...(kind==='m'?GROUPS_M:GROUPS_EQ)]){
            await P.page.evaluate(a=>{fltOpen(a.c,a.k);fltBack();if(a.v)fltTile(a.v);if(!document.querySelector('#scrim'))fltOpen(a.c,a.k)},{c:ctx,k:kind,v});
            const bad=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .flttile')].filter(b=>{
              const svg=b.querySelector('.fltfig svg');if(!svg)return true;
              const fills=[...svg.querySelectorAll('[fill],[stroke]')].map(e=>(e.getAttribute('fill')||'')+(e.getAttribute('stroke')||''));
              return !fills.some(f=>/--bm-hi/.test(f))||fills.some(f=>/#[0-9a-f]{3}/i.test(f));
            }).map(b=>b.textContent.trim()));
            is(bad.join(','),'',kind+' '+(v||'all')+': a tile with no picture, no lit part, or a fixed colour');
          }
          await reset(P);
        }
        /* Every muscle part shows its muscle lit. A rear delt, a glute and an
           abductor drew the front of the body with nothing lit on it: their
           drawn shapes serve two groups each and the side was chosen as if they
           served one. Counted on the drawing itself: a lit layer is a path in
           the --bm-hi group. */
        for(const g of Object.keys(MUS_PARTS)){
          await P.page.evaluate(a=>{fltOpen(a.c,'m');fltBack();fltTile(a.g)},{c:ctx,g});
          const dark=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltparts .flttile')].filter(b=>
            !b.querySelector('g[fill="var(--bm-hi)"] path')).map(b=>b.textContent.trim()));
          is(dark.join(','),'',g+': a part with nothing lit');
          /* No caption breaks inside a word or spills out of its tile. */
          const broken=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltcap')].filter(c=>{
            const r=document.createRange();r.selectNodeContents(c);const lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top)));
            const words=c.textContent.trim().split(/\s+/).length;return lines.size>words||c.scrollWidth>c.clientWidth+1}).map(c=>c.textContent));
          is(broken.join(','),'',g+': a caption broken inside a word');
          await P.page.evaluate(()=>fltDone());
        }
        /* Every tone of a picture is solid: a translucent tone laid over the lit
           part vanished into it (the plate drew as a plain white disc). */
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltBack();fltTile('free')},ctx);
        const see=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltfig')].flatMap(f=>
          ['--bm-sil','--bm-base'].map(v=>{const d=document.createElement('i');d.style.color='var('+v+')';f.appendChild(d);
            const c=getComputedStyle(d).color;d.remove();return c})).filter(c=>/rgba|\/ 0\.|, 0\.\d+\)$/.test(c)));
        is(see.join(' | '),'','translucent tone');
        await reset(P);
        /* Chosen is violet, not inverted: the tile keeps its text colour, gets a
           violet edge, and only the lit part of its picture turns violet.
           Ivan: "use violet, not inversion". The violet is the body map's
           #8B5CF6, read from the stylesheet's token, not invented here. */
        await P.page.evaluate(c=>{fltOpen(c,'m');fltBack()},ctx);
        const sel=await P.page.evaluate(()=>{
          const on=document.querySelector('#scrim .flttile.on'), off=document.querySelector('#scrim .flttile:not(.on)');
          const lit=on.querySelector('g[fill="var(--bm-hi)"] path');
          return {onC:getComputedStyle(on).color,offC:getComputedStyle(off).color,ring:getComputedStyle(on).boxShadow,
            lit:getComputedStyle(lit).fill,pick:getComputedStyle(document.documentElement).getPropertyValue('--pick').trim()}});
        is(sel.onC,sel.offC,'the chosen tile inverted its colours');
        ok(/139, 92, 246/.test(sel.ring),'no violet edge: '+sel.ring);
        is(sel.lit,'rgb(139, 92, 246)','the lit muscle of the chosen tile');
        await reset(P);
        /* no two equipment pictures alike */
        const arts=await P.page.evaluate(()=>{const k=['all','free','machine','own','band','other','barbell','dumbbell','kettlebell','plate','cable','smith'];
          return k.map(x=>eqArt(x))});
        is(new Set(arts).size,arts.length,'two equipment tiles share one picture');
      });
      await t(tag+'the parts are named as the reader expects',async()=>{
        if(lang!=='en')return;
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltTile('free')},ctx);
        is((await chips(P)).join(','),'All,Barbell,Dumbbell,Kettlebell,Plate');
        await P.page.evaluate(()=>{fltBack();fltTile('machine')});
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
        await P.page.evaluate(()=>fltPart('=back'));
        is(await countOf(P,ctx),want.lats,'the lats part');
        ok(!(await P.page.$('#scrim')),'a part is the last step: the sheet closes');
        await P.page.evaluate(c=>fltOpen(c,'m'),ctx);
        ok(await P.page.$('#scrim .fltparts .flttile.on'),'reopened, the sheet shows the chosen part among its group');
        await P.page.evaluate(()=>fltPart('back'));
        is(await countOf(P,ctx),want.back,'All back');
        await P.page.evaluate(c=>{fltOpen(c,'m');fltBack();fltTile('')},ctx);
        is(await countOf(P,ctx),total,'All muscles');
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltTile('machine')},ctx);
        is(await countOf(P,ctx),want.machG,'Machines (group)');
        await P.page.evaluate(()=>fltPart('=machine'));
        is(await countOf(P,ctx),want.mach,'the machine part');
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltBack();fltTile('')},ctx);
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
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('back');fltPart('=back')},ctx);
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
