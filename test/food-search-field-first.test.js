/* OVERHUMAN — opening food search puts the cursor in the field, and nothing big sits next to it to tap by mistake

   Ivan, 20 Dec: «На цьому екрані я постійно тикаю на "Створити страву"
   замість того щоб знайти продукт. Пошук продуктів взагалі трохи як
   схований, заблюрений вгорі. Треба зробити у фокусі пошук продукту, а
   додавання страви додати як опцію в стилі «своя страва»». His pick of the
   pictures, variant C: «Сі давай».

   What he saw: the field was the same grey as four tall tiles beside it, its
   placeholder at 4.6:1, and a full-width "Create a dish" row a little lower
   that his thumb kept landing on. Here, through the running app on an
   iPhone 13, in English and Ukrainian:
     · a real tap on the food tab's add button opens the search with the caret
       in the field (the keyboard comes up with it on a phone);
     · the field is 52 px tall and nothing under it is anywhere near its size:
       the ways in are 44 px buttons, two by two, each under half its area;
     · nothing on the search screen opens a dish — that is Own → Own dish;
     · the barcode sits in the field's own slot while it is empty, the ✕
       takes the slot once there is text, and the field keeps its width;
     · the barcode also stands right beside the label and opens the same scanner
       (Ivan, 22 Dec: «штрих-код також треба додати біля лейбл. Лишити сканер з
       пошуку і ще раз продублювати його біля лейбл»), no name cut off;
     · dragging the list lowers the keyboard;
     · Own is a short choice of two: own food, own dish.

     node test/food-search-field-first.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m)}

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-20T13:00:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    await ev(()=>{ST.food.view='meals'; /* a meal's own + is under By meal: the strip above the hours is gone (Ivan, 22 Dec) */NAV=[];setTab('food');render()});
    await P.settled();
    const add='#view button[onclick^="addToMeal"]';
    if(!(await pg.$(add)))throw new Error('ASSUMPTION BROKEN — the food tab has no add button '+add);
    await P.tap(add);
    if(!(await ev(()=>NAV.length&&NAV[NAV.length-1].screen==='search'&&SEARCH_ID==='food')))
      throw new Error('ASSUMPTION BROKEN — the tap did not open the food search');

    await t(lang+': opening food search puts the cursor in the field',async()=>{
      eq(await ev(()=>document.activeElement&&document.activeElement.id),'sq','the focused element');
    });

    await t(lang+': nothing big sits next to the field to tap by mistake',async()=>{
      const m=await ev(()=>{
        const f=document.querySelector('.srch .searchbox').getBoundingClientRect();
        const others=[...document.querySelectorAll('.srchead button')].filter(b=>!b.closest('.searchbox')&&!b.classList.contains('srchback'))
          .map(b=>{const r=b.getBoundingClientRect();return{h:Math.round(r.height),a:Math.round(r.width*r.height)}});
        return{fh:f.height,fa:Math.round(f.width*f.height),others:others,
          dish:[...document.querySelectorAll('#srch [onclick]')].filter(e=>/openRecipe/.test(e.getAttribute('onclick'))).length};
      });
      ok(m.fh>=52,'the field is '+m.fh+' px tall, under 52');
      eq(m.others.length,4,'the ways in under the field (Barcode, Label, Enter code, Own)');
      m.others.forEach(o=>{ok(o.h<=48,'a way in is '+o.h+' px tall');ok(o.a*2<m.fa,'a way in of '+o.a+' px² is not under half the field ('+m.fa+')')});
      eq(m.dish,0,'controls on the search that open a dish');
    });

    await t(lang+': the barcode stands in the field\'s slot until there is text, and the field keeps its width',async()=>{
      const st=()=>ev(()=>{const v=e=>e&&getComputedStyle(e).visibility==='visible';
        return{tool:v(document.querySelector('.srchtool[onclick*=barcode]')),clr:v(document.querySelector('.srchclr')),
          w:Math.round(document.querySelector('.srch .searchbox').getBoundingClientRect().width*10)/10}});
      const a=await st();
      eq([a.tool,a.clr],[true,false],'empty: barcode shown, ✕ hidden');
      await pg.keyboard.type('r');
      const b=await st();
      eq([b.tool,b.clr],[false,true],'with text: barcode hidden, ✕ shown');
      eq(b.w,a.w,'the field width');
      await ev(()=>searchClear());
    });

    await t(lang+': the barcode is right beside the label, whole, and opens the same scanner as the one in the field',async()=>{
      const m=await ev(()=>{const b=[...document.querySelectorAll('.fways button')], r=x=>x.getBoundingClientRect();
        return{go:b.map(x=>x.getAttribute('onclick')),name:b[0].textContent.trim(),field:document.querySelector('.srchtool[onclick*=barcode]').getAttribute('onclick'),
          row:Math.round(r(b[0]).top)===Math.round(r(b[1]).top)&&r(b[0]).right<=r(b[1]).left,
          cut:b.filter(x=>x.scrollWidth>x.clientWidth||r(x).left<0||r(x).right>innerWidth).map(x=>x.textContent.trim())}});
      eq(m.go.slice(0,2),["scanSheet('barcode')","scanSheet('label')"],'the first two ways in');
      eq(m.name,lang==='en'?'Barcode':'Штрихкод','its name');
      ok(m.row,'the barcode and the label are not side by side');eq(m.cut,[],'names cut off or past the edge');
      const open=async sel=>{await P.tap(sel);const x=await ev(()=>{const s=document.getElementById('scrim'),on=s&&s.querySelector('[aria-selected="true"],[aria-pressed="true"]');
        return{sheet:!!SHEET,on:on&&on.textContent.trim()}});await ev(()=>closeSheet());await P.settled();return x};
      const beside=await open('.fways button:first-child'), field=await open('.srchtool[onclick*=barcode]');
      ok(beside.sheet,'no scanner opened');eq(beside,field,'the scanner opened from beside the label and from the field');
    });

    await t(lang+': dragging the list lowers the keyboard',async()=>{
      await ev(()=>document.querySelector('#sq').focus());
      eq(await ev(()=>document.activeElement.id),'sq','before the drag the field has the focus');
      await pg.dispatchEvent('#sres','touchmove');
      ok(await ev(()=>document.activeElement.id!=='sq'),'after a drag on the list the field still has the focus');
    });

    await t(lang+': Own is a choice of own food and own dish',async()=>{
      const own='.fways button[onclick="foodOwnSheet()"]';
      ok(await pg.$(own),'no Own button under the field');
      await P.tap(own);
      const rows=await ev(()=>[...document.querySelectorAll('#scrim .k-row')].map(r=>r.getAttribute('onclick')));
      eq(rows,['newFoodSheet()','openRecipe()','openDrink()'],'the choice');
      eq(await ev(()=>document.querySelectorAll('#scrim input,#scrim textarea').length),0,'fields to type in on the choice');
      await ev(()=>closeSheet());
    });

    if(P.errors.length){fail++;console.log('FAIL '+lang+' page errors: '+P.errors.join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
