/* What an emphasis — one zone or two — does to a week, and which two can be taken together.
   Read off the app's own program logic, not written by hand: boots public/js the way test/domain.test.js does (its
   FILES list is read from that file, so the two cannot drift).

   One zone is the app's specDays(). Two zones are put together the same way: the base's maintenance week, both
   zones' own slots taken out, each zone's written additions put in (priority first, neck last); on a number of
   days with no written week the app's rebuildDays() lays it out. The week is then held against the ceilings
   programs.js states — no session over 25 sets in week 1, no muscle over 12 direct sets in a session, every
   emphasised muscle at or above its MEV and at or under its MAV, nothing the maintenance week trains dropped.

   Two zones are kept APART on a base week when priority cannot hold for both on some day of it, in either order:
   one zone's opening movements train or lean on the other's muscles (rows tire the biceps before the arms' own
   work; squats and hip thrusts are the same muscles). Read off the written weeks and the catalogue's helpers.

     node focus-table.js --repo /path/to/Gym-App           the table, readable
     node focus-table.js --repo … --json                    for build.py
     node focus-table.js --repo … --apart                   the pairs kept apart, for walk.js                    */
const fs=require('fs'),path=require('path'),vm=require('vm');
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};
const REPO=arg('--repo')||path.resolve(__dirname,'../../../..'), ROOT=path.join(REPO,'public/js');
const t=fs.readFileSync(path.join(REPO,'test/domain.test.js'),'utf8');
const FILES=eval(t.slice(t.indexOf('const FILES=')+12,t.indexOf('];',t.indexOf('const FILES='))+1));
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;this.__x={FOCUS,SPEC_BASE,specDays,RAW,ROLE,MUS,roleMuscle,pickEx,exById,exByName,programPlan,programName,progById,focusBase,rebuildDays,mn:typeof mn!=="undefined"?mn:null};',ctx);
const X=ctx.__x, ZONES=Object.keys(X.FOCUS), SESSION=25, MUSCLE=12;
const pairs=[];ZONES.forEach((a,i)=>ZONES.slice(i+1).forEach(b=>pairs.push([a,b])));
const SETS=ZONES.map(z=>[z]).concat(pairs);

/* ---- kept apart: read off the written weeks and the catalogue ----
   "Priority first" is what an emphasis is: the zone's opening work is done fresh. On a day where two zones both
   open, one has to go second. That is fine in the order A, B when A's opening movements neither train nor lean
   on B's muscles (B is still fresh) and B's opening compounds do not lean on A's muscles (a press after triceps
   work is a worse press). If neither order is fine on some day of the base week, the two zones are kept apart on
   that base. The movements are the ones the picker would choose first for each role. */
const top=role=>X.pickEx(role,{});
const opens=(z,base,i)=>(((X.FOCUS[z].on[base]||[])[i]||{}).first||[]).map(s=>top(s[0])).filter(Boolean);
function clash(A,B,base,i){               // A before B on day i: what goes wrong, or null
  const ea=opens(A,base,i), eb=opens(B,base,i); if(!ea.length||!eb.length)return null;
  const tired=X.FOCUS[B].mus.filter(k=>ea.some(e=>e.pri.indexOf(k)>=0||(e.sec||[]).indexOf(k)>=0));
  if(tired.length)return{how:'tires',by:A,of:B,k:tired[0]};
  const lean=X.FOCUS[A].mus.filter(k=>eb.some(e=>e.t==='compound'&&(e.sec||[]).indexOf(k)>=0));
  return lean.length?{how:'tires',by:A,of:B,k:lean[0],helper:true}:null;
}
function orderOn(A,B,base,i){             // the order that works on day i: [first, second], or null with the reason
  const ab=clash(A,B,base,i); if(!ab)return{order:[A,B]};
  const ba=clash(B,A,base,i); if(!ba)return{order:[B,A]};
  return{why:ab};
}
function apartOn(A,B,base){for(let i=0;i<X.SPEC_BASE[base].length;i++){const o=orderOn(A,B,base,i);if(o.why)return o.why}return null}
const BASES=Object.keys(X.SPEC_BASE), APART={};
BASES.forEach(b=>APART[b]=pairs.map(p=>({a:p[0],b:p[1],why:apartOn(p[0],p[1],b)})).filter(x=>x.why));
if(process.argv.includes('--apart')){const o={};BASES.forEach(b=>o[b]=APART[b].map(x=>[x.a,x.b]));console.log(JSON.stringify(o));process.exit(0)}

