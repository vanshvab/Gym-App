/* The live database is what schema.sql says, on both accounts, with no step
   run by hand (worker/schema.js).

   What the person saw (Ivan, 15 Dec): the feed said "No connection". #86 had
   added comments, workout_photos and account_erase to schema.sql; nothing
   ever applied them to the production D1, so GET /api/feed threw on
   `SELECT COUNT(*) FROM comments` and answered 500. The test stand never saw
   it: it builds every database from schema.sql, so its tables were always
   there.

   Checked here, against node:sqlite (the harness's D1):
     - the Worker's copy of schema.sql is schema.sql (scripts/schema-sql.js);
     - every SQL statement in worker/ prepares against the database schema.sql
       makes: a table or a column the file does not create is a red test;
     - on an empty database the Worker creates every table, column and index of
       schema.sql; on a full one it changes nothing, and the next isolate pays
       one read;
     - a column schema.sql has and an existing table lacks is added, for every
       column that can be; one that cannot (NOT NULL with no DEFAULT, PRIMARY
       KEY, UNIQUE) appears only in a new table (worker-schema.fixed.json);
     - the database of 15 Dec: the feed answers 200, through the real Worker.

     node test/worker-schema.test.js
     node test/worker-schema.test.js --grow   list the fixed columns of NEW tables */
const fs=require('fs'),path=require('path');
process.removeAllListeners('warning');
const {DatabaseSync}=require('node:sqlite');
const {boot,d1,ROOT}=require('./worker-harness');
const {render}=require('../scripts/schema-sql.js');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const SCHEMA=fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8');
const FIXED_FILE=path.join(__dirname,'worker-schema.fixed.json');

/* What SQLite itself says a database holds: every table and index with its
   columns (name, type, not null, default, pk) — independent of the parser in
   worker/schema.js. */
