/* OVERHUMAN — MacroFactor's own export, a workbook, comes in whole (Ivan, 21 Dec 2026:
   «Я переглядаю екран What Came From Where. І це про імпорт. І тут нічого немає, що я
   завантажував з Macrofactor App.»). Import files took only CSV, and MacroFactor exports .xlsx,
   so nothing of his came in and the screen had nothing to show.

   The fixture is test/fixtures/macrofactor/export.xlsx — the real export's shape, values written
   by hand in its make.js; every expected number below is read off that file:
     Calories & Macros  2 Mar 2400 kcal (F 80, C 250, P 170) · 3 Mar 2210.5 (70.5, 231, 160) · 5 Mar 2600 (90, 280, 175)
     Micronutrients     fibre 31 · 24.5 (alcohol 14) · 35; besides those, Caffeine, Sodium and Water hold values
     Scale Weight       2 Mar 82.4 · 4 Mar 82.1 (fat 17.5 %) · 6 Mar 81.85
     Body Metrics       4 Mar chest 104, waist 83.5, visual 16 % · 6 Mar waist 83, biceps 37.5 / 38, left wrist 17.5, visual 16 %
     Weight Trend 2 rows · Expenditure 2 rows · Steps 3 rows
   Two devices talk to the real Worker over an in-memory D1, as test/import-undo-sync.test.js does.
     node test/import-macrofactor-xlsx.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');
const XLSX_SRC=fs.readFileSync(path.join(ROOT,'public','js','vendor','xlsx-0.18.5.min.js'),'utf8');
const BOOK=fs.readFileSync(path.join(ROOT,'test','fixtures','macrofactor','export.xlsx'));

function d1(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const stmt=(sql,args=[])=>({
    bind:(...a)=>stmt(sql,a),
    first:async()=>db.prepare(sql).get(...args)||null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>{db.prepare(sql).run(...args);return{success:true}},
    _run:()=>db.prepare(sql).run(...args)
  });
  return{db,prepare:sql=>stmt(sql),
    batch:async list=>{db.exec('BEGIN');try{list.forEach(s=>s._run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
}
const FILES=['core/dates.js','core/store.js','core/private.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js',
 'domain/sport-map.js','domain/snow-runs.js','domain/act-merge.js','domain/garmin.js','data/garmin.js','data/api.js','data/sync.js'];
function device(worker,env,token){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Intl,
    navigator:{languages:['en-GB']},
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},setInterval(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},addEventListener(){},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:(u,o)=>worker.fetch(new Request('https://overhuman.app'+u,o),env)};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f),'utf8')).join('\n;\n');
  vm.runInContext(XLSX_SRC,ctx);
  vm.runInContext(src+'\n;globalThis.__x={get ST(){return ST},syncNow,save,CL,undoImport,importCommit,importsLive,importInspect,importCoverage,importWorkbookFiles,xlsxSheets,workbookTables,dayTotals,XLSX};',ctx);
  const X=ctx.__x;
  X.CL().token=token;X.CL().user={handle:'ivan',name:'Ivan'};X.CL().consent={sync:{granted:true,at:1,v:'1'},ai:{granted:true,at:1,v:'1'}};X.save();
  return X;
}


let pass=0,fail=0;
const T=[];
const t=(name,fn)=>T.push([name,fn]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const files=X=>X.importWorkbookFiles('MacroFactor-export.xlsx',X.xlsxSheets(X.XLSX,new Uint8Array(BOOK)));
const mf=X=>X.ST.food.log.filter(x=>x.src==='MacroFactor');
const cover=X=>X.importCoverage().kinds.map(k=>[k.kind,k.rows.map(r=>[r.src,r.n,r.from,r.to])]);

(async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  async function world(){
    const DB=d1(), env={DB,ASSETS:{fetch:()=>new Response('')}};
    const token=crypto.randomBytes(32).toString('hex');
    DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,?)').run('u1','i@x.no','ivan','Ivan',1);
    require('./adult-seed.js')(DB.db,'u1');
    DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run('u1','sync','1');
    DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'),'u1',1,Date.now()+1e10);
    return{dev:()=>device(worker,env,token)};
  }
  const lone=()=>device({fetch:()=>new Response('{}',{status:503})},{},'');

  t('the sheet names and headers MacroFactor writes are the ones the reader looks for',()=>{
    const A=lone(), sh=A.xlsxSheets(A.XLSX,new Uint8Array(BOOK));
    is(sh.map(s=>s.name),['Calories & Macros','Micronutrients','Scale Weight','Body Metrics','Weight Trend','Expenditure','Steps']);
    is(sh[0].rows[0],['Date','Calories (kcal)','Fat (g)','Carbs (g)','Protein (g)']);
    is(sh[2].rows[0],['Date','Weight (kg)','Fat Percent']);
    ok(sh[1].rows[0].indexOf('Fiber (g)')>0&&sh[1].rows[0].indexOf('Alcohol (g)')>0,'fibre and alcohol are on Micronutrients');
    is(sh[0].rows[1][0],'2026-03-02','a date cell (an Excel day number under the date format) reads as the day: ');
    const f=files(A);
    is(f.map(x=>[x.adapter&&x.adapter.id,x.status]),[['macrofactor-daily','ready'],['macrofactor-body','ready']]);
    /* a renamed column is not read as MacroFactor's: the sheets are asked about instead */
    const bent=A.xlsxSheets(A.XLSX,new Uint8Array(BOOK)); bent[0].rows[0][1]='Energy (kJ)';
    is(A.workbookTables('x.xlsx',bent).app,null,'a workbook whose calorie column is renamed is not taken as MacroFactor: ');
  });

  t('the per-food CSV is still read as per-food, not as day totals',()=>{
    const A=lone();
    const csv='\ufeff"Date","Time","Food Name","Serving Size","Serving Qty","Serving Weight (g)","Calories (kcal)","Fat (g)","Carbs (g)","Protein (g)","Alcohol (g)","Fiber (g)"\n"2026-03-02","08:00 AM","Oats","g","1.0","100.0","380","7","60","13",,"10"';
    is(A.importInspect('MacroFactor.csv',csv).adapter.id,'macrofactor-food');
  });

  t('MacroFactor import missing from What came from where: every kind of the workbook is there, with its dates',()=>{
    const A=lone();
    const res=A.importCommit(files(A),{});
    is(res.results.map(r=>[r.app,r.kind]),[['MacroFactor','food'],['MacroFactor','body']]);
    is(cover(A),[['workouts',[]],['bw',[['MacroFactor',3,'2026-03-02','2026-03-06']]],
      ['ms',[['MacroFactor',2,'2026-03-04','2026-03-06']]],['food',[['MacroFactor',3,'2026-03-02','2026-03-05']]]]);
    is(A.importsLive().map(b=>[b.app,b.kind,b.name,b.food.length,b.bw.length,b.ms.length]),
      [['MacroFactor','measures','MacroFactor-export.xlsx › Scale Weight + Body Metrics',0,3,2],
       ['MacroFactor','food','MacroFactor-export.xlsx › Calories & Macros',3,0,0]],'and under Imported files: ');
  });

  t('each day of food is one entry of the day\'s totals, fibre and alcohol beside them',()=>{
    const A=lone(); A.importCommit(files(A),{});
    const e=mf(A).slice().sort((a,b)=>a.date<b.date?-1:1);
    is(e.map(x=>[x.date,x.g,x.per.kcal,x.per.f,x.per.c,x.per.p]),
      [['2026-03-02',100,2400,80,250,170],['2026-03-03',100,2210.5,70.5,231,160],['2026-03-05',100,2600,90,280,175]]);
    is(e.map(x=>x.nut||null),[{fiber:31},{fiber:24.5,alcohol:14},{fiber:35}],'fibre and alcohol from Micronutrients: ');
  });

  t('weigh-ins, tape and body fat: the scale\'s fat first, MacroFactor\'s visual estimate where the scale has none',()=>{
    const A=lone(); A.importCommit(files(A),{});
    is(A.ST.profile.bw.slice().sort((a,b)=>a.date<b.date?-1:1).map(b=>[b.date,b.kg,b.src]),
      [['2026-03-02',82.4,'MacroFactor'],['2026-03-04',82.1,'MacroFactor'],['2026-03-06',81.85,'MacroFactor']]);
    const ms=A.ST.profile.ms.slice().sort((a,b)=>a.date<b.date?-1:1);
    is(ms.map(r=>[r.date,r.fat,r.chest||null,r.waist,r.bicepL||null,r.bicepR||null]),
      [['2026-03-04',17.5,104,83.5,null,null],['2026-03-06',16,null,83,37.5,38]]);
  });

  t('what the workbook holds and is not taken is said, sheet by sheet',()=>{
    const A=lone();
    is(files(A)[0].left,[{sheet:'Micronutrients',why:'micro',n:3},{sheet:'Body Metrics',why:'tape',cols:['Left Wrist (cm)']},
      {sheet:'Weight Trend',why:'trend',n:2},{sheet:'Expenditure',why:'tdee',n:2},{sheet:'Steps',why:'steps',n:3}]);
  });

  t('the same workbook imported again adds nothing twice',()=>{
    const A=lone(); A.importCommit(files(A),{}); A.importCommit(files(A),{});
    is([mf(A).length,A.ST.profile.bw.length,A.ST.profile.ms.length],[3,3,2]);
    ok(Math.abs(A.dayTotals('2026-03-03').kcal-2210.5)<=0.5,'3 Mar is 2210.5 kcal, not twice that');
  });

  t('undo takes the workbook out, and the screen is empty again',()=>{
    const A=lone(); const res=A.importCommit(files(A),{});
    res.results.forEach(r=>A.undoImport(r.batch));
    is([mf(A).length,A.ST.profile.bw.length,A.ST.profile.ms.length],[0,0,0]);
    is(cover(A),[['workouts',[]],['bw',[]],['ms',[]],['food',[]]]);
    is(A.importsLive().length,0);
  });

  t('the other device sees the import after a sync, and its undo travels too',async()=>{
    const W=await world(), A=W.dev();
    await A.syncNow(true);
    const B=W.dev(); await B.syncNow(true);
    const res=A.importCommit(files(A),{});
    await A.syncNow(true); await B.syncNow(true);
    is(cover(B),cover(A),'B: the same coverage as A: ');
    is(B.importsLive().length,2,'B lists both imported tables');
    res.results.forEach(r=>A.undoImport(r.batch));
    await A.syncNow(true); await B.syncNow(true);
    is([mf(B).length,B.ST.profile.bw.length,B.ST.profile.ms.length],[0,0,0],'B: the undone workbook stayed gone');
  });

  for(const [name,fn] of T){
    try{await fn();pass++;console.log('PASS '+name)}
    catch(e){fail++;console.log('FAIL '+name+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '))}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
