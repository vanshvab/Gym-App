#!/usr/bin/env node
/* A D1 export that D1 itself takes back.
     node scripts/d1-split.js move.sql move-ready.sql
   D1 refuses any SQL statement over 100,000 bytes, yet its own export writes a row as one INSERT however long it is, so
   the copy of an account with a long history does not import ("Statement too long"). Here such a row goes in with the
   start of its text, and the rest is added by UPDATEs, each under the limit. Every other statement passes as it was. It
   prints counts and sizes only, never what is in the rows. */
const fs = require('fs');
const LIMIT = 100000, ROOM = 90000;
const bytes = s => Buffer.byteLength(s, 'utf8');

// Statements of a dump: a ; inside a '…' or a "…" is text, and one inside a trigger's body belongs to the trigger.
function statements(sql) {
  const out = [];
  let from = 0, i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'" || c === '"') i = endOfQuoted(sql, i);
    else if (c === '-' && sql[i + 1] === '-') { const n = sql.indexOf('\n', i); i = n < 0 ? sql.length : n; }
    else if (c === ';') {
      const s = sql.slice(from, i + 1);
      i++;
      if (/^\s*CREATE\s+TRIGGER\b/i.test(s) && !/\bEND\s*;$/i.test(s)) continue;
      out.push(s.trim()); from = i;
    } else i++;
  }
  if (sql.slice(from).trim()) throw new Error('the file ends in the middle of a statement: export it again');
  return out;
}
function endOfQuoted(s, i) {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) if (s[j] === q) { if (s[j + 1] === q) j++; else return j + 1; }
  throw new Error('the file ends inside a text: export it again');
}
// 'a, b', 7, "c" → its top-level parts.
function list(s) {
  const out = [];
  let from = 0, depth = 0, i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "'" || c === '"') { i = endOfQuoted(s, i); continue; }
    if (c === '(') depth++; else if (c === ')') depth--;
    else if (c === ',' && !depth) { out.push(s.slice(from, i).trim()); from = i + 1; }
    i++;
  }
  return out.concat(s.slice(from).trim());
}
// The inside of a long '…' in pieces under ROOM bytes: never between the two quotes of '' and never inside a character.
function pieces(text) {
  const out = [];
  let cur = [], n = 0;
  for (const u of text.match(/''|[^']/gsu) || []) {
    const b = bytes(u);
    if (n + b > ROOM) { out.push(cur.join('')); cur = []; n = 0; }
    cur.push(u); n += b;
  }
  return out.concat(cur.join(''));
}
function splitRow(sql) {
  const m = /^INSERT INTO ("(?:[^"]|"")+"|\w+) \(/.exec(sql);
  const close = m ? sql.indexOf(')', m[0].length) : -1;
  const vals = m && /^\) VALUES ?\(/.exec(sql.slice(close));
  if (!vals || !/\)\s*;$/.test(sql)) throw new Error('a statement over the limit that is not a plain INSERT: ' + sql.slice(0, 60).replace(/'.*/s, ''));
  const cols = list(sql.slice(m[0].length, close)), row = list(sql.slice(close + vals[0].length).replace(/\)\s*;$/, ''));
  if (cols.length !== row.length) throw new Error('columns and values do not match in ' + m[1]);
  const long = row.map(v => bytes(v) > 1000);
  const where = cols.filter((c, i) => !long[i]).map((c) => c + ' IS ' + row[cols.indexOf(c)]).join(' AND ');
  if (!where) throw new Error('nothing to find the row by in ' + m[1]);
  const first = row.slice(), more = [];
  row.forEach((v, i) => {
    if (!long[i] || bytes(sql) <= LIMIT) return;
    if (v[0] !== "'" || endOfQuoted(v, 0) !== v.length) throw new Error('a long value that is not text in ' + m[1] + ', column ' + cols[i]);
    first[i] = "''";
    pieces(v.slice(1, -1)).forEach(p => more.push('UPDATE ' + m[1] + ' SET ' + cols[i] + '=' + cols[i] + "||'" + p + "' WHERE " + where + ';'));
  });
  return ['INSERT INTO ' + m[1] + ' (' + cols.join(',') + ') VALUES(' + first.join(',') + ');'].concat(more);
}
function split(sql) {
  let rows = 0;
  const out = [];
  for (const s of statements(sql)) {
    if (bytes(s) <= LIMIT) { out.push(s); continue; }
    rows++;
    out.push(...splitRow(s));
  }
  const longest = out.reduce((n, s) => Math.max(n, bytes(s)), 0);
  if (longest > LIMIT) throw new Error('a statement is still over the limit: ' + longest + ' bytes');
  return { sql: out.join('\n') + '\n', statements: out.length, rows, longest };
}
module.exports = { split };

if (require.main === module) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to || from === to) { console.error('node scripts/d1-split.js <export.sql> <ready.sql>'); process.exit(2); }
  const r = split(fs.readFileSync(from, 'utf8'));
  fs.writeFileSync(to, r.sql, { mode: 0o600 });
  console.log(`${r.rows} long rows split, ${r.statements} statements, the longest ${r.longest} bytes: ${to}`);
}
