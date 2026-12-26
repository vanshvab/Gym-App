/* Screens do not jump (P0, Ivan, 15 Dec: «екрани не повинні стрибати ніде
   ніяк… все повинно бути плавно, смуз… як в преміальних додатках з великими
   аудиторіями»).

   Every screen and sheet the layout lint walks (test/layout-lint.test.js
   SCREENS / SHEETS), through test/probe.js, with the browser's own record of
   layout shifts (PerformanceObserver 'layout-shift': a box that was on the
   screen and moved or changed size between two frames, scrolling and
   transforms not counted — a slide or a sheet rising is a transform):

     open    opened as a finger opens it (inside a click, so the slide of
             ui/transition.js runs). The tap's own frame is the tap's; from the
             next frame on, for a second, nothing that is there moves: a picture
             without a reserved box, a block that arrives after an await, a
             skeleton swapped for content of another height.
     redraw  scrolled part-way, the app redraws in the background (renderBg:
             the sync, a list arriving; under an open sheet too): nothing
             moves and the scroll stays.
     back    scrolled part-way, another screen opened on top, Back: it comes
             back at the same scroll, at once, and nothing moves after.
     close   a sheet closed: the page under it does not move.
     boot    a cold start with the typefaces arriving 400 ms late, as over a
             slow network: the first screen does not reflow when they come.

   The exercise photos come from a CDN; here they arrive 300 ms late, the way
   they arrive on a phone. The live-workout logger is held on its own.

   Known shifts are listed in screen-stability.baseline.json, one line per
   place, step, element and file; a NEW one fails, a fixed one must be taken
   out (--prune). The list may only get shorter. Six files share this one so
   each stays inside the runner's time limit: on iPhone 13 in Ukrainian the
   first half of the screens and the cold start (this file), -screens-2 and
   -sheets; on iPhone SE in English -se, -se-2 and -se-sheets.
   `--report` prints every shift; `--only=id,id` runs just those places.

   @serial: it reads frames for a second per place; under a loaded machine a late block can land
   after the window and be missed. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
/* No fixed clock here: Playwright's fixes performance.now as well, and the shifts are stamped on the real one. */
const {SCREENS,SHEETS}=require('./layout-lint.test.js');
const BASE=path.join(__dirname,'screen-stability.baseline.json');
const REPORT=process.argv.includes('--report'), PRUNE=process.argv.includes('--prune'), REBASE=process.argv.includes('--rebaseline');
const ONLY=((process.argv.find(a=>a.startsWith('--only='))||'').slice(7)).split(',').filter(Boolean);
const DEV={'13':[390,844],se:[375,667]};
const PARTS={
  screens:     {dev:'13',lang:'uk',list:'screens',half:1,boot:true},
  'screens-2': {dev:'13',lang:'uk',list:'screens',half:2},
  sheets:      {dev:'13',lang:'uk',list:'sheets'},
  se:          {dev:'se',lang:'en',list:'screens',half:1,boot:true},
  'se-2':      {dev:'se',lang:'en',list:'screens',half:2},
  'se-sheets': {dev:'se',lang:'en',list:'sheets'}
};
/* The logger, its swap and its pad: another session holds them (test/logger-*.test.js). */
const SKIP=new Set(['log','swap','swapList']);
const WINDOW_MS=1000;

