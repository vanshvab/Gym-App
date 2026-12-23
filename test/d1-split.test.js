/* 23 Dec, the move to another Cloudflare account: D1 takes no statement over 100,000 bytes, and its own export of an
   account with a long history has them. The copy goes through a real SQLite here, before and after the split. */
const { DatabaseSync } = require('node:sqlite'), fs = require('fs'), path = require('path');
const { split } = require('../scripts/d1-split.js');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } }
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + ': ' + String(JSON.stringify(a)).slice(0, 80) + ' against ' + String(JSON.stringify(b)).slice(0, 80)); };
const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
const q = v => v === null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + v.replace(/'/g, "''") + "'";
const row = (tb, o) => `INSERT INTO "${tb}" (${Object.keys(o).map(k => `"${k}"`).join(',')}) VALUES(${Object.values(o).map(q).join(',')});`;
const load = sql => { const db = new DatabaseSync(':memory:'); db.exec(sql); return db; };
const parts = db => db.prepare('SELECT user_id,part,data FROM user_state_parts ORDER BY 1,2').all().map(r => ({ ...r }));

// Text that breaks a careless cut: quotes side by side, letters of two and four bytes, line ends, a ; and a ), .
const hard = ("''); -- ї'💪\n" + 'Aa+/9=,').repeat(16000);
const dump = 'PRAGMA defer_foreign_keys=TRUE;\n' + schema + '\n' + [
  row('user_state_parts', { user_id: 'u1', part: 0, data: hard }),
  row('user_state_parts', { user_id: 'u1', part: 1, data: 'x'.repeat(320000) }),
  row('user_state_parts', { user_id: "u'2", part: 0, data: 'short; one' }),
].join('\n');
t('every statement fits D1, and the rows are the same to the letter', () => {
  const r = split(dump);
  is(r.rows, 2, 'long rows');
  const longest = Math.max(...r.sql.split(/;\n(?=INSERT|UPDATE)/).map(s => Buffer.byteLength(s)));
  if (longest > 100000) throw new Error('a statement of ' + longest + ' bytes');
  const a = parts(load(dump)), b = parts(load(r.sql));
  is(a.length, 3, 'rows before'); is(b, a, 'rows after');
});
t('the tables and indexes come out as they went in', () => {
  const names = db => db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY 1,2").all().map(r => ({ ...r }));
  is(names(load(split(dump).sql)), names(load(dump)), 'schema');
});
t('a file cut short is refused, not half imported', () => {
  let said = ''; try { split(dump.slice(0, -40)); } catch (e) { said = e.message; }
  is(/export it again/.test(said), true, 'refused');
});
t('a long value that is not text is refused by name', () => {
  let said = ''; try { split(`INSERT INTO "avatars" ("user_id","data","v") VALUES('u1',X'${'ab'.repeat(60000)}',1);`); } catch (e) { said = e.message; }
  is(said, 'a long value that is not text in "avatars", column "data"', 'said');
});
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
