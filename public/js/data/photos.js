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
/* A camera file, scaled so its longest side is PHOTO_EDGE, as a JPEG blob. */
function photoShrink(file){
  return new Promise(function(res,rej){
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=function(){
      const k=Math.min(1,PHOTO_EDGE/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);
      c.toBlob(function(b){b?res(b):rej(new Error('encode'))},'image/jpeg',PHOTO_Q);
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
      if(!b){img.hidden=true;return}
      const u=URL.createObjectURL(b);
      img.onload=function(){URL.revokeObjectURL(u)};
      img.src=u;
    });
  });
}
