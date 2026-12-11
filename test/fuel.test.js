/* OVERHUMAN — fuel around one session (brain plan P4, docs/brain-spec.md §4.3)

   The rules, from the sources (the independent side):
     during, under 60 min                      nothing
     a gym session up to 90 min                nothing (Henselmans 2022)
     60–90 min    easy: nothing; hard (≥ 70 load per hour): 30 g/h
     90–150 min   easy 30 g/h, hard 60 g/h     (Jeukendrup 2014)
     over 150 min 60–90 g/h                    (Jeukendrup 2014)
     before       1–4 g/kg in the 1–4 h before (Burke 2011)
     after        next session under 8 h: 1.0–1.2 g/kg an hour; else none */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx={console,Math,isFinite};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','domain','fuel.js'),'utf8')+';globalThis.F={fuelAdvice,carbsVsScience,FUEL};',ctx);
const {fuelAdvice,carbsVsScience}=ctx.F;
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const during=o=>fuelAdvice(o).during.gPerH;

t('50 min: nothing during',()=>is(during({durMin:50,loadPerHour:120}),[0,0]));
t('75 min at 80 an hour: 30 g/h; easy at 50 an hour: nothing',()=>{
  is(during({durMin:75,loadPerHour:80}),[30,30]);
  is(during({durMin:75,loadPerHour:50}),[0,0]);
  is(during({durMin:75,loadPerHour:70}),[30,30],'70 is the edge, included');
  is(during({durMin:75,loadPerHour:69}),[0,0]);
});
t('120 min: easy 30 g/h, hard 60 g/h',()=>{
  is(during({durMin:120,loadPerHour:40}),[30,30]);
  is(during({durMin:120,loadPerHour:90}),[60,60]);
});
t('the 90 and 150 min edges belong to the 90–150 band',()=>{
  is(during({durMin:90,loadPerHour:40}),[30,30]);
  is(during({durMin:150,loadPerHour:40}),[30,30]);
  is(during({durMin:151,loadPerHour:40}),[60,90]);
});
t('180 min: 60–90 g/h',()=>is(during({durMin:180}),[60,90]));
t('an 80-min gym session: nothing during, however hard',()=>is(during({durMin:80,loadPerHour:150,gym:true}),[0,0]));
t('after: next session in 6 h → 1.0–1.2 g/kg an hour; in 20 h or unknown → none',()=>{
  is(fuelAdvice({durMin:120,nextInH:6}).after,{gPerKgH:[1,1.2]});
  is(fuelAdvice({durMin:120,nextInH:6,kg:80}).after,{gPerKgH:[1,1.2],gPerH:[80,96]});
  is(fuelAdvice({durMin:120,nextInH:20}).after,null);
  is(fuelAdvice({durMin:120}).after,null);
  is(fuelAdvice({durMin:120,nextInH:8}).after,null,'8 h is no longer "under 8"');
});
t('before: 1–4 g/kg, in grams when the weight is known',()=>{
  is(fuelAdvice({durMin:120}).before,{gPerKg:[1,4]});
  is(fuelAdvice({durMin:120,kg:80}).before,{gPerKg:[1,4],g:[80,320]});
});
t('no duration, zero or nonsense → null, never a guess',()=>{
  is(fuelAdvice({}),null);is(fuelAdvice({durMin:0}),null);is(fuelAdvice({durMin:'x'}),null);is(fuelAdvice(),null);
});
t('carbohydrate against the science for the kind: 250 g at 80 kg on a training day is 3.1 of 5–7, under',()=>{
  is(carbsVsScience(250,'train',80),{gkg:3.1,lo:5,hi:7,under:true});
  is(carbsVsScience(480,'train',80),{gkg:6,lo:5,hi:7,under:false});
  is(carbsVsScience(250,'train',0),null);is(carbsVsScience(250,'nope',80),null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
