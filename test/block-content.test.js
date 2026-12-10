/* "Nothing a block says goes missing" — T19 of the redesign
   (docs/redesign/tasks.md). test/block-moved.test.js holds a moved block to
   the same look; this holds it to the same CONTENT, which a redesign of a
   block (Ivan's yes needed) or an improvement may rearrange but must keep:
   every number and every piece of text the block shows today is still in it
   afterwards — on screen, or behind a tap that unfolds it.

   Before any change each block of block-moved's MOVED table was read on the
   same fixture (the demo lifter from the real Hevy export, Garmin nights, a
   cycle, a run and a swim, the frozen afternoon of 7 Dec), in Ukrainian and in
   English, and every piece of text in it was kept
   (test/fixtures/blocks/<id>/content-<lang>.json):

     each text node of the block, whitespace squashed — a number with its unit,
       a label, a sentence;
     each name the block gives a control or a picture (aria-label, title, alt)
       — that is text too, for VoiceOver.

   Every run draws the block where MOVED says it lives now and fails for each
   piece that is in no part of it: neither in its text (hidden parts count:
   a collapsed row's content is still the block's) nor in its names.

     node test/block-content.test.js              compare (the test)
     node test/block-content.test.js --capture    read blocks that have no
                                                  reference yet (never overwrites)
     node test/block-content.test.js --recapture  overwrite — only with Ivan's yes */
const fs=require('fs'),path=require('path');
const {MOVED,bootBlocks,drawBlock}=require('./block-moved.test.js');
const {must}=require('./probe.js');
const DIR=path.join(__dirname,'fixtures','blocks');
const CAPTURE=process.argv.includes('--capture'), RECAPTURE=process.argv.includes('--recapture');

/* Runs in the page on the block's elements: its pieces of text, and the haystack they are looked for in. */
function PIECES(nodes){
  const squash=function(s){return String(s||'').replace(/\s+/g,' ').trim()};
  const out=[], hay=[];
  nodes.forEach(function(n){
    const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);
    let x;while((x=w.nextNode())){
      const p=x.parentElement;if(p&&/^(SCRIPT|STYLE)$/.test(p.tagName))continue;
      const s=squash(x.nodeValue);if(s)out.push(s);
    }
    [n].concat([...n.querySelectorAll('*')]).forEach(function(e){
      ['aria-label','title','alt'].forEach(function(a){const v=squash(e.getAttribute(a));if(v){out.push(v);hay.push(v)}});
    });
    hay.push(squash(n.textContent));
  });
  return {pieces:[...new Set(out)],hay:hay.join(' \u0001 ')};
}

/* The judgement: which kept pieces are in no part of the block now. */
function missing(kept,hay){return kept.filter(function(p){return hay.indexOf(p)<0})}

let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

(async function(){
  await t('the judge: a sentence taken out is missing; one moved behind a fold is not',async function(){
    const kept=['84.1 kg','Time to measure','−0.4 kg a week'];
    if(missing(kept,'Time to measure 84.1 kg −0.4 kg a week').length)throw new Error('a block with everything was faulted');
    if(missing(kept,'Time to measure 84.1 kg').join()!=='−0.4 kg a week')throw new Error('a sentence taken out was not caught');
    if(missing(['84.1 kg'],'84.2 kg').length!==1)throw new Error('a changed number passed');
  });
  const P=await bootBlocks();
  if(!P){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(1)}
  const pg=P.page;
  await pg.addScriptTag({content:'window.__PIECES='+PIECES.toString()});
  const capturing=CAPTURE||RECAPTURE, problems=[], empty=[], absent=[];
  let wrote=0, checked=0;
  await pg.setViewportSize({width:390,height:664});
  for(const lang of ['uk','en']){
    for(const r of MOVED){
      const drawn=await drawBlock(pg,r,{lang,theme:'dark',where:capturing?r.from:(r.to||r.from)});
      if(!drawn||drawn.empty){empty.push(r.id+' '+lang);continue}
      const got=await pg.evaluate(function(){return window.__PIECES(window.__BLOCK)});
      const f=path.join(DIR,r.id,'content-'+lang+'.json');
      if(capturing){
        if(fs.existsSync(f)&&!RECAPTURE)continue;
        fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(got.pieces,null,1)+'\n');wrote++;continue;
      }
      if(!fs.existsSync(f)){absent.push(r.id+' '+lang);continue}
      const kept=JSON.parse(fs.readFileSync(f,'utf8'));
      const m=missing(kept,got.hay);
      if(m.length)problems.push(r.id+' '+lang+': '+m.slice(0,4).map(function(x){return '"'+x.slice(0,60)+'"'}).join(', ')+(m.length>4?' and '+(m.length-4)+' more':''));
      checked++;
    }
  }
  if(capturing)console.log('wrote '+wrote+' references');
  await t('every block is drawn on the fixture',async function(){
    if(empty.length)throw new Error(empty.join(', '));
  });
  if(!capturing){
    await t('every block has its content read before the change',async function(){
      if(absent.length)throw new Error(absent.join(', ')+' (node test/block-content.test.js --capture)');
    });
    await t('every number and piece of text a block showed is still in it',async function(){
      if(problems.length)throw new Error(problems.length+':\n    '+problems.join('\n    '));
      must(checked===MOVED.length*2,'checked '+checked+' blocks, expected '+MOVED.length*2);
    });
  }
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
