/* No blurred, see-through screen is ever left behind (Ivan, 11 Dec, twice: 16:42 after closing a profile
   menu, 23:45 after choosing the theme or the language - "this must not happen anywhere").

   ONE RULE, checked as what a person sees (look()):
     no sheet  => no #scrim, nothing on the page carries sheet-open, main and the bar are not blurred,
                  and no full-screen fixed layer holds a blur or a dim;
     a sheet   => exactly one #scrim holding one sheet that is on the screen, its backdrop not overridden.

   1. SOURCE   renderSheet() is the one place a scrim is made.
   2. GUARD    each defect put into the page by hand - an orphan scrim, a second one, a sheet with no
               scrim, sheet-open with no sheet, a parked sheet, an overridden backdrop, a page left
               blurred - is repaired by the app on its own. Red when scrimGuard() is switched off.
   3. SETTINGS the theme (all three) and the language, chosen with real taps on the pills of the open
               sheet, and set while a sheet is being pulled away, in both designs and both languages.
   4. SWEEP    every screen and every sheet of test/sweep.js in both designs: opened, then left by being
               pulled down, by Escape, by a tab switch, by a theme and by a language change, and (for
               the settings sheets) by a real reload. */
const fs=require('fs'),path=require('path');
const {must}=require('./probe.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

/* 1. SOURCE */
(function(){
  const dir=path.join(__dirname,'..','public','js'),hits=[];
  (function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){
    const p=path.join(d,e.name);
    if(e.isDirectory())return walk(p);
    if(!/\.js$/.test(e.name))return;
    const s=fs.readFileSync(p,'utf8');
    if(/className\s*=\s*['"]scrim|id\s*=\s*['"]scrim['"]|class=\\?["']scrim|createElement\([^)]*\)[^;]*scrim/.test(s))hits.push(path.relative(dir,p));
  })})(dir);
  const bad=hits.filter(h=>h!==path.join('ui','shell.js'));
  const pend=t('only ui/shell.js makes a scrim',function(){must(!bad.length,'another file builds its own backdrop: '+bad.join(', '));must(hits.length===1,'shell.js no longer makes the scrim? '+hits.join(','))});
  global.__srcDone=pend;
})();

(async function(){
  await global.__srcDone;
  const {P,pg,settle,look,sane,reset,pull}=await require('./scrim-lib.js').open();
  /* 2. GUARD */
  const DEFECTS=[
    ['an orphan scrim with no sheet',function(){SHEET=null;const d=document.createElement('div');d.className='scrim';d.id='scrim';d.innerHTML='<div class="sheet"><div class="sheetc">x</div></div>';document.body.appendChild(d);sheetState(true)}],
    ['a second scrim over the first',function(){setSheet();const d=document.createElement('div');d.className='scrim';document.body.appendChild(d)}],
    ['a sheet that is set but has no scrim',function(){setSheet();document.getElementById('scrim').remove()}],
    ['sheet-open left on with nothing open',function(){document.documentElement.classList.add('sheet-open');document.body.classList.add('sheet-open')}],
    ['a sheet left parked below the screen',function(){setSheet();const sh=document.querySelector('#scrim .sheet');sh.style.transform='translateY(100%)'}],
    ['a backdrop left overridden',function(){setSheet();document.getElementById('scrim').style.background='rgba(0,0,0,0)'}],
    ['the page left blurred with nothing open',function(){document.querySelector('main').style.filter='blur(3px)'}],
  ];
  for(const nd of [true,false])for(const [n,js] of DEFECTS){
    await t((nd?'beta':'old')+': the app repairs itself - '+n,async function(){
      await reset(nd,'en');
      await pg.evaluate(js);await pg.waitForTimeout(/blurred/.test(n)?3000:1000);
      await sane(n);
      await pg.evaluate(function(){if(SHEET)closeSheet();const m=document.querySelector('main');if(m)m.style.filter=''});await settle();
      await sane('after closing');
    });
  }

  /* 3. SETTINGS - through the real pills of the open sheet */
  const PILLS=[['theme dark','dark'],['theme light','light'],['theme system',''],['language uk','uk'],['language en','en']];
  for(const nd of [true,false])for(const lang of ['en','uk'])for(const [pn,val] of PILLS){
    for(const way of ['tap then pull','tap then Escape','tap then tab switch','tap during a pull']){
      await t((nd?'beta':'old')+' '+lang+': '+pn+' - '+way,async function(){
        await reset(nd,lang);
        await pg.evaluate('setSheet();appSheet()');await pg.waitForTimeout(500);
        const fn=/theme/.test(pn)?'setThemeS':'setLangS';
        const tapPill=()=>pg.evaluate(function(a){
          const b=[...document.querySelectorAll('#scrim button')].find(x=>(x.getAttribute('onclick')||'').indexOf(a.fn+"('"+a.val+"')")>=0);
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
      });
    }
  }

  /* the settings sheets, left every way, and a real reload with one open */
  const OPEN=[['settings','setSheet()'],['theme, language','setSheet();appSheet()'],['notifications','setSheet();notifSheet()'],['profile','idSheet()']];
  for(const nd of [true,false])for(const [sn,go] of OPEN)for(const [ln,run] of [
    ['pulled down',()=>pull()],['Escape',()=>pg.keyboard.press('Escape')],['tab switch',()=>pg.evaluate("TAB='food';NAV=[];render()")],
    ['theme change',()=>pg.evaluate("setTheme('dark')")],['language change',()=>pg.evaluate("setLang('uk')")]]){
    await t((nd?'beta':'old')+' sheet '+sn+' - '+ln,async function(){
      await reset(nd,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(500);
      await run();await settle();await sane(sn+' / '+ln);
      for(let i=0;i<4&&(await look()).SHEET;i++){await pull();await settle()}
      await sane(sn+' / '+ln+' / left');
    });
  }
  for(const [sn,go] of OPEN)await t('reload with '+sn+' open',async function(){
    await reset(true,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(500);
    await pg.evaluate("setTheme('dark')");await pg.waitForTimeout(300);
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(1200);
    await sane('after reload');
  });
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
