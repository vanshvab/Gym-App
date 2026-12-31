/* OVERHUMAN — a planned workout for the Apple Watch (domain/watch-workout.js)
   The blocks and the numbers are written by hand from the templates (workout-build.js STW_TPL) and three thresholds:
   250 W, a run of 4 m/s (4:10 /km), a swim of 1.2 m/s (1:23 /100 m). What Apple itself takes is checked apart, on a Mac
   (native/ios/watch-check, in .github/workflows/native.yml) with the file this test writes:
     node test/watch-workout.test.js [--write file.json]
   No watch has been held in hand by these tests. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const html=fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8');
/* the page's own order: strings, core and domain, all of them */
const PAGE=[...html.matchAll(/<script src="js\/([^"]+)"/g)].map(m=>m[1]);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','data/strings/cal.js','data/strings/build.js','data/strings/wsend.js','core/private.js','data/ex-images.js'].concat(PAGE.filter(f=>/^domain\/(?!food-)/.test(f)));
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,TextEncoder,TextDecoder,Uint8Array,DataView,setTimeout,clearTimeout,URL,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
ctx.globalThis=ctx;vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;({wtwPlan,wtwList,wtwSet,wtwAutoSet,wtwId,calPut,calSet,calMove,calSkip,calOff,calGet,stwFromTpl,STW_TPL,today,addDays,uid,blank,set ST(v){ST=v},get ST(){return ST}})',ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e&&e.message))}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got  '+x+'\n want '+y)};
const thr=()=>({p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false},
  r:{id:'r',kind:'pace',sport:'run',v:4,from:'2026-01-01',at:1,src:'typed',off:false},s:{id:'s',kind:'css',sport:'swim',v:1.2,from:'2026-01-01',at:1,src:'typed',off:false}});
const fresh=()=>{A.ST=A.blank();A.ST.thr=thr()};fresh();
const X=(sport,steps,x)=>Object.assign({id:'e1',date:'2027-01-04',t:null,sport,src:'stw',name:'Test',steps},x);
const L=(k,sec,x)=>Object.assign({id:k+sec,k,dur:{t:'time',v:sec},tgt:null},x);
/* a plan as short lines: [warm, blocks, cool], a step "w|r sec tgt lo-hi" */
const r3=v=>Math.round(v*1000)/1000;
const line=s=>s&&[s.work?'work':'rec',s.sec!=null?s.sec+' s':s.m!=null?s.m+' m':'open',s.tgt?s.tgt.t+' '+r3(s.tgt.lo)+'-'+r3(s.tgt.hi):'',s.name||''].filter(Boolean).join(' ');
const lines=p=>[line(p.warm),p.blocks.map(b=>[b.n].concat(b.steps.map(line))),line(p.cool)];

/* Each one by hand: percent of the template × the threshold; watts whole, a half goes up. */
const WANT={
  'endurance bike':['rec 600 s power 125-150',[[1,'work 3600 s power 163-188']],'rec 300 s power 125-138'],
  'recovery bike':[null,[[1,'work 1800 s power 113-138']],null],
  'sweetspot bike':['rec 600 s power 138-163',[[3,'work 720 s power 220-233','rec 300 s power 125-138']],'rec 600 s power 125-138'],
  'threshold bike':['rec 600 s power 138-163',[[2,'work 1200 s power 238-250','rec 300 s power 125-138']],'rec 600 s power 125-138'],
  'vo2 bike':['rec 720 s power 138-175',[[5,'work 180 s power 265-300','rec 180 s power 113-150']],'rec 480 s power 125-150'],
  'endurance run':['rec 600 s speed 2.8-3.08',[[1,'work 2400 s speed 3.12-3.48']],'rec 300 s speed 2.6-3.08'],
  'recovery run':[null,[[1,'work 1800 s speed 2.6-3.08']],null],
  'threshold run':['rec 600 s speed 2.8-3.2',[[3,'work 600 s speed 3.88-4','rec 120 s speed 2.4-2.8']],'rec 300 s speed 2.6-3'],
  'vo2 run':['rec 720 s speed 2.8-3.2',[[5,'work 180 s speed 4.2-4.4','rec 180 s speed 2.4-2.8']],'rec 480 s speed 2.6-3'],
  'css swim':['rec 200 m speed 0.9-1.02',[[8,'work 100 m speed 1.14-1.2','rec 20 s']],'rec 200 m speed 0.84-0.96'],
  'easy50 swim':['rec 300 m speed 0.9-1.02',[[10,'work 50 m speed 0.96-1.056','rec 20 s']],'rec 300 m speed 0.84-0.96'],
  'endurance swim':['rec 600 s speed 0.9-1.02',[[1,'work 2400 s speed 0.96-1.056']],'rec 300 s speed 0.84-0.96'],
  'threshold swim':['rec 480 s speed 0.9-1.02',[[5,'work 300 s speed 1.176-1.224','rec 60 s']],'rec 300 s speed 0.84-0.96']};