/* ---- the week of a set of zones on `per` days ---- */
function roleDays(zs,base){
  const mus=[].concat.apply([],zs.map(z=>X.FOCUS[z].mus));
  return X.SPEC_BASE[base].map((d,i)=>{const o=zs.length===2?orderOn(zs[0],zs[1],base,i):null, seq=o&&o.order?o.order:zs, add=seq.map(z=>X.FOCUS[z].on[base][i]||{});
    return[d[0]].concat([].concat.apply([],add.map(a=>a.first||[])),d.slice(1).filter(s=>mus.indexOf(X.roleMuscle(s[0]))<0),[].concat.apply([],add.map(a=>a.last||[])))});
}
const written=raw=>{const used={};return raw.map(d=>({name:d[0],slots:d.slice(1).map(s=>{const ex=X.pickEx(s[0],used);return ex?{exId:ex.id,sets:s[1],repLow:s[2],repHigh:s[3]}:null}).filter(Boolean)}))};
const direct=ds=>{const o={};ds.forEach(d=>d.slots.forEach(s=>{const e=X.exById(s.exId);if(e)e.pri.forEach(k=>o[k]=(o[k]||0)+(s.sets||0))}));return o};
const freq=ds=>{const o={};ds.forEach(d=>{const seen={};d.slots.forEach(s=>{const e=X.exById(s.exId);if(e)e.pri.forEach(k=>seen[k]=1)});Object.keys(seen).forEach(k=>o[k]=(o[k]||0)+1)});return o};
const total=ds=>ds.reduce((a,d)=>a+d.slots.reduce((b,s)=>b+(s.sets||0),0),0);
const ALONE={};
function alone(z,per){const key=z+per; if(!ALONE[key]){const r=X.rebuildDays(written(roleDays([z],X.focusBase(per))),per);ALONE[key]={W:direct(r.days),F:freq(r.days)}}return ALONE[key]}
function week(zs,per){
  const base=X.focusBase(per), r=X.rebuildDays(written(roleDays(zs,base)),per), plain=X.programPlan(base,null,per), hold=X.rebuildDays(written(X.SPEC_BASE[base]),per);
  const W=direct(r.days),F=freq(r.days),P=direct(plain.days),PF=freq(plain.days),H=direct(hold.days), mus=[].concat.apply([],zs.map(z=>X.FOCUS[z].mus)), why=[];
  const big=r.days.map(d=>d.slots.reduce((a,s)=>a+s.sets,0)); if(Math.max.apply(null,big)>SESSION)why.push({code:'session',n:Math.max.apply(null,big)});
  r.days.forEach(d=>{const m={};d.slots.forEach(s=>{const e=X.exById(s.exId);if(e)e.pri.forEach(k=>m[k]=(m[k]||0)+s.sets)});Object.keys(m).forEach(k=>{if(m[k]>MUSCLE)why.push({code:'muscle',k,n:m[k]})})});
  mus.forEach(k=>{const L=X.MUS[k];if((W[k]||0)>L.mav)why.push({code:'mav',k,n:W[k]});if((W[k]||0)<Math.max(L.mev,1))why.push({code:'mev',k,n:W[k]||0})});
  Object.keys(H).forEach(k=>{if(mus.indexOf(k)<0&&H[k]>0&&!(W[k]>0))why.push({code:'dropped',k})});
  /* two more things an emphasis has to stay: each zone gets no less than it gets alone (sets and visits) — otherwise
     it is a name and not an emphasis — and the week is no heavier than the same program with no emphasis at all,
     because the room an emphasis grows in is the room the rest of the body gives up. */
  if(zs.length>1){
    zs.forEach(z=>{const A=alone(z,per);X.FOCUS[z].mus.forEach(k=>{if((W[k]||0)<(A.W[k]||0)||(F[k]||0)<(A.F[k]||0))why.push({code:'weak',k,n:W[k]||0,alone:A.W[k]||0,kUk:X.mn?X.mn(k):k})})});
    if(total(r.days)>total(plain.days))why.push({code:'heavy',n:total(r.days),plain:total(plain.days)});
  }
  if(zs.length===2){const ap=APART[base].find(x=>x.a===zs[0]&&x.b===zs[1]);if(ap)why.unshift({code:'apart',by:ap.why.by,of:ap.why.of,k:ap.why.k,kUk:X.mn?X.mn(ap.why.k):ap.why.k,helper:!!ap.why.helper})}
  return{ok:!why.length,why,name:X.progById(base).n.split(' · ')[0]+' · '+zs.map(z=>X.FOCUS[z].n).join(' + '),same:!!r.same,
    mus:mus.map(k=>({k,uk:X.mn?X.mn(k):k,sets:W[k]||0,sets0:P[k]||0,freq:F[k]||0,freq0:PF[k]||0})),week:total(r.days),week0:total(plain.days),maxDay:Math.max.apply(null,big)};
}
/* one zone through this file's rule is the app's own week, slot for slot — or everything below is about another app */
const bad=[];BASES.forEach(b=>ZONES.forEach(z=>{if(JSON.stringify(roleDays([z],b))!==JSON.stringify(X.specDays(z,b)))bad.push(z+' on '+b)}));
if(bad.length){console.error('FAILED: one zone differs from the app: '+bad.join(', '));process.exit(1)}
/* three zones, held against the one limit that needs no opinion: is the week still lighter than with no emphasis? */
const three={};
for(let per=3;per<=6;per++){const base=X.focusBase(per), pw=total(X.programPlan(base,null,per).days);let n=0,heavy=0;
  for(let i=0;i<ZONES.length;i++)for(let j=i+1;j<ZONES.length;j++)for(let k=j+1;k<ZONES.length;k++){n++;
    if(total(X.rebuildDays(written(roleDays([ZONES[i],ZONES[j],ZONES[k]],base)),per).days)>pw)heavy++}
  three[per]={n,heavy,plain:pw}}
