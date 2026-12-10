/* Holds splits.js to the checks the app runs on its own library (test/domain.test.js, "every library program"), on
   the real catalogue and the real volume landmarks. Boots public/js the way that test does.
     node check-splits.js --repo /path/to/Gym-App [--md]                                                        */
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
  '\n;this.__x={ROLE,MUS,CAT,RAW,PROGRAMS,pickEx,exById,rebuildDays};',ctx);
const TIME=require('../onboarding/flow.js').TIME;      // the accepted time rule, one copy
const X=ctx.__x, S=require('./splits.js'), fail=[], BIG=['chest','back','quads','hams','sdelt','biceps','triceps','calves'];
const SESSION=25, MUSCLE=12;
const written=raw=>{const used={};return raw.map(d=>({name:d[0],slots:d.slice(1).map(s=>{const ex=X.pickEx(s[0],used);return ex?{role:s[0],exId:ex.id,sets:s[1],repLow:s[2],repHigh:s[3]}:null}).filter(Boolean)}))};
function measure(days){const dir={},freq={},sess=[];
  days.forEach(d=>{const per={};let tot=0;d.slots.forEach(s=>{const e=X.exById(s.exId),k=e.pri[0];dir[k]=(dir[k]||0)+s.sets;per[k]=(per[k]||0)+s.sets;tot+=s.sets});
    Object.keys(per).forEach(k=>freq[k]=(freq[k]||0)+1);sess.push({name:d.name,tot,per,n:d.slots.length})});
  return{dir,freq,sess,total:sess.reduce((a,x)=>a+x.tot,0)}}
const out=[];
S.SPLITS.forEach(function(p){const tag=p.id, bad=m=>fail.push(tag+': '+m);
  if(X.RAW[p.id]||X.PROGRAMS.some(q=>q.id===p.id))bad('id already in the library');
  if(p.days.length!==p.per)bad('days '+p.days.length+' ≠ per '+p.per);
  p.days.forEach(d=>d.slice(1).forEach(s=>{if(!X.ROLE[s[0]])bad('unknown role '+s[0]);
    if(!(s[2]>=5&&s[3]<=30&&s[2]<s[3]))bad(d[0]+' '+s[0]+' rep range');if(s[1]<2||s[1]>4)bad(d[0]+' '+s[0]+' '+s[1]+' sets in a slot')}));
  const days=written(p.days), M=measure(days);
  p.days.forEach((d,i)=>{if(days[i].slots.length!==d.length-1)bad(d[0]+': a role found no movement')});
  M.sess.forEach(s=>{if(s.tot>SESSION)bad(s.name+' '+s.tot+' sets in a session');if(s.n<5||s.n>8)bad(s.name+' '+s.n+' movements');
    Object.keys(s.per).forEach(k=>{if(s.per[k]>MUSCLE)bad(s.name+' '+k+' '+s.per[k]+' sets in one session')})});
  Object.keys(M.dir).forEach(k=>{const L=X.MUS[k],n=M.dir[k];if(n>L.mav)bad(k+' '+n+' above MAV '+L.mav);if(!L.opt&&n<Math.max(L.mev,1))bad(k+' '+n+' below MEV '+L.mev)});
  BIG.forEach(k=>{if(!(M.dir[k]>0))bad(k+' untrained');else if(M.freq[k]<p.freq)bad(k+' only '+M.freq[k]+'x a week')});
  /* the size of a week, against the two reference programs (numbers written from the project's private notes, not
     from this code): five days carry 80–95 working sets, 15–21 a day; at least three slots in four are 2 or 3 sets */
  if(p.per===5){if(M.total<80||M.total>95)bad('five-day week of '+M.total+' sets, the references carry about 90');
    M.sess.forEach(s=>{if(s.tot<15||s.tot>21)bad(s.name+' '+s.tot+' sets, the references carry 15–21 a day')})}
  {const all=[].concat.apply([],p.days.map(d=>d.slice(1))), n23=all.filter(s=>s[1]===2||s[1]===3).length;
   if(n23/all.length<0.75)bad('only '+Math.round(100*n23/all.length)+' % of slots are 2 or 3 sets')}
  /* how long each day takes by the accepted time rule (warm-up sets not counted), and the label says so */
  M.mins=days.map(d=>TIME.base+d.slots.reduce((a,s)=>a+s.sets*(X.exById(s.exId).t==='compound'?TIME.compound:TIME.isolation),0));
  {const lo=Math.floor(Math.min.apply(null,M.mins)/5)*5, hi=Math.ceil(Math.max.apply(null,M.mins)/5)*5; M.time=lo+'–'+hi;
   if(p.time!==M.time)bad('time says '+p.time+', the rule gives '+M.time+' ('+M.mins.join('/')+' min)')}
  /* one movement, one place in a day */
  days.forEach(d=>{const ids=d.slots.map(s=>s.exId);if(new Set(ids).size!==ids.length)bad(d.name+' has the same movement twice')});
  /* heavy work first: a day never opens with an isolation movement while it holds a compound */
  days.forEach(d=>{const ts=d.slots.map(s=>X.exById(s.exId).t);if(ts[0]!=='compound'&&ts.indexOf('compound')>0)bad(d.name+' opens with an isolation movement')});
  /* the light block on this split: every muscle at or above its maintenance volume, none above what week 1 gave it
     unless week 1 was itself under maintenance, and the week clearly lighter than week 1 */
  let keep=0;Object.keys(M.dir).forEach(k=>{const L=X.MUS[k],v=S.keepSets(M.dir[k],L.mv);keep+=v;
    if(v<L.mv)bad('keep: '+k+' '+v+' under maintenance '+L.mv);if(v>M.dir[k]&&M.dir[k]>=L.mv)bad('keep: '+k+' '+v+' above week 1')});
  if(keep>0.8*M.total)bad('keep block '+keep+' is not lighter than week 1 ('+M.total+')');
  /* and the share alone would not have done — the reason the rule reads as it does (a check that can fail) */
  M.keep=keep;M.under=Object.keys(M.dir).filter(k=>Math.round(M.dir[k]*S.KEEP)<X.MUS[k].mv);
  /* a semi-deload of this split still trains every big muscle */
  BIG.forEach(k=>{if(Math.round(M.dir[k]*S.DELOAD.semi.vol)<1)bad('semi-deload leaves '+k+' untrained')});
  out.push({p,days,M})});
