/* OVERHUMAN — the barcode scanner reads real packets, fast

   What Ivan saw: a clear EAN on a red King Oscar tin (7027110111870) held in
   the frame for ~20 s was not read, except at "magic" angles; other apps read
   it at any angle at once. The reader was @zxing/library (pure JS), which on
   these same photos took 100–290 ms a frame on a desktop and read none tilted
   by 30°. It is now zxing-cpp in WebAssembly in a worker (js/scan-worker.js).

   The photos are Ivan's, from his phone, of real packets
   (test/fixtures/labels/, expected.json — codes read off the packet by a
   person). This file drives the app's own worker in Chrome and checks:
     1. every photo with a barcode is read, to the digit, as a still photo;
     2. as live camera frames, the code comes within the first frames;
     3. turned ±30° and at half resolution — what still fails is listed in
        MISSES below, and that list may only get shorter;
     4. an EAN-13 drawn here from the specification (not by any library);
     5. end to end: the King Oscar photo played as the camera into the real
        scanner sheet opens that product's page, and how long it took.

     node test/scan.test.js
*/
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
let chromium;
try{ ({chromium}=require('playwright')) }
catch(e){ console.log('SKIP: playwright is not installed here'); console.log('\n0 passed, 0 failed'); process.exit(0) }

const PUB=path.join(__dirname,'..','public'), FIX=path.join(__dirname,'fixtures','labels');
const E=JSON.parse(fs.readFileSync(path.join(FIX,'expected.json'),'utf8'));
const OFF=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8'));
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};

/* Photo × variant combinations that do not read yet. Each line is a known
   limit, not a goal; fixing one means deleting its line, and a line whose
   case starts reading fails this test until it is deleted (so the list
   cannot quietly go stale). */
const MISSES=[
  'philadelphia-5700419083360.jpg +30','philadelphia-5700419083360.jpg -30',
  'prior-kyllingfilet-7039610012441.jpg +30','prior-kyllingfilet-7039610012441.jpg -30',
  'garofalo-high-protein-8000139939860.jpg -30','garofalo-high-protein-8000139939860.jpg half',
  'axa-4korn-barcode-7044416013622.jpg +30','axa-4korn-barcode-7044416013622.jpg -30',
  'first-price-egg-7035620053573.jpg +30','first-price-egg-7035620053573.jpg -30','first-price-egg-7035620053573.jpg half',
  'ecorod-organic-4820153600065.jpg +30','ecorod-organic-4820153600065.jpg -30'
];

/* EAN-13 by the book: guard 101, six digits in an L/G pattern picked by the
   first digit, centre 01010, six R digits, guard 101, quiet zones. */
const DRAW=`(code=>{
  const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const R=L.map(s=>s.split('').map(c=>c==='0'?'1':'0').join(''));
  const PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const d=code.split('').map(Number); let bits='101'; const par=PAR[d[0]];
  for(let i=1;i<=6;i++)bits+=(par[i-1]==='L'?L:G)[d[i]];
  bits+='01010'; for(let i=7;i<=12;i++)bits+=R[d[i]]; bits+='101';
  const M=4,Q=11*M,W=bits.length*M+Q*2,H=240;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,W,H);cx.fillStyle='#000';
  for(let i=0;i<bits.length;i++)if(bits[i]==='1')cx.fillRect(Q+i*M,10,M,H-50);
  return cv;
})`;

let pass=0,fail=0;
const ok=(c,what)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what)}};

function serve(){
  return http.createServer((q,s)=>{
    const u=decodeURIComponent(q.url.split('?')[0]);
    let f=u.startsWith('/fix/')?path.join(FIX,u.slice(5)):path.join(PUB,u);
    if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(PUB,'index.html');
    s.writeHead(200,{'Content-Type':TYPE[path.extname(f)]||'text/plain'});fs.createReadStream(f).pipe(s);
  });
}

