/* OVERHUMAN — the "Коли їсти" screen, drawn.

   This test exists because of two bugs that only a rendered screen shows.

   Ivan opened it (a sheet then) and asked where "сплю о 12 дня" came from. It came
   from a stray tap on the phone's time wheel, and the engine had taken the
   hour without a murmur: it planned his day around a bedtime that sat
   between two of his own meals. Nothing in the unit tests could see it,
   because each piece was behaving exactly as written.

   The same render then showed the screen stating two different numbers at
   once — the meal cards saying 73 g of protein a sitting, from his own
   220 g goal over three meals, and the advice panel under them saying 33 g,
   from a bodyweight rule of thumb, because the screen never passed the goal
   down. Three times 33 is not 220 and never was.

   Both are whole-screen faults, so the check is a whole screen: real
   browser, real state, read what a person would read.

     node test/screen-meals.test.js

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

/* His settings as the screenshot shows them: breakfast 08:30, last meal
   22:00, training 17:30, three meals, a 220 g protein goal — and the
   bedtime that started this. */
const SETUP=function(sleepMin){
  /* The hours live in My day now (domain/day.js): three meals from 08:30 to
     22:00 (the middle one halfway, 15:15), training 17:30 every day so it is
     on today's rail whatever weekday the test runs on. */
  return "ST.settings.lang='uk';"+
    "ST.settings.meal={on:true,breakfast:true,set:true,touched:true};"+
    "ST.profile=ST.profile||{};ST.profile.day={wk:{wake:480,meals:[510,915,1320],sleep:"+sleepMin+"},we:null,train:{days:[0,1,2,3,4,5,6],at:1050},at:Date.now()};"+
    "ST.food.goals={p:220,c:400,f:80,kcal:3200};"+
    "ST.profile=ST.profile||{};ST.profile.bw=[{d:today(),kg:82}];"+
    "save();NAV=[];mealTimesOpen();";
};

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
  const port=srv.address().port;
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',function(e){errs.push(String(e))});
  await p.goto('http://localhost:'+port+'/index.html',{waitUntil:'load'});
  await p.evaluate(require('./probe.js').SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  await p.waitForTimeout(800);

  const read=async function(sleepMin){
    return await p.evaluate(function(js){
      /* eslint-disable no-eval */ eval(js);
      const sh=document.querySelector('.k-screen');
      const txt=sh?sh.innerText:'';
      /* The rail is the timeline only — the advice below it also says the
         word "Сон", and counting that as a drawn bedtime is how a broken
         rail would pass. */
      const rail=[].map.call(document.querySelectorAll('.mstl .mse'),function(e){return e.innerText});
      return{txt:txt,rail:rail.join(' | '),
        badField:!!document.querySelector('.msrow.bad,.daylink.bad'),
        perMeal:(txt.match(/Приблизно (\d+) г білка за прийом/)||[])[1]||null,
        cardG:(txt.match(/≈(\d+) г білка:/)||[])[1]||null};
    },SETUP(sleepMin));
  };

  const bad=await read(12*60);
  t('a bedtime inside the eating day is called out',function(){
    ok(/посеред дня/.test(bad.txt),'no warning about a noon bedtime');
    ok(/12:00/.test(bad.txt),'the warning does not say which hour');
  });
  t('and is not drawn on the rail as if it had happened',function(){
    ok(!/Сон/.test(bad.rail),'"Сон" is on the timeline between meals: '+bad.rail);
  });
  t('and the field itself is marked',function(){
    ok(bad.badField,'nothing on the row shows which value is wrong');
  });

  const good=await read(0);
  t('a bedtime past midnight is accepted and drawn',function(){
    ok(!/посеред дня/.test(good.txt),'00:00 after a 22:00 last meal must not be flagged');
    ok(/Сон/.test(good.rail),'the bedtime is missing from the timeline: '+good.rail);
    ok(!good.badField,'the row is still marked after the hour was fixed');
  });

  /* The screen must not hold two answers to the same question. */
  t('one screen, one protein number',function(){
    ok(good.perMeal&&good.cardG,'could not read both numbers: panel='+good.perMeal+' card='+good.cardG);
    ok(good.perMeal===good.cardG,
      'the advice says '+good.perMeal+' g a meal and the cards say '+good.cardG+' g');
  });
  t('and it is his goal, not a rule of thumb',function(){
    ok(Math.abs(+good.cardG-220/3)<1,'220 g over 3 meals is 73 g, the card says '+good.cardG);
    ok(/денна норма 220/.test(good.txt),'the panel does not say where the number came from');
  });

  t('the screen draws without errors',function(){
    ok(!errs.length,errs.join(' ; '));
  });

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
