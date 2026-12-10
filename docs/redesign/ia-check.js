/* OVERHUMAN redesign — does every screen and sheet have a place in ia.md?

   Reads the source, writes nothing. Run from the repo root:
     node docs/redesign/ia-check.js
   Exit code 1 when a route or a sheet has no place in ia.md, or when ia.md
   names a function the code does not have (and the name is not listed as NEW).

   It sees routes (viewFor in app.js), sheets (function …Sheet) and every
   function ia.md cites. It does not see single buttons inside a block: those
   are held by test/ui-inventory.baseline.json (task T02 in tasks.md). */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const ia=fs.readFileSync(path.join(__dirname,'ia.md'),'utf8');
/* Named in ia.md, not written yet. */
const NEW=['viewHealth','viewSport','viewEndur','viewAnalytics','viewRecipes','uiScope'];

const src={};
(function walk(d){
  fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){
    const f=path.join(d,e.name);
    if(e.isDirectory()){if(e.name!=='vendor')walk(f)}
    else if(f.endsWith('.js'))src[f]=fs.readFileSync(f,'utf8');
  });
})(path.join(ROOT,'public','js'));
const all=Object.values(src).join('\n');
const app=src[path.join(ROOT,'public','js','app.js')];

const uniq=a=>[...new Set(a)];
const routes=uniq([...app.matchAll(/cur\.screen==='(\w+)'/g)].map(m=>m[1]));
const sheets=uniq([...all.matchAll(/^function (\w+Sheet)\(/gm)].map(m=>m[1]))
  .filter(n=>!/^(close|render)Sheet$/.test(n));          // the sheet layer itself, not a sheet
const noRoute=routes.filter(r=>!ia.includes('`'+r+'`'));
const noSheet=sheets.filter(s=>!new RegExp('`'+s+'[`(]').test(ia));
const cited=uniq([...ia.matchAll(/`(\w+)\(\w*\)`/g)].map(m=>m[1]));
const ghost=cited.filter(n=>NEW.indexOf(n)<0&&!new RegExp('(function |const |let )'+n+'\\b').test(all));

console.log('routes: '+routes.length+', sheets: '+sheets.length+', functions cited: '+cited.length);
console.log('route with no place in ia.md: '+(noRoute.join(', ')||'none'));
console.log('sheet with no place in ia.md: '+(noSheet.join(', ')||'none'));
console.log('cited in ia.md but not in the code: '+(ghost.join(', ')||'none'));
process.exit(noRoute.length||noSheet.length||ghost.length?1:0);
