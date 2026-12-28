/* OVERHUMAN — the foods of an imported diary are the person's own; a day's total is not a food
   Ivan, 22 Dec 2026: «коли людина імпортує тобі щось з якоїсь окремої апки… ти повинен навчитися і
   працювати не гірше, ніж та апка, з якої вона скинула».

   Two things were seen: a diary brought from another app could not be found in the food search, and
   MacroFactor's workbook, which holds only the day's totals, put a "food" of 2 400 kcal per 100 g
   among the foods a person eats.

   Files: test/fixtures/macrofactor/export.xlsx (day totals: 2 Mar 2400 · 3 Mar 2210.5 · 5 Mar 2600 kcal)
   and rows under MacroFactor's own per-food header (as test/import-audit2.test.js). By hand:
     Oats   2 Dec 80 g 300 kcal · 3 Dec 100 g 380 kcal   → 2 days, last amount 100 g, 380 per 100 g
     Beer   2 Dec 500 g 215 kcal                         → 1 day, 43 per 100 g
     a row with no food name, 3 Dec, 600 kcal            → counts for the day, is no food
     node test/imported-foods.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
const BOOK=fs.readFileSync(path.join(__dirname,'fixtures','macrofactor','export.xlsx'));
const LIB=fs.readFileSync(path.join(ROOT,'public','js','vendor','xlsx-0.18.5.min.js'),'utf8');
const FILES=['core/dates.js','core/store.js','core/private.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','data/foods.js','domain/food.js','domain/food-base.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js',
 'domain/fuel.js','domain/energy.js','domain/activities.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js','data/strings/food.js','domain/sport-map.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js','data/garmin.js','data/api.js','data/sync.js'];
function boot(){
  const mem={};
  const ctx={console,navigator:{languages:['en-GB']},Blob,Response,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},setInterval(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},addEventListener(){},
    location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),
    $:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx); vm.runInContext(LIB,ctx);
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n')+
    '\n;globalThis.__x={get ST(){return ST},save,addFood,foodMatches,foodNameless,normalizeFood,importCommit,importInspect,importWorkbookFiles,xlsxSheets,undoImport,dayTotals,syncCombine,syncApply,CL,XLSX};',ctx);
  return ctx.__x;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'got '+x+' want '+y)};
const HEAD='"Date","Time","Food Name","Serving Size","Serving Qty","Serving Weight (g)","Calories (kcal)","Fat (g)","Carbs (g)","Protein (g)"';
const DIARY=[HEAD,'"2026-12-02","08:00 AM","Oats","g","1.0","80.0","300","5","54","10"','"2026-12-02","07:30 PM","Beer","ml","1.0","500.0","215","0","18","2"',
  '"2026-12-03","08:00 AM","Oats","g","1.0","100.0","380","7","60","13"','"2026-12-03","01:00 PM","","g","1.0","300.0","600","20","60","40"'].join('\n');
const take=X=>X.importCommit([X.importInspect('MacroFactor.csv',DIARY)],{});
const book=X=>X.importCommit(X.importWorkbookFiles('MacroFactor-export.xlsx',X.xlsxSheets(X.XLSX,new Uint8Array(BOOK))),{});
const rec=X=>X.ST.food.recent.map(x=>[x.name,x.g,Math.round(x.per.kcal)]);

t('a diary from another app: its foods are found in the search, the most eaten first, with the last amount',()=>{
  const X=boot(); take(X);
  is(rec(X),[['Oats',100,380],['Beer',500,43]]);
  is(X.foodMatches('oats',X.ST.food.recent).map(x=>x.name),['Oats']);
});
t('the day\'s total of an import is never a food, and its calories still count for the day',()=>{
  const X=boot(); book(X); take(X);
  is(X.ST.food.log.filter(X.foodNameless).length,4,'three days of the workbook and one nameless row: ');
  is(rec(X).map(r=>r[0]),['Oats','Beer']);
  is([X.dayTotals('2026-03-02').kcal,X.dayTotals('2026-12-03').kcal],[2400,980]);
});
t('logging again under the same nameless row does not put it among the foods',()=>{
  const X=boot(); book(X); const e=X.ST.food.log[0];
  X.addFood({name:e.name,per:e.per,g:100});
  is(rec(X),[]);
});
t('a diary imported before this works too: filled where the state arrives, once',()=>{
  const X=boot(); take(X); X.ST.food.recent=[];
  X.normalizeFood(); is(rec(X).length,2);
  const s=JSON.stringify(X.ST); X.normalizeFood(); is(JSON.stringify(X.ST)===s,true,'a second arrival changes nothing: ');
});
t('forty foods logged here do not push the imported ones out, and what is eaten here comes first',()=>{
  const X=boot(); take(X);
  for(let i=1;i<=41;i++)X.addFood({name:'Food '+i,per:{kcal:100,p:1,c:1,f:1},g:50});
  is(X.ST.food.recent.length,42); is(rec(X).slice(-2).map(r=>r[0]),['Oats','Beer']);
  X.addFood({name:'Oats',per:{kcal:380,p:13,c:60,f:7},g:70});
  is(rec(X)[0],['Oats',70,380]); is(rec(X).filter(r=>r[0]==='Oats').length,1);
  X.normalizeFood(); is(rec(X)[0],['Oats',70,380],'own amount kept on arrival: ');
});
t('an undone import takes its foods with it, and another device\'s copy does not bring them back',()=>{
  const X=boot(); const r=take(X), other=JSON.parse(JSON.stringify(X.ST));
  X.addFood({name:'Rice',per:{kcal:130,p:3,c:28,f:0},g:200});
  X.undoImport(r.results[0].batch); is(rec(X).map(x=>x[0]),['Rice']);
  const server=JSON.parse(JSON.stringify(other)); X.CL().rev=1; X.syncApply(X.syncCombine(server));
  is(rec(X).map(x=>x[0]),['Rice'],'after the merge: ');
});
t('the first plan does not say "from your history": no history is read for it',()=>{
  const src=fs.readFileSync(path.join(ROOT,'public/js/data/strings/onboard.js'),'utf8'), scr=fs.readFileSync(path.join(ROOT,'public/js/ui/screen-onboard-new.js'),'utf8');
  is([/From your history|З твоєї історії/.test(src),/vHist/.test(scr),/vProg:\['The sets the program is written with'/.test(src)&&/'obn\.vProg'/.test(scr)],[false,false,true]);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
