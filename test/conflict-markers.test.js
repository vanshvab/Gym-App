/* A merge that stops half way leaves its markers in the file, and a file with
   them does not parse: on 4 December one in i18n.js took the whole site down
   for two minutes because the push went ahead regardless. No source file may
   carry them. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function walk(d,out){
  fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{
    if(e.name==='node_modules'||e.name==='vendor'||e.name.startsWith('.'))return;
    const p=path.join(d,e.name);
    if(e.isDirectory())walk(p,out);
    else if(/\.(js|html|css|json|md|toml)$/.test(e.name))out.push(p);
  });
  return out;
}
t('no file carries merge conflict markers',()=>{
  const files=walk(path.join(ROOT,'public'),[]).concat(walk(path.join(ROOT,'worker'),[]),walk(path.join(ROOT,'test'),[]),[path.join(ROOT,'CLAUDE.md')]);
  const bad=files.filter(f=>/^(<{7}|>{7})( |$)|^={7}$/m.test(fs.readFileSync(f,'utf8'))).map(f=>path.relative(ROOT,f));
  if(bad.length)throw new Error('markers in '+bad.join(', '));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
