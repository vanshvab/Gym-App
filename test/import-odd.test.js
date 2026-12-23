/* OVERHUMAN — numbers a file cannot be telling the truth about.

   A set typed by hand is questioned when it cannot be true. The same numbers
   arriving in a CSV were not questioned at all: 99999 kg went in, became the
   heaviest weight ever lifted and an estimated 1RM of 133 tonnes, and the
   progression engine then read it back as "performance" and moved real sets
   around on the strength of it.

   Three things have to hold, and they pull in different directions:

     the set is KEPT       the file is the person's own history and the app
                           does not get to decide a row of it never happened;
     it counts for NOTHING records, tonnage, stimulating reps, weekly volume
                           and measured performance all leave it out while
                           nobody has confirmed it;
     the person DECIDES    one tap says the number is real and it rejoins
                           everything; another deletes it.

   Checked in a real browser against the real import, because this is a
   whole-pipeline fault: every piece of it behaved exactly as written.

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

/* Two honest sessions, then a load nobody lifts and a rep count nobody does. */
const CSV=function(){
  const h='title,start_time,end_time,exercise_title,set_index,weight_kg,reps,rpe\n';
  const row=function(d,w,r){return'Push,"2026-11-0'+d+' 18:00:00","2026-11-0'+d+' 19:00:00",Bench Press,0,'+w+','+r+',8'};
  return h+[row(1,80,8),row(2,85,8),row(3,99999,8),row(4,80,100000)].join('\n');
}();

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

  const r=await p.evaluate(function(csv){
    ST.settings.lang='uk';ST.sessions=[];ST.imports=[];
    const f=importInspect('hevy.csv',csv);
    IMPDONE=importCommit([f],{});
    importDoneSheet();
    const txt=document.querySelector('#scrim .sheetc').innerText;
    const pr=prs('s_bench_press');
    const bad=ST.sessions.find(function(s){return s.entries[0].sets[0].odd});
    return{marked:(IMPDONE.odd||[]).length, sessions:ST.sessions.length,
      heaviest:pr.hw, best1rm:Math.round(pr.b1),
      kept:!!bad, stats:bad?sessionStats(bad):null, listed:/дивними числами/.test(txt),
      reasons:/рекорд/.test(txt)&&/повторів в одному сеті/.test(txt)};
  },CSV);

  t('every session in the file is imported, bad rows included',function(){
    is(r.sessions,4,'a row the app cannot believe is still the lifter\'s own history');
    ok(r.kept,'the marked set was dropped instead of kept');
  });
  t('both impossible rows are marked, neither honest one is',function(){
    is(r.marked,2,'99999 kg and 100000 reps, and nothing else');
  });
  t('an unbelievable number does not become a personal best',function(){
    is(r.heaviest,85,'the heaviest weight came from the bad row');
    ok(r.best1rm>100&&r.best1rm<130,'the estimated 1RM is built on the bad row: '+r.best1rm);
  });
  t('and counts towards nothing until somebody confirms it',function(){
    is(r.stats.vol,0,'tonnage counted 99999 kg');
    is(r.stats.sets,0,'an unconfirmed set was counted as a working set');
    is(r.stats.stim,0,'stimulating reps counted it');
  });
  t('the person is shown what was marked, and why',function(){
    ok(r.listed,'the marked sets are nowhere on the result screen');
    ok(r.reasons,'the list does not say why each row was marked');
  });

  /* A negative load is not "strange", it is impossible: no equipment ceiling
     and no rep limit catches it, so it is asked for separately. */
  const edge=await p.evaluate(function(){
    return{neg:oddValue(-80,8,'barbell'), nan:oddValue('abc',8,'barbell'),
      heavyBar:oddValue(600,3,'barbell'), heavyPress:oddValue(600,3,'machine'),
      sane:oddValue(80,8,'barbell'), bwReps:oddValue(0,120,'bodyweight'),
      loadedReps:oddValue(40,120,'barbell')};
  });
  t('a negative load is impossible, not merely strange',function(){
    is(edge.neg,'impossible','a negative weight passed');
    is(edge.nan,'impossible','a number that is not a number passed');
  });
  t('the ceiling follows the equipment, not one figure for everything',function(){
    is(edge.heavyBar,'load','600 kg on a barbell is past every record');
    is(edge.heavyPress,'','a leg press does go past 600 kg');
  });
  t('reps are judged against whether there is load on them',function(){
    is(edge.loadedReps,'reps','120 reps under load is not a set');
    is(edge.bwReps,'','120 bodyweight reps is a hard set, not an error');
    is(edge.sane,'','an ordinary set must never be marked');
  });

  /* One tap each way. */
  const keep=await p.evaluate(function(){
    impOddKeep(0);
    return{heaviest:prs('s_bench_press').hw, left:(IMPDONE.odd||[]).filter(impOddStill).length};
  });
  t('confirming a number puts it back into everything',function(){
    is(keep.heaviest,99999,'the confirmed set still counts for nothing');
    is(keep.left,1,'the confirmed row is still on the list');
  });
  const drop=await p.evaluate(function(){
    const before=ST.sessions.reduce(function(a,s){return a+s.entries.reduce(function(b,e){return b+e.sets.length},0)},0);
    impOddDropAsk();
    const sheet=document.querySelector('#scrim .sheetc').innerText;
    /* take the confirm button in the sheet, whatever it is called */
    const btn=[].find.call(document.querySelectorAll('#scrim .sheetc button'),
      function(x){return /Видалити/.test(x.textContent)});
    if(btn)btn.click();
    const after=ST.sessions.reduce(function(a,s){return a+s.entries.reduce(function(b,e){return b+e.sets.length},0)},0);
    return{before:before,after:after,sessions:ST.sessions.length,warned:/Самі тренування лишаться/.test(sheet)};
  });
  t('deleting removes only the marked sets, not the workouts',function(){
    is(drop.after,drop.before-1,'the wrong number of sets went');
    is(drop.sessions,4,'a whole workout was deleted with its set');
    ok(drop.warned,'the prompt does not say the workouts stay');
  });
  t('the pipeline runs without errors',function(){ok(!errs.length,errs.join(' ; '))});

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
