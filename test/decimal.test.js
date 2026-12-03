/* A number somebody typed on a Ukrainian or Norwegian keypad.

   The separator there is a comma. iOS puts that comma on the keypad it draws
   for inputmode="decimal", and <input type="number"> then refuses it: the
   element reports its value as the empty string, so the digits are gone
   before any code can look at them. One screen had already tried to fix this
   with .replace(',','.') on the way out, which could never have worked —
   there was nothing left to replace.

   So: a field that takes a fraction must not be type="number", and every
   place that reads one must go through decNum. Both halves are checked here,
   because either one alone still loses the number. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const api=new Function(fs.readFileSync(path.join(ROOT,'core','dates.js'),'utf8')+
  ';return{decNum,decField}')();

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

t('a comma is a decimal point, because on this keyboard it is',()=>{
  is(api.decNum('83,5'),83.5);
  is(api.decNum('82,6'),82.6);
  is(api.decNum('0,5'),0.5);
  is(api.decNum('83.5'),83.5,'and a dot still works');
  is(api.decNum('83'),83,'and a whole number needs neither');
});

t('what is not a number comes back as nothing, not as zero',()=>{
  /* zero would be a weight, a measurement, a percentage — a silent lie */
  [' ','','abc','1.2.3','1,2,3','--5','kg',null,undefined].forEach(v=>
    is(api.decNum(v),null,JSON.stringify(v)+' is not a number: '));
});

t('spaces around what was typed do not lose it',()=>{
  is(api.decNum(' 82,60 '),82.6);
  is(api.decNum('1 000'),1000,'a thousands space is not a separator to argue with');
});

t('no field that takes a fraction is type="number" any more',()=>{
  /* The rule, enforced over the real files: type="number" and a fractional
     step cannot appear together, because that combination is exactly what
     eats the comma. */
  const bad=[];
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{
    const p=path.join(d,e.name);
    if(e.isDirectory())return walk(p);
    if(!/\.js$/.test(e.name))return;
    fs.readFileSync(p,'utf8').split('\n').forEach((l,i)=>{
      if(/type="number"/.test(l)&&/inputmode="decimal"|step="0?\.[0-9]/.test(l))
        bad.push(path.relative(ROOT,p)+':'+(i+1));
    });
  });
  walk(ROOT);
  is(bad,[],'these would swallow a comma');
});

t('every decimal field is read through decNum, never through + or parseFloat',()=>{
  /* The ids of the fields that take a fraction, and the line that reads each
     one. A read that goes through + or parseFloat gets NaN from "83,5". */
  const read=[];
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{
    const p=path.join(d,e.name);
    if(e.isDirectory())return walk(p);
    if(!/\.js$/.test(e.name))return;
    fs.readFileSync(p,'utf8').split('\n').forEach((l,i)=>{
      if(/input type="number"|placeholder=/.test(l))return;
      const m=/(?:\+|parseFloat\()\s*(?:String\()?\$\('#(bwin|ms_|a_|sw_|ph_bf)/.exec(l);
      if(m)read.push(path.relative(ROOT,p)+':'+(i+1)+'  '+l.trim().slice(0,70));
    });
  });
  walk(ROOT);
  is(read,[],'a decimal field read without decNum');
});

t('the shared field markup carries the keypad and no type="number"',()=>{
  const h=api.decField('id="x"');
  ok(/type="text"/.test(h),'text, so the comma survives being typed');
  ok(/inputmode="decimal"/.test(h),'and the keypad still shows digits');
  ok(!/type="number"/.test(h));
  ok(/id="x"/.test(h),'extra attributes are kept');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