function shape(db){
  const out={};
  for(const r of db.prepare("SELECT type,name,tbl_name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()){
    if(r.type==='table')out['table '+r.name]=db.prepare('PRAGMA table_info("'+r.name+'")').all()
      .map(c=>[c.name,c.type,c.notnull,c.dflt_value,c.pk]).sort((a,b)=>a[0]<b[0]?-1:1);
    if(r.type==='index')out['index '+r.name]=[r.tbl_name].concat(db.prepare('PRAGMA index_info("'+r.name+'")').all().map(c=>c.name));
  }
  return out;
}
function fromSchema(){const db=new DatabaseSync(':memory:');db.exec(SCHEMA);return db}
const WANT=shape(fromSchema());

/* A D1 stand-in over a given node:sqlite database, counting the statements
   the Worker sends (a batch counts each statement inside it). */
function counted(sql){
  const D=d1(sql);let n=0;
  const prep=D.prepare;
  D.prepare=s=>{n++;return prep(s)};
  return{D,count:()=>n,reset:()=>{n=0}};
}

let S;   /* worker/schema.js */

t('the Worker\'s copy of schema.sql is schema.sql (run node scripts/schema-sql.js)',()=>{
  is(fs.readFileSync(path.join(ROOT,'worker','schema-sql.js'),'utf8')===render(SCHEMA),true,'worker/schema-sql.js is out of date:');
});

t('the parser sees every table, column and index SQLite makes from schema.sql',()=>{
  const P=S.schemaParse(SCHEMA);
  const mine={};
  P.tables.forEach(x=>{mine['table '+x.name]=x.columns.map(c=>c.name).sort()});
  const theirs={};
  Object.keys(WANT).filter(k=>k.startsWith('table ')).forEach(k=>{theirs[k]=WANT[k].map(c=>c[0])});
  const sorted=o=>Object.keys(o).sort().map(k=>[k,o[k]]);
  is(sorted(mine),sorted(theirs),'tables and columns');
  is(P.indexes.length,Object.keys(WANT).filter(k=>k.startsWith('index ')).length,'indexes');
  is(P.other,[],'statements that are neither a table nor an index');
});

t('an empty database gets every table, column and index of schema.sql',async()=>{
  const X=counted('');
  const r=await S.schemaApply({DB:X.D});
  ok(r.ran,'it did not run');
  is(shape(X.D.db),WANT,'the database after the first run:');
  is(r.created.length,S.schemaParse(SCHEMA).tables.length,'tables reported as created');
  is(r.added,[],'columns reported as added');
  ok(X.D.db.prepare("SELECT COUNT(*) AS n FROM schema_meta WHERE k LIKE 'schema:%'").get().n===1,'the version row is written');
});

t('on a full database it changes nothing, and the next isolate reads one row',async()=>{
  const X=counted(null);
  X.D.db.prepare("INSERT INTO users (id,email,handle,created_at) VALUES ('u1','a@example.no','anna',1)").run();
  const before=X.D.db.prepare("SELECT type,name,sql FROM sqlite_master ORDER BY name").all();
  const r=await S.schemaApply({DB:X.D});
  is([r.ran,r.created,r.added],[true,[],[]],'first run on a database made from schema.sql');
  is(X.D.db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name <> 'schema_meta' ORDER BY name").all(),
     before.filter(x=>x.name!=='schema_meta'),'sqlite_master moved');
  is(X.D.db.prepare('SELECT id,email,handle FROM users').all().map(x=>Object.assign({},x)),[{id:'u1',email:'a@example.no',handle:'anna'}],'a row was touched');
  X.reset();
  is((await S.schemaApply({DB:X.D})).ran,false,'second run');
  is(X.count(),1,'statements sent once this version is in');
});

t('a database of the 15 Dec (no comments, workout_photos, account_erase) gets exactly those back',async()=>{
  const X=counted(SCHEMA+'\nDROP TABLE comments; DROP TABLE workout_photos; DROP TABLE account_erase; DROP TABLE schema_meta;');
  const r=await S.schemaApply({DB:X.D});
  is(r.created.sort(),['account_erase','comments','schema_meta','workout_photos'],'created');
  is(shape(X.D.db),WANT,'the database after the run:');
});

/* Every column SQLite lets us take out of the database schema.sql makes —
   with the indexes over it — is put back by the run, with its type, NOT NULL
   and DEFAULT. A column that cannot be added is in the fixed list instead. */
t('a column schema.sql has and an existing table lacks is added, for every column',async()=>{
  const P=S.schemaParse(SCHEMA);let tried=0;const wrong=[];
  for(const tb of P.tables)for(const c of tb.columns){
    if(!S.columnAddable(c.def))continue;
    const db=fromSchema();
    for(const ix of db.prepare("SELECT name,sql FROM sqlite_master WHERE type='index' AND tbl_name=? AND sql IS NOT NULL").all(tb.name))
      if(new RegExp('\\b'+c.name+'\\b').test(ix.sql.slice(ix.sql.indexOf('(')))) db.exec('DROP INDEX '+ix.name);
    try{db.exec('ALTER TABLE "'+tb.name+'" DROP COLUMN "'+c.name+'"')}catch(e){wrong.push(tb.name+'.'+c.name+' cannot be dropped to test: '+e.message);continue}
    const r=await S.schemaApply({DB:d1(db)});
    tried++;
    if(JSON.stringify(r.added)!==JSON.stringify([tb.name+'.'+c.name]))wrong.push(tb.name+'.'+c.name+': added '+JSON.stringify(r.added));
    else if(JSON.stringify(shape(db))!==JSON.stringify(WANT))wrong.push(tb.name+'.'+c.name+': the table differs after the run');
  }
  ok(tried>=70,'only '+tried+' columns tried');
  is(wrong,[],'columns not restored:');
});

t('a column ALTER TABLE cannot add is never added to a table that already exists (worker-schema.fixed.json)',()=>{
  const P=S.schemaParse(SCHEMA);
  const F=JSON.parse(fs.readFileSync(FIXED_FILE,'utf8'));
  const now=[];P.tables.forEach(tb=>tb.columns.forEach(c=>{if(!S.columnAddable(c.def))now.push(tb.name+'.'+c.name)}));
  const known=new Set(F.tables), listed=new Set(F.fixed);
  const bad=now.filter(x=>!listed.has(x));
  if(process.argv.includes('--grow')){
    const late=bad.filter(x=>known.has(x.split('.')[0]));
    ok(!late.length,'not grown — these are new columns of tables that already exist, and the live database cannot get them: '+late.join(', ')+'. Give each a DEFAULT, or drop NOT NULL / UNIQUE.');
    F.tables=[...new Set(F.tables.concat(P.tables.map(x=>x.name)))].sort();
    F.fixed=[...new Set(F.fixed.concat(bad))].sort();
    fs.writeFileSync(FIXED_FILE,JSON.stringify(F,null,1)+'\n');
    return;
  }
  ok(!bad.length,'columns that ALTER TABLE ADD COLUMN refuses: '+bad.join(', ')+
     '. In a new table: node test/worker-schema.test.js --grow. Added to an existing table: give it a DEFAULT or make it nullable — the live database cannot get it otherwise.');
  const newTables=P.tables.map(x=>x.name).filter(n=>!known.has(n));
  ok(!newTables.length,'tables not in worker-schema.fixed.json: '+newTables.join(', ')+' — node test/worker-schema.test.js --grow');
});

/* ---- every SQL statement the Worker sends names what schema.sql creates ---- */

/* The string literals of a JS source, with the line each starts on; a
   template's ${…} becomes \u0000. Comments and regular expressions skipped. */
function literals(src){
  const out=[];let i=0,line=1,prev='(';const n=src.length;
  function tpl(){
    let s='';const start=line;
    while(i<n){const c=src[i];
      if(c==='\\'){s+=src[i]+src[i+1];i+=2;continue}
      if(c==='`'){i++;return{text:s,line:start}}
      if(c==='$'&&src[i+1]==='{'){i+=2;let d=1;
        while(i<n&&d){const ch=src[i];
          if(ch==='`'){i++;out.push(tpl());continue}
          if(ch==='\''||ch==='"'){const q=ch;i++;while(i<n&&src[i]!==q){if(src[i]==='\\')i++;i++}i++;continue}
          if(ch==='{')d++;else if(ch==='}'){d--;if(!d){i++;break}}
          if(ch==='\n')line++;i++}
        s+='\u0000';continue}
      if(c==='\n')line++;s+=c;i++}
    return{text:s,line:start};
  }
  while(i<n){const c=src[i];
    if(c==='\n'){line++;i++;continue}
    if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++;continue}
    if(c==='/'&&src[i+1]==='*'){i+=2;while(i<n&&!(src[i]==='*'&&src[i+1]==='/')){if(src[i]==='\n')line++;i++}i+=2;continue}
    if(c==='/'&&/[(,=:\[!&|?{};]/.test(prev)){i++;let cls=false;
      while(i<n&&src[i]!=='\n'){const ch=src[i];if(ch==='\\'){i+=2;continue}if(ch==='[')cls=true;else if(ch===']')cls=false;else if(ch==='/'&&!cls)break;i++}
      i++;prev='x';continue}
    if(c==='\''||c==='"'){const q=c,start=line;i++;let s='';while(i<n&&src[i]!==q){if(src[i]==='\\'){s+=src[i+1];i+=2;continue}s+=src[i];i++}i++;out.push({text:s,line:start});prev='x';continue}
    if(c==='`'){i++;out.push(tpl());prev='x';continue}
    if(!/\s/.test(c))prev=c;i++}
  return out;
}
const SQL_START=/^\s*(SELECT|INSERT|UPDATE|DELETE|WITH|REPLACE|CREATE|ALTER|DROP)\s/;
/* Statements in worker/ checked against the database schema.sql makes. An
   unknown table or column is a finding; a piece of a statement built up with
   `+` is not a statement and is counted apart. */
function checkSql(files,db){
  const found=[],pieces=[];let checked=0;
  for(const [f,src] of files)for(const L of literals(src)){
    if(!SQL_START.test(L.text))continue;
    const sql=L.text.replace(/\u0000/g,'1');
    try{db.prepare(sql);checked++}
    catch(e){const m=String(e.message);
      if(/no such (table|column)|has no column/i.test(m))found.push(f+':'+L.line+' '+m);
      else pieces.push(f+':'+L.line+' '+m+' | '+sql.replace(/\s+/g,' ').slice(0,60))}
  }
  return{found,pieces,checked};
}
function workerFiles(){
  const out=[];(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);
    if(fs.statSync(p).isDirectory())walk(p);else if(f.endsWith('.js')&&f!=='schema-sql.js')out.push([path.relative(ROOT,p),fs.readFileSync(p,'utf8')])}})(path.join(ROOT,'worker'));
  return out;
}
/* The pieces known not to be whole statements, by file and what SQLite says. */
const PIECES=[
  /* the kinds' IN (…) is joined on after it */
  /^worker\/garmin\.js:\d+ incomplete input \| DELETE FROM garmin_records WHERE user_id = \?1 AND source_typ/,
  /* the in-code migrations that predate worker/schema.js: a column added by name */
  /^worker\/index\.js:\d+ duplicate column name: code_hash \| ALTER TABLE login_codes ADD COLUMN code_hash/,
  /^worker\/index\.js:\d+ incomplete input \| ALTER TABLE ai_calls ADD COLUMN/,
  /^worker\/billing\.js:\d+ duplicate column name: tier \| ALTER TABLE billing_subs ADD COLUMN tier TEXT$/,   // for a database made before Max
  /^worker\/mcp\.js:\d+ duplicate column name: (can_write|terms|can_cycle) \| ALTER TABLE mcp_(requests|grants) ADD COLUMN \1 INTEGER$/,   // for a database made before them
  /* worker/schema.js itself: the column and its table come from schema.sql */
  /^worker\/schema\.js:\d+ unrecognized token: "\"" \| ALTER TABLE "$/,
  /* the Art. 15 export (worker/admin.js exportSelect) turns each account.js ERASE
     statement, which this test checks whole, into a SELECT of the same rows */
  /^worker\/admin\.js:\d+ incomplete input \| SELECT \* FROM $/,
];

