/* OVERHUMAN — "How was your day": stop-asking looked like the confirm button.

   What Ivan saw (21 Dec): he answered sleep, energy, calm and mood, and under
   them the only button was "Stop asking this" — full width, outlined, the
   look of a confirmation. «Хочеться її натиснути, думаючи, що це
   підтвердження. Воно дуже збиває з пантелику.» One tap there would have
   switched the questions off for good.

   The flow this file holds, through the real buttons in a real browser:
     - every tap is kept at once and survives a reload; the same answer tapped
       again clears it;
     - in the Strategy sheet the first button after an answer is Done, and it
       closes the sheet back to exactly where the person was;
     - on the finish screen the block says the answers are saved (the screen's
       own Save workout is the confirmation), with no second Done;
     - "Stop asking" is the last control, a line of text with no plate, smaller
       than Done, still 44 px to the finger and named for VoiceOver;
     - it asks first; "Keep" changes nothing; "Stop asking" turns the
       questions off and closes; the switch in Settings brings them back. */
const {boot,must}=require('./probe.js');
const OPEN="NAV=[];if(SHEET)closeSheet();ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));"+
  "NAV=[{screen:'finish',params:{}}];render()";
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

/* What the block's buttons are, in the order they are drawn, read off the page. */
function look(root){
  const box=document.querySelector(root), sc=box&&box.querySelectorAll('.scale');
  if(!sc||!sc.length)return null;
  const card=sc[0].closest('.card');
  const btns=[...card.querySelectorAll('button')].filter(function(b){return !b.closest('.scale')});
  return{scales:sc.length,
    after:btns.map(function(b){const c=getComputedStyle(b),r=b.getBoundingClientRect();
      return{cls:b.className,name:b.getAttribute('aria-label')||b.textContent.trim(),h:Math.round(r.height),
        fs:parseFloat(c.fontSize),bg:c.backgroundColor,border:c.borderTopWidth+' '+c.borderTopStyle,y:r.top}}),
    saved:!!card.querySelector('.wellsaved'),
    last:(function(){const all=[...card.querySelectorAll('button')];return all[all.length-1].className})()};
}
const clear="setPrivDay(today(),{sleep:null,energy:null,calm:null,mood:null});setAskWellbeing(true)";

