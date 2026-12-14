/* A test that measures time or frames runs alone (scripts/run-tests.js, @serial).

   What went wrong (12 Dec): tr-engine's 400 ms budget and logger-keyboard's
   frame-by-frame glide went red in merge-queue batches and green alone — run
   next to two other browsers they measured the load. The fix is not to try
   again until green (that hides real timing bugs) but to measure where nothing
   else runs. Checked with the real runner on probe files:
     - a file marked @serial in its first lines starts only after every other
       file has finished, and nothing runs beside it;
     - unmarked files still run in parallel;
     - a @serial file that fails is reported as failed — once, not retried;
     - the two tests that went red carry the mark.

     node test/run-tests-serial.test.js */
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'serial-'));
const LOG=path.join(dir,'log');
/* Each probe writes when it starts and ends. "Alone" is read from those times: no other probe's
   interval overlaps a @serial one. (13 Dec, 23:xx: a shared "how many are running" counter file,
   read and rewritten by three probes at once, lost an update under load and made this test red.) */
const probe=(name,ms,serial,failIt)=>{
  const f=path.join(dir,name+'.test.js');
  fs.writeFileSync(f,`/* probe${serial?'\n   @serial: measures time':''} */
const fs=require('fs'),L=${JSON.stringify(LOG)};
fs.appendFileSync(L,'start ${name} '+Date.now()+'\\n');
setTimeout(()=>{fs.appendFileSync(L,'end ${name} '+Date.now()+'\\n');
console.log('${failIt?'FAIL probe':'PASS probe'}');console.log('\\n${failIt?'0 passed, 1 failed':'1 passed, 0 failed'}');process.exit(${failIt?1:0})},${ms});`);
  return f;
};
const files=[probe('a',1500),probe('b',1500),probe('0timed',600,true),probe('0timed2',600,true),probe('c',1500)];
const r=spawnSync(process.execPath,[path.join(ROOT,'scripts','run-tests.js'),...files],
  {cwd:ROOT,encoding:'utf8',env:Object.assign({},process.env,{JOBS:'3',SKIP_DEPS_WRITE:'1'}),timeout:60000});
const lines=fs.readFileSync(LOG,'utf8').trim().split('\n').map(l=>l.split(' '));
const at=(k,n)=>+(lines.find(l=>l[0]===k&&l[1]===n)||[])[2];

t('each @serial file starts after every other file has ended, and runs alone — two of them one after the other',()=>{
  for(const name of ['0timed','0timed2']){
    const s=lines.find(l=>l[0]==='start'&&l[1]===name);
    ok(s,name+' never ran: '+r.stdout);
    ok(['a','b','c'].every(x=>at('end',x)<=+s[2]),name+' started while others ran: '+lines.map(l=>l.join(' ')).join(' / '));
  }
  const names=['a','b','c','0timed','0timed2'];
  for(const name of ['0timed','0timed2'])for(const o of names.filter(x=>x!==name)){
    const overlap=at('start',name)<at('end',o)&&at('start',o)<at('end',name);
    ok(!overlap,o+' ran beside '+name+': '+lines.map(l=>l.join(' ')).join(' / '));
  }
});
t('the files without the mark still run in parallel',()=>{
  const starts=['a','b','c'].map(x=>at('start',x)), ends=['a','b','c'].map(x=>at('end',x));
  ok(Math.min(...ends)>Math.max(...starts.slice(0,2)),'a and b did not overlap: '+lines.map(l=>l.join(' ')).join(' / '));
});
t('a @serial file that fails is reported failed, once — not tried again',()=>{
  fs.writeFileSync(LOG,'');
  const f=probe('timedbad',100,true,true);
  const r2=spawnSync(process.execPath,[path.join(ROOT,'scripts','run-tests.js'),f],
    {cwd:ROOT,encoding:'utf8',env:Object.assign({},process.env,{SKIP_DEPS_WRITE:'1'}),timeout:30000});
  ok(r2.status===1&&/1 failed/.test(r2.stdout),'not reported failed: '+r2.stdout);
  ok(fs.readFileSync(LOG,'utf8').split('\n').filter(l=>/^start/.test(l)).length===1,'it ran more than once');
});
t('the two tests that went red under load carry the mark',()=>{
  for(const f of ['test/tr-engine.test.js','test/logger-keyboard.test.js'])
    ok(/^\s*@serial:/m.test(fs.readFileSync(path.join(ROOT,f),'utf8').split('\n').slice(0,40).join('\n')),f+' is not @serial');
});
fs.rmSync(dir,{recursive:true,force:true});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
