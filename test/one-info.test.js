/* T45 — one (i) for the whole app (Ivan, 10 Dec: "make the (i) icons smaller, one size and one design across
   the app — right now they are all different"). The kit's uiInfoGlyph() / uiInfo() is the only (i):
     1. no file in public/js draws icon('info', …) except ui/kit.js, which defines the glyph;
     2. on every screen and sheet of the sweeps (test/sweep.js, both lists), every info picture on the page sits in
        the kit's .k-ig and measures 15 × 15 — found by its drawing (ICON.info), not by a class, so an (i) drawn
        some other way is still caught.
   Mutation check: put icon('info',20) back in one screen — part 1 fails; give .k-ig another size — part 2 fails. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {SCREENS,SHEETS,LANG_SCREENS,LANG_SHEETS}=require('./sweep.js');
let pass=0,fail=0;
async function t(name,fn){try{await fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+'\n    '+e.message)}}
const JS=path.join(__dirname,'..','public','js');
function files(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(path.join(d,f.name)):f.name.endsWith('.js')?[path.join(d,f.name)]:[])}

(async()=>{
  await t('no file draws the info icon itself: only ui/kit.js, through uiInfoGlyph()',async()=>{
    const bad=[];
    files(JS).forEach(f=>{if(path.relative(JS,f)===path.join('ui','kit.js'))return;
      fs.readFileSync(f,'utf8').split('\n').forEach((l,i)=>{if(/icon\(\s*['"]info['"]/.test(l))bad.push(path.relative(JS,f)+':'+(i+1))})});
    if(bad.length)throw new Error(bad.length+' place(s): '+bad.join(', '));
  });

  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-05T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
  const pg=P.page;
  await pg.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
  const scr=SCREENS.concat(LANG_SCREENS).map(([id,go])=>({id,go}));
  const sh=SHEETS.concat(LANG_SHEETS||[]).map(([id,fn,args])=>({id:'sheet:'+id,sheet:true,go:"NAV=[];TAB='train';render();try{"+fn+"("+(args||'')+")}catch(e){}"}));
  const wrong=[];let drawn=0,seen=0;
  for(const S of scr.concat(sh)){
    try{
      const r=await pg.evaluate(function(a){
        if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
        if(SHEET)closeSheet();
        ST.settings.newDesign=false;eval(a.go);if(!a.sheet)render();      // classic unless the entry turns the new design on
        /* the drawing's signature: its elements and their geometry, as the browser reads them back */
        const sig=el=>[...el.children].map(c=>c.tagName.toLowerCase()+':'+[...c.attributes].filter(a=>/^(d|cx|cy|r|x1|x2|y1|y2|points)$/.test(a.name)).map(a=>a.name+'='+a.value).sort().join(',')).join('|');
        const ref=document.createElementNS('http://www.w3.org/2000/svg','svg');ref.innerHTML=ICON.info;const d=sig(ref), out=[];let n=0;
        /* a sheet is judged inside itself: the screen behind it is drawn scaled down, as iOS does */
        (a.sheet&&document.querySelector('#scrim')||document).querySelectorAll('svg').forEach(s=>{
          if(sig(s)!==d)return;
          const q=s.getBoundingClientRect();if(!q.width&&!q.height)return;      // not on screen (a closed group)
          n++;const ig=s.parentElement&&s.parentElement.classList.contains('k-ig');
          if(!ig||Math.round(q.width)!==15||Math.round(q.height)!==15){
            const p=s.parentElement;{const g=p&&p.parentElement,g2=g&&g.parentElement;out.push((ig?'':'not in .k-ig ')+Math.round(q.width)+'×'+Math.round(q.height)+' in '+[g2,g,p].filter(Boolean).map(e=>e.tagName.toLowerCase()+'.'+[...e.classList].join('.')).join(' > '))}}
        });
        return{n,out};
      },{go:S.go,sheet:!!S.sheet});
      drawn++;seen+=r.n;r.out.forEach(x=>wrong.push(S.id+': '+x));
    }catch(e){wrong.push(S.id+': broken '+String(e.message).slice(0,80))}
    if(S.sheet)await pg.evaluate(function(){if(SHEET)closeSheet()});
  }
  await t('the sweep drew the screens and found (i)s to measure',async()=>{if(drawn<scr.length)throw new Error('only '+drawn+' drawn');if(seen<5)throw new Error('only '+seen+' (i) found')});
  await t('every (i) on every screen and sheet is the kit\'s, 15 × 15',async()=>{if(wrong.length)throw new Error(wrong.length+':\n    '+[...new Set(wrong)].join('\n    '))});
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