(async function(){
  for(const lang of ['uk','en']){
    /* Noon: the answers belong to a day, and a run that crossed midnight looked for them in the new one (CI, 28 Dec, 23:00 UTC). */
    const noon=new Date();noon.setHours(12,0,0,0);
    const P=await boot({lang,seed:'lifter',clockRun:noon,page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=function(js){return pg.evaluate(new Function(js))};
    await ev(clear+';'+OPEN);await pg.waitForTimeout(250);

    await t(lang+': stop-asking looked like the confirm button — on the finish screen it is now the last line, quiet text',async function(){
      const a=await pg.evaluate(look,'#view');
      must(a&&a.scales===4,'the four questions are not on the finish screen');
      must(a.after.length===1&&!a.saved,'before any answer there is nothing to confirm, so only "Stop asking" is there: '+JSON.stringify(a.after));
      const s=a.after[0];
      if(!/wellstop/.test(s.cls))throw new Error('the control under the scales is not "Stop asking": '+s.cls);
      if(!/rgba\(0, 0, 0, 0\)|transparent/.test(s.bg)||!/^0px/.test(s.border))throw new Error('"Stop asking" still has a plate or an outline: '+s.bg+' / '+s.border);
      if(s.h<44)throw new Error('"Stop asking" is '+s.h+' px to the finger');
      if(!s.name||s.name.length<12)throw new Error('"Stop asking" has no name that says what stops: '+s.name);
    });

    await t(lang+': an answer on the finish screen is kept at once, says so, and the same tap again clears it',async function(){
      await ev("document.querySelectorAll('#view .scale')[0].children[3].click()");await pg.waitForTimeout(120);
      must(await ev("return (privDay(today())||{}).sleep")===3,'the tap did not save the answer');
      const a=await pg.evaluate(look,'#view');
      must(a.saved,'no "Saved" after the first answer');
      /* «✓ Збережено» looked smaller than «Більше не питати» (Ivan, 21 Dec): the confirmation reads stronger */
      const w=await ev("const s=getComputedStyle(document.querySelector('#view .wellsaved')),q=getComputedStyle(document.querySelector('#view .wellstop'));"+
        "return {sf:parseFloat(s.fontSize),sw:+s.fontWeight,qf:parseFloat(q.fontSize),qw:+q.fontWeight}");
      must(w.sf>w.qf&&w.sw>w.qw,'"Saved" is not stronger than "Don\'t ask again": '+JSON.stringify(w));
      must(a.after.length===1&&/wellstop/.test(a.last),'the finish screen grew a second button, or "Stop asking" is not last: '+JSON.stringify(a.after));
      await ev("document.querySelectorAll('#view .scale')[0].children[3].click()");await pg.waitForTimeout(120);
      must(await ev("return (privDay(today())||{}).sleep")===null,'tapping the same answer again did not clear it');
      must(!(await pg.evaluate(look,'#view')).saved,'"Saved" stayed with nothing answered');
    });

    await t(lang+': an answer tapped survives a real reload',async function(){
      await ev("document.querySelectorAll('#view .scale')[2].children[4].click()");await pg.waitForTimeout(120);
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
      must(await ev("return (privDay(today())||{}).calm")===4,'the answer was gone after a reload');
    });

    await t(lang+': in the Strategy sheet Done comes first after an answer and "Stop asking" last and smaller',async function(){
      await ev(clear+";NAV=[];TAB='strat';render();feelSheet()");await pg.waitForTimeout(400);
      let a=await pg.evaluate(look,'#scrim');
      must(a&&a.scales===4,'the sheet did not open with the four questions');
      must(a.after.length===1,'Done is offered before anything was answered: '+JSON.stringify(a.after));
      await ev("document.querySelectorAll('#scrim .scale')[3].children[2].click()");await pg.waitForTimeout(300);
      a=await pg.evaluate(look,'#scrim');
      must(a.after.length===2,'no Done after an answer: '+JSON.stringify(a.after));
      const [done,stop]=a.after;
      if(!/primary/.test(done.cls))throw new Error('the first button is not the primary Done: '+done.cls);
      if(!/wellstop/.test(stop.cls)||stop.y<=done.y)throw new Error('"Stop asking" is not under Done');
      if(!(stop.fs<done.fs))throw new Error('"Stop asking" is as large as Done: '+stop.fs+' vs '+done.fs);
      must(await ev("return (privDay(today())||{}).mood")===2,'the answer in the sheet was not saved');
    });

    await t(lang+': Done closes the sheet and leaves the page where it was',async function(){
      const before=await ev("return {nav:JSON.stringify(NAV),tab:TAB,y:Math.round((document.scrollingElement||document.documentElement).scrollTop)}");
      await ev("document.querySelector('#scrim .k-btn.primary').click()");await pg.waitForTimeout(400);
      const after=await ev("return {open:!!SHEET,sheet:!!document.querySelector('#scrim .sheet'),nav:JSON.stringify(NAV),tab:TAB,y:Math.round((document.scrollingElement||document.documentElement).scrollTop)}");
      must(!after.open&&!after.sheet,'Done did not close the sheet');
      must(after.nav===before.nav&&after.tab===before.tab&&after.y===before.y,'Done moved the person: '+JSON.stringify([before,after]));
      must(await ev("return (privDay(today())||{}).mood")===2,'closing lost the answer');
    });

    await t(lang+': "Stop asking" asks first, in the same sheet; "Keep" changes nothing and brings the questions back',async function(){
      await ev("feelSheet()");await pg.waitForTimeout(300);
      await ev("document.querySelector('#scrim .wellstop').click()");await pg.waitForTimeout(300);
      const q=await ev("return {sheets:document.querySelectorAll('#scrim .sheet').length,q:!!document.querySelector('#scrim .wellq'),scales:document.querySelectorAll('#scrim .scale').length,on:asksWellbeing()}");
      must(q.sheets===1&&q.q&&q.scales===0,'the question is not in the one sheet: '+JSON.stringify(q));
      must(q.on===true,'asking turned the questions off before the answer');
      await ev("document.querySelector('#scrim .wellq .k-btn:not(.danger)').click()");await pg.waitForTimeout(300);
      const k=await ev("return {on:asksWellbeing(),scales:document.querySelectorAll('#scrim .scale').length}");
      must(k.on===true&&k.scales===4,'"Keep asking" did not leave everything as it was: '+JSON.stringify(k));
    });

    await t(lang+': the question lists what goes, each a place that reads the answers, and where to turn it back on',async function(){
      await ev("document.querySelector('#scrim .wellstop').click()");await pg.waitForTimeout(300);
      const q=await ev("return {rows:[...document.querySelectorAll('#scrim .wellq .welllose')].map(function(r){return r.textContent.trim()}),"+
        "want:WELL_LOSE.map(function(x){return t(x[1])}),where:(document.querySelector('#scrim .wellwhere')||{}).textContent||'',path:t('well.where'),"+
        "h:Math.round(document.querySelector('#scrim .sheet').getBoundingClientRect().height),vh:innerHeight}");
      must(q.rows.length===3&&JSON.stringify(q.rows)===JSON.stringify(q.want),'the list is not the three things that read the answers: '+JSON.stringify(q.rows));
      must(q.where.trim()===q.path,'the way back is not its own line: '+q.where);
      /* each line is true: the supplement check reads the answers, and the Strategy row and the Today tile are
         drawn only while the questions are on */
      const src=await ev("return {supp:/privDay/.test(String(sleepAfter))&&/privDay/.test(String(energyOn))&&SUPP_METRICS.some(function(m){return m.k==='sleep'})&&SUPP_METRICS.some(function(m){return m.k==='energy'})}");
      must(src.supp,'the supplement check no longer reads sleep and energy from the answers');
      await ev("document.querySelector('#scrim .wellq .k-btn:not(.danger)').click()");await pg.waitForTimeout(250);
    });

    await t(lang+': confirming "Stop asking" turns the questions off, closes the sheet, and Settings turns them back on',async function(){
      await ev("document.querySelector('#scrim .wellstop').click()");await pg.waitForTimeout(250);
      await ev("document.querySelector('#scrim .wellq .k-btn.danger').click()");await pg.waitForTimeout(350);
      const o=await ev("return {on:asksWellbeing(),open:!!SHEET}");
      must(o.on===false&&!o.open,'not off and closed: '+JSON.stringify(o));
      await ev(OPEN);await pg.waitForTimeout(200);
      must(!(await pg.evaluate(look,'#view')),'the finish screen still asks');
      must(await ev("return (privDay(today())||{}).mood")===2,'turning the questions off lost the answers given');
      const gone=await ev("TAB='strat';NAV=[];render();const strat=!!document.querySelector('#view [onclick*=\"feelSheet\"]');"+
        "TAB='health';NAV=[];render();const today=!!document.querySelector('#view [onclick*=\"feelSheet\"]');return {strat,today,toast:(document.querySelector('#island')||{}).textContent||'',path:t('well.where')}");
      must(!gone.strat&&!gone.today,'with the questions off the Strategy row or the Today tile is still there: '+JSON.stringify(gone));
      must(gone.toast.indexOf(gone.path)>=0,'the toast does not repeat the way back: '+gone.toast);
      /* the way back is spelled as the app spells it: the Settings screen, its Training row, and on the
         Training screen that row opens, the switch (Settings variant B+: one row per section, #280) */
      const st=await ev("NAV=[];TAB='me';render();setSheet();const p=t('well.where').split(' › ');"+
        "const title=function(){return (document.querySelector('#view .k-title,#view .k-htitle')||{}).textContent||document.title};"+
        "const head=title(),root=NAV.map(function(x){return x.screen});"+
        "const row=[...document.querySelectorAll('#view .k-row')].find(function(b){return (b.querySelector('.k-label')||b).textContent.trim()===p[1]});"+
        "const secs=[...document.querySelectorAll('#view .k-row')].map(function(e){return (e.querySelector('.k-label')||e).textContent.trim()});"+
        "if(row)row.click();"+
        "const sw=[...document.querySelectorAll('#view .swrow')].find(function(b){return b.textContent.trim()===p[2]});"+
        "return {p,sw:!!sw,on:sw&&sw.getAttribute('aria-checked'),secs,head,nav:root,sub:title(),subNav:NAV.map(function(x){return x.screen})}");
      must(st.nav[st.nav.length-1]==='settings'&&st.head.indexOf(st.p[0])>=0,'the screen is not called "'+st.p[0]+'": '+JSON.stringify([st.head,st.nav]));
      must(st.secs.indexOf(st.p[1])>=0,'no "'+st.p[1]+'" row in Settings: '+JSON.stringify(st.secs));
      must(st.sub.indexOf(st.p[1])>=0&&st.subNav.length===st.nav.length+1,'the "'+st.p[1]+'" row did not open the '+st.p[1]+' screen: '+JSON.stringify([st.sub,st.subNav]));
      must(st.sw&&st.on==='false','no switch named "'+st.p[2]+'" on Settings › '+st.p[1]+': '+JSON.stringify(st));
      await ev("setWellS('1');"+OPEN);await pg.waitForTimeout(200);
      const b=await pg.evaluate(look,'#view');
      must(b&&b.scales===4,'the switch in Settings did not bring the questions back');
    });

    await t(lang+': on the finish screen "Keep" just closes the question; "Stop asking" removes the block',async function(){
      await ev("document.querySelector('#view .wellstop').click()");await pg.waitForTimeout(250);
      await ev("document.querySelector('#scrim .wellq .k-btn:not(.danger)').click()");await pg.waitForTimeout(250);
      must(await ev("return !SHEET&&asksWellbeing()&&document.querySelectorAll('#view .scale').length===4"),'"Keep asking" changed something');
      await ev("document.querySelector('#view .wellstop').click()");await pg.waitForTimeout(250);
      await ev("document.querySelector('#scrim .wellq .k-btn.danger').click()");await pg.waitForTimeout(250);
      must(await ev("return !SHEET&&!asksWellbeing()&&!document.querySelector('#view .scale')"),'"Stop asking" did not take the block away');
      await ev("setAskWellbeing(true)");
    });

    await t(lang+': no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.slice(0,3).join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
