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
    me.ctx=new AudioContext();const up=me.ctx.resume();
    const s=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(MIC!==me){s.getTracks().forEach(function(x){x.stop()});return}
    me.stream=s;await up;await me.ctx.audioWorklet.addModule('js/worklet/mic.js');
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
   Nine bars in a box that never changes its size; with reduced motion they only brighten. */
const MIC_BARS=[.35,.55,.8,.95,1,.9,.75,.5,.3];
function micBars(){return'<span class="mcbars" aria-hidden="true">'+MIC_BARS.map(function(){return'<i></i>'}).join('')+'</span>'}
function micLevel(level){
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.mcbars i').forEach(function(b,i){
    if(calm)b.style.opacity=String(.35+.65*level);
    else b.style.transform='scaleY('+(.12+.88*Math.min(1,level*MIC_BARS[i]*(.85+.3*Math.random()))).toFixed(2)+')';
  });
}
/* The question before the first recording: the same words on both screens, asked by the feature that needs it. */
function voiceAskHtml(){return'<div class="syfirst" role="status"><b>'+esc(t('say.vAskT'))+'</b><p>'+esc(t('say.vAskB'))+'</p></div>'}
