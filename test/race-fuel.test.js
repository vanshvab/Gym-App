/* OVERHUMAN — food for a start (domain/race-fuel.js)

   The expected values are worked out by hand from the published numbers, not read off the code:
     on the way      fuelAdvice's bands (Jeukendrup 2014); over 60 g/h only with a trained stomach (Jeukendrup 2017);
                     30 g/h is the floor from 90 min (Thomas, Erdman, Burke 2016); an ultra run over 6 h starts at
                     50 g/h untrained (Tiller 2019: 30–50)
     the days before over 90 min: 2 days at 10 g/kg (Burke 2011: 10–12 for 36–48 h); 60–90 min: 1 day at 7
     the last meal   2 g/kg, 3 h before (inside 1–4 g/kg, 1–4 h)
     fluid, sodium   500 ml an hour; 575 mg a litre → 287.5 mg an hour, written in tens: 290
   The person who runs 100 km in 14 h at 75 kg, starting 06:00, is worked out line by line below.            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const D=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,isFinite,Number,String,Object,Array,JSON};vm.createContext(ctx);
const T='2026-05-01';
vm.runInContext(`
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const dayGap=(a,b)=>Math.round((new Date(b+'T00:00:00Z')-new Date(a+'T00:00:00Z'))/86400000);
const today=()=>'${T}';let ST={food:{log:[]},activities:[],cal:{}};let SAVED=0;const save=()=>{SAVED++};let AT=1000;const stampAt=()=>++AT;
const MEMO={};const stMemo=(k,a,f)=>f();
const calList=()=>Object.keys(ST.cal).map(k=>ST.cal[k]);const calGet=id=>ST.cal[id]&&!ST.cal[id].off?ST.cal[id]:null;
const calOrder=(a,b)=>a.date<b.date?-1:1;let KG=75;const trendSeries=()=>[{date:today(),trend:KG}];const trendAt=s=>s.length?s[0].trend:null;
const actSport=x=>x;let LOG=[];const addFood=o=>{const e=Object.assign({id:'e'+LOG.length},o);ST.food.log.push(e);LOG.push(e);return e};
`+fs.readFileSync(path.join(D,'fuel.js'),'utf8')+fs.readFileSync(path.join(D,'race-fuel.js'),'utf8')+
`;globalThis.X={rfBand,rfPlan,rfLoadDays,rfDayKind,rfTargets,rfEdit,rfRace,rfWrite,rfWritten,rfTested,rfGut,rfGutPlan,rfRemind,rfRemindFrom,rfRemindFor,rfRemindOn,get ST(){return ST},set KG(v){KG=v}};`,ctx);
const X=ctx.X;
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const ultra={id:'r1',date:'2026-05-16',t:360,sport:'run',name:'',dur:840,dist:100};

t('carbs an hour by length: 50 min nothing, 75 min 30, 2 h 30–60, an ultra run 30–60 starting at 50',()=>{
  is(X.rfBand(50,'run',false),{lo:0,hi:0,def:0});
  is(X.rfBand(75,'run',false),{lo:30,hi:30,def:30});
  is(X.rfBand(120,'bike',false),{lo:30,hi:60,def:60});
  is(X.rfBand(840,'run',false),{lo:30,hi:60,def:50});
  is(X.rfBand(840,'bike',false),{lo:30,hi:60,def:60},'a ride of 14 h is not the ultra-run rule');
});
t('a trained stomach opens up to 90 g an hour, never an untrained one',()=>{
  is(X.rfBand(840,'run',true),{lo:30,hi:90,def:60});
  is(X.rfBand(240,'bike',true).hi,90);
  is(X.rfBand(120,'bike',true).hi,60,'up to 2.5 h the band stays at 60 (Jeukendrup 2014)');
});
t('the days before: over 90 min two days at 10 g/kg, 60–90 min one day at 7, under 60 none',()=>{
  is(X.rfLoadDays(ultra,75),[{date:'2026-05-14',gkg:[10,12],g:750},{date:'2026-05-15',gkg:[10,12],g:750}]);
  is(X.rfLoadDays(Object.assign({},ultra,{dur:75}),75),[{date:'2026-05-15',gkg:[7,12],g:525}]);
  is(X.rfLoadDays(Object.assign({},ultra,{dur:50}),75),[]);
});
t('100 km in 14 h at 75 kg: 50 g, 500 ml, 290 mg an hour; breakfast 150 g at 03:00; 700 g on the way',()=>{
  const P=X.rfPlan({race:ultra,kg:75});
  is(P.gph,50);is(P.ml,500);is(P.na,288);
  const pre=P.rows.find(r=>r.k==='pre');is([pre.t,pre.g],[180,150]);
  const hours=P.rows.filter(r=>r.k==='hour');is(hours.length,14);is(hours[0].t,360);is(hours[13].t,360+13*60);
  is(P.tot,{g:700,ml:7000,na:4060,kcal:2800});
  is(P.dayG,850,'150 + 700 is over 8 g/kg (600) for a day of more than 4 h');
});
t('a 2 h 30 race ends with half an hour: the last row is half of an hour',()=>{
  const P=X.rfPlan({race:{id:'x',date:'2026-05-16',t:600,sport:'bike',dur:150,dist:75},kg:70});
  const h=P.rows.filter(r=>r.k==='hour');is(h.length,3);is([h[2].g,h[2].ml],[30,250]);is(P.tot.g,150);
});
t('what the person chose stays inside the band; fluid inside 400–800',()=>{
  is(X.rfPlan({race:ultra,kg:75,gph:120}).gph,60,'untrained: no more than 60');
  is(X.rfPlan({race:ultra,kg:75,gph:120,gut:true}).gph,90);
  is(X.rfPlan({race:ultra,kg:75,gph:10}).gph,30);
  is(X.rfPlan({race:ultra,kg:75,ml:2000}).ml,800);
});
t('stops at 25, 50 and 75 km of 100 in 14 h: at 3.5 h each, carry 175 g and 1750 ml to the next',()=>{
  const P=X.rfPlan({race:ultra,kg:75,stops:[{km:50,n:'B'},{km:25,n:'A'},{km:75,n:'C'},{km:120,n:'past the finish'}]});
  const s=P.rows.filter(r=>r.k==='stop');
  is(s.map(x=>[x.km,x.t,x.n]),[[25,570,'A'],[50,780,'B'],[75,990,'C']]);
  is(s.map(x=>x.carry),[{g:175,ml:1750,h:3.5},{g:175,ml:1750,h:3.5},{g:175,ml:1750,h:3.5}]);
});
t('gels of 25 and bars of 40 make up 50 an hour: whole pieces, and the race adds up within one piece',()=>{
  const P=X.rfPlan({race:ultra,kg:75,kit:[{n:'Gel',c:25},{n:'Bar',c:40}]});
  const h=P.rows.filter(r=>r.k==='hour');
  h.forEach(r=>{const g=r.items.reduce((s,i)=>s+i.c*i.q,0);is(g,r.g,'the hour is its pieces')});
  if(Math.abs(P.tot.g-700)>40)throw new Error('total '+P.tot.g+' is more than a bar off 700');
  is(h[0].items,[{n:'Gel',c:25,q:1},{n:'Bar',c:40,q:1}],'hour 1: a gel and a bar (65 is nearer 50 than 25)');
});
t('the days around the start, only while the goal is on',()=>{
  X.ST.cal.r1=Object.assign({kind:'race',off:false,skip:false},ultra);
  is(X.rfDayKind('2026-05-16'),null,'off: nothing changes');
  X.rfEdit({on:true,cal:'r1'});
  is(['2026-05-16','2026-05-15','2026-05-14','2026-05-13','2026-05-02','2026-05-01','2026-05-17','2026-05-18'].map(X.rfDayKind),
    ['race','load','load','calm','calm',null,'calm',null]);
});
t('targets: a cut held at maintenance, 750 g on a loading day, 850 g on race day; protein kept',()=>{
  const g={kcal:2200,p:160,f:60,c:240}, m={kcal:2700,p:160,f:70,c:300};
  is(X.rfTargets('2026-05-10',g,m),{kcal:2700,p:160,f:60,c:365,rf:'calm'},'500 kcal back as 125 g of carbs');
  is(X.rfTargets('2026-05-15',g,m),{kcal:4240,p:160,f:60,c:750,rf:'load'});
  is(X.rfTargets('2026-05-16',g,m).c,850);
  is(X.rfTargets('2026-05-10',g,null),Object.assign({},g,{rf:'calm'}),'not on a cut: as it was');
  is(X.rfTargets('2026-04-01',g,m),g,'a month before: untouched');
  const none={kcal:0,p:0,f:0,c:0};is(X.rfTargets('2026-05-15',none,null),none,'no targets yet: none are made up');
});
t('written into the diary once: every piece at its hour, marked with the race',()=>{
  X.rfEdit({kit:[{n:'Gel',c:25},{n:'Bar',c:40}]});
  const n=X.rfWrite({meal:'On the way',name:it=>it.n||'Carbs'});
  const log=X.ST.food.log.filter(e=>e.rf==='r1');
  is(n,log.length);if(!n)throw new Error('nothing written');
  is(log[0].date,'2026-05-16');is(log[0].t,360);
  const g=log.reduce((s,e)=>s+e.g,0), P=X.rfPlan({race:X.rfRace(),kg:75,kit:[{n:'Gel',c:25},{n:'Bar',c:40}]});is(g,P.tot.g,'the diary holds the plan\'s grams');
  is(X.rfWrite({meal:'x',name:()=>'x'}),0,'a second tap writes nothing');
});
t('tested: a food eaten on a day with a long session, before today',()=>{
  X.ST.activities.push({date:'2026-04-20',type:'run',dur:150},{date:'2026-04-22',type:'run',dur:40});
  X.ST.food.log.push({date:'2026-04-20',name:'gel '},{date:'2026-04-22',name:'Gel'});
  is(X.rfTested('Gel'),1,'the 40-min run is not long');
  is(X.rfGut([{n:'Gel',c:25}]),{long:1,fed:1});
});

/* The stomach's days, worked out from the race date 2026-05-16 by hand: TEST_BY 7 → 05-09; low FODMAP 6 days → 05-10 to
   05-15 (Lis 2018: 6 days); little fibre 2 days → 05-14 to 05-15; a start as a workout, 1 day → 05-15. */