/* what Ivan chose to add first, by hand: four templates, and no three-day PPL anywhere */
if(S.SPLITS.filter(p=>p.first).map(p=>p.id).sort().join()!=='dbfb3,fb4arms,ul5,ulppl5')fail.push('the first four are '+S.SPLITS.filter(p=>p.first).map(p=>p.id).join());
S.SPLITS.forEach(p=>{if(p.per===3&&p.days.some(d=>/^(Push|Pull|Legs)/.test(d[0])))fail.push(p.id+': PPL on three days trains a muscle once a week')});
S.CHAINS.forEach(c=>c.of.forEach(id=>{if(!S.BLOCKS.some(b=>b.id===id))fail.push('chain '+c.id+' names '+id)}));
if(!(S.DELOAD.full.vol<S.DELOAD.semi.vol&&S.DELOAD.semi.vol<1))fail.push('deloads out of order');
/* the same measure on the app's own library, so the two can be read side by side */
const lib=['fb3','ul4','ppl6'].map(id=>({id,M:measure(written(X.RAW[id]))}));
const md=process.argv.includes('--md');
out.forEach(function(o){const p=o.p,M=o.M;
  if(md){console.log('\n**'+p.en.split(' · ')[0]+'** (`'+p.id+'`, '+p.per+' дн., '+M.total+' сетів на тиждень'+(p.first?', перша черга':'')+')\n');
    console.log('| День | Сетів | Вправи (сети × повтори) |\n|---|---|---|');
    o.days.forEach(d=>console.log('| '+d.name+' | '+d.slots.reduce((a,s)=>a+s.sets,0)+' | '+d.slots.map(s=>X.exById(s.exId).name+' '+s.sets+'×'+s.repLow+'–'+s.repHigh).join(' · ')+' |'));
    console.log('\nНа тиждень: '+BIG.map(k=>X.MUS[k].n.toLowerCase()+' '+M.dir[k]+' ('+M.freq[k]+'×)').join(', ')+'.')}
  else console.log(p.id.padEnd(7),String(M.total).padStart(3),'sets (keep '+M.keep+', share alone under maintenance: '+(M.under.join(' ')||'—')+') ·',M.sess.map(s=>s.tot).join('/'),'·',BIG.map(k=>k+' '+M.dir[k]+'×'+M.freq[k]).join(', '))});
if(!md)lib.forEach(l=>console.log(('app '+l.id).padEnd(7),String(l.M.total).padStart(3),'sets ·',l.M.sess.map(s=>s.tot).join('/'),'·',BIG.map(k=>k+' '+l.M.dir[k]+'×'+l.M.freq[k]).join(', ')));
console.log('\nsplits',S.SPLITS.length,'· blocks',S.BLOCKS.length,'· chains',S.CHAINS.length,'·',fail.length?('FAILED '+fail.length+'\n'+fail.join('\n')):'0 failed');
process.exit(fail.length?1:0);
