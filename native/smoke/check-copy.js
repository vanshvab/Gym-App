/* The copies of the data the app keeps in its own files (native/phone.js), read on the machine that runs the simulator.
     node check-copy.js plant <file…>   puts a mark into the newest copy, as if the person had written it
     node check-copy.js mark <file…>    the newest copy still holds the mark */
const fs = require('fs'), [, , what, ...files] = process.argv;
const all = files.map(f => { try { return { f, d: JSON.parse(fs.readFileSync(f, 'utf8')) } } catch (e) { return null } }).filter(x => x && x.d.keys && isFinite(x.d.n)).sort((a, b) => b.d.n - a.d.n);
if (!all.length) { console.error('no copy of the data was written'); process.exit(1) }
const top = all[0];
console.log(what, 'copy no.', top.d.n, 'keys:', Object.keys(top.d.keys).join(', '));
if (what === 'plant') { if (!Object.keys(top.d.keys).length) { console.error('the copy is empty'); process.exit(1) } top.d.keys['oh.smoke'] = 'kept'; fs.writeFileSync(top.f, JSON.stringify(top.d)) }
else if (top.d.keys['oh.smoke'] !== 'kept') { console.error('the data did not come back'); process.exit(1) }
