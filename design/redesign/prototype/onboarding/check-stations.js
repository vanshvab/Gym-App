/* Runs stations.js over the real catalogue (public/js/domain/catalog.js).  node check-stations.js [--list] [--repo path] */
const fs=require('fs'),path=require('path');const S=require('./stations.js');
const ri=process.argv.indexOf('--repo');const REPO=ri>0?process.argv[ri+1]:path.join(__dirname,'../../../..');
const src=fs.readFileSync(path.join(REPO,'public/js/domain/catalog.js'),'utf8');
const a=src.indexOf('const CAT=['),b=src.indexOf('\n];',a);const body=src.slice(a,b);
const re=/X\('([^']+)',\[[^\]]*\],(?:\[[^\]]*\]|null|undefined|0)?,?(?:'([a-z]*)')?/g;let m;const CAT=[];
while((m=re.exec(body)))CAT.push({name:m[1],eq:m[2]||'barbell'});
const fail=[];const by={};S.ST.forEach(s=>by[s.id]=[]);
CAT.forEach(function(ex){const n=S.need(ex);n.forEach(function(id){if(!by[id])fail.push('unknown station '+id+' for '+ex.name);else by[id].push(ex.name)});
  /* a movement of a class that always stands on something must name it */
  if(['machine','smith','cable','band','kettlebell','plate'].indexOf(ex.eq)>=0&&!n.length)fail.push('nothing needed: '+ex.name+' ('+ex.eq+')')});
/* a station may also earn its place by standing in for another (ALT): then it must unlock at least one movement */
const alt={};S.ST.forEach(s=>alt[s.id]=[]);
CAT.forEach(function(ex){const n=S.need(ex);n.forEach(function(id){(S.ALT[id]||[]).forEach(function(a2){if(!alt[a2])fail.push('ALT names '+a2);else if(S.altOk(id,ex,n))alt[a2].push(ex.name)})})});
S.ST.forEach(s=>{if(!by[s.id].length&&!alt[s.id].length)fail.push('station nobody needs: '+s.id)});
/* what a stand-in may and may not do — written by hand, not read off the code */
const ex=n=>CAT.find(x=>x.name===n)||fail.push('no such movement: '+n)&&{name:n,eq:'none'};
const can=(n,have)=>S.available(ex(n),have);
[['Pull Up',['doorbar'],true],['Kipping Pull Up',['doorbar'],false],['Muscle Up',['doorbar'],false],
 ['Barbell Curl',['fixedbar'],true],['Back Squat',['fixedbar','rack'],false],['Deadlift',['fixedbar'],false],['Bench Press',['fixedbar','bench'],false],
 ['EZ Bar Curl',['fixedbar'],true],['Barbell Row',['fixedbar'],true],['Incline Barbell Press',['fixedbar','incline'],false],['Floor Press',['fixedbar'],false],['Barbell Shrug',['fixedbar'],false],['Weighted Pull Up',['pullbar'],false],['Weighted Pull Up',['pullbar','dipbelt'],true],
 ['Weighted Pull Up',['pullbar','dumbbell'],true],['Weighted Dip',['dipbars','vest'],true],['Weighted Push Up',[],false],
 ['Weighted Push Up',['vest'],true],['Push Up',[],true],['L Sit',['parallettes'],true],['L Sit',['dipbars'],true],['L Sit',[],false],
 ['Dip',['parallettes'],false],['Nordic Curl',[],false],['Nordic Curl',['nordic'],true],['Nordic Curl',['ghd'],true],['Reverse Nordic Curl',[],true],
 ['Reverse Hyperextension',['hyper'],false],['Reverse Hyperextension',['revhyper'],true],['Belt Squat',['pendulum'],false],
 ['Belt Squat',['beltsquat'],true],['Pendulum Squat',['squatmach'],false],['Ski Erg',['airbike'],false],['Assault Bike',['airbike'],true],
 ['Safety Bar Squat',['barbell','rack'],false],['Safety Bar Squat',['ssb','rack'],true],['Foam Rolling',[],false],['Foam Rolling',['foamroller'],true]
].forEach(function(t){if(can(t[0],t[1])!==t[2])fail.push(t[0]+' with ['+t[1].join(', ')+'] should be '+(t[2]?'available':'blocked'))});
/* a station kept for home is never part of a gym's preset */
S.ST.filter(s=>s.homeOnly).forEach(s=>{['big','small','garage'].forEach(k=>{if(S.PRESET[k].indexOf(s.id)>=0)fail.push('home-only '+s.id+' in preset '+k)})});
/* every preset is made of real stations, and each leaves a trainable body: something for every big muscle region */
const REGION={push:/Push Up|Bench Press|Chest Press|Dip|Overhead Press|Shoulder Press/,pull:/Row|Pull Up|Chin Up|Pulldown/,legs:/Squat|Lunge|Leg Press|Deadlift|Hip Thrust|Glute Bridge/};
Object.keys(S.PRESET).forEach(function(k){S.PRESET[k].forEach(id=>{if(!by[id])fail.push('preset '+k+' names '+id)});
  const can=CAT.filter(ex=>S.available(ex,S.PRESET[k]));
  Object.keys(REGION).forEach(r=>{if(!can.some(ex=>REGION[r].test(ex.name)))fail.push('preset '+k+' has nothing for '+r)});
  console.log('preset',k.padEnd(7),String(S.PRESET[k].length).padStart(2),'stations →',can.length,'of',CAT.length,'movements available')});
if(process.argv.indexOf('--list')>=0)S.ST.forEach(s=>console.log('\n'+s.id+' — '+s.uk+' ('+by[s.id].length+(alt[s.id].length?', stands in for '+alt[s.id].length:'')+')\n  '+by[s.id].join(' | ')+(alt[s.id].length?'\n  instead: '+alt[s.id].slice(0,40).join(' | '):'')));
console.log('movements',CAT.length,'· stations',S.ST.length,'·',fail.length?('FAILED '+fail.length+'\n'+fail.slice(0,25).join('\n')):'0 failed');
process.exit(fail.length?1:0);
