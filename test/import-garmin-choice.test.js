/* OVERHUMAN — choosing what comes out of a Garmin archive.

   A person imported a Garmin export and ended up with nothing. The recording shows
   exactly what happened, and nothing in it was the person's mistake.

   The sheet read the archive correctly: all the activities, all the nights of
   sleep, HRV, resting heart rate, Body Battery, readiness and load. Beside
   each sat a pill reading "Беру" — the current state, in the first person,
   shaped exactly like a button. The person tapped both to choose them. Both turned
   off. The summary changed from "Запишу — активностей: N, днів сну й
   відновлення: M" to "Нового тут немає", and underneath, in place of the
   import button, the app said:

       "Усе, що є в цьому файлі, уже імпортовано. Записувати нічого."

   Of the nights in the file it held none of. He pressed "Добре", which is what that
   sentence leaves a person to press, and three weeks of data went nowhere.

   Two faults, and the second is the worse one: a control that reads as a
   command, and a verdict that gave the wrong reason for having nothing to
   do. This holds both of them down, and the third thing found while fixing
   them: a switch offered for a category the archive does not contain.

   If Playwright is missing it says so and exits 0: a check that cannot run
   is not a check that failed. */
const http=require('http'),fs=require('fs'),path=require('path');
let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); process.exit(0) }

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const srv=http.createServer(function(q,r){
    let f=path.join(ROOT,q.url.split('?')[0]);
    if(f.endsWith(path.sep))f+='index.html';
    fs.readFile(f,function(e,d){
      if(e){r.writeHead(404);r.end();return}
      r.writeHead(200,{'content-type':TYPE[path.extname(f)]||'text/plain'});r.end(d);
    });
  });
  await new Promise(function(r){srv.listen(0,r)});
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:900}});
  const errs=[]; p.on('pageerror',function(e){errs.push(String(e))});
  await p.goto('http://localhost:'+srv.address().port+'/index.html',{waitUntil:'load'});
  await p.evaluate(require('./probe.js').SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  await p.waitForTimeout(800);

  /* His archive, in shape: nights of sleep and nothing else is needed to
     reproduce it. */
  const open=function(){
    return p.evaluate(function(){
      ST.onboard={done:true,auth:true,imp:true,you:true};ST.settings.lang='uk';ST.daily={};save();
      const src={sleep:[]};
      for(let i=0;i<40;i++)src.sleep.push({calendarDate:'2026-'+String(1+(i%12)).padStart(2,'0')+'-'+
        String(1+(i%27)).padStart(2,'0'),deepSleepSeconds:4200,lightSleepSeconds:14400,
        remSleepSeconds:5400,awakeSleepSeconds:900});
      IMP={files:[{name:'garmin.zip',app:'Garmin',kind:'garmin',status:'ready',
        parcel:garminParcel(src,[])}],choices:{}};
      importPreviewSheet();
      const sh=document.querySelector('#scrim .sheetc');
      return{txt:sh.innerText,
        switches:[].map.call(sh.querySelectorAll('[role="switch"]'),function(s){
          return{label:s.innerText.split('\n')[0],on:s.getAttribute('aria-checked')==='true'}}),
        pills:[].map.call(sh.querySelectorAll('.pill'),function(x){return x.textContent.trim()})};
    });
  };
  const a=await open();

  t('what the archive holds arrives switched on',function(){
    ok(a.switches.length>0,'no switches drawn at all');
    ok(a.switches.every(function(s){return s.on}),'something arrived switched off: '+JSON.stringify(a.switches));
    ok(/Запишу/.test(a.txt),'it does not say what it will write: '+a.txt);
  });
  t('and is offered as a switch, never as a word that reads like a command',function(){
    ok(!a.pills.some(function(x){return /^(Беру|Не беру)$/.test(x)}),
      'the first-person pill is back: '+a.pills.join(', '));
    ok(!/Не беру/.test(a.txt),'"Не беру" is on the screen again — that is the tap that cost the data');
  });
  t('a category the archive does not contain is not offered at all',function(){
    is(a.switches.length,1,'a switch was drawn for something with nothing in it: '+
      JSON.stringify(a.switches.map(function(s){return s.label})));
  });

  /* His tap. */
  const off=await p.evaluate(function(){
    [].forEach.call(document.querySelectorAll('#scrim [role="switch"]'),function(s){s.click()});
    const sh=document.querySelector('#scrim .sheetc');
    return{txt:sh.innerText,
      on:[].some.call(sh.querySelectorAll('[role="switch"]'),function(s){return s.getAttribute('aria-checked')==='true'}),
      buttons:[].map.call(sh.querySelectorAll('button.btn'),function(x){return x.textContent.trim()})};
  });
  t('turning everything off says so, and does not claim the file is already imported',function(){
    ok(!off.on,'the switch did not move');
    ok(/вимкнено/.test(off.txt),'it does not say that everything is switched off: '+off.txt);
    ok(!/уже імпортовано/.test(off.txt),
      'it still tells him the archive is already imported, which is the sentence that lost the nights');
  });
  t('and does not offer "Добре" as the way out of a choice he can undo',function(){
    ok(!off.buttons.some(function(x){return x==='Добре'}),
      'the button that ends the import as though all was well: '+off.buttons.join(', '));
    is(off.buttons.filter(function(x){return x==='Скасувати'}).length,1,
      'two ways out side by side: '+off.buttons.join(', '));
  });

  /* And back on again — a switch that cannot be put back is not a switch. */
  const on=await p.evaluate(function(){
    [].forEach.call(document.querySelectorAll('#scrim [role="switch"]'),function(s){s.click()});
    const sh=document.querySelector('#scrim .sheetc');
    return{txt:sh.innerText,
      on:[].every.call(sh.querySelectorAll('[role="switch"]'),function(s){return s.getAttribute('aria-checked')==='true'}),
      canImport:[].some.call(sh.querySelectorAll('button'),function(x){return /^Імпортувати$/.test(x.textContent.trim())})};
  });
  t('switching it back on restores the import',function(){
    ok(on.on,'the switch would not go back');
    ok(/Запишу/.test(on.txt),'it does not say what it will write again: '+on.txt);
    ok(on.canImport,'the import button did not come back');
  });

  /* An archive holding both, so the activities switch is exercised too: a
     control nothing in the test ever touches is a control nothing guards. */
  const both=await p.evaluate(function(){
    ST.daily={};save();
    const src={sleep:[{calendarDate:'2026-12-03',deepSleepSeconds:4200,lightSleepSeconds:14400,
      remSleepSeconds:5400,awakeSleepSeconds:900}],
      acts:[{activityId:9001,activityType:'running',name:'Run',
        startTimeLocal:Date.parse('2026-12-02T18:00:00Z'),duration:1800000,distance:500000}]};
    IMP={files:[{name:'garmin.zip',app:'Garmin',kind:'garmin',status:'ready',
      parcel:garminParcel(src,[])}],choices:{}};
    importPreviewSheet();
    const sh=document.querySelector('#scrim .sheetc');
    const sws=[].slice.call(sh.querySelectorAll('[role="switch"]'));
    const before=sws.length;
    /* turn the activities one off and leave sleep on */
    const acts=sws.filter(function(x){return /Активност/.test(x.innerText)})[0];
    if(acts)acts.click();
    const after=document.querySelector('#scrim .sheetc');
    return{count:before,
      actsOff:[].some.call(after.querySelectorAll('[role="switch"]'),function(x){
        return /Активност/.test(x.innerText)&&x.getAttribute('aria-checked')==='false'}),
      daysOn:[].some.call(after.querySelectorAll('[role="switch"]'),function(x){
        return /Сон/.test(x.innerText)&&x.getAttribute('aria-checked')==='true'}),
      txt:after.innerText};
  });
  t('both categories are offered when the archive has both',function(){
    is(both.count,2,'an archive with activities and nights did not offer two switches');
  });
  t('one can be turned off without taking the other with it',function(){
    ok(both.actsOff,'the activities switch did not go off');
    ok(both.daysOn,'turning off activities also turned off sleep');
    ok(/Запишу/.test(both.txt)&&!/вимкнено/.test(both.txt),
      'half a choice was read as the whole thing being off: '+both.txt);
  });

  /* Undoing an import is the other way to lose everything in one tap, and
     it used to be exactly that: the work happened on the tap and the sheet
     announced it afterwards. Six buttons led there; one asked. */
  const undo=await p.evaluate(function(){
    ST.daily={};ST.imports=[];save();
    const src={sleep:[]};
    for(let i=0;i<30;i++)src.sleep.push({calendarDate:'2026-11-'+String(1+i%28).padStart(2,'0'),
      deepSleepSeconds:4200,lightSleepSeconds:14400,remSleepSeconds:5400,awakeSleepSeconds:900});
    const f={name:'garmin.zip',app:'Garmin',kind:'garmin',status:'ready',parcel:garminParcel(src,[])};
    IMP={files:[f],choices:{}};
    IMPDONE=importCommit([f],{});
    importDoneSheet();
    const before=Object.keys(ST.daily).length;
    const btn=[].filter.call(document.querySelectorAll('#scrim button'),function(x){
      return /Скасувати імпорт/.test(x.textContent)})[0];
    if(!btn)return{err:'no undo button on the result screen'};
    btn.click();
    const sh=document.querySelector('#scrim .sheetc');
    return{before:before, after:Object.keys(ST.daily).length, asked:/Скасувати імпорт\?/.test(sh.innerText),
      says:/днів сну й відновлення: 28/.test(sh.innerText),
      buttons:[].map.call(sh.querySelectorAll('button.btn'),function(x){return x.textContent.trim()})};
  });
  t('tapping undo asks first and removes nothing yet',function(){
    ok(!undo.err,undo.err||'');
    is(undo.after,undo.before,'the data was thrown away on the tap, before any question');
    ok(undo.asked,'no question was asked');
    ok(undo.says,'the question does not say what would go');
  });
  t('and the safe answer is the one that stands out',function(){
    is(undo.buttons[0],'Залишити','the first, solid button should be the one that keeps the data');
    ok(/Скасувати цей імпорт/.test(undo.buttons.join(' ')),'no way to go through with it');
  });
  const kept=await p.evaluate(function(){
    [].filter.call(document.querySelectorAll('#scrim button'),function(x){
      return /Залишити/.test(x.textContent)})[0].click();
    return{days:Object.keys(ST.daily).length,
      head:document.querySelector('#scrim .sheetc').innerText.split('\n')[0]};
  });
  t('keeping returns to where the question came from, with the data intact',function(){
    is(kept.days,undo.before,'keeping lost data anyway');
    ok(/Імпорт завершено/.test(kept.head),'it stranded him somewhere else: '+kept.head);
  });
  const done=await p.evaluate(function(){
    [].filter.call(document.querySelectorAll('#scrim button'),function(x){
      return /Скасувати імпорт/.test(x.textContent)})[0].click();
    [].filter.call(document.querySelectorAll('#scrim button'),function(x){
      return /Скасувати цей імпорт/.test(x.textContent)})[0].click();
    return{days:Object.keys(ST.daily).length,
      head:document.querySelector('#scrim .sheetc').innerText.split('\n')[0]};
  });
  t('confirming it still works',function(){
    is(done.days,0,'the undo no longer undoes');
    ok(/скасовано/.test(done.head),'it does not say it is done: '+done.head);
  });

  t('the sheet draws without errors',function(){ok(!errs.length,errs.join(' ; '))});

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
