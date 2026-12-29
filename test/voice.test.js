/* OVERHUMAN — a recording of speech: when it ends, what is sent (public/js/domain/voice.js)
   Expected values from the WAV format (RIFF, 44-byte header) and from the tones made here, by hand.
     node test/voice.test.js   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const c={console,btoa,Math};vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/domain/voice.js'),'utf8').replace(/^(const|let) /gm,'var '),c);
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
const tone=(hz,rate,sec,a)=>Float32Array.from({length:Math.round(rate*sec)},(_,i)=>a*Math.sin(2*Math.PI*hz*i/rate));
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);
/* blocks of 2048 as the worklet sends them; plan: [[seconds, loudness], …] */
function run(plan,rate){
  const x=[].concat(...plan.map(([s,a])=>Array.from(tone(200,rate,s,a)))), g=c.voxGate(rate), blocks=[];
  for(let i=0;i+2048<=x.length;i+=2048){const b=Float32Array.from(x.slice(i,i+2048));blocks.push(b);const r=g.push(b);if(r.end)return{end:r.end,t:g.t,g,blocks}}
  return{end:'',t:g.t,g,blocks};
}
const R=48000, Q=.0008;
t('a voice stays as it was, a hiss above 8 kHz does not come back as noise',()=>{
  for(const rate of [48000,44100,24000]){
    const v=c.voxDown(tone(1000,rate,.5,.5),rate), h=c.voxDown(tone(11000,rate,.5,.5),rate).slice(200,-200);
    ok(Math.abs(v.length-8000)<=1,rate+': '+v.length+' samples in half a second');ok(Math.abs(rms(v)-.3536)<.01,rate+': voice '+rms(v));ok(rms(h)<.02,rate+': hiss '+rms(h));
  }
});
t('the WAV says what it is: one channel, 16 bits, 16 000 a second',()=>{
  const b=Buffer.from(c.voxWav(Float32Array.from([0,1,-1,.5].concat(Array(9000).fill(0)))),'base64');
  ok(b.length===44+9004*2);ok(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,16)==='WAVEfmt '&&b.toString('latin1',36,40)==='data');
  ok(b.readUInt32LE(4)===b.length-8&&b.readUInt16LE(20)===1&&b.readUInt16LE(22)===1&&b.readUInt32LE(24)===16000&&b.readUInt32LE(28)===32000&&b.readUInt16LE(34)===16&&b.readUInt32LE(40)===18008);
  ok(b.readInt16LE(44)===0&&b.readInt16LE(46)===32767&&b.readInt16LE(48)===-32767&&b.readInt16LE(50)===16383);
});
t('it ends 1.8 s after the last word, and a pause to think is not the end',()=>{
  const r=run([[.5,Q],[1,.1],[1.2,Q],[1,.1],[5,Q]],R);
  ok(r.end==='quiet'&&Math.abs(r.t-(.5+1+1.2+1+1.8))<.15,r.end+' at '+r.t);
});
t('nobody speaks: it ends by itself and says there was no speech; so does a click',()=>{
  for(const p of [[[20,Q]],[[1,Q],[.05,.3],[20,Q]]]){const r=run(p,R);ok(r.end==='none'&&Math.abs(r.t-12)<.1,r.end+' at '+r.t)}
});
t('a voice from the first moment is heard, and thirty seconds are the most',()=>{
  const s=run([[1,.1],[4,Q]],R);ok(s.end==='quiet'&&Math.abs(s.t-2.8)<.15,s.end+' '+s.t);
  const long=run(Array.from({length:60},(_,i)=>i%2?[.2,Q]:[.9,.1]),R);ok(long.end==='max'&&long.t<30.1,long.end+' '+long.t);
});
t('a fan in the room is the room, not a voice',()=>{const r=run([[1,.012],[1,.15],[4,.012]],R);ok(r.end==='quiet'&&r.t<4.2,r.end+' at '+r.t)});
t('only the speech is sent, with a little before and after',()=>{
  const r=run([[3,Q],[1,.1],[5,Q]],R), x=c.voxCut(r.blocks,r.g,R);ok(Math.abs(x.length/R-1.6)<.15,x.length/R+' s');ok(Math.abs(rms(x)-.0559)<.004,"loudness "+rms(x));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
