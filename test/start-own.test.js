/* OVERHUMAN — what a person sets in a plan to a start, and how the runs felt (domain/start-own.js; Ivan, 27 Dec:
   «максимальна кастомізація та професіоналізм», «логіка не повинна ламатися»)
   Whatever is chosen, the limits hold: they are counted here from the kilometres and the steps, not read off the plan's words.
     node test/start-own.test.js [plans, 300] */
const boot=require('./start-plan-boot.js');
const NAMES='blank,addDays,weekStart,wdOf,thrSet,calList,calGet,calPut,calSet,prepEntry,prepRebuild,prepEntries,stpMake,stpOn,stpAgain,stpAsk,stpKm,stpSizes,stpOwn,stpSpan,stpWeekMove,stpFeelSet,stpSofter,stpSofterDo,stpSofterSlot,stpReady,stpPacePc,stpDiff,stpSizeShut';
const T='2026-12-14';      // a Monday
let X=boot(NAMES), pass=0, fail=0;
const L=[], t=(n,f)=>L.push([n,f]), J=JSON.stringify, is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}, gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5), sum=l=>l.reduce((a,x)=>a+x,0);
const past=(rows,weeks)=>{for(let w=0;w<weeks;w++)rows.forEach(([d,km],i)=>X.ST.activities.push({id:w+'-'+i,type:'run',date:day(-7*(w+1)+d),dist:km,dur:km*6,source:'garmin'}))};
/* 40 km a week in four runs, the longest 16; the threshold is 3.4 m/s = 4:54 a km */
function made(o,thr){X.fresh(T);past([[1,8],[3,8],[5,8],[6,16]],14);if(thr!==0)X.thrSet('pace','run',thr||3.4,day(-60));const p=X.stpMake(Object.assign({sport:'run',km:21.1,date:'2027-04-04',days:[1,3,5,6],size:'mid',sec:6600},o));ok(p,'ASSUMPTION BROKEN: no plan');return p}
const weeks=(p,own,c)=>{const a=X.stpAgain(p,Object.assign({own:own},c));ok(a,'nothing counted');return a.patch.weeks};
/* seconds of fast work by the steps: the last step but one of a fast workout, the firm part of a long one */
const secs=(x,thr)=>x[4]==='m'?x[1]/(thr*(x[2]+x[3])/200):x[1];
const fast=(s,thr)=>{if(!s.st||s.k==='easy'||s.k==='long'&&s.st.length<2)return 0;const w=s.k==='long'?s.st[1]:s.st[s.st.length-2];return Array.isArray(w[1])?w[0]*sum(w[1].filter(x=>x[0]==='work').map(x=>secs(x,thr))):secs(w,thr)};
const all=(s,thr,pace)=>sum(s.st.map(x=>Array.isArray(x[1])?x[0]*sum(x[1].map(y=>secs(y,thr))):secs(x,thr)));
function broken(W,own,p,thr){
  const bad=[], log=X.ST.activities.map(a=>({date:a.date,km:a.dist})), hard=[], far=[], away=d=>(own.away||[]).some(a=>d>=a.from&&d<=a.to);let full=40;
  W.forEach(w=>{let h=0,min=0,km=0,out=0;
    w.slots.forEach(s=>{const d=day(s.d,w.from), wd=s.d, top=Math.max(0,...log.filter(a=>a.date<d&&gap(a.date,d)<=30).map(a=>a.km)), f=fast(s,thr), tag='week '+w.w+' '+d+' '+(s.f||s.k)+' '+s.km+' km: ';
      if(s.km>Math.max(top*1.1,3)+1e-6)bad.push(tag+'after '+top); if(!(s.km>0&&s.min>0))bad.push(tag+'empty');
      if(p.days.indexOf(wd)<0)bad.push(tag+'a day not chosen'); if(gap(d,p.to)<2)bad.push(tag+'at the start');
      const lim=wd>4?own.tWe:own.tWk; if(lim&&s.min>lim)bad.push(tag+s.min+' min of '+lim);
      if(own.longMax&&s.k==='long'&&s.km>Math.max(own.longMax,16)+1e-6)bad.push(tag+'over '+own.longMax); if(own.easyMax&&s.k!=='long'&&!away(d)&&s.km>own.easyMax+1e-6)bad.push(tag+'over '+own.easyMax);
      if(s.k==='long')far.push(d); if(f>0)hard.push([d,s.k]); if(away(d)){out++;if(f||s.k==='long')bad.push(tag+'hard or long while away')}
      if(Math.abs(f-(s.hard||0))>45)bad.push(tag+'says '+s.hard+' s fast, the steps '+Math.round(f)); if(s.f&&s.st&&Math.abs(all(s,thr)/60-s.min)>2)bad.push(tag+s.min+' min, the steps '+Math.round(all(s,thr)/60));
      log.push({date:d,km:s.km});h+=f;min+=s.min;km+=s.km});
    if(h>min*12+30)bad.push('week '+w.w+': fast '+Math.round(h/60)+' of '+min+' min'); if(out>2)bad.push('week '+w.w+': '+out+' while away');
    if(km>Math.max(full*1.1,full+3)+1e-6)bad.push('week '+w.w+': '+km+' km after '+full); if(!w.light&&w.phase!=='taper')full=Math.max(km,1);
  });
  hard.forEach(([d,k],i)=>{if(i&&gap(hard[i-1][0],d)<2)bad.push('fast two days running: '+d);if(k!=='long'&&far.indexOf(day(1,d))>=0)bad.push('fast the day before the long one: '+d)});
  return bad;
}
let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648}, one=l=>l[Math.floor(rnd()*l.length)], may=(p,f)=>rnd()<p?f():null;
const random=()=>({diff:may(.5,()=>one(['easy','mid','hard'])),longMax:may(.4,()=>16+Math.floor(rnd()*6)),easyMax:may(.3,()=>5+Math.floor(rnd()*5)),light:may(.3,()=>3),kinds:may(.6,()=>['tempo','int','hill','fart','pace'].filter(()=>rnd()<.5)),longKind:may(.5,()=>one(['finish','tempo'])),
  aim:may(.2,()=>one(['min','pulse'])),warm:may(.4,()=>5+Math.floor(rnd()*16)),cool:may(.4,()=>5+Math.floor(rnd()*16)),tWk:may(.3,()=>30+10*Math.floor(rnd()*6)),tWe:may(.3,()=>60+30*Math.floor(rnd()*4)),fastOn:may(.4,()=>one([0,1,3,5])),
  away:may(.3,()=>{const a=21+Math.floor(rnd()*50);return[{from:day(a),to:day(a+2+Math.floor(rnd()*20)),run:one([0,1])}]})||[]});
