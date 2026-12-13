/* OVERHUMAN — every number the logic decides with has a source (docs/science/sources.md)

   Ivan, 13 Dec: "any contradictions? how trustworthy are the studies and
   principles?" The answer has to be checkable, so it is a register with one row
   per constant (source, evidence level A–D, what it decides, its test), and
   this guard keeps the code and the register joined:

     · every `@source Snn` in public/js/domain points to a row of the register;
     · every constant a row names exists in the file the row names, and carries
       that row's tag (so a row cannot go on describing a number that moved);
     · every row has a level A, B, C or D and a test file that exists;
     · every numeric top-level constant in public/js/domain (a name in capitals
       whose value holds a number other than 0 or 1) carries a tag — unless it
       is in test/science-sources.baseline.json, the ones not registered yet.
       The baseline may only get shorter: a constant in it that is now tagged,
       or that no longer exists, is red until `--shrink` rewrites it.

     node test/science-sources.test.js            the check
     node test/science-sources.test.js --shrink   drop registered or removed constants from the baseline
     node test/science-sources.test.js --report   where each untagged constant is, by file               */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'), DOM=path.join(ROOT,'public','js','domain');
const REG=path.join(ROOT,'docs','science','sources.md'), BASE=path.join(__dirname,'science-sources.baseline.json');

/* Top-level numeric constants of one file: [{name, line, tag}]. A value runs on over its indented lines. */
function constsOf(src){
  const L=src.split('\n'), out=[];
  L.forEach((l,i)=>{
    if(!/^const [A-Z]/.test(l))return;
    let v=l, j=i+1; while(j<L.length&&/^\s+\S/.test(L[j])){v+='\n'+L[j];j++}
    const bare=v.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g,'');
    if(!/(^|[^\w.$])(\d*\.\d+|[2-9]\d*|1\d+)(?![\w.])/.test(bare.replace(/^const\s+/,'')))return;
    /* One line can declare several: const A=7, B=4. */
    const names=[...l.replace(/^const\s+/,'').replace(/\{[^}]*\}|\[[^\]]*\]/g,'').matchAll(/(?:^|,\s*)([A-Z][A-Z0-9_]*)\s*=/g)].map(m=>m[1]);
    /* The tag: on the declaration's own lines, or in the comment right above it. */
    let above='', k=i-1; while(k>=0&&k>=i-12&&/^\s*(\/\*|\*|\/\/)|\*\/\s*$|^\s+\S/.test(L[k])&&!/^const |^function /.test(L[k])){above=L[k]+'\n'+above;k--}
    const tag=(/@source\s+(S\d+)/.exec(v)||/@source\s+(S\d+)/.exec(above)||[])[1]||null;
    names.forEach(n=>out.push({name:n,line:i+1,tag}));
  });
  return out;
}
function allConsts(){
  const out=[];
  fs.readdirSync(DOM).filter(f=>f.endsWith('.js')).sort().forEach(f=>{
    constsOf(fs.readFileSync(path.join(DOM,f),'utf8')).forEach(c=>out.push(Object.assign({file:'domain/'+f},c)));
  });
  return out;
}
/* The register's rows: | Snn | `A`, `B` (`domain/x.js`) | value | source | level | decides | `test/...` | */
function rows(){
  const md=fs.readFileSync(REG,'utf8'), out=[];
  md.split('\n').forEach(l=>{
    const m=/^\|\s*(S\d+)\s*\|(.*)\|\s*$/.exec(l); if(!m)return;
    const cells=m[2].split('|').map(s=>s.trim());
    const fileM=/\(`(domain\/[^`]+)`\)/.exec(cells[0]);
    const names=[...cells[0].replace(/\(`domain\/[^`]+`\)/,'').matchAll(/`([A-Z][A-Z0-9_]*)`/g)].map(x=>x[1]);
    out.push({id:m[1],file:fileM?fileM[1]:null,names,level:cells[3]||'',tests:[...(cells[5]||'').matchAll(/`(test\/[^`]+)`/g)].map(x=>x[1])});
  });
  return out;
}

const arg=process.argv[2];
const C=allConsts(), key=c=>c.file+' '+c.name;
if(arg==='--shrink'){
  const base=JSON.parse(fs.readFileSync(BASE,'utf8')), live=new Set(C.filter(c=>!c.tag).map(key));
  const kept=base.filter(k=>live.has(k));
  fs.writeFileSync(BASE,JSON.stringify(kept,null,1)+'\n');
  console.log('baseline '+base.length+' -> '+kept.length);process.exit(0);
}
if(arg==='--report'){
  const by={};C.filter(c=>!c.tag).forEach(c=>(by[c.file]=by[c.file]||[]).push(c.name+':'+c.line));
  Object.entries(by).sort((a,b)=>b[1].length-a[1].length).forEach(([f,a])=>console.log(f+' ('+a.length+') '+a.join(' ')));
  console.log(C.filter(c=>c.tag).length+' tagged, '+C.filter(c=>!c.tag).length+' not yet');process.exit(0);
}

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const R=rows(), byId={}; R.forEach(r=>byId[r.id]=r);

t('the register has rows, each with its own id',()=>{
  ok(R.length>=10,R.length+' rows');
  ok(new Set(R.map(r=>r.id)).size===R.length,'an id is used twice');
});
t('every row names a file, at least one constant, a level A-D and a test file that exists',()=>{
  const bad=R.filter(r=>!r.file||!r.names.length||!/^[ABCD]\b/.test(r.level)||!r.tests.length||r.tests.some(x=>!fs.existsSync(path.join(ROOT,x))));
  ok(!bad.length,bad.map(r=>r.id+' file='+r.file+' names='+r.names.join(',')+' level="'+r.level.slice(0,12)+'" tests='+r.tests.join(',')).join(' | '));
});
t('every constant a row names exists in that file and carries the row\'s tag',()=>{
  const bad=[];
  R.forEach(r=>r.names.forEach(n=>{
    const c=C.find(x=>x.file===r.file&&x.name===n);
    if(!c)bad.push(r.id+': '+n+' is not a numeric constant of '+r.file);
    else if(c.tag!==r.id)bad.push(r.id+': '+r.file+' '+n+' carries '+(c.tag||'no tag'));
  }));
  ok(!bad.length,bad.join(' | '));
});
t('every @source tag in public/js/domain points to a row that names that constant',()=>{
  const bad=C.filter(c=>c.tag&&!(byId[c.tag]&&byId[c.tag].file===c.file&&byId[c.tag].names.includes(c.name)))
    .map(c=>c.file+':'+c.line+' '+c.name+' @source '+c.tag);
  ok(!bad.length,bad.join(' | '));
});
t('every numeric constant has a source, or is in the baseline of the ones not registered yet',()=>{
  const base=new Set(JSON.parse(fs.readFileSync(BASE,'utf8')));
  const bad=C.filter(c=>!c.tag&&!base.has(key(c))).map(c=>c.file+':'+c.line+' '+c.name);
  ok(!bad.length,bad.length+' new constant(s) with no @source — register them in docs/science/sources.md: '+bad.slice(0,8).join(', '));
});
t('the baseline only gets shorter: nothing in it is registered already or gone',()=>{
  const live=new Set(C.filter(c=>!c.tag).map(key));
  const stale=JSON.parse(fs.readFileSync(BASE,'utf8')).filter(k=>!live.has(k));
  ok(!stale.length,stale.length+' entries are registered or removed — run node test/science-sources.test.js --shrink: '+stale.slice(0,6).join(', '));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
