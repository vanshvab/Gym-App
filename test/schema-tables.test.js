/* Every table the Worker makes is in schema.sql — the project rule, checked.

   What this was written for: push.js and research.js created their tables
   on first use and schema.sql never mentioned them. A database made from the
   schema (a new account, the second Cloudflare account, any test stand) had
   no push_settings until some other route happened to run first in the same
   isolate, so "save notification settings" answered 500 depending on what
   had been called before it. The schema must be complete on its own; the
   in-code CREATE ... IF NOT EXISTS stays only so older databases keep working.

   Checked by running the schema, not by reading it: a statement in the file
   that does not actually create the table would still fail here.          */
const fs=require('fs'),path=require('path');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
const made=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','index')").all().map(r=>r.name));
const wanted=[];
for(const f of fs.readdirSync(path.join(ROOT,'worker')).filter(f=>f.endsWith('.js'))){
  const s=fs.readFileSync(path.join(ROOT,'worker',f),'utf8');
  for(const m of s.matchAll(/CREATE (TABLE|INDEX) IF NOT EXISTS (\w+)/g))wanted.push([f,m[1],m[2]]);
}

t('the Worker creates tables at all (the scan found them)',()=>ok(wanted.length>=20,'found '+wanted.length));
t('every table and index the Worker creates exists after running schema.sql alone',()=>{
  const missing=wanted.filter(([,,n])=>!made.has(n)).map(([f,k,n])=>f+': '+k+' '+n);
  ok(!missing.length,'missing from schema.sql: '+missing.join(', '));
});
t('running schema.sql twice changes nothing (both databases are built from it)',()=>{
  db.exec(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  ok(true);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
