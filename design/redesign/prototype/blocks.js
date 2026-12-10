/* Self-check for T00: every designed block the redesign only MOVES looks exactly as it does in the live app.
   One boot per language: each block is photographed where the app draws it today, then the overlay is
   injected and the same block is photographed in its new place; the two pictures are compared pixel by pixel
   (python3 + PIL, blocks-cmp.py). Fixed layers (tab bar, island) are hidden in both, so only the block counts.
   node blocks.js -> out2/blocks/<lang>-<theme>-<block>-{live,new}.png and out2/blocks.json */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {boot}=require(path.join(__dirname,'..','..','..','test','probe.js'));
const SEED=require('./seed.js');
/* [block, how to find it, live place, new place]. A function name is wrapped (display:contents) so its whole
   output is measured; a selector is used where the overlay moves the node itself. */
const B=[
  ['recovery-day',{sel:'.card.rec'},{nav:'acts'},{tab:'health'}],
  ['patterns',{fn:'recPatternsHtml'},{nav:'acts'},{nav:'pRecPat'}],
  ['how-to-improve',{fn:'recImproveHtml'},{nav:'acts'},{nav:'pRecHow'}],
  ['weight',{fn:'bodyWeight'},{nav:'body'},{tab:'health'}],
  ['measures',{fn:'bodyTape'},{nav:'body'},{tab:'health'}],
  ['bodyfat',{fn:'bodyFat'},{nav:'body'},{tab:'health'}],
  ['photos',{fn:'bodyPhotos'},{nav:'body'},{tab:'health'}],
  ['reminders',{fn:'bodyRemind'},{nav:'body'},{tab:'health'}],
  ['gym-screen',{fn:'viewTrain',hide:'[data-moved]'},{tab:'train'},{tab:'train',ps:{sport:'gym'}}],
  ['food-diary',{fn:'viewFood'},{tab:'food'},{tab:'food',ps:{food:'log'}}],
  ['food-strategy',{fn:'viewStrategy'},{nav:'strategy'},{tab:'food',ps:{food:'strategy'}}],
  ['history-strip',{sel:'#hstrip'},{tab:'me'},{tab:'train',ps:{sport:'gym'}}],
  ['chart-12-weeks',{sel:'.mechart',note:'R3: the Weight mode and its button are removed (Ivan, 10 Dec); the three left share the row'},{tab:'me'},{tab:'prog',ps:{stats:'gym'}}]];
