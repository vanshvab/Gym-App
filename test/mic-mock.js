/* A microphone for tests: getUserMedia hands over a real audio stream, so the app's own AudioContext, worklet, gate and
   WAV run as they do on a phone; only the sound is made here.

     page.addInitScript(MIC_MOCK)            before the page opens (boot's wire)
     window.__mic={quiet, talk, tail, deny}  seconds of silence, then of a sounding voice, then silence for good;
                                             deny: the DOMException name getUserMedia refuses with
     window.__micLog                         every start and every track that was stopped   */
module.exports=function(){
  window.__micLog=[];window.__mic={quiet:.3,talk:1};
  navigator.mediaDevices.getUserMedia=async function(c){
    window.__micLog.push({start:c});
    /* Safari (WebKit MediaDevices::getUserMedia): no microphone while the page asks for a sound that only plays */
    const as=navigator.audioSession;if(c&&c.audio&&as&&!/^(auto|play-and-record)$/.test(as.type))throw new DOMException('AudioSession category is not compatible with audio capture.','InvalidStateError');
    const m=window.__mic; if(m.deny)throw new DOMException('refused',m.deny);
    const x=new AudioContext(), d=x.createMediaStreamDestination(), g=x.createGain(), o=x.createOscillator();
    await x.resume();
    o.type='sawtooth';o.frequency.value=180;g.gain.value=0;o.connect(g).connect(d);o.start();
    const at=x.currentTime+m.quiet;if(m.talk){g.gain.setValueAtTime(.3,at);g.gain.setValueAtTime(0,at+m.talk)}
    d.stream.getTracks().forEach(function(tr){const s=tr.stop.bind(tr);tr.stop=function(){window.__micLog.push({stop:1});s();x.close().catch(function(){})}});
    return d.stream;
  };
};