const N=+process.argv[2]||300;
function sweep(){let n=0;
  for(let k=1;k<=N;k++){seed=k*7919+17;const days=one([[1,3,5,6],[1,3,6],[0,2,4,6],[1,2,4,5,6]]), size=one(['easy','mid','hard']);X.fresh(T);past([[1,8],[3,8],[5,8],[6,16]],14);X.thrSet('pace','run',3.4,day(-60));
    const p=X.stpMake({sport:'run',km:21.1,date:'2027-04-04',days:days,size:size,sec:one([6600,null]),pain:rnd()<.15}); if(!p)continue;
    const own=random(), c={fast:may(.4,()=>one([0,1,2])),longOn:may(.3,()=>one(days))}, b=broken(weeks(p,own,c),own,p,3.4);n++; if(b.length)throw new Error('plan '+k+' '+size+' '+J(days)+J(own)+J(c)+': '+b.slice(0,3).join('; '))}
  ok(n>N*.7,'ASSUMPTION BROKEN: only '+n+' plans');return n}
t('whatever is chosen together, no limit is passed',()=>{console.log('      '+sweep()+' plans')});
t('nothing chosen: the plan is what it was to the letter, and every broken answer is no answer',()=>{
  const p=made(), was=J(p.weeks);is(J(weeks(p,{})),was);is(J(weeks(p,X.stpOwn({own:{diff:'max',longMax:'9',light:5,kinds:['x'],longKind:1,aim:'gps',tWk:3,fastOn:9,away:[{from:'x'}],add:[{km:0}]}}))),was);
  const q=made({size:'easy'});is(X.stpOwn(q).kinds,null)});
