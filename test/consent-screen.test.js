/* OVERHUMAN — the two consents through the running app and the REAL Worker
   (every /api call handed to worker/index.js over the real schema).

   Expected (legal R3, App Store 5.1.2(i); the behaviour agreed with Ivan):
     - a signed-in account that never answered is asked at start, one
       question at a time: keep a copy in the account, then AI;
     - "Only on this phone" means not one POST /api/state, and the server
       holds no copy; the AI answer is kept on the server;
     - after a reload nothing is asked again (the answers come from the account);
     - Settings → Private: turning the copy on sends the state; turning it off
       asks first and deletes the copy on the server; the phone keeps its data;
     - in English nothing in the questions is left in Ukrainian;
     - an account that agreed under wording 1 keeps its cycle on the phone and is asked once
       about the copy again (its list names more, 28 Dec), then whether to keep the cycle with the account too (15 Dec).
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;

async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push(init.method+' '+u.pathname);
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;

async function run(lang){
  const W=await H.boot();
  const a=W.user('anna','Anna',{consent:false});
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang,seed:'lifter',state:SIGNIN(a)});
  if(!p)return null;
  const o={};
  const q=sql=>W.DB.db.prepare(sql).get();
  const asked=()=>p.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');return s?{kind:s.getAttribute('data-consent'),text:s.innerText}:null});

  /* a start with the session already there: the way a returning person opens the app */
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="sync"]',{timeout:8000});
  o.first=await asked();
  await p.page.click('#scrim .cnsheet [data-no]');
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="ai"]',{timeout:8000});
  o.second=await asked();
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});
  /* a change that would be synced, and time for the sync to have gone */
  await p.page.evaluate("ST.profile.name='Anna';save();syncNow(false)");
  await p.page.waitForTimeout(800);
  o.pushedWithout=calls.filter(c=>c==='POST /api/state').length;
  o.copyWithout=q('SELECT COUNT(*) n FROM user_state').n;
  o.server=W.DB.db.prepare('SELECT kind,granted FROM consents ORDER BY kind').all();

  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(1500);
  o.askedAgain=await asked();

  /* Settings → Access and privacy: the copy on. The two switches of the root's old Privacy panel live there since
     Settings took the iPhone's shape (21 Dec): the copy on its own screen, AI as the master of AI features. */
  const SYNC="setSheet();go('access');go('accDet',{k:'sync'})", AIALL="setSheet();go('access');go('accAi')";
  const sw=fn=>p.page.evaluate(f=>{const r=[...document.querySelectorAll('#view .swrow')].find(r=>(r.getAttribute('onclick')||'').indexOf(f+'(')===0);return r?r.getAttribute('aria-checked'):'none'},fn);
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  const syncRow=await sw('accSyncS');
  await p.sheet(AIALL,'#view .swrow[onclick^="accAiAllS"]');
  o.rows=[syncRow,await sw('accAiAllS')];
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  await p.page.click('#view .swrow[onclick^="accSyncS"]');
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.sync&&CL().consent.sync.granted,null,{timeout:8000});
  await p.page.waitForTimeout(1200);
  o.pushedWith=calls.filter(c=>c==='POST /api/state').length;
  o.copyWith=q('SELECT COUNT(*) n FROM user_state_parts').n;

  /* and off: asked first, then the copy is gone and the phone keeps its data */
  await p.sheet(SYNC,'#view .swrow[onclick^="accSyncS"]');
  await p.page.click('#view .swrow[onclick^="accSyncS"]');
  await p.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  o.confirm=await p.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await p.page.click('#scrim .btn.danger');
  await p.page.waitForFunction(()=>CL().consent.sync.granted===false,null,{timeout:8000});
  await p.page.waitForTimeout(300);
  o.copyAfter=q('SELECT COUNT(*) n FROM user_state_parts').n+q('SELECT COUNT(*) n FROM user_state').n;
  o.phoneKept=await p.value("ST.profile.name==='Anna'&&ST.sessions.length>0");
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

