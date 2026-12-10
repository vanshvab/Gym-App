/* OVERHUMAN — photos on the device
   A workout photo is kept in IndexedDB, not in the app state: localStorage
   holds about five megabytes and one camera frame is larger than that. The
   picture is scaled down before it is stored, works with no network, and
   never leaves the device from here — sending photos to the server is a
   separate decision with its own rules (SECURITY.md).
*/
const PHOTODB='overhuman-photos', PHOTOSTORE='p';
const PHOTO_EDGE=1600, PHOTO_Q=0.82;      // longest side in pixels, JPEG quality
function photoDB(){
  return new Promise(function(res,rej){
    if(typeof indexedDB==='undefined'){rej(new Error('no indexedDB'));return}
    const r=indexedDB.open(PHOTODB,1);
    r.onupgradeneeded=function(){r.result.createObjectStore(PHOTOSTORE)};
    r.onsuccess=function(){res(r.result)};
    r.onerror=function(){rej(r.error)};
  });
}
function photoTx(mode,fn){
  return photoDB().then(function(db){return new Promise(function(res,rej){
    const tx=db.transaction(PHOTOSTORE,mode), rq=fn(tx.objectStore(PHOTOSTORE));
    tx.oncomplete=function(){res(rq&&rq.result)};
    tx.onerror=tx.onabort=function(){rej(tx.error)};
  })});
}
const photoPut=(id,blob)=>photoTx('readwrite',s=>s.put(blob,id));
const photoGet=id=>photoTx('readonly',s=>s.get(id)).catch(function(){return null});
const photoDel=id=>photoTx('readwrite',s=>s.delete(id)).catch(function(){});
/* A camera file, scaled so its longest side is `edge` (PHOTO_EDGE by default), as a JPEG blob. */
function photoShrink(file,edge,q){
  return new Promise(function(res,rej){
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=function(){
      const k=Math.min(1,(edge||PHOTO_EDGE)/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);
      c.toBlob(function(b){b?res(b):rej(new Error('encode'))},'image/jpeg',q||PHOTO_Q);
    };
    img.onerror=function(){URL.revokeObjectURL(url);rej(new Error('decode'))};
    img.src=url;
  });
}
/* Fill every <img data-photo="id"> on screen from the store. */
function hydratePhotos(){
  Array.prototype.forEach.call(document.querySelectorAll('img[data-photo]'),function(img){
    if(img.dataset.done)return;
    img.dataset.done=1;
    photoGet(img.dataset.photo).then(function(b){
      /* Not on this phone (taken on another device: photos never leave the one
         they were taken on). Where the screen gave a caption for that, say it
         instead of leaving an empty grey box (design audit D12). */
      if(!b){
        if(img.dataset.miss&&img.parentNode){const s=document.createElement('span');s.className='bpnone';s.textContent=img.dataset.miss;img.replaceWith(s)}
        else img.hidden=true;
        return;
      }
      const u=URL.createObjectURL(b);
      img.onload=function(){URL.revokeObjectURL(u);if(img.parentNode&&img.parentNode.classList&&img.parentNode.classList.contains('ficon'))img.parentNode.classList.add('in')};
      img.src=u;
    });
  });
}

/* When the picture was taken, from its EXIF, as 'YYYY-MM-DD' — or null.
   An old progress photo picked from the library belongs to the day it was
   taken, not the day it was added. Reads the JPEG's APP1 "Exif" segment:
   a TIFF header (II little-endian, as most cameras; MM big-endian, as the
   iPhone), IFD0 → the Exif IFD (tag 0x8769) → DateTimeOriginal (0x9003),
   else DateTimeDigitized (0x9004), else IFD0's DateTime (0x0132). The value
   is ASCII "YYYY:MM:DD HH:MM:SS". `buf` is an ArrayBuffer; only the start
   of a file is needed (the segment comes first), so 128 KB is plenty. */
function photoExifDate(buf){
  try{
    const v=new DataView(buf), n=v.byteLength;
    if(n<4||v.getUint16(0)!==0xFFD8)return null;
    let i=2;
    while(i+4<=n){
      if(v.getUint8(i)!==0xFF)return null;
      const m=v.getUint8(i+1), len=v.getUint16(i+2);
      if(m===0xDA||m===0xD9)return null;
      if(m===0xE1&&len>=16&&v.getUint32(i+4)===0x45786966&&v.getUint16(i+8)===0){   // "Exif\0\0"
        const t=i+10, le=v.getUint16(t)===0x4949;
        if(!le&&v.getUint16(t)!==0x4D4D)return null;
        const u16=o=>v.getUint16(t+o,le), u32=o=>v.getUint32(t+o,le);
        if(u16(2)!==42)return null;
        /* Every entry of one IFD: {tag: offset of its 12-byte entry}. */
        const ifd=o=>{const out={};if(t+o+2>n)return out;const c=u16(o);for(let k=0;k<c&&t+o+2+k*12+12<=n;k++){const e=o+2+k*12;out[u16(e)]=e}return out};
        const ascii=e=>{const cnt=u32(e+4), off=cnt>4?u32(e+8):e+8;let s='';for(let k=0;k<cnt&&t+off+k<n;k++){const c=v.getUint8(t+off+k);if(!c)break;s+=String.fromCharCode(c)}return s};
        const z=ifd(u32(4)), ex=z[0x8769]!=null?ifd(u32(z[0x8769]+8)):{};
        const e=ex[0x9003]!=null?ex[0x9003]:ex[0x9004]!=null?ex[0x9004]:z[0x0132];
        if(e==null)return null;
        const mm=/^(\d{4}):(\d{2}):(\d{2})/.exec(ascii(e));
        if(!mm)return null;
        const d=mm[1]+'-'+mm[2]+'-'+mm[3], y=+mm[1], mo=+mm[2], dd=+mm[3];
        if(y<2000||mo<1||mo>12||dd<1||dd>31)return null;
        return d;
      }
      i+=2+len;
    }
    return null;
  }catch(e){return null}
}
/* The EXIF date of a picked file, never later than today. */
async function photoFileDate(file){
  try{const d=photoExifDate(await file.slice(0,131072).arrayBuffer());return d&&d<=today()?d:null}catch(e){return null}
}
