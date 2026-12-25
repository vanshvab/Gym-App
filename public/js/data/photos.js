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
/* Whose photo it is (Ivan, 20 Dec 2026: «Дані акаунта ніколи не переходять в інший
   акаунт»). Photos never go to an account, so each owner of the phone's state
   (data/sync.js syncOwner) keeps their own here: an account's under '@id/', nobody's
   bare, as every photo was before. A photo id is a day and a pose ('bp-2026-12-07-front'),
   so without this the next account's check-in of that day drew the last one's picture. */
const photoKeyOf=(owner,id)=>owner?'@'+owner+'/'+id:String(id);
const photoOwner=()=>typeof syncOwner==='function'?syncOwner():'';
/* Nobody's photos join the account signed into, once — the rule of the state itself.
   Asked before every read and write, so the first one after a sign-in, or after this
   update on a phone whose photos were all nobody's, finds them already moved. */
let PHOTO_JOINED='';
const PHOTO_GIVE='overhuman.photos.give';
function photoJoin(){
  /* A deleted account's photos becoming nobody's (photoGive): written down first, so a
     page closed before the move finished makes it on the next start. */
  let g='';try{g=localStorage.getItem(PHOTO_GIVE)||''}catch(e){}
  const first=g?photoMove(g,'').then(function(done){if(done)try{localStorage.removeItem(PHOTO_GIVE)}catch(e){}}):Promise.resolve();
  const o=photoOwner();
  if(!o)PHOTO_JOINED='';
  if(!o||o===PHOTO_JOINED)return first;
  PHOTO_JOINED=o;
  return first.then(function(){return photoMove('',o)});
}
function photoGive(from){
  if(!from)return Promise.resolve();
  try{localStorage.setItem(PHOTO_GIVE,String(from))}catch(e){}
  return photoJoin();
}
const photoPut=(id,blob)=>{const k=photoKeyOf(photoOwner(),id);return photoJoin().then(()=>photoTx('readwrite',s=>s.put(blob,k)))};
const photoGet=id=>{const k=photoKeyOf(photoOwner(),id);return photoJoin().then(()=>photoTx('readonly',s=>s.get(k))).catch(function(){return null})};
/* The ids of every photo the phone's owner has here. */
const photoKeys=()=>{const o=photoOwner(), pre=o?'@'+o+'/':'';
  return photoJoin().then(()=>photoTx('readonly',s=>s.getAllKeys())).then(ks=>(ks||[]).map(String).filter(k=>pre?k.indexOf(pre)===0:k.charAt(0)!=='@').map(k=>k.slice(pre.length)))};
const photoDel=id=>{const k=photoKeyOf(photoOwner(),id);return photoJoin().then(()=>photoTx('readwrite',s=>s.delete(k))).catch(function(){})};
/* Every photo of `from` becomes `to`'s, in one transaction — nobody's joining the first
   account signed into, a deleted account's staying on the phone as nobody's. One the new
   owner already has under the same id is never overwritten, and the old one then stays
   where it was: nothing is deleted. */
function photoMove(from,to){
  from=from||'';to=to||'';
  if(from===to)return Promise.resolve();
  const pre=from?'@'+from+'/':'';
  return photoTx('readwrite',function(s){
    const rq=s.openCursor();
    rq.onsuccess=function(){
      const c=rq.result; if(!c)return;
      const k=String(c.key);
      const mine=pre?k.indexOf(pre)===0:k.charAt(0)!=='@';
      if(mine){
        const tk=photoKeyOf(to,k.slice(pre.length)), v=c.value;
        const n=s.count(tk);
        n.onsuccess=function(){if(!n.result){s.put(v,tk);s.delete(k)}};
      }
      c.continue();
    };
    return null;
  }).then(function(){return true},function(){return false});
}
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
