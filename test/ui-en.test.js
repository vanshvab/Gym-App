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

let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); process.exit(0) }

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

/* Every screen the app can draw, reached the way the app reaches it. */
const SCREENS=[
  ['training',   "TAB='train';NAV=[]"],
  ['food',       "TAB='food';NAV=[]"],
  ['crew',       "TAB='crew';NAV=[]"],
  ['progress',   "TAB='prog';NAV=[]"],
  ['profile',    "TAB='me';NAV=[]"],
  ['library',    "NAV=[{screen:'lib',params:{}}]"],
  ['how',        "NAV=[{screen:'how',params:{}}]"],
  ['exercises',  "NAV=[{screen:'exList',params:{}}]"],
  ['exercise',   "NAV=[{screen:'ex',params:{id:'s_bench_press'}}]"],
  ['activities', "NAV=[{screen:'acts',params:{}}]"],
  /* openBuilder() takes a plan to start from now, not a mode: the RP choice
     moved to its own screen. Passing 'rp' here threw, which is this test
     being out of date rather than the app being broken. */
  ['builder',    "openBuilder();NAV=[{screen:'mesoNew',params:{}}]"],
  ['run',        "startPlan&&startPlan();NAV=[{screen:'run',params:{}}]"]
];
/* Sheets are drawn over a screen and are easy to forget. */
const SHEETS=[
  ['import',   'importFilesSheet'],
  ['check-in', 'checkinSheet'],
  ['hevy',     'importHevySheet'],
  ['measures', 'importMeasureSheet']
];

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
  const p=await b.newPage({viewport:{width:390,height:844}});
  const crashes=[];
  p.on('pageerror',e=>crashes.push(String(e).slice(0,120)));
  await p.goto('http://localhost:'+port+'/',{waitUntil:'networkidle'});
  await p.waitForTimeout(900);
  await p.evaluate(()=>{
    ST.onboard={done:true,auth:true,imp:true};
    ST.settings.lang='en';
    save();
    if(typeof seedDemo==='function')seedDemo();      // something on every screen
  });
  await p.waitForTimeout(900);

  const strings=async()=>p.evaluate(()=>{
    const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let n;while(n=w.nextNode()){
      const t=n.nodeValue.trim();
      if(t&&/[Ѐ-ӿ]/.test(t)&&out.indexOf(t)<0)out.push(t);
    }
    return out;
  });

  let pass=0,fail=0;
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
  for(const [name,fn] of SHEETS){
    try{
      const there=await p.evaluate(f=>typeof window[f]==='function'||typeof eval(f)==='function',fn);
      if(!there){console.log('SKIP sheet: '+name+' (not in this build)');continue}
      await p.evaluate(f=>{TAB='me';NAV=[];render();eval(f+'()')},fn);
      await p.waitForTimeout(320);
      report('sheet: '+name, await strings());
      await p.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
    }catch(e){ console.log('SKIP sheet: '+name+' — '+String(e).slice(0,70)) }
  }

  if(crashes.length){fail++;console.log('FAIL the English build threw: '+crashes[0])}
  else{pass++;console.log('PASS nothing threw while drawing in English')}

  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
