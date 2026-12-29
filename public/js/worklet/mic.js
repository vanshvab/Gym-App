/* OVERHUMAN — the microphone's samples, handed to the page (ui/voice-mic.js) in blocks. An AudioWorklet module: it runs
   on the sound thread, is loaded by addModule() when someone speaks, and keeps nothing. */
class OhMic extends AudioWorkletProcessor{
  constructor(){super();this.b=new Float32Array(2048);this.n=0}
  process(inputs){
    const x=inputs[0]&&inputs[0][0];
    if(x)for(let i=0;i<x.length;i++){
      this.b[this.n++]=x[i];
      if(this.n===this.b.length){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(2048);this.n=0}
    }
    return true;
  }
}
registerProcessor('oh-mic',OhMic);
