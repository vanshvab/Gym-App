/* OVERHUMAN — speed budget of the tabs, on the owner's real history
   @serial: it times each draw against the cost of copying the state; with two other browsers beside it the copy and the draw are slowed unequally (14 Dec: train read 3.2 copies under load, under 3 alone)

   Ivan, 11 Dec (iPhone, beta, English): "the app is slow, it lags, pages
   jump"; the target: a tab change that looks instant, a tap with no long
   task, no shift. Measured (claude/qa/perf-2026-12-11.md) at 4× CPU slowdown
   on his de-identified data — 145 Hevy workouts, 43 weigh-ins, 770 Garmin
   activities and 938 days: Food 190–325 ms and Health 114–192 ms a draw,
   because the Food strip of 42 days worked out each day's training load again
   for every day, and Health walked every session on every draw. Both are kept
   between draws now (stMemo, core/store.js; test/st-memo.test.js holds that
   the kept answers are the fresh ones).

   What is held here, through the running app (test/probe.js), iPhone 13,
   CPU slowed 4×, new design and old, English (the main language) and
   Ukrainian:
   1. every tab of the bar draws, right after a save (the worst case: a save
      forgets every kept answer), in at most RATIO times what one copy of the
      state through JSON takes in the same page at the same moment — the
      fastest of 5 draws against the median of 7 copies. Measured against the
      machine's own speed because ship.sh runs three browsers on two cores:
      in milliseconds the same draw took 40 alone and 130 in the suite. On a
      quiet machine at 4× one copy of Ivan's 1 MB state takes 25–40 ms, so 3
      copies is about his 100 ms target; the tabs take 0.1–2.4 now, Food took
      3.6 before the fix. A draw over it is measured twice more before it
      counts. The sharp guard is 2., which no load can blur;
   2. the work, which no machine load can blur: a Food draw after a save reads
      each watch activity's load at most once (it was 42 × 7 weeks);
   3. a tab change shifts nothing on the page: cumulative layout shift ≤ 0.05.

     node test/perf-budget.test.js                                            */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
const REAL=path.join(__dirname,'fixtures','real');
const RATIO=3, CLS_MAX=0.05, CPU=4;

/* The fixtures were moved back in time (README there); moved forward again
   by whole days so the history ends yesterday, as on the phone. */
const DAY=864e5, M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const G0=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const todayLocal=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
const SH=Math.round((todayLocal()-DAY-Date.parse(G0.to+'T00:00:00Z'))/DAY)*DAY;
const iso=d=>new Date(Date.parse(d+'T00:00:00Z')+SH).toISOString().slice(0,10);
const hv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,t)=>{
  const x=new Date(Date.UTC(+y,M.indexOf(mo),+d)+SH);return '"'+x.getUTCDate()+' '+M[x.getUTCMonth()]+' '+x.getUTCFullYear()+', '+t+'"'});
const DATA={wk:hv(fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8')),
  ms:hv(fs.readFileSync(path.join(REAL,'hevy-measures-anon.csv'),'utf8')),
  acts:G0.acts.map((a,i)=>Object.assign({},a,{id:'r'+i,date:iso(a.date)})),
  days:Object.fromEntries(Object.entries(G0.days).map(([d,v])=>[iso(d),v]))};

let pass=0,fail=0;
function t(name,c,why){if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}}

