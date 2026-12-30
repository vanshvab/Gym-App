/* Nothing jumps while a field is used (P0, Ivan, 15 Dec: «все дуже стрибає,
   воно ніде не має стрибати на жодному екрані після введення ваги… після
   вибору екрана все повинно бути чітко, плавно, як в професійних
   застосунках»).

   Every text field on every screen and sheet the layout lint walks
   (test/layout-lint.test.js SCREENS / SHEETS) and the forms of
   test/keyboard-steady.test.js, through test/probe.js: a finger taps the
   field, the keyboard comes up the iOS way (probe.keyboard: the window keeps
   its height, only visualViewport shrinks), a value is typed, Return is
   pressed, the field is left and the keyboard goes down.

     focus  the field and everything above it stay where they were — except
            the one smallest scroll that brings a field hidden by the keyboard
            into view (and what scrolls with it, by as much). A field in sight
            does not move at all.
     type   nothing moves on the screen and a sheet keeps its height: a Save
            that appears keeps its place reserved or lives in the bottom bar.
     enter  the same, after Return (Go / Next / Done).
     blur   as the keyboard goes, what had scrolled into its room may glide
            back — as an iPhone's own pages and sheets do — but never land in
            one frame: read frame by frame.

   Positions in a sheet are read from the sheet's top: a sheet stands on the
   keyboard and rises with it, as on iOS. The live-workout logger, its swap
   and its number pad are held on their own (test/logger-*.test.js), and the
   app's number pad raises no keyboard.

   Four files share this one so each stays inside the runner's time limit:
   iPhone 13 in Ukrainian (this file: screens; -sheets: sheets) and iPhone SE
   in English (-se, -se-sheets). Known jumps would be listed in
   layout-stability.baseline.json, one line per place, step and element; the
   list may only get shorter (--prune takes fixed ones out). `--report` prints
   every jump with its size; `--only=id,id` runs just those places.

   @serial: it reads the glide frame by frame; under a loaded machine frames are dropped and a
   smooth glide can read as one step. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {SCREENS,SHEETS,LINT_CLOCK}=require('./layout-lint.test.js');
const BASE=path.join(__dirname,'layout-stability.baseline.json');
const REPORT=process.argv.includes('--report'), PRUNE=process.argv.includes('--prune'), REBASE=process.argv.includes('--rebaseline');
const DEV={'13':['13',390,844,336],se:['se',375,667,304]};      // iOS keyboard with its suggestion bar
const PARTS={
  screens:     {dev:'13',lang:'uk',list:'screens'},
  sheets:      {dev:'13',lang:'uk',list:'sheets'},
  se:          {dev:'se',lang:'en',list:'screens'},
  'se-sheets': {dev:'se',lang:'en',list:'sheets'}
};
/* --only=id,id: just those places (while fixing them; the list is not written then). */
const ONLY=((process.argv.find(a=>a.startsWith('--only='))||'').slice(7)).split(',').filter(Boolean);
/* The logger, its bar and its keypad are steadied on their own branch
   (claude/logger-steady, a custom keypad): left out here. */
const SKIP=new Set(['log','swap','swapList']);
/* Fields the lint's lists do not open: the forms of test/keyboard-steady.test.js — the weight and
   the measurements (Ivan, 15 Dec: «після введення ваги»), the profile, goals, a food of your own. */
const MORE_FIELDS=[
  {id:'sheet:profile',  go:"NAV=[];render();idSheet()"},
  {id:'sheet:measure',  go:"NAV=[];render();msSheet()"},
  {id:'sheet:weight',   go:"NAV=[];render();bwSheet()"},
  {id:'finish',         go:"NAV=[];beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));NAV=[{screen:'finish',params:{}}]"}
];

