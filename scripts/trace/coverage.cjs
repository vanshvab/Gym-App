/* Preloaded into every test process when tracing, next to reads.cjs: for each
   page a test opens with Playwright, which functions of each script ran (V8
   coverage). Written to $TRACE_OUT as
     cov\topen            a page whose coverage was started
     cov\tdone            its coverage was collected
     fn\t<file>\t<name>   a named function of <file> ran (count > 0)
     fn\t<file>\t(loaded) the page ran <file> and coverage watched it
   run-tests.js uses the names only when every opened page was collected; a
   page left open at exit leaves the test on whole files (scripts/test-impact.js).

   Why "(loaded)" (28 Dec): a page loads every script of the app, about 430,
   and a narrow test runs a named function in fewer than half of them. A file
   with no name against it used to read as "nothing known" and count whole, so
   a change to one function of data/ai-coach.js picked every browser test that
   had never run a line of it. With the mark, "watched, and none of these
   functions ran" is told apart from "not watched" (a worker's script, which
   page coverage never sees and which still counts whole). */
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..','..'), OUT=process.env.TRACE_OUT;
/* A test that measures time or frames (`@serial:` in its first 40 lines, as
   run-tests.js reads it) is not covered. V8 coverage (Playwright's: block
   counts, the debugger on) slows the page's own code about twice and leaves a
   native JSON copy as fast as before, so perf-budget measured an instrumented
   app: prog 3.0 and health 3.1 "copies of the state" in the suite, 2.1 and
   2.4 when run again alone in the same job (main 1b99ab58 and PR #39, 14 Dec;
   locally the same draw 1.0-1.5 bare, 2.1-2.3 covered). Without coverage its
   trace has no "cov open", so the selection takes the whole files it read and
   served (scripts/test-impact.js): it runs more often, never less. */
const timed=(()=>{
  try{global.__ohTraceQuiet=true;const f=process.argv[1];
    return !!f&&/^\s*@serial:/m.test(fs.readFileSync(f,'utf8').split('\n').slice(0,40).join('\n'))}
  catch(e){return false}finally{global.__ohTraceQuiet=false}
})();
if(OUT&&!timed){
  const Module=require('module'), load=Module._load;
  const line=s=>{try{fs.appendFileSync(OUT,s+'\n')}catch(e){}};
  /* http://localhost:PORT/js/ui/kit.js → public/js/ui/kit.js, when that file exists. */
  const fileOf=url=>{
    global.__ohTraceQuiet=true;   // not a read of the test's: reads.cjs leaves it out
    try{const p=decodeURIComponent(new URL(url).pathname);
      for(const base of ['public',''])if(fs.existsSync(path.join(ROOT,base,p)))return path.join(base,p).replace(/^\/+/,'')}catch(e){}
    finally{global.__ohTraceQuiet=false}
    return null;
  };
  const seen=new Set();
  const collect=async page=>{
    if(page.__ohCovDone)return;page.__ohCovDone=true;
    let entries;try{entries=await page.coverage.stopJSCoverage()}catch(e){return}
    for(const e of entries){
      const f=fileOf(e.url);if(!f||!/\.js$/.test(f))continue;
      const l=f+'\t(loaded)';if(!seen.has(l)){seen.add(l);line('fn\t'+l)}
      for(const fn of e.functions||[]){
        if(!fn.functionName||!(fn.ranges&&fn.ranges[0]&&fn.ranges[0].count>0))continue;
        const k=f+'\t'+fn.functionName;if(!seen.has(k)){seen.add(k);line('fn\t'+k)}
      }
    }
    line('cov\tdone');
  };
  const pages=new Set();
  const started=async page=>{
    if(!page||!page.coverage||page.__ohCov)return page;page.__ohCov=true;
    try{await page.coverage.startJSCoverage({resetOnNavigation:false});line('cov\topen');pages.add(page)}catch(e){}
    const close=page.close;page.close=async function(){await collect(page);return close.apply(this,arguments)};
    return page;
  };
  const wrapNewPage=o=>{const n=o.newPage;if(typeof n==='function')o.newPage=async function(){return started(await n.apply(this,arguments))}};
  const wrapContext=c=>{
    if(!c||c.__ohCtx)return c;c.__ohCtx=true;wrapNewPage(c);
    const close=c.close;if(typeof close==='function')c.close=async function(){for(const p of c.pages())await collect(p);return close.apply(this,arguments)};
    return c;
  };
  const wrapBrowser=b=>{
    if(!b||b.__ohB)return b;b.__ohB=true;
    wrapNewPage(b);
    const nc=b.newContext;if(typeof nc==='function')b.newContext=async function(){return wrapContext(await nc.apply(this,arguments))};
    const close=b.close;b.close=async function(){for(const p of pages)await collect(p);return close.apply(this,arguments)};
    return b;
  };
  let done=false;
  Module._load=function(req){
    const m=load.apply(this,arguments);
    if(!done&&(req==='playwright'||req==='playwright-core'||req==='@playwright/test')&&m&&m.chromium){
      done=true;const c=m.chromium, launch=c.launch;
      c.launch=async function(){return wrapBrowser(await launch.apply(this,arguments))};
    }
    return m;
  };
}
