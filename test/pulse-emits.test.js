/* data/pulse.js tells, ui/pulse-ui.js shows (audit D1, step 2).

   The poll used to toast and redraw from inside data/. Now pulse() only counts
   and emits; the banner and the badges listen. Checked on the real files with
   api() answering as the worker does (/api/pulse: requests, unread, invites,
   last), on a script context like the page's:
     - the first answer is not news (primed false), a later one is, and says
       what was seen before (lastSeen) so the banner never repeats a message;
     - changed is true only when a count moved;
     - no answer (offline) emits nothing and changes nothing;
     - signed out, nothing is asked;
     - a listener that throws stops neither the others nor the poll;
     - ui/pulse-ui.js listens to 'pulse' and paints from it.

     node test/pulse-emits.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;const Q=[];
const t=(n,f)=>Q.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

function boot(answers,signed){
  const mem={};let i=0;const asked=[];
  const ctx={console,Date,Math,JSON,Promise,Intl,setTimeout,clearTimeout,setInterval:()=>0,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem(){}},
    navigator:{userAgent:'x'},atob:s=>Buffer.from(s,'base64').toString('binary')};
  vm.createContext(ctx);
  const src=['public/js/core/dates.js','public/js/core/store.js','public/js/core/last-seen.js','public/js/data/pulse.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+`
;globalThis.__x={pulse,onData,get PULSE(){return PULSE}};
function signedIn(){return ${signed!==false}}
function CL(){return{}}
async function api(route){globalThis.__asked.push(route);const a=globalThis.__ans.shift();if(a&&a.__offline)throw new Error('offline');return a}`,ctx);
  ctx.__asked=asked;ctx.__ans=answers.slice();
  return{X:ctx.__x,asked};
}
const A=(r,u,v,last)=>({requests:r,unread:u,invites:v,last});

t('the first answer primes, a later one is news with what was seen before',async()=>{
  const {X}=boot([A(0,1,0,{id:'m1',name:'Oksana',body:'hi',handle:'oks'}),A(0,2,0,{id:'m2',name:'Oksana',body:'again',handle:'oks'})]);
  const got=[];X.onData('pulse',p=>got.push(p));
  await X.pulse();await X.pulse();
  is(got.length,2);
  is([got[0].primed,got[0].lastSeen,got[0].changed],[false,null,true],'first');
  is([got[1].primed,got[1].lastSeen,got[1].last.id,got[1].was.unread],[true,'m1','m2',1],'second');
  is(X.PULSE.unread,2);
});

t('changed only when a count moved',async()=>{
  const {X}=boot([A(1,0,0,null),A(1,0,0,null),A(1,0,1,null)]);
  const got=[];X.onData('pulse',p=>got.push(p.changed));
  await X.pulse();await X.pulse();await X.pulse();
  is(got,[true,false,true]);
});

t('no answer emits nothing and keeps the counts; signed out asks nothing',async()=>{
  const {X}=boot([A(2,0,0,null),{__offline:1}]);
  const got=[];X.onData('pulse',p=>got.push(p));
  await X.pulse();await X.pulse();
  is(got.length,1);is(X.PULSE.requests,2,'counts lost on a failed poll');
  const out=boot([A(1,1,1,null)],false);const g2=[];out.X.onData('pulse',p=>g2.push(p));
  await out.X.pulse();
  is([out.asked.length,g2.length],[0,0]);
});

t('a listener that throws stops neither the others nor the poll',async()=>{
  const {X}=boot([A(0,1,0,null),A(0,3,0,null)]);
  const got=[];X.onData('pulse',()=>{throw new Error('boom')});X.onData('pulse',p=>got.push(p.was.unread));
  await X.pulse();await X.pulse();
  is(got,[0,1]);
});

t('ui/pulse-ui.js listens to the pulse and paints from it; data/pulse.js draws nothing',()=>{
  const ui=fs.readFileSync(path.join(ROOT,'public/js/ui/pulse-ui.js'),'utf8');
  ok(/onData\('pulse',function\(p\)\{[\s\S]*?toast\([\s\S]*?pulsePaint\(p\.changed\)/.test(ui),'the banner and the badges do not listen to the pulse');
  const d=fs.readFileSync(path.join(ROOT,'public/js/data/pulse.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  ok(!/document\.|window\.|toast\(|render\(\)|sheet\(|\$\(/.test(d),'data/pulse.js still touches the screen');
  const idx=fs.readFileSync(path.join(ROOT,'public/index.html'),'utf8');
  ok(idx.indexOf('js/data/pulse.js')>0&&idx.indexOf('js/ui/pulse-ui.js')>idx.indexOf('js/data/pulse.js'),'pulse-ui.js does not load after data/pulse.js');
});

(async()=>{
  for(const [n,f] of Q){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