t('how hard is apart from how much: the same kilometres, other fast minutes',()=>{
  const p=made(), h=d=>{const W=weeks(p,{diff:d}).slice(4,14);return[sum(W.map(X.stpKm)),sum(W.map(w=>sum(w.slots.map(s=>fast(s,3.4)))))]}, a=h('easy'), b=h('mid'), c=h('hard');
  is(a[0],b[0]);is(b[0],c[0]);ok(a[1]<b[1]&&b[1]<c[1],J([a,b,c]));
  is([X.stpDiff({size:'easy',own:{diff:'hard'},base:{level:'new'}}),X.stpDiff({size:'mid',own:{diff:'hard'},base:{level:'adv'},pain:true}),X.stpDiff({size:'easy',own:{diff:'hard'},base:{level:'adv'}})],['hard','mid','hard'])});
t('hills: each piece a minute, two easy after it; a fartlek is 1, 2 and 3 minutes; the race pace is the goal\'s own',()=>{
  /* 21.1 km in 6600 s is 3.197 m/s, 94 % of 3.4 */
  const p=made(), W=weeks(p,{kinds:['hill','fart','pace']}).filter(w=>w.phase==='build'&&!w.light), get=f=>[].concat(...W.map(w=>w.slots)).find(s=>s.f===f), mid=s=>s.st[s.st.length-2];
  is(mid(get('hill'))[1],[['work',60],['rest',120]]);is(mid(get('fart'))[1].map(x=>x[1]),[60,60,120,60,180,120]);const r=mid(get('pace'));is(r[0]==='work'?r.slice(2,4):r[1][0].slice(2,4),[93,95]);
  const q=made({sec:null}), V=weeks(q,{kinds:['pace']});ok([].concat(...V.map(w=>w.slots)).every(s=>s.f!=='pace'),'a race pace out of no goal time');is(X.stpPacePc('run','pace',{km:21.1,sec:9000}),null)});
t('the long one with a firm end: the last fifth faster, the day after it never fast; not for light weeks',()=>{
  const p=made({days:[0,2,4,6]}), W=weeks(p,{longKind:'finish',fastOn:0}), s=W.find(w=>w.phase==='build'&&!w.light).slots.find(x=>x.k==='long');is(s.f,'finish');is(Math.round(s.st[1][1]/(s.km*10)),20);is(s.st[1].slice(2,4),[85,91]);
  W.forEach(w=>{if(w.light||w.phase==='taper'||w.phase==='base')ok(w.slots.every(x=>x.k!=='long'||!x.f),'firm in week '+w.w);w.slots.forEach(x=>{if(x.d===0&&w.phase!=='taper')ok(!fast(x,3.4)||x.k==='long','fast on Monday after it, week '+w.w)})})});
t('the warm-up and cool-down asked for, 12 and 8 minutes at the easy pace: 1900 and 1300 m',()=>{
  /* easy is 79 % of 3.4 = 2.686 m/s: × 720 = 1934, × 480 = 1289, to the hundred */
  const s=[].concat(...weeks(made({days:[1,3,6]}),{warm:12,cool:8}).slice(4,7).map(w=>w.slots)).find(x=>x.k==='tempo');is([s.st[0][1],s.st.length],[1900,4]);ok(Math.abs(s.st[3][1]-1300)<=50,J(s.st))});