/* ---------- in the page, from its first byte ---------- */
function LS(){
  window.__ls=[];
  const sel=e=>{const a=[];for(let p=e,i=0;p&&p.nodeType===1&&p!==document.body&&i<3;p=p.parentElement,i++){
    let t=p.tagName.toLowerCase();
    if(p.id&&!/^(bm\d+|__)/.test(p.id))t+='#'+p.id;
    else{const k=[...p.classList].filter(c=>!/^(on|open|acc|done|kb|active|in|k-idle|sel|cur|hide|show|nt-.*)$/.test(c)).slice(0,2);if(k.length)t+='.'+k.join('.')}
    a.unshift(t)}return a.join('>')||'?'};
  try{new PerformanceObserver(function(l){l.getEntries().forEach(function(e){
    (e.sources||[]).forEach(function(s){
      const dy=s.currentRect.y-s.previousRect.y, dh=s.currentRect.height-s.previousRect.height, dx=s.currentRect.x-s.previousRect.x;
      /* A box that appears or goes (0 high on one side) is not a move. */
      if(!s.previousRect.height||!s.currentRect.height)return;
      /* Sideways too: text that reflows when a typeface arrives moves along its line. */
      if(Math.abs(dy)>1||Math.abs(dh)>1||Math.abs(dx)>1)window.__ls.push({t:e.startTime,s:s.node?sel(s.node):'(gone)',dy:Math.round(dy),dh:Math.round(dh),dx:Math.round(dx)});
    });
  })}).observe({type:'layout-shift',buffered:true})}catch(e){window.__lsNone=true}
  /* Run code as a tap would; resolve with the time (performance.now, the clock the shifts are stamped
     with — not a frame's timestamp) once the tap's own frame is painted. The observer reports late,
     so shifts are picked by their time, never by how many had arrived. */
  window.__tap=function(code){return new Promise(function(done){
    const b=document.createElement('button');b.style.display='none';document.body.appendChild(b);
    b.onclick=function(){/* eslint-disable no-eval */ eval(code)};b.click();b.remove();
    requestAnimationFrame(function(){requestAnimationFrame(function(){done(performance.now())})});
  })};
}

let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}

/* A place is opened, left and come back to on one day. At midnight a plan for today becomes yesterday's and its edit
   screen rightly says that its day has passed: a shorter page, read here as a jump (24 Dec, nd-cal-edit-plan, on GitHub
   at 00:00 in Oslo). With less than half a minute of the day left, the place waits for the new one. */
async function sameDay(pg){
  const left=await pg.evaluate(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate()+1)-n});
  if(left<30000)await pg.waitForTimeout(left+500);
}
async function reset(pg,lang){
  await sameDay(pg);
  await pg.evaluate(function(lang){
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
    if(typeof padClose==='function')try{padClose()}catch(e){}
    if(SHEET)closeSheet();
    try{ntFinish()}catch(e){}
    if(!window.__ST0)window.__ST0=JSON.stringify(ST);
    ST=JSON.parse(window.__ST0);
    ST.settings.lang=lang;ST.settings.newDesign=false;
    NAV=[];TAB='me';render();window.scrollTo(0,0);
  },lang);
  await pg.waitForTimeout(150);
}
/* The shifts recorded after the first `from`, after waiting ms. */
async function shifts(pg,from,ms){
  await pg.waitForTimeout(ms);
  return pg.evaluate(f=>window.__ls.filter(x=>x.t>=f),from);
}
const clear=pg=>pg.evaluate(()=>new Promise(r=>setTimeout(()=>{window.__ls=[];r(performance.now())},50)));

