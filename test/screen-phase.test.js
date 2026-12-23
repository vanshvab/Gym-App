/* OVERHUMAN — the phase card, drawn.

   Ivan opened the food tab and asked what this card was and why he was
   seeing it. Reading it back, the screen was answering one fact three times
   and never saying what to press:

     a pill reading "Обери темп" beside a rate, as though a rate had been
     chosen; under it a separate warning saying the phase had changed and he
     should open the phase card — on the screen the phase card was already
     on; and under that, an explanation of when the model starts computing,
     which is true but is not the thing standing in his way.

   The card is now whichever of its two states it is in, and the state with
   something to fix carries the fix.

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
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',function(e){errs.push(String(e))});
  await p.goto('http://localhost:'+srv.address().port+'/index.html',{waitUntil:'load'});
  await p.evaluate(require('./probe.js').SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  await p.waitForTimeout(800);
  await p.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});

  const fresh=await p.evaluate(function(){
    ST.onboard={done:true,auth:true,imp:true,you:true};ST.settings.lang='uk';save();seedDemo();
    ST.food.goals={p:180,c:420,f:85,kcal:3300};
    ST.profile.goal='cut'; curPhase(); foodState().phase.fresh=true;
    save();TAB='food';NAV=[];render();
    const card=document.querySelector('.phfresh');
    const all=[].map.call(document.querySelectorAll('.card'),function(c){return c});
    const body=document.body.innerText;
    return{
      shown:!!card, text:card?card.innerText:'',
      /* how far down the screen it is, in cards */
      place:card?all.indexOf(card):-1,
      /* the second message about the same fact */
      dupe:/Фазу змінено/.test(body),
      /* one pressable thing, named once */
      cta:card?(card.innerText.match(/Обрати темп/g)||[]).length:0
    };
  });

  t('a phase with no rate chosen says exactly what is wrong',function(){
    ok(fresh.shown,'the card is not in its unchosen state at all');
    ok(/лишились від попередньої фази/.test(fresh.text),
      'it does not say that the targets belong to the previous phase: '+fresh.text);
  });
  t('and does not say it twice',function(){
    ok(!fresh.dupe,'the separate "Фазу змінено" warning is still on the screen as well');
    is(fresh.cta,1,'"Обрати темп" is written more than once on one card');
  });
  t('the rate it shows is labelled as a suggestion, not as the plan',function(){
    ok(/Пропозиція/.test(fresh.text),'the rate reads as though it had been chosen: '+fresh.text);
  });
  t('and it sits with the numbers it contradicts, not below them',function(){
    ok(fresh.place>=0&&fresh.place<=2,
      'the card that says the day\'s targets are wrong is '+fresh.place+' cards down');
  });

  const tap=await p.evaluate(function(){
    /* Guarded: when an earlier check has already failed and the card is not
       there, this must report rather than explode and hide the rest. */
    const card=document.querySelector('.phfresh');
    if(!card)return '';
    card.click();
    /* The chooser is a screen now, not a popup: five fields and a keyboard
       do not belong over the screen behind them. */
    const v=document.querySelector('#ph_w')&&document.querySelector('main');
    return v?v.innerText:'';
  });
  t('one tap on the card opens the rate chooser itself',function(){
    ok(/Сушка|Масонабір|Підтримка/.test(tap),'tapping did not open the phase screen: '+tap.slice(0,60));
  });

  const set=await p.evaluate(function(){
    NAV=[];                      // leave the chooser: it is a screen, not a popup
    const ph=foodState().phase;
    ph.fresh=false; ph.start=addDays(today(),-14); ph.weeks=8;
    save();render();
    const card=[].find.call(document.querySelectorAll('.card'),function(c){return /Фаза/.test(c.innerText)});
    return{fresh:!!document.querySelector('.phfresh'), text:card?card.innerText:''};
  });
  t('once the rate is chosen the card goes back to being reference',function(){
    ok(!set.fresh,'the card is still in its unchosen state after a rate was set');
    ok(/Тиждень 3 з 8/.test(set.text),'it does not say where in the phase he is: '+set.text);
    ok(!/Пропозиція|Обрати темп/.test(set.text),'it still reads as though nothing were chosen: '+set.text);
    ok(/Стратегія/.test(set.text),'the settled card should offer the strategy screen');
  });
  t('the screen draws without errors',function(){ok(!errs.length,errs.join(' ; '))});

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
