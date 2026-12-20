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

const PHC_TF='js/vendor/tfjs-4.22.0/tf.min.js';
const PHC_MODEL='js/vendor/nsfwjs-4.4.0/mobilenet_v2/model.json';
const PHC_SIZE=224;                                   // the model's input, pixels a side (nsfwjs)
const PHC_CLASSES=['drawing','hentai','neutral','porn','sexy'];   // the model's output order (nsfwjs NSFW_CLASSES)
let PHC=null;                                         // the loading, once: Promise of the model, or null after a failure

function phcScript(src){
  return new Promise(function(res,rej){
    if(typeof tf!=='undefined')return res();
    /* tf.min.js assigns the global regeneratorRuntime in strict mode and, when
       it does not exist yet, falls back to Function("r", …) — which the app's
       Content-Security-Policy (no unsafe-eval) refuses, and the whole library
       stops loading. Declared first, the assignment simply succeeds. */
    if(!('regeneratorRuntime' in window))window.regeneratorRuntime=undefined;
    const s=document.createElement('script');s.src=src;s.async=true;
    s.onload=function(){res()};s.onerror=function(){rej(new Error('tfjs'))};
    document.head.appendChild(s);
  });
}
function phcLoad(){
  if(PHC)return PHC;
  PHC=phcScript(PHC_TF).then(async function(){
    try{tf.enableProdMode()}catch(e){}
    /* WebGL where the phone has it, else the CPU: a 224-px picture takes a
       fraction of a second either way. */
    try{await tf.setBackend('webgl')}catch(e){}
    if(tf.getBackend()!=='webgl'){try{await tf.setBackend('cpu')}catch(e){}}
    await tf.ready();
    return tf.loadLayersModel(PHC_MODEL);
  });
  PHC.catch(function(){PHC=null});
  return PHC;
}
function phcImage(dataUrl){
  return new Promise(function(res,rej){const i=new Image();i.onload=function(){res(i)};i.onerror=function(){rej(new Error('image'))};i.src=dataUrl});
}
/* The five scores for one picture, as nsfwjs reads it: pixels to 0–1, the
   whole frame resized to 224 × 224 (bilinear, corners aligned). */
async function phcScores(dataUrl){
  const model=await phcLoad(), img=await phcImage(dataUrl);
  const out=tf.tidy(function(){
    const px=tf.browser.fromPixels(img).toFloat().div(tf.scalar(255));
    return model.predict(tf.image.resizeBilinear(px,[PHC_SIZE,PHC_SIZE],true).reshape([1,PHC_SIZE,PHC_SIZE,3]));
  });
  const v=await out.data();out.dispose();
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