(async()=>{
  for(const nd of [true,false])for(const lang of ['en','uk']){
    if(process.env.ONLY&&process.env.ONLY!==(nd?'new':'old')+'-'+lang)continue;   // one setting, by hand
    const tag=(nd?'new design':'old design')+', '+lang;
    let P;
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');fail++;continue}
    try{
      const page=P.page;
      const got=await page.evaluate(function(a){
        ST.sessions=[];ST.profile.bw=[];ST.profile.ms=[];hevyImport(a.wk);measureImport(a.ms);   // the demo lifter's own history out first
        ST.activities=a.acts;ST.daily=a.days;ST.settings.newDesign=a.nd;save();
        if(typeof closeSheet==='function')closeSheet();   // the import's summary sheet
        TAB='me';NAV=[];render();
        return{s:ST.sessions.length,a:ST.activities.length,d:Object.keys(ST.daily).length,bw:(ST.profile.bw||[]).length,
          tabs:TABS.filter(x=>x.bar).map(x=>x.id),nd:ndOn(),sheet:!!document.querySelector('#scrim .sheetc')};
      },Object.assign({nd},DATA));
      /* counted from the files: 145 workouts, 770 activities, 938 days, 43 weigh-ins (fixtures/real/README.md) */
      must(got.s===145&&got.a===770&&got.d===938&&got.bw===43,'the real history did not go in whole: '+JSON.stringify(got));
      must(!got.sheet,'a sheet is still open over the tab bar');
      must(got.nd===nd,'asked for '+tag+', the app has newDesign '+got.nd);
      must(got.tabs.includes('food'),'no Food tab in the bar: '+got.tabs);
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:CPU});

      /* 1. time a draw of each tab right after a save: the fastest of 5. A slow
         draw is slow every time; a machine running other tests beside this one
         makes only some draws slow (the median failed under ship.sh's three
         browsers on two cores at 122 ms for a tab that takes 54 alone). */
      const draw=id=>page.evaluate(function(id){
        const ms=[], cal=[];
        for(let i=0;i<7;i++){const a=performance.now();JSON.parse(JSON.stringify(ST));cal.push(performance.now()-a)}
        for(let i=0;i<5;i++){
          TAB='me';NAV=[];render();
          save();                                   // a tap that changed something: every kept answer goes
          const a=performance.now();TAB=id;NAV=[];render();ms.push(performance.now()-a);
        }
        ms.sort((x,y)=>x-y);cal.sort((x,y)=>x-y);return{ms:Math.round(ms[0]),cal:cal[3],r:ms[0]/cal[3]};
      },id);
      for(const id of got.tabs){
        let r=await draw(id);
        for(let k=0;k<2&&r.r>RATIO;k++){await page.waitForTimeout(500);const q=await draw(id);if(q.r<r.r)r=q}
        t(tag+': '+id+' draws in '+r.ms+' ms after a save = '+r.r.toFixed(1)+' copies of the state (budget '+RATIO+')',r.r<=RATIO);
        for(const fc of [false,true]){
          const d=await page.evaluate(function(a){
            const f0=window.fmtNum;
            if(a.fc){const C={};window.fmtNum=function(n,opts){const x=Number(n);if(!isFinite(x))return String(n);const k=LOC()+'|'+JSON.stringify(opts||{});return (C[k]||(C[k]=new Intl.NumberFormat(LOC(),Object.assign({maximumFractionDigits:2},opts||{})))).format(x)}}
            const cal=[],ms=[];
            for(let w=0;w<2;w++){JSON.parse(JSON.stringify(ST));TAB='me';NAV=[];render();save();TAB=a.id;NAV=[];render()}
            for(let i=0;i<9;i++){let s=performance.now();JSON.parse(JSON.stringify(ST));cal.push(performance.now()-s);
              TAB='me';NAV=[];render();save();s=performance.now();TAB=a.id;NAV=[];render();ms.push(performance.now()-s)}
            window.fmtNum=f0;
            const q=(x,p)=>{const s=[...x].sort((a,b)=>a-b);return s[Math.floor(p*(s.length-1))]};
            return 'mm '+(q(ms,0)/q(cal,0)).toFixed(2)+' md '+(q(ms,.5)/q(cal,.5)).toFixed(2)+' pair '+q(ms.map((v,i)=>v/cal[i]),.5).toFixed(2)+' | draws '+ms.map(Math.round).join(' ')+' | copies '+cal.map(Math.round).join(' ');
          },{id,fc});
          console.log('DIAG '+tag+' '+id+(fc?' fmtNum-cached':' as-is')+' burst '+r.r.toFixed(2)+' | '+d);
        }
      }

      /* 2. the work: each activity's load read at most once in a Food draw after a save */
      const reads=await page.evaluate(function(){
        TAB='me';NAV=[];render(); save();
        let n=0; const real=window.loadOfAct;
        window.loadOfAct=function(){n++;return real.apply(this,arguments)};
        try{TAB='food';NAV=[];render()}finally{window.loadOfAct=real}
        return n;
      });
      /* The most it may read, counted here from the data: the strip shows 35 days
         back, each week's kind looks 6 weeks further back (FUEL.WEEKS), so at most
         the activities of the last 35 + 6 + 42 days with a duration. */
      const cut=new Date(todayLocal()-(35+6+42)*DAY).toISOString().slice(0,10);
      const most=DATA.acts.filter(a=>a.dur>0&&a.date>=cut).length;
      t(tag+': a Food draw reads '+reads+' activity loads; '+most+' activities fall in its weeks (each at most once)',reads>0&&reads<=most,
        reads===0?'nothing read — the probe is not measuring the strip':'');

      /* 3. no shift on a tab change, through the real tab bar */
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
      await page.evaluate(function(){
        window.__cls=0;
        new PerformanceObserver(function(l){l.getEntries().forEach(function(e){if(!e.hadRecentInput)window.__cls+=e.value})})
          .observe({type:'layout-shift',buffered:false});
      });
      for(const id of got.tabs){
        await page.evaluate(()=>{window.__cls=0});
        await P.tap('#tabbar [data-tab="'+id+'"]');
        await page.waitForTimeout(400);
        const cls=await page.evaluate(()=>window.__cls);
        t(tag+': '+id+' opens with layout shift '+cls.toFixed(3)+' (max '+CLS_MAX+')',cls<=CLS_MAX);
      }
      t(tag+': no page errors',P.clean(),P.errors.slice(0,3).join(' | '));
    }catch(e){fail++;console.log('FAIL '+tag+': '+e.message)}
    finally{await P.close()}
  }
  fail++;console.log('FAIL diagnostic run: never merged');
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exit(1);
})();
