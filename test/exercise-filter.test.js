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
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:568},reducedMotion:'reduce'},
      wire:pg=>pg.context().route('**/test-photo.jpg',r=>r.fulfill({status:200,contentType:'image/jpeg',      // the thumbnail check's stand-in photo
        body:require('fs').readFileSync(require('path').join(__dirname,'fixtures','avatar-256.jpg'))}))});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    for(const ctx of ['ex','pick']){
      const open=async()=>{
        if(ctx==='ex')await P.screen("NAV=[{screen:'exList',params:{}}]",'.exqbtn');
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
          await P.page.evaluate(()=>closeSheet());
        }
        await reset(P);
      });
      /* The sculpted figure's tile (22 Dec) is one cell of a picture: lit when the cell the tile really shows — read
         back from its computed background — holds the body map's violet. */
      await P.page.waitForFunction("bplReady('part')");
      await P.page.evaluate(async()=>{const im=new Image();im.src=bplUrl('part-'+bplSex()+'-'+bplTheme());await im.decode();
        window.__lit=el=>{const s=getComputedStyle(el),z=s.backgroundSize.split(' ').map(parseFloat),q=s.backgroundPosition.split(' ').map(parseFloat);
          if(s.backgroundImage.indexOf('/part-')<0||z.some(v=>!(v>100)))return false;
          const w=im.width*100/z[0],h=im.height*100/z[1],c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
          g.drawImage(im,(im.width-w)*q[0]/100,(im.height-h)*q[1]/100,w,h,0,0,w,h);
          const d=g.getImageData(0,0,w,h).data;let n=0;for(let k=0;k<d.length;k+=4)if(d[k+3]>200&&d[k+2]-d[k+1]>35)n++;return n/(d.length/4)>0.04}});
      await t(tag+'every tile has a picture: a drawing in the body map\'s three tones, or the thing itself (stationPic, Ivan, 22 Dec: «Да, публікуємо всі»)',async()=>{
        for(const kind of ['m','eq']){
          for(const v of ['',...(kind==='m'?GROUPS_M:GROUPS_EQ)]){
            await P.page.evaluate(a=>{fltOpen(a.c,a.k);fltBack();if(a.v)fltTile(a.v);if(!document.querySelector('#scrim'))fltOpen(a.c,a.k)},{c:ctx,k:kind,v});
            const bad=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .flttile')].filter(b=>{
              const img=[...b.querySelectorAll('.fltfig .stpic img')].map(m=>m.getAttribute('src'));
              if(img.length)return!/^\/img\/eq\/gym\/([a-z]+)\.webp \/img\/eq\/gym\/\1-l\.webp$/.test(img.join(' '));
              const pic=b.querySelector('.fltfig .bpl-p');if(pic)return!window.__lit(pic);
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
            !(b.querySelector('.bpl-p')?window.__lit(b.querySelector('.bpl-p')):b.querySelector('g[fill="var(--bm-hi)"] path'))).map(b=>b.textContent.trim()));
          is(dark.join(','),'',g+': a part with nothing lit');
          /* No caption breaks inside a word or spills out of its tile. */
          const broken=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltcap')].filter(c=>{
            const r=document.createRange();r.selectNodeContents(c);const lines=new Set([...r.getClientRects()].map(x=>Math.round(x.top)));
            const words=c.textContent.trim().split(/\s+/).length;return lines.size>words||c.scrollWidth>c.clientWidth+1}).map(c=>c.textContent));
          is(broken.join(','),'',g+': a caption broken inside a word');
          await P.page.evaluate(()=>closeSheet());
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
        await P.page.evaluate(c=>{fltOpen(c,'m');fltBack();fltTile('chest')},ctx);
        const sel=await P.page.evaluate(()=>{
          const on=document.querySelector('#scrim .fltpane[data-p="0"] .flttile.on'), off=document.querySelector('#scrim .flttile:not(.on)');
          const lit=on.querySelector('g[fill="var(--bm-hi)"] path'),pic=on.querySelector('.bpl-p');
          return {onC:getComputedStyle(on).color,offC:getComputedStyle(off).color,ring:getComputedStyle(on).boxShadow,
            lit:pic?(window.__lit(pic)?'rgb(139, 92, 246)':'unlit'):getComputedStyle(lit).fill,pick:getComputedStyle(document.documentElement).getPropertyValue('--pick').trim()}});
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
        await P.page.evaluate(c=>{closeSheet();fltOpen(c,'m');fltTile('back')},ctx);
        is((await chips(P)).join(','),'All,Lats & upper back,Traps,Spinal erectors','a second "Back" under "Back" is the bug');
        await P.page.evaluate(()=>closeSheet());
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
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('back');fltApply()},ctx);
        is(await countOf(P,ctx),want.back,'Back (group)');
        await P.page.evaluate(c=>fltOpen(c,'m'),ctx);
        await P.page.evaluate(()=>{fltPick('=back');fltApply()});
        is(await countOf(P,ctx),want.lats,'the lats part');
        ok(!(await P.page.$('#scrim')),'Show applies and closes');
        await P.page.evaluate(c=>fltOpen(c,'m'),ctx);
        ok(await P.page.$('#scrim .fltparts .flttile.on'),'reopened, the sheet shows the chosen part among its group');
        await P.page.evaluate(()=>{fltPick('back');fltApply()});
        is(await countOf(P,ctx),want.back,'All back');
        await P.page.evaluate(c=>{fltOpen(c,'m');fltBack();fltTile('');fltApply()},ctx);
        is(await countOf(P,ctx),total,'All muscles');
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltTile('machine');fltApply()},ctx);
        is(await countOf(P,ctx),want.machG,'Machines (group)');
        await P.page.evaluate(c=>fltOpen(c,'eq'),ctx);
        await P.page.evaluate(()=>{fltPick('=machine');fltApply()});
        is(await countOf(P,ctx),want.mach,'the machine part');
        await P.page.evaluate(c=>{fltOpen(c,'eq');fltBack();fltTile('');fltApply()},ctx);
        is(await countOf(P,ctx),total,'All equipment');
      });
      await reset(P);
      await t(tag+'one sheet, never one over another; the button says how many it shows',async()=>{
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('legs')},ctx);
        is(await P.page.evaluate(()=>document.querySelectorAll('#scrim').length),1);
        const n=await P.value("exFilter(FLT['"+ctx+"'].q(),FLTOPEN.m,FLTOPEN.eq).length");
        const label=(await P.page.evaluate(()=>document.querySelector('#fltshow').textContent)).trim();
        ok(label.indexOf(String(n))>=0,'the button says '+JSON.stringify(label)+' but the list has '+n);
        await P.page.evaluate(()=>closeSheet());
      });
      await reset(P);
      await t(tag+'with nothing chosen, both filter buttons say their whole name on a small phone',async()=>{
        await reset(P);await open();
        const cut=await P.page.evaluate(()=>[...document.querySelectorAll('.fltbar .flt span')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent));
        is(cut.join('|'),'','cut off: «All equipment» in Ukrainian lost its end on an iPhone SE');
      });
      await t(tag+'a filter that is on can be cleared from the list, and its button fits a small phone',async()=>{
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('back');fltPick('=back');fltApply()},ctx);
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
      await t(tag+'a tap only chooses: the sheet stays, the list waits, the button counts as you go',async()=>{
        /* Ivan's video: Lats, Traps, Rear delts each closed the sheet and threw
           him back to the list. Expected counts are counted off the catalogue
           by hand-written rules, not through the matchers. */
        const want=await P.page.evaluate(()=>({sh:CAT.filter(e=>(e.pri||[]).some(m=>['fdelt','sdelt','rdelt','cuff'].indexOf(m)>=0)).length,
          rd:CAT.filter(e=>(e.pri||[]).indexOf('rdelt')>=0).length}));
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('shoulders')},ctx);
        await P.page.waitForTimeout(60);
        ok(await P.page.$('#scrim .fltsheet'),'choosing a group closed the sheet');
        is(await P.value("document.querySelector('#scrim .fltsheet').dataset.level"),'1','its parts did not slide in');
        is(await P.value("window['"+(ctx==='ex'?'__exm':'__pickm')+"']||''"),'','the list changed before Show');
        ok((await P.textOf('#fltshow')).indexOf(String(want.sh))>=0,'the button does not count the group: '+await P.textOf('#fltshow'));
        await P.page.evaluate(()=>fltPick('=rdelt'));
        ok(await P.page.$('#scrim .fltsheet'),'choosing a part closed the sheet');
        ok((await P.textOf('#fltshow')).indexOf(String(want.rd))>=0,'the button does not count the part');
        ok(await P.page.$('#scrim .fltparts .flttile.on[data-v="=rdelt"]'),'the chosen part is not marked');
        await P.page.evaluate(()=>closeSheet());
        is(await P.value("window['"+(ctx==='ex'?'__exm':'__pickm')+"']||''"),'','✕ must leave the list as it was');
        await P.page.evaluate(c=>{fltOpen(c,'m');fltTile('shoulders');fltPick('=rdelt');fltApply()},ctx);
        is(await P.value("window['"+(ctx==='ex'?'__exm':'__pickm')+"']"),'=rdelt','Show did not apply the choice');
        ok(!(await P.page.$('#scrim')),'Show did not close the sheet');
      });
      await t(tag+'the sheet keeps its height between the groups and the parts; it reopens on the choice with a way up',async()=>{
        await P.page.evaluate(c=>{fltOpen(c,'m')},ctx);
        is(await P.value("document.querySelector('#scrim .fltsheet').dataset.level"),'1','reopened, it is not on the parts of the chosen muscle');
        ok(await P.page.$('#scrim .fltpane[data-p="1"] .flthead button'),'no way up from the parts');
        const h=()=>P.value("Math.round(document.querySelector('#scrim .sheet').getBoundingClientRect().height)");
        const y=()=>P.value("Math.round(document.querySelector('#fltshow').getBoundingClientRect().top)");
        const h1=await h(), y1=await y();
        for(const g of ['','back','arms','core','legs','chest']){
          await P.page.evaluate(()=>fltBack());await P.page.waitForTimeout(40);
          if(g)await P.page.evaluate(g=>fltTile(g),g);
          await P.page.waitForTimeout(40);
          is(await h(),h1,'the sheet changed height at '+(g||'groups'));
          is(await y(),y1,'the button moved at '+(g||'groups'));
        }
        const pane=await P.value("[...document.querySelectorAll('#scrim .fltpane')].map(p=>p.inert).join(',')");
        ok(pane==='true,false'||pane==='false,true','both levels are reachable at once: '+pane);
        await P.page.evaluate(()=>closeSheet());
      });
      /* Ivan, 23 Dec, Machines ticked in the Equipment sheet: «Не можу скасувати вибір», «Треба перестрибувати обов'язково
         на щось інше». Real taps on the ticked tile, on both levels. */
      await t(tag+'a ticked tile tapped again is let go: a part gives its group back, "All" and a group give everything',async()=>{
        const st=()=>P.page.evaluate(()=>({eq:FLTOPEN.eq,level:document.querySelector('#scrim .fltsheet').dataset.level,
          on:[...document.querySelectorAll('#scrim .fltpane:not([inert]) .flttile.on')].map(b=>b.dataset.v),
          n:+document.querySelector('#fltshow').textContent.replace(/\D/g,'')}));
        const tap=async(pane,v)=>{await P.page.click('#scrim .fltpane[data-p="'+pane+'"] .flttile[data-v="'+v+'"]');await P.page.waitForTimeout(80)};
        await reset(P);await P.page.evaluate(c=>fltOpen(c,'eq'),ctx);await P.page.waitForTimeout(350);
        const all=(await st()).n;
        await tap(0,'machine');await tap(1,'=cable');is((await st()).eq,'=cable');
        await tap(1,'=cable');let s=await st();is(s.eq,'machine','the part let go');is(s.on.join(),'machine');is(s.level,'1');
        await tap(1,'machine');s=await st();is(s.eq,'','the group let go');is(s.level,'0','up at the groups');is(s.on.join(),'','All is ticked: its value is empty');is(s.n,all,'the button counts everything');
        await tap(0,'band');is((await st()).eq,'band');await tap(0,'band');is((await st()).eq,'','a group without parts');
        await tap(0,'machine');await tap(1,'=cable');await P.page.click('#scrim .flthead .iconbtn');await P.page.waitForTimeout(80);
        await tap(0,'machine');s=await st();is(s.eq,'','a group ticked by its part');is(s.level,'0');
        await P.page.click('#fltshow');await P.page.waitForTimeout(300);
        is(await P.value(ctx==='ex'?"window.__exeq||''":"window.__pickeq||''"),'','the list is no longer filtered');
        await reset(P);
      });
      await t(tag+'every tile counts with the other filter; a tile that would give nothing is dimmed and cannot be chosen',async()=>{
        await reset(P);
        await P.page.evaluate(c=>{const k=FLT[c];window[k.eq]='=barbell';fltOpen(c,'m');fltTile('shoulders')},ctx);
        const tiles=await P.page.evaluate(()=>[...document.querySelectorAll('#scrim .fltparts .flttile')].map(b=>({v:b.dataset.v,n:b.querySelector('.fltn').textContent,off:b.disabled})));
        const want=await P.page.evaluate(()=>{const by=k=>CAT.filter(e=>e.eq==='barbell'&&(e.pri||[]).indexOf(k)>=0).length;
          return {fdelt:by('fdelt'),sdelt:by('sdelt'),rdelt:by('rdelt'),cuff:by('cuff')}});
        tiles.filter(x=>x.v.charAt(0)==='=').forEach(x=>{
          const k=x.v.slice(1);
          is(x.n.replace(/\D/g,''),String(want[k]),k+' count with Barbell');
          is(x.off,want[k]===0,k+': a tile with '+want[k]+' must '+(want[k]?'':'not ')+'be choosable');
        });
        ok(Object.values(want).some(n=>n===0),'premise: some shoulder part has no barbell exercise');
        await P.page.evaluate(()=>closeSheet());
      });
      await t(tag+'nothing found with both filters says which one to remove and how many that gives',async()=>{
        await reset(P);
        await P.page.evaluate(c=>{const k=FLT[c];window[k.m]='=rdelt';window[k.eq]='=barbell';k.draw()},ctx);
        const want=await P.page.evaluate(()=>({noEq:CAT.filter(e=>(e.pri||[]).indexOf('rdelt')>=0).length,
          noM:CAT.filter(e=>e.eq==='barbell').length,both:CAT.filter(e=>e.eq==='barbell'&&(e.pri||[]).indexOf('rdelt')>=0).length}));
        if(want.both){ok(true);return}
        const btns=await P.page.evaluate(()=>[...document.querySelectorAll('.k-btn')].map(b=>b.textContent));
        ok(btns.some(b=>b.indexOf(String(want.noEq))>=0),'no "remove Barbell — '+want.noEq+'" in '+JSON.stringify(btns));
        ok(btns.some(b=>b.indexOf(String(want.noM))>=0),'no "remove Rear delts — '+want.noM+'" in '+JSON.stringify(btns));
        await P.page.evaluate(n=>[...document.querySelectorAll('.k-btn')].find(b=>b.textContent.indexOf(String(n))>=0).click(),want.noEq);
        await P.page.waitForTimeout(60);
        is(await countOf(P,ctx),want.noEq,'the rescue did not leave the list it promised');
        await reset(P);
      });
      await reset(P);
    }
    await t(lang+': a row shows the movement\'s muscle on the mannequin, from one shared picture',async()=>{
      await reset(P);
      await P.screen("NAV=[{screen:'exList',params:{}}]",'.exqbtn');
      const r=await P.page.evaluate(()=>{
        const rows=[...document.querySelectorAll('.k-list .k-row')];
        /* lit: pieces of the picture laid over the body — a tile of one layer is the body with nothing lit */
        const lit=rows.filter(rw=>{const f=rw.querySelector('.exthumb.mt .bpl-t');return f&&f.style.backgroundPosition.split(',').length>1});
        /* A movement that names no muscle (a warm-up, a stretch, jumping jacks) shows what it is instead, or the body unlit. */
        const none=rows.filter(rw=>!rw.querySelector('.exthumb').getAttribute('aria-label')).length;
        /* the 8 movements whose own icon Ivan approved, 28 Dec (EX_ICON_OWN): the picture of the movement, not the lit body */
        const own=rows.filter(rw=>rw.querySelector('.exthumb img.exown')).length;
        const from=[...new Set(rows.map(rw=>rw.querySelector('.exthumb .bpl-t')).filter(Boolean).map(f=>getComputedStyle(f).getPropertyValue('--bpl')))];
        const heavy=rows.filter(rw=>rw.querySelector('.exthumb').innerHTML.length>1500).length;
        const noMus=CAT.filter(e=>!(e.pri||[]).some(k=>MUS[k]))[0];
        return {rows:rows.length,lit:lit.length,none,own,from,heavy,noMus:noMus?exPic(noMus,48):''};
      });
      ok(r.rows>=40,'premise: a page of rows ('+r.rows+')');
      is(r.lit,r.rows-r.none-r.own,'rows with their muscle lit ('+r.own+' show their own icon)');
      ok(r.none<r.rows/2,'premise: most rows name a muscle ('+r.none+' of '+r.rows+' do not)');
      is(r.from.length,1,'all from one picture: '+r.from);
      is(r.heavy,0,'a row carries the drawing itself instead of pointing at it');
      if(r.noMus)ok(/exart/.test(r.noMus)&&!/bpl-t/.test(r.noMus),'a movement with no muscle shows its equipment');
    });
    await t(lang+': a thumbnail is a photo or the mannequin, never both at once',async()=>{
      /* Ivan, the logger, 7 Dec: the photo with a see-through violet mannequin
         over it. A real JPEG from the fixtures stands in for the photo host. */
      const id=await P.page.evaluate(()=>CAT.find(e=>EXIMG[e.id]&&(e.pri||[]).some(k=>MUS[k])).id);
      await P.page.evaluate(id=>{const d=document.createElement('div');d.id='thtest';
        d.style.cssText='position:fixed;left:20px;top:20px;z-index:200';
        /* The photos are switched off since 15 Dec (Ivan: «Всюди поки має бути манекен»); this checks the photo
           branch that waits for his word, so it turns the switch on for this one thumbnail and back off. */
        const e=exById(id);EX_THUMB_PHOTO=true;try{d.innerHTML=exPic(e,56).replace(/src="[^"]+"/,'src="/test-photo.jpg"')}finally{EX_THUMB_PHOTO=false}document.body.appendChild(d)},id);
      await P.page.waitForFunction(()=>{const i=document.querySelector('#thtest img');return !i||i.complete},null,{timeout:5000});
      await P.page.waitForTimeout(80);
      const r=await P.page.evaluate(()=>{const box=document.querySelector('#thtest .exthumb'),b=box.getBoundingClientRect();
        const top=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
        const fig=box.querySelector('i');
        return {img:!!box.querySelector('img'),top:top&&top.tagName,figShown:fig?getComputedStyle(fig).display!=='none':false}});
      ok(r.img,'premise: the photo loaded');
      is(r.top,'IMG','what is seen in the middle of the thumbnail');
      is(r.figShown,false,'the mannequin is still there under the photo');
      await P.page.evaluate(()=>document.getElementById('thtest').remove());
    });
    ok(P.clean(),'page errors: '+P.errors.join(' | '));
    await P.close();
  }
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
