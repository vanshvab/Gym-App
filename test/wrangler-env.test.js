/* The two deployments, read side by side.

   overhuman.app is served by [env.legacy] until the domain finishes moving
   accounts, and a named environment does NOT inherit the top-level [vars]:
   wrangler replaces the block wholesale. The legacy block held MAIL_FROM and
   nothing else, so the deployment the public actually uses had no
   AI_PROVIDERS and no model names — and a provider with no model is skipped,
   which switched the whole AI layer off on the live site without a word.

   Nothing in the app can notice that, because it is designed to work with
   the AI layer absent. So it is checked here: whatever the two environments
   set, they set the same things.                                            */
const fs=require('fs'),path=require('path');
const TOML=fs.readFileSync(path.join(__dirname,'..','wrangler.toml'),'utf8');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* The keys and values of one [header] block, up to the next block. */
function block(name){
  const i=TOML.indexOf('\n['+name+']');
  if(i<0)return null;
  const rest=TOML.slice(i+1), end=rest.indexOf('\n[', 1);
  const body=end<0?rest:rest.slice(0,end);
  const out={};
  body.split('\n').slice(1).forEach(l=>{
    const s=l.trim();
    if(!s||s[0]==='#')return;
    const m=s.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if(m)out[m[1]]=m[2].trim();
  });
  return out;
}

t('both environments set the same variables',()=>{
  const main=block('vars'), leg=block('env.legacy.vars');
  ok(main,'the top-level vars block is there');
  ok(leg,'and the legacy one');
  is(Object.keys(leg).sort(),Object.keys(main).sort(),
     'the live deployment is missing some of them, and a missing model switches a provider off');
});

t('and the same values, so the two do not drift',()=>{
  const main=block('vars'), leg=block('env.legacy.vars');
  Object.keys(main).forEach(k=>is(leg[k],main[k],k+' differs between the two deployments:'));
});

t('each environment names the database it talks to',()=>{
  /* They are different databases in different accounts, and that is the
     point of the split — but each must name one, or a deploy binds DB to
     nothing and every request that touches storage fails. */
  ok(/\[\[d1_databases\]\][\s\S]*?database_id\s*=\s*"[0-9a-f-]{36}"/.test(TOML),'the main one');
  ok(/\[\[env\.legacy\.d1_databases\]\][\s\S]*?database_id\s*=\s*"[0-9a-f-]{36}"/.test(TOML),'the legacy one');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
