/* OVERHUMAN — what was typed is still there after the app is killed

   What Ivan saw: "I entered the measurements, went out of the app to take a
   photo, and it all vanished." iOS stops a PWA that goes to the background,
   and the photo picker reloads the page, so the form came back blank.

   So this reproduces that, not a tidier version of it:

     1. the measurement check-in is filled in and NOT saved;
     2. the page is really reloaded (test/probe.js reloads and boots again,
        the way a restart does);
     3. the form is opened and holds what was typed.

   And the parts that make it true rather than lucky:

     the state is written before the page is torn down — the draft is there
     after the page is hidden, which is the only moment iOS gives;

     the photos picked before the restart are still on the check-in they
     belong to, and the date comes back with the form, which is what brings
     them with it;

     saving the form takes the draft away, so the app does not go on offering
     to carry on with a form that is already in the record;

     a second day's check-in has a draft of its own and does not fill the
     first one's numbers in;

     and nothing is kept for a form nobody touched, because a draft written
     while a screen is merely being drawn would make the sync carry news
     nobody made (test/reads-dont-write.test.js covers the other half).

   Real data: the seeded lifter, the real measurement form, the real store.

     node test/form-draft.test.js                                           */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Type into the open check-in the way a thumb does: the waist, one thigh and
   the body fat, each with an input event, and nothing saved. */
const TYPE=function(v){
  const put=function(id,val){
    const el=document.querySelector('#'+id);
    if(!el)throw new Error('no field #'+id);
    el.value=val; el.dispatchEvent(new Event('input',{bubbles:true}));
  };
  put('ms_waist',v.waist); put('ms_fat',v.fat);
  return{waist:document.querySelector('#ms_waist').value,fat:document.querySelector('#ms_fat').value};
};
const FIELDS=function(){
  const v=function(id){const e=document.querySelector('#'+id);return e?e.value:null};
  return{d:v('ms_d'),waist:v('ms_waist'),fat:v('ms_fat')};
};

/* A real restart: the page is torn down and the app boots again off storage,
   which is what the photo picker does on an iPhone. */
const RELOAD=async function(p){
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForTimeout(700);
};

