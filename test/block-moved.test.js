/* "A block after its move is the same block" — T03 of the redesign
   (docs/redesign/tasks.md), the guarantee behind Ivan's rule in CLAUDE.md:
   the look of a designed block, card or chart does not change without his yes.

   The redesign moves blocks between tabs (Body into Health, Recovery out of
   Activities, the profile chart into Analytics …). A block moves by calling
   the SAME function in the SAME wrapper — and the commonest way that goes
   wrong is quiet: the new parent's styles, or a wrapper left behind
   (`.bodyscr`), shift a margin, and the card looks almost the same.

   So every block in MOVED was photographed BEFORE any move, on today's main,
   in its old place: on iPhone SE / 13 / Pro Max, dark and light, Ukrainian
   and English. Three things are kept per combination
   (test/fixtures/blocks/<id>/):

     markup     the block's own HTML as drawn (whitespace squashed)
     geometry   every element's box relative to the block's top-left, the
                first element's margins, and the chain of wrapper classes
                from the block up to the screen
     image      a picture of the block, compared pixel by pixel in the page

   Every run draws each block where MOVED says it now lives (`to`, or `from`
   while it has not moved yet) and compares all three. A row's `to` is filled
   in by whoever moves the block; nothing else in the table changes.

   The state: the demo lifter (built from Ivan's real, de-identified Hevy
   export) with eight nights of Garmin wellness rows run through the real
   importer (`garminDays`, test/fixtures/garmin-format — synthetic numbers in
   Garmin's own field names; the real archive replaces them once shared), a
   cycle, a run and a swim, and a fixed afternoon so dates and "this week" do not drift.

     node test/block-moved.test.js              compare (the test)
     node test/block-moved.test.js --capture    photograph blocks that have
                                                no reference yet — refuses to
                                                overwrite one
     node test/block-moved.test.js --recapture  overwrite (only with Ivan's
                                                yes: it is a change of look) */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
const DIR=path.join(__dirname,'fixtures','blocks');
const CAPTURE=process.argv.includes('--capture'), RECAPTURE=process.argv.includes('--recapture');
const ONLY=(process.argv.find(a=>a.startsWith('--only='))||'').slice(7);

const CLOCK='2026-12-07T14:00:00+01:00';
const DEVICES=[['se',375,667],['13',390,664],['max',430,739]];
const THEMES=['dark','light'], LANGS=['uk','en'];
/* A pixel counts as different past this much on any channel; a block fails
   when more than this share of its pixels differ (anti-aliasing of the same
   text by the same browser does not move; a 1 px shift moves thousands). */
const PX_DELTA=40, PX_SHARE=0.002;

/* Where each screen is opened: the tab it is reached from, then the screen.
   The tab is named every time, never left over from the block drawn before:
   html[data-area] follows TAB (tabsArea, ui/tabs.js) and sets --hi, the hue of
   a block's line, so a block drawn after More's took More's hue and the same
   block drawn first took the boot tab's (Body weight on iPhone SE, 14 Dec).
   The Strategy screen is reached from Food's phase card (screen-food.js). */
const AT={
  strategy:"TAB='food';NAV=[{screen:'strategy'}]",
  me:"NAV=[];TAB='me'",
  /* the one design's tabs (15 Dec): Health, Sport in its Gym mode, Analytics */
  health:"NAV=[];TAB='health'",
  sport:"NAV=[];TAB='train';viewSet('sport.scope','gym')",
  all:"NAV=[];TAB='prog';viewSet('stats.scope','all')",
};
/* id      the block
   fn      the function that draws it (or sel: a selector, for a block with no function of its own)
   from    where it is drawn today
   to      where it is drawn after its move — null until it moves
   args    what its place passes the function, when it passes anything */
