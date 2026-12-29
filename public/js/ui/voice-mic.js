/* OVERHUMAN — the microphone, one sentence at a time (ui/screen-say.js and the owner's check, ui/screen-voice.js)

   Ivan, 28 Dec 2026: the phone's own recogniser is out, «тоді підключаю під цей мікрофон Whisper». The phone records up
   to 30 s, stops by itself after a pause, makes a WAV (domain/voice.js) and sends it to our server (worker/voice.js).

   The microphone is let go of the moment the sentence ends, before anything is sent. The sound lives in this file's
   memory between the two and nowhere else: not in the state, a draft, a log or a cache. */
let MIC=null;
const micCan=()=>typeof window!=='undefined'&&!!(window.AudioContext&&window.AudioWorkletNode&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
/* o: {live() the microphone is on, level(0..1, speech), done({wav,sec}|null)} — null: no speech in it, or fail(key).
   Called inside the tap: Safari starts sound only there. */
async function micStart(o){
  micStop();
  if(!micCan()){o.fail('say.errNone');return}
  const me={o:o,blocks:[],gate:null,ctx:null,stream:null,timer:0};MIC=me;
  try{
    sndMic(true);me.ctx=new AudioContext();const up=me.ctx.resume();
    /* the sound thread's module loads while the phone opens the microphone, not after it: one wait instead of two
       (Ivan, 29 Dec: «швидше повинен вмикатися мікрофон») */
    const mod=me.ctx.audioWorklet.addModule('js/worklet/mic.js');mod.catch(function(){});
    const s=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(MIC!==me){s.getTracks().forEach(function(x){x.stop()});return}
    me.stream=s;await up;await mod;
    if(MIC!==me)return;
    const node=new AudioWorkletNode(me.ctx,'oh-mic');
    me.gate=voxGate(me.ctx.sampleRate);
    node.port.onmessage=function(e){micBlock(me,e.data)};
    me.ctx.createMediaStreamSource(s).connect(node).connect(me.ctx.destination);   // it plays nothing: Safari runs only what is connected
    s.getTracks().forEach(function(x){x.onended=function(){if(MIC===me)micEnd()}});
    me.timer=setTimeout(function(){if(MIC===me&&!me.blocks.length){micStop();o.fail('say.errNone')}},4000);
  }catch(e){
    if(MIC!==me)return;
    const n=e&&e.name;micStop();
    o.fail(n==='NotAllowedError'||n==='SecurityError'?'say.errDenied':n==='NotFoundError'||n==='NotReadableError'||n==='OverconstrainedError'?'say.errMic':'say.errNone');
  }
}
function micBlock(me,b){
  if(MIC!==me)return;
  if(!me.blocks.length)me.o.live();
  me.blocks.push(b);
  const r=me.gate.push(b);
  me.o.level(r.level,r.on);
  if(r.end==='none'){micStop();me.o.done(null)}else if(r.end)micEnd();
}
/* The sentence is over: by a pause, the time, or the person's Done (then even a whisper the gate missed is sent). */
function micEnd(){
  const me=MIC; if(!me)return;
  const rate=me.ctx.sampleRate, x=me.gate&&me.blocks.length?voxDown(voxCut(me.blocks,me.gate,rate),rate):null;
  micStop();
  me.o.done(x&&x.length>=VOX_RATE*.4?{wav:voxWav(x),sec:x.length/VOX_RATE}:null);
}
/* Off, at once, and what was heard is dropped. */
function micStop(){
  const me=MIC; if(!me)return;
  MIC=null;clearTimeout(me.timer);me.blocks=[];
  if(me.stream)me.stream.getTracks().forEach(function(x){x.onended=null;x.stop()});
  if(me.ctx)me.ctx.close().catch(function(){});
  sndMic(false);
}
/* The recording → {text} or {off, …}; a failure on the way is {off:true, reason:'net' | 'down'}. */
async function voiceSend(rec,lang,more){
  try{return await api('ai/voice',{method:'POST',body:Object.assign({wav:rec.wav,lang:lang},more||{})})}
  catch(e){return{off:true,reason:/^(offline|unreachable|timeout)$/.test(e&&e.code)?'net':'down'}}
}
/* Why there are no words, as a sentence. */
function voiceWhy(r){
  if(r.reason==='limit')return aiLimitText(r);
  return t(r.reason==='net'?'say.errNet':r.reason==='consent'?(aiAllOff()?'say.aiConsent':'say.errAsk'):r.reason==='age'?'say.errAge':'say.errDown');
}
/* ---------- how loud ----------
   Three ribbons, one over another, each running sideways at its own pace (index.html .wv): CSS moves them, this file only
   stretches them by the loudness, eased frame by frame, so nothing but transform and opacity ever changes. In silence they
   breathe; with reduced motion they stand still and brighten. */
const WV={v:0,to:0,on:false,raf:0};
const WV_PATH=(function(){
  /* two equal halves, so sliding by one half has no seam */
  const line=function(k,p,a,b){const o=[];for(let i=0;i<=80;i++){const w=i/80*4*Math.PI;o.push((i*10)+' '+(100+96*(a*Math.sin(w*k+p)+b*Math.sin(w*(k+1)+p*1.7))).toFixed(1))}return o};
  const rib=function(k,p,d,a,b){return'M'+line(k,p,a,b).join('L')+'L'+line(k,p+d,a*.35,b*.5).reverse().join('L')+'Z'};
  return[rib(1,0,.8,.78,.22),rib(2,1.1,.9,.62,.2),rib(1,2.4,1.2,.5,.42)];
})();
function micBars(){return'<div class="wv" aria-hidden="true">'+WV_PATH.map(function(d){return'<div><svg viewBox="0 0 800 200" preserveAspectRatio="none"><path d="'+d+'"/></svg></div>'}).join('')+'</div>'}
function micLevel(level){WV.to=level}
function micRun(){
  if(WV.raf||!document.querySelector('.wv'))return;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step=function(now){
    const el=document.querySelector('.wv'); if(!el){WV.raf=0;WV.v=WV.to=0;return}
    if(!MIC)WV.to=0;
    WV.v+=(WV.to-WV.v)*(WV.to>WV.v?.28:.09);
    const v=WV.v, n=now/1000;
    if(calm)el.style.opacity=(.45+.55*v).toFixed(2);
    else el.querySelectorAll('svg').forEach(function(x,i){x.style.transform='scaleY('+(.13+.04*Math.sin(n*1.6+i*1.9)+v*[.86,.74,.58][i]).toFixed(3)+')'});
    WV.raf=requestAnimationFrame(step);
  };
  WV.raf=requestAnimationFrame(step);
}