t('the stomach plan: dates for a main start, easier food only when it acts up, one light day for a workout start',()=>{
  const P=X.rfGutPlan(ultra,{trouble:false,untested:2});
  is(P.map(x=>x.k),['test','fibre','morning','way','heat','sos','pain']);
  is(P[0],{k:'test',from:'',to:'2026-05-09',n:2});
  is(P[1],{k:'fibre',from:'2026-05-14',to:'2026-05-15'});
  is(P[3].every,20);
  const Q=X.rfGutPlan(ultra,{trouble:true,untested:0});
  is(Q.map(x=>x.k),['low','fibre','morning','way','heat','sos','pain'],'nothing to test when every food was tried');
  is(Q[0],{k:'low',from:'2026-05-10',to:'2026-05-15'});
  const W=X.rfGutPlan(Object.assign({},ultra,{prio:'train',dur:100,dist:20}),{});
  is(W.find(x=>x.k==='fibre'),{k:'fibre',from:'2026-05-15',to:'2026-05-15'});
  const S=X.rfGutPlan(Object.assign({},ultra,{dur:45,dist:10}),{});
  is(S.map(x=>x.k),['fibre','morning','sos','pain'],'a 45-min start: no eating on the way, no heat line');
});
t('a start run as a workout is not loaded for',()=>{
  is(X.rfLoadDays(Object.assign({},ultra,{prio:'train'}),75),[]);
  is(X.rfLoadDays(Object.assign({},ultra,{prio:'second'}),75).length,2,'one on the way for a result still is');
});
/* Reminders: first at 20 min, every 20; at 60 g and 500 ml an hour a third of an hour is 20 g and 166.7 → 170 ml. */
t('reminders: at 20, 40, 60 min, once each, never for minutes already passed',()=>{
  const o={gph:60,ml:500,first:20,every:20,items:['Gel','Bar']};
  let m=null,x;
  x=X.rfRemind(m,19*60,o);is(x.cue,null);m=x.mem;
  x=X.rfRemind(m,20*60,o);is(x.cue,{n:1,g:20,ml:170,item:'Gel'});m=x.mem;
  x=X.rfRemind(m,21*60,o);is(x.cue,null,'not twice for one moment');m=x.mem;
  x=X.rfRemind(m,40*60+5,o);is(x.cue,{n:2,g:20,ml:170,item:'Bar'});m=x.mem;
  x=X.rfRemind(m,95*60,o);is(x.cue.n,4,'after a gap (screen off) one reminder, the 4th at 80 min, not the 3rd and the 4th');
  const mid=X.rfRemindFrom(50*60,o);is(mid,{n:1});
  is(X.rfRemind(mid,55*60,o).cue,null,'opened again at 50 min: the one of 40 min is not said');
  is(X.rfRemind(mid,60*60,o).cue.n,3);
  is(X.rfRemindFrom(5*60,o),{n:-1});
});
/* Thomas 2016: nothing under 45 min, 30–60 g/h from 1 h; so a session of unknown length is reminded from 75 min at the
   band's floor, 30 g/h = 10 g a reminder, with sips and no ml; a calendar session of 50 min never. */
