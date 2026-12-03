/* How the barcode reader is CONFIGURED, as opposed to whether it decodes.
   scan.test.js draws a real EAN-13 and reads it back, and needs Chromium to
   do it. These are file checks: they run anywhere, and they guard the two
   things that were quietly wrong rather than broken. */
const fs=require('fs'),path=require('path');
const UI=fs.readFileSync(path.join(__dirname,'..','public','js','ui','screen-food.js'),'utf8');
const LIB=path.join(__dirname,'..','public','js','vendor','zxing-0.21.3.min.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

t('the reader is told to try harder, because people do not hold tins square',()=>{
  /* Without TRY_HARDER the ZXing reader takes one pass down the middle of
     the frame and gives up. With it, it rotates the image and scans more
     lines. The vendored build supported the hint all along; the code simply
     never set it, which on screen looked like a scanner bad at its job. */
  ok(fs.readFileSync(LIB,'utf8').includes('TRY_HARDER'),'the vendored build supports it');
  ok(/TRY_HARDER/.test(UI),'and the app sets it');
  const uses=(UI.match(/new Z\.BrowserMultiFormatReader\(/g)||[]).length;
  const hinted=(UI.match(/new Z\.BrowserMultiFormatReader\(zxHints\(Z\)\)/g)||[]).length;
  ok(uses>=2,'there are two decode paths — a still photo and the live camera');
  is(hinted,uses,'every reader gets the hints, not only the one somebody remembered');
});

t('both decode paths read the same formats',()=>{
  /* They were two literal lists. Two lists drift: one picks up ITF-14 off a
     multipack and the other does not, and the failure reads as "the scanner
     is broken on some products". */
  is((UI.match(/formats:\s*\[/g)||[]).length,0,'no inline list left to drift from the other');
  ok(/const SCAN_FORMATS=\[/.test(UI),'one list');
  ok((UI.match(/formats:SCAN_FORMATS/g)||[]).length>=2,'and both paths use it');
  ['ean_13','ean_8','upc_a','upc_e','itf'].forEach(f=>
    ok(UI.includes("'"+f+"'"),'what is actually printed on food: '+f));
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
