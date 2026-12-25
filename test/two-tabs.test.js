/* OVERHUMAN — the app open in two tabs of one browser: neither writes over the other (data/tabs.js).
   Two pages of one browser context share localStorage the way two tabs do. The server never answers here, so nothing
   but the browser itself can bring the two copies together.

     node test/two-tabs.test.js                                                  */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(n,c,x)=>{if(c)pass++;else{fail++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x))}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  const p=await boot({lang:'en',seed:'lifter',wire:async page=>{await page.context().route('**/api/**',r=>r.abort())}});
  if(!p){console.log('SKIP: no browser');process.exit(1)}
  const a=p.page, errs=[];
  const open=async()=>{const [b]=await Promise.all([a.waitForEvent('popup'),a.evaluate(()=>{window.open(location.href)})]);
    b.on('pageerror',e=>errs.push(String(e.message||e)));await b.waitForLoadState('load');await b.waitForTimeout(700);return b};
  let b=await open();
  const both=async f=>[await a.evaluate(f),await b.evaluate(f),await a.evaluate('('+String(f).replace(/\bST\b/g,"JSON.parse(localStorage.getItem('overhuman.v1'))")+')()')];
  const same=(n,v,want)=>ok(n,v.every(x=>JSON.stringify(x)===JSON.stringify(want)),v);

  /* 1. One tab changes, the other sees it without a tap. */
  await a.evaluate(()=>{ST.profile.name='Olena';save()});
  await wait(150);
  same('a name typed in one tab is in the other',await both(()=>ST.profile.name),'Olena');

  /* 2. The case that lost work: the second tab saves something else after the first. */
  await b.evaluate(()=>{ST.mesos[0].name='Renamed in B';save()});
  await wait(150);
  await a.evaluate(()=>{ST.profile.height=171;save()});
  await wait(150);
  same('a program renamed in one tab survives a save in the other',await both(()=>[ST.mesos[0].name,ST.profile.height]),['Renamed in B',171]);

  /* 3. Both write before either has seen the other: the same moment, held apart by keeping the news from tab A. */
  const deaf=pg=>pg.evaluate(()=>{window.__see=tabSee;tabSee=function(o){return o?window.__see(o):false}});
  const hear=pg=>pg.evaluate(()=>{tabSee=window.__see;tabSee()});
  const n0=await a.evaluate(()=>ST.sessions.length);
  await deaf(a);
  const gone=await b.evaluate(()=>{const s=ST.sessions[0];ST.sessions=ST.sessions.filter(x=>x!==s);dropRec('sess',s.id);ST.mesos[0].name='B wins the name';save();return s.id});
  await wait(100);
  ok('tab A has not seen it yet (or this checks nothing)',await a.evaluate(id=>ST.sessions.some(s=>s.id===id),gone));
  await a.evaluate(()=>{ST.profile.height=172;ST.draft={start:Date.now(),date:'2026-12-24',name:'Live',ex:[]};save()});
  await wait(200);await hear(a);await wait(200);
  same('both changes are kept',await both(()=>[ST.mesos[0].name,ST.profile.height]),['B wins the name',172]);
  same('a workout deleted in one tab stays deleted',await both(()=>ST.sessions.length),n0-1);
  same('the live workout started in the other tab is kept',await both(()=>ST.draft&&ST.draft.name),'Live');

  /* 4. A live workout is not brought back by a tab that never touched it. */
  await deaf(a);
  await b.evaluate(()=>{ST.draft=null;save()});
  await wait(100);
  await a.evaluate(()=>{ST.profile.height=173;save()});
  await wait(200);await hear(a);await wait(200);
  same('a workout finished in one tab does not come back from the other',await both(()=>[ST.draft,ST.profile.height]),[null,173]);

  /* 5. Two saves in a row before the join: what the tab changed itself still counts as its own. */
  await deaf(a);
  await b.evaluate(()=>{ST.profile.name='Marta';save()});
  await wait(100);
  await a.evaluate(()=>{ST.draft={start:Date.now(),date:'2026-12-24',name:'Second',ex:[]};save();ST.profile.height=174;save()});
  await wait(200);await hear(a);await wait(200);
  same('two quick saves lose nothing',await both(()=>[ST.profile.name,ST.draft&&ST.draft.name,ST.profile.height]),['Marta','Second',174]);
  await a.evaluate(()=>{ST.draft=null;save()});await wait(150);

  /* 6. Typing in one tab is not interrupted by the other. */
  await a.evaluate(()=>{const i=document.createElement('input');i.id='two-tabs-f';document.querySelector('#view').appendChild(i);i.focus();i.value='half a sen'});
  await b.evaluate(()=>{ST.mesos[0].name='While typing';save()});
  await wait(300);
  ok('a field being typed in stays as it is',await a.evaluate(()=>{const i=document.getElementById('two-tabs-f');return !!i&&i.value==='half a sen'&&document.activeElement===i}));
  await a.evaluate(()=>{const i=document.getElementById('two-tabs-f');if(i){i.blur();i.remove()}});

  /* 7. It ends: after everything has settled nobody keeps writing. */
  await wait(200);
  const m1=await a.evaluate(()=>localStorage.getItem('overhuman.tabs'));await wait(600);
  ok('the tabs do not answer each other for ever',m1===await a.evaluate(()=>localStorage.getItem('overhuman.tabs')));

  /* 8. A reload reads the joined state. */
  await a.reload({waitUntil:'load'});await a.waitForTimeout(700);
  same('and it is all there after a reload',await both(()=>[ST.mesos[0].name,ST.profile.name,ST.profile.height,ST.sessions.length]),['While typing','Marta',174,n0-1]);

  /* 9. Another person signs in: this tab's data never joins theirs. */
  await deaf(a);
  await b.evaluate(()=>{ST=blank();ST.settings.lang='en';ST.onboard={done:true,auth:true,imp:true,you:true};
    authKeep({token:'b'.repeat(64),user:{id:'someoneelse00001',handle:'other_one',name:'Other'}});ST.profile.name='Other';save()});
  await wait(100);
  await a.evaluate(()=>{ST.profile.height=199;save()});
  await wait(200);await hear(a);await wait(200);
  same('another account in one tab: nothing of the first is mixed in',await both(()=>[ST.profile.name,ST.sessions.length,ST.mesos.length,ST.profile.height===199]),['Other',0,0,false]);

  ok('no page errors',!p.errors.length&&!errs.length,[p.errors,errs]);
  await p.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crash',e.stack);process.exit(1)});