async function walk(P,part,found){
  const pg=P.page, [w,h]=DEV[part.dev], lang=part.lang, dev=part.dev+'/'+lang;
  const all=part.list==='sheets'?SHEETS:SCREENS, mid=Math.ceil(all.length/2);
  const list=part.half===1?all.slice(0,mid):part.half===2?all.slice(mid):all;
  await pg.setViewportSize({width:w,height:h});
  const put=(id,step,x,more)=>{const k=id+'|'+step+'|'+x.s;const v=Math.abs(x.dy||0)+Math.abs(x.dh||0)+Math.abs(x.dx||0);
    if(!found[k]||found[k].v<v)found[k]={v,d:dev+' dy '+x.dy+' dh '+x.dh+(x.dx?' dx '+x.dx:'')+(more||'')}};
  let places=0;
  for(const S of list){
    if(SKIP.has(S.id)||(ONLY.length&&!ONLY.includes(S.id)))continue;
    const sheet=S.id.startsWith('sheet:');
    try{
      await reset(pg,lang);
      /* open */
      await clear(pg);
      const t1=await pg.evaluate(c=>window.__tap(c),S.go+(sheet?'':';render()'));
      (await shifts(pg,t1,WINDOW_MS)).forEach(x=>put(S.id,'open',x));
      if(sheet&&!(await pg.$('#scrim .sheet')))continue;
      places++;
      await P.settled();
      /* redraw in the background, scrolled part-way */
      let y=await pg.evaluate(sheet=>{const sc=sheet?document.querySelector('#scrim .sheet'):document.scrollingElement;
        const m=sc.scrollHeight-sc.clientHeight;if(m<120)return 0;sc.scrollTop=Math.min(400,Math.round(m/2));return sc.scrollTop},sheet);
      await pg.waitForTimeout(120);
      const t2=await clear(pg);
      /* The background redraw draws the page; an open sheet stays as it is, over it. */
      await pg.evaluate(()=>renderBg());
      (await shifts(pg,t2,600)).forEach(x=>put(S.id,'redraw',x));
      const y2=await pg.evaluate(sheet=>{const sc=sheet?document.querySelector('#scrim .sheet'):document.scrollingElement;return sc?sc.scrollTop:null},sheet);
      if(y2!=null&&Math.abs(y2-y)>1)put(S.id,'redraw-scroll',{s:'scroll',dy:y2-y,dh:0},' (scrolled '+y+', after the redraw '+y2+')');
      if(sheet){
        /* close: the page under it stays */
        const t3=await clear(pg);
        await pg.evaluate(()=>window.__tap('sheetSoftClose()'));
        (await shifts(pg,t3,700)).forEach(x=>put(S.id,'close',x));
      }else if(!S.root&&y>0){
        /* back from a screen opened on top. The app's number pad goes with the screen it was open on
           (a screen came back to opens without it), and the room it kept goes too: the place left is
           read with the pad put away, as a person leaves it. */
        const yp=await pg.evaluate(()=>{if(typeof padClose==='function'&&document.documentElement.classList.contains('pad')){padClose();return true}return false});
        if(yp){await pg.waitForTimeout(300);y=await pg.evaluate(()=>document.scrollingElement.scrollTop)}
        await pg.evaluate(()=>window.__tap("go('learn')"));
        await pg.waitForTimeout(450);await P.settled();
        await clear(pg);
        const t4=await pg.evaluate(()=>window.__tap('navBack()'));
        const yb=await pg.evaluate(()=>document.scrollingElement.scrollTop);
        if(Math.abs(yb-y)>1)put(S.id,'back-scroll',{s:'scroll',dy:yb-y,dh:0},' (left at '+y+', came back at '+yb+')');
        (await shifts(pg,t4,WINDOW_MS)).forEach(x=>put(S.id,'back',x));
        const yc=await pg.evaluate(()=>document.scrollingElement.scrollTop);
        if(Math.abs(yc-yb)>1)put(S.id,'back-scroll',{s:'scroll',dy:yc-yb,dh:0},' (came back at '+yb+', then moved to '+yc+')');
      }
    }catch(e){found[S.id+'|broken|'+String(e.message).split('\n')[0].slice(0,60)]={v:0,d:dev}}
  }
  return places;
}

/* A cold start: the typefaces 400 ms late. Shifts from the first frame to 2.5 s. */
async function coldBoot(P,part,found){
  const pg=P.page, [w,h]=DEV[part.dev];
  await pg.setViewportSize({width:w,height:h});
  /* The one design everyone has (a stored old false changes nothing, Ivan, 21 Dec). */
  await pg.evaluate(l=>{ST.settings.lang=l;NAV=[];TAB='train';save()},part.lang);
  await pg.route(/\/fonts\/.*\.woff2/,r=>setTimeout(()=>r.continue().catch(()=>{}),400));
  await pg.reload({waitUntil:'load'});
  await pg.waitForTimeout(2500);
  const got=await pg.evaluate(()=>({ls:window.__ls,fonts:document.fonts.status,lang:typeof LANGUAGE==='function'?LANGUAGE():null}));
  await pg.unroute(/\/fonts\/.*\.woff2/);
  if(got.lang!==part.lang)throw new Error('ASSUMPTION BROKEN: after the reload the app speaks '+got.lang);
  got.ls.forEach(x=>{const k='boot|boot|'+x.s;const v=Math.abs(x.dy)+Math.abs(x.dh)+Math.abs(x.dx);if(!found[k]||found[k].v<v)found[k]={v,d:part.dev+'/'+part.lang+' dy '+x.dy+' dh '+x.dh+' dx '+x.dx}});
  return got.fonts;
}