t('every third week lighter: weeks 3, 6, 9',()=>{const W=weeks(made(),{light:3});is(W.filter(w=>w.light).map(w=>w.w),[3,6,9,12])});
t('two weeks away: two short ones each, then a lighter week, and growth goes on from less than before',()=>{
  const p=made(), W=weeks(p,{away:[{from:day(35),to:day(48),run:1}]}), none=weeks(p,{away:[{from:day(35),to:day(48),run:0}]});is([5,6].map(i=>W[i].slots.length),[2,2]);is([5,6].map(i=>none[i].slots.length),[0,0]);
  is(W[7].light,true);ok(X.stpKm(W[7])<X.stpKm(W[4])*.8,'back at '+X.stpKm(W[7]));is(J(W.slice(0,5)),J(p.weeks.slice(0,5)))});
t('a start on the way in the draft counts as one in the calendar does',()=>{
  const p=made(), d=day(41), a=weeks(p,{add:[{date:d,km:10}]});ok(a[5].slots.every(s=>s.k!=='long'&&!fast(s,3.4)),J(a[5].slots));X.calPut({date:d,sport:'run',kind:'race',dist:10});is(J(weeks(p,{})),J(a))});
t('the ends of the sliders: the longest from the calm size\'s 16 to the demanding one\'s 21, the plan advises 19',()=>{
  const p=made(), c={days:p.days,size:p.size,own:{}}, R=X.stpSpan(p,c);is([R.long.lo,R.long.adv,R.long.hi],[16,19,21]);is(X.stpSpan(p,Object.assign({},c,{own:{longMax:17}})).long.adv,19);
  is(Math.max(...weeks(p,{longMax:17}).map(w=>Math.max(...w.slots.map(s=>s.km)))),17);is(Math.max(...weeks(p,{longMax:21}).map(w=>Math.max(...w.slots.map(s=>s.km)))),21)});
t('a workout moved to another day: to a free one it goes, with a busy one it changes places; fast before the long one is refused',()=>{
  const w={slots:[{d:1,k:'tempo'},{d:3,k:'easy'},{d:6,k:'long'}]}, m=(a,b)=>X.stpWeekMove(w,[1,3,6],a,b);
  is(m(3,4),{days:[1,4,6],longOn:6,fastOn:1});is(m(1,3),{days:[1,3,6],longOn:6,fastOn:3});is(m(6,5),{days:[1,3,5],longOn:5,fastOn:1});is(m(1,5),{no:'eve'});is(m(2,4),{no:'none'});
  const p=made({days:[1,3,6]}), r=m(1,3), W=weeks(p,{fastOn:r.fastOn},{days:r.days,longOn:r.longOn});W.filter(x=>x.phase==='build'&&!x.light).forEach(x=>is(x.slots.filter(s=>fast(s,3.4)).map(s=>s.d),[3]))});
/* the plan run to the letter up to `now`, its entries where they stood */
function done(p,now){p.weeks.forEach(w=>w.slots.forEach(s=>{const e=X.prepEntry(p,w,s);X.ST.cal[e.id]=e;if(e.date<now){X.ST.activities.push({id:'d'+e.date,type:'run',date:e.date,dist:s.km,dur:s.min,source:'garmin'})}}));X.at(now);return X.prepEntries(p).filter(x=>x.date<now).sort((a,b)=>a.date<b.date?1:-1)}
t('hard twice in a row: the next fast one is offered softer with the same kilometres, and nothing changes before the yes',()=>{
  const p=made(), l=done(p,day(35)), was=J(X.stpOn('run').weeks);is(X.stpSofter(p),null);X.stpFeelSet(l[1].id,'hard');is(X.stpSofter(p),null,'one is enough');X.stpFeelSet(l[0].id,'ok');is(X.stpSofter(p),null);X.stpFeelSet(l[0].id,'hard');
  const r=X.stpSofter(p), mt=y=>y[4]==='m'?y[1]:y[1]*3.4*(y[2]+y[3])/200, m=s=>sum(s.st.map(x=>Array.isArray(x[1])?x[0]*sum(x[1].map(mt)):mt(x)));ok(r,'no offer');is(J(X.stpOn('run').weeks),was);ok(fast(r.now,3.4)<fast(r.was,3.4)*.8,J(r));ok(Math.abs(m(r.now)-m(r.was))<=100,'other metres: '+m(r.now)+' '+m(r.was));is([r.now.km,r.now.d],[r.was.km,r.was.d]);
  const q=X.stpSofterDo(p);is(J(q.weeks.map(w=>w.slots.filter(s=>s.soft).length).filter(Boolean)),'[1]');const e=X.prepEntries(q).find(x=>x.date===r.date);is(e.steps.length,r.now.st.length);is(X.stpSofter(q),null,'offered again and again');is(X.calGet(l[0].id).feel,'hard')});
