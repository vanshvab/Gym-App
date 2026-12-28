/* OVERHUMAN — a gym found on the map or typed by hand, and its membership (ui/screen-gyms.js gymName, gymFind, gymFee).

   Vanshvab, 28 Dec: «має бути ще мінімальний варіант введення залу, швидкий, як зараз», «можна вручну ввести всі дані, і не
   всі з них є обов'язковими. Або … знайти залу зі списку», «обидва можуть мати можливість редагування»; the price and the
   membership on the phone only. In the running app; the map answers with the reply recorded from Nominatim on 28 Dec
   (test/fixtures/nominatim), read by the Worker's own reader, so the phone sees what the route sends.

     node test/gym-map-fee-ui.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {GY_OFF}=require('./sweep.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const rec=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','nominatim',f+'.json'),'utf8'));
(async()=>{
  const W=await import(path.join(__dirname,'..','worker','gym-find.js'));
  const asked=[];
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-28T10:00:00Z',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    wire:async page=>page.route('**/api/gym/find**',r=>{
      const q=new URL(r.request().url()).searchParams.get('q');asked.push(q);
      const body=/bogstad/i.test(q)?rec('bogstadveien-52-oslo-en'):/sats/i.test(q)?rec('sats-majorstuen-uk'):[];
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rows:W.gymFindRows(body)})});
    })});
  if(!P){console.log('SKIP no playwright');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=ms=>p.waitForTimeout(ms), cur=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:'');
  const reset=()=>ev(o=>{closeSheet();ST.draft=null;(0,eval)(o);save();localStorage.removeItem('overhuman.gymplaces.v1');NAV=[];TAB='train';render()},GY_OFF);
  const idle=()=>ev(()=>document.querySelector('[data-save]').classList.contains('k-idle'));
  try{
    await reset();
    await t('the quick way is still a name and Save: address, hours and description say «необов’язково», the name does not',async()=>{
      await ev(()=>{go('gyms');gyNew()});await wait(200);
      is(await ev(()=>['gy_n','gy_a','gy_h','gy_d'].map(i=>!!document.querySelector('label[for="'+i+'"] .gy-optl,#'+i+'~.gy-optl')||!!(document.getElementById(i).closest('.k-field').querySelector('.gy-optl')))),[false,true,true,true]);
      ok(await idle(),'Save waits for a change');
      await p.fill('#gy_n','Зал біля дому');await wait(100);ok(!(await idle()),'a name is enough for Save');
      await p.click('[data-save]');await wait(300);
      is(await ev(()=>[NAV.map(n=>n.screen),gymFace(gymIds()[1]).name,gymInfo(gymIds()[1])]),[['gyms','gymSet'],'Зал біля дому',{}]);
    });
    await t('the map is asked on «Пошук» only, never while typing (OpenStreetMap forbids a search as you type)',async()=>{
      await reset();await ev(()=>{go('gyms');gyNew()});await wait(200);
      await p.click('#gy_find');await wait(250);is(await cur(),'search');
      asked.length=0;await p.type('#sq','SATS Majorstuen',{delay:30});await wait(1200);
      is(asked,[],'nothing went out while typing');
      await p.press('#sq','Enter');await p.waitForSelector('.gy-found');
      is(asked,['SATS Majorstuen']);
      is(await ev(()=>[document.querySelectorAll('.gy-found').length,document.querySelector('.gy-findfoot .gy-osm').textContent]),[1,'© учасники OpenStreetMap']);
    });
    await t('a gym picked fills name, address and hours, the days in Ukrainian, and Save is offered; every field stays editable',async()=>{
      await p.click('.gy-found');await wait(400);
      is(await cur(),'gymName');
      is(await ev(()=>['gy_n','gy_a','gy_h'].map(i=>document.getElementById(i).value)),
        ['SATS Colosseum','Ryttersmuget, Majorstuen, Осло','Пн–Чт 06:00–22:30; Пт 06:00–21:00; Сб 09:00–19:00; Нд 09:00–20:00']);
      ok(!(await idle()),'Save is offered after a pick');
      await p.fill('#gy_n','SATS біля роботи');
      await p.click('[data-save]');await wait(300);is(await cur(),'gymSet');
    });
    await t('kept on the phone only: the address, hours and map credit are not in the state the sync sends',async()=>{
      const id=await ev(()=>NAV[NAV.length-1].params.id);
      is(await ev(id=>[gymFace(id).name,gymAddr(id),gymInfo(id).osm,JSON.stringify(ST).includes('Ryttersmuget'),JSON.stringify(ST).includes('06:00')],id),
        ['SATS біля роботи','Ryttersmuget, Majorstuen, Осло','node/6660008985',false,false]);
      ok(await ev(()=>/OpenStreetMap/.test(document.querySelector('.gy-who').textContent)),'the credit stands under what came from the map');
    });
    await t('an address the map does not call a gym gives the address and keeps the name typed',async()=>{
      await reset();await ev(()=>{go('gyms');gyNew()});await wait(200);
      await p.fill('#gy_n','Мій підвал');await p.click('#gy_find');await wait(200);
      await p.fill('#sq','Bogstadveien 52 Oslo');await p.press('#sq','Enter');await p.waitForSelector('.gy-found');
      is(await ev(()=>document.querySelectorAll('.gy-found').length),4);
      await p.click('.gy-found');await wait(400);
      is(await ev(()=>['gy_n','gy_a','gy_h'].map(i=>document.getElementById(i).value)),['Мій підвал','Bogstadveien 52B, Majorstuen, Oslo','']);
    });
    await t('a membership: 450 a month is 5 400 a year, and one visit is worked out from this gym\'s workouts with the sum shown',async()=>{
      await reset();await ev(()=>{go('gyms');go('gymSet',{id:'main'});go('gymFee',{id:'main'})});await wait(250);
      ok(await idle(),'Save waits');
      await p.fill('#gy_p','450');await p.selectOption('#gy_c','NOK');await wait(100);await p.click('[data-save]');await wait(250);
      is(await cur(),'gymSet');is(await ev(()=>gymInfo('main')),{price:450,cur:'NOK'});
      is(await ev(()=>JSON.stringify(ST).includes('"price"')),false,'the price is not in the state');
      /* The visits counted by hand: workouts of the first gym (no mark, or main) in the 365 days before 28 Dec. */
      const n=await ev(()=>ST.sessions.filter(s=>(s.gym?s.gym==='main':true)&&s.date<='2026-12-28'&&s.date>'2025-12-28').length);
      await ev(()=>go('gymFee',{id:'main'}));await wait(250);
      const txt=await ev(()=>[...document.querySelectorAll('.gy-cost b')].map(b=>b.textContent.replace(/\s/g,' ')));
      ok(/5[  ]?400/.test(txt[0])&&/kr/.test(txt[0]),'a year: '+txt[0]);
      if(n){ok(txt.length===2,'one visit is shown with '+n+' workouts');ok(new RegExp('÷ '+n+' ').test(await ev(()=>document.querySelector('.gy-fee .k-stack > .gy-nt').textContent)),'the sum names the '+n+' workouts')}
    });
    await t('the reminder needs a date; with a date five days off the gym\'s card says so, and it survives a real reload',async()=>{
      await p.click('#gyremind .swrow');await wait(200);
      is(await ev(()=>[document.getElementById('gy_r').checked,document.querySelector('#gyremind .swrow').getAttribute('aria-checked')]),[false,'false'],'no date, no reminder');
      await p.fill('#gy_u','2027-01-02');await p.click('#gyremind .swrow');await wait(150);
      is(await ev(()=>document.querySelector('#gyremind .swrow').getAttribute('aria-checked')),'true');
      is(await ev(()=>!!gymInfo('main').remind),false,'nothing is kept before Save');
      ok(!(await idle()),'the switch offers Save');
      await p.click('[data-save]');await wait(250);
      is(await ev(()=>gymInfo('main')),{price:450,cur:'NOK',until:'2027-01-02',remind:true});
      await p.reload({waitUntil:'load'});await p.waitForFunction(()=>typeof render==='function'&&typeof gymInfo==='function');await wait(500);
      await ev(()=>{closeSheet();NAV=[];go('gyms',{at:'main'})});await wait(300);
      is(await ev(()=>(document.querySelector('#gynow .gy-due')||{}).textContent),'Абонемент закінчується через 5 днів');
      await ev(()=>go('gymSet',{id:'main'}));await wait(200);
      ok(await ev(()=>/Закінчується через 5 днів/.test(document.getElementById('gyfee_row').textContent)),'the row says it too');
    });
    await t('a gym deleted takes its membership and map words with it',async()=>{
      const g=await ev(()=>{const g=gymAdd('Готель','');gymAddrSet(g,'Вулиця 1');gymInfoSet(g,{price:100,hours:'8–20'});return g});
      await ev(g=>{closeSheet();NAV=[];go('gyms');go('gymSet',{id:g})},g);await wait(200);
      await p.click('.gy-del');await wait(250);await ev(()=>document.querySelector('#scrim .btn.danger').click());await wait(300);
      is(await ev(g=>[gymIds().includes(g),gymInfo(g),gymAddr(g)],g),[false,{},'']);
    });
    is(P.errors||[],[],'page errors');
  }finally{await p.context().browser().close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
