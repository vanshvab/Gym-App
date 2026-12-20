/* OVERHUMAN — every number in the food logger is typed on the app's own pad
   Ivan, 15 Dec (typed), after approving the logger's number pad: «там, де
   потрібно ввести цифри, саме в фудлогері, теж потрібна така ж кастомна
   клавіатура. А там, де потрібно ввести текст, повинна бути звичайна
   стандартна клавіатура.»

   What he saw: the targets, a food's nutrients, quick add and the water
   amounts opened the iOS keyboard (type=number / inputmode decimal), only the
   portion's amount opened the pad. Here, on every surface of the food area
   that takes typing:
     - no field asks the system for a number keyboard (type=number,
       inputmode decimal/numeric): a number field is a pad field
       (data-pad, inputmode none) and a tap on it puts the pad up;
     - a text field (a name) is not a pad field, and a tap on it leaves the
       pad down;
     - with the pad up, the field is above the pad and nothing above it moved
       (a screen), or the sheet stands on the pad (a sheet); typing moves
       nothing; a screen's bottom bar stands on the pad;
     - the pad writes the reader's separator (12,5 in Ukrainian), and what is
       saved is the number typed — worked by hand below;
     - a sheet pulled away takes the pad with it.

     node test/food-number-pad.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* Every surface of the food area with a field, the number fields on it and
   the text fields on it. sheet: drawn in #scrim. */
