/* OVERHUMAN — "the rest timer does not start after every set" (Ivan, 7 Dec,
   P0). His screen: three warm-up sets ticked (20×15, 40×13, 60×12) and no
   rest countdown anywhere, only the workout clock. doneSet() skipped the
   timer for a warm-up on purpose; his decision is a rest after EVERY set,
   a warm-up included, with a shorter one for a warm-up.

   The warm-up rest, worked out by hand from the rule in domain/warmup.js
   (half the working rest, rounded to 15 s, never under 60 s nor over 90 s —
   Ivan's 60–90 s, and the usual short pauses of a ramp):
     working 150 s → 75 s;  120 s → 60 s;  180 s → 90 s;  90 s → 60 s;  300 s → 90 s.
   A rest the lifter set for this movement's warm-ups (en.wrest) wins.

   On iPhone SE and 13: tick a warm-up, a working set, and the two halves of
   a superset. After each, the countdown is on screen (not under the app bar
   or the tab bar: the topmost element at its centre is the timer itself) and
   it runs. The first half of a superset starts nothing — the next movement
   follows at once (ssSheet says so); the last half starts the rest. */
const {boot,SIGNBACK}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  for(const [dev,w,h] of [['se',375,667],['13',390,844]]){
    const P=await boot({lang:dev==='se'?'uk':'en',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;

    await t('warm-up rest by the rule · '+dev,async()=>{
      const r=await pg.evaluate(()=>[150,120,180,90,300].map(x=>warmRest({rest:x})).concat([warmRest({rest:150,wrest:45})]));
      is(r,[75,60,90,60,90,45]);
    });

    /* A day with a barbell lift first, so the app puts warm-ups in front. */
    const start=await pg.evaluate(async()=>{
      const wait=()=>new Promise(r=>setTimeout(r,200));
      ST.settings.autoWarm=true;
      const m=ST.mesos.find(x=>x.active)||ST.mesos[0];
      let di=m.days.findIndex(d=>d.slots.some(s=>{const e=exById(s.exId);return e&&e.eq==='barbell'}));
      if(di<0)di=0;
      beginDay(m,di,mesoWeek(m));await wait();
      const d=ST.draft, ei=d.entries.findIndex(en=>en.sets.some(s=>s.warm));
      TAB='train';NAV=[{screen:'log',params:{}}];render();await wait();
      return{ei,n:d.entries.length,rest:ei>=0?d.entries[ei].rest:null};
    });
    const seen=()=>pg.evaluate(()=>{
      const el=document.querySelector('#rest');
      if(!el)return{shown:false,rest:ST.draft.rest};
      const b=el.getBoundingClientRect(), top=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
      /* Nothing of the logger's bar is covered (Ivan's video: the island hid
         the clock, the sets and Finish): the topmost element at the middle of
         each of its controls is that control. */
      const covered=[...document.querySelectorAll('#barRow button, #barRow .logstat')].filter(c=>{const r=c.getBoundingClientRect();return r.bottom>b.top+0.5&&r.top<b.bottom-0.5&&r.right>b.left&&r.left<b.right}).length;
      return{shown:b.width>0&&b.top>=0&&b.bottom<=innerHeight,onTop:!!top&&el.contains(top)&&!covered,covered,
        txt:(document.querySelector('#restv')||{}).textContent,rest:ST.draft.rest,cls:document.body.classList.contains('hasrest')};
    });

    await t('a ticked warm-up starts the shorter rest, on screen and running · '+dev,async()=>{
      ok(start.ei>=0,'the day has no warm-up set — the case is out of date');
      await pg.evaluate(e=>{skipRest();const si=ST.draft.entries[e].sets.findIndex(s=>s.warm);doneSet(e,si)},start.ei);
      await pg.waitForTimeout(150);
      const a=await seen();
      ok(a.rest&&a.rest.total===Math.min(90,Math.max(60,Math.round(start.rest/2/15)*15)),'no warm-up rest: '+JSON.stringify(a.rest)+' for working '+start.rest);
      ok(a.shown&&a.onTop&&a.cls,'the countdown is not visible: '+JSON.stringify(a));
      await pg.waitForTimeout(2100);
      const b=await seen();
      ok(b.txt&&b.txt!==a.txt,'the countdown does not run: '+a.txt+' → '+b.txt);
    });

    await t('a ticked working set starts the working rest · '+dev,async()=>{
      await pg.evaluate(e=>{skipRest();const si=ST.draft.entries[e].sets.findIndex(s=>!s.warm);
        const s=ST.draft.entries[e].sets[si];if(s.w==='')s.w=60;if(s.reps==='')s.reps=8;doneSet(e,si)},start.ei);
      await pg.waitForTimeout(150);
      const a=await seen();
      ok(a.rest&&a.rest.total===start.rest,'working rest '+JSON.stringify(a.rest)+' want '+start.rest);
      ok(a.shown&&a.onTop,'the countdown is not visible: '+JSON.stringify(a));
    });

    await t('a superset rests after its last movement only · '+dev,async()=>{
      const r=await pg.evaluate(async()=>{
        const a=ST.draft.entries, i=a.findIndex((en,k)=>k+1<a.length&&en.sets.some(s=>!s.warm&&!s.done)&&a[k+1].sets.some(s=>!s.warm&&!s.done));
        if(i<0)return null;
        a[i].ss=a[i+1].ss='ssT';save();
        const tick=k=>{const si=a[k].sets.findIndex(s=>!s.warm&&!s.done),s=a[k].sets[si];if(s.w==='')s.w=40;if(s.reps==='')s.reps=10;doneSet(k,si)};
        skipRest();tick(i);const first=ST.draft.rest;tick(i+1);
        return{first,last:ST.draft.rest,want:a[i+1].rest};
      });
      ok(r,'no two movements to pair — the case is out of date');
      is(r.first,null,'the first half of a superset started a rest');
      ok(r.last&&r.last.total===r.want,'the last half started no rest: '+JSON.stringify(r.last));
      const a=await seen();
      ok(a.shown&&a.onTop,'the countdown is not visible: '+JSON.stringify(a));
    });

    /* The first rest of a lifter whose phone will not say when it ends offers
       to turn notifications on — once, and never to someone who has them on. */
    /* The set is 2.5 kg × 1, no record: a record's toast takes the island instead of the hint and leaves
       the hint for the next rest (doneSet: record, else hint) — the records page's rule since audit T7. */
    await t('one hint to turn notifications on, at the first rest · '+dev,async()=>{
      const r=await pg.evaluate(async back=>{
        const wait=()=>new Promise(r=>setTimeout(r,120));
        const island=()=>{const e=document.querySelector('.island');return e?e.innerText:''};
        CL().token='t';CL().user={id:'u'};ST.settings.restHint=false;ST.settings.push=false;
        const st=pushState();
        const a=ST.draft.entries, tick=()=>{const k=a.findIndex(en=>!en.ss&&en.sets.some(s=>!s.done&&!s.warm));if(k<0)return false;
          const si=a[k].sets.findIndex(s=>!s.done&&!s.warm),s=a[k].sets[si];s.w=2.5;s.reps=1;skipRest();doneSet(k,si);return true};
        document.querySelectorAll('.island').forEach(e=>e.remove());
        const t1=tick();await wait();const first=island(), flag=ST.settings.restHint;
        document.querySelectorAll('.island').forEach(e=>e.remove());
        tick();await wait();const second=island();
        (0,eval)(back);
        return{st,t1,first,flag,second};
      },SIGNBACK);
      ok(r.t1,'no open working set left — the case is out of date');
      ok(r.st==='off'||r.st==='home'||r.st==='denied','assumed notifications off, the page says '+r.st);
      ok(/Увімкни сповіщення|Turn on notifications/.test(r.first),'no hint at the first rest: "'+r.first+'"');
      is(r.flag,true,'the hint is not remembered');
      ok(!/Увімкни сповіщення|Turn on notifications/.test(r.second),'the hint came twice');
    });

    await t('nothing threw · '+dev,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
