/* OVERHUMAN — the 18+ check on the phone, before a photo is shared.

   Ivan, 15 Dec 2026: «Контент 18+ має присікатись. Так само і поширені фото
   користувачами.» Every photo other people can see is checked twice: here,
   and on the server (worker/moderation.js), which is the check that counts —
   a modified client can skip this one, nobody can skip that one. This one
   saves the person a wait and an upload: a photo that is clearly sexual or
   nude is not sent at all, and they are told why, kindly.

   The model is NSFWJS's MobileNetV2 (MIT, Infinite Red; weights from
   nsfw_model, MIT — LICENSES.md), run with TensorFlow.js (Apache-2.0), both
   vendored in public/js/vendor: no CDN. It is loaded only when a photo is
   about to be shared — the first time costs ~4 MB — and the service worker
   keeps the files after that first use, the way it keeps any file the app
   fetched (sw.js, network first, then the cache). It reads a picture as five
   scores that add up to 1: drawing, hentai, neutral, porn, sexy. What blocks
   is decided in domain/photo-nsfw.js, with the numbers and why.

   If the model cannot be loaded (offline the first time, an old phone) the
   photo goes on to the server, which decides alone: this check never stops
   a person for its own failure.

     photoCheck(dataUrl) → {verdict:'ok'|'block'|'skip', scores?}
     phcRefusal()        → the kind explanation, in a sheet                 */

const PHC_WORKER='js/nsfw-worker.js';                 // the model runs there, so the screen never stands still
const PHC_WAIT=30000;                                 // ms: a phone slower than this leaves the photo to the server
const PHC_CLASSES=['drawing','hentai','neutral','porn','sexy'];   // the model's output order (nsfwjs NSFW_CLASSES)
let PHC=null, PHCN=0;                                 // the worker, kept after its first photo; the last question's number

function phcImage(dataUrl){
  return new Promise(function(res,rej){const i=new Image();i.onload=function(){res(i)};i.onerror=function(){rej(new Error('image'))};i.src=dataUrl});
}
/* The five scores for one picture. */
async function phcScores(dataUrl){
  const img=await phcImage(dataUrl), c=document.createElement('canvas');
  c.width=img.naturalWidth;c.height=img.naturalHeight;
  const x=c.getContext('2d');x.drawImage(img,0,0);
  const px=x.getImageData(0,0,c.width,c.height), id=++PHCN, w=PHC||(PHC=new Worker(PHC_WORKER));
  const v=await new Promise(function(res,rej){
    const end=function(f,a){clearTimeout(late);w.removeEventListener('message',said);w.removeEventListener('error',broke);f(a)};
    const said=function(e){if(e.data.id===id)end(e.data.v?res:rej,e.data.v||new Error(e.data.err))};
    /* One that broke or hangs is thrown away: the next photo starts a new one. */
    const broke=function(){w.terminate();if(PHC===w)PHC=null;end(rej,new Error('worker'))};
    const late=setTimeout(broke,PHC_WAIT);
    w.addEventListener('message',said);w.addEventListener('error',broke);
    w.postMessage({id:id,img:px},[px.data.buffer]);
  });
  const s={};PHC_CLASSES.forEach(function(k,i){s[k]=v[i]});
  return s;
}
async function photoCheck(dataUrl){
  let s;
  try{s=await phcScores(dataUrl)}catch(e){return {verdict:'skip'}}
  return {verdict:nsfwVerdict(s),scores:s};
}

/* The explanation: what was not shared, why, what is fine, and where to
   appeal (DSA Art. 17). A choice-free popup: one button. */
function phcRefusal(){
  sheet('<div class="phcsheet">'+uiStack('<h3>'+esc(t('body.mod.title'))+'</h3>',
    '<p class="sm">'+esc(t('body.mod.why'))+'</p>',
    '<p class="sm">'+esc(t('body.mod.fine'))+'</p>',
    '<p class="sm muted">'+esc(t('body.mod.kept'))+'</p>',
    '<p class="tiny muted">'+esc(t('body.mod.appeal',{mail:'hello@overhuman.app'}))+'</p>',
    uiBtn(t('body.mod.ok'),'closeSheet()','primary'))+'</div>');
}
