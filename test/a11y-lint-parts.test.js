/* The accessibility lint is walked by several files so that each ends well inside the job's time (test/a11y-lint.test.js,
   PARTS). A screen or sheet in none of them would never be measured again and nothing would be red, so: each one in
   exactly one part, every list the lint draws from in them whole, both themes and both languages, a file for each part.

     node test/a11y-lint-parts.test.js                                                                         */
const fs=require('fs'),path=require('path');
const {PARTS,partOf,SCREENS,SHEETS,THEMES,LANGS}=require('./a11y-lint.test.js');
const {CREW_SCREENS,CREW_SHEETS}=require('./layout-lint.test.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const parts=Array.from({length:PARTS},(_,i)=>partOf(i+1)), ids=parts.flat().map(x=>x.id);

t('every screen and sheet is in exactly one part, in the same order',()=>{
  const want=[...SCREENS,...SHEETS,...CREW_SCREENS,...CREW_SHEETS].map(x=>x.id);
  if(want.length<500)throw new Error('ASSUMPTION BROKEN: only '+want.length+' screens and sheets');
  if(ids.join('\n')!==want.join('\n'))throw new Error(ids.length+' in the parts, '+want.length+' to draw');
  const twice=ids.filter((x,i)=>ids.indexOf(x)!==i);if(twice.length)throw new Error('twice: '+twice);
});
t('nothing of the shared sweep is left out: its screens, its sheets, the first run, the new design',()=>{
  const want=[...SW.SCREENS.map(x=>x[0]),...SW.SHEETS.map(x=>'sheet:'+x[0]),...SW.FR_SCREENS.map(x=>x[0]),...SW.ND_SCREENS.map(x=>x[0])];
  const lost=want.filter(x=>!ids.includes(x));if(lost.length)throw new Error('in no part: '+lost);
});
t('dark and light, Ukrainian and English',()=>{
  if(THEMES.join()!=='dark,light'||LANGS.join()!=='uk,en')throw new Error(THEMES+' / '+LANGS);
});
t('the parts are of about the same length',()=>{
  const n=parts.map(p=>p.length);if(Math.max(...n)-Math.min(...n)>1)throw new Error(n.join());
});
t('each part has its file, and there is none without a part',()=>{
  const files=fs.readdirSync(__dirname).filter(f=>/^a11y-lint-\d+\.test\.js$/.test(f)).sort();
  const want=Array.from({length:PARTS-1},(_,i)=>'a11y-lint-'+(i+2)+'.test.js');
  if(files.join()!==want.join())throw new Error(files+' for '+PARTS+' parts');
  want.forEach((f,i)=>{if(!fs.readFileSync(path.join(__dirname,f),'utf8').includes("require('./a11y-lint.test.js').main("+(i+2)+')'))throw new Error(f+' does not run part '+(i+2))});
  if(!/^if\(require\.main===module\)main\(1\);$/m.test(fs.readFileSync(path.join(__dirname,'a11y-lint.test.js'),'utf8')))throw new Error('a11y-lint.test.js does not run part 1');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