t('softer by hand: 4 × 600 m is 3 × 600 m, a tempo of 4000 m is 3000 m, ten hills are nine',()=>{
  X.fresh(T);X.thrSet('pace','run',3.4,day(-60));const E=['cool',1000,74,84,'m'], W=['warm',1000,74,84,'m'], f=st=>X.stpSofterSlot({k:'int',hard:1000,st:st},'pace').st;
  is(f([W,[4,[['work',600,103,108,'m'],['rest',120,60,70]]],E]).slice(1,2)[0][0],3);is(f([W,['work',4000,94,99,'m'],E])[1][1],3000);is(f([W,['work',4000,94,99,'m'],E])[2][1],2000);
  const h=f([W,[10,[['work',60],['rest',120]]],E]);is(h[1][0],9);is(h[2][1],Math.round(1000+180*3.4*.79));is(X.stpSofterSlot({k:'easy',hard:0,st:[W]},'pace'),null)});
t('ready: the longest and the biggest week done beside the plan\'s, and the part of the plan up to today',()=>{
  const p=made();done(p,day(21));const R=X.stpReady(p), k=p.weeks.slice(0,3);is(R.long,[Math.max(...k.map(w=>Math.max(...w.slots.map(s=>s.km)))),19]);is(R.week,[42,42]);is(R.plan,100);
  X.ST.activities=X.ST.activities.filter(a=>a.id.indexOf('d')!==0||a.date<day(7));X.at(day(20));const m=k.map(X.stpKm);is(X.stpReady(p).plan,Math.round(m[0]/sum(m)*100))});
t('the choices outlive the next count and travel in the plan',()=>{
  const p=made();X.prepRebuild(p.id,X.stpAgain(p,{own:{kinds:['hill'],light:3}}).patch);const q=X.stpOn('run');is([q.own.kinds,q.own.light],[['hill'],3]);is(J(X.stpAgain(q).patch.weeks),J(q.weeks));
  ok(X.prepEntries(X.stpOn('run')).every(e=>!e.prep.f||e.prep.f==='hill'),'names')});
/* the guards put out one by one: the sweep must see each, the day after a firm long one its own test above */
[['a day with little time','start-plan.js','const room=d=>{','const room=d=>{return Infinity;'],['fast work after a firm long one','start-plan.js','&&!(firm&&stpAfter(ld,d))','','firm end'],['a cap on the longest','start-plan.js','if(Q.longMax)P.long=','if(0)P.long='],
  ['the ceiling of fast work','start-plan.js','<=STP_HARD.MAX*mins*60)break','<=9*mins*60)break'],['days away','start-plan.js','off.indexOf(d)<0&&','']].forEach(([n,file,a,b,by])=>
  t('put back: '+n+' is caught',()=>{const keep=X;X=boot(NAMES,(f,s)=>{if(!f.endsWith(file))return s;ok(s.split(a).length===2,'ASSUMPTION BROKEN: '+a);return s.replace(a,b)});let caught='';try{by?L.find(x=>x[0].indexOf(by)>=0)[1]():sweep()}catch(e){caught=e.message}finally{X=keep}ok(caught&&!/ASSUMPTION/.test(caught),'not caught '+caught)}));
L.forEach(([n,f])=>{try{f();console.log('  ok  '+n);pass++}catch(e){console.log('FAIL  '+n+': '+e.message);fail++}});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
