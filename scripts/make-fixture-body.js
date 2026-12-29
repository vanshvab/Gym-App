/* OVERHUMAN — writes the small body and food fixtures of test/fixtures/made/: food-week.json, tape.json, bodyweight.json.

     node scripts/make-fixture-body.js            writes the three files
     require('./make-fixture-body.js').make()     → {name: text}, for test/made-fixtures.test.js

   Nobody ate, weighed or measured any of this. Every figure is written here by hand for what the tests need:
   - food-week: Monday to Friday, Friday not finished. Monday to Thursday run over the target, mostly on fat, and miss the
     protein target; Monday's macros explain its calories (0.12 % left over), Wednesday's leave 2.1 % unexplained;
   - tape: nine check-ins of a man of 176 cm, one with the abdomen only, the waist the same on the two newest full ones,
     a cut begun after the older of the two;
   - bodyweight: nine weigh-ins as days before the last one, a fast cut (about 1.7 % a week), eight inside 21 days with
     none in the last seven before today, and one long before. */
const fs=require('fs'),path=require('path');
const OUT=path.join(__dirname,'..','test','fixtures','made');

const FOOD={
  source:'Made by scripts/make-fixture-body.js: day totals and targets of a person who does not exist. No food names.',
  today:'2026-11-20',
  goals:{kcal:2050,p:172,c:205,f:60,fib:32},
  days:{
    '2026-11-16':{kcal:2596,p:148,c:246,f:113},
    '2026-11-17':{kcal:2415,p:139,c:233,f:103},
    '2026-11-18':{kcal:2538,p:121,c:239,f:116},
    '2026-11-19':{kcal:2419,p:152,c:254,f:88},
    '2026-11-20':{kcal:1384,p:82,c:118,f:64}}};

/* the order the app keeps a check-in's sites in, then a row a check-in, newest first */
const SITES=['waist','chest','hips','shoulder','bicepR','thighR','neck','bicepL','forearmL','forearmR','abdomen','thighL','calfL','calfR'];
const TAPE_ROWS=[
  ['2026-11-22',79,103,  96.5,116,  33.5,55,  37.5,33,  28,  28.5,81,  54.5,35,  35.5],
  ['2026-10-18',79,104,  95,  114,  34,  57,  38.5,33.5,27.5,28,  82,  56,  35.5,35.5],
  ['2026-10-04',null,null,null,null,null,null,null,null,null,null,83.5],
  ['2026-08-23',82,105.5,97,  117.5,34.5,57.5,38,  34,  28,  28.5,85,  57,  36,  36],
  ['2026-07-12',83,105,  98,  117,  34.5,58,  38.5,34.5,28.5,29,  86,  57,  36,  36.5],
  ['2026-05-31',84,106,  98.5,118,  35,  58,  38.5,34.5,28.5,29,  87.5,57.5,36.5,36.5],
  ['2026-04-19',81,104.5,97.5,116,  34.5,57,  38,  34,  28,  28.5,84.5,56.5,36,  36],
  ['2026-03-08',80,103.5,96,  115.5,34,  56.5,37.5,33.5,28,  28,  83,  56,  35.5,36],
  ['2026-02-15',80,102.5,95.5,114.5,33.5,56,  37.5,33.5,27.5,28,  82.5,55.5,35.5,35.5]];
const TAPE={source:'Made by scripts/make-fixture-body.js: the tape check-ins of a man of 176 cm who does not exist, as ST.profile.ms holds them.',
  phase:{kind:'cut',start:'2026-11-15'},
  ms:TAPE_ROWS.map(r=>{const o={date:r[0]};SITES.forEach((k,i)=>{if(r[i+1]!=null)o[k]=r[i+1]});return o})};

const BW={source:'Made by scripts/make-fixture-body.js: the weigh-ins of a person who does not exist, each as days before the last one.',
  weighins:[[0,77.2],[8,78.6],[10,79.5],[11,79.1],[14,80.2],[16,79.9],[17,80.8],[19,80.6],[75,81.9]].map(([daysAgo,kg])=>({daysAgo,kg}))};

const make=()=>({'food-week.json':JSON.stringify(FOOD,null,1)+'\n','tape.json':JSON.stringify(TAPE,null,1)+'\n','bodyweight.json':JSON.stringify(BW,null,1)+'\n'});
module.exports={make};
if(require.main===module)Object.entries(make()).forEach(([n,s])=>{fs.writeFileSync(path.join(OUT,n),s);console.log(n+': '+s.length+' bytes')});
