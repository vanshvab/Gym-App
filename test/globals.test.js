/* OVERHUMAN — one name, one meaning
   Every script is a plain <script>: a top-level function in one file and a
   function of the same name in another do not both exist — the one loaded
   later silently replaces the first, for every caller. That is how the Hevy
   history import came to call the program importer's resolveExercise and
   write workouts with no exercise in them. This checks that no top-level
   name is defined in two files.

     node test/globals.test.js                                              */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const files=[];
(function walk(d){fs.readdirSync(d).forEach(f=>{const p=path.join(d,f);
  if(fs.statSync(p).isDirectory()){if(f!=='vendor')walk(p)}else if(f.endsWith('.js'))files.push(p)})})(ROOT);
const seen={}, dup=[];
files.forEach(f=>{
  const src=fs.readFileSync(f,'utf8');
  for(const m of src.matchAll(/^(?:async\s+)?(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=)/gm)){
    const n=m[1]||m[2], rel=path.relative(ROOT,f);
    if(seen[n]&&seen[n]!==rel)dup.push(n+': '+seen[n]+' and '+rel); else seen[n]=rel;
  }
});
let pass=0,fail=0;
if(dup.length){fail++;console.log('FAIL no top-level name is defined in two files:\n  '+dup.join('\n  '))}
else{pass++;console.log('PASS no top-level name is defined in two files ('+Object.keys(seen).length+' names, '+files.length+' files)')}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
