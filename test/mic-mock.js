/* A microphone for tests: getUserMedia hands over a real audio stream, so the app's own AudioContext, worklet, gate and
   WAV run as they do on a phone; only the sound is made here.

     page.addInitScript(MIC_MOCK)            before the page opens (boot's wire)
     window.__mic={quiet, talk, tail, deny}  seconds of silence, then of a sounding voice, then silence for good;
                                             deny: the DOMException name getUserMedia refuses with
     window.__micLog                         every start and every track that was stopped   */
module.exports=function(){
  window.__micLog=[];window.__mic={quiet:.3,talk:1};
  const mk=AudioContext.prototype.createMediaStreamSource;
  AudioContext.prototype.createMediaStreamSource=function(st){const n=mk.call(this,st);if(st&&st.__ohSpeak)st.__ohSpeak();return n};
  navigator.mediaDevices.getUserMedia=async function(c){
    window.__micLog.push({start:c});
    /* Safari (WebKit MediaDevices::getUserMedia): no microphone while the page asks for a sound that only plays */
    const as=navigator.audioSession;if(c&&c.audio&&as&&!/^(auto|play-and-record)$/.test(as.type))throw new DOMException('AudioSession category is not compatible with audio capture.','InvalidStateError');
    const m=window.__mic; if(m.deny)throw new DOMException('refused',m.deny);
    const x=new AudioContext(), d=x.createMediaStreamDestination(), g=x.createGain(), o=x.createOscillator();
    await x.resume();
    o.type='sawtooth';o.frequency.value=180;g.gain.value=0;o.connect(g).connect(d);o.start();
    /* the voice starts when the app starts listening, as a person speaks once the microphone is on: from the moment the app
       makes its source of this stream, not from getUserMedia. Timed from getUserMedia, a busy machine (four browsers on one
       runner) let the app's AudioContext and worklet start after the 0.2 + 0.8 s of voice were over, and the app rightly
       heard nothing («Мови не чути»): 3 of 12 runs at once failed so. */
    let said=false;
    const speak=function(){if(said)return;said=true;const at=x.currentTime+m.quiet;if(m.talk){g.gain.setValueAtTime(.3,at);g.gain.setValueAtTime(0,at+m.talk)}};
    d.stream.__ohSpeak=speak;
    d.stream.getTracks().forEach(function(tr){const s=tr.stop.bind(tr);tr.stop=function(){window.__micLog.push({stop:1});s();x.close().catch(function(){})}});
    return d.stream;
  };
};
