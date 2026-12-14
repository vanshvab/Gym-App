/* One owner per file (docs/team/owners.md, scripts/owners.js) — Ivan, 14 Dec: fewer conflicts, rule 1.

   Why: chats branched from main for an hour or two while others changed the same lines, mostly in shared files,
   and the queue dropped their tickets as "does not apply". Each file now has one owning zone, and ship.sh says
   when a ticket touches another zone's files or a shared hot file.
     - every file in public/, worker/ and scripts/ has exactly one owner: none without, none with two zones
       fitting equally well;
     - the most specific pattern wins (checked on files whose owner areas.md names);
     - two zones fitting equally well is caught, not decided by order;
     - what ship.sh prints: a warning for another zone's file, a note for a shared file, a warning when a ticket
       of no declared zone spans several zones, silence for the zone's own files and for "any";
     - ship.sh calls it after the commit, and never stops on it.

     node test/owners.test.js */
const fs=require('fs'),path=require('path');
const O=require('../scripts/owners.js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

t('every file in public/, worker/ and scripts/ has exactly one owner',()=>{
  const r=O.report(O.repoFiles());
  ok(!r.none.length,'no owner: '+r.none.slice(0,10).join(', '));
  ok(!r.amb.length,'two zones fit equally well: '+r.amb.slice(0,5).join(' / '));
});
t('the most specific pattern wins (owners as docs/team/areas.md names them)',()=>{
  const want={'public/js/ui/screen-food.js':'foodui','public/js/core/lang.js':'languages','public/js/core/view.js':'interface',
    'public/js/core/store.js':'tech','public/sw.js':'tech','public/js/data/strings/food.js':'shared','public/index.html':'shared',
    'public/js/domain/garmin-ex.js':'shared','public/js/domain/garmin.js':'import','public/js/domain/exercise-search.js':'training',
    'public/js/ui/screen-cycle.js':'cycle','worker/ai-coach.js':'ai','worker/index.js':'tech','test/ship-queue.test.js':'any',
    'SECURITY.md':'tech','docs/team/owners.md':'any'};
  for(const [f,z] of Object.entries(want))is((O.ownerOf(f)||{}).zone,z,f);
});
t('two zones fitting a file equally well are caught, whatever their order',()=>{
  const rs=O.parse('```owners\nfood  public/js/domain/f*.js\nnutrition public/js/domain/*d.js\n```');
  ok(O.ownerOf('public/js/domain/food.js',rs).ambiguous,'not caught');
  const rs2=O.parse('```owners\nnutrition public/js/domain/*d.js\nfood  public/js/domain/f*.js\n```');
  ok(O.ownerOf('public/js/domain/food.js',rs2).ambiguous,'not caught in the other order');
  is(O.ownerOf('public/js/domain/x/y.js',O.parse('```owners\na public/**\nb public/js/**/y.js\n```')).zone,'b','** across folders');
});
t('ship.sh notes: another zone warned, shared noted, own zone and "any" silent',()=>{
  const n=O.shipNotes(['public/js/ui/screen-food.js','public/js/domain/nutrition.js','public/js/data/strings/food.js','test/food.test.js'],'foodui');
  ok(n.some(l=>/^WARNING files of zone "nutrition"/.test(l)&&/domain\/nutrition\.js/.test(l)),n.join('\n'));
  ok(n.some(l=>/^NOTE shared hot file/.test(l)&&/strings\/food\.js/.test(l)),n.join('\n'));
  ok(!n.some(l=>/foodui".*screen-food|test\/food/.test(l)&&/^WARNING/.test(l)),n.join('\n'));
  const own=O.shipNotes(['public/js/ui/screen-food.js','test/food.test.js','docs/x.md'],'foodui');
  ok(!own.some(l=>/^(WARNING|NOTE)/.test(l)),own.join('\n'));
  const none=O.shipNotes(['public/js/ui/screen-food.js','public/js/domain/nutrition.js'],'');
  ok(none.some(l=>/^WARNING several zones in one ticket: foodui, nutrition/.test(l)),none.join('\n'));
});
t('every zone used has a row in the zones table of owners.md',()=>{
  const md=fs.readFileSync(path.join(__dirname,'..','docs','team','owners.md'),'utf8');
  const table=new Set([...md.matchAll(/^\| (\w+) \|/gm)].map(m=>m[1]));
  const used=[...new Set(O.parse(md).map(r=>r.zone))].filter(z=>z!=='any'&&z!=='shared');
  is(used.filter(z=>!table.has(z)),[],'zones with no row');
});
t('ship.sh names the zones after the commit and never stops on it',()=>{
  const s=fs.readFileSync(path.join(__dirname,'..','scripts','ship.sh'),'utf8');
  ok(/node scripts\/owners\.js ship "\$base" \|\| true/.test(s),'ship.sh does not call owners.js ship');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