t('what a recording is reminded of: the race plan on its day, a planned long ride, an open run from 75 min, never a short one or a swim',()=>{
  X.ST.food.race=null;
  is(X.rfRemindOn(),true,'on until switched off');
  const ride=X.rfRemindFor({sport:'bike',min:180,date:'2026-05-01'});
  is(ride,{gph:60,ml:500,first:20,every:20,items:[]},'3 h planned: 30–60, 60 by default');
  is(X.rfRemindFor({sport:'run',min:null,date:'2026-05-01'}),{gph:30,ml:null,first:75,every:20,items:[]},'not planned: from the 75th minute, 30 g, sips');
  is(X.rfRemindFor({sport:'run',min:50,date:'2026-05-01'}),null,'a planned 50-min jog: nothing');
  is(X.rfRemind(null,75*60,{gph:30,ml:null,first:75,every:20,items:[]}).cue,{n:1,g:10,ml:null,item:null});
  is(X.rfRemindFor({sport:'swim',min:120,date:'2026-05-01'}),null);
  X.ST.cal.r1={id:'r1',date:'2026-05-16',t:360,sport:'run',kind:'race',dur:840,dist:100};
  X.rfEdit({on:true,cal:'r1',kit:[{n:'Gel',c:25}]});
  is(X.rfRemindFor({sport:'run',min:null,date:'2026-05-16'}),{gph:50,ml:500,first:20,every:20,items:['Gel']},'race day: the plan\'s 50 g');
  X.rfEdit({remind:false});
  is(X.rfRemindFor({sport:'run',min:null,date:'2026-05-16'}),null,'switched off: nothing');
  is(X.ST.food.race.remind,false,'off is stored as a value');
});
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