t('every SQL statement in worker/ names only tables and columns schema.sql creates',()=>{
  const r=checkSql(workerFiles(),fromSchema());
  ok(r.checked>=350,'only '+r.checked+' statements found: the scanner no longer reads worker/');
  is(r.found,[],'tables or columns schema.sql does not create:');
  const odd=r.pieces.filter(p=>!PIECES.some(re=>re.test(p)));
  is(odd,[],'statements that are neither checked nor a known piece (make them whole, or list them here with why):');
});

t('the check finds a table or a column schema.sql does not create (the defect put back)',()=>{
  const db=fromSchema();
  const src="await env.DB.prepare(`SELECT w.id, (SELECT COUNT(*) FROM commentz c WHERE c.workout_id = w.id) AS n FROM workouts w WHERE ${x}`).all();\n"+
            "await env.DB.prepare('UPDATE workouts SET liked_by = ?1 WHERE id = ?2').run();\n"+
            "const re = /'SELECT nope FROM nowhere'/; // SELECT * FROM nothing\n";
  const r=checkSql([['worker/x.js',src]],db);
  is(r.found.length,2,'findings '+JSON.stringify(r.found));
  ok(/commentz/.test(r.found[0])&&/liked_by/.test(r.found[1]),JSON.stringify(r.found));
});

