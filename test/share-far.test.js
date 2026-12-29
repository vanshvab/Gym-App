/* How far a period's kilometres reach (domain/share-far.js): the arithmetic against the published lengths, worked out
   by hand. Run: node test/share-far.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const ctx={console,Math,Object,Array,String,Number,JSON};vm.createContext(ctx);
vm.runInContext(['domain/share-things.js','domain/share-far.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
  '\n;globalThis.__a={farPick,farList,farOfActs,FAR_LINE,FAR_RACE,FAR_SWIM,FAR_SPACE,FAR_SPAN};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

t('the lengths are the published ones',function(){
  is([A.FAR_RACE.lap,A.FAR_RACE.half,A.FAR_RACE.marathon],[.4,21.0975,42.195]);
  is([A.FAR_SWIM.pool,A.FAR_SWIM.gibraltar,A.FAR_SWIM.channel],[.05,14.4,33.8]);
  /* 2π × 6,378.1 km = 40,075.0 km */
  ok(Math.abs(A.FAR_SPACE.equator-2*Math.PI*6378.1)<1,'equator '+A.FAR_SPACE.equator);
  is(A.FAR_LINE.kyivLviv,468);
});
t('468 km of running is about as far as Kyiv to Lviv (or Oslo to Copenhagen, 483 km, 3 % off), once',function(){
  for(let i=0;i<40;i++){const f=A.farPick('run',468,'s'+i,[]);ok(['kyivLviv','osloCopenhagen'].indexOf(f.id)>=0&&f.n===1,JSON.stringify(f))}
});
t('42.2 km of running is a marathon or two half marathons',function(){
  const seen={};for(let i=0;i<40;i++){const f=A.farPick('run',42.2,'s'+i,[]);seen[f.id+f.n]=1}
  is(Object.keys(seen).sort(),['half2','marathon1']);
});
t('2 km of running, where no place is near, is five laps of a stadium (2 ÷ 0.4)',function(){
  is(A.farPick('run',2,'x',[]),{id:'lap',d:.4,g:'lap',n:5,how:'times'});
});
t('1.5 km of swimming is thirty lengths of a 50 m pool; a ride is never told in laps',function(){
  is(A.farPick('swim',1.5,'x',[]).n,30);
  ok(!A.farList('bike').some(x=>x.g==='lap'||x.g==='race'),'a ride is held against laps or races');
});
t('several sports together, 10,000 km: a share of the way round the Earth may be told (10,000 ÷ 40,075 = 25 %)',function(){
  const f=[];for(let i=0;i<60;i++)f.push(A.farPick('sum',10000,'s'+i,[]));
  const p=f.find(x=>x.how==='pct');ok(p,'never the equator');ok(Math.abs(p.n-10000/40075)<1e-9,'n='+p.n);
  ok(A.farPick('run',10000,'s',[]).how!=='pct','one sport alone told as a share');
});
t('8 km of running crosses the Øresund Bridge once (7.845 km, 2 % off); 16 km is it twice; a swim never is',function(){
  is(A.FAR_SPAN.oresund,7.845);
  is(A.farPick('run',8,'x',[]),{id:'oresund',d:7.845,g:'span',n:1,how:'times'});
  is(A.farPick('bike',15.7,'x',[]),{id:'oresund',d:7.845,g:'span',n:2,how:'times'});
  ok(!A.farList('swim').some(x=>x.id==='oresund'),'a swim is held against the bridge');
});
t('nothing is said of no distance, and a place passed over is not told',function(){
  is(A.farPick('run',0,'x',[]),null);
  for(let i=0;i<20;i++)is(A.farPick('run',468,'s'+i,['kyivLviv']).id,'osloCopenhagen');
});
t('a period: one sport is held against its own list, several together; no distance is no zero',function(){
  const k=a=>a.k;
  is(A.farOfActs([{k:'run',dist:10},{k:'run',dist:5.25}],k),['run',15.3]);
  is(A.farOfActs([{k:'run',dist:10},{k:'bike',dist:40}],k),['sum',50]);
  is(A.farOfActs([{k:'gym',dist:0},{k:'run'}],k),null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
