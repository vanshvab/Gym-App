/* Writes texts.md from texts.js, for reading and proofreading: node docs/site/texts-md.js */
const fs=require('fs'),path=require('path'),T=require('./texts.js');
const N={common:'Shared: header, footer, buttons',home:'Home',gym:'Gym',endurance:'Bike, run and swim',food:'Food',recovery:'Recovery',connections:'Connections and files',support:'Support',del:'Delete account',body:'Home, direction A (24 Dec): replaces the matching keys above',foodA:'Food page, direction A (24 Dec): replaces the matching keys above',install:'On the phone (hA, hB, hC: one heading per direction)',legal:'Privacy and terms: navigation only',nf:'Page not found',og:'Picture for shared links'};
let o='# Texts of the site\n\nMade from `texts.js` by `node docs/site/texts-md.js`; edit there. A proposal, waiting for Ivan\'s yes.\n';
for(const a in T){o+=`\n## ${N[a]||a}\n\n| Key | English | Українською |\n|---|---|---|\n`;for(const k in T[a])o+=`| ${k} | ${T[a][k].map(s=>s.replace(/\|/g,'\\|')).join(' | ')} |\n`}
fs.writeFileSync(path.join(__dirname,'texts.md'),o);
