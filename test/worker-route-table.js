/* Reads the Worker's /api route table (worker/index.js, `const ROUTES =
   checkRoutes([...])`) for the tests that ask questions of it: which routes
   exist, what each one requires, which request fields a handler reads.

   The table is data, so it is read as data: each entry's method and path are
   evaluated from their own source text, and the reader refuses a table it
   cannot read whole (the number of entries must equal the number of
   handlers). worker/router.js's checkRoutes() holds the same shape at load,
   so a table that passes there and here is the table the Worker serves. */
const fs = require('fs'), path = require('path');

function routeTable(src) {
  src = src || fs.readFileSync(path.join(__dirname, '..', 'worker', 'index.js'), 'utf8');
  const a = src.indexOf('const ROUTES = checkRoutes([');
  if (a < 0) throw new Error('the route table is not in worker/index.js');
  const b = src.indexOf('\n]);', a);
  const block = src.slice(a, b);
  const head = /^ (?:method: ([^\n]+?), path: ([^\n]+?), auth: '(\w+)'(?:, ageOpen: (true|\['DELETE'\]))?(?:, rate: '(\w+)')?(?:, raw: true)?(?:, max: [\w.]+)?, handler: async \(\{ ([^}]*) \}\) =>)/;
  const parts = block.split('\n  { method:').slice(1);
  const out = parts.map(e => {
    const m = head.exec(' method: ' + e);
    if (!m) throw new Error('a route entry the reader cannot read: ' + e.slice(0, 80));
    const method = Function('return ' + m[1])();
    const pth = Function('return ' + m[2])();
    return {
      methods: method === '*' ? ['*'] : [].concat(method),
      path: pth, auth: m[3], ageOpen: !m[4] ? null : m[4] === 'true' ? true : ['DELETE'], rate: m[5] || null,
      uses: m[6].split(',').map(s => s.trim()).filter(Boolean),
      src: e,
    };
  });
  const handlers = (block.match(/handler: async/g) || []).length;
  if (handlers !== out.length) throw new Error('read ' + out.length + ' routes but the table has ' + handlers + ' handlers');
  return out;
}

/* 'POST me', 'DELETE comments', … for every entry with a plain path. */
function routeKeys(table, methods) {
  return table.flatMap(r => typeof r.path !== 'string' ? [] :
    r.methods.filter(m => !methods || methods.indexOf(m) >= 0).map(m => m + ' ' + r.path));
}

function routeFor(table, method, p) {
  return table.find(r => (r.methods[0] === '*' || r.methods.indexOf(method) >= 0) &&
    (typeof r.path === 'string' ? r.path === p : r.path.test(p))) || null;
}

module.exports = { routeTable, routeKeys, routeFor };