const SURF=[
  {id:'phase',      go:"NAV=[];phaseSheet()",                 num:['#ph_bf'], text:[]},
  {id:'quick add',  go:"NAV=[];setTab('food');render();quickAddSheet()", sheet:1, num:['#qa_k','#qa_p','#qa_c','#qa_f'], text:['#qa_n']},
  {id:'targets',    go:"NAV=[];setTab('food');render();goalsSheet()",    sheet:1, num:['#g_k','#g_p','#g_c','#g_f'], text:[]},
  {id:'new food',   go:"NAV=[];setTab('food');render();newFoodSheet({})", sheet:1, num:['#nf_k','#nf_p','#nf_c','#nf_f','#nf_s','#nf_u'], text:['#nf_n']},
  {id:'barcode',    go:"NAV=[];setTab('food');render();codeSheet()",     sheet:1, num:['#bc'], text:[]},
  {id:'entry',      go:"NAV=[];setTab('food');render();logFood({date:today(),t:600,name:'Oats',g:80,per:{kcal:370,p:13,c:60,f:7}});editEntry(safeId(ST.food.log[ST.food.log.length-1].id))", num:['#fe_q'], text:[]},
  {id:'recipe',     go:"NAV=[];setTab('food');render();openRecipe(null);RC.items=[{name:'Rice',g:150,per:{kcal:130,p:2.7,c:28,f:0.3}}];render()", num:['#rc_g0','#rc_w','#rc_s'], text:['#rc_n']},
  {id:'water',      go:"TAB='food';setWaterOn(true);NAV=[{screen:'water'}]", num:['#w_goal','#w_serve','#w_serve2'], text:[]},
];

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-15T12:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  /* The kit swallows a second tap within 600 ms of the one that opened the pad
     (the click that follows it would land on a key): a person's next tap. */
  const calm=()=>pg.waitForTimeout(650);
  const open=async S=>{
    await ev(a=>{if(typeof padClose==='function')padClose();if(SHEET)closeSheet();eval(a);render()},S.go);
    await pg.waitForTimeout(300);await P.settled();
    if(S.sheet)ok(await ev(()=>!!document.querySelector('#scrim .sheet')),'the sheet did not open');
  };
  const key=async k=>{await pg.tap('#kpad [data-k="'+k+'"]');await pg.waitForTimeout(30)};
  const rect=sel=>ev(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{t:Math.round(r.top),b:Math.round(r.bottom)}},sel);

  for(const S of SURF){
    await t(S.id+': no field asks the system for a number keyboard; each number field is a pad field',async()=>{
      await open(S);
      const scope=S.sheet?'#scrim':'#view';
      const bad=await ev(sc=>[...document.querySelectorAll(sc+' input')].filter(e=>e.type==='number'||/^(decimal|numeric|tel)$/.test(e.inputMode||e.getAttribute('inputmode')||'')).map(e=>e.id||e.outerHTML.slice(0,60)),scope);
      eq(bad,[],'still on the system number keyboard');
      for(const f of S.num)eq(await ev(s=>{const e=document.querySelector(s);return e&&[e.hasAttribute('data-pad'),e.getAttribute('inputmode')]},f),[true,'none'],f);
      for(const f of S.text)eq(await ev(s=>{const e=document.querySelector(s);return e&&[e.hasAttribute('data-pad'),e.getAttribute('inputmode')]},f),[false,null],f);
    });
    await t(S.id+': a tap on a number field puts the pad up over nothing that moved; typing moves nothing',async()=>{
      for(const f of S.num){
        await open(S);
        await pg.$eval(f,e=>e.scrollIntoView({block:'center'}));await P.settled();
        const before=await rect(f);
        await pg.tap(f);await P.settled();await calm();
        eq(await ev(s=>[!!document.getElementById('kpad'),document.activeElement&&'#'+document.activeElement.id],f),[true,f],'pad up, the field focused');
        const a=await rect(f), pad=await rect('#kpad');
        ok(a.b<=pad.t,f+' is under the pad: field ends at '+a.b+', the pad starts at '+pad.t);
        if(S.sheet){
          const sh=await rect('#scrim .sheet');
          ok(sh.t>=-1&&Math.abs(sh.b-pad.t)<=1,'the sheet does not stand on the pad: '+sh.t+'…'+sh.b+', pad at '+pad.t);
        }else{
          const bar=await ev(()=>{const b=document.querySelector('.k-bar');if(!b||getComputedStyle(b).display==='none')return null;const r=b.getBoundingClientRect();return{t:Math.round(r.top),b:Math.round(r.bottom)}});
          if(bar!=null)ok(Math.abs(bar.b-pad.t)<=1,'the bottom bar is not on the pad: '+bar.b+' vs '+pad.t);
          /* The field stays where it was when the pad and the bar standing on it leave it in sight; a field the
             bar would cover (the recipe's servings, low on a page too short to scroll it up) moves only the least
             that shows it, to 8 px above the bar (kit.js padReveal) — and is never left under the bar. */
          const free=bar!=null?bar.t:pad.t;
          ok(a.b<=free,f+' is under the bottom bar: field ends at '+a.b+', the bar starts at '+free);
          if(before.b<=free-8)ok(Math.abs(a.t-before.t)<=1,f+' moved when the pad came up: '+before.t+' → '+a.t);
          else ok(Math.abs(a.b-(free-8))<=1,f+' was not moved the least that shows it: ends at '+a.b+', the bar starts at '+free);
        }
        const sh0=S.sheet?await rect('#scrim .sheet'):null;
        for(const k of ['1','2','3','.','5'])await key(k);
        await P.settled();
        const b=await rect(f);
        ok(Math.abs(b.t-a.t)<=1,'typing moved '+f+': '+a.t+' → '+b.t);
        if(sh0){const sh1=await rect('#scrim .sheet');ok(Math.abs(sh1.t-sh0.t)<=1&&Math.abs(sh1.b-sh0.b)<=1,'typing moved the sheet')}
        await key('hide');await P.settled();
      }
    });
    if(S.text.length)await t(S.id+': a text field keeps the system keyboard — a tap on it puts the pad away',async()=>{
      await open(S);
      await pg.tap(S.num[0]);await P.settled();await calm();
      ok(await ev(()=>!!document.getElementById('kpad')),'the pad did not come up on '+S.num[0]);
      for(const f of S.text){
        await pg.tap(f);await P.settled();await calm();
        eq(await ev(s=>[!!document.getElementById('kpad'),document.activeElement&&'#'+document.activeElement.id],f),[false,f]);
      }
    });
  }

  /* Worked by hand: "125,5" is 125.5 kcal (the Ukrainian separator); 12 g
     protein; carbs and fat left empty are 0 in quick add. */
  await t('quick add: 125,5 typed on the pad is logged as 125.5 kcal, not refused as no calories',async()=>{
    await open(SURF[1]);
    const n0=await ev(()=>ST.food.log.length);
    await pg.tap('#qa_k');await calm();
    for(const k of ['1','2','5','.','5'])await key(k);
    eq(await ev(()=>document.querySelector('#qa_k').value),'125,5','the reader\'s separator');
    await pg.tap('#qa_p');await calm();
    for(const k of ['1','2'])await key(k);
    await ev(()=>saveQuickAdd());await P.settled();
    eq(await ev(()=>ST.food.log.length),n0+1,'logged');
    eq(await ev(()=>{const e=ST.food.log[ST.food.log.length-1];return[e.per.kcal,e.per.p,e.per.c,e.per.f,e.g]}),[125.5,12,0,0,100]);
  });
  /* Worked by hand: 2400 kcal; 160,5 g protein rounds to 161 (setManualTargets
     rounds each target to a whole number); 250 g carbs, 70 g fat. */
  await t('targets: 2400 / 160,5 / 250 / 70 typed on the pad are saved as 2400 / 161 / 250 / 70',async()=>{
    await open(SURF[2]);
    const typeIn=async(f,ks)=>{await pg.tap(f);await calm();for(const k of ks)await key(k)};
    await typeIn('#g_k',['2','4','0','0']);
    eq(await ev(()=>!document.querySelector('[data-save]').classList.contains('k-idle')),true,'Save shows once something changed');
    await typeIn('#g_p',['1','6','0','.','5']);
    await typeIn('#g_c',['2','5','0']);
    await typeIn('#g_f',['7','0']);
    await ev(()=>saveGoals());await P.settled();
    eq(await ev(()=>{const g=ST.food.goals;return[g.kcal,g.p,g.c,g.f,ST.food.style]}),[2400,161,250,70,'manual']);
    eq(await ev(()=>[!!document.getElementById('kpad'),!!SHEET]),[false,false],'the sheet and the pad are gone');
  });
  /* Worked by hand: in ml, 3000 is 3000; in fl oz, 3000 ml shows as 101 and
     100 fl oz × 29.5735 ml = 2957.35 → 2957 ml. */
  await t('water: 3000 ml and 100 fl oz typed on the pad save as 3000 ml and 2957 ml',async()=>{
    await open(SURF[7]);
    await pg.tap('#w_goal');await calm();
    for(const k of ['3','0','0','0'])await key(k);
    await ev(()=>waterSave());await P.settled();
    eq(await ev(()=>waterState().goal),3000);
    await ev(()=>{setWaterUnit('floz')});
    await open(SURF[7]);
    await pg.tap('#w_goal');await calm();
    eq(await ev(()=>document.querySelector('#w_goal').value),'101','3000 ml in fl oz');
    for(const k of ['1','0','0'])await key(k);
    await ev(()=>waterSave());await P.settled();
    eq(await ev(()=>waterState().goal),2957);
    await ev(()=>{setWaterUnit('ml')});
  });
  await t('barcode: the 13 digits of a real code fit (4260686521343)',async()=>{
    await open(SURF[4]);
    await pg.tap('#bc');await calm();
    for(const k of '4260686521343')await key(k);
    eq(await ev(()=>document.querySelector('#bc').value),'4260686521343');
  });
  await t('a sheet pulled away takes the pad with it; the tab bar comes back',async()=>{
    await open(SURF[2]);
    await pg.tap('#g_k');await P.settled();await calm();
    ok(await ev(()=>!!document.getElementById('kpad')),'the pad did not come up');
    await ev(()=>sheetSoftClose());await P.settled();
    eq(await ev(()=>[!!document.getElementById('kpad'),document.documentElement.classList.contains('pad'),getComputedStyle(document.getElementById('tabbar')).display!=='none']),[false,false,true]);
  });
  await t('a sheet opened over a screen\'s pad puts the pad away rather than standing under it',async()=>{
    await open(SURF[7]);
    await pg.tap('#w_goal');await P.settled();await calm();
    ok(await ev(()=>!!document.getElementById('kpad')),'the pad did not come up');
    await ev(()=>waterOffAsk());await P.settled();
    eq(await ev(()=>[!!document.querySelector('#scrim .sheet'),!!document.getElementById('kpad')]),[true,false]);
    await ev(()=>closeSheet());
  });
  /* Ivan, 15 Dec: «чи блокується iOS клавіатура… можливість пригати між полями, оці стрілочки?» Typing a name on
     the iOS keyboard, the ‹ › arrow over it moves the focus to the next field — kcal, a pad field. No tap, so
     the pad opened only on a tap never came, and inputmode=none kept the iOS keyboard away: nothing to type
     with. The arrow is a focus with no pointer; the keyboard is raised the iOS way. */
  await t('iOS arrow from a name field into a number field opens our pad',async()=>{
    await open(SURF[1]);
    await pg.tap('#qa_n');await calm();
    await P.keyboard(336,'#qa_n');
    eq(await ev(()=>[!!document.getElementById('kpad'),document.activeElement.id]),[false,'qa_n'],'typing the name, no pad');
    await ev(()=>document.querySelector('#qa_k').focus());await P.settled();
    await P.keyboard(0);await P.settled();
    eq(await ev(()=>[!!document.getElementById('kpad'),document.activeElement.id,document.querySelector('#qa_k.padon')!=null]),[true,'qa_k',true],'the pad is up on kcal');
    for(const k of ['2','5','0'])await key(k);
    eq(await ev(()=>document.querySelector('#qa_k').value),'250','what the pad typed went into kcal');
  });
  await t('iOS arrow from a number field back to the name puts our pad away for the iOS keyboard',async()=>{
    await ev(()=>document.querySelector('#qa_n').focus());await P.settled();
    eq(await ev(()=>[!!document.getElementById('kpad'),document.documentElement.classList.contains('pad'),document.activeElement.id]),[false,false,'qa_n']);
  });
  await t('the arrow from one number field to the next moves the pad onto it, still one pad',async()=>{
    await ev(()=>document.querySelector('#qa_k').focus());await P.settled();
    await ev(()=>document.querySelector('#qa_p').focus());await P.settled();
    eq(await ev(()=>[document.querySelectorAll('#kpad').length,document.activeElement.id,document.querySelectorAll('[data-pad].padon').length,document.querySelector('#qa_p').classList.contains('padon')]),[1,'qa_p',1,true]);
    await key('7');
    eq(await ev(()=>[document.querySelector('#qa_p').value,document.querySelector('#qa_k').value]),['7','250'],'the key went to the focused field');
    await key('hide');await P.settled();
  });
  /* Ivan, 15 Dec: «коли наша клавіатура вмикається, то їх не повинно бути взагалі» — no iOS bar over our pad.
     WebKit (WKContentViewInteraction.mm, shouldShowAutomaticKeyboardUI) turns the whole automatic keyboard UI
     off for a focused field with inputmode=none — the same branch a readonly field takes — so the field must
     carry inputmode=none all the while our pad is on it, and stay reachable by the arrows (not readonly, not
     disabled, no tabindex=-1: WebKit's next/previous walk is the browser's own focus order). Chromium cannot
     draw iOS's bar; what it can hold is the field's attributes, up and after. */
  await t('while our pad is up the field keeps inputmode=none (no iOS keyboard or bar) and stays reachable by the arrows',async()=>{
    await open(SURF[1]);
    const attrs=()=>ev(()=>{const e=document.querySelector('#qa_k');return[!!document.getElementById('kpad'),e.getAttribute('inputmode'),e.readOnly,e.disabled,e.tabIndex]});
    await pg.tap('#qa_k');await P.settled();await calm();
    eq(await attrs(),[true,'none',false,false,0],'pad up');
    await key('hide');await P.settled();
    eq(await attrs(),[false,'none',false,false,0],'pad down');
  });
  console.log('errors',P.errors.length?P.errors:'none');
  if(P.errors.length){console.log('FAIL page errors');fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
