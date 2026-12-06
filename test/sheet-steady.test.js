/* OVERHUMAN — a sheet does not grow under your thumb. (Audit V4)

   The profile sheet grew by 66 px on the first character typed, and the
   field jumped 71 px up with it. The cause is a rule the app is right to
   have — a Save button appears only once something has actually changed —
   carried out in a way that moves everything else: a sheet is pinned to its
   bottom edge, so a button appearing at the end pushes the whole sheet
   upwards, mid-word, out from under the thumb.

   Both things can be true. The space the button will take is held from the
   start; what changes is whether there is a button in it to press. So the
   rule still reads "nothing to save, nothing offered", and nothing moves.

   Measured the way a person meets it: an iPhone, a field focused, one
   character typed, and the position of the field and the sheet compared
   before and after — the same pixel, not "about the same".

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' want it unchanged, got '+x+' vs '+y)}

(async function(){
  const p=await boot({lang:'uk',seed:'lifter',
    page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const r=await p.page.evaluate(async function(){
    const w=()=>new Promise(r=>setTimeout(r,120));
    const box=function(sel){
      const e=document.querySelector(sel); if(!e)return null;
      const b=e.getBoundingClientRect();
      return{y:Math.round(b.top),h:Math.round(b.height)};
    };
    TAB='me';NAV=[];render(); await w();
    idSheet(); await w();

    /* Focused first: putting the cursor in a field scrolls it into view,
       and that movement is the browser's, not the app's. What is being
       measured here is what happens while typing. */
    const nFocus=document.querySelector('#p_n'); nFocus.focus();
    /* A sheet slides in, like every sheet does. Waiting for it to settle is
       not the same as waiting a fixed number of milliseconds: this waits
       until two readings agree, so a slow machine does not make the test a
       flake and a fast one does not make it vacuous. */
    let before=null;
    for(let i=0;i<40;i++){
      const x={field:box('#p_n'),sheet:box('#scrim .sheet')};
      await w();
      const y={field:box('#p_n'),sheet:box('#scrim .sheet')};
      if(JSON.stringify(x)===JSON.stringify(y)){before=y;break}
    }
    if(!before)throw new Error('the sheet never stopped moving after it opened');
    const saveBefore=(function(){const b=document.querySelector('#p_save');
      return b?{offered:!b.hidden,takesSpace:b.getBoundingClientRect().height>0}:null})();

    /* One character, the way a name is typed. */
    const n=nFocus;
    n.value=(n.value||'')+'І';
    n.dispatchEvent(new Event('input',{bubbles:true}));
    await w();

    const after={field:box('#p_n'),sheet:box('#scrim .sheet')};
    const saveAfter=(function(){const b=document.querySelector('#p_save');
      return b?{offered:!b.hidden,takesSpace:b.getBoundingClientRect().height>0}:null})();
    return{before,after,saveBefore,saveAfter};
  });

  t('the field stays where it was when the first character is typed',function(){
    ok(r.before.field,'the profile sheet has no name field, so nothing was measured');
    is(r.after.field,r.before.field,'the field moved while being typed into:');
  });
  t('and the sheet does not change height',function(){
    is(r.after.sheet,r.before.sheet,'the sheet grew under the thumb:');
  });
  t('nothing is offered to save before anything changed',function(){
    is(r.saveBefore.offered,false,'a Save button is offered on a sheet nobody has touched');
    is(r.saveBefore.takesSpace,true,'its space is not held, so it will push the field when it appears');
  });
  t('and it is offered once something has',function(){
    is(r.saveAfter.offered,true,'the name was changed and there is no way to save it');
  });
  t('the sheet drew without errors',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
