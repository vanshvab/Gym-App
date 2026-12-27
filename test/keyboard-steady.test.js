/* With the keyboard up, nothing that takes typing hides or moves (rules 9 and
   12). The keyboard is raised the way iOS Safari raises it — the window keeps
   its height, only visualViewport shrinks (probe.keyboard) — because that is
   where the bugs Ivan saw live; Chromium resizing the window hid them.

   Design audit 6 Dec, what each case guards:
     K2  a sheet with a field went off the top of the screen: SE −135…−180 px,
         its title and ✕ out of reach;
     V3  the portion's bottom bar (amount + Add) stayed at the bottom of the
         page, under the keyboard;
     V4  the profile sheet grew 66 px while typing and its field jumped 71 px;
         Quick add's field jumped 17 px.
   On iPhone SE, 13 and Pro Max, in Ukrainian and English: the field and the
   sheet (or the bottom bar) are on screen above the keyboard, and typing 30
   characters moves none of them by more than 1 px. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* iOS keyboard heights with the suggestion bar, rounded: SE 260+44, 13 and
   Pro Max 291+45 / 301+45. */
const DEVICES=[['se',375,667,304],['13',390,844,336],['max',430,932,346]];
/* Popups that still take typing (test/no-popup-input.test.js) and the screens
   that do. input: the field typed into; the first text field if left out. */
const CASES=[
  {id:'profile',    go:"NAV=[];render();idSheet()",          input:'#p_n'},
  {id:'quick add',  go:"NAV=[];render();quickAddSheet()",    input:'#qa_n'},
  {id:'new food',   go:"NAV=[];render();newFoodSheet({})"},
  {id:'goals',      go:"NAV=[];render();goalsSheet()"},
  {id:'enter code', go:"NAV=[];render();codeSheet()"},
  {id:'activity',   go:"NAV=[];render();actSheet()"},
  {id:'measure',    go:"NAV=[];render();msSheet()"},
  /* The portion's amount is on the app's own number pad (kit.js uiPadField),
     not the system keyboard: test/food-page-steady.test.js holds it still. */
  {id:'new exercise',go:"NAV=[];newExSheet({})",             input:'#nx_name'},
  {id:'folder name', go:"NAV=[{screen:'planFolder',params:{}}]", input:'#pf_name'},
  /* V21: the note on the finish screen sat far down a long page; focusing it
     must bring it above the keyboard and typing must not move it. */
  {id:'finish note', go:"NAV=[];beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));NAV=[{screen:'finish',params:{}}]", input:'#fin_note'},
  {id:'program note', go:"NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]", input:'#pl_note'},
  /* The city search: 172 000 towns since 15 Dec (cities1000), the results redrawn on every letter. */
  {id:'city search', go:"NAV=[{screen:'search',params:{id:'locCity',cc:'NO'}}]", input:'#sq'},
];
const FIELD='input[type=text]:not([readonly]),input[type=number],input[type=search],input[type=email],input:not([type]),textarea';

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  /* Where everything is: the field, the sheet, the bottom bar, and the visible height. */
  const measure=sel=>pg.evaluate(function(sel){
    const r=e=>{if(!e)return null;const b=e.getBoundingClientRect();return{t:Math.round(b.top*2)/2,b:Math.round(b.bottom*2)/2,h:Math.round(b.height*2)/2}};
    return{vv:window.visualViewport.height,f:r(document.querySelector(sel)),s:r(document.querySelector('#scrim .sheet')),bar:r(document.querySelector('.k-bar'))};
  },sel);
  for(const C of CASES)for(const [dev,w,h,kb] of DEVICES)for(const lang of ['uk','en']){
    await t(C.id+' · '+dev+' · '+lang,async()=>{
      await P.keyboard(0);
      await pg.setViewportSize({width:w,height:h});
      /* Opened at its top, as go() opens it: NAV is written here by hand, so the page kept the scroll of the case before
         it, and a long screen stood with its field above the window where no finger could have tapped it. */
      await pg.evaluate(function(a){if(SHEET)closeSheet();ST.settings.lang=a.lang;eval(a.go);render();window.scrollTo(0,0)},{lang,go:C.go});
      await pg.waitForTimeout(250);
      /* The sheet's entrance and the keyboard's settling are finished before
         anything is measured: a sheet still sliding in read 1.5 px off in
         about one run of four under the parallel runner. A spinner (the city
         list loading) never ends and cannot be finished: it is left turning. */
      await pg.evaluate(()=>document.getAnimations().forEach(x=>{if(x.effect&&x.effect.getComputedTiming().endTime!==Infinity)x.finish()}));
      const scope=(await pg.$('#scrim .sheet'))?'#scrim ':'#view ';
      let sel=C.input;
      if(!sel){
        const id=await pg.evaluate(function(q){const e=[...document.querySelectorAll(q)].find(x=>x.getBoundingClientRect().height>0);
          if(!e)return null;if(!e.id)e.id='__kbf';return '#'+e.id},scope+FIELD.split(',').join(','+scope));
        if(!id)throw new Error('no field to type into — the case is out of date');
        sel=id;
      }
      await P.keyboard(kb,sel);
      await pg.evaluate(()=>document.getAnimations().forEach(x=>{if(x.effect&&x.effect.getComputedTiming().endTime!==Infinity)x.finish()}));
      const a=await measure(sel);
      ok(a.f,'the field is gone');
      ok(a.f.t>=0&&a.f.b<=a.vv+1,'the field is not above the keyboard: '+a.f.t+'…'+a.f.b+' of '+a.vv);
      if(a.s)ok(a.s.t>=-1&&a.s.b<=a.vv+1,'the sheet runs off the visible screen: '+a.s.t+'…'+a.s.b+' of '+a.vv);
      if(C.bar)ok(a.bar&&Math.abs(a.bar.b-a.vv)<=1.5,'the bottom bar is not on the keyboard: '+(a.bar&&a.bar.b)+' vs '+a.vv);
      /* Type 30 characters the way a person would. */
      await pg.fill(sel,'');
      await pg.type(sel,C.digits?'123456789012345678901234567890':'Абвгдеєжзийклмнопрстуфхцчшщюяі'.slice(0,30),{delay:0});
      await pg.waitForTimeout(200);
      const b=await measure(sel);
      const moved=(x,y,k)=>x&&y&&(Math.abs(x.t-y.t)>1||Math.abs(x.h-y.h)>1)?k+' '+x.t+'/'+x.h+' → '+y.t+'/'+y.h:'';
      const m=[moved(a.f,b.f,'field'),moved(a.s,b.s,'sheet'),C.bar?moved(a.bar,b.bar,'bar'):''].filter(Boolean);
      ok(!m.length,'typing moved: '+m.join('; '));
    });
  }
  await P.keyboard(0);
  console.log('errors',P.errors.length?P.errors:'none');
  if(P.errors.length){console.log('FAIL page errors');fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