async function main(name){
  const part=PARTS[name];
  const own=k=>k.split('|')[3]===name;
  let P;
  try{P=await boot({lang:part.lang,seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo',serviceWorkers:'block'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, pic=fs.readFileSync(path.join(__dirname,'fixtures','avatar-1024.jpg'));
  await pg.route(/cdn\.jsdelivr\.net/,r=>setTimeout(()=>r.fulfill({status:200,contentType:'image/jpeg',body:pic}).catch(()=>{}),300));
  /* iOS Safari has no scroll anchoring; Chrome's would hide a block that grew above the reader. */
  await pg.addInitScript({content:'('+LS.toString()+')();document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("style");s.textContent="*{overflow-anchor:none!important}";document.head.appendChild(s)})'});
  await pg.addScriptTag({content:'('+LS.toString()+')()'});
  await pg.addStyleTag({content:'*{overflow-anchor:none!important}'});
  const raw={};
  let fonts='';
  if(part.boot&&!ONLY.length)fonts=await coldBoot(P,part,raw);
  /* The Open Food Facts products some places open (portion-full): recorded replies, as the lint has them. */
  await pg.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  const places=await walk(P,part,raw);
  const found={};Object.keys(raw).forEach(k=>{found[k+'|'+name]=raw[k]});
  const keys=Object.keys(found).sort();
  if(REPORT){let cur='';keys.forEach(k=>{const [s,c,sl]=k.split('|');if(s!==cur){cur=s;console.log('\n## '+s)}console.log('  '+c.padEnd(12)+sl+'   ('+found[k].d+')')});console.log('\ntotal',keys.length)}
  const all=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[];
  const others=all.filter(k=>!own(k)), base=all.filter(own);
  const real=k=>k.split('|')[1]!=='broken';
  if(REBASE){fs.writeFileSync(BASE,JSON.stringify(others.concat(keys.filter(real)).sort(),null,1)+'\n');console.log('baseline written: '+keys.length)}
  const fresh=REBASE?[]:keys.filter(k=>base.indexOf(k)<0&&real(k));
  let gone=REBASE||ONLY.length?[]:base.filter(k=>keys.indexOf(k)<0);
  if(PRUNE&&gone.length){fs.writeFileSync(BASE,JSON.stringify(others.concat(base.filter(k=>keys.indexOf(k)>=0)).sort(),null,1)+'\n');console.log('pruned '+gone.length);gone=[]}
  await t('the browser records layout shifts',async()=>{if(await pg.evaluate(()=>!!window.__lsNone))throw new Error('no layout-shift observer: nothing here would be measured')});
  await t('nothing jumps that is not already on the list ('+name+')',async()=>{
    if(fresh.length)throw new Error(fresh.length+' new:\n    '+fresh.map(k=>k+'  ('+found[k].d+')').join('\n    '));
  });
  await t('the list holds only jumps that still happen ('+name+'; take fixed ones out with --prune)',async()=>{
    if(gone.length)throw new Error(gone.length+' fixed but still listed:\n    '+gone.join('\n    '));
  });
  await t('the places were opened ('+name+': '+places+(fonts?', fonts '+fonts:'')+')',async()=>{
    if(places<(ONLY.length?1:15))throw new Error('only '+places+' opened');
    if(part.boot&&!ONLY.length&&fonts!=='loaded')throw new Error('the typefaces never arrived on the cold start ('+fonts+')');
  });
  await t('every place opened without breaking ('+name+')',async()=>{
    const b=keys.filter(k=>!real(k));if(b.length)throw new Error(b.map(k=>k+' ('+found[k].d+')').join('; '));
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
module.exports={main};
if(require.main===module)main('screens');
