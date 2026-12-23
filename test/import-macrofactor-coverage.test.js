/* OVERHUMAN — MacroFactor import missing from What came from where (Ivan, 21 Dec 2026: «Я
   переглядаю екран What Came From Where. І це про імпорт. І тут нічого немає, що я
   завантажував з Macrofactor App.»).

   He used More › Import › Choose files and picked MacroFactor's export, which is a workbook
   (.xlsx). The picker read it as an archive with no CSV in it and wrote nothing, so the screen
   had nothing of MacroFactor to show. Here the same file goes through the real file control in
   the running app, a real reload follows (what is on the screen must be in storage, not only in
   the page), and "What came from where" is opened and read by selector.

   The file is test/fixtures/macrofactor/export.xlsx (the real export's shape, values by hand):
   weigh-ins 2, 4, 6 Mar 2026; tape 4 and 6 Mar; food 2, 3, 5 Mar.
     node test/import-macrofactor-coverage.test.js
*/
const path=require('path');
const {boot}=require('./probe.js');
const BOOK=path.join(__dirname,'fixtures','macrofactor','export.xlsx');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'none'})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  await t('MacroFactor import missing from What came from where',async()=>{
    await P.page.evaluate(()=>{IMP=null;NAV=[];render();importFilesSheet()});await P.page.waitForSelector('#view #imp_f',{state:'attached'});   // a screen of its own since 23 Dec
    await pg.setInputFiles('#imp_f',BOOK);
    /* the preview is drawn once the files are read: its Import button calls importGo() */
    await pg.waitForSelector('#scrim button[onclick="importGo()"]',{timeout:20000});
    await pg.evaluate(()=>importGo());
    await pg.waitForTimeout(300);
    await pg.evaluate(()=>closeSheet());
    await pg.reload();
    await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof coverageSheet==='function'&&!!document.querySelector('#tabbar'));
    await P.sheet('coverageSheet()');
    /* the coverage rows: each a source name and its span, under its kind's title */
    const rows=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .sheet .card .spread')].map(r=>{
      const s=r.querySelectorAll('span');return s.length>1?[s[0].textContent.trim(),s[1].textContent.replace(/\s+/g,' ').trim()]:null}).filter(Boolean));
    const mf=rows.filter(r=>r[0]==='MacroFactor');
    eq(mf.length,3,'MacroFactor has a row for weight, tape and food: '+JSON.stringify(rows)+' — ');
    eq(mf.map(r=>/· (\d+) /.exec(r[1])[1]),['3','2','3'],'days in each row (weigh-ins, tape, food): ');
    const files=await pg.evaluate(()=>[...document.querySelectorAll('#scrim .sheet .lrow .nm')].map(e=>e.textContent));
    eq(files.length,2,'both tables of the workbook are under Imported files, each one can be undone: ');
    if(!files.every(f=>/^export\.xlsx › /.test(f)))throw new Error('named after the file: '+JSON.stringify(files));
    if(!P.clean())throw new Error('page errors: '+P.errors.join(' | '));
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