/* What a watch does of it, repeats counted: the same number by hand. */
const COUNT={'endurance bike':3,'recovery bike':1,'sweetspot bike':8,'threshold bike':6,'vo2 bike':12,'endurance run':3,'recovery run':1,'threshold run':8,'vo2 run':12,'endurance swim':3,'threshold swim':12,'css swim':18,'easy50 swim':22};
const all=[];Object.keys(A.STW_TPL).forEach(k=>A.STW_TPL[k].sports.forEach(sp=>all.push(k+' '+sp)));
all.forEach(key=>t('the watch gets "'+key+'" as written by hand',()=>{
  const [k,sp]=key.split(' '), r=A.wtwPlan(X(sp,A.stwFromTpl(k,sp).steps)); if(!WANT[key])throw new Error('a new template: work its steps out by hand and add them here');
  if(r.err)throw new Error(r.err); is(lines(r.plan),WANT[key]);
}));
t('every template there is has its hand-worked row',()=>is(all.slice().sort(),Object.keys(WANT).sort()));

t('the date and the hour of the plan; a plan with no hour stands at noon',()=>{
  const s=A.stwFromTpl('recovery','bike').steps;
  is(A.wtwPlan(X('bike',s,{t:455})).plan.on,{y:2027,m:1,d:4,h:7,min:35});is(A.wtwPlan(X('bike',s)).plan.on,{y:2027,m:1,d:4,h:12,min:0})});
t('a repeat inside a repeat is written out: Apple\'s block cannot hold a block',()=>{
  /* 2 × (300 s + 3 × (30/30) + 120 s) */
  const p=A.wtwPlan(X('bike',[L('warm',600),{k:'rep',n:2,steps:[L('work',300),{k:'rep',n:3,steps:[L('work',30),L('rest',30)]},L('rest',120)]},L('cool',300)])).plan;
  is(lines(p),['rec 600 s',[[1,'work 300 s'],[3,'work 30 s','rec 30 s'],[1,'rec 120 s','work 300 s'],[3,'work 30 s','rec 30 s'],[1,'rec 120 s']],'rec 300 s'])});
t('steps by distance, until the button, by pulse; a second warm-up says what it is',()=>{
  A.ST.thr.h={id:'h',kind:'hr',sport:'all',v:170,from:'2026-01-01',at:1,src:'typed',off:false};
  const p=A.wtwPlan(X('run',[L('warm',300),L('warm',120),L('work',0,{dur:{t:'dist',v:1000},tgt:{m:'hr',lo:90,hi:95}}),L('rest',0,{dur:{t:'lap',v:0}})])).plan;
  is([p.warm&&line(p.warm),p.blocks.length,line(p.blocks[0].steps[0]),p.blocks[0].steps[1].m,p.blocks[0].steps[1].tgt.t,line(p.blocks[0].steps[2]),p.cool],['rec 300 s',1,'rec 120 s Warm-up',1000,'hr','rec open',null])});
t('one step alone is the work itself, never an empty workout with a warm-up',()=>{is(lines(A.wtwPlan(X('bike',[L('warm',600)])).plan),[null,[[1,'rec 600 s Warm-up']],null])});
t('cadence: beside power it stands in the name, alone it is the target, and a runner\'s is in steps',()=>{
  const cad={cad:{lo:90,hi:95}}, b=A.wtwPlan(X('bike',[L('work',60,Object.assign({tgt:{m:'power',lo:100,hi:104}},cad)),L('work',60,cad)])).plan.blocks[0].steps;
  is(b.map(line),['work 60 s power 250-260 90–95 rpm','work 60 s cad 90-95']);
  is(line(A.wtwPlan(X('run',[L('work',60,{cad:{lo:171,hi:179}})])).plan.blocks[0].steps[0]),'work 60 s cad 171-179')});
t('a target the sport does not take is there in words: 1:22–1:25 /100 m, 4:10–4:18 /km',()=>{
  /* 100 / 1.224 = 81.7 → 1:22; 100 / 1.176 = 85.03 → 1:25; 1000 / 4 = 250 → 4:10; 1000 / 3.88 = 257.7 → 4:18 */
  is(A.wtwPlan(X('swim',A.stwFromTpl('threshold','swim').steps)).plan.blocks[0].steps[0].say,'1:22–1:25 /100 m');
  is(A.wtwPlan(X('run',A.stwFromTpl('threshold','run').steps)).plan.blocks[0].steps[0].say,'4:10–4:18 /km')});
