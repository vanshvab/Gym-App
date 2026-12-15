/* The scrim rule was split into parts for CI speed (15 Dec: scrim-guard ~513 s and scrim-sweep-sheets
   ~532 s were each the slowest CI shard alone). A split must not drop a case or run one twice.

   Each part prints its cases with --list (no browser). Here the cases the two files walked BEFORE the
   split are enumerated again, written out by hand from their loops (not read from test/scrim-cases.js,
   which the parts use): the parts together must give exactly those names, each in one part only. */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const SW=require('./sweep.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m)}

const ROOT=path.join(__dirname,'..');
const parts=re=>fs.readdirSync(__dirname).filter(f=>re.test(f)).sort().map(f=>'test/'+f);
const list=f=>JSON.parse(execFileSync('node',[f,'--list'],{cwd:ROOT,encoding:'utf8',timeout:60000}).trim().split('\n').pop());

/* test/scrim-guard.test.js as it was (681afd53): source, 7 defects x 2 designs, pills
   2 designs x 2 languages x 5 pills x 4 ways, 4 settings sheets x 5 ways x 2 designs, 4 reloads. */
function guardBefore(){
  const out=['only ui/shell.js makes a scrim'];
  const defects=['an orphan scrim with no sheet','a second scrim over the first','a sheet that is set but has no scrim',
    'sheet-open left on with nothing open','a sheet left parked below the screen','a backdrop left overridden','the page left blurred with nothing open'];
  for(const d of ['beta','old'])for(const n of defects)out.push(d+': the app repairs itself - '+n);
  for(const d of ['beta','old'])for(const l of ['en','uk'])for(const p of ['theme dark','theme light','theme system','language uk','language en'])
    for(const w of ['tap then pull','tap then Escape','tap then tab switch','tap during a pull'])out.push(d+' '+l+': '+p+' - '+w);
  const sheets=['settings','theme, language','notifications','profile'];
  for(const d of ['beta','old'])for(const s of sheets)for(const w of ['pulled down','Escape','tab switch','theme change','language change'])out.push(d+' sheet '+s+' - '+w);
  for(const s of sheets)out.push('reload with '+s+' open');
  return out;
}
/* test/scrim-sweep-sheets.test.js as it was: every sheet of test/sweep.js x 4 ways x 2 designs. */
function sweepBefore(){
  const out=[];
  for(const d of ['beta','old'])for(const [s] of SW.SHEETS)for(const w of ['pulled down','tab switch','theme change','language change'])out.push(d+' sheet '+s+' - '+w);
  return out;
}

function check(label,files,want){
  ok(files.length>=2,label+': expected at least 2 parts, found '+files.join(', '));
  const seen={};
  for(const f of files)for(const n of list(f)){ok(!(n in seen),label+': "'+n+'" runs in '+seen[n]+' and '+f);seen[n]=f}
  const missing=want.filter(n=>!(n in seen)), extra=Object.keys(seen).filter(n=>!want.includes(n));
  ok(!missing.length,label+': '+missing.length+' case(s) in no part, e.g. '+missing.slice(0,3).join(' | '));
  ok(!extra.length,label+': case(s) the file never ran: '+extra.slice(0,3).join(' | '));
  ok(Object.keys(seen).length===want.length,label+': '+Object.keys(seen).length+' cases, want '+want.length);
}

t('scrim-guard: its 139 cases, each in exactly one part',()=>{
  const want=guardBefore();ok(want.length===139,'the enumeration itself: '+want.length);
  check('scrim-guard',parts(/^scrim-guard(-\d+)?\.test\.js$/),want);
});
t('scrim-sweep-sheets: every sheet x 4 ways x 2 designs, each in exactly one part',()=>{
  const want=sweepBefore();ok(want.length===SW.SHEETS.length*8&&want.length>0,'the enumeration itself: '+want.length);
  check('scrim-sweep-sheets',parts(/^scrim-sweep-sheets(-\d+)?\.test\.js$/),want);
});

console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
