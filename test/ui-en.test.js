/* OVERHUMAN — the English build has no Ukrainian left on it
   English is the app's default, so a phrase missing from the dictionary is
   not a small gap: it puts Cyrillic in front of someone who cannot read it.

   This cannot be checked without rendering. The source strings ARE Ukrainian
   and the English is produced by the dictionary in data/i18n.js, so the only
   honest test is to draw every screen in English and look for Cyrillic. That
   is what this does: its own static server, a real browser, every screen.

     node test/ui-en.test.js

   Needs Chromium, which is installed. If Playwright is missing the test says
   so and exits 0 rather than failing a run that cannot do better — a check
   that cannot run is not a check that failed.                              */
const http=require('http'),fs=require('fs'),path=require('path');
const {SIGNBACK}=require('./probe.js');

let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); process.exit(0) }

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

/* The screens and sheets to draw are shared with test/ui-uk.test.js, so the
   two languages are swept over exactly the same list. */
const {SCREENS:BASE_SCREENS,SHEETS,LANG_SCREENS,LANG_SHEETS}=require('./sweep.js');
const SCREENS=BASE_SCREENS.concat(LANG_SCREENS);

const CYR=/[Ѐ-ӿ]/;

(async()=>{
  const srv=http.createServer((q,s)=>{
    let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
    if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(ROOT,'index.html');
    s.writeHead(200,{'Content-Type':TYPE[path.extname(f)]||'text/plain'});
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r=>srv.listen(0,r));
  const port=srv.address().port;

  const b=await chromium.launch();
  /* No service worker: taking the page over it reloads it, and what is asked at that moment finds no app (CI red on #428, 23 Dec). */
  const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const crashes=[];
  p.on('pageerror',e=>crashes.push(String(e).slice(0,120)));
  await p.goto('http://localhost:'+port+'/',{waitUntil:'load'});  // not networkidle: on a busy machine the network is quiet before the last script has run
  await p.evaluate(SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  await p.waitForTimeout(900);
  /* The demo data is test scaffolding and is no longer part of the app: a
     button offering to fill a training log with invented sessions has no
     business on a screen a real person opens. It lives here now and is
     injected into the page for the sweep, which still needs something on
     every screen to draw. */
  await p.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});
  /* The first run comes FIRST, before anything is marked done: it is where a
     new person meets the app, English is the default, and a missing phrase
     there is the worst place to have one. The sweep used to skip it entirely
     by marking the onboarding complete on the very first line. */
  let obPass=0,obFail=0;
  for(const step of ['auth','you','import','train']){
    await p.evaluate(s=>{
      ST.onboard={done:false,auth:s!=='auth',imp:s==='train',you:s==='import'||s==='train'};
      ST.settings.lang='en';save();NAV=[];render();
    },step);
    await p.waitForTimeout(260);
    const found=await p.evaluate(()=>{
      const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let n;while(n=w.nextNode()){const t=n.nodeValue.trim();
        if(t&&/[\u0400-\u04FF]/.test(t)&&out.indexOf(t)<0)out.push(t)}
      return out;
    });
    if(!found.length){obPass++;console.log('PASS first run: '+step)}
    else{obFail++;console.log('FAIL first run: '+step+': '+found.length+' Ukrainian string(s) with no English');
      found.slice(0,4).forEach(x=>console.log('       \u00b7 '+x.slice(0,72)));}
  }

  /* A real import, drawn in English. The sweep below opens sheets with no
     arguments, and with nothing imported the import's preview, its result,
     the onboarding count and the undo never draw — which is how a result
     sheet reading "Cancel імпорт" and "Днів of замірами" passed this test.
     Two Hevy files (a typo in the weights, so the numbers-to-check note shows),
     a file no format knows (the mapper), and an empty one (a refused file). */
  const imp=async(what,js)=>{
    await p.evaluate(js); await p.waitForTimeout(260);
    const found=await p.evaluate(()=>{
      const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let n;while(n=w.nextNode()){const t=n.nodeValue.trim();
        if(t&&/[Ѐ-ӿ]/.test(t)&&out.indexOf(t)<0)out.push(t)}
      return out;
    });
    if(!found.length){obPass++;console.log('PASS import: '+what)}
    else{obFail++;console.log('FAIL import: '+what+': '+found.length+' Ukrainian string(s) with no English');
      found.slice(0,6).forEach(x=>console.log('       · '+x.slice(0,72)));}
  };
  await p.evaluate(()=>{
    const at=(d,t)=>'"'+d+' Mar 2026, '+t+'"';
    window.__W=['title,start_time,end_time,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,rpe']
      .concat([1,3,5,8,10].map(d=>['Bench Press (Barbell)','Lat Pulldown (Cable)','Totally Invented Lift']
        .map((e,i)=>'Day A,'+at(d,'18:00')+','+at(d,'19:00')+','+e+',,,'+i+',normal,'+(60+d)+',8,8').join('\n'))).join('\n');
    window.__M=['"date","weight_kg","fat_percent","neck_cm","waist_cm","left_bicep_cm","right_bicep_cm"',
      at(1,'00:00')+',85,,40,84,37,37',at(2,'00:00')+',85.2,,,,,',at(3,'00:00')+',79.0,,,,,',
      at(4,'00:00')+',85.1,,,,,',at(6,'00:00')+',85.0,,40,83,37,42'].join('\n');
    ST.onboard={done:false,auth:true,imp:false,you:true}; ST.settings.lang='en'; save(); NAV=[]; render();
  });
  await imp('the file picker',"importFilesSheet()");
  await imp('the mapper, for a file no format knows',
    "IMP={choices:{},files:[importInspect('mystery.csv','Dato;Vekt;Notat\\n01.03.2026;84,2;x\\n02.03.2026;84,0;y')]};importNext()");
  await imp('what was found, before writing',
    "IMP={choices:{},files:[importInspect('workout_data.csv',__W),importInspect('measurement_data.csv',__M),importInspect('empty.csv','')]};importPreviewSheet()");
  await imp('the result',"importGo()");
  await imp('first run, after an import',"closeSheet();NAV=[];render()");
  await imp('undo, asked from the first run',"obUndoImport()");
  await imp('what came from where',"coverageSheet()");
  await imp('undo, asked from the list',"undoImportAsk((ST.imports[0]||{}).id)");
  await imp('undo, done',"undoImportSheet((ST.imports[0]||{}).id)");
  await p.evaluate(()=>{ if(typeof closeSheet==='function')closeSheet(); ST.imports=[]; ST.sessions=[]; save() });

  await p.evaluate(()=>{
    ST.onboard={done:true,auth:true,imp:true,you:true};
    ST.settings.lang='en';
    /* This test boots its own page, so it answers the safety screen itself, as test/probe.js does: a scene that starts a
       workout is about the workout. The screen itself is held by test/safety-first.test.js. */
    ST.settings.safety={v:SAFETY_V,at:1};
    save();
    seedDemo();                                     // something on every screen
  });
  await p.waitForTimeout(900);

  /* Cyrillic left over, and a hyphen standing for a minus ("-1.2%"): a minus
     is "−" in both languages (test/numbers.test.js has the source side). */
  const strings=async()=>p.evaluate(()=>{
    const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let n;while(n=w.nextNode()){
      const t=n.nodeValue.trim();
      /* one text only: a language called by its own name in a list of languages, marked as Ukrainian and not to be translated */
      if(t==='Українська'&&n.parentElement.closest('[lang="uk"][translate="no"]'))continue;
      if(t&&/[Ѐ-ӿ]/.test(t)&&out.indexOf(t)<0)out.push(t);
      if(t&&/(^|[\s(·:\/])-\d/.test(t)&&out.indexOf(t)<0)out.push('hyphen for a minus: '+t);
    }
    return out;
  });

  let pass=obPass,fail=obFail;
  const report=(what,found)=>{
    if(!found.length){pass++;console.log('PASS '+what)}
    else{fail++;console.log('FAIL '+what+': '+found.length+' Ukrainian string(s) with no English');
      found.slice(0,6).forEach(s=>console.log('       · '+s.slice(0,72)));}
  };

  for(const [name,js] of SCREENS){
    try{
      await p.evaluate(new Function(js+';ST.planDraft=null;render();'));
      await p.waitForTimeout(260);
      report('screen: '+name, await strings());
    }catch(e){ fail++; console.log('FAIL screen: '+name+' — would not draw: '+String(e).slice(0,90)) }
  }
  let skipped=[];
  for(const [name,fn,args] of SHEETS){
    const there=await p.evaluate(f=>{try{return typeof eval(f)==='function'}catch(e){return false}},fn);
    if(!there){
      /* A name that is not a function at all is a stale entry in this list,
         and that is a failure of the list, not a sheet that cannot be drawn. */
      fail++;console.log('FAIL sheet: '+name+' — no function called '+fn+' exists');
      continue;
    }
    try{
      await p.evaluate(f=>{TAB='me';NAV=[];render();eval(f)},fn+'('+(args||'')+')');
      await p.waitForTimeout(320);
      const open=await p.evaluate(()=>!!document.querySelector('#scrim'));
      if(!open){skipped.push(name+' (needs state to open)');continue}
      report('sheet: '+name, await strings());
      await p.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
    }catch(e){ skipped.push(name+' — '+String(e).slice(0,60)) }
  }
  /* The sheets that need state, opened with it. Each one must open: a sheet
     that does not is a broken entry in sweep.js, not a pass. */
  for(const [name,js] of LANG_SHEETS){
    try{
      await p.evaluate(code=>{TAB='me';NAV=[];render();eval(code)},js);
      await p.waitForTimeout(320);
      if(!(await p.evaluate(()=>!!document.querySelector('#scrim')))){fail++;console.log('FAIL sheet: '+name+' did not open');continue}
      report('sheet: '+name, await strings());
      await p.evaluate("if(typeof closeSheet==='function')closeSheet();ST.draft=null;"+SIGNBACK);
    }catch(e){fail++;console.log('FAIL sheet: '+name+' — '+String(e).slice(0,90))}
  }
  if(skipped.length)console.log('\nSheets not drawn (each is a gap in this check):\n  '+skipped.join('\n  '));

  if(crashes.length){fail++;console.log('FAIL the English build threw: '+crashes[0])}
  else{pass++;console.log('PASS nothing threw while drawing in English')}

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
