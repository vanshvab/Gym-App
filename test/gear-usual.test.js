/* OVERHUMAN — what gear usually gives and when to check it (GEAR_USUAL, domain/gear.js; screens in ui/screen-gear.js)
   Ivan, 29 Dec: «щоб розуміти, коли його міняти … коли точити, міняти сноуборд … все повинно бути професійно».
   The expected ranges are typed here from the sources of docs/science/sources.md S741, not read off the module. The rides are
   the Garmin history of test/fixtures/made/garmin.json, added up here by a plain filter.
     node test/gear-usual.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8')).acts;
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','core/gear-keep.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/snow-runs.js','domain/act-merge.js','domain/gear.js','data/sync.js'];
let NOW=new Date(2026,4,1,12,0,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,setTimeout,clearTimeout,navigator:{languages:['en-US']},window:{addEventListener(){}},document:{addEventListener(){}},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};

const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const near=(a,b,m)=>{if(!(Math.abs(a-b)<0.011))throw new Error((m||'')+' got '+a+' want '+b)};
const fresh=()=>{A.ST=A.blank();A.ST.sessions=[];A.ST.activities=[];A.save()};

t('the ranges are the sources\' own: chain 3 000–5 000 km, tyres 3 000–5 000 km, running shoes 500–800 km, wax every 3–6 days on snow',()=>{
  const U=A.GEAR_USUAL, r=k=>U[k]&&[U[k].m,U[k].lo,U[k].hi];
  is(r('bike/chain'),['km',3000,5000]);is(r('bike/tyre'),['km',3000,5000]);is(r('runshoes'),['km',500,800]);
  is(r('snowboard@wax'),['days',3,6]);is(r('ski@wax'),['days',3,6]);is(r('bike/cassette'),['chains',2,3]);
  is(r('snowboard@service'),['season',1,2]);
});
t('a range is never one figure: low under high, both above nought',()=>{
  Object.keys(A.GEAR_USUAL).forEach(k=>{const u=A.GEAR_USUAL[k];if(u.m)ok(u.lo>0&&u.lo<u.hi,k)});
});
t('a part takes the line of the bike it is on, a care of a part takes its part\'s, a care of a board its own',()=>{
  fresh();const b=A.gearAdd({kind:'bike',name:'Gravel'}), ch=A.gearAddPart(b,{kind:'chain',from:''}), pads=A.gearAddPart(b,{kind:'pads',from:''});
  const chk=A.gearAddCare(ch,{kind:'check',every:{m:'km',v:3000}});
  is(A.gearUsual(A.gearGet(ch)).lo,3000);is(A.gearUsual(A.gearGet(chk)).hi,5000);is(A.gearUsual(A.gearGet(pads)).tip,'Pads');
  const sb=A.gearAdd({kind:'snowboard',name:'Board'}), wax=A.gearAddCare(sb,{kind:'wax',every:{m:'days',v:4}}), edge=A.gearAddCare(sb,{kind:'edge'});
  is(A.gearUsual(A.gearGet(wax)).m,'days');is(A.gearUsual(A.gearGet(edge)).tip,'Edge');
  is(A.gearUsual(A.gearGet(sb)),null,'a board itself has no distance to wear out by');
});
t('nothing is set by itself: a new part has no reminder until the person chooses one',()=>{
  fresh();const b=A.gearAdd({kind:'bike',name:'Road'}), ch=A.gearAddPart(b,{kind:'chain',from:''});
  is(A.gearCare(ch).length,0);
});
t('an indoor trainer: its own kind, it takes the indoor rides of the file and counts their hours',()=>{
  fresh();const R=REAL.filter(a=>a.type==='spin'), id=A.gearAdd({kind:'trainer',name:'KICKR'});ok(id,'no trainer kind');
  is(A.gearGet(id).sports,['spin']);ok(A.GEAR_KINDS.trainer.care.indexOf('calib')>=0);
  if(R.length){R.forEach(a=>A.ST.activities.push(Object.assign({id:'s'+a.ext},JSON.parse(JSON.stringify(a)))));A.save();
    A.gearAssign(R.map(a=>'e:'+a.ext),id);near(A.gearUsed(id).h,R.reduce((s,a)=>s+a.dur,0)/60)}
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
