/* OVERHUMAN — the step slider (ui/kit.js uiStep) under a real finger: the soreness row in the workout and the three
   questions per muscle on the finish screen. Ivan, 22 Dec, choosing its look: «Другий, звісно, він виглядає набагато
   прикольніше. Він візуально зрозуміло». The look changed; what an answer stores did not:
   soreness 0 none · 1 healed early · 2 just healed · 3 still sore, in the session (ST.draft.fb) and as the day's
   answer (soreLog: only "still sore" names the muscle, at level 1). */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m)};
const same=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a)+', expected '+JSON.stringify(b));
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n     '+e.message.split('\n')[0])}};
const DAY="NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));ST.draft.fb={};save();";

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-21T10:00:00Z',page:{viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const open=async()=>{await P.screen(DAY+"openLog();render()",'.sorerow');await pg.evaluate(()=>{window.__h=0;window.haptic=function(){window.__h++}})};
  /* the scale of one slider, brought to the middle of the screen */
  const box=sel=>pg.evaluate(s=>{const e=document.querySelector(s+' .k-steptrack');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.left,y:r.top+r.height/2,w:r.width,h:r.height}},sel);
  try{
    await open();
    const k=await pg.evaluate(()=>document.querySelector('.sorerow').dataset.sore), S='#step-sore-'+k;
    const st=()=>pg.evaluate(([k,s])=>{const e=document.querySelector(s), r=(ST.soreLog||[]).slice(-1)[0];
      return{fb:ST.draft.fb[k]&&ST.draft.fb[k].sore!=null?ST.draft.fb[k].sore:null,now:e.getAttribute('aria-valuenow'),text:e.getAttribute('aria-valuetext'),
        word:e.querySelector('.k-stepval').textContent,knob:getComputedStyle(e.querySelector('.k-stepthumb')).display!=='none',lit:e.querySelectorAll('.k-stepmark.on').length,n:(ST.soreLog||[]).length,h:window.__h}},[k,S]);
    const n0=(await st()).n;

    await t('untouched: "Без відповіді", no handle, nothing lit, nothing stored',async()=>{
      const r=await st();
      same([r.fb,r.now,r.text,r.word,r.knob,r.lit],[null,null,'Без відповіді','Без відповіді',false,0],'the row');
    });
    /* 22 Dec, of a first version the row wide: «займає дуже багато місця… Раніше вона займала справа дуже мало місця»,
       «займати таку ж саму площу, як і той». The slider before it, measured on main: 193.3 of 354 px in a row of
       86.5 px, on a 390 px screen; here the row is 339 px. */
    await t('the row is no bigger than it was: a slider on the right, a little over half the width, 87 px high, 44 px to touch',async()=>{
      const r=await pg.evaluate(()=>{const e=document.querySelector('.sorerow'),q=x=>x.getBoundingClientRect(),s=q(e.querySelector('.k-step')),m=q(e.querySelector('.soremus')),R=q(e);
        return{h:R.height,share:s.width/R.width,right:R.right-s.right,after:s.left-m.right,touch:q(e.querySelector('.k-steptrack')).height}});
      ok(r.h<=87&&r.share<=.56&&Math.abs(r.right)<1&&r.after>0&&r.touch>=44,JSON.stringify(r));
    });
    await t('scrolling the page with the finger on the scale scrolls it and answers nothing',async()=>{
      const b=await box(S), y0=await pg.evaluate(()=>{window.scrollTo(0,120);return window.scrollY});
      const at=await pg.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top+r.height/2},S);
      must(at>10&&at<650,'the scale is not on the screen: '+at);
      await touch('touchStart',b.x+b.w*.8,at);
      for(let i=1;i<=12;i++){await touch('touchMove',b.x+b.w*.8+1,at+i*8);await pg.waitForTimeout(16)}
      await touch('touchEnd');await pg.waitForTimeout(400);
      const r=await st();
      ok(await pg.evaluate(()=>window.scrollY)<y0-20,'the page did not scroll');
      same([r.fb,r.word,r.knob,r.n,r.h],[null,'Без відповіді',false,n0,0],'after the scroll');
    });
    const WORDS=['Немає й не було','Давно немає','Сьогодні вже немає','Ще болить'];
    /* Ivan, 26 Dec, of «кріпатура зараз» answered «Не було»: «у нас теперішній час, відповідно, все повинно бути в
       теперішньому часі». Each answer opens on how it is now; the first one alone also says it never was, because the
       rule adds more sets for "never sore" than for "healed early". */
    await t('"soreness now" is answered in the present: no answer only says how it was',async()=>{
      const r=await pg.evaluate(s=>({q:document.querySelector('.sorerow .soremus .dim').textContent,a:JSON.parse(document.querySelector(s).dataset.steps)}),S);
      same([r.q,r.a],['кріпатура зараз',WORDS],'the question and its answers');
      r.a.forEach(w=>ok(/(немає|болить)/i.test(w)&&!/^не було|пройшла|минула/i.test(w),w+' is about the past'));
    });
    /* worked out from the rule above: only "still sore" names the muscle, at 1 */
    await t('a tap near each point stores the same four values as before, one haptic each',async()=>{
      for(const [i,f] of [[3,.93],[1,.27],[0,.04],[2,.72]]){
        const b=await box(S), h=(await st()).h;
        await pg.touchscreen.tap(b.x+b.w*f,b.y);await pg.waitForTimeout(500);
        const r=await st(), lv=await pg.evaluate(k=>[soreNow(k).level,(ST.soreLog.slice(-1)[0].sore||{})[k]||0],k);
        same([r.fb,r.now,r.text,r.word,r.knob,r.h-h],[i,String(i),WORDS[i],WORDS[i],true,1],'tap at '+f);
        same(lv,i===3?[1,1]:[0,0],"the day's answer after "+WORDS[i]);
        /* 25 marks, the points on marks 0, 8, 16, 24: lit up to and with the answer */
        ok(r.lit===i*8+1,WORDS[i]+' lights '+r.lit);
      }
    });
    await t('a second tap on the same answer keeps it and stores nothing new',async()=>{
      const a=await st(), b=await box(S);await pg.touchscreen.tap(b.x+b.w*.66,b.y);await pg.waitForTimeout(400);
      const r=await st();same([r.fb,r.n,r.h],[2,a.n,a.h],'after it');
    });
    await t('a drag: the word follows the finger, nothing is stored until it lifts, then the handle stands on the point',async()=>{
      let b=await box(S);await pg.touchscreen.tap(b.x+2,b.y);await pg.waitForTimeout(500);b=await box(S);
      const a=await st(), seen=[];
      await touch('touchStart',b.x+4,b.y);
      for(let i=1;i<=24;i++){await touch('touchMove',b.x+4+i*(b.w*.9)/24,b.y);await pg.waitForTimeout(16);const r=await st();if(seen[seen.length-1]!==r.word)seen.push(r.word);same([r.fb,r.n],[0,a.n],'mid-drag')}
      await touch('touchEnd');await pg.waitForTimeout(700);
      same(seen,WORDS,'the words on the way');
      const r=await st();same([r.fb,r.word,r.n,r.h-a.h],[3,'Ще болить',a.n+1,3],'after it: one answer, a haptic per point crossed');
      const off=await pg.evaluate(s=>{const q=x=>x.getBoundingClientRect(),e=document.querySelector(s),d=[...e.querySelectorAll('.k-stepdot')];return Math.abs(q(e.querySelector('.k-stepthumb')).right-q(d[3]).right)},S);
      ok(off<=1.5,'the handle stands '+off+' px from the last point');
    });
    await t('reload keeps the answer',async()=>{
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
      await P.screen('openLog();render()','.sorerow');
      const r=await st();same([r.fb,r.now,r.word,r.knob],[3,'3','Ще болить',true],'after the reload');
    });
    await t('with reduce motion the handle is on its point at once',async()=>{
      await pg.emulateMedia({reducedMotion:'reduce'});
      const b=await box(S);await pg.touchscreen.tap(b.x+2,b.y);
      const r=await pg.evaluate(s=>{const e=document.querySelector(s);return[e.querySelector('.k-stepthumb').getBoundingClientRect().left-e.querySelector('.k-steptrack').getBoundingClientRect().left,getComputedStyle(e.querySelector('.k-stepmark')).transitionDuration,getComputedStyle(e.querySelector('.k-stepthumb')).animationName]},S);
      ok(Math.abs(r[0])<1&&/^0s/.test(r[1])&&r[2]==='none',JSON.stringify(r));
      await pg.emulateMedia({reducedMotion:null});
    });
    await t('the finish screen has the same control: pump and load store 0, 1, 2 and one does not touch the other',async()=>{
      await P.screen("ST.draft.fb={};ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});save();NAV=[{screen:'finish',params:{}}]",'#fbk');
      const f=await pg.evaluate(()=>document.querySelector('.fbk-card').dataset.fb);
      for(const [q,i,x] of [['pump',2,.95],['pump',1,.55],['load',2,.9],['load',0,.1]]){
        const b=await box('#step-fbk-'+f+'-'+q);await pg.touchscreen.tap(b.x+b.w*x,b.y);await pg.waitForTimeout(450);
        ok(await pg.evaluate(([f,q])=>ST.draft.fb[f][q],[f,q])===i,q+' at '+x);
      }
      same(await pg.evaluate(f=>{const x=ST.draft.fb[f];return[x.pump,x.load,x.sore==null]},f),[1,0,true],'together');
    });
    ok(P.clean(),'errors: '+P.errors[0]);
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