t('a rising step goes as a staircase and says so',()=>{
  const r=A.wtwPlan(X('bike',[L('work',180,{tgt:{m:'power',lo:60,hi:90,ramp:'up'}})]));
  is([r.stairs,r.plan.blocks[0].steps.map(line)],[true,['work 60 s power 150-175','work 60 s power 175-200','work 60 s power 200-225']])});
t('no threshold: refused with the missing one named, never a guess',()=>{A.ST.thr={};const r=A.wtwPlan(X('bike',A.stwFromTpl('vo2','bike').steps));fresh();is([r.err,r.need],['thr','power'])});
t('the same workout keeps its id; a new date, target, name or place in the calendar makes another',()=>{
  const s=A.stwFromTpl('vo2','bike').steps, id=x=>A.wtwPlan(X('bike',s,x)).plan.id, one=id();
  is(id(),one);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(one))throw new Error('not a UUID: '+one);
  A.ST.thr.p.v=251;const w=id();fresh();
  is(new Set([one,w,id({date:'2027-01-05'}),id({t:600}),id({name:'Other'}),id({id:'e2'})]).size,6)});

/* ---------- which ones go ---------- */
const put=(d,tpl)=>A.calPut({date:A.addDays(A.today(),d)},A.stwFromTpl(tpl||'vo2','bike')).id;
const go=()=>A.wtwList('apple',7).map(x=>x.id);
t('nothing goes by itself until it is asked; then every workout of the week ahead does, today to the seventh day',()=>{
  fresh();const a=put(0),b=put(6),c=put(7);is(go(),[]);A.wtwAutoSet('apple',true);is(go(),[a,b]);if(go().includes(c))throw new Error('beyond the week')});
t('one sent by hand goes alone, and one refused stays off while the rest go',()=>{
  fresh();const a=put(1),b=put(2);A.wtwSet(a,'apple',true);is(go(),[a]);A.wtwAutoSet('apple',true);A.wtwSet(a,'apple',false);is(go(),[b]);
  is([A.ST.calSent[a].garmin,typeof A.ST.calSent[a].at],[null,'number'])});
t('skipped, deleted, done or a gym day: not on the watch; put back: on it again',()=>{
  fresh();A.wtwAutoSet('apple',true);const a=put(1);A.calSkip(a,true);is(go(),[]);A.calSkip(a,false);is(go(),[a]);A.calOff(a);is(go(),[]);
  const b=put(0);is(go(),[b]);A.ST.activities=[{id:'r1',type:'bike',date:A.today(),dur:51,src:'garmin'}];A.calSet(b,{fact:{k:'act',id:'r1'}});is(go(),[]);
  A.calPut({date:A.today(),sport:'bike',kind:'easy',dur:60});is(go(),[],'a ride with no steps')});
t('moved within the week it goes under its new day; beyond it, it leaves until then',()=>{
  fresh();A.wtwAutoSet('apple',true);const a=put(1);A.calMove(a,A.addDays(A.today(),3));is(go(),[a]);A.calMove(a,A.addDays(A.today(),9));is(go(),[])});

/* For the Mac: every template, and the harder shapes, with what Apple's own types should make of them. `lost`: the targets
   WorkoutKit does not take for that sport, as it answered on macOS 26 (native.yml, 28 Dec 2026). */
const SWIM_LOST=['speed'];
const at=process.argv.indexOf('--write');
if(at>0){
  fresh();const out=[], add=(key,x,steps,lost)=>out.push({key,plan:A.wtwPlan(x).plan,steps,lost:lost||[]});
  Object.keys(WANT).forEach(key=>{const [k,sp]=key.split(' ');add(key,X(sp,A.stwFromTpl(k,sp).steps,{name:key}),COUNT[key],sp==='swim'?SWIM_LOST:[])});
  add('nested',X('bike',[L('warm',600),{k:'rep',n:2,steps:[L('work',300),{k:'rep',n:3,steps:[L('work',30),L('rest',30)]},L('rest',120)]},L('cool',300)]),18);
  add('distance, open, cadence',X('run',[L('work',0,{dur:{t:'dist',v:1000}}),L('rest',0,{dur:{t:'lap',v:0}}),L('work',60,{cad:{lo:170,hi:180}})]),3);
  fs.writeFileSync(process.argv[at+1],JSON.stringify(out));
}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
