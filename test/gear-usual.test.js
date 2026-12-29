/* OVERHUMAN — what gear usually gives and when to check it (GEAR_USUAL, domain/gear.js; screens in ui/screen-gear.js)
   Ivan, 29 Dec: «щоб розуміти, коли його міняти … коли точити, міняти сноуборд … все повинно бути професійно».
   The expected ranges are typed here from the sources of docs/science/sources.md S741, not read off the module. The rides are
   the Garmin history of test/fixtures/made/garmin.json, added up here by a plain filter.
     node test/gear-usual.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8')).acts;
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','core/gear-keep.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/sport-map.js','domain/snow-runs.js','domain/act-merge.js','domain/gear.js','data/sync.js'];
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

/* rides of the file, by hand: each bike ride with its moment */
const RIDES=REAL.filter(a=>a.type==='bike'&&a.dist>0).sort((a,b)=>(a.date+a.t<b.date+b.t?-1:1)), at=a=>a.date+'T'+a.t;
const put=l=>{l.forEach(a=>A.ST.activities.push(Object.assign({id:'r'+a.ext},JSON.parse(JSON.stringify(a)))));A.save()};
const km=l=>l.reduce((s,a)=>s+(a.dist||0),0);
const setClock=w=>{NOW=new Date(w+':00').getTime()};
t('the ranges are the sources\' own: chain 3 500–6 000 km dry, 300–1 000 km in mud; a wet day from 1 mm; tyres 3 000–5 000 km; running shoes 500–800 km; boots 50–100 days; wax every 3–6 days',()=>{
  const U=A.GEAR_USUAL, r=k=>U[k]&&[U[k].m,U[k].lo,U[k].hi];
  is(r('bike/chain'),['km',3500,6000]);is(U['bike/chain'].by.mud,{lo:300,hi:1000});is(r('snowboots'),['days',50,100]);is(r('bike/tyre'),['km',3000,5000]);is(r('runshoes'),['km',500,800]);
  is(r('snowboard@wax'),['days',3,6]);is(r('ski@wax'),['days',3,6]);is(r('bike/cassette'),['chains',2,3]);
  is(r('snowboard@service'),['season',1,2]);is(U.WET,1);
});
t('a range is never one figure: low under high, both above nought',()=>{
  Object.keys(A.GEAR_USUAL).forEach(k=>{const u=A.GEAR_USUAL[k];if(u.m)ok(u.lo>0&&u.lo<u.hi,k)});
});
t('a part takes the line of the bike it is on, a care of a part takes its part\'s, a care of a board its own',()=>{
  fresh();const b=A.gearAdd({kind:'bike',name:'Gravel'}), ch=A.gearAddPart(b,{kind:'chain',from:''}), pads=A.gearAddPart(b,{kind:'pads',from:''});
  const chk=A.gearAddCare(ch,{kind:'check',every:{m:'km',v:3000}});
  is(A.gearUsual(A.gearGet(ch)).lo,3500);is(A.gearUsual(A.gearGet(ch)).alt,{lo:300,hi:1000},'no ride known: both are said');is(A.gearUsual(A.gearGet(chk)).hi,6000);is(A.gearUsual(A.gearGet(pads)).tip,'Pads');
  const sb=A.gearAdd({kind:'snowboard',name:'Board'}), wax=A.gearAddCare(sb,{kind:'wax',every:{m:'days',v:4}}), edge=A.gearAddCare(sb,{kind:'edge'});
  is(A.gearUsual(A.gearGet(wax)).m,'days');is(A.gearUsual(A.gearGet(edge)).tip,'Edge');
  is(A.gearUsual(A.gearGet(sb)),null,'a board itself has no distance to wear out by');
});
/* The phone's rain log has the shape core/weather-place.js keeps ({date:{p mm, h hours}}); there is no recorded one, so the
   wet days are named here: the days of the first rides of the file. */