const MOVED=[
  /* first: its words fade in on the first drawing of Health after a launch (class cyin), and others here draw Health too */
  {id:'cycleCard',       fn:'cycleCard',       from:AT.health,   to:null},
  /* 23 Dec: `body` opens Health at Weight, there is no second Body screen (Ivan: «Дублікатів також»); its six blocks are
     photographed on Health, the one page that draws them. */
  {id:'bodyWeight',      fn:'bodyWeight',      from:AT.health,   to:null},
  {id:'bodyTape',        fn:'bodyTape',        from:AT.health,   to:null},
  {id:'bodyFat',         fn:'bodyFat',         from:AT.health,   to:null},
  {id:'bodyPhotos',      fn:'bodyPhotos',      from:AT.health,   to:null},
  {id:'bodyRemind',      fn:'bodyRemind',      from:AT.health,   to:null},
  {id:'bdue',            sel:'.bdue',          from:AT.health,   to:null},
  /* 23 Dec: Activities no longer repeats these three (Ivan: «Дублікатів також»); each is photographed on the one
     screen that draws it — Recovery on Health, this week and triathlon on Analytics · Overall. */
  {id:'recoverySection', fn:'recoverySection', from:AT.health,   to:null},
  /* 15 Dec: the classic design is gone (Ivan: «старого дизайну не повинно бути взагалі ні в кого»), and with it
     the old places of these two. Each lives where the one design has drawn it for everyone since 14 Dec —
     the cycle row in Health, the history strip in Sport (ia.md 3.1) — and was photographed again THERE, so a
     later change of its look is caught as before. (The twelve-week chart was the third; it went on 23 Dec as a
     second copy of Trend: test/dup-gym-weeks.test.js.) */
  {id:'historyStrip',    fn:'historyStrip',    from:AT.sport,    to:null},
  {id:'actWeekCard',     fn:'actWeekCard',     from:AT.all,      to:null},
  {id:'triCard',         fn:'triCard',         from:AT.all,      to:null},
];

/* The state every block is drawn on. Runs in the page after the lifter is seeded. */
const STATE=function(a){
  ST.daily=garminDays(a.garmin);
  /* measuring every week on Sundays with the last check-in weeks back: the "time to measure" card is up */
  ST.settings.msEvery=1;ST.settings.msDay=0;ST.settings.msRemind=true;
  /* a cycle: two first days a normal length apart */
  PRIV.cycle={has:true,asked:'2026-11-01'};PRIV.periods=['2026-10-14','2026-11-11'];
  /* a run and a swim in the last 90 days, entered as the Activities screen's own form
     enters them (no archive of activities is in the repo yet — it replaces these) */
  ST.activities=[{id:'bm-run',type:'run',date:'2026-11-30',dur:30,dist:5.2,source:'manual'},
    {id:'bm-swim',type:'swim',date:'2026-11-25',dur:25,dist:1.1,source:'manual'}];
};

