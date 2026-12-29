/* OVERHUMAN — preparing for a bodybuilding show (domain/stage.js)

   The expected values are worked out by hand from the published numbers, not read off the code:
     the phases     show on 2026-06-20, prep 20 weeks: prep from 2026-01-31 (140 days before), peak 06-13..06-19,
                    the way back 06-21..07-18 (28 days)
     the load       5 g/kg untried at 80 kg: 400 g on the 3rd and 2nd day before, half (2.5 g/kg) 200 g the day before;
                    untried at most 8; tried at 7 → the default 7, at most 9; never under 3 nor over 12
     the pace       80 → 78.4 kg in 14 days is 2 % in two weeks, 1 % a week: not flagged; 77.6 is 1.5 %: flagged
     the targets    a cut of 2000 kcal (P 180, C 150, F 70) with maintenance 2600: a load day at 80 kg, 5 g/kg →
                    maintenance first (C 150 + 600/4 = 300), then C 400: kcal 2600 + 100·4 = 3000. A peak day that is
                    not a load day keeps the cut. The show day and the 28 days after: maintenance; day 29: the cut.
   Nothing here may give water or salt: the strings are scanned for an amount of water, salt or sodium.          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const D=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,isFinite,Number,String,Object,Array,JSON};vm.createContext(ctx);
vm.runInContext(`
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const dayGap=(a,b)=>Math.round((new Date(b+'T00:00:00Z')-new Date(a+'T00:00:00Z'))/86400000);
let TODAY='2026-05-01';const today=()=>TODAY;let ST={food:{},cal:{}};let SAVED=0;const save=()=>{SAVED++};let AT=1000;const stampAt=()=>++AT;
const calList=()=>Object.keys(ST.cal).map(k=>ST.cal[k]);const calGet=id=>ST.cal[id]&&!ST.cal[id].off?ST.cal[id]:null;
const calOrder=(a,b)=>a.date<b.date?-1:1;let KG=80;const trendSeries=()=>[{date:today(),trend:KG}];const trendAt=s=>s.length?s[0].trend:null;
`+fs.readFileSync(path.join(D,'stage.js'),'utf8')+
`;globalThis.X={SG,sgGkgBand,sgPhaseOf,sgPhases,sgLoadDays,sgPace,sgPaceHigh,sgTryDay,sgDayKind,sgClashes,stageTheme,sgTargets,sgEdit,sgShow,sgShows,sgOn,
  get ST(){return ST},set TODAY(v){TODAY=v},get SAVED(){return SAVED}};`,ctx);
const X=ctx.X;
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const show={id:'s1',date:'2026-06-20',name:''};

t('the phases of a 20-week prep, counted back from the show',()=>{
  is(X.sgPhaseOf('2026-01-30',show,20),'build');
  is(X.sgPhaseOf('2026-01-31',show,20),'prep');
  is(X.sgPhaseOf('2026-06-12',show,20),'prep');
  is(X.sgPhaseOf('2026-06-13',show,20),'peak');
  is(X.sgPhaseOf('2026-06-19',show,20),'peak');
  is(X.sgPhaseOf('2026-06-20',show,20),'day');
  is(X.sgPhaseOf('2026-06-21',show,20),'back');
  is(X.sgPhaseOf('2026-07-18',show,20),'back');
  is(X.sgPhaseOf('2026-07-19',show,20),null);
  is(X.sgPhases(show,20).map(p=>[p.k,p.from||'',p.to]),[['build','','2026-01-30'],['prep','2026-01-31','2026-06-12'],['peak','2026-06-13','2026-06-19'],['day','2026-06-20','2026-06-20'],['back','2026-06-21','2026-07-18']]);
});
t('the carb load: 5 g/kg untried, front-loaded, the last day at half',()=>{
  is(X.sgLoadDays(show,80,{load:true,gkg:null,tried:0}).map(x=>[x.date,x.gkg,x.g]),[['2026-06-17',5,400],['2026-06-18',5,400],['2026-06-19',2.5,200]]);
  is(X.sgLoadDays(show,80,{load:false}),[],'off: no load days');
});
t('the load amount stays inside 3–12, at most 8 untried, at most 2 over what was tried',()=>{
  is(X.sgGkgBand({gkg:null,tried:0}),{lo:3,hi:8,def:5,g:5,tried:0});
  is(X.sgGkgBand({gkg:11,tried:0}).g,8);
  is(X.sgGkgBand({gkg:1,tried:0}).g,3);
  is(X.sgGkgBand({gkg:null,tried:7}),{lo:3,hi:9,def:7,g:7,tried:7});
  is(X.sgGkgBand({gkg:12,tried:11}).g,12);
  is(X.sgGkgBand({gkg:20,tried:12}).hi,12);
});
t('a pace over 1 % a week is flagged, 1 % is not',()=>{
  is(X.sgPace({now:78.4,then:80}),-1);
  is(X.sgPaceHigh(X.sgPace({now:78.4,then:80})),false);
  is(X.sgPace({now:77.6,then:80}),-1.5);
  is(X.sgPaceHigh(-1.5),true);
  is(X.sgPace({now:80,then:null}),null);
});
t('the practice run falls 28 days before the show',()=>is(X.sgTryDay(show),'2026-05-23'));
t('the targets: no deficit on load days, the show day and 28 days after; carbs up on load days only',()=>{
  X.ST.cal={s1:{id:'s1',date:'2026-06-20',sport:'gym',kind:'race',off:false,skip:false,name:''}};
  X.sgEdit({on:true,cal:'s1',load:true});
  const cut={kcal:2000,p:180,c:150,f:70}, M={kcal:2600};
  is(X.sgTargets('2026-06-18',cut,M),{kcal:3000,p:180,c:400,f:70,sg:'load'});
  is(X.sgTargets('2026-06-19',cut,M).c,300,'the half day: 200 g is under maintenance carbs, maintenance stands');
  is(X.sgTargets('2026-06-15',cut,M),cut,'a peak day without a load keeps the cut');
  is(X.sgTargets('2026-06-20',cut,M).kcal,2600);
  is(X.sgTargets('2026-07-18',cut,M).kcal,2600);
  is(X.sgTargets('2026-07-19',cut,M),cut,'day 29: the phase again');
  is(X.sgTargets('2026-06-20',{kcal:2800,p:180,c:350,f:70},M).kcal,2800,'already above maintenance: nothing lowered');
});
t('switched off, a gym show is not prepared for, and an endurance race is never taken',()=>{
  X.sgEdit({on:false});
  is(X.sgDayKind('2026-06-18'),null);
  X.ST.cal.r1={id:'r1',date:'2026-06-01',sport:'run',kind:'race',off:false,skip:false};
  is(X.sgShows().map(x=>x.id),['s1']);
});
t('every change writes the whole decision with a newer at',()=>{
  const a=X.ST.food.stage.at; X.sgEdit({weeks:24});
  if(!(X.ST.food.stage.at>a))throw new Error('at not newer');
  is(Object.keys(X.ST.food.stage).sort(),['at','cal','gkg','load','on','tried','weeks']);
});
t('no string gives an amount of water, salt or sodium',()=>{
  const S=fs.readFileSync(path.join(__dirname,'..','public','js','data','strings','stage.js'),'utf8');
  const bad=S.split('\n').filter(l=>/\d\s*(ml|мл|l\b|л\b|litre|літр)|(salt|sodium|сіль|натр)[^'\]]*\d+\s*(mg|мг|g\b|г\b)/i.test(l));
  is(bad,[]);
});
t('a race of another sport in the last 4 weeks or 2 weeks after is a clash; one 5 weeks before is not',()=>{
  X.ST.cal.r2={id:'r2',date:'2026-05-23',sport:'bike',kind:'race',off:false,skip:false};X.ST.cal.r3={id:'r3',date:'2026-05-15',sport:'run',kind:'race',off:false,skip:false};
  X.ST.cal.r4={id:'r4',date:'2026-07-04',sport:'swim',kind:'race',off:false,skip:false};X.ST.cal.r5={id:'r5',date:'2026-07-05',sport:'swim',kind:'race',off:false,skip:false};
  is(X.sgClashes(show).map(x=>x.id),['r2','r1','r4'],'05-23 and 07-04 are the edges; r1 on 06-01 from above');
});
t('the theme the load rules read: the prep start, the day, the end of the way back',()=>{
  X.sgEdit({on:true,cal:'s1',weeks:20});
  is(X.stageTheme(),{kind:'show',id:'s1',name:'',from:'2026-01-31',day:'2026-06-20',to:'2026-07-18'});
  X.sgEdit({on:false});is(X.stageTheme(),null);
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