(async()=>{
  const srv=serve(); await new Promise(r=>srv.listen(0,r)); const base='http://localhost:'+srv.address().port;
  const b=await chromium.launch({executablePath:fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined});
  const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(base+'/fix/expected.json');                       // a bare page on our origin

  const jobs=Object.entries(E.photos).filter(([,x])=>x.barcode).map(([f,x])=>({f,code:E.products[x.product].code}));
  const rows=await p.evaluate(async jobs=>{
    const w=new Worker('/js/scan-worker.js'); let n=0; const wait={};
    w.onmessage=e=>{wait[e.data.id](e.data)};
    const ask=(frame,still)=>new Promise(ok=>{const id=++n;wait[id]=ok;w.postMessage({id,frame,still},[frame])});
    await ask(await createImageBitmap(new ImageData(8,8)),false);   // the wasm loads once, not counted
    const turn=async(bmp,deg)=>{const r=deg*Math.PI/180,W=Math.round(Math.abs(bmp.width*Math.cos(r))+Math.abs(bmp.height*Math.sin(r))),H=Math.round(Math.abs(bmp.width*Math.sin(r))+Math.abs(bmp.height*Math.cos(r)));
      const c=new OffscreenCanvas(W,H),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.translate(W/2,H/2);x.rotate(r);x.drawImage(bmp,-bmp.width/2,-bmp.height/2);return createImageBitmap(c)};
    const out=[];
    for(const j of jobs){
      const blob=await (await fetch('/fix/'+j.f)).blob(), up=()=>createImageBitmap(blob,{imageOrientation:'from-image'});
      const row={f:j.f,code:j.code};
      const s=await ask(await up(),true); row.still=s.text; row.stillMs=s.ms;
      let ms=0,frames=0,hit=null; while(frames<16&&!hit){const r=await ask(await up(),false);ms+=r.ms;frames++;if(r.text)hit=r}
      row.live=hit&&hit.text; row.liveMs=ms; row.frames=frames;
      const u=await up();
      row['+30']=(await ask(await turn(u,30),true)).text;
      row['-30']=(await ask(await turn(u,-30),true)).text;
      row.half=(await ask(await createImageBitmap(blob,{imageOrientation:'from-image',resizeWidth:Math.round(u.width/2),resizeQuality:'high'}),true)).text;
      out.push(row);
    }
    w.terminate(); return out;
  },jobs);

  console.log('photo                                           still        live (frames)   +30  -30  half');
  rows.forEach(r=>console.log(r.f.padEnd(46),(r.still===r.code?'OK':'--')+String(Math.round(r.stillMs)).padStart(5)+'ms',
    (r.live===r.code?'OK':'--')+String(Math.round(r.liveMs)).padStart(5)+'ms ('+r.frames+')',
    ...['+30','-30','half'].map(k=>(r[k]===r.code?' OK ':' -- '))));

  rows.forEach(r=>ok(r.still===r.code,'still photo reads '+r.code+' — '+r.f+(r.still&&r.still!==r.code?' (read '+r.still+')':'')));
  rows.forEach(r=>ok(r.live===r.code,'live frames read '+r.code+' within '+r.frames+' frame(s), '+Math.round(r.liveMs)+' ms of reading — '+r.f));
  /* Never a wrong number: a misread is worse than no read. */
  ok(rows.every(r=>['still','live','+30','-30','half'].every(k=>!r[k]||r[k]===r.code)),'no photo or variant is ever read as a different code');
  const seen=[];
  rows.forEach(r=>['+30','-30','half'].forEach(k=>{
    const key=r.f+' '+k, listed=MISSES.includes(key), read=r[k]===r.code; seen.push(key);
    if(listed)ok(!read,'still a known miss (delete it from MISSES once it reads): '+key);
    else ok(read,'reads '+k+': '+r.f);
  }));
  ok(MISSES.every(m=>seen.includes(m)),'every MISSES line names a photo and variant that exists');

  /* 4. A code drawn from the specification, through the worker. */
  const CODE='4820097890324';
  ok(await p.evaluate(async([d,code])=>{
    const cv=eval(d)(code), w=new Worker('/js/scan-worker.js');
    const r=await new Promise(ok=>{w.onmessage=e=>ok(e.data);createImageBitmap(cv).then(bm=>w.postMessage({id:1,frame:bm,still:false},[bm]))});
    w.terminate(); return r.text===code;
  },[DRAW,CODE]),'an EAN-13 drawn here from the specification is read back');

  ok(!errs.length,'nothing threw'+(errs.length?': '+errs[0]:''));
  await b.close();

  /* 5. End to end, through the real scanner sheet, with the King Oscar
     photo as the camera (Chrome's fake capture device plays a file). */
  let ff=null; try{ff=cp.execSync('command -v ffmpeg').toString().trim()}catch(e){}
  if(!ff){console.log('SKIP end-to-end camera: no ffmpeg here')}
  else{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ohscan-')), vid=path.join(dir,'cam.mjpeg');
    /* 1080x1440, 15 fps, 3 s — a phone camera's portrait frame. */
    cp.execSync(`"${ff}" -loglevel error -y -loop 1 -i "${path.join(FIX,'king-oscar-tuna-7027110111870.jpg')}" -t 3 -r 15 -vf "scale=1080:1440:force_original_aspect_ratio=increase,crop=1080:1440" -q:v 3 "${vid}"`);
    const b2=await chromium.launch({executablePath:fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined,
      args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+vid]});
    const ctx=await b2.newContext({viewport:{width:390,height:844},permissions:['camera']});
    const pg=await ctx.newPage(); const e2=[]; pg.on('pageerror',e=>e2.push(String(e).slice(0,160)));
    await pg.route('https://world.openfoodfacts.org/**',r=>r.fulfill({status:200,contentType:'application/json',
      body:JSON.stringify({code:'7027110111870',status:1,product:OFF['7027110111870']})}));
    await pg.goto(base+'/',{waitUntil:'load'});  // not networkidle: on a busy machine the network is quiet before the last script has run
    await pg.evaluate(require('./probe.js').SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js) await pg.waitForTimeout(600);
    const res=await pg.evaluate(()=>new Promise(done=>{
      try{ST.onboarded=true}catch(e){}
      const t0=performance.now(); NAV=[];TAB='food';render();
      const tick=setInterval(()=>{
        const top=NAV.length?NAV[NAV.length-1].screen:null;
        if(top==='portion'){clearInterval(tick);done({ms:Math.round(performance.now()-t0),code:PF&&PF.code,camOff:!SCAN,worker:!SCANW})}
        else if(performance.now()-t0>15000){clearInterval(tick);done({ms:-1,msg:(document.getElementById('scanmsg')||{}).textContent})}
      },20);
      scanSheet('barcode');
    }));
    ok(res.code==='7027110111870','the scanner sheet, fed the King Oscar photo as its camera, opens that tin ('+(res.ms>=0?res.ms+' ms from opening the scanner, camera start included':'never: '+res.msg)+')');
    ok(res.ms>=0&&res.camOff&&res.worker,'and then the camera and the reader are both stopped');
    ok(!e2.length,'nothing threw in the end-to-end run'+(e2.length?': '+e2[0]:''));
    await b2.close(); fs.rmSync(dir,{recursive:true,force:true});
  }
  srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
