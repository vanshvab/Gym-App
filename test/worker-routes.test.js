/* The shape of the API handler: who is let in, and in what order.

   What this was written for: POST /api/import/vision answered 500
   "Внутрішня помилка" to a signed-out caller with an empty body, on both
   addresses. The route sat ABOVE the session gate while reading `me`, which
   does not exist up there, so every call threw a ReferenceError that the
   handler's own catch turned into a 500. A route that spends the account's
   AI allowance and is metered per person was telling strangers the server
   was broken instead of that they were not signed in.

   Since D2 the routes are one table (worker/index.js ROUTES) and one
   dispatcher (worker/router.js) applies session → rate limit → body →
   handler for all of them. The questions are the same; they are now asked
   of the table, read as data (test/worker-route-table.js), and of the
   dispatcher, run with stand-in hooks.                                     */
const fs=require('fs'),path=require('path');
const SRC=fs.readFileSync(path.join(__dirname,'..','worker','index.js'),'utf8');
const { routeTable, routeFor }=require('./worker-route-table.js');
const TABLE=routeTable(SRC);

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

t('no public route reads the session',()=>{
  /* The router hands `me` only to 'user' and 'optional' routes. A public
     handler that takes it would read null and answer for nobody. */
  const bad=TABLE.filter(r=>r.auth==='public'&&r.uses.indexOf('me')>=0).map(r=>r.methods+' '+r.path);
  ok(!bad.length,'public routes that take `me`: '+bad.join(', '));
  ok(TABLE.length>40,'the table was read ('+TABLE.length+' routes)');
});

t('a route that needs a session is refused with 401 by the router',()=>{
  const r=fs.readFileSync(path.join(__dirname,'..','worker','router.js'),'utf8');
  ok(/if \(!me && found\.auth === 'user'\) return hooks\.refuse\('auth'\)/.test(r),'the router refuses a missing session');
  ok(/kind === 'auth'\) return bad\('[^']+', 401\)/.test(SRC),'and the Worker says it as 401');
});

t('every import route that costs money needs a session',()=>{
  /* import/hevy and import/hevy-link are the deliberate exceptions —
     parsing a pasted key or a public link needs no account. */
  ['import/structure','import/suggest'].forEach(p=>{
    const r=routeFor(TABLE,'POST',p);
    ok(r,p+' is in the table');
    ok(r.auth==='user',p+' is '+r.auth+', not user');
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