/* ---- through the real Worker ---- */

t('the feed answers 200 on the database of 15 Dec, where it said "No connection"',async()=>{
  const W=await boot({schema:SCHEMA+'\nDROP TABLE comments; DROP TABLE workout_photos; DROP TABLE account_erase; DROP TABLE schema_meta;'});
  const a=W.user('anna'),b=W.user('bjorn');
  await W.call('POST','friends/request',{handle:b.handle},a);
  await W.call('POST','friends/respond',{handle:a.handle,accept:true},b);
  await W.call('POST','workouts',{workouts:[{id:'wb1',date:'2026-12-08',title:'Push',payload:{}}]},b);
  const r=await W.call('GET','feed',undefined,a);
  is(r.status,200,'GET /api/feed');
  ok(r.data.feed.some(w=>w.id==='wb1'&&w.comments===0),'the friend\'s workout with its comment count: '+JSON.stringify(r.data));
  const c=await W.call('POST','comments',{workout_id:'wb1',body:'Bra jobba'},a);
  is(c.status,200,'POST /api/comments');
  is(shape(W.DB.db),WANT,'the database after the first request:');
});

t('the cron brings the database up too (a cron can be the first thing an isolate runs)',async()=>{
  const worker=(await import(path.join(ROOT,'worker','index.js'))).default;
  const D=d1(SCHEMA+'\nDROP TABLE comments; DROP TABLE schema_meta;');
  const waits=[];
  await worker.scheduled({cron:'*/15 * * * *',scheduledTime:Date.now()},{DB:D},{waitUntil:p=>waits.push(Promise.resolve(p).catch(()=>{}))});
  await Promise.all(waits);
  ok(D.db.prepare("SELECT name FROM sqlite_master WHERE name='comments'").get(),'comments is still missing after the cron');
});

t('a database that cannot be reached does not stop the request, and is tried again later',async()=>{
  let calls=0;
  const broken={prepare:()=>{calls++;throw new Error('D1_ERROR: network connection lost')},batch:async()=>{calls++;throw new Error('D1_ERROR')}};
  const logs=[],log=console.log;console.log=(...a)=>logs.push(a.join(' '));
  try{
    await S.schemaReady({DB:broken});
    const after=calls;
    await S.schemaReady({DB:broken});
    is(calls,after,'tried again within the minute');
  }finally{console.log=log}
  ok(logs.some(l=>/^schema /.test(l)),'the failure is in the log: '+JSON.stringify(logs));
});

(async()=>{
  S=await import(path.join(ROOT,'worker','schema.js'));
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
