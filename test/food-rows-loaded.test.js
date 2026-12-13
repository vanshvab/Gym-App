/* OVERHUMAN — the base food rows are loaded wherever the base is

   domain/food-base.js builds FOOD_BASE from FOOD_ROWS, which lives in
   data/foods.js (data/, because the rows carry Ukrainian names). A loader that
   takes the first file without the second stops at
   `const FOOD_BASE=FOOD_ROWS.map(…)` — on 12 Dec a new sync test did exactly
   that and blocked a whole merge-queue batch. Held here:
     - index.html (the one list of scripts, which sw.js reads) loads
       data/foods.js before domain/food-base.js, and so does sw.js's own list;
     - every test, script and worker file that names domain/food-base.js as a
       file to load names data/foods.js before it;
     - food-base.js alone fails with a sentence that names the missing file.

     node test/food-rows-loaded.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

/* Where in a text the rows file and the base file are named, as files to load. */
const ROWS=/(js\/)?data\/foods\.js/, BASE=/(js\/)?domain\/food-base\.js/;
function order(text){
  const b=text.search(BASE), r=text.search(ROWS);
  return{base:b,rows:r,ok:b<0||(r>=0&&r<b)};
}
/* Comments name files too ("built by domain/food-base.js"): only code counts. */
const code=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"\\])\/\/.*$/gm,'$1');

t('index.html loads data/foods.js before domain/food-base.js',()=>{
  const h=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
  const srcs=[...h.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m=>m[1]);
  const r=srcs.indexOf('js/data/foods.js'), b=srcs.indexOf('js/domain/food-base.js');
  if(b<0)throw new Error('index.html does not load domain/food-base.js');
  if(!(r>=0&&r<b))throw new Error('data/foods.js at '+r+', domain/food-base.js at '+b);
});
t('sw.js precaches data/foods.js before domain/food-base.js',()=>{
  const o=order(code(fs.readFileSync(path.join(ROOT,'public','sw.js'),'utf8')));
  if(o.base>=0&&!o.ok)throw new Error('sw.js: rows at '+o.rows+', base at '+o.base);
});
t('every test, script and worker file that loads domain/food-base.js loads data/foods.js before it',()=>{
  const bad=[], seen=[];
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{
    const p=path.join(d,e.name);
    if(e.isDirectory()){if(!/node_modules|fixtures|^\./.test(e.name))walk(p);return}
    if(!/\.(js|mjs|cjs|sh)$/.test(e.name)||p===__filename)return;
    const o=order(code(fs.readFileSync(p,'utf8')));
    if(o.base<0)return;
    seen.push(path.relative(ROOT,p));
    if(!o.ok)bad.push(path.relative(ROOT,p));
  });
  ['test','scripts','worker'].forEach(d=>{if(fs.existsSync(path.join(ROOT,d)))walk(path.join(ROOT,d))});
  /* the food tests are known loaders: an empty list would mean the scan finds nothing */
  ['test/food-add.test.js','test/food-base.test.js','test/food-kind.test.js','test/food-suggest.test.js','test/food-trust.test.js']
    .forEach(f=>{if(seen.indexOf(f)<0)throw new Error('the scan missed '+f)});
  eq(bad,[]);
});
t('food-base.js without the rows stops with a sentence that names data/foods.js',()=>{
  const c={};vm.createContext(c);
  let msg='';
  try{vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js','domain','food-base.js'),'utf8'),c)}catch(e){msg=e.message}
  eq(msg,'data/foods.js must be loaded before domain/food-base.js');
});
t('with the rows first it builds the base',()=>{
  const c={};vm.createContext(c);
  ['data/foods.js','domain/food-base.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js',f),'utf8').replace(/^(const|let) /gm,'var '),c));
  if(!(c.FOOD_BASE.length===c.FOOD_ROWS.length&&c.FOOD_BASE.length>200))throw new Error('base '+c.FOOD_BASE.length+' rows '+c.FOOD_ROWS.length);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
