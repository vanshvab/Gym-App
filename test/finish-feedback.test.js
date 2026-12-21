/* OVERHUMAN — how a workout went, end to end through the running app
   (Ivan, 21 Dec: step 1 = variant B, «варіант Б твій подобається»; steps 2 and 3
   as on the picture, «гарно, зрозуміло»)

   Step 1, the finish screen: each trained muscle its own card, three step
   sliders — pump, soreness since last time, load. Soreness is ONE record with
   the workout's row (d.fb[k].sore, soreLogRow): answered there, it stands here
   answered and says so, so it is never asked twice.
   Step 2, after Save: a joint that hurt, per movement (d.jp → sess.jp).
   Step 3: what changes next week, and a stand-in for a movement that hurt.

     node test/finish-feedback.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message||e))}}
function ok(c,m){if(!c)throw new Error(m)}

/* An open workout of the active plan's first day with every set done, in a week
   that still has a next one to plan (the fixture stands at its last week). */
const OPEN="NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);m.weeks=Math.max(m.weeks,mesoWeek(m)+1);beginDay(m,0,mesoWeek(m));"+
  "ST.draft.fb={};ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});save();";

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T10:00:00Z',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const fin=async()=>{await P.screen(OPEN+"NAV=[{screen:'finish',params:{}}]",'#fbk')};
  const tapStop=async(sel,i)=>{
    await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),sel);
    const b=await pg.evaluate(([s,i])=>{const r=document.querySelectorAll(s+' .k-stepdot')[i].getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},[sel,i]);
    await pg.mouse.click(b[0],b[1]);await pg.waitForTimeout(250);
  };
  try{
    await fin();
    const ks=await pg.evaluate(()=>[...document.querySelectorAll('.fbk-card')].map(e=>e.dataset.fb));
    const want=await pg.evaluate(()=>feedbackMuscles(draftDone()));
    must(want.length>=2,'the day trains at least two muscles directly: '+want);

    await t('one card per muscle the workout trained, three sliders each, none answered',async()=>{
      ok(JSON.stringify(ks)===JSON.stringify(want),'cards '+ks+' / muscles '+want);
      const q=await pg.evaluate(()=>[...document.querySelectorAll('.fbk-card')].map(c=>({n:c.querySelectorAll('.k-step').length,
        none:[...c.querySelectorAll('.k-step')].every(s=>s.getAttribute('aria-valuetext')==='Not answered'),
        a:c.querySelector('.fbk-ans').textContent,pic:!!c.querySelector('.fbk-head svg,.fbk-head img,.fbk-head .exfig,.fbk-head [class*=pic]')})));
      q.forEach((c,i)=>{ok(c.n===3,ks[i]+' has '+c.n+' sliders');ok(c.none,ks[i]+' starts answered');ok(c.a==='Not answered','answer shown: '+c.a)});
    });

    const k=ks[0];
    await t('a tap on the load slider stores the answer and shows it on the right',async()=>{
      await tapStop('#step-fbk-'+k+'-load',2);
      const r=await pg.evaluate(k=>({v:ST.draft.fb[k].load,a:document.querySelector('[data-fb="'+k+'"] .fbk-q:last-child .fbk-ans').textContent}),k);
      ok(r.v===2,'stored '+r.v);ok(r.a==='Too much','shows '+r.a);
    });
    await t('the pump answer is its own field beside it',async()=>{
      await tapStop('#step-fbk-'+k+'-pump',0);
      const f=await pg.evaluate(k=>ST.draft.fb[k],k);
      ok(f.pump===0&&f.load===2,JSON.stringify(f));
    });
    await t('the answers survive closing the app',async()=>{
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
      await P.screen("NAV=[{screen:'finish',params:{}}]",'#fbk');
      const r=await pg.evaluate(k=>({f:ST.draft.fb[k],v:document.getElementById('step-fbk-'+k+'-load').getAttribute('aria-valuenow')}),k);
      ok(r.f.load===2&&r.f.pump===0&&r.v==='2',JSON.stringify(r));
    });

    const k2=ks[1];
    await t('soreness answered in the workout stands answered here, said where it came from, and is not stored twice',async()=>{
      const n0=await pg.evaluate(()=>(ST.soreLog||[]).length);
      await pg.evaluate(k=>{soreLogSet(k+':1')},k2);
      const n1=await pg.evaluate(()=>(ST.soreLog||[]).length);
      await P.screen("NAV=[{screen:'finish',params:{}}]",'#fbk');
      const r=await pg.evaluate(k=>{const c=document.querySelector('[data-fb="'+k+'"]'), q=c.querySelectorAll('.fbk-q')[1];
        return{a:q.querySelector('.fbk-ans').textContent,sub:q.querySelector('small').textContent,v:q.querySelector('.k-step').getAttribute('aria-valuenow'),n:(ST.soreLog||[]).length}},k2);
      ok(n1===n0+1,'the workout row writes one answer: '+n0+' → '+n1);
      ok(r.a==='Healed early'&&r.v==='1','shows '+JSON.stringify(r));
      ok(r.sub==='answered in the workout',r.sub);
      ok(r.n===n1,'drawing the finish screen wrote '+(r.n-n1)+' more');
    });
    await t('soreness picked on the card is the same record: the session field and the day\'s soreness answer',async()=>{
      await tapStop('#step-fbk-'+k+'-sore',3);
      const r=await pg.evaluate(k=>({f:ST.draft.fb[k],now:soreNow(k)}),k);
      ok(r.f.sore===3&&r.f.src==='finish',JSON.stringify(r.f));
      ok(r.now&&r.now.level===1,'still sore reaches the day\'s answer as "a bit": '+JSON.stringify(r.now));
    });

    let n0;
    await t('Save asks about joints first and stores nothing yet',async()=>{
      n0=await pg.evaluate(()=>ST.sessions.length);
      await pg.evaluate(()=>document.getElementById('finsave').scrollIntoView());
      await pg.click('#finsave');await pg.waitForTimeout(400);
      const r=await pg.evaluate(()=>({sheet:!!document.getElementById('jp_done'),draft:!!ST.draft,n:ST.sessions.length,
        ex:[...document.querySelectorAll('.jp-ex')].map(e=>e.dataset.ex),want:jpAsk(ST.draft).reduce((a,g)=>a.concat(g.ex),[])}));
      ok(r.sheet&&r.draft&&r.n===n0,JSON.stringify(r));
      ok(r.ex.length&&JSON.stringify(r.ex)===JSON.stringify(r.want),'one row per movement with a working set: '+r.ex);
    });

    let ex0;
    await t('"A bit" on a movement, Done: the session is stored with the answer, then what changes next week',async()=>{
      ex0=await pg.evaluate(()=>document.querySelector('.jp-ex').dataset.ex);
      /* the same movement hurt a bit last time too, so the stand-in is offered */
      await pg.evaluate(id=>{const prev=ST.sessions.find(s=>s.entries.some(e=>e.exId===id));prev.jp={[id]:1};save()},ex0);
      await pg.click('.jp-ex[data-ex="'+ex0+'"] button[data-v="1"]');await pg.waitForTimeout(250);
      await pg.click('#jp_done');await pg.waitForTimeout(600);
      const r=await pg.evaluate(id=>({n:ST.sessions.length,jp:ST.sessions[0].jp,draft:ST.draft,
        title:(document.querySelector('#scrim h3')||{}).textContent,rows:document.querySelectorAll('.fbk-rrow').length,offer:!!document.querySelector('.fbk-offer[data-ex="'+id+'"]')}),ex0);
      ok(r.n===n0+1&&!r.draft,'stored: '+r.n);
      ok(r.jp&&r.jp[ex0]===1&&Object.keys(r.jp).length===1,'jp '+JSON.stringify(r.jp));
      ok(r.title==='What changes next week',r.title);
      ok(r.rows>=1,'rows '+r.rows);ok(r.offer,'the stand-in offer for the movement that hurt twice');
    });
    await t('Replace puts the stand-in into the plan and files the movement as hurting; Keep undoes it and is stamped',async()=>{
      await pg.click('.fbk-offer button[data-v="swap"]');await pg.waitForTimeout(300);
      const a=await pg.evaluate(id=>{const m=ST.mesos.find(x=>x.active),o=FBRES.offers[0];
        return{to:o.to,slots:m.days.reduce((n,d)=>n+d.slots.filter(s=>s.exId===o.to).length,0),old:m.days.reduce((n,d)=>n+d.slots.filter(s=>s.exId===id).length,0),
          off:injuries().some(x=>(x.off||[]).indexOf(id)>=0),line:(document.querySelector('.fbk-offer .tiny.dim')||{}).textContent}},ex0);
      ok(a.old===0&&a.slots>=1,'plan '+JSON.stringify(a));ok(a.off,'filed under injuries');
      ok(/^Next time: /.test(a.line||''),a.line);
      await pg.click('.fbk-offer button[data-v="keep"]');await pg.waitForTimeout(300);
      const b=await pg.evaluate(id=>{const m=ST.mesos.find(x=>x.active);
        return{old:m.days.reduce((n,d)=>n+d.slots.filter(s=>s.exId===id).length,0),off:injuries().some(x=>(x.off||[]).indexOf(id)>=0),dec:ST.learn.dec['jp:'+id]}},ex0);
      ok(b.old>=1&&!b.off,'undone '+JSON.stringify(b));
      ok(b.dec&&b.dec.choice==='keep'&&typeof b.dec.at==='number','stamped '+JSON.stringify(b.dec));
    });

    await t('Skip stores the session with no joint answer — not asked is never "no"',async()=>{
      await pg.evaluate(()=>closeSheet());
      await fin();
      await pg.evaluate(()=>document.getElementById('finsave').click());await pg.waitForTimeout(400);
      await pg.evaluate(()=>{const b=document.querySelector('.jp-ex button[data-v="0"]');b.click()});await pg.waitForTimeout(200);
      await pg.click('#jp_skip');await pg.waitForTimeout(500);
      const r=await pg.evaluate(()=>({draft:!!ST.draft,jp:ST.sessions[0].jp}));
      ok(!r.draft&&r.jp===undefined,JSON.stringify(r));
    });
    await t('the Ukrainian has every key the screen uses',async()=>{
      const miss=await pg.evaluate(()=>{const ks=Object.keys(STR).filter(k=>k.indexOf('fbk.')===0);return ks.length<40?['only '+ks.length+' keys']:ks.filter(k=>!STR[k].uk)});
      ok(!miss.length,'no Ukrainian for '+miss);
    });
    ok(!P.errors.length,'page errors: '+P.errors.join(' | '));
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
