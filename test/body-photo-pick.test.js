/* OVERHUMAN — "the photo tiles only open the iPhone camera, I cannot pick
   from my gallery" (Ivan, 6 Dec). The check-in's Front / Side / Back tiles
   had capture="environment", which on iOS skips the library entirely.

   WHAT THIS CHECKS
     - no file input anywhere in the app forces the camera (the source, and
       the rendered check-in sheet);
     - a tile offers the app's own camera or the library, inside the same
       sheet, and what was typed above is kept when the camera takes over;
     - one library photo taken on another day asks which day it belongs to;
     - several at once go to a sorting screen: a pose each, the EXIF day or
       the check-in's, a clash refused, then each lands on its own day;
     - EXIF dates are read from real JPEGs (libjpeg via Pillow, little-endian
       as Pillow writes) and from a big-endian header as the iPhone writes,
       built here byte by byte from the TIFF 6.0 layout.

   If Playwright is missing it says so and exits 0. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const FX=f=>path.join(__dirname,'fixtures',f);

/* Source: no input of type file may carry `capture`. */
(function(){
  const bad=[];
  (function walk(d){fs.readdirSync(d).forEach(f=>{const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p)}
    else if(f.endsWith('.js')){const s=fs.readFileSync(p,'utf8');if(/type=\\?["']file\\?["'][^>]*capture|\.capture\s*=/.test(s))bad.push(path.relative(path.join(__dirname,'..'),p))}})})(path.join(__dirname,'..','public','js'));
  t('no file input in the app forces the camera (capture=…)',function(){is(bad,[])});
})();

/* A big-endian ("MM") EXIF segment, as the iPhone writes, built from the
   TIFF 6.0 layout: header, IFD0 with one entry pointing at the Exif IFD,
   the Exif IFD with DateTimeOriginal, then the 20-byte ASCII value. */
function mmJpeg(date){
  const be16=n=>[n>>8&255,n&255], be32=n=>[n>>>24&255,n>>16&255,n>>8&255,n&255];
  const tiff=[0x4D,0x4D,...be16(42),...be32(8),
    ...be16(1), ...be16(0x8769),...be16(4),...be32(1),...be32(26), ...be32(0),        // IFD0 at 8: one entry → Exif IFD at 26
    ...be16(1), ...be16(0x9003),...be16(2),...be32(20),...be32(44), ...be32(0),       // Exif IFD at 26: DateTimeOriginal at 44
    ...Buffer.from(date+' 06:30:00\0','ascii')];
  const app1=[...Buffer.from('Exif\0\0','binary'),...tiff];
  return [0xFF,0xD8,0xFF,0xE1,...be16(app1.length+2),...app1,0xFF,0xD9];
}

(async function(){
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'none',clock:'2026-12-06T10:00:00'});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const P=p.page;

    const exif=await P.evaluate(async function(a){
      const r={};
      for(const [k,b64] of Object.entries(a.files)){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);r[k]=photoExifDate(u.buffer)}
      r.mm=photoExifDate(new Uint8Array(a.mm).buffer);
      r.cut=photoExifDate(new Uint8Array(a.mm.slice(0,30)).buffer);
      return r;
    },{files:{ii:fs.readFileSync(FX('photo-exif-2025-10-12.jpg')).toString('base64'),
              ifd0:fs.readFileSync(FX('photo-exif-ifd0-2024-03-05.jpg')).toString('base64'),
              none:fs.readFileSync(FX('avatar-256.jpg')).toString('base64')},mm:mmJpeg('2026:01:15')});
    t(lang+': EXIF days: little-endian, IFD0 only, big-endian iPhone, none, and a cut-off file',function(){
      is(exif,{ii:'2025-10-12',ifd0:'2024-03-05',none:null,mm:'2026-01-15',cut:null});
    });

    /* The sheet, as the body screen opens it. */
    await p.screen("NAV=[{screen:'body',params:{}}]",'.card');
    await p.sheet("msSheet()",'.bpslots');
    const sheetCap=await p.value("document.querySelectorAll('#scrim input[type=file][capture]').length");
    await P.fill('#ms_waist','84.5');
    await P.click('.bpslot[data-pose="side"]');
    const choice=await p.value("({btns:document.querySelectorAll('#bpchoice .btn').length,multi:!!document.querySelector('#bpchoice input[type=file][multiple]'),cap:document.querySelector('#bpchoice input[type=file]').hasAttribute('capture'),waist:document.getElementById('ms_waist').value})");
    t(lang+': a tile offers the app camera or the library, in the same sheet, with what was typed still there',function(){
      is(sheetCap,0,'inputs with capture in the sheet'); is(choice,{btns:2,multi:true,cap:false,waist:'84.5'});
    });

    /* One photo from another day: asked, then filed on the day chosen. */
    await P.setInputFiles('#bpchoice input[type=file]',FX('photo-exif-2025-10-12.jpg'));
    await P.waitForFunction(()=>document.querySelectorAll('#bpchoice .btn').length===2&&/2025|12/.test(document.getElementById('bpchoice').innerText),null,{timeout:5000});
    const ask=await p.textOf('#bpchoice');
    await P.click('#bpchoice .btn.primary');
    await P.waitForFunction(()=>(ST.profile.bp||[]).some(r=>r.date==='2025-10-12'),null,{timeout:5000});
    const filed=await P.evaluate(async()=>({rec:ST.profile.bp.find(r=>r.date==='2025-10-12').poses,blob:!!(await photoGet(bpId('2025-10-12','side'))),today:!!ST.profile.bp.find(r=>r.date==='2026-12-06')}));
    t(lang+': one library photo taken on 12 Oct asks which day, and lands on 12 Oct as Side',function(){
      ok(/12/.test(ask),'the question does not name the day it was taken: '+ask);
      is(filed,{rec:['side'],blob:true,today:false});
    });

    /* The app camera takes over: what was typed is saved first, and the camera files under the sheet's day. */
    await P.click('.bpslot[data-pose="front"]');
    await P.click('#bpchoice .btn:not(label)');
    await P.waitForSelector('#bpcam');
    const cam=await p.value("({waist:(ST.profile.ms.find(r=>r.date==='2026-12-06')||{}).waist,p:NAV[NAV.length-1].params})");
    t(lang+': "Take in the app" keeps the typed waist and opens the camera on that pose and day',function(){
      is(cam,{waist:84.5,p:{pose:'front',date:'2026-12-06'}});
    });

    /* Several at once → the sorting screen. */
    await p.screen("NAV=[{screen:'body',params:{}}]",'.card');
    await p.sheet("msSheet()",'.bpslots');
    await P.click('.bpslot[data-pose="front"]');
    await P.setInputFiles('#bpchoice input[type=file]',[FX('photo-exif-2025-10-12.jpg'),FX('photo-exif-ifd0-2024-03-05.jpg'),FX('avatar-256.jpg')]);
    await P.waitForSelector('.bpsortrow');
    const sorted=await p.value("BPSORT.rows");
    t(lang+': three picked go to the sorting screen: front, side, back from the tapped tile, each on its EXIF day or the check-in\'s',function(){
      is(sorted,[{pose:'front',day:'2025-10-12'},{pose:'side',day:'2024-03-05'},{pose:'back',day:'2026-12-06'}]);
    });
    await P.evaluate("bpSortPose1('front');bpSortDay1('2026-12-06');bpSortDay0('2026-12-06')");
    const clash=await p.value("({c:bpSortClash(),dis:document.querySelector('.k-bar .k-btn').disabled})");
    await P.evaluate("bpSortPose1('side')");
    await P.evaluate("bpSortSave()");
    await P.waitForFunction(()=>!BPSORT,null,{timeout:8000});
    const saved=await P.evaluate(async()=>({r:ST.profile.bp.find(r=>r.date==='2026-12-06').poses.slice().sort(),
      b:!!(await photoGet(bpId('2026-12-06','back'))),screen:NAV[NAV.length-1].screen}));
    t(lang+': two on one pose and day are refused; fixed, all three land on the check-in day',function(){
      is(clash,{c:true,dis:true}); is(saved,{r:['back','front','side'],b:true,screen:'body'});
    });
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
