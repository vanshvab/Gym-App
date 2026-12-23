/* OVERHUMAN — the 18+ model, off the main thread

   TensorFlow.js and NSFWJS's MobileNetV2 (data/body-photocheck.js says why, and what becomes of the scores). On the
   page itself they held the screen still while the model was built: Ivan, 22 Dec, after picking a profile photo:
   «Зависло». Here the screen stays free.

   The page posts {id, img: ImageData}; the answer is {id, v: [five scores]} or {id, err}. */

/* tf.min.js assigns this global in strict mode and, where it does not exist yet, falls back to Function("r", …), which
   the app's Content-Security-Policy refuses. Declared first, the assignment simply succeeds. */
self.regeneratorRuntime=undefined;
importScripts('vendor/tfjs-4.22.0/tf.min.js');
const NSW_SIZE=224;                                   // the model's input, pixels a side (nsfwjs)
let NSW=null;
function nswLoad(){
  if(!NSW)NSW=(async function(){
    try{tf.enableProdMode()}catch(e){}
    try{await tf.setBackend('webgl')}catch(e){}
    if(tf.getBackend()!=='webgl')await tf.setBackend('cpu');
    await tf.ready();
    return tf.loadLayersModel(new URL('vendor/nsfwjs-4.4.0/mobilenet_v2/model.json',self.location.href).href);
  })();
  NSW.catch(function(){NSW=null});
  return NSW;
}
/* As nsfwjs reads a picture: pixels to 0–1, the whole frame resized to 224 × 224 (bilinear, corners aligned). */
self.onmessage=async function(e){
  const id=e.data.id;
  try{
    const model=await nswLoad();
    const out=tf.tidy(function(){
      const px=tf.browser.fromPixels(e.data.img).toFloat().div(tf.scalar(255));
      return model.predict(tf.image.resizeBilinear(px,[NSW_SIZE,NSW_SIZE],true).reshape([1,NSW_SIZE,NSW_SIZE,3]));
    });
    const v=Array.from(await out.data());out.dispose();
    postMessage({id:id,v:v});
  }catch(x){postMessage({id:id,err:String(x&&x.message||x)})}
};