/* Runs in the page: find the block and read it. Returns null when it is not there. */
function READ(o){
  try{document.getAnimations().forEach(function(a){try{a.finish()}catch(e){}})}catch(e){}
  const root=document.getElementById('view');
  const squash=function(s){return String(s||'').replace(/\s+/g,' ').trim()};
  let nodes=null;
  if(o.sel){const e=root.querySelector(o.sel);if(e)nodes=[e]}
  else{
    /* The function's own output, translated as render() translates it, gives
       the run of elements to look for: same tags, same classes, same text. */
    const tpl=document.createElement('template');tpl.innerHTML=tr(window[o.fn].apply(null,o.args||[]));
    /* A row pinned into the app bar (uiPin, kit.js — the diary's strip of days) is not in the page: segDock moves it
       into the bar after the draw, so it is not part of the run to find. */
    const want=[...tpl.content.children].filter(function(e){return !e.matches('.k-pinrow')});
    if(!want.length)return {empty:true};
    const sig=function(e){return e.tagName+'.'+e.className+'|'+squash(e.textContent)};
    const ws=want.map(sig);
    const cands=[...root.querySelectorAll('*')].filter(function(e){return sig(e)===ws[0]});
    for(const c of cands){
      const run=[c];let x=c;
      for(let i=1;i<ws.length;i++){x=x&&x.nextElementSibling;if(!x||sig(x)!==ws[i])break;run.push(x)}
      if(run.length===ws.length){nodes=run;break}
    }
  }
  if(!nodes)return null;
  window.__BLOCK=nodes;                       // for test/block-content.test.js, which reads the same block
  const box=function(e){return e.getBoundingClientRect()};
  const r0=box(nodes[0]);
  let L=Infinity,T=Infinity,R=-Infinity,B=-Infinity;
  nodes.forEach(function(n){const r=box(n);L=Math.min(L,r.left);T=Math.min(T,r.top);R=Math.max(R,r.right);B=Math.max(B,r.bottom)});
  const q=function(v){return Math.round(v*2)/2};
  const geo=[];
  nodes.forEach(function(n){[n].concat([...n.querySelectorAll('*')]).forEach(function(e){
    const r=box(e);geo.push([e.tagName.toLowerCase(),q(r.left-r0.left),q(r.top-r0.top),q(r.width),q(r.height)].join(' '))})});
  const cs=getComputedStyle(nodes[0]);
  const chain=[];for(let p=nodes[0].parentElement;p&&p!==root;p=p.parentElement)chain.push(p.tagName.toLowerCase()+(p.className&&typeof p.className==='string'?'.'+p.className.trim().split(/\s+/).sort().join('.'):''));
  return {
    html:nodes.map(function(n){return squash(n.outerHTML)}).join('\n'),
    geo:{margin:[cs.marginTop,cs.marginRight,cs.marginBottom,cs.marginLeft].join(' '),chain:chain,boxes:geo},
    clip:{x:Math.floor(L+scrollX),y:Math.floor(T+scrollY),width:Math.ceil(R-L),height:Math.ceil(B-T)}
  };
}

/* Runs in the page: how many pixels of two pictures of the same size differ. */
function DIFF(o){
  const load=function(src){return new Promise(function(ok,no){const i=new Image();i.onload=function(){ok(i)};i.onerror=no;i.src=src})};
  return Promise.all([load(o.a),load(o.b)]).then(function(im){
    if(im[0].width!==im[1].width||im[0].height!==im[1].height)return {size:im[0].width+'x'+im[0].height+' vs '+im[1].width+'x'+im[1].height};
    const w=im[0].width,h=im[0].height,px=[];
    im.forEach(function(i){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(i,0,0);px.push(x.getImageData(0,0,w,h).data)});
    let bad=0;for(let k=0;k<px[0].length;k+=4){
      if(Math.abs(px[0][k]-px[1][k])>o.d||Math.abs(px[0][k+1]-px[1][k+1])>o.d||Math.abs(px[0][k+2]-px[1][k+2])>o.d)bad++}
    return {bad:bad,total:w*h};
  });
}

/* The judgement on what was read, kept apart so it can be checked on its own. */
function compare(ref,now){
  const out=[];
  if(ref.html!==now.html){let i=0;while(i<ref.html.length&&ref.html[i]===now.html[i])i++;
    out.push('markup changed at "'+ref.html.slice(Math.max(0,i-40),i+40)+'" -> "'+now.html.slice(Math.max(0,i-40),i+40)+'"')}
  if(ref.geo.margin!==now.geo.margin)out.push('margins '+ref.geo.margin+' -> '+now.geo.margin);
  if(ref.geo.chain.join(' < ')!==now.geo.chain.join(' < '))out.push('wrappers "'+ref.geo.chain.join(' < ')+'" -> "'+now.geo.chain.join(' < ')+'"');
  const a=ref.geo.boxes,b=now.geo.boxes;
  if(a.length!==b.length)out.push('elements '+a.length+' -> '+b.length);
  else{const i=a.findIndex(function(x,k){return x!==b[k]});if(i>=0)out.push('box '+i+': '+a[i]+' -> '+b[i])}
  return out;
}

