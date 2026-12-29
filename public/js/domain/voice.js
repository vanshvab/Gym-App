/* OVERHUMAN — a recording of speech, as numbers: when to stop, what to send

   voxGate(rate)          hears each block: how loud it is, whether that is speech, when the sentence is over
   voxCut(blocks, gate)   the speech itself, the silence before and after it left out
   voxDown(x, rate)       any rate → 16 000 a second, which is what the recogniser takes
   voxWav(x)              a WAV of it (one channel, 16 bits), as base64

   The iPhone's own recorder makes mp4; the recogniser's documentation shows WAV, so WAV is made here.
   Layer rule: files under domain/ never touch the DOM. */
const VOX_RATE=16000;                               // @source S496
const VOX={max:30,quiet:1.8,none:12,start:.15,pad:.3,loud:3,least:.004,taps:16};  // @source S496
/* push(block) → {level 0..1, on: speech now, end: '' | 'quiet' | 'none' | 'max'} */
function voxGate(rate){
  const g={floor:.01,spoke:0,first:-1,last:-1,t:0,heard:false};
  g.push=function(b){
    let s=0;for(let i=0;i<b.length;i++)s+=b[i]*b[i];
    const rms=Math.sqrt(s/b.length), dt=b.length/rate, at=g.t;
    /* the room: falls to a quiet block quickly, rises slowly, so a fan is the room and a word is not */
    g.floor=rms<g.floor?g.floor*.7+rms*.3:g.floor*(1+.15*dt);
    const on=rms>Math.max(VOX.least,g.floor*VOX.loud);
    g.t+=dt;
    if(on){if(g.first<0||!g.heard&&at-g.last>.5){g.first=at;g.spoke=0}g.spoke+=dt;g.last=g.t;if(g.spoke>=VOX.start)g.heard=true}
    const end=g.t>=VOX.max?'max':g.heard&&g.t-g.last>=VOX.quiet?'quiet':!g.heard&&g.t>=VOX.none?'none':'';
    return{level:Math.max(0,Math.min(1,(Math.log10(Math.max(rms,1e-5))+2.6)/2)),on:on,end:end};
  };
  return g;
}
function voxCut(blocks,g,rate){
  let n=0;blocks.forEach(function(b){n+=b.length});
  const x=new Float32Array(n);n=0;blocks.forEach(function(b){x.set(b,n);n+=b.length});
  if(!g.heard)return x;
  return x.subarray(Math.max(0,Math.floor((g.first-VOX.pad)*rate)),Math.min(n,Math.ceil((g.last+VOX.pad)*rate)));
}
/* A windowed sinc: what is above 8 kHz is taken out before the samples are thinned, or it would come back as noise. */
function voxDown(x,rate){
  if(rate===VOX_RATE)return x;
  const k=rate/VOX_RATE, out=new Float32Array(Math.floor(x.length/k)), cut=Math.min(1,1/k), half=VOX.taps/cut;
  for(let i=0;i<out.length;i++){
    const c=i*k, a=Math.max(0,Math.ceil(c-half)), z=Math.min(x.length-1,Math.floor(c+half));
    let s=0,w=0;
    for(let j=a;j<=z;j++){
      const d=j-c, p=Math.PI*d*cut, h=(d===0?1:Math.sin(p)/p)*(.5+.5*Math.cos(Math.PI*d/half));
      s+=x[j]*h;w+=h;
    }
    out[i]=w?s/w:0;
  }
  return out;
}
function voxWav(x){
  const b=new Uint8Array(44+x.length*2), v=new DataView(b.buffer), put=function(i,s){for(let k=0;k<s.length;k++)b[i+k]=s.charCodeAt(k)};
  put(0,'RIFF');v.setUint32(4,36+x.length*2,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,VOX_RATE,true);v.setUint32(28,VOX_RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,x.length*2,true);
  for(let i=0;i<x.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,x[i]))*32767,true);
  let s='';for(let i=0;i<b.length;i+=8190)s+=btoa(String.fromCharCode.apply(null,b.subarray(i,i+8190)));   // a multiple of 3: the pieces join
  return s;
}