/* ---------- in the page ---------- */
function STAB(){
  const cs=e=>getComputedStyle(e);
  const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
    for(let p=e;p&&p!==document;p=p.parentElement){const c=cs(p);if(c.display==='none'||c.visibility==='hidden')return false}return true};
  /* What a person reads an element as, for the list: up to three levels, ids and classes, never position. */
  const sel=(e,root)=>{const a=[];for(let p=e,i=0;p&&p!==root&&i<3;p=p.parentElement,i++){
    let t=p.tagName.toLowerCase();if(p.id&&!/^(bm\d+|__)/.test(p.id))t+='#'+p.id;else{const k=[...p.classList].filter(c=>!/^(on|open|acc|done|kb|active|in|k-idle|sel|cur|hide|show|nt-.*)$/.test(c)).slice(0,2);if(k.length)t+='.'+k.join('.')}a.unshift(t)}return a.join('>')};
  /* Animations that move or resize their own box up and down (a sheet rising, a spinner turning,
     a bar growing). A sideways slide or a fade does not change what is read. */
  const vertical=a=>{try{const kf=a.effect.getKeyframes();return kf.some(k=>{
      const t=String(k.transform||'');
      return /scale|rotate|matrix|translateY|translate\(\s*[^,)]+,|translate3d\(\s*[^,]+,\s*(?!0(px)?\s*,)/.test(t)||
        ['height','top','bottom','maxHeight','minHeight','marginTop','paddingTop','gridTemplateRows','inset'].some(p=>p in k)})}catch(e){return true}};
  function moving(){
    const s=new Set();
    document.getAnimations().forEach(a=>{if(a.playState==='running'&&a.effect&&a.effect.target&&vertical(a))s.add(a.effect.target)});
    return s;
  }
  const under=(e,set)=>{for(let p=e;p;p=p.parentElement)if(set.has(p))return true;return false};
  /* The scroll offsets an element sits under: the window's and every box between that scrolls. */
  function scrolled(e){let y=scrollY;for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement)
    if(p.scrollTop&&/auto|scroll|hidden/.test(cs(p).overflowY))y+=p.scrollTop;
    for(let p=e;p&&p!==document.body;p=p.parentElement)if(cs(p).position==='fixed')return y-scrollY;
    return y}
  function rootOf(o){return o.sheet?document.querySelector('#scrim .sheet'):(o.root&&document.querySelector(o.root))||document.getElementById('view')}
  /* One frame: where each tracked box is. Tracked: the header (the app bar, a
     screen's kit header and title) and every visible box down to four levels
     that starts on the first screen. Keyed by its place in the tree. */
  function snap(o){
    const root=rootOf(o); if(!root)return null;
    const H=window.visualViewport?visualViewport.height:innerHeight, mv=moving(), m={}, rr=root.getBoundingClientRect();
    const base=o.sheet?rr.top:0;
    const add=(k,e,hdr)=>{
      if(!vis(e)||under(e,mv))return;
      const r=e.getBoundingClientRect();
      if(!hdr&&(r.top>H||r.bottom<0))return;
      /* a sheet's boxes: from the sheet's top, which rises as the sheet comes in */
      const y=o.sheet?r.top-base+(root.scrollTop||0):r.top+scrolled(e);
      /* v: where it is on the screen — what the eye sees move while a field is used. bot: it rides
         the bottom edge (a bottom bar, the chat's composer and thread), which the keyboard moves on purpose. */
      m[k]={y:Math.round(y*2)/2,v:Math.round((o.sheet?y:r.top)*2)/2,h:Math.round(r.height*2)/2,s:sel(e,root.parentElement),hdr:!!hdr,
        bot:!!e.closest('.k-bar,.composer,.fdbar,#kpad,nav.tabbar,.wkbar,.thread,.numbar')};
    };
    if(!o.sheet){const ab=document.querySelector('header.appbar');if(ab&&!ab.classList.contains('hide'))add('@appbar',ab,true)}
    const walk=(e,path,d)=>{[...e.children].forEach((c,i)=>{
      if(/^(SCRIPT|STYLE|TEMPLATE|svg|path|g|use)$/i.test(c.tagName)||c.closest('svg'))return;
      const k=path+'/'+c.tagName+':'+i;
      add(k,c,c.matches('.k-head,.k-title,.k-tgroup,.k-segbar,.k-pinrow,.sfhead,.shead,h2,h3')&&d<=2);
      if(d<4)walk(c,k,d+1)})};
    walk(root,'',0);
    m['@scroll']={y:scrollY,h:0,s:'window',hdr:true,scroll:1};
    if(o.sheet){m['@sheetH']={y:0,h:Math.round(rr.height*2)/2,s:'.sheet',hdr:true};m['@sheetScroll']={y:root.scrollTop,h:0,s:'.sheet',hdr:true,scroll:1}}
    else{const sc=root.querySelector('.srchbody,.sfscroll,.thread');if(sc)m['@inner']={y:sc.scrollTop,h:0,s:sel(sc,root.parentElement),hdr:true,scroll:1}}
    return m;
  }
  /* Only the outermost box that moved: its children moving with it are the same jump. */
  function outer(out){
    const up=k=>k.slice(0,k.lastIndexOf('/'));
    return Object.values(out).filter(x=>{for(let p=up(x.k);p;p=up(p)){const q=out[p];if(q&&Math.abs(q.dy-x.dy)<=1)return false}return true});
  }
  /* A field in use, one step to the next. mode 'kb' (the keyboard came up or went down):
     the bottom layers follow the keyboard, a sheet refits above it (its own height and scroll),
     and the page may scroll by `shift` — the reveal of a field the keyboard hid — moving
     everything that scrolls with it by that amount. mode 'still' (typing, Return): nothing
     moves on the screen, a sheet keeps its height. */
  window.__stabCmp=function(a,b,mode,shift){
    const out={};
    for(const k in a){const x=a[k],y=b[k];if(!x||!y||typeof x!=='object')continue;
      if(x.scroll)continue;                                  // a scroll shows as the boxes it moves
      let dy=y.v-x.v, dh=y.h-x.h;
      if(mode==='kb'){
        if(x.bot||k==='@sheetH')continue;
        if(Math.abs(dy-shift)<=1)dy=0;
        dh=0;                                                // a box ending lower or higher is seen by what follows it
      }else if(k!=='@sheetH')dh=0;
      if(Math.abs(dy)>1||Math.abs(dh)>1)out[k]={k,s:x.s,dy,dh};
    }
    return outer(out);
  };
  /* For the field check: one frame now. */
  window.__stabSnap=function(o){const m=snap(o);if(m)m.t=performance.now();return m};
}

