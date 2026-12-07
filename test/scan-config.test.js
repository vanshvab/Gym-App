/* How the barcode reader is CONFIGURED, as opposed to whether it decodes
   (scan.test.js reads Ivan's photos through the real worker in Chrome).
   File checks: they run anywhere, and they guard what was quietly wrong. */
const fs=require('fs'),path=require('path');
const PUB=path.join(__dirname,'..','public');
const UI=fs.readFileSync(path.join(PUB,'js','ui','screen-food.js'),'utf8');
const W=fs.readFileSync(path.join(PUB,'js','scan-worker.js'),'utf8');
const V=path.join(PUB,'js','vendor','zxing-wasm-3.1.8');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

t('the reader is vendored, not fetched from a CDN at the moment of use',()=>{
  /* A PWA for a gym with no signal must read a barcode offline. */
  ['zxing-reader.js','zxing_reader.wasm','LICENSE'].forEach(f=>ok(fs.existsSync(path.join(V,f)),'missing '+f));
  ok(/importScripts\('vendor\/zxing-wasm-3\.1\.8\/zxing-reader\.js'\)/.test(W),'the worker loads our copy');
  ok(/locateFile:.*vendor\/zxing-wasm-3\.1\.8\//.test(W),'and finds its wasm next to it, not on a CDN');
  ok(!/https?:\/\//.test(W.replace(/\/\*[\s\S]*?\*\//g,'')),'no URL in the worker code');
  ok(!fs.existsSync(path.join(PUB,'js','vendor','zxing-0.21.3.min.js')),'the old pure-JS reader is gone');
});
t('the worker turns, inverts and tries harder — people do not hold tins square',()=>{
  ['tryHarder:true','tryRotate:true','tryInvert:true','tryDownscale:true'].forEach(o=>ok(W.includes(o),'missing '+o));
});
t('both decode paths read the same formats: what is printed on food',()=>{
  ok(/const SCAN_FORMATS=\[/.test(UI),'one list on the page');
  ok((UI.match(/formats:SCAN_FORMATS/g)||[]).length>=2,'native detector, live and photo, both use it');
  ['ean_13','ean_8','upc_a','upc_e','itf'].forEach(f=>ok(UI.includes("'"+f+"'"),f));
  ['EAN13','EAN8','UPCA','UPCE','ITF'].forEach(f=>ok(W.includes("'"+f+"'"),'worker '+f));
});
t('frames are never queued, and the worker stops with the scanner',()=>{
  ok(/function stopScan\(\)\{[\s\S]*?scanWorkerStop\(\)/.test(UI),'stopScan stops the worker');
  ok(/postMessage\(\{id:id,frame:frame,still:!!still\},\[frame\]\)/.test(UI),'the frame is transferred, not copied');
  ok(/scanRead\(b,false\)\)\.then\(r=>\{\s*if\(r&&r\.text\)\{hit\(r\.text\);return\}[\s\S]{0,160}?next\(\)\}\)/.test(UI),'the next frame is taken only after this one is read');
});
t('the camera asks for 1080p, continuous focus and a little zoom where the phone allows',()=>{
  ok(/width:\{ideal:1920\},height:\{ideal:1080\}/.test(UI));
  ok(/focusMode:'continuous'/.test(UI)&&/zoom:Math\.min\(c\.zoom\.max/.test(UI));
});
console.log('');console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
