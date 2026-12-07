/* The shape of the API handler: who is let in, and in what order.

   What this was written for: POST /api/import/vision answered 500
   "Внутрішня помилка" to a signed-out caller with an empty body, on both
   addresses. The route sat ABOVE the session gate while reading `me`, which
   does not exist up there, so every call threw a ReferenceError that the
   handler's own catch turned into a 500. A route that spends the account's
   AI allowance and is metered per person was telling strangers the server
   was broken instead of that they were not signed in.

   These are read off the source rather than executed: api() is one long
   function over a dozen helpers, a live binding, a database and a vision
   model, and standing all of that up would test the mocks. What went wrong
   here is a question of ORDER, and order is exactly what a file can be asked
   about honestly.                                                           */
const fs=require('fs'),path=require('path');
const SRC=fs.readFileSync(path.join(__dirname,'..','worker','index.js'),'utf8');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* The body of api(), with comments and string literals blanked so that the
   word "me" inside a route path or a message cannot be mistaken for the
   session. Lengths are preserved, so every index still lines up with the
   real file. */
function apiBody(){
  const i=SRC.indexOf('async function api(req, env, url, ctx)');
  if(i<0)throw new Error('api() not found');
  let d=0,j=SRC.indexOf('{',i),end=j;
  for(let k=j;k<SRC.length;k++){
    if(SRC[k]==='{')d++;
    else if(SRC[k]==='}'){d--;if(!d){end=k;break}}
  }
  return SRC.slice(i,end+1);
}
function blank(s){
  let out='',i=0;
  const keep=n=>{out+=' '.repeat(n)};
  while(i<s.length){
    const c=s[i], n=s[i+1];
    if(c==='/'&&n==='*'){const e=s.indexOf('*/',i+2);const z=e<0?s.length:e+2;keep(z-i);i=z;continue}
    if(c==='/'&&n==='/'){const e=s.indexOf('\n',i);const z=e<0?s.length:e;keep(z-i);i=z;continue}
    if(c==='\''||c==='"'||c==='`'){
      let k=i+1;
      while(k<s.length&&s[k]!==c){if(s[k]==='\\')k++;k++}
      keep(Math.min(k,s.length-1)-i+1);i=k+1;continue;
    }
    out+=c;i++;
  }
  return out;
}

t('nothing above the session gate reads the session',()=>{
  const body=blank(apiBody());
  const gate=body.indexOf('const me = await currentUser');
  ok(gate>0,'the gate is there');
  const above=body.slice(0,gate);
  const hit=/\bme\b/.exec(above);
  ok(!hit,'`me` is used '+(hit?('at '+hit.index+' of '+gate):'')+
     ' before it exists — that is a ReferenceError the catch turns into a 500');
});

t('the gate answers 401, not something a caller has to guess at',()=>{
  const body=apiBody();
  const gate=body.indexOf('const me = await currentUser');
  const after=body.slice(gate,gate+260);
  ok(/if \(!me\) return bad\(/.test(after),'a missing session is refused right there');
  ok(/401/.test(after),'and refused as 401');
});

t('every import route is below the gate',()=>{
  /* They all either cost money or are metered per person. import/hevy and
     import/hevy-link are the deliberate exceptions — parsing a pasted key or
     a public link needs no account, and the comment above them says so — but
     neither may read `me`, which the first test already enforces. */
  const body=blank(apiBody());
  const gate=body.indexOf('const me = await currentUser');
  ['import/structure','import/suggest'].forEach(r=>{
    const at=apiBody().indexOf("'"+r+"'");
    ok(at>gate,r+' is handled before the session is known');
  });
});

t('a request body is judged before any work is done on it',()=>{
  /* Every one of these refuses a body it does not recognise with its own
     message, before a hash, a database read, a fetch or a model call. An
     empty body is a bad request; it is not an empty answer and it is not a
     server fault. */
  const checks=[
    ['importSuggest', /return bad\('Запит не схожий на перелік стовпців'\)/, 'the columns are tested'],
    ['hevyImport',    /return bad\('Ключ Hevy виглядає не так'\)/, 'the key is tested'],
    ['hevyLink',      /return bad\('Це не посилання Hevy на програму чи папку'\)/, 'the link is tested'],
  ];
  checks.forEach(([where,re,why])=>{
    const i=SRC.indexOf('function '+where);
    ok(i>=0,'found '+where);
    const chunk=SRC.slice(i,i+1600);
    ok(re.test(chunk),why+' in '+where);
    /* and tested before the first thing that costs anything */
    const guard=chunk.search(re);
    const spend=chunk.search(/await (aiHash|env\.DB|fetch|env\.AI|aiTables|renderPage|hevyGet)/);
    ok(guard>=0&&(spend<0||guard<spend),
       where+' starts work before it has decided the body is usable');
  });
});

t('an empty body cannot reach a model',()=>{
  /* The import reader (worker/import-ai.js, which replaced import/vision)
     decides the body first: anything that is not text or pictures is a bad
     request before a hash, a ledger row or a model call. Its behaviour is
     tested end to end in test/worker-import.test.js; this pins the order. */
  const S=require('fs').readFileSync(require('path').join(__dirname,'..','worker','import-ai.js'),'utf8');
  const i=S.indexOf('export async function importStructureRoute');
  const chunk=S.slice(i,i+1200);
  const bad400=chunk.indexOf('return dep.bad(');
  const spend=chunk.search(/dep\.(aiAsk|aiHash)/);
  ok(i>=0&&bad400>=0,'a body that is not usable is a bad request');
  ok(bad400<spend,'and it is refused before anything is spent');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