/* ---------- the run ---------- */
let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
const FIELD='input[type=text]:not([readonly]),input[type=number]:not([readonly]),input[type=search],input[type=email],input[type=tel],input[type=url],input:not([type]):not([readonly]),textarea:not([readonly])';

async function prepare(P){
  const pg=P.page;
  const pic=fs.readFileSync(path.join(__dirname,'fixtures','avatar-1024.jpg'));
  /* The exercise photos (free-exercise-db on jsDelivr): 300 ms late, as on a phone. */
  await pg.route(/cdn\.jsdelivr\.net/,r=>setTimeout(()=>r.fulfill({status:200,contentType:'image/jpeg',body:pic}).catch(()=>{}),300));
  await pg.addScriptTag({content:'('+STAB.toString()+')()'});
  /* The longer list of foods is asked for once, when Food first opens. On a loaded machine it arrived in the middle of a later
     search, and the row it added was read as a jump from the typing (CI, 30 Dec: foodBasics, #sstat, 95.5 px). It is in before
     anything is measured, as it is for a person who has opened Food. */
  await pg.evaluate(()=>foodMoreLoad());
  if(!await pg.evaluate(()=>FOOD_MORE.length))throw new Error('ASSUMPTION BROKEN: the longer list of foods did not load');
  await pg.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  /* iOS Safari has no scroll anchoring; Chrome does, and would hide a page that grew above the reader. */
  await pg.addStyleTag({content:'*{overflow-anchor:none!important}'});
}
async function reset(pg,lang){
  await pg.evaluate(function(lang){
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
    if(typeof padClose==='function')try{padClose()}catch(e){}
    if(SHEET)closeSheet(); document.documentElement.classList.remove('kb');
    try{ntFinish()}catch(e){}
    /* Every place starts from the seeded state: a value typed and saved on one form (a Return, a
       workout begun on Finish) must not change the next screen's layout. */
    if(!window.__ST0)window.__ST0=JSON.stringify(ST);
    ST=JSON.parse(window.__ST0);
    ST.settings.lang=lang; ST.settings.newDesign=false;
    /* A neutral place to come from: the More tab, at its top. */
    NAV=[];TAB='me';render();window.scrollTo(0,0);
  },lang);
  await pg.waitForTimeout(120);
}

