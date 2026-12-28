#!/usr/bin/env node
/* Write worker/schema-sql.js: schema.sql as a JavaScript string, the copy the
   Worker applies to its own database (worker/schema.js).

   Why a generated file and not `import '../schema.sql'`: wrangler would bundle
   that as text, but Node (every test that imports worker/index.js) cannot
   import a .sql file. So schema.sql stays the one source, this script turns it
   into a module, and test/worker-schema.test.js fails when the two differ —
   a changed schema.sql runs every test that reads it in CI (scripts/ci-select.js), so
   a forgotten run of this script cannot reach main.

     node scripts/schema-sql.js           write the module
     node scripts/schema-sql.js --check   exit 1 if it is out of date      */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const OUT=path.join(ROOT,'worker','schema-sql.js');
function render(sql){
  return '/* Generated from schema.sql by scripts/schema-sql.js — do not edit by hand:\n'+
         '   change schema.sql and run `node scripts/schema-sql.js`. */\n'+
         'export const SCHEMA_SQL = '+JSON.stringify(sql)+';\n';
}
module.exports={render,OUT};
if(require.main===module){
  const want=render(fs.readFileSync(path.join(ROOT,'schema.sql'),'utf8'));
  const have=fs.existsSync(OUT)?fs.readFileSync(OUT,'utf8'):'';
  if(process.argv.includes('--check')){
    if(have!==want){console.error('worker/schema-sql.js is out of date: run node scripts/schema-sql.js');process.exit(1)}
    console.log('worker/schema-sql.js matches schema.sql');
  }else if(have!==want){fs.writeFileSync(OUT,want);console.log('wrote worker/schema-sql.js')}
  else console.log('worker/schema-sql.js already matches schema.sql');
}