let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

/* The page every block test draws on: the lifter seeded with a fixed random
   sequence, the state above, the reader in the page, the fixed bars hidden.
   Shared with test/block-content.test.js. */
async function bootBlocks(){
  const garmin=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','garmin-format','week-bad-night.json'),'utf8'));
  /* The lifter's weigh-ins are drawn with Math.random (fixture-lifter.js), so
     the seed is run here with a fixed sequence: the same 84.1 every time. */
  const P=await boot({lang:'uk',seed:'none',clock:CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P)return null;
  const pg=P.page;
  await pg.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});
  /* The lifter is signed in, and this Chrome has no notifications: the reminder block would add its line about turning them on.
     The references were taken without it; here they are on, so the block has nothing to add. */
  await pg.evaluate(function(){Object.defineProperty(Notification,'permission',{configurable:true,get:function(){return'granted'}});ST.settings.push=true});
  const seeded=await pg.evaluate(function(){
    let x=20261207;Math.random=function(){x=(x*1103515245+12345)%2147483648;return x/2147483648};
    seedDemo();save();return ST.sessions.length});
  must(seeded>0,'the lifter fixture seeded no sessions');
  await pg.addScriptTag({content:'window.__READ='+READ.toString()+';window.__DIFF='+DIFF.toString()});
  await pg.evaluate('('+STATE.toString()+')('+JSON.stringify({garmin})+')');
  /* the fixed bars would sit over a full-page picture of the block */
  await pg.addStyleTag({content:'nav.tabbar,.appbar,#wbar,.wbar{visibility:hidden!important}'});
  return P;
}
/* Draw one block where `o.where` says, in o.lang and o.theme, and read it
   (window.__READ). Returns what READ returns; window.__BLOCK holds its elements. */
async function drawBlock(pg,r,o){
  await pg.evaluate(function(a){
    if(SHEET)closeSheet();
    ST.settings.lang=a.lang;ST.settings.theme=a.theme;applyTheme();
    eval(a.go);render();window.scrollTo(0,0);
  },{lang:o.lang,theme:o.theme,go:o.where});
  await pg.waitForTimeout(220);
  return pg.evaluate(function(x){return window.__READ(x)},{fn:r.fn||null,sel:r.sel||null,args:r.args||null});
}

