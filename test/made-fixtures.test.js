/* OVERHUMAN — the made-up histories in test/fixtures/made/ are exactly what their scripts write.

   A fixture edited by hand, or a script changed without running it, would leave the README's words untrue: each file
   is compared byte for byte with what its script makes now, and every file of the folder has a row in the README.

     node test/made-fixtures.test.js                                                                              */
const fs=require('fs'),path=require('path');
const DIR=path.join(__dirname,'fixtures','made'), SCRIPTS=path.join(__dirname,'..','scripts');
/* the calendar backup has its own check in test/cycle-import.test.js (a zip) */
const OWN=['README.md','period-calendar.pc'];
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const files={};
fs.readdirSync(SCRIPTS).filter(f=>/^make-fixture-.*\.js$/.test(f)&&f!=='make-fixture-period-calendar.js')
  .forEach(f=>Object.assign(files,require(path.join(SCRIPTS,f)).make()));
t('every made file is byte for byte what its script writes',()=>{
  Object.entries(files).forEach(([n,s])=>{const got=fs.readFileSync(path.join(DIR,n),'utf8');
    if(got!==s){let i=0;while(got[i]===s[i])i++;throw new Error(n+' differs from its script at byte '+i+': run the script')}});
});
t('no file in the folder without a script and a row in the README',()=>{
  const md=fs.readFileSync(path.join(DIR,'README.md'),'utf8');
  fs.readdirSync(DIR).forEach(f=>{if(f==='README.md')return;
    if(!(f in files)&&OWN.indexOf(f)<0)throw new Error(f+' has no script');
    if(md.indexOf('`'+f+'`')<0)throw new Error(f+' is not in the README')});
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
