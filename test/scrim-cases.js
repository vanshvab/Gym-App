/* The cases of the scrim rule (test/scrim-guard.test.js), split into parts so no CI shard waits
   ~9 min on one file (15 Dec, for CI speed: scrim-guard took ~513 s and scrim-sweep-sheets ~532 s,
   each the slowest shard alone). Not a test file: the runner skips it.

   Each part file takes its cases from here and runs them in order; `node <part> --list` prints the
   names of its cases and exits without a browser. test/scrim-split.test.js holds the parts to the
   lists the two files walked before the split: every case in exactly one part.

   The case bodies are the ones the two files ran, unchanged. */
const fs=require('fs'),path=require('path');
const {must}=require('./probe.js');
const SW=require('./sweep.js');

/* 2. GUARD */
const DEFECTS=[
  ['an orphan scrim with no sheet',function(){SHEET=null;const d=document.createElement('div');d.className='scrim';d.id='scrim';d.innerHTML='<div class="sheet"><div class="sheetc">x</div></div>';document.body.appendChild(d);sheetState(true)}],
  ['a second scrim over the first',function(){setSheet();wcSheet(true);const d=document.createElement('div');d.className='scrim';document.body.appendChild(d)}],
  ['a sheet that is set but has no scrim',function(){setSheet();wcSheet(true);document.getElementById('scrim').remove()}],
  ['sheet-open left on with nothing open',function(){document.documentElement.classList.add('sheet-open');document.body.classList.add('sheet-open')}],
  ['a sheet left parked below the screen',function(){setSheet();wcSheet(true);const sh=document.querySelector('#scrim .sheet');sh.style.transform='translateY(100%)'}],
  ['a backdrop left overridden',function(){setSheet();wcSheet(true);document.getElementById('scrim').style.background='rgba(0,0,0,0)'}],
  ['the page left blurred with nothing open',function(){document.querySelector('main').style.filter='blur(3px)'}],
];
/* 3. SETTINGS - through the real pills of Theme, language, units: a screen over the Settings screen since
   20 Dec (Ivan: «Попереднє меню тоді не має напевно бути попапом»), so a pull there finds no sheet and the
   page must be left with no backdrop at all. A sheet opened over the Settings screen is its warm-up question
   (wcSheet(true), "‹ Settings"), and it stands in for the Settings sheet in the defects above. */
const PILLS=[['theme dark','dark'],['theme light','light'],['theme system',''],['language uk','uk'],['language en','en']];
const WAYS=['tap then pull','tap then Escape','tap then tab switch','tap during a pull'];
/* the settings places, left every way, and a real reload with one open: Settings with its warm-up
   question open over it, and the three sections, each a screen */
const OPEN=[['settings','setSheet();wcSheet(true)'],['theme, language','setSheet();appSheet()'],['notifications','setSheet();notifSheet()'],['profile','idSheet()']];
const SETTINGS_LEAVE=['pulled down','Escape','tab switch','theme change','language change'];
/* test/scrim-sweep-sheets: every sheet of test/sweep.js, left four ways */
const SWEEP_LEAVE=['pulled down','tab switch','theme change','language change'];

