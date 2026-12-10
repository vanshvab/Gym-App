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
S.ST.forEach(s=>{if(!by[s.id].length)fail.push('station nobody needs: '+s.id)});
/* every preset is made of real stations, and each leaves a trainable body: something for every big muscle region */
const REGION={push:/Push Up|Bench Press|Chest Press|Dip|Overhead Press|Shoulder Press/,pull:/Row|Pull Up|Chin Up|Pulldown/,legs:/Squat|Lunge|Leg Press|Deadlift|Hip Thrust|Glute Bridge/};
Object.keys(S.PRESET).forEach(function(k){S.PRESET[k].forEach(id=>{if(!by[id])fail.push('preset '+k+' names '+id)});
  const can=CAT.filter(ex=>S.available(ex,S.PRESET[k]));
  Object.keys(REGION).forEach(r=>{if(!can.some(ex=>REGION[r].test(ex.name)))fail.push('preset '+k+' has nothing for '+r)});
  console.log('preset',k.padEnd(7),String(S.PRESET[k].length).padStart(2),'stations →',can.length,'of',CAT.length,'movements available')});
if(process.argv.indexOf('--list')>=0)S.ST.forEach(s=>console.log('\n'+s.id+' — '+s.uk+' ('+by[s.id].length+')\n  '+by[s.id].join(' | ')));
console.log('movements',CAT.length,'· stations',S.ST.length,'·',fail.length?('FAILED '+fail.length+'\n'+fail.slice(0,25).join('\n')):'0 failed');
process.exit(fail.length?1:0);