/* Every text field of a screen: tap, keyboard up, type, Return, leave, keyboard down. */
async function fieldPart(P,part,found){
  let used=0;
  const pg=P.page, sh=S=>S.id.startsWith('sheet:');
  const list=part.list==='sheets'?SHEETS.concat(MORE_FIELDS.filter(sh)):SCREENS.concat(MORE_FIELDS.filter(S=>!sh(S)));
  {const [dev,w,h,kbh]=DEV[part.dev], lang=part.lang;
    await pg.setViewportSize({width:w,height:h});
    for(const S of list){
      if(SKIP.has(S.id)||(ONLY.length&&!ONLY.includes(S.id)))continue;
      const sheet=S.id.startsWith('sheet:');
      let ids=[];
      try{
        await reset(pg,lang);
        await pg.evaluate(o=>{eval(o.go);if(!o.sheet)render()},{go:S.go,sheet});
        await P.settled();
        if(sheet&&!(await pg.$('#scrim .sheet')))continue;
        const scope=sheet?'#scrim ':(S.root?S.root+' ':'#view ');
        ids=await pg.evaluate(q=>[...document.querySelectorAll(q)].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.disabled&&!e.closest('[aria-hidden="true"],.nt-ghost')})
          /* the app's own number pad (kit.js uiPadField) raises no keyboard; a chat's composer rides the keyboard by design */
          .filter(e=>!e.hasAttribute('data-pad')&&!e.closest('.composer'))
          .map((e,i)=>{if(!e.id)e.id='__stf'+i;return{id:e.id,num:e.type==='number'||/decimal|numeric/.test(e.inputMode||''),ta:e.tagName==='TEXTAREA'}}),
          scope+FIELD.split(',').join(','+scope));
      }catch(e){const k=S.id+'|broken|'+String(e.message).slice(0,60);if(!found[k])found[k]={v:0,d:dev+'/'+lang};continue}
      for(let fi=0;fi<ids.length;fi++){const F=ids[fi];
        try{
          /* Each field from the screen as freshly opened: the last one's Return may have saved or left. */
          if(fi>0){await reset(pg,lang);await pg.evaluate(o=>{eval(o.go);if(!o.sheet)render()},{go:S.go,sheet});await P.settled();
            if(F.id.startsWith('__stf'))await pg.evaluate(o=>{const q=o.scope+o.f.split(',').join(','+o.scope);const e=[...document.querySelectorAll(q)].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.disabled&&!e.closest('[aria-hidden="true"],.nt-ghost')}).filter(e=>!e.hasAttribute('data-pad')&&!e.closest('.composer'))[o.i];if(e&&!e.id)e.id=o.id},{scope:sheet?'#scrim ':(S.root?S.root+' ':'#view '),f:FIELD,i:fi,id:F.id})}
          const q='#'+F.id, o={sheet,root:S.root||null};
          if(!(await pg.$(q)))continue;
          /* A person scrolls down to the field and taps it: the page as far down as it goes with the
             field still in sight near the top — where a page that gets shorter under the keyboard shows it. */
          await pg.evaluate(q=>{const e=document.querySelector(q),r=e.getBoundingClientRect();
            const sc=e.closest('.sheet,.srchbody,.sfscroll');
            if(sc&&sc.scrollHeight>sc.clientHeight){const sr=sc.getBoundingClientRect();sc.scrollTop=Math.max(0,sc.scrollTop+r.top-sr.top-120)}
            else window.scrollTo(0,Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,scrollY+r.top-160)))},q);
          await pg.waitForTimeout(80);
          /* Where the field is: on the screen, or in a sheet from the sheet's top (a sheet stands on the keyboard and rises with it, as on iOS). */
          const fy=()=>pg.evaluate(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect(),sh=e.closest('#scrim .sheet');
            /* The screen's bottom bar stands on the keyboard and covers what is under it: the visible
               part ends at its top (iPhone SE, 20 Dec: the last set's field was typed into under Save). */
            const bar=!sh&&e.closest('#view .k-screen.has-bar, #view .obn.fs'), b=bar&&bar.querySelector('.k-bar');
            const bt=b&&!b.contains(e)?b.getBoundingClientRect().top:Infinity;
            return{t:r.top-(sh?sh.getBoundingClientRect().top:0),b:r.bottom,vv:Math.min(visualViewport.height,bt)}},q);
          const snap=()=>pg.evaluate(o=>window.__stabSnap(o),o);
          const fid=F.id.replace(/^__stf\d+$/,'(field)');
          const put=(step,what,v,d)=>{const k=S.id+'|field-'+step+'|'+fid+' '+what;if(!found[k]||found[k].v<v)found[k]={v,d:dev+'/'+lang+' '+d}};
          const cmp=async(step,a,b,mode,shift)=>{if(!a||!b)return;
            (await pg.evaluate(([a,b,m,sh])=>window.__stabCmp(a,b,m,sh),[a,b,mode,shift||0]))
              .forEach(x=>put(step,x.s,Math.abs(x.dy)+Math.abs(x.dh),'dy '+x.dy+' dh '+x.dh+(shift?' (page scrolled '+shift.toFixed(1)+')':'')))};
          const s0=await snap(), f0=await fy();
          /* The finger, then the keyboard the iOS way. */
          const c=await pg.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.left+Math.min(r.width/2,40),r.top+r.height/2]},q);
          await pg.touchscreen.tap(c[0],c[1]);
          await P.keyboard(kbh,q);
          await P.settled();
          const s1=await snap(), f1=await fy();
          if(!f1){put('focus','gone',99,'the tap redrew the field away');continue}
          /* Focus: the field stays where it was, unless the keyboard (or the bottom bar standing on it)
             hid it — then it rises just enough to be seen (iOS: the smallest scroll), and what scrolls
             with it rises as much. */
          const hidden=f0.b>f1.vv-1, need=hidden?f0.b-(f1.vv-8):0, shift=f1.t-f0.t;
          if(!hidden&&Math.abs(shift)>1)put('focus','(the field)',Math.abs(shift),'moved '+shift.toFixed(1)+' px, it was in sight');
          if(hidden&&(shift>1||-shift>need+48))put('focus','(the field)',Math.abs(shift),'moved '+shift.toFixed(1)+' px to be seen, needed '+need.toFixed(0));
          await cmp('focus',s0,s1,'kb',hidden?shift:0);
          /* Type: nothing moves — a Save that appears has its place kept, or is in the bottom bar. */
          await pg.type(q,F.num?'72.5':'Test 12',{delay:0});used++;
          await pg.waitForTimeout(150);await P.settled();
          const s2=await snap();
          await cmp('type',s1,s2,'still');
          /* Return (Go / Next / Done on the iPhone). Leaving the screen on it is an answer, not a jump. */
          const where=()=>pg.evaluate(()=>(NAV.length?NAV[NAV.length-1].screen:'')+'/'+TAB+'/'+!!SHEET+'/'+(typeof SEARCH_ID!=='undefined'?SEARCH_ID:''));
          const before=await where();
          await pg.keyboard.press('Enter');
          await pg.waitForTimeout(200);await P.settled();
          if(before!==await where()||!(await pg.$(q)))continue;
          const s3=await snap();
          await cmp('enter',s2,s3,'still');
          /* Leave the field; the keyboard goes down. A redraw owed while typing runs 400 ms after (app.js). */
          /* Leave the field; the keyboard goes down. What had scrolled into the keyboard's room may glide
             back down with it, as on iOS — but never land in one frame: read frame by frame. A redraw
             owed while typing runs 400 ms after (app.js), inside the window. */
          const f3=await fy();
          await pg.evaluate(()=>{const a=document.activeElement;if(a&&a.blur)a.blur()});
          const glide=pg.evaluate(q=>new Promise(done=>{const ys=[],t0=performance.now();
            requestAnimationFrame(function f(){const e=document.querySelector(q),sh=e&&e.closest('#scrim .sheet');
              if(e)ys.push(e.getBoundingClientRect().top-(sh?sh.getBoundingClientRect().top:0));
              if(performance.now()-t0<600)requestAnimationFrame(f);else done(ys)})}),q);
          await P.keyboard(0);
          const ys=await glide;
          await P.settled();
          const s4=await snap(), f4=await fy();
          if(f3&&f4&&ys.length){
            /* A glide passes through places between where it was and where it ends; a landing does not.
               Read by places, not by the size of a step: a loaded machine drops frames out of a glide. */
            const a=f3.t, z=f4.t, total=Math.abs(z-a), lo=Math.min(a,z)+1, hi=Math.max(a,z)-1;
            const via=new Set(ys.filter(y=>y>lo&&y<hi).map(y=>Math.round(y))).size;
            /* ...and it ends softly: the last move into the end is not most of the way. */
            const moves=ys.concat([z]).filter((y,i,l)=>i===0||Math.abs(y-l[i-1])>0.5);
            const last=moves.length>1?Math.abs(moves[moves.length-1]-moves[moves.length-2]):total;
            if(total>8&&(via<2||last>0.5*total))put('blur','(the field)',total,'moved '+(z-a).toFixed(1)+' px as the keyboard went down, '+(via<2?'in one frame':last.toFixed(1)+' of it in the last frame'));
          }
          await cmp('blur',s3,s4,'kb',f3&&f4?f4.t-f3.t:0);
        }catch(e){const k=S.id+'|broken|'+F.id+' '+String(e.message).split('\n')[0].slice(0,50);if(!found[k])found[k]={v:0,d:dev+'/'+lang}}
        await P.keyboard(0).catch(()=>{});
      }
    }
  }
  return used;
}