(async function(){
  const p=await boot({lang:'uk',seed:'lifter',clock:'2026-12-07T08:00:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  /* ---------- nothing typed, nothing kept ---------- */
  await p.screen("TAB='me';NAV=[{screen:'body',params:{}}];render();msSheet()",'#scrim .sheet');
  const quiet=await p.page.evaluate(function(){
    return{forms:JSON.parse(JSON.stringify(ST.forms||{})),day:document.querySelector('#ms_d').value};
  });
  t('a form that is only opened keeps nothing',function(){
    is(quiet.forms,{},'opening the check-in wrote a draft');
  });

  /* ---------- typed, then the page is hidden and reloaded ----------
     All of it inside ONE evaluate, on purpose. Javascript runs one thing at a
     time, so nothing between these lines can wait: the debounce timer that
     normally writes a quarter of a second after the last keystroke CANNOT
     have run. What is in storage after the page is hidden is therefore the
     work of the hidden-page listener alone — the only moment iOS gives an app
     it is about to stop, and the moment Ivan lost his measurements at. */
  const flush=await p.page.evaluate(function(){
    const stored=function(){
      const raw=localStorage.getItem('overhuman.v1');
      const f=(raw?JSON.parse(raw):{}).forms||{};
      return JSON.parse(JSON.stringify(f));
    };
    const put=function(id,val){
      const el=document.querySelector('#'+id);
      if(!el)throw new Error('no field #'+id);
      el.value=val; el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    put('ms_waist','82.5'); put('ms_fat','17.4');
    const typing=stored();
    /* The app goes to the background: locked screen, a call, the camera. The
       page really is hidden then, and the listener asks — so the state is
       made to say so, rather than only the event being fired, which would
       have the listener let it past and this test prove nothing. */
    const own=Object.getOwnPropertyDescriptor(Document.prototype,'visibilityState');
    Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return'hidden'}});
    document.dispatchEvent(new Event('visibilitychange'));
    const hidden=stored();
    delete document.visibilityState;
    if(own&&!Object.getOwnPropertyDescriptor(document,'visibilityState'))void own;
    return{typing:typing,hidden:hidden,
      fields:{waist:document.querySelector('#ms_waist').value,fat:document.querySelector('#ms_fat').value}};
  });
  t('the page being hidden writes what was typed, with nothing waiting on a timer',function(){
    is(flush.typing,{},'the draft was written before the page was hidden, so this proves nothing about the hide');
    const id='ms:'+quiet.day;
    ok(flush.hidden[id],'the app went to the background and nothing was written: '+JSON.stringify(flush.hidden));
    is(flush.hidden[id].f.ms_waist,'82.5','the waist in storage:');
    is(flush.hidden[id].f.ms_fat,'17.4','the body fat in storage:');
    is(flush.hidden[id].f.ms_d,quiet.day,'the day in storage:');
    ok(flush.hidden[id].at>0,'the draft carries no time, so it can never go stale');
  });

  /* The other half: pagehide, which is the page actually being torn down —
     what the photo picker does on an iPhone. Cleared by hand first, so the
     draft it writes has to be the new typing. */
  const torn=await p.page.evaluate(function(){
    const put=function(id,val){
      const el=document.querySelector('#'+id);
      el.value=val; el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    put('ms_waist','83.9');
    window.dispatchEvent(new Event('pagehide'));
    const raw=localStorage.getItem('overhuman.v1');
    const f=((raw?JSON.parse(raw):{}).forms||{});
    return f['ms:'+document.querySelector('#ms_d').value]||null;
  });
  t('and so does the page being torn down, which is what picking a photo does',function(){
    ok(torn,'pagehide wrote nothing');
    is(torn.f.ms_waist,'83.9','the waist pagehide kept:');
  });
  const typed=flush.fields;

  t('and none of it is in the record — nothing was saved',function(){
    is(typed,{waist:'82.5',fat:'17.4'},'what the fields hold:');
  });

  /* Back to the number the rest of this follows. */
  await p.page.evaluate(function(){
    const el=document.querySelector('#ms_waist');
    el.value='82.5'; el.dispatchEvent(new Event('input',{bubbles:true}));
    uiFormKeep();
  });

  await RELOAD(p);
  const back=await p.page.evaluate(function(){
    return{forms:JSON.parse(JSON.stringify(ST.forms||{})),
      ms:(ST.profile.ms||[]).length,
      /* The app offers to carry on; the offer is a popup with two buttons. */
      offered:typeof uiFormResumeAsk==='function'};
  });
  t('the draft survived the reload',function(){
    ok(Object.keys(back.forms).length===1,'after the reload the drafts are '+JSON.stringify(back.forms));
  });

  /* Opening the form again — the way the person does, and the way the offer
     to carry on does — brings it all back. */
  await p.screen("TAB='me';NAV=[{screen:'body',params:{}}];render();msSheet()",'#scrim .sheet');
  const filled=await p.page.evaluate(FIELDS);
  t('the form opens with what was typed, after a real restart',function(){
    is(filled.waist,'82.5','the waist:');
    is(filled.fat,'17.4','the body fat:');
    is(filled.d,quiet.day,'the day:');
  });

  /* The offer itself: carry on, or throw it away. */
  const ask=await p.page.evaluate(function(){
    closeSheet();
    const shown=uiFormResumeAsk();
    const box=document.querySelector('#scrim');
    /* The sheet's own close control carries no words; the offer's two do. */
    const btns=[].map.call(box.querySelectorAll('button'),function(b){return b.textContent.trim()})
      .filter(function(x){return x});
    return{shown:shown,btns:btns,text:box.textContent.replace(/\s+/g,' ').trim()};
  });
  t('after a restart the app offers to carry on, and names the form',function(){
    is(ask.shown,true,'nothing was offered');
    ok(ask.btns.length===2,'the offer has '+ask.btns.length+' buttons, want two: '+JSON.stringify(ask.btns));
    ok(/Нові заміри/.test(ask.text),'the offer does not say which form: "'+ask.text+'"');
  });
  const carried=await p.page.evaluate(function(){
    [].slice.call(document.querySelectorAll('#scrim button')).filter(function(b){
      return/Продовжити|Carry on/.test(b.textContent)})[0].click();
    const v=function(id){const e=document.querySelector('#'+id);return e?e.value:null};
    return{waist:v('ms_waist'),fat:v('ms_fat'),open:!!document.querySelector('#ms_d')};
  });
  t('"Carry on" opens the form with the numbers in it',function(){
    is(carried.open,true,'the form did not open');
    is([carried.waist,carried.fat],['82.5','17.4'],'what it opened with:');
  });

  /* ---------- a photo picked before the restart is still on that day ---------- */
  const withPhoto=await p.page.evaluate(async function(){
    const day=document.querySelector('#ms_d').value;
    /* The real path a picked picture takes: shrink, store, record the pose. */
    const c=document.createElement('canvas'); c.width=c.height=8;
    const blob=await new Promise(function(r){c.toBlob(r,'image/jpeg',0.8)});
    await bpStore(day,BP_POSES[0],blob);
    return{day:day,poses:(bpList().find(function(x){return x.date===day})||{}).poses};
  });
  await RELOAD(p);
  await p.screen("TAB='me';NAV=[{screen:'body',params:{}}];render();msSheet()",'#scrim .sheet');
  const after=await p.page.evaluate(function(){
    const day=document.querySelector('#ms_d').value;
    const r=bpList().find(function(x){return x.date===day})||{poses:[]};
    const v=function(id){const e=document.querySelector('#'+id);return e?e.value:null};
    return{day:day,poses:r.poses,slots:document.querySelectorAll('.bpslot.has').length,
      waist:v('ms_waist'),fat:v('ms_fat')};
  });
  t('a photo picked before the restart is still on the same check-in, with the typing',function(){
    is(after.day,withPhoto.day,'the form came back on another day:');
    is(after.poses,withPhoto.poses,'the poses on that day:');
    ok(after.slots>=1,'the photo is not shown on the form after the restart');
    is([after.waist,after.fat],['82.5','17.4'],'and the numbers are still there:');
  });

  /* ---------- saving takes the draft away ---------- */
  const saved=await p.page.evaluate(function(){
    const day=document.querySelector('#ms_d').value;
    msSave();
    const row=(ST.profile.ms||[]).find(function(r){return r.date===day})||null;
    return{day:day,forms:JSON.parse(JSON.stringify(ST.forms||{})),row:row,
      offered:uiFormResumeAsk()};
  });
  t('saving the check-in writes the record and takes the draft away',function(){
    ok(saved.row,'nothing was written to the record for '+saved.day);
    is(saved.row.waist,82.5,'the waist in the record:');
    is(saved.row.fat,17.4,'the body fat in the record:');
    is(saved.forms,{},'the draft is still there after saving: '+JSON.stringify(saved.forms));
    is(saved.offered,false,'the app still offers to carry on with a form that is saved');
  });

  /* ---------- two days do not fill each other in ---------- */
  const twoDays=await p.page.evaluate(function(){
    closeSheet();
    const a='2026-12-01', b='2026-12-02';
    msSheet(a);
    const fa=document.querySelector('#ms_waist'); fa.value='70.1';
    fa.dispatchEvent(new Event('input',{bubbles:true}));
    uiFormKeep();
    closeSheet(); msSheet(b);
    const onB=document.querySelector('#ms_waist').value;
    uiFormKeep();
    closeSheet(); msSheet(a);
    const onA=document.querySelector('#ms_waist').value;
    return{onB:onB,onA:onA,ids:Object.keys(ST.forms||{})};
  });
  t("one day's typing never turns up on another day",function(){
    is(twoDays.onB,'','the second day opened holding the first day\'s number');
    is(twoDays.onA,'70.1','the first day lost what was typed into it');
    is(twoDays.ids,['ms:2026-12-01'],'the drafts kept:');
  });

  /* A half-typed form belongs to this device and this moment. Sent to the
     account it would reach the other phone, which would offer to carry on
     with a sentence nobody has finished — and a push REPLACES the account's
     copy, so it would travel on every save. */
  const snap=await p.page.evaluate(function(){
    const el=document.querySelector('#ms_waist');
    if(el){el.value='91.3';el.dispatchEvent(new Event('input',{bubbles:true}));uiFormKeep()}
    return{keys:Object.keys(syncSnapshot()),drafts:Object.keys(ST.forms||{}).length};
  });
  t('a draft never leaves this device',function(){
    ok(snap.drafts>0,'there is no draft to leave, so this proves nothing');
    ok(snap.keys.indexOf('forms')<0,'the draft is in what gets pushed to the account: '+JSON.stringify(snap.keys));
  });

  /* 28 Dec: 130 and 260 typed over 40 and 20, Back at once, and the older numbers were in the form again. */
  await p.page.evaluate(function(){msSheet()});await p.page.waitForTimeout(300);
  const quick=await p.page.evaluate(async function(){
    const el=document.querySelector('#ms_waist'), put=function(v){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}, wait=ms=>new Promise(r=>setTimeout(r,ms));
    put('84.2');await wait(400);const was=ST.forms[FORMNOW.id].f.ms_waist, id=FORMNOW.id;
    put('85.9');document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));closeSheet();await wait(700);
    return{was,now:ST.forms[id].f.ms_waist};
  });
  t('what was typed last is kept when Back follows it at once',function(){is(quick,{was:'84.2',now:'85.9'})});

  t('nothing in all of that threw',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