async function main(){
  await t('the judge: a moved margin, a lost wrapper or a shifted box is a difference',async function(){
    const ref={html:'<div class="card">x</div>',geo:{margin:'0px 0px 16px 0px',chain:['div.bodyscr','div.scr'],boxes:['div 0 0 343 100','b 16 16 40 20']}};
    const same=JSON.parse(JSON.stringify(ref));
    if(compare(ref,same).length)throw new Error('the same block was called different');
    const pad=JSON.parse(JSON.stringify(ref));pad.geo.boxes[1]='b 17 16 40 20';
    if(!compare(ref,pad).length)throw new Error('a 1 px shift inside the block passed');
    const wrap=JSON.parse(JSON.stringify(ref));wrap.geo.chain=['div.scr'];
    if(!compare(ref,wrap).length)throw new Error('a lost wrapper passed');
    const mar=JSON.parse(JSON.stringify(ref));mar.geo.margin='12px 0px 16px 0px';
    if(!compare(ref,mar).length)throw new Error('a changed margin passed');
  });
  const P=await bootBlocks();
  if(!P){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(1)}
  const pg=P.page;
  const rows=MOVED.filter(function(r){return !ONLY||ONLY.split(',').indexOf(r.id)>=0});
  const problems={}, missing=[], empty=[];
  let wrote=0, compared=0;
  for(const [dev,w,h] of DEVICES){
    await pg.setViewportSize({width:w,height:h});
    for(const theme of THEMES){
      await pg.emulateMedia({colorScheme:theme});
      for(const lang of LANGS){
        const combo=dev+'-'+theme+'-'+lang;
        for(const r of rows){
          const capturing=CAPTURE||RECAPTURE;
          const where=capturing?r.from:(r.to||r.from);
          const got=await drawBlock(pg,r,{lang,theme,where});
          if(!got||got.empty){empty.push(r.id+' '+combo+(got?' (draws nothing)':' (not found on its screen)'));continue}
          const d=path.join(DIR,r.id), fj=path.join(d,combo+'.json'), fp=path.join(d,combo+'.png');
          const png=await pg.screenshot({clip:got.clip,fullPage:true});
          if(capturing){
            if(fs.existsSync(fj)&&!RECAPTURE)continue;
            fs.mkdirSync(d,{recursive:true});
            fs.writeFileSync(fj,JSON.stringify({html:got.html,geo:got.geo},null,1)+'\n');fs.writeFileSync(fp,png);wrote++;continue;
          }
          if(!fs.existsSync(fj)||!fs.existsSync(fp)){missing.push(r.id+' '+combo);continue}
          const ref=JSON.parse(fs.readFileSync(fj,'utf8'));
          const diff=compare(ref,got);
          const judge=function(b){return pg.evaluate(function(o){return window.__DIFF(o)},
            {a:'data:image/png;base64,'+fs.readFileSync(fp).toString('base64'),b:'data:image/png;base64,'+b.toString('base64'),d:PX_DELTA})};
          let px=await judge(png);
          /* Where the page puts the block, to a fraction of a pixel, is not its look: at 2101.25 px its letters round up,
             at 1973.63 px down, all by one pixel (22 Dec: the card above History became taller). So a picture that differs
             is taken again with the page moved by an eighth of a pixel at a time. A change inside the
             block differs in every one. */
          for(const q of [1,2,3,4,5,6,7].map(function(n){return n/8})){
            if(px.size||px.bad/px.total<=PX_SHARE)break;
            const c=await pg.evaluate(function(a){const v=document.getElementById('view');v.style.marginTop=a.q+'px';
              const g=window.__READ(a.r);return g&&g.clip},{q,r:{fn:r.fn||null,sel:r.sel||null,args:r.args||null}});
            const p2=c&&await judge(await pg.screenshot({clip:c,fullPage:true}));
            await pg.evaluate(function(){document.getElementById('view').style.marginTop=''});
            if(p2&&!p2.size)px=p2.bad<px.bad?p2:px;
          }
          if(px.size)diff.push('picture '+px.size);
          else if(px.bad/px.total>PX_SHARE)diff.push('picture: '+px.bad+' of '+px.total+' pixels differ');
          if(diff.length)(problems[r.id]=problems[r.id]||[]).push(combo+': '+diff.join('; '));
          compared++;
        }
      }
    }
  }
  if(CAPTURE||RECAPTURE)console.log('wrote '+wrote+' references');
  await t('every block in MOVED is drawn on the fixture, in every combination',async function(){
    if(empty.length)throw new Error(empty.length+':\n    '+empty.join('\n    '));
  });
  if(!(CAPTURE||RECAPTURE)){
    await t('every block has its reference from before the move',async function(){
      if(missing.length)throw new Error(missing.length+' missing (node test/block-moved.test.js --capture):\n    '+missing.slice(0,12).join('\n    '));
    });
    await t('every block is the same block in its place: markup, boxes and picture',async function(){
      const ids=Object.keys(problems);
      if(ids.length)throw new Error(ids.map(function(i){return i+' ('+problems[i].length+'):\n      '+problems[i].slice(0,3).join('\n      ')}).join('\n    '));
      must(compared>=rows.length*12-empty.length,'compared '+compared+' block pictures, expected '+rows.length*12);
    });
  }
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
if(require.main===module)main();
module.exports={compare,MOVED,bootBlocks,drawBlock,READ,STATE,CLOCK};