async function main(name){
  const part=PARTS[name];
  /* Each file keeps its own lines: the same place can jump on one phone and not the other. */
  const own=k=>k.split('|')[3]===name;
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo',serviceWorkers:'block'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  await prepare(P);
  const raw={}, used=await fieldPart(P,part,raw);
  const found={};Object.keys(raw).forEach(k=>{found[k+'|'+name]=raw[k]});
  const keys=Object.keys(found).sort();
  if(REPORT){let cur='';keys.forEach(k=>{const [s,c,sl]=k.split('|');if(s!==cur){cur=s;console.log('\n## '+s)}console.log('  '+c.padEnd(12)+sl+'   ('+found[k].d+')')});console.log('\ntotal',keys.length)}
  const all=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[];
  const others=all.filter(k=>!own(k)), base=all.filter(own);
  if(REBASE){fs.writeFileSync(BASE,JSON.stringify(others.concat(keys.filter(k=>k.split('|')[1]!=='broken')).sort(),null,1)+'\n');console.log('baseline written: '+keys.length)}
  const fresh=REBASE?[]:keys.filter(k=>base.indexOf(k)<0&&k.split('|')[1]!=='broken');
  let gone=REBASE||ONLY.length?[]:base.filter(k=>keys.indexOf(k)<0);
  if(PRUNE&&gone.length){fs.writeFileSync(BASE,JSON.stringify(others.concat(base.filter(k=>keys.indexOf(k)>=0)).sort(),null,1)+'\n');console.log('pruned '+gone.length);gone=[]}
  await t('nothing jumps that is not already on the list ('+name+')',async()=>{
    if(fresh.length)throw new Error(fresh.length+' new:\n    '+fresh.map(k=>k+'  ('+found[k].d+')').join('\n    '));
  });
  await t('the list holds only jumps that still happen ('+name+'; take fixed ones out with --prune)',async()=>{
    if(gone.length)throw new Error(gone.length+' fixed but still listed:\n    '+gone.join('\n    '));
  });
  /* A selector that finds nothing would pass everything: the fields are counted. */
  await t('the fields were found and used ('+name+': '+used+')',async()=>{
    if(used<(ONLY.length?1:12))throw new Error('only '+used+' fields typed into');
  });
  await t('every place opened without breaking ('+name+')',async()=>{
    const b=keys.filter(k=>k.split('|')[1]==='broken');if(b.length)throw new Error(b.map(k=>k+' ('+found[k].d+')').join('; '));
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
module.exports={main};
if(require.main===module)main('screens');
