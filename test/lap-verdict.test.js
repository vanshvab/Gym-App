/* OVERHUMAN — the verdict after a planned run, ride or swim, interval by interval (ui/screen-act.js actLapAim, actLapVerdict).
   Ivan, 29 Dec: «Роби, звісно» — plan against done, with a short verdict. The two functions are taken out of the screen as
   they are written and run with the real strings (data/strings/act.js); the targets are the planner's own (domain/
   sport-steps.js stwAbs is stood in for by fixed ranges, the same shape: {unit, lo, hi}). Expected by hand.
     node test/lap-verdict.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js'), src=fs.readFileSync(path.join(JS,'ui','screen-act.js'),'utf8');
const fn=n=>{const i=src.indexOf('function '+n+'(');if(i<0)throw new Error('no '+n);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break}return src.slice(i,j+1)};
const S={}, ctx={Math,JSON,Object,String,Number,Array,console,strings:(a,o)=>{S[a]=o},fmtNum:v=>String(v),thrMS:s=>{s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS,'data','strings','act.js'),'utf8'),ctx);
ctx.t=(k,p)=>{const [a,b]=k.split('.');let s=S[a][b][0];if(typeof s!=='string')s=s.other;return s.replace(/\{(\w+)\}/g,(m,x)=>p[x])};
let AIM=null; ctx.stwAbs=()=>AIM;
vm.runInContext(fn('actLapVerdict')+'\n'+fn('actLapAim'),ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const run={sport:'run',date:'2026-12-29'}, step={tgt:'x'};
t('a run step of 4:00–4:10 /km: 1 km in 3:50 is faster, in 4:05 on it, in 4:20 slower',()=>{
  AIM={unit:'m/s',lo:1000/250,hi:1000/240};
  is([230,245,260].map(s=>{const g=ctx.actLapAim({s:s,km:1},step,run);return[g.on,g.dir]}),[[false,1],[true,0],[false,-1]]);
  is(ctx.actLapAim({s:245,km:1},step,run).say,'4:00–4:10')});
t('watts and pulse: over the range is harder, under it easier',()=>{
  AIM={unit:'W',lo:250,hi:270};is([ctx.actLapAim({s:300,pw:280},step,run).dir,ctx.actLapAim({s:300,pw:240},step,run).dir],[1,-1]);
  AIM={unit:'bpm',lo:150,hi:160};is(ctx.actLapAim({s:300,hr:165},step,run).dir,1)});
t('nothing measured says nothing: no on, no direction',()=>{AIM={unit:'W',lo:250,hi:270};is(ctx.actLapAim({s:300},step,run),{say:'250–270',on:null,dir:0})});
t('every interval on target is well paced',()=>is(ctx.actLapVerdict([0,0,0,0]),'Well paced.'));
t('two of five over: that many went harder; one under: easier; both counted when both happened',()=>{
  is(ctx.actLapVerdict([1,0,0,1,0]),'2 went harder than planned.');is(ctx.actLapVerdict([0,0,-1]),'1 went easier than planned.');
  is(ctx.actLapVerdict([0,-1,1]),'1 went harder and 1 easier than planned.')});
t('hard in the first half and easy in the second: started too hard and faded',()=>{
  is(ctx.actLapVerdict([1,0,0,-1]),'Started too hard and faded at the end: begin the first ones a little easier next time.');
  is(ctx.actLapVerdict([1,-1]),'1 went harder and 1 easier than planned.','two intervals are too few to call a fade')});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
