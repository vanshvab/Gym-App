/* OVERHUMAN — a sheet does not grow under your thumb. (Audit V4)

   The profile sheet moved while a name was being typed into it. The cause is
   a rule the app is right to have — a Save button appears only once something
   has actually changed — carried out in a way that moves everything else: a
   sheet is pinned to its bottom edge, so a button appearing at the end pushes
   the whole sheet upwards, mid-word, out from under the thumb.

   Both things can be true. The space the button will take is held from the
   start; what changes is whether there is a button in it to press. So the
   rule still reads "nothing to save, nothing offered", and nothing moves.

   The first version of this test held the space and measured the sheet's box,
   and the audit found the sheet still growing six pixels on the first
   character. It was right and the test was wrong: the space was held by a
   `display:block` box, while the button it stands in for is `inline-flex` —
   an inline-level box, which sits in a line box and brings its parent's
   leading with it. Six pixels taller, the moment it appears. The sheet's BOX
   never changed, because it is capped at a share of the screen; its CONTENT
   did, and with the keyboard up the sheet is a small scrolling window, so the
   content growing is exactly what moves the field.

   So it is measured the way a person meets it: an iPhone, the keyboard up
   (the layout viewport shrinks, as iOS does it with
   interactive-widget=resizes-content), a name typed a character at a time,
   and after every character the field, the sheet, the button's position AND
   the height of the content inside the sheet compared with where they
   started — the same pixel, not "about the same".

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified.

     node test/sheet-steady.test.js                                         */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' want it unchanged, got '+x+' vs '+y)}

/* Everything that can move, read in one go. `content` is the one the first
   version of this test did not look at. */
const LOOK=function(){
  const box=function(sel){
    const e=document.querySelector(sel); if(!e)return null;
    const b=e.getBoundingClientRect();
    return{y:Math.round(b.top),h:Math.round(b.height)};
  };
  /* Profile is a screen since 20 Dec (Ivan: «Попереднє меню тоді не має напевно бути попапом»): its layer
     is the screen and its scroller the page; a sheet, where one is open, is measured as before. */
  const sh=document.querySelector('#scrim .sheet'), sc=sh||document.scrollingElement;
  return{field:box('#p_n'),row:box('.idlist label.idrow'),sheet:sh?box('#scrim .sheet'):box('#view .k-screen'),
    save:box('#p_save'),list:box('.idlist'),
    content:Math.round(sc.scrollHeight),scroll:Math.round(sh?sc.scrollTop:window.scrollY),win:sh?null:Math.round(window.visualViewport.height)};
};
const SAVE=function(){
  const b=document.querySelector('#p_save');
  return b?{offered:!b.hidden,takesSpace:b.getBoundingClientRect().height>0}:null;
};

(async function(){
  /* Both phones: the iPhone 13, where the sheet still fits its content, and
     the SE, where with the keyboard up it is a 236 px window onto 676 px and
     every pixel of growth shows. */
  const SIZES={se:{width:320,height:568},i13:{width:390,height:844}};
  const seen=[];
  for(const dev of ['se','i13']){
    const vp=SIZES[dev];
    const p=await boot({lang:'uk',seed:'lifter',page:Object.assign({isMobile:true,hasTouch:true},{viewport:vp})});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await p.screen("TAB='me';NAV=[];render();idSheet()",'#view .k-screen #p_n');

    /* The keyboard, the way the layout lint raises it: the layout viewport
       loses 300 px and the app is told, which is what iOS does. Focus first —
       putting the cursor in a field scrolls it into view, and that movement is
       the browser's, not the app's. What is measured here is what happens
       while typing. */
    /* Profile is a screen since 20 Dec, sized by the page and the tab bar: the keyboard is raised the iOS way
       (the window keeps its height, visualViewport shrinks by 300 px, the app's own vvSync is told —
       probe.keyboard), so the app does not take back a keyboard it was never told about halfway through. */
    await p.keyboard(300,'#p_n');
    await p.settled();

    /* A sheet slides in, like every sheet does. Waiting for it to settle is
       not the same as waiting a fixed number of milliseconds: this waits until
       two readings agree, so a slow machine does not make the test a flake and
       a fast one does not make it vacuous. */
    let before=null;
    for(let i=0;i<40;i++){
      const x=await p.page.evaluate(LOOK);
      await p.page.waitForTimeout(120);
      const y=await p.page.evaluate(LOOK);
      if(JSON.stringify(x)===JSON.stringify(y)){before=y;break}
    }
    const saveBefore=await p.page.evaluate(SAVE);

    /* A name, typed the way a name is typed. Measured after EVERY character,
       because the growth happened on the first one. */
    const text='Іван Петренко Тестовий Ввід';
    const moved=[];
    for(let i=0;i<text.length;i++){
      await p.page.evaluate(function(c){
        const n=document.querySelector('#p_n');
        n.value=(n.value||'')+c;
        n.dispatchEvent(new Event('input',{bubbles:true}));
      },text[i]);
      await p.page.waitForTimeout(40);
      const now=await p.page.evaluate(LOOK);
      if(JSON.stringify(now)!==JSON.stringify(before))
        moved.push({at:i+1,ch:text[i],was:before,now:now});
    }
    const after=await p.page.evaluate(LOOK);
    const saveAfter=await p.page.evaluate(SAVE);
    seen.push({dev:dev,before:before,after:after,moved:moved,
      saveBefore:saveBefore,saveAfter:saveAfter,clean:p.clean(),errors:p.errors.slice()});
    await p.close();
  }

  const each=(name,fn)=>t(name,function(){seen.forEach(function(s){
    try{fn(s)}catch(e){throw new Error('['+s.dev+'] '+e.message)}
  })});

  each('the sheet opened and was measured',function(s){
    ok(s.before,'the sheet never stopped moving after it opened');
    ok(s.before.field,'the profile sheet has no name field, so nothing was measured');
    ok(s.before.content>(s.before.win||s.before.sheet.h)||s.dev==='i13',
      'with the keyboard up the SE sheet should be a window onto taller content, got '+
      s.before.content+' inside '+s.before.sheet.h);
  });

  each('nothing moves while a name is typed, on any character',function(s){
    is(s.moved.map(function(m){return m.at+':'+m.ch}),[],
      'something moved while typing: '+JSON.stringify(s.moved.slice(0,2)));
  });

  each('the field, the sheet and the button are where they started',function(s){
    is(s.after.field,s.before.field,'the field moved:');
    is(s.after.sheet,s.before.sheet,'the sheet changed size or place:');
    is(s.after.save,s.before.save,'the Save button moved:');
  });

  each('and the content inside the sheet is the same height as before',function(s){
    is(s.after.content,s.before.content,'the content inside the sheet grew:');
    is(s.after.scroll,s.before.scroll,'the sheet scrolled by itself:');
  });

  each('nothing is offered to save before anything changed',function(s){
    is(s.saveBefore.offered,false,'a Save button is offered on a sheet nobody has touched');
    is(s.saveBefore.takesSpace,true,'its space is not held, so it will push the field when it appears');
  });

  each('and it is offered once something has',function(s){
    is(s.saveAfter.offered,true,'the name was changed and there is no way to save it');
  });

  each('the sheet drew without errors',function(s){ok(s.clean,s.errors.join(' ; '))});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