/* Decision of 15 Dec (GDPR art. 9: a new purpose needs its own consent): an account that agreed to the copy
   under wording 1 — which said the cycle never leaves the phone — keeps its cycle on the phone and is asked
   once whether to keep it with the account too; "not now" is asked again no sooner than 30 days later.
   First days from the made-up Period Calendar backup. */
/* The push itself is waited for, not a fixed time: an answer starts a sync of its own, and a change made while
   it runs goes with the next one. What never arrives comes back as it is, and the check on it fails. */
async function pushed(page,stored,word){
  for(let i=0;i<60&&stored().indexOf(word)<0;i++)await page.waitForTimeout(250);
  return stored();
}
async function runCycle(lang){
  const W=await H.boot();
  const a=W.user('vera','Vera',{syncV:'1'});              // both consents given, wording 1
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.sex='f';save();"});
  if(!p)return null;
  const o={};
  const asked=()=>p.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');return s?{kind:s.getAttribute('data-consent'),text:s.innerText}:null});
  const stored=()=>{const r=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(a.id);if(!r)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(a.id).map(x=>x.data).join('');
    return r.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(d,'base64')).toString():d};
  await p.page.evaluate(()=>localStorage.setItem('overhuman.private.v1',JSON.stringify({v:1,cycle:{has:true,asked:'2019-08-22'},
    periods:['2019-08-22','2019-09-19'],ends:{'2019-09-19':'2019-09-23'},days:{'2019-09-19':{flow:2}},ask:true})));
  await p.page.reload({waitUntil:'load'});
  /* wording 1 did not name everything the copy holds, so the copy is asked first (28 Dec), and the cycle after its yes */
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="sync"][data-again]',{timeout:8000});
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="cycle"]',{timeout:8000});
  o.first=await asked();
  await p.page.evaluate("ST.profile.name='Vera';save();syncNow(false)");
  o.beforeYes=await pushed(p.page,stored,'Vera');
  await p.page.click('#scrim .cnsheet [data-no]');
  await p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});
  o.laterKept=await p.value("JSON.parse(localStorage.getItem('overhuman.private.v1')).later>0");
  o.consentAfterNo=W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='sync'").get(a.id);
  o.cycleAfterNo=W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='cycle'").get(a.id)||null;
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(1500);
  o.askedAgain=await asked();
  /* a month on */
  await p.page.evaluate(()=>{const k='overhuman.private.v1',x=JSON.parse(localStorage.getItem(k));x.later=Date.now()-31*864e5;localStorage.setItem(k,JSON.stringify(x))});
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="cycle"]',{timeout:8000});
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});
  await p.page.waitForTimeout(1500);
  o.consentAfterYes=W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='sync'").get(a.id);
  o.cycleAfterYes=W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='cycle'").get(a.id)||null;
  o.afterYes=stored();
  o.periods=await p.value('PRIV.periods');
  o.oldKey=await p.value("localStorage.getItem('overhuman.private.v1')");
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

/* GDPR Art. 9 (Ivan and the coordinator, 20 Dec): the cycle's own question goes to EVERY account that keeps a
   cycle, a new one included — after the copy and AI, in the same sheet — and nothing of the cycle reaches the
   account before its yes. Off in Settings asks first and takes the cycle out of the copy; the phone keeps it. */