const wetLog=days=>{ctx.wxMine=()=>({wet:days})};
t('the chain\'s line follows the rides themselves: wet days of the rain log wear it like mud, worked out by hand',()=>{
  fresh();wetLog({});const L=RIDES.slice(0,20);put(L);
  const b=A.gearAdd({kind:'bike',name:'Road'});A.gearAssign(L.map(a=>'e:'+a.ext),b);
  setClock('2026-12-31T12:00');const ch=A.gearAddPart(b,{kind:'chain',from:L[0].date}), ty=A.gearAddPart(b,{kind:'tyre',from:L[0].date});
  const u0=A.gearUsual(A.gearGet(ch));is([u0.lo,u0.hi,u0.alt],[3500,6000,{lo:300,hi:1000}],'no day known: both are said');
  const wet=[L[0].date,L[3].date], log={};L.forEach(a=>{log[a.date]={p:wet.indexOf(a.date)>=0?4.2:0.3,h:24}});wetLog(log);
  const wk=km(L.filter(a=>wet.indexOf(a.date)>=0)), f=wk/km(L), lo=Math.round(1/((1-f)/3500+f/300)/100)*100, hi=Math.round(1/((1-f)/6000+f/1000)/100)*100;
  const u=A.gearUsual(A.gearGet(ch));is([u.lo,u.hi],[lo,hi]);is([u.mix.hard,u.mix.n],[L.filter(a=>wet.indexOf(a.date)>=0).length,L.length]);
  ok(u.lo<3500&&u.lo>300,'between the two');is(A.gearUsual(A.gearGet(ty)).lo,3000,'the tyres stay as they were');
  const dry={};L.forEach(a=>{dry[a.date]={p:0,h:24}});wetLog(dry);is([A.gearUsual(A.gearGet(ch)).lo,A.gearUsual(A.gearGet(ch)).hi],[3500,6000],'all dry: the road range');
  wetLog({});
});
t('gravel, cyclocross and mountain rides count as off the road, indoor rides as dry',()=>{
  is(['gravel_cycling','cyclocross','mountain_biking','indoor_cycling','road_biking'].map(g=>A.gearCond({type:'bike',gt:g,date:'2026-01-01'})),['off','off','off','dry','']);
  is(A.gearCond({type:'spin',gt:'',date:'2026-01-01'}),'dry');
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
t('chains in turn: chain 1, then chain 2, then chain 1 again; each counts only the rides it was on, added up by hand from the file',()=>{
  fresh();const L=RIDES.slice(0,30), T1=at(L[10]), T2=at(L[20]);put(L);setClock(at(L[0]).slice(0,10)+'T00:00');
  const b=A.gearAdd({kind:'bike',name:'Road'});A.gearAssign(L.map(a=>'e:'+a.ext),b);
  const c1=A.gearAddPart(b,{kind:'chain',from:'',name:'Ланцюг 1'}), c2=A.gearAddPart(b,{kind:'chain',name:'Ланцюг 2',queue:true});
  is(A.gearParts(b).now.map(x=>x.id),[c1],'the second chain waits, it is not on the bike');is(A.gearQueue(b).map(x=>x.id),[c2]);
  setClock('2026-12-31T12:00');
  ok(A.gearRotate(c1,c2,T1),'rotate 1');ok(A.gearRotate(c2,c1,T2),'rotate 2');
  const on1=L.filter(a=>at(a)<T1||at(a)>=T2), on2=L.filter(a=>at(a)>=T1&&at(a)<T2);
  near(A.gearUsed(c1).km,km(on1));near(A.gearUsed(c2).km,km(on2));
  is(A.gearQueue(b).map(x=>x.id),[c2]);is(A.gearParts(b).now.map(x=>x.id),[c1]);
  ok(!A.gearRotate(c1,c2,at(L[5])),'a turn before the last one is refused');
});
t('a groupset moves to another bike with its chain; the chain keeps what it did on the first bike and adds the second',()=>{
  fresh();const L=RIDES.slice(0,20), T=at(L[12]);put(L);setClock('2026-12-31T12:00');
  const b1=A.gearAdd({kind:'bike',name:'One'}), b2=A.gearAdd({kind:'bike',name:'Two'});
  A.gearAssign(L.filter(a=>at(a)<T).map(a=>'e:'+a.ext),b1);A.gearAssign(L.filter(a=>at(a)>=T).map(a=>'e:'+a.ext),b2);
  const gs=A.gearAddPart(b1,{kind:'groupset',from:'',name:'105'}), ch=A.gearAddPart(b1,{kind:'chain',from:'',set:gs}), ty=A.gearAddPart(b1,{kind:'tyre',from:''});
  is(A.gearGet(ch).set,gs);is(A.gearGet(ty).set,'','a tyre is not part of a groupset');
  ok(A.gearMove(gs,b2,T));
  is(A.gearHost(A.gearGet(ch)),b2,'the chain went with the groupset');is(A.gearHost(A.gearGet(ty)),b1,'the tyre stayed');
  near(A.gearUsed(ch).km,km(L));near(A.gearUsed(ty).km,km(L.filter(a=>at(a)<T)));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
