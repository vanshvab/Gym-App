/* OVERHUMAN — the search field does not move while you type in it.

   Ivan filmed himself typing "куда воно сука літає і чому блять стрибає"
   into Add food, one letter at a time. The sheet sized itself to its
   contents and its contents changed on every keystroke — home list, then
   matches, then "Searching the shop database…", then thirty results, then
   "nothing found" — so it grew and shrank over the keyboard and the field
   moved under his thumb.

   This is the claim that it cannot happen again, made the way he sees it:
   an iPhone-sized screen, thirty characters typed one at a time, and the
   field and the header measured after every single one. Not "roughly the
   same" — the same pixel. A search whose field moves at all has the bug.

   The network is cut off at the page, so the three states the live search
   goes through are produced on purpose rather than waited for: results,
   then nothing found. Those are the states that used to resize the sheet.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const TYPED='куда воно сука літає і чому блять ст';   // 35 characters, as filmed

(async function(){
  const p=await boot({lang:'uk',seed:'lifter',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  /* Open the search the way the food screen opens it. */
  await p.page.evaluate(function(){TAB='food';NAV=[];render();addFoodSheet()});
  await p.page.waitForTimeout(200);

  const there=await p.page.$('#srch .srchbody');
  ok(there,'adding food did not open the full-screen search');

  /* Every state the live search can be in, driven from here so the test
     does not depend on Open Food Facts being up. */
  const STATES=[
    {at:5,  js:"$('#sstat').innerHTML='<span class=\"srchwait\">'+uiWaitIn('Шукаю в базі магазинів…')+'</span>'"},
    {at:12, js:"$('#slive').innerHTML=foodRows(FOOD_BASE.slice(0,30),false)"},
    {at:20, js:"$('#sstat').innerHTML='<span class=\"srchwait\">У базі магазинів нічого.</span>'"},
    {at:28, js:"$('#sstat').innerHTML=''"},
  ];

  const box=async function(sel){
    return p.page.evaluate(function(s){
      const e=document.querySelector(s); if(!e)return null;
      const r=e.getBoundingClientRect();
      return{x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)};
    },sel);
  };

  await p.page.focus('#sq');
  /* The screen slides in, like every screen does. Waiting for it to stop is
     not the same as waiting a fixed number of milliseconds — it waits until
     two readings agree, so a slower machine does not make this a flake and
     a faster one does not make it vacuous. */
  let first=null;
  for(let i=0;i<40;i++){
    const a={field:await box('#sq'),head:await box('.srchead'),body:await box('.srchbody')};
    await p.page.waitForTimeout(60);
    const b={field:await box('#sq'),head:await box('.srchead'),body:await box('.srchbody')};
    if(JSON.stringify(a)===JSON.stringify(b)){first=b;break}
  }
  ok(first,'the search never stopped moving after it was opened');
  ok(first.field&&first.field.h>0,'the field has no size, so nothing below measures anything');

  const moved=[];
  for(let i=0;i<TYPED.length;i++){
    await p.page.type('#sq',TYPED[i]);
    const st=STATES.filter(s=>s.at===i+1)[0];
    if(st)await p.page.evaluate(new Function(st.js));
    await p.page.waitForTimeout(20);
    const now={field:await box('#sq'),head:await box('.srchead'),body:await box('.srchbody')};
    ['field','head','body'].forEach(function(k){
      if(JSON.stringify(now[k])!==JSON.stringify(first[k]))
        moved.push('after '+(i+1)+' chars the '+k+' moved: '+JSON.stringify(first[k])+' → '+JSON.stringify(now[k]));
    });
  }

  t('typing a long query never moves the field',function(){
    ok(!moved.length,moved.slice(0,3).join(' | '));
  });
  const got=await p.page.inputValue('#sq');
  t('every character arrived',function(){is(got,TYPED,'the field lost characters while it was being redrawn:')});

  /* The results scroll inside their own box rather than moving the page. */
  const scrolls=await p.page.evaluate(function(){
    const b=document.querySelector('.srchbody');
    return b?getComputedStyle(b).overflowY:null;
  });
  t('the results scroll inside the screen, not the page',function(){
    ok(scrolls==='auto'||scrolls==='scroll','the results box does not scroll: '+scrolls);
  });

  /* Back returns where it came from, and what was typed is still there. */
  await p.page.evaluate(function(){closeSearch()});
  await p.page.waitForTimeout(150);
  const gone=await p.page.$('#srch');
  t('Back leaves the search',function(){ok(!gone,'the search screen is still on top after Back')});

  await p.page.evaluate(function(){addFoodSheet()});
  await p.page.waitForTimeout(200);
  const kept=await p.page.inputValue('#sq');
  t('and coming back keeps what was typed',function(){
    is(kept,TYPED,'the query was thrown away when the screen was left:');
  });

  t('the search drew without errors',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
