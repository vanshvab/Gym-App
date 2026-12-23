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

/* The Worker's own paths have to reach the Worker.

   Sign in with Google is a navigation, not a fetch: the button sends the
   browser to /api/auth/google/start and expects a 302 on to Google. The
   asset layer answers before the Worker, and with
   not_found_handling = "single-page-application" it answers every navigation
   it cannot match with index.html — so that navigation got the app's own
   HTML, the Worker never ran, and sign-in did nothing at all. From inside
   the page fetch('/api/auth/google/start') worked the whole time, which is
   what made it look like the Worker was fine.

   run_worker_first says which paths are asked of the Worker before the
   assets are consulted. Both environments need it, because a named
   environment replaces the [assets] block wholesale rather than inheriting
   it — and the legacy one is the deployment the public uses. */
function assets(name){
  const b=block(name);
  if(!b)return null;
  const out={};
  Object.keys(b).forEach(function(k){out[k]=b[k]});
  return out;
}
['assets','env.legacy.assets'].forEach(function(name){
  t(name+' sends the Worker its own paths first',function(){
    const a=assets(name);
    ok(a,'the ['+name+'] block is missing, so that deployment has no asset rules of its own');
    ok(a.run_worker_first,'['+name+'] has no run_worker_first: a navigation to /api/* is answered with index.html and the Worker never runs');
    ok(/"\/api\/\*"/.test(a.run_worker_first),
      '['+name+'] does not send /api/* to the Worker: '+a.run_worker_first);
    ok(/"\/login"/.test(a.run_worker_first),
      '['+name+'] does not send /login to the Worker, so the link in the sign-in letter opens the app instead: '+a.run_worker_first);
  });
});
t('and the rule is paired with the SPA handling that makes it necessary',function(){
  ['assets','env.legacy.assets'].forEach(function(name){
    const a=assets(name);
    if(a&&/single-page-application/.test(a.not_found_handling||''))
      ok(a.run_worker_first,'['+name+'] falls back to index.html for every unmatched navigation and does not exempt the Worker');
  });
});

/* The service worker has to leave those paths alone too: it was not the
   cause this time — the same failure happens on workers.dev, where no
   service worker is installed — but a navigation fallback that served
   index.html for /api/* would reproduce it exactly, on phones only, and be
   much harder to see. */
t('the service worker does not answer the Worker\'s paths either',function(){
  const SW=fs.readFileSync(path.join(__dirname,'..','public','sw.js'),'utf8');
  ok(/pathname\.startsWith\('\/api\/'\)/.test(SW),
    'the service worker no longer steps aside for /api/, so on a phone every API call could be answered from the cache');
  ok(/pathname\s*===\s*'\/login'/.test(SW),'and /login');
});

/* Every block, not only [vars]. A named environment inherits none of the
   top-level tables — assets, D1, the AI binding, the Durable Object, the
   cron — so each one the main deployment has must be repeated under
   env.legacy with the same contents. The one thing allowed to differ is the
   database id: two accounts, two databases, which is the point of the split.
   Migrations are top-level only and shared, so they have no twin. */
function tables(){
  const out={};let cur=null;
  TOML.split('\n').forEach(function(l){
    const s=l.replace(/\s+#.*$/,'').trim();
    if(!s||s[0]==='#')return;
    const h=s.match(/^\[\[?\s*([A-Za-z0-9_.]+)\s*\]\]?$/);
    if(h){cur=h[1];(out[cur]=out[cur]||[]).push({});return}
    const m=s.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if(m){const at=cur||'';(out[at]=out[at]||[{}]);out[at][out[at].length-1][m[1]]=m[2].trim()}
  });
  return out;
}
const TABLES=tables();
const TWINLESS=['','vars','migrations'];   /* top-level keys, the vars (tested above), shared migrations */
/* The reverse case: what the account behind env.legacy does not have. Ivan, 23 Dec: R2 is switched on only in the new
   account. A binding to a bucket that is not there stops the deploy, so a twin here would stop the live site's. */
const MAIN_ONLY=['r2_buckets'];
MAIN_ONLY.forEach(function(name){
  t('['+name+'] is only in the account that has it: under env.legacy it would stop the live site\'s deploy',function(){
    ok(TABLES[name],'the main deployment has no ['+name+']');
    ok(!TABLES['env.legacy.'+name],'[env.legacy.'+name+'] names something that account does not have');
  });
});
Object.keys(TABLES).filter(n=>!/^env\./.test(n)&&TWINLESS.concat(MAIN_ONLY).indexOf(n)<0).forEach(function(name){
  t('['+name+'] is repeated under env.legacy with the same contents',function(){
    const main=TABLES[name], leg=TABLES['env.legacy.'+name];
    ok(leg,'the live deployment has no [env.legacy.'+name+']: a named environment inherits nothing, so it runs without it');
    is(leg.length,main.length,'['+name+'] count');
    main.forEach(function(m,i){
      const a=Object.assign({},m), b=Object.assign({},leg[i]);
      if(name==='d1_databases'){delete a.database_id;delete b.database_id}
      is(b,a,'['+name+'] #'+(i+1)+' differs between the two deployments:');
    });
  });
});
t('the parser sees every block it is meant to compare',function(){
  /* The loop above passes trivially if the parser finds no tables. */
  ok(['assets','d1_databases','ai','durable_objects.bindings','triggers'].every(n=>TABLES[n]&&TABLES['env.legacy.'+n]),
     'the parser no longer sees the blocks it is meant to compare: '+Object.keys(TABLES).join(', '));
});
/* 23 Dec: two pull requests carried the same [[r2_buckets]] block, git kept both, and the new account's deploy stopped. */
t('a deployment names each of its bindings once',function(){
  const names={main:[],legacy:[]};
  Object.keys(TABLES).forEach(function(n){
    const at=/^env\.legacy\./.test(n)?names.legacy:names.main;
    TABLES[n].forEach(function(b){const k=b.binding||(/durable_objects\.bindings$/.test(n)&&b.name);if(k)at.push(k)});
  });
  Object.keys(names).forEach(function(d){
    ok(names[d].length>3,'the parser no longer sees the bindings of '+d);
    is(names[d].filter((k,i)=>names[d].indexOf(k)!==i),[],d+' names a binding twice:');
  });
});
t('both deployments are the same Worker',function(){
  is((TABLES['env.legacy']||[{}])[0].name,TABLES[''][0].name,'name');
});

/* A variable nothing reads is a promise nothing keeps. AI_USER_DAY and
   AI_USER_MONTH stayed in both blocks after the code stopped reading them
   (row 81, 7 Dec), and SECURITY.md went on describing them as the ceiling
   that stops a stolen session — a limit that no longer existed. */
t('every variable set in [vars] is read by the Worker',function(){
  const W=fs.readdirSync(path.join(__dirname,'..','worker')).filter(f=>/\.js$/.test(f))
    .map(f=>fs.readFileSync(path.join(__dirname,'..','worker',f),'utf8')).join('\n');
  const dead=Object.keys(block('vars')).filter(k=>!new RegExp("env\\."+k+"\\b|'"+k+"'").test(W));
  is(dead,[],'set in wrangler.toml but read nowhere in worker/:');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
