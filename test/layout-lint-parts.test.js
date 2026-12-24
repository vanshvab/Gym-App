/* The screens of the layout lint are walked by several files so that each ends in time. A screen in none of them would
   never be measured again and nothing would be red, so: every screen in exactly one part, a file for every part, and
   the sheets' file beside them.

     node test/layout-lint-parts.test.js                                                                       */
const fs=require('fs'),path=require('path');
const {PARTS,partOf,SCREENS,CREW_SCREENS}=require('./layout-lint.test.js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');

t('every screen is in exactly one part, in the same order',()=>{
  const all=[];for(let n=1;n<=PARTS;n++)all.push(...partOf(n));
  const want=[...SCREENS,...CREW_SCREENS];
  if(all.length!==want.length||all.some((x,i)=>x!==want[i]))throw new Error(all.length+' in the parts, '+want.length+' screens');
  if(want.length<100)throw new Error('ASSUMPTION BROKEN: only '+want.length+' screens');
});
t('a screen is not split between two parts',()=>{
  const in_={};for(let n=1;n<=PARTS;n++)partOf(n).forEach(x=>{if(in_[x.id]&&in_[x.id]!==n)throw new Error(x.id+' is in '+in_[x.id]+' and '+n);in_[x.id]=n});
});
t('each part has its file, and there is none without a part',()=>{
  const files=fs.readdirSync(__dirname).filter(f=>/^layout-lint-\d+\.test\.js$/.test(f)).sort();
  const want=Array.from({length:PARTS-1},(_,i)=>'layout-lint-'+(i+2)+'.test.js');
  if(files.join()!==want.join())throw new Error(files+' for '+PARTS+' parts');
  want.forEach((f,i)=>{if(!read(f).includes("require('./layout-lint.test.js').main("+(i+2)+')'))throw new Error(f+' does not run part '+(i+2))});
  if(!read('layout-lint-sheets.test.js').includes(".main('sheets')"))throw new Error('the sheets are not run');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