const out={zones:{},order:ZONES,days:{},three:three,ceil:{session:SESSION,muscle:MUSCLE}};
ZONES.forEach(z=>out.zones[z]={uk:X.FOCUS[z].n,mus:X.FOCUS[z].mus.slice()});
for(let per=2;per<=6;per++){const base=X.focusBase(per), plain=X.programPlan(base,null,per);
  out.days[per]={base,baseName:X.progById(base).n,same:!!plain.same,from:plain.from||null,by:{}};
  SETS.forEach(zs=>out.days[per].by[zs.join('+')]=week(zs,per))}
if(process.argv.includes('--json'))console.log(JSON.stringify(out));
else{
  console.log('три зони — тиждень важчий, ніж без акценту:',Object.keys(three).map(p=>p+' дн. '+three[p].heavy+' із '+three[p].n).join(' · '));
  BASES.forEach(b=>console.log('Нарізно на '+b+' ('+APART[b].length+' із '+pairs.length+'):',APART[b].map(x=>x.a+'+'+x.b+' ['+x.why.by+' → '+x.why.k+']').join(', ')));
  for(const per in out.days){const D=out.days[per];console.log('\n'+per+' дн. · '+D.baseName+(D.same?'':' (перебудовано з '+D.from+')'));
    for(const key in D.by){const b=D.by[key];console.log('  '+key.padEnd(18)+(b.ok?'так  ':'НІ   ')+b.mus.map(m=>m.k+' '+m.sets0+'→'+m.sets+' ('+m.freq+'×)').join(', ')+' · тиждень '+b.week0+'→'+b.week+' · найбільше '+b.maxDay+(b.ok?'':' · '+b.why.map(w=>w.code+(w.k?' '+w.k:'')+(w.n?' '+w.n:'')).join('; ')))}}
}