/* Every case of the rule, in the order the two files ran them, each {name, part, run(lib)}. */
function guardCases(){
  const out=[];
  out.push({name:'only ui/shell.js makes a scrim',part:1,run:function(){
    const dir=path.join(__dirname,'..','public','js'),hits=[];
    (function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){
      const p=path.join(d,e.name);
      if(e.isDirectory())return walk(p);
      if(!/\.js$/.test(e.name))return;
      const s=fs.readFileSync(p,'utf8');
      if(/className\s*=\s*['"]scrim|id\s*=\s*['"]scrim['"]|class=\\?["']scrim|createElement\([^)]*\)[^;]*scrim/.test(s))hits.push(path.relative(dir,p));
    })})(dir);
    const bad=hits.filter(h=>h!==path.join('ui','shell.js'));
    must(!bad.length,'another file builds its own backdrop: '+bad.join(', '));must(hits.length===1,'shell.js no longer makes the scrim? '+hits.join(','));
  }});
  for(const nd of [true,false])for(const [n,js] of DEFECTS){
    out.push({name:(nd?'beta':'old')+': the app repairs itself - '+n,part:1,run:async function({pg,settle,sane,reset}){
      await reset(nd,'en');
      await pg.evaluate(js);await pg.waitForTimeout(/blurred/.test(n)?3000:1000);
      await sane(n);
      await pg.evaluate(function(){if(SHEET)closeSheet();const m=document.querySelector('main');if(m)m.style.filter=''});await settle();
      await sane('after closing');
    }});
  }
  /* the pills: English in part 2, Ukrainian in part 3 (about 40 cases each) */
  for(const nd of [true,false])for(const lang of ['en','uk'])for(const [pn,val] of PILLS){
    for(const way of WAYS){
      out.push({name:(nd?'beta':'old')+' '+lang+': '+pn+' - '+way,part:lang==='en'?2:3,run:async function({pg,settle,look,sane,reset,pull}){
        await reset(nd,lang);
        await pg.evaluate('setSheet();appSheet()');await pg.waitForTimeout(500);
        const fn=/theme/.test(pn)?'setThemeS':'setLangS';
        const tapPill=()=>pg.evaluate(function(a){
          const b=[...document.querySelectorAll('#scrim button,#view button')].find(x=>(x.getAttribute('onclick')||'').indexOf(a.fn+"('"+a.val+"')")>=0);
          if(!b)throw new Error('no pill for '+a.fn+"('"+a.val+"')");b.click();
        },{fn,val});
        if(way==='tap during a pull'){await pull();await pg.waitForTimeout(60);await tapPill()}
        else await tapPill();
        await pg.waitForTimeout(400);
        if(way==='tap then pull'){await pull()}
        else if(way==='tap then Escape')await pg.keyboard.press('Escape');
        else if(way==='tap then tab switch')await pg.evaluate("TAB='train';NAV=[];render()");
        await settle();
        await sane(pn+' / '+way);
        for(let i=0;i<4&&(await look()).SHEET;i++){await pull();await settle()}
        await sane(pn+' / '+way+' / left');
      }});
    }
  }
  for(const nd of [true,false])for(const [sn,go] of OPEN)for(const ln of SETTINGS_LEAVE){
    out.push({name:(nd?'beta':'old')+' sheet '+sn+' - '+ln,part:1,run:async function({pg,settle,look,sane,reset,pull}){
      const run={'pulled down':()=>pull(),'Escape':()=>pg.keyboard.press('Escape'),'tab switch':()=>pg.evaluate("TAB='food';NAV=[];render()"),
        'theme change':()=>pg.evaluate("setTheme('dark')"),'language change':()=>pg.evaluate("setLang('uk')")}[ln];
      await reset(nd,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(500);
      await run();await settle();await sane(sn+' / '+ln);
      for(let i=0;i<4&&(await look()).SHEET;i++){await pull();await settle()}
      await sane(sn+' / '+ln+' / left');
    }});
  }
  for(const [sn,go] of OPEN)out.push({name:'reload with '+sn+' open',part:1,run:async function({pg,sane,reset}){
    await reset(true,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(500);
    await pg.evaluate("setTheme('dark')");await pg.waitForTimeout(300);
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(1200);
    await sane('after reload');
  }});
  return out;
}

/* The sheet sweep, dealt round-robin over SWEEP_PARTS parts (neighbouring cases open the same sheet,
   so each part gets a share of every sheet's cost). */
const SWEEP_PARTS=3;
function sweepCases(){
  const OPEN_SW=SW.SHEETS.map(([n,fn,a])=>[n,"NAV=[];TAB='train';render();try{"+fn+"("+(a||'')+")}catch(e){}"]);
  const out=[];
  for(const nd of [true,false])for(const [sn,go] of OPEN_SW)for(const ln of SWEEP_LEAVE){
    out.push({name:(nd?'beta':'old')+' sheet '+sn+' - '+ln,part:1+out.length%SWEEP_PARTS,run:async function({pg,settle,look,sane,reset,pull}){
      const run={'pulled down':()=>pull(),'tab switch':()=>pg.evaluate("TAB='food';NAV=[];render()"),
        'theme change':()=>pg.evaluate("setTheme('dark')"),'language change':()=>pg.evaluate("setLang('uk')")}[ln];
      await reset(nd,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(450);
      if(!(await pg.evaluate(()=>!!document.getElementById('scrim'))))return;   // needs state it has not got
      await run();await settle();await sane(sn+' / '+ln);
      for(let i=0;i<4&&(await look()).SHEET;i++){await pull();await settle()}
      await sane(sn+' / '+ln+' / left');
    }});
  }
  return out;
}

/* Run one part: its cases in order, then "no page errors" for its own page. `--list` prints the
   case names and opens no browser. */
function runPart(all,part){
  const cases=all.filter(c=>c.part===part);
  if(process.argv.includes('--list')){console.log(JSON.stringify(cases.map(c=>c.name)));return}
  let pass=0,fail=0;
  function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
  (async function(){
    const browserless=cases.filter(c=>c.run.length===0);   // the source check needs no page
    for(const c of browserless)await t(c.name,c.run);
    const lib=await require('./scrim-lib.js').open();
    for(const c of cases)if(!browserless.includes(c))await t(c.name,()=>c.run(lib));
    await t('no page errors',async function(){must(!lib.P.errors.length,'page errors: '+lib.P.errors.join(' | '))});
    await lib.P.close();
    console.log('\n'+pass+' passed, '+fail+' failed');
    process.exit(fail?1:0);
  })().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
}

module.exports={guardCases,sweepCases,runPart,SWEEP_PARTS};