async function runNew(lang){
  const W=await H.boot();
  const a=W.user('nina','Nina',{consent:false});
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.sex='f';ST.profile.name='Nina';save();setCycle(true);addPeriod('2019-08-22');addPeriod('2019-09-19');setPrivDay('2019-09-19',{flow:2});"});
  if(!p)return null;
  const o={kinds:[]};
  const asked=()=>p.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');return s?{kind:s.getAttribute('data-consent'),text:s.innerText}:null});
  const stored=()=>{const r=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(a.id);if(!r)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(a.id).map(x=>x.data).join('');
    return r.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(d,'base64')).toString():d};
  await p.page.reload({waitUntil:'load'});
  for(const want of ['sync','ai']){
    await p.page.waitForSelector('#scrim .cnsheet[data-consent="'+want+'"]',{timeout:8000});
    o.kinds.push((await asked()).kind); await p.page.click('#scrim .cnsheet [data-yes]');
  }
  await p.page.waitForSelector('#scrim .cnsheet[data-consent="cycle"]',{timeout:8000});
  o.cycleQ=await asked(); o.kinds.push(o.cycleQ.kind);
  await p.page.evaluate("syncNow(false)");
  o.beforeYes=await pushed(p.page,stored,'Nina');
  o.footerBefore=await p.page.evaluate(()=>cyPrivText());
  await p.page.click('#scrim .cnsheet [data-yes]');
  await p.page.waitForFunction(()=>!document.querySelector('#scrim .cnsheet'),null,{timeout:8000});
  await p.page.waitForTimeout(1500);
  o.afterYes=stored();
  o.footerAfter=await p.page.evaluate(()=>cyPrivText());
  /* Settings → Private: the cycle's own switch, on; off asks first */
  await p.sheet("go('access')",'#view .st-page .swrow[onclick^="consentCycleS"]');   // Settings › Access and privacy › Data since 21 Dec (#280)
  o.row=await p.page.evaluate(()=>{const r=document.querySelector('#view .st-page .swrow[onclick^="consentCycleS"]');return r?r.getAttribute('aria-checked'):null});
  await p.page.click('#view .st-page .swrow[onclick^="consentCycleS"]');
  await p.page.waitForSelector('#scrim .btn.danger',{timeout:4000});
  o.confirm=await p.page.evaluate(()=>document.querySelector('#scrim .sheetc').innerText);
  await p.page.click('#scrim .btn.danger');
  await p.page.waitForFunction(()=>CL().consent.cycle&&CL().consent.cycle.granted===false,null,{timeout:8000});
  await p.page.waitForTimeout(1500);
  o.afterOff=stored();
  o.phoneKept=await p.value('PRIV.periods');
  o.footerOff=await p.page.evaluate(()=>cyPrivText());
  /* Off in Settings is an answer (GDPR Art. 7(3)): the next start does not put the question back, nor does the
     cycle screen; the switch in Settings still turns it on. */
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.cycle&&CL().consent.cycle.granted===false,null,{timeout:8000});
  await p.page.waitForTimeout(2500);
  o.askedAfterOff=await asked();
  o.cardAfterOff=await p.page.evaluate(()=>{if(SHEET)closeSheet();NAV=[];go('cycle');return !!document.querySelector('[data-cycle="ask"]')});
  await p.sheet("go('access')",'#view .st-page .swrow[onclick^="consentCycleS"]');   // the same switch as above, Settings › Access and privacy (#280)
  o.rowAfterOff=await p.page.evaluate(()=>document.querySelector('#view .st-page .swrow[onclick^="consentCycleS"]').getAttribute('aria-checked'));
  o.errors=p.errors.slice();
  await p.close();
  /* The other phone of the same account, with a cycle of its own on it: the withdrawal made on the first one is
     the account's answer, so it is not asked either. */
  const p2=await boot({wire:pg=>wire(pg,W,[]),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.sex='f';save();setCycle(true);addPeriod('2019-08-05');"});
  if(p2){
    await p2.page.reload({waitUntil:'load'});
    await p2.page.waitForFunction(()=>CL().consent&&CL().consent.cycle&&CL().consent.cycle.granted===false,null,{timeout:8000});
    await p2.page.waitForTimeout(2500);
    o.otherHas=await p2.value('hasPrivate()&&privLocal()');
    o.otherAsked=await p2.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');return s?s.getAttribute('data-consent'):null});
    o.errors=o.errors.concat(p2.errors);
    await p2.close();
  }
  return o;
}

/* The cycle screen asks too (Ivan, 20 Dec: «його треба запитувати також… на сторінці циклу… людина може не знати,
   що вона є на налаштуваннях»). Whoever closed the start question without an answer finds one card on the cycle
   screen: "not now" keeps only its date on the phone and nothing goes to the account; a month later the card is back,
   and its yes is the same consent as the Settings switch, with the cycle then in the account. */
async function runCard(lang){
  const W=await H.boot();
  const a=W.user('olia','Olia');
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.sex='f';ST.profile.name='Olia';save();"});
  if(!p)return null;
  const o={};
  const stored=()=>{const r=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(a.id);if(!r)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(a.id).map(x=>x.data).join('');
    return r.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(d,'base64')).toString():d};
  const cycleRow=()=>W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='cycle'").get(a.id)||null;
  await p.page.evaluate(()=>localStorage.setItem('overhuman.private.v1',JSON.stringify({v:1,cycle:{has:true,asked:'2019-08-22'},
    periods:['2019-08-22','2019-09-19'],ends:{'2019-09-19':'2019-09-23'},days:{'2019-09-19':{flow:2}},ask:true})));
  const openCycle=async function(){
    await p.page.reload({waitUntil:'load'});
    /* the start question is pulled down unanswered */
    await p.page.waitForSelector('#scrim .cnsheet[data-consent="cycle"]',{timeout:8000});
    await p.page.evaluate(()=>{closeSheet();NAV=[];go('cycle')});
    await p.page.waitForSelector('[data-cycle="ask"]',{timeout:8000});
    return p.page.evaluate(()=>document.querySelector('[data-cycle="ask"]').innerText);
  };
  o.card=await openCycle();
  await p.page.click('[data-cycle="ask"] .k-btn.ghost');
  await p.page.waitForFunction(()=>!document.querySelector('[data-cycle="ask"]'),null,{timeout:8000});
  await p.page.evaluate("syncNow(false)");
  o.afterNo=await pushed(p.page,stored,'Olia');
  o.laterKept=await p.value("JSON.parse(localStorage.getItem('overhuman.private.v1')).later>0");
  o.cycleAfterNo=cycleRow();
  await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(1200);
  o.cardAgain=await p.page.evaluate(()=>{closeSheet();NAV=[];go('cycle');return !!document.querySelector('[data-cycle="ask"]')});
  await p.page.evaluate(()=>{const k='overhuman.private.v1',x=JSON.parse(localStorage.getItem(k));x.later=Date.now()-31*864e5;localStorage.setItem(k,JSON.stringify(x))});
  o.cardMonth=await openCycle();
  await p.page.click('[data-cycle="ask"] .k-btn.primary');
  await p.page.waitForFunction(()=>!document.querySelector('[data-cycle="ask"]'),null,{timeout:8000});
  await p.page.waitForTimeout(1500);
  o.cycleAfterYes=cycleRow(); o.afterYes=stored();
  o.local=await p.value('privLocal()');
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  for(const lang of ['uk','en']){
    const c=await runCycle(lang);
    if(c){
      const L=lang+': ';
      t(L+'cycle synced although consent said it never leaves the phone: a wording-1 account is asked, and nothing goes before yes',function(){
        is(c.first&&c.first.kind,'cycle');
        ok(c.beforeYes.indexOf('Vera')>=0,'nothing was pushed, so this proves nothing');
        ok(c.beforeYes.indexOf('2019-09-19')<0&&c.beforeYes.indexOf('2019-08-22')<0,'a cycle date reached the account before the yes');
      });
      t(L+'"not now" keeps the copy, is kept as a date, and is not asked again on the next start',function(){
        is(c.laterKept,true);is(c.consentAfterNo,{granted:1,v:H.SYNC_V});is(c.cycleAfterNo,null,'"not now" was recorded as an answer');is(c.askedAgain,null);
      });
      /* The yes is the cycle's own consent (GDPR Art. 9; Ivan and the coordinator, 20 Dec): the copy's answer, given at the start, is untouched. */
      t(L+'a month later, yes: the cycle\'s own consent on the server and every entry in the account',function(){
        is([c.cycleAfterYes,c.consentAfterYes],[{granted:1,v:'2'},{granted:1,v:H.SYNC_V}]);
        ok(c.afterYes.indexOf('2019-09-19')>=0&&c.afterYes.indexOf('2019-08-22')>=0,'not in the account');
        is(c.periods,['2019-08-22','2019-09-19']);is(c.oldKey,null);
      });
      if(lang==='en')t('en: nothing in the cycle question is left in Ukrainian',function(){ok(!CYR.test(c.first.text),c.first.text)});
      t(L+'no page errors in the cycle question',function(){is(c.errors,[])});
    }
    const k=await runCard(lang);
    if(k){
      const L=lang+': ';
      t(L+'the cycle screen asks for the cycle\'s own consent when the start question was closed unanswered',function(){
        ok(k.card&&k.card.length>60,k.card);
        if(lang==='en')ok(!CYR.test(k.card),k.card);
      });
      t(L+'the card\'s "not now": its date on the phone, no answer on the server, no cycle in the account, not shown again',function(){
        is(k.laterKept,true);is(k.cycleAfterNo,null);
        ok(k.afterNo.indexOf('Olia')>=0,'nothing was pushed, so this proves nothing');
        ok(k.afterNo.indexOf('2019-09-19')<0,'a cycle date reached the account after "not now"');
        is(k.cardAgain,false);
      });
      t(L+'a month later the card is back, and its yes is the cycle\'s consent on the server with the cycle in the account',function(){
        ok(k.cardMonth&&k.cardMonth.length>60,'no card a month later');
        is(k.cycleAfterYes,{granted:1,v:'2'});   // wording 2 names a pregnancy (28 Dec)
        ok(k.afterYes.indexOf('2019-09-19')>=0&&k.afterYes.indexOf('2019-08-22')>=0,'not in the account');
        is(k.local,false);
      });
      t(L+'no page errors around the cycle screen\'s card',function(){is(k.errors,[])});
    }
    const n=await runNew(lang);
    if(n){
      const L=lang+': ';
      t(L+'a new account that keeps a cycle is asked the copy, AI, then the cycle\'s own question, in that order',function(){
        is(n.kinds,['sync','ai','cycle']);
      });
      t(L+'a new account: nothing of the cycle reaches the account before its own yes, the copy itself does',function(){
        ok(n.beforeYes.indexOf('Nina')>=0,'nothing was pushed, so this proves nothing');
        ok(n.beforeYes.indexOf('2019-09-19')<0&&n.beforeYes.indexOf('2019-08-22')<0,'a cycle date reached the account before the yes');
        ok(n.afterYes.indexOf('2019-09-19')>=0&&n.afterYes.indexOf('2019-08-22')>=0,'the yes did not bring the cycle into the account');
      });
      t(L+'the day log says where the cycle is kept: only on the phone before the yes, in the account after, on the phone again when it is off',function(){
        is([n.footerBefore,n.footerAfter,n.footerOff],lang==='uk'?
          ['Зберігається лише на цьому телефоні, поза резервною копією, поки ти не погодишся зберігати це в акаунті. До ШІ не йде ніколи.',
           'Зберігається в акаунті й у резервній копії, як інші дані про здоровʼя. До ШІ не йде, якщо ти не дозволиш своєму Claude його бачити.',
           'Зберігається лише на цьому телефоні, поза резервною копією, поки ти не погодишся зберігати це в акаунті. До ШІ не йде ніколи.']:
          ['Kept only on this phone, outside the backup file, until you agree to keep it in your account. Never sent to an AI.',
           'Kept in your account and in the backup file, like your other health data. No AI gets it unless you let your own Claude see it.',
           'Kept only on this phone, outside the backup file, until you agree to keep it in your account. Never sent to an AI.']);
      });
      t(L+'Settings: the cycle\'s own switch is on; off asks first, takes the cycle out of the account, and the phone keeps it',function(){
        is(n.row,'true'); ok(n.confirm&&n.confirm.length>20,n.confirm);
        ok(n.afterOff.indexOf('Nina')>=0,'the copy itself went too');
        ok(n.afterOff.indexOf('2019-09-19')<0&&n.afterOff.indexOf('2019-08-22')<0,'a cycle date stayed in the account after off');
        is(n.phoneKept,['2019-08-22','2019-09-19']);
      });
      t(L+'turned cycle off in Settings, reopened the app, was asked again',function(){
        is(n.askedAfterOff,null,'the start question came back after the withdrawal');
        is(n.cardAfterOff,false,'the cycle screen asked again after the withdrawal');
        is(n.rowAfterOff,'false','the Settings switch to turn it back on is not there');
      });
      t(L+'turned cycle off on one phone, opened the app on the other, was asked there',function(){
        is(n.otherHas,true,'the other phone keeps no cycle on the phone, so this proves nothing');
        is(n.otherAsked,null,'the other phone asked the cycle question after the withdrawal');
      });
      if(lang==='en')t('en: nothing in the cycle question or its off is left in Ukrainian',function(){[n.cycleQ.text,n.confirm].forEach(x=>ok(!CYR.test(x),x))});
      t(L+'no page errors for a new account\'s cycle',function(){is(n.errors,[])});
    }
    const o=await run(lang);
    if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const L=lang+': ';
    t(L+'an account with no answers is asked at start: the copy first, then AI',function(){
      is(o.first&&o.first.kind,'sync');is(o.second&&o.second.kind,'ai');
    });
    t(L+'the copy question says what is kept, where, what never leaves the phone and how to undo it',function(){
      const x=o.first.text;
      ok(lang==='uk'?/Травми[\s\S]*Вага[\s\S]*Щоденник їжі[\s\S]*Cloudflare[\s\S]*Цикл[\s\S]*Вимкнути/.test(x):/Injuries[\s\S]*Weight[\s\S]*Food diary[\s\S]*Cloudflare[\s\S]*cycle[\s\S]*turn it off/.test(x),x);
    });
    /* The question names who receives the data: Anthropic and no one else. */
    t(L+'the AI question names who receives it: Anthropic, and no one else',function(){
      ok(/Anthropic/.test(o.second.text)&&(lang==='uk'?/нікому більше/:/no one else/).test(o.second.text),o.second.text);
      /* the recipient named is Anthropic alone: nothing but it between "to whom" and "no one else" */
      const who=(lang==='uk'?/Кому:\s*([^\n]*?),?\s*і нікому більше/:/To whom:\s*([^\n]*?),?\s*and no one else/).exec(o.second.text);
      ok(who,o.second.text);is(who[1],lang==='uk'?'Anthropic (Claude, США)':'Anthropic (Claude, USA)','the recipients:');
    });
    t(L+'"only on this phone": not one push, no copy on the server; both answers kept there',function(){
      is(o.pushedWithout,0);is(o.copyWithout,0);is(o.server,[{kind:'ai',granted:1},{kind:'sync',granted:0}]);
    });
    t(L+'after a reload nothing is asked again',function(){is(o.askedAgain,null)});
    t(L+'Settings show both switches as answered: copy off, AI on',function(){is(o.rows,['false','true'])});
    t(L+'turning the copy on sends the state and the server keeps it',function(){ok(o.pushedWith>0,'no push');ok(o.copyWith>0,'no copy')});
    t(L+'turning it off asks first, deletes the copy, and the phone keeps everything',function(){
      ok(o.confirm&&o.confirm.length>20,o.confirm);is(o.copyAfter,0);is(o.phoneKept,true);
    });
    if(lang==='en')t('en: nothing in the questions is left in Ukrainian',function(){
      [o.first.text,o.second.text,o.confirm].forEach(x=>ok(!CYR.test(x),'Cyrillic in: '+x));
    });
    t(L+'no page errors',function(){is(o.errors,[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