const out=path.join(__dirname,'out2','blocks');fs.mkdirSync(out,{recursive:true});
const HIDE='nav.tabbar,#island,.island,.k-bar,#toast{visibility:hidden!important}*,*::before,*::after{transition:none!important;animation:none!important}';
async function snap(pg,b,place,file){
  await pg.evaluate(function(a){
    NAV=a.p.nav?[{screen:a.p.nav,params:{}}]:[];TAB=a.p.tab||'train';
    if(window.PS)window.PS=Object.assign({sport:'gym',food:'log',stats:'all'},a.p.ps||{});
    render();if(window.pAfter)try{pAfter()}catch(e){}window.scrollTo(0,0);
    /* the push / pop entrance puts the screen on its own compositing layer, which rasterises text differently: off for the picture */
    const m=document.querySelector('main.nav');if(m)m.classList.remove('push','pop');
  },{p:place});
  await pg.waitForTimeout(250);
  const r=await pg.evaluate(function(f){
    document.querySelectorAll('[data-hid]').forEach(e=>{e.style.display='';e.removeAttribute('data-hid')});
    if(f.hide)document.querySelectorAll(f.hide).forEach(e=>{e.style.display='none';e.setAttribute('data-hid','1')});
    let els=[];
    if(f.sel)els=[document.querySelector(f.sel)].filter(Boolean);
    else{const w=document.querySelector('[data-blk="'+f.fn+'"]');if(w)els=[...w.children]}
    if(!els.length)return null;
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;els.forEach(e=>{const q=e.getBoundingClientRect();if(!q.width&&!q.height)return;x0=Math.min(x0,q.left);y0=Math.min(y0,q.top+scrollY);x1=Math.max(x1,q.right);y1=Math.max(y1,q.bottom+scrollY)});
    return{x:Math.floor(x0),y:Math.floor(y0),w:Math.ceil(x1-Math.floor(x0)),h:Math.ceil(y1-Math.floor(y0))};
  },b);
  if(!r||!r.w||!r.h)return null;
  await pg.screenshot({path:file,fullPage:true,clip:{x:r.x,y:r.y,width:r.w,height:r.h}});
  /* the verdict is the fingerprint, not the pixels (a block at another fractional position rasterises a hair
     differently): every element of the block — tag, class, own text, its box relative to the block rounded to
     1 px, and the styles that make its look */
  r.fp=await pg.evaluate(function(f){
    let roots=[];
    if(f.sel)roots=[document.querySelector(f.sel)].filter(Boolean);else{const w=document.querySelector('[data-blk="'+f.fn+'"]');if(w)roots=[...w.children]}
    roots=roots.filter(e=>!e.classList.contains('sectitle')||roots.length===1);/* a leading section title sits under a screen title on its own screen */
    if(!roots.length)return[];
    const o=roots[0].getBoundingClientRect(),K=['color','backgroundColor','fontFamily','fontSize','fontWeight','lineHeight','borderRadius','opacity','borderTopColor','paddingLeft','paddingTop'];
    const out=[];
    roots.forEach(root=>{[root,...root.querySelectorAll('*')].forEach(e=>{const q=e.getBoundingClientRect(),c=getComputedStyle(e);if(c.display==='none'||!e.getClientRects().length)return;
      const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();
      out.push([e.tagName,String(e.className&&e.className.baseVal!=null?e.className.baseVal:e.className),own,Math.round(q.left-o.left),Math.round(q.top-o.top),Math.round(q.width),Math.round(q.height)].concat(K.map(k=>c[k])).join('|'))})});
    return out;
  },b);
  return r;
}
(async()=>{
  const res=[];
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',state:SEED,clock:'2026-12-11T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
    const pg=P.page;
    await pg.addStyleTag({content:HIDE});
    /* the same wrapper in both runs: a box-less <div> around the function's output */
    await pg.evaluate(function(names){names.forEach(n=>{const f=window[n];if(typeof f!=='function')return;window[n]=function(){return'<div data-blk="'+n+'" style="display:contents">'+f.apply(this,arguments)+'</div>'}})},B.filter(b=>b[1].fn).map(b=>b[1].fn));
    const shots={};
    /* every place drawn once and the fonts settled, so the first picture is not taken with a fallback face */
    for(const b of B)for(const pl of [b[2]]){await pg.evaluate(function(p){NAV=p.nav?[{screen:p.nav,params:{}}]:[];TAB=p.tab||'train';render()},pl)}
    await pg.evaluate(async()=>{await Promise.all([...document.fonts].map(f=>f.load().catch(()=>0)));await document.fonts.ready});await pg.waitForTimeout(800);
    for(const theme of ['dark','light']){
      await pg.evaluate(t=>{ST.settings.theme=t;applyTheme()},theme);
      for(const b of B){const f=path.join(out,lang+'-'+theme+'-'+b[0]+'-live.png');{const r=await snap(pg,b[1],b[2],f);shots[lang+theme+b[0]]={live:r&&f,liveFp:r&&r.fp}}}
    }
    await pg.addScriptTag({path:path.join(__dirname,'inject.js')});
    await pg.addScriptTag({path:path.join(__dirname,'improve.js')});
    await pg.addStyleTag({content:fs.readFileSync(path.join(__dirname,'proto.css'),'utf8')+HIDE});
    for(const theme of ['dark','light']){
      await pg.evaluate(t=>{ST.settings.theme=t;applyTheme()},theme);
      if(theme==='dark'){for(const b of B){await pg.evaluate(function(p){NAV=p.nav?[{screen:p.nav,params:{}}]:[];TAB=p.tab||'train';render()},b[3])}await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(500)}
      for(const b of B){const f=path.join(out,lang+'-'+theme+'-'+b[0]+'-new.png');const s=shots[lang+theme+b[0]];{const r=await snap(pg,b[1],b[3],f);s.neu=r&&f;s.neuFp=r&&r.fp}
        const row={block:b[0],lang,theme,live:!!s.live,neu:!!s.neu,note:b[1].note||''};
        if(s.live&&s.neu){const A=s.liveFp,Bf=s.neuFp,n=Math.max(A.length,Bf.length),diff=[];for(let i=0;i<n;i++)if(A[i]!==Bf[i])diff.push([A[i]||'(none)',Bf[i]||'(none)']);
          row.elements=A.length;row.same=diff.length===0;row.changed=diff.length;row.first=diff.slice(0,3);
          Object.assign(row,{pixels:JSON.parse(execFileSync('python3',['-I',path.join(__dirname,'blocks-cmp.py'),s.live,s.neu]).toString())})}
        res.push(row);
        console.log((row.same?'SAME ':'DIFF ')+lang+'/'+theme+' '+b[0].padEnd(16)+(row.live&&row.neu?row.elements+' elements, differing '+row.changed+(row.first&&row.first[0]?'  e.g. '+row.first[0][0].slice(0,90)+' → '+row.first[0][1].slice(0,90):''):'missing: '+(!row.live?'live ':'')+(!row.neu?'new':'')));
      }
    }
    console.log(lang+' page errors:',P.errors.slice(0,3));
    await P.close();
  }
  fs.writeFileSync(path.join(__dirname,'out2','blocks.json'),JSON.stringify(res,null,1));
  console.log('\n'+res.filter(r=>r.same).length+' of '+res.length+' blocks identical');
})().catch(e=>{console.error(e);process.exit(1)});
