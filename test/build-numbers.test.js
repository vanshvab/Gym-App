/* OVERHUMAN — the numbers of the workout builder (domain/workout-build.js), 30 Dec:
   a ready easy run asked for a walk, 90 minutes became a minute and a half, a sprint over three times the threshold was refused. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const PAGE=[...fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8').matchAll(/<script src="js\/([^"]+)"/g)].map(m=>m[1]);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','data/ex-images.js'].concat(PAGE.filter(f=>/^domain\/(?!food-)/.test(f)));
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,TextEncoder,TextDecoder,Uint8Array,DataView,setTimeout,clearTimeout,URL,navigator:{languages:['en-US']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
ctx.globalThis=ctx;vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;({stwLong,stwClock,stwCheck,stwFlat,stwFromTpl,STW_TPL,trnWatts,today,blank,set ST(v){ST=v}})',ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message))}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got  '+x+'\n want '+y)};

t('figures alone in a field of minutes are minutes, seconds come after a colon',()=>{
  is(['5','45','59','60','90','120','180','1:30','0:45','1:30:00','3,5'].map(A.stwLong),[300,2700,3540,3600,5400,7200,10800,90,45,5400,210]);
  is(['','0','abc','3:75',null].map(A.stwLong),[null,null,null,null,null]);
});
t('a pace is still read the way it is typed: 430 is 4:30, 90 is 1:30 per 100 m',()=>is(['430','90'].map(A.stwClock),[270,90]));

/* Friel's run zones in percent of threshold speed: recovery under 78, aerobic 78–88; an interval of zone 5b 104–111. */
t('a ready easy run is a run: with a threshold of 5:00 /km no part is slower than 8:20 /km, the endurance part is 5:45 to 6:25',()=>{
  const pace=p=>Math.round(300/(p/100));
  Object.keys(A.STW_TPL).filter(k=>A.STW_TPL[k].sports.includes('run')).forEach(k=>A.stwFlat(A.stwFromTpl(k,'run').steps).forEach(s=>{
    if(pace(s.tgt.lo)>500)throw new Error(k+' '+s.k+': '+pace(s.tgt.lo)+' s/km')}));
  const w=A.stwFlat(A.stwFromTpl('endurance','run').steps).find(s=>s.k==='work').tgt;is([pace(w.hi),pace(w.lo)],[345,385]);
  const r=A.stwFlat(A.stwFromTpl('recovery','run').steps)[0].tgt;if(!(r.hi<78))throw new Error('recovery is not under the aerobic zone: '+r.hi);
  const v=A.stwFlat(A.stwFromTpl('vo2','run').steps).find(s=>s.k==='work').tgt;if(!(v.lo>=104&&v.hi<=111))throw new Error('intervals '+v.lo+'–'+v.hi);
});
t('a ready endurance swim is at the easy pace of a swim plan, 80–88 % of the critical speed',()=>{
  const w=A.stwFlat(A.stwFromTpl('endurance','swim').steps).find(s=>s.k==='work').tgt;is([w.lo,w.hi],[80,88])});
const one=(sport,m,p)=>({sport,steps:[{id:'a',k:'work',dur:{t:'time',v:10},tgt:{m,lo:p,hi:p}}]});
t('a sprint of 1200 W is a workout for a threshold of 200 W; a pulse or a pace six times the threshold is a slip',()=>{
  is([A.stwCheck(one('bike','power',600)),A.stwCheck(one('bike','power',1000)),A.stwCheck(one('bike','power',1001)),A.stwCheck(one('bike','hr',600)),A.stwCheck(one('run','pace',600))],[[],[],['target'],['target'],['target']])});
t('a trainer is still told no more than three times the threshold',()=>{
  A.ST=Object.assign(A.blank(),{thr:{p:{id:'p',kind:'power',sport:'bike',v:200,from:'2026-01-01',at:1,src:'typed',off:false}}});
  const w=one('bike','power',600);
  is(A.trnWatts({pos:{i:0,sec:1},flat:[{s:w.steps[0]}],load:100,x:{sport:'bike',date:'2026-12-30'}}),600)});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
