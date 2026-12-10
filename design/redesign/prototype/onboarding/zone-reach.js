/* Which emphasis zones a place can carry at all: for every zone muscle, how many movements of the real catalogue train
   it directly with what the place has — compound / isolation. A zone needs, for each of its muscles, at least three
   different movements (an emphasis is 3–4 visits a week; the same movement every visit is the "excessive sameness"
   end of the variation evidence) and, where the catalogue has compounds for the muscle at all, at least one.
     node zone-reach.js --repo /path/to/Gym-App [--json] */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=require('./stations.js');
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};
const REPO=arg('--repo')||path.resolve(__dirname,'../../../..'), ROOT=path.join(REPO,'public/js');
const t=fs.readFileSync(path.join(REPO,'test/domain.test.js'),'utf8');
const FILES=eval(t.slice(t.indexOf('const FILES=')+12,t.indexOf('];',t.indexOf('const FILES='))+1));
const mem={},ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;this.__x={FOCUS,allEx:allEx(),mn};',ctx);
const X=ctx.__x, PLACES={'Великий зал':S.PRESET.big,'Невеликий зал':S.PRESET.small,'Домашній зал':S.PRESET.garage,
  'Гантелі й лава':['dumbbell','bench','incline'],'Гантелі':['dumbbell'],'Гуми':['bands'],'Турнік і бруси':S.PRESET.street,'Нічого':[]};
const NEED=3, out={};
for(const pl in PLACES){out[pl]={};
  for(const z in X.FOCUS){const row=X.FOCUS[z].mus.map(m=>{
      const all=X.allEx.filter(e=>e.pri&&e.pri[0]===m), can=all.filter(e=>S.available({name:e.en||e.name||e.n,eq:e.eq},PLACES[pl]));
      const comp=can.filter(e=>e.t==='compound').length, hasComp=all.some(e=>e.t==='compound');
      return{m,uk:X.mn(m),n:can.length,comp,iso:can.length-comp,ok:can.length>=NEED&&(!hasComp||comp>=1)}});
    out[pl][z]={ok:row.every(r=>r.ok),row}}}
if(process.argv.includes('--json'))console.log(JSON.stringify(out));
else{const zs=Object.keys(X.FOCUS);console.log(''.padEnd(16)+zs.map(z=>z.padEnd(22)).join(''));
  for(const pl in out)console.log(pl.padEnd(16)+zs.map(z=>((out[pl][z].ok?'✓ ':'✗ ')+out[pl][z].row.map(r=>r.n+'('+r.comp+'/'+r.iso+')').join(' ')).padEnd(22)).join(''))}
