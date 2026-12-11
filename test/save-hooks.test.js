/* The one place that hears about every save (core/store.js saveHook), audit D3.

   data/sync.js used to put its own save() over the store's from outside
   (save=function(){…}): one more file doing the same and the two wrappers
   decide between themselves in load order which one runs. Now there is a
   registry, and nothing reassigns save. Checked on the real files:
     - 'before' hooks run ahead of the write, 'after' ones behind it, with
       whether it was written, in the order they were added;
     - a hook that throws stops neither the write nor the other hooks;
     - inside a bulk write the hooks still run for each step, the write once;
     - a refused write (storage full) reaches the after-hooks as false;
     - with data/sync.js loaded, a save stamps a changed tracked field and
       schedules a sync — the job of the wrapper it replaced;
     - no file of public/js assigns to save.

     node test/save-hooks.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

function boot(files,opt){
  const mem={}, timers=[];
  const ctx={console,Date,Math,JSON,Promise,
    setTimeout:(f,ms)=>{timers.push(f);return timers.length},clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{if(opt&&opt.full)throw new Error('QuotaExceededError');mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB'};
  vm.createContext(ctx);
  const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},save,saveHook,bulkWrite,KEY,CL:typeof CL==="function"?CL:null};',ctx);
  return {X:ctx.__x,mem,timers};
}
const CORE=['public/js/core/dates.js','public/js/core/store.js'];

t('before-hooks run ahead of the write, after-hooks behind it with the result, in order',()=>{
  const {X,mem}=boot(CORE), log=[];
  X.saveHook('before',()=>log.push('b1:'+(X.KEY in mem)));
  X.saveHook('before',()=>log.push('b2'));
  X.saveHook('after',ok2=>log.push('a1:'+ok2+':'+(X.KEY in mem)));
  ok(X.save()===true,'save did not say it wrote');
  is(log,['b1:false','b2','a1:true:true']);
});

t('a hook that throws stops neither the write nor the other hooks',()=>{
  const {X,mem}=boot(CORE), log=[];
  X.saveHook('before',()=>{throw new Error('boom')});
  X.saveHook('before',()=>log.push('b'));
  X.saveHook('after',()=>{throw new Error('boom')});
  X.saveHook('after',()=>log.push('a'));
  ok(X.save()===true&&X.KEY in mem,'the write did not happen');
  is(log,['b','a']);
});

t('inside a bulk write the hooks run for every step and the state is written once at the end',()=>{
  const {X,mem}=boot(CORE); let before=0, after=0, writes=0;
  X.saveHook('before',()=>before++); X.saveHook('after',()=>after++);
  let last=null;
  X.bulkWrite(()=>{X.save();last=mem[X.KEY];X.save();ok(mem[X.KEY]===last,'a step wrote inside the bulk write')});
  ok(before===3&&after===3,'hooks ran '+before+'/'+after+' times for 2 steps and the closing save');
  ok(X.KEY in mem,'the bulk write was not saved at its end');
});

t('a refused write reaches the after-hooks as false and save says false',()=>{
  const {X}=boot(CORE,{full:true}); const got=[];
  X.saveHook('after',w=>got.push(w));
  ok(X.save()===false,'save said it wrote into full storage');
  is(got,[false]);
});

t('saveHook refuses a wrong slot or a non-function instead of losing it',()=>{
  const {X}=boot(CORE); let threw=0;
  try{X.saveHook('later',()=>{})}catch(e){threw++}
  try{X.saveHook('after',null)}catch(e){threw++}
  is(threw,2);
});

t('with data/sync.js loaded a save stamps the change and schedules a sync (what the old wrapper did)',()=>{
  const {X,mem,timers}=boot(CORE.concat(['public/js/core/private.js','public/js/data/api.js','public/js/data/sync.js']));
  ok(!/save=function/.test(fs.readFileSync(path.join(ROOT,'public/js/data/sync.js'),'utf8')),'sync.js still wraps save');
  X.CL().token='t';X.CL().user={handle:'ivan',name:'Ivan'};   // a sync is scheduled only for an account
  X.save();                                    // the baseline the next change is compared with
  const n=timers.length;
  X.ST.settings.trainRemind=false;             // a tracked setting switched off
  X.save();
  ok(timers.length>n,'no sync was scheduled after a save');
  const st=JSON.parse(mem[X.KEY]);
  ok(st.stamps&&Object.keys(st.stamps).some(k=>/trainRemind/.test(k)),'the switched-off setting was not stamped: '+JSON.stringify(st.stamps||null).slice(0,200));
});

t('no file of public/js assigns to save — the registry is the only way in',()=>{
  const bad=[];
  (function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p);continue}
    if(!/\.js$/.test(f))continue;
    const s=fs.readFileSync(p,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    if(/(^|[^.\w$])save\s*=(?!=)/m.test(s))bad.push(path.relative(ROOT,p));
  }})(path.join(ROOT,'public','js'));
  is(bad,[],'files that reassign save():');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
