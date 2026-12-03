/* OVERHUMAN — the barcode scanner actually decodes
   Safari has no BarcodeDetector, so on an iPhone the ZXing fallback IS the
   scanner. It used to be fetched from a CDN at the moment of use and handed
   a video element it had not been given a source for, so the camera ran and
   nothing was ever decoded — which on screen looked like a scanner that was
   simply bad at its job.

     node test/scan.test.js

   The barcode here is drawn from the EAN-13 specification by this file, not
   by the library, so the picture the reader is given comes from somewhere
   other than the reader. The code is a real one off a can [GUIDE]
   photographed when he reported this.

   Needs Chromium, which is installed. Skips with exit 0 if Playwright is
   missing: a check that cannot run is not a check that failed.            */
const http=require('http'),fs=require('fs'),path=require('path');
let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); process.exit(0) }

const ROOT=path.join(__dirname,'..','public');
const TYPE={'.html':'text/html','.js':'application/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const CODE='4820097890324';

/* EAN-13 by the book: guard 101, six digits in an L/G pattern picked by the
   first digit, centre 01010, six R digits, guard 101, with quiet zones. */
const DRAW=`(code=>{
  const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const R=L.map(s=>s.split('').map(c=>c==='0'?'1':'0').join(''));
  const PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const d=code.split('').map(Number);
  let bits='101'; const par=PAR[d[0]];
  for(let i=1;i<=6;i++)bits+=(par[i-1]==='L'?L:G)[d[i]];
  bits+='01010';
  for(let i=7;i<=12;i++)bits+=R[d[i]];
  bits+='101';
  const M=4,Q=11*M,W=bits.length*M+Q*2,H=240;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,W,H);cx.fillStyle='#000';
  for(let i=0;i<bits.length;i++)if(bits[i]==='1')cx.fillRect(Q+i*M,10,M,H-50);
  return cv;
})`;

let pass=0,fail=0;
const ok=(c,what)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what)}};
const is=(got,want,what)=>ok(got===want,what+(got===want?'':' — got '+JSON.stringify(got)));

(async()=>{
  const srv=http.createServer((q,s)=>{
    let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
    if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(ROOT,'index.html');
    s.writeHead(200,{'Content-Type':TYPE[path.extname(f)]||'text/plain'});
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r=>srv.listen(0,r));
  const port=srv.address().port;
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  await p.goto('http://localhost:'+port+'/',{waitUntil:'networkidle'});
  await p.waitForTimeout(800);

  /* The library is ours, not a CDN's: a PWA built for a gym with no signal
     must not need the network to read a barcode. */
  const src=await p.evaluate(()=>{
    const s=[...document.scripts].map(x=>x.src).filter(Boolean);
    return s.some(u=>/cdn|jsdelivr|unpkg/.test(u))?'a CDN is in the page':'all local';
  });
  is(src,'all local','no decoder is loaded from a CDN');
  is(await p.evaluate(()=>loadZXing().then(()=>'ok').catch(e=>'failed: '+e.message)),'ok',
     'the vendored decoder loads from our own origin');

  const r=await p.evaluate(()=>{const x=new window.ZXing.BrowserMultiFormatReader();
    return [typeof x.decodeFromStream,typeof x.decodeFromImageElement].join(',')});
  is(r,'function,function','the two entry points the app calls both exist');

  await p.evaluate(d=>{window.__ean=eval(d)},DRAW);
  is(await p.evaluate(async code=>{
    const img=new Image(); img.src=window.__ean(code).toDataURL();
    await new Promise(r=>img.onload=r);
    try{ return (await new window.ZXing.BrowserMultiFormatReader().decodeFromImageElement(img)).getText() }
    catch(e){ return 'could not decode: '+e.name }
  },CODE),CODE,'a real EAN-13 drawn here is read back correctly');

  /* And through the app's own path, with a real File on a real input. */
  is(await p.evaluate(async code=>{
    const blob=await new Promise(r=>window.__ean(code).toBlob(r,'image/png'));
    const file=new File([blob],'code.png',{type:'image/png'});
    return await new Promise(res=>{
      window.lookupCode=c=>res(c);
      setTimeout(()=>res('nothing called lookupCode'),8000);
      scanSheet();
      const inp=document.querySelector('#scrim input[type=file]');
      if(!inp){res('the scan sheet has no photo input');return}
      const dt=new DataTransfer();dt.items.add(file);inp.files=dt.files;
      scanPhoto(inp);
    });
  },CODE),CODE,'scanning from a photo reaches the lookup with the right code');

  ok(!errs.length,'nothing threw'+(errs.length?': '+errs[0]:''));
  await b.close(); srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
