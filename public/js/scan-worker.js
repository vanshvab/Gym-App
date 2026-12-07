/* OVERHUMAN — the barcode reader, off the main thread

   zxing-cpp compiled to WebAssembly (vendor/zxing-wasm-3.1.8, MIT; zxing-cpp
   Apache 2.0). It replaced @zxing/library, the pure-JS port, which on Ivan's
   own photos took 100–290 ms a frame on a desktop (iPhone: several times
   that) and read none of them tilted by 30°. This one reads the same photos
   upright in 2–22 ms, and tilted ones too once the frame is also tried turned
   (see EXTRA). Measured in test/scan.test.js on test/fixtures/labels/.

   The page posts a frame — an ImageBitmap, transferred — and gets back
   {id, text, format, ms} or {id, text:null, ms}. While a frame is being read
   the page drops new ones rather than queueing them, so the reader is always
   on the newest picture and never falls behind the camera.

   The whole frame is read, not just the box drawn on the screen: the box is
   a hint for the person, and a code half outside it is still a code.
   zxing-cpp turns the picture by 90° itself (tryRotate) and inverts it for
   light-on-dark print (tryInvert). What it does not do is the angles in
   between, which is how people hold a tin; so a frame is also offered turned
   by one of EXTRA, a different one each frame, and a still photo by all of
   them. Turning and scaling happen in one draw, because resampling twice
   blurs the thin bars of a small code (King Oscar's) past reading. */

importScripts('vendor/zxing-wasm-3.1.8/zxing-reader.js');
ZXingWASM.prepareZXingModule({
  overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?'vendor/zxing-wasm-3.1.8/'+p:pre+p},
  fireImmediately:true
});

/* What is printed on food: EAN-13/8, UPC-A/E, ITF-14 on multipacks, Code 128
   on some own-brand and deli labels, and — on fresh meat, fish and ready
   meals — a GS1 DataMatrix or a QR code (GS1 Digital Link) holding the
   product number with the batch and the date. Norfersk Karbonadedeig has
   only a DataMatrix.
   textMode HRI writes GS1 data as "(01)07020097009833(17)…", which the page
   reads the product number from (gtinFrom in domain/food.js). Up to four
   codes are returned from one frame: a packet can carry a recipe QR next to
   its barcode, and the page takes the first that holds a product number. */
const FORMATS=['EAN13','EAN8','UPCA','UPCE','ITF','Code128','DataMatrix','QRCode'];
const OPTS={tryHarder:true,tryRotate:true,tryInvert:true,tryDownscale:true,formats:FORMATS,textMode:'HRI',maxNumberOfSymbols:4};
/* The long side a frame is read at. 1280 keeps a small code's bars two
   pixels wide or more from a 1080p camera; going lower lost King Oscar. */
const LONG=1280;
/* Every frame is read whole at LONG, upright. What zxing-cpp does not do on
   its own is offered too, one more try per camera frame in this order (a
   still photo gets them all):
     - the frame at full resolution — a code photographed from a distance
       (Ivan's egg carton) is too small at 1280;
     - turned ±30° and ±60° — how people hold a tin;
     - nine overlapping half-size pieces at full resolution, the middle
       first — a small code on a busy packet (Garofalo's bag) is found when
       the reader looks at the part of the picture it is in.
   The whole round is 14 frames, about a second on a phone; an upright code
   at a normal distance is read on the first frame. */
const TILES=[[1,1],[1,2],[2,1],[2,2],[1,0],[0,1],[0,0],[2,0],[0,2]];
const EXTRA=[{full:true},{deg:30},{deg:-30}]
  .concat(TILES.map(function(t){return{tile:t}}))
  .concat([{deg:60},{deg:-60}]);
let turn=0;

/* The frame as one try wants it, in one resample: a piece of it (a tile is
   half the width and height, stepping by a quarter), scaled so its long side
   is at most LONG (or not at all for `full` and tiles), turned by deg. */
function view(src,t){
  let sx=0,sy=0,sw=src.width,sh=src.height;
  if(t.tile){sw=src.width/2;sh=src.height/2;sx=t.tile[0]*src.width/4;sy=t.tile[1]*src.height/4}
  const s=(t.full||t.tile)?1:Math.min(1,LONG/Math.max(sw,sh)), w=sw*s, h=sh*s, deg=t.deg||0;
  const r=deg*Math.PI/180, W=Math.round(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r))), H=Math.round(Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r)));
  const c=new OffscreenCanvas(W,H), x=c.getContext('2d',{willReadFrequently:true});
  x.imageSmoothingQuality='high';
  if(deg){x.fillStyle='#fff';x.fillRect(0,0,W,H);x.translate(W/2,H/2);x.rotate(r);x.drawImage(src,sx,sy,sw,sh,-w/2,-h/2,w,h)}
  else x.drawImage(src,sx,sy,sw,sh,0,0,W,H);
  return x.getImageData(0,0,W,H);
}

async function read(src,tries){
  for(const t of tries){
    const r=(await ZXingWASM.readBarcodes(view(src,t),OPTS)||[]).filter(function(x){return x&&x.text});
    if(r.length)return {text:r[0].text,format:r[0].format,texts:r.map(function(x){return x.text}),formats:r.map(function(x){return x.format}),
      angle:t.deg||0,how:t.full?'full':t.tile?'tile':t.deg?'turn':'frame'};
  }
  return null;
}

self.onmessage=async function(e){
  const m=e.data||{}, t0=performance.now();
  let hit=null;
  try{
    const tries=m.still?[{}].concat(EXTRA):[{},EXTRA[turn++%EXTRA.length]];
    hit=await read(m.frame,tries);
  }catch(err){ self.postMessage({id:m.id,text:null,error:String(err&&err.message||err),ms:performance.now()-t0}); return }
  finally{ if(m.frame&&m.frame.close)m.frame.close() }
  self.postMessage(Object.assign({id:m.id,ms:performance.now()-t0},hit||{text:null}));
};
