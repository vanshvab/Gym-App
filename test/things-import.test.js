/* OVERHUMAN — scripts/things-import.js lets in only a picture the card can use.

   The 41 generated pictures go in here for the fun-fact card (15 Dec: «Ми
   потім згенеруємо фото… Я завантажу пізніше»). Each must be named after an
   object of the card, square, at least 512 px and see-through around the
   object; anything else is refused with the reason, and the list the card
   reads (data/body-things-art.js) names exactly the pictures that went in.

   The pictures here are real PNG files written byte by byte below (RGBA, the
   PNG specification's filter 0, zlib, CRC-32), so the script's own reader is
   checked against an encoder that is not itself.

     node test/things-import.test.js                                        */
const fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib'),cp=require('child_process');
const SCRIPT=path.join(__dirname,'..','scripts','things-import.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const CRC=(function(){const tb=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;tb[n]=c>>>0}
  return function(b){let c=0xffffffff;for(const x of b)c=tb[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0}})();
function chunk(kind,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);
  const kd=Buffer.concat([Buffer.from(kind,'ascii'),data]), crc=Buffer.alloc(4);crc.writeUInt32BE(CRC(kd));
  return Buffer.concat([len,kd,crc])}
/* w × h RGBA; `fill(x,y)` gives [r,g,b,a]. */
function png(w,h,fill){
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6;
  const raw=Buffer.alloc(h*(w*4+1));
  for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const p=fill(x,y),o=y*(w*4+1)+1+x*4;raw[o]=p[0];raw[o+1]=p[1];raw[o+2]=p[2];raw[o+3]=p[3]}}
  return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
/* A grey disc on a see-through square: what a generated object looks like. */
const disc=s=>(x,y)=>{const d=Math.hypot(x-s/2,y-s/2);return d<s*0.4?[90,90,96,255]:[0,0,0,0]};

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'things-'));
const IN=path.join(tmp,'in'),OUT=path.join(tmp,'out'),LIST=path.join(tmp,'list.js');
fs.mkdirSync(IN);
fs.copyFileSync(path.join(__dirname,'..','public','js','data','body-things-art.js'),LIST);
fs.writeFileSync(path.join(IN,'elephant.png'),png(512,512,disc(512)));
fs.writeFileSync(path.join(IN,'b737.png'),png(1200,1200,disc(1200)));
fs.writeFileSync(path.join(IN,'cow.png'),png(512,512,()=>[250,250,250,255]));          // a white square behind the cow
fs.writeFileSync(path.join(IN,'bus.png'),png(512,400,disc(400)));                      // not square
fs.writeFileSync(path.join(IN,'horse.png'),png(256,256,disc(256)));                    // too small
fs.writeFileSync(path.join(IN,'dragon.png'),png(512,512,disc(512)));                   // not an object of the card

let run;
try{run={code:0,out:cp.execFileSync('node',[SCRIPT,IN,'--out',OUT,'--list',LIST],{encoding:'utf8'})}}
catch(e){run={code:e.status,out:String(e.stdout)}}
const lines=run.out.split('\n');
const line=f=>lines.find(l=>l.indexOf(' '+f)>0)||'';

t('a square, transparent picture of 512 px named after an object goes in',function(){
  ok(/^ok /.test(line('elephant.png')),line('elephant.png'));
  ok(/^ok /.test(line('b737.png')),line('b737.png'));
});
t('a picture with a background, not square, too small, or of no object is refused with the reason',function(){
  ok(/REFUSED.*not transparent/.test(line('cow.png')),line('cow.png'));
  ok(/REFUSED.*not square: 512 × 400/.test(line('bus.png')),line('bus.png'));
  ok(/REFUSED.*256 px, at least 512/.test(line('horse.png')),line('horse.png'));
  ok(/REFUSED.*"dragon" is not an object/.test(line('dragon.png')),line('dragon.png'));
  ok(run.code===1,'a refused file must end in exit 1, got '+run.code);
});
t('the list the card reads names exactly the pictures that went in, each file there',function(){
  const src=fs.readFileSync(LIST,'utf8');
  const m=/const THINGS_ART=(\{[\s\S]*?\});/.exec(src); ok(m,'no THINGS_ART in the list');
  const art=Function('return '+m[1])();
  ok(JSON.stringify(Object.keys(art).sort())===JSON.stringify(['b737','elephant']),'listed: '+Object.keys(art));
  Object.keys(art).forEach(id=>ok(fs.existsSync(path.join(OUT,id+'.'+art[id])),id+'.'+art[id]+' is not in the folder'));
  ok(/WRITTEN BY scripts\/things-import\.js/.test(src),'the list lost its header');
});
t('what is still missing is said, by name',function(){
  const last=lines.filter(Boolean).pop();
  /* 57 objects and 45 drawn scenes of them (SHARE_SCENES) */
  ok(/^2 of 102 pictures \(objects and their scenes\) are in\. Still missing: carrot, pouch, barbell, plate, labrador/.test(last),last);
  ok(/ rabbit, pelican, /.test(last),'the scenes are not reported');
  ok(!/[ ,]elephant[,.]/.test(last),'elephant reported missing');
});
t('with ImageMagick the picture is cut to the object, 800 px at most, under 60 kB; without it the PNG is kept as it came',function(){
  let magick=true;try{cp.execFileSync('convert',['-version'],{stdio:'ignore'})}catch(e){magick=false}
  const art=Function('return '+/const THINGS_ART=(\{[\s\S]*?\});/.exec(fs.readFileSync(LIST,'utf8'))[1])();
  if(magick){
    ok(art.elephant==='webp','converted to '+art.elephant);
    const wh=cp.execFileSync('identify',['-format','%w %h',path.join(OUT,'elephant.webp')],{encoding:'utf8'}).trim();
    /* the disc of 0.4 × 512 px: |x − 256| < 204.8, so x runs 52…460 — 409 px, the empty border gone */
    ok(wh==='409 409','the WebP is '+wh);
    const w7=cp.execFileSync('identify',['-format','%w %h',path.join(OUT,'b737.webp')],{encoding:'utf8'}).trim();
    ok(w7==='800 800','a 960 px disc comes out '+w7+', want 800 at most');
    ok(fs.statSync(path.join(OUT,'b737.webp')).size<=60000,'over 60 kB');
  }else{
    ok(art.elephant==='png','kept as '+art.elephant);
    ok(fs.readFileSync(path.join(OUT,'elephant.png')).equals(fs.readFileSync(path.join(IN,'elephant.png'))),'the PNG was changed');
  }
});
t('the reader agrees with the encoder: size and corner alpha',function(){
  const {readPng}=require(SCRIPT);
  const r=readPng(png(20,10,(x,y)=>[0,0,0,x===19&&y===9?128:(x+y)%3?0:255]));
  ok(r.w===20&&r.h===10&&r.alpha,'size '+r.w+'×'+r.h);
  /* corners: (0,0) → (0+0)%3=0 → 255; (19,0) → 19%3=1 → 0; (0,9) → 0 → 255; (19,9) → 128 */
  ok(JSON.stringify(r.corners.map(a=>Math.round(a*255)))==='[255,0,255,128]','corners '+r.corners);
});
fs.rmSync(tmp,{recursive:true,force:true});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
