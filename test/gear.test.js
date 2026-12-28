/* OVERHUMAN — gear and its distance (domain/gear.js): a bike, its parts, shoes, a board
   Ivan, 24 Dec: «слідкувати за одометром. Щоб все було професійно». Spec: docs/team/specs/bike.md 4 (13).
   The workouts are a Garmin history (test/fixtures/made/garmin.json). Every expected figure is added up here straight from
   that file by a plain filter over its rows; none is read off the module.
     node test/gear.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8')).acts;
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','core/gear-keep.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/snow-runs.js','domain/act-merge.js','domain/gear.js','data/sync.js'];
let NOW=new Date(2026,4,1,12,0,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,setTimeout,clearTimeout,navigator:{languages:['en-US']},window:{addEventListener(){}},document:{addEventListener(){}},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const near=(a,b,m)=>{if(!(Math.abs(a-b)<0.011))throw new Error((m||'')+' got '+a+' want '+b)};
const go=(day,hm)=>{NOW=new Date(day+'T'+(hm||'12:00')+':00').getTime()};
/* the state at a day: only what had been recorded by then */
const fresh=(until,hm)=>{const u=until||'2026-05-01';go(u,hm);A.ST=A.blank();A.ST.sessions=[];A.ST.activities=[];ride(REAL.filter(a=>a.date<u));return A.ST};
const ride=l=>{[].concat(l).forEach(a=>A.ST.activities.push(Object.assign({id:'r'+a.ext},JSON.parse(JSON.stringify(a)))));A.save();return A.ST.activities[A.ST.activities.length-1]};
/* the same, by hand */
const by=(type,from,to)=>REAL.filter(a=>a.type===type&&(a.date+'T'+a.t)>=(from||'')&&(a.date+'T'+a.t)<(to||'9'));
const km=l=>l.reduce((s,a)=>s+(a.dist||0),0), hours=l=>l.reduce((s,a)=>s+a.dur,0)/60, days=l=>new Set(l.map(a=>a.date)).size;
const keys=l=>l.map(a=>'e:'+a.ext);
const bike=o=>A.gearAdd(Object.assign({kind:'bike',name:'Чорний шосейний'},o));

t('every ride given to a bike: distance, hours, workouts and days are the sum of the file, plus what was before the app',()=>{
  fresh();const id=bike({base:{km:1200,h:50}}), R=by('bike'); is(R.length,300);
  A.gearAssign(keys(R),id);const u=A.gearUsed(id);
  near(u.km,km(R)+1200);near(u.h,hours(R)+50);is([u.n,u.days],[300,days(R)]);
  ok(!/"(total|used|sum)"/.test(JSON.stringify(A.ST.gear)),'a sum is stored')});
t('a ride corrected, then deleted: the distance follows by itself',()=>{
  fresh();const id=bike(), R=by('bike');A.gearAssign(keys(R),id);const was=km(R), a=A.ST.activities.find(x=>x.type==='bike');
  const d=a.dist;a.dist=d+10;A.save();near(A.gearUsed(id).km,was+10);
  A.rmAct(a.id);near(A.gearUsed(id).km,was-d);is(A.gearUsed(id).n,299)});
t('workouts of before stay as they were: a new thing, and a new default, take none of them',()=>{
  fresh('2025-01-01');const id=bike();is(A.gearDefaultSet('bike',id),true);is(A.gearUsed(id).n,0);
  ride(REAL.filter(a=>a.date>='2025-01-01'));go('2026-05-01');
  const R=by('bike','2025-01-01');ok(R.length>50);is(A.gearUsed(id).n,R.length);near(A.gearUsed(id).km,km(R))});
t('an old archive imported after the default was chosen gives the bike none of the old rides',()=>{
  fresh('2025-01-01');A.ST.activities=[];const id=bike();A.gearDefaultSet('bike',id);ride(by('bike',null,'2025-01-01'));is(A.gearUsed(id).n,0)});
t('the default moves to another pair: each keeps the runs of its own time',()=>{
  fresh('2024-04-01');const a=A.gearAdd({kind:'runshoes',name:'Сірі'}), b=A.gearAdd({kind:'runshoes',name:'Зелені'});
  A.gearDefaultSet('treadmill',a);go('2024-05-01','00:00');A.gearDefaultSet('treadmill',b);ride(REAL.filter(x=>x.date>='2024-04-01'));go('2026-05-01');
  const A1=by('treadmill','2024-04-01','2024-05-01'),B1=by('treadmill','2024-05-01');ok(A1.length&&B1.length);
  is([A.gearUsed(a).n,A.gearUsed(b).n],[A1.length,B1.length]);near(A.gearUsed(a).km,km(A1));near(A.gearUsed(b).km,km(B1));is(A.gearFor('treadmill').map(x=>x.id),[b,a])});
t('a run typed today with no hour, then a default chosen: the run stays without shoes, the next one takes them',()=>{
  fresh('2025-06-01');A.addAct({type:'run',date:'2025-06-01',dur:30,dist:5});const s=A.gearAdd({kind:'runshoes',name:'Сірі'});
  A.gearDefaultSet('run',s);is(A.gearUsed(s).n,0);A.addAct({type:'run',date:'2025-06-01',dur:20,dist:3});is([A.gearUsed(s).n,A.gearUsed(s).km],[1,3])});
t('changed on the workout by one tap, taken off, and given back to the default',()=>{
  fresh();const a=bike(), b=bike({name:'Гравійний'}), R=by('bike'), x=R[R.length-1], k=['e:'+x.ext], act=A.ST.activities.find(y=>y.ext===x.ext);
  A.gearAssign(k,a);is(A.gearOf(act).id,a);const was=A.gearAssign(k,b);is(A.gearOf(act).id,b);is(A.gearUsed(a).n,0);
  A.gearAssignBack(was);is(A.gearOf(act).id,a);A.gearAssign(k,'');is(A.gearOf(act),null);is(A.gearRide(act).how,'hand');
  A.gearAssign(k,null);is(A.gearRide(act).how,'')});
t('what a bulk choice would add is said first, and rides already on the bike are not added twice',()=>{
  fresh();const id=bike(), R=by('bike','2025-01-01'), half=R.slice(0,20);A.gearAssign(keys(half),id);
  const add=A.gearAdds(keys(R),id);is(add.n,R.length-20);near(add.km,km(R)-km(half))});
t('the import taken back and brought in again under new ids: the rides are still on the bike',()=>{
  fresh();const id=bike(), R=by('bike');A.gearAssign(keys(R),id);A.ST.activities.forEach(a=>{a.id='new'+a.id});A.save();near(A.gearUsed(id).km,km(R))});
t('the same ride held twice under one outside id counts once',()=>{
  fresh();const id=bike(), R=by('bike');A.gearAssign(keys(R),id);ride(Object.assign({},R[5],{ext:R[5].ext})).id='copy';A.save();is(A.gearUsed(id).n,300)});

/* ---------- parts ---------- */
t('a chain replaced: the old one keeps its distance in the history, the new one starts from nothing, the bike goes on',()=>{
  fresh('2024-01-01');const b=bike();A.gearDefaultSet('bike',b);const c1=A.gearAddPart(b,{kind:'chain',name:'11 швидкостей'}), cs=A.gearAddPart(b,{kind:'cassette'});
  A.gearAddCare(c1,{kind:'check',every:{m:'km',v:2000}});
  go('2024-08-15','12:00');const c2=A.gearReplace(c1,{});ok(c2);ride(REAL.filter(a=>a.date>='2024-01-01'));go('2026-05-01');
  const a=by('bike','2024-01-01T12:00','2024-08-15T12:00'), z=by('bike','2024-08-15T12:00');ok(a.length>20&&z.length>20);
  near(A.gearUsed(c1).km,km(a),'old');near(A.gearUsed(c2).km,km(z),'new');near(A.gearUsed(b).km,km(a)+km(z),'bike');near(A.gearUsed(cs).km,km(a)+km(z),'cassette');
  is([A.gearParts(b).now.map(x=>x.id).sort(),A.gearParts(b).was.map(x=>x.id)],[[c2,cs].sort(),[c1]]);
  is(A.gearCare(c2).map(c=>[c.every,c.last]),[[{m:'km',v:2000},'']],'the reminder goes on with the new chain');is(A.gearShelf(),[],'a replaced part is not a spare')});
t('the reminder of a chain checked last week starts from nothing on the chain put in its place',()=>{
  fresh('2025-05-01');const b=bike(), c=A.gearAddPart(b,{kind:'chain',from:'2025-01-01'}), k=A.gearAddCare(c,{kind:'check',every:{m:'cal',v:30}});A.gearCareDone(k,'2025-04-24');
  const n=A.gearReplace(c,{when:'2025-04-10'});is(A.gearCare(n).map(x=>[x.last,x.used]),[['',21]])});
t('a ride that begins in the very minute of the change is the new part\'s, and only its',()=>{
  const a=by('bike')[100];fresh(a.date,'00:00');const b=bike();A.gearDefaultSet('bike',b);const c=A.gearAddPart(b,{kind:'chain'});go(a.date,a.t);const n=A.gearReplace(c,{});ride(a);go('2026-05-01');is([A.gearUsed(c).n,A.gearUsed(n).n],[0,1])});
t('a ride joined from two sources, each given a bike before: the later choice stands',()=>{
  [['X','Y'],['Y','X']].forEach(([first,last])=>{fresh();A.ST.activities=[];const id={X:bike(),Y:bike({name:'Гравійний'})}, a=ride(REAL.find(x=>x.type==='bike'));
    a.srcs=[{ext:'file:77',app:'x'}];const m={[first]:1,[last]:2};A.ST.gear.use={['e:'+a.ext]:{g:id.X,at:m.X},'e:file:77':{g:id.Y,at:m.Y}};A.save();is(A.gearOf(a).id,id[last])})});
t('replaced between two rides of one day: the morning ride is the old one\'s, the evening ride the new one\'s',()=>{
  const day={};by('bike').forEach(a=>{(day[a.date]=day[a.date]||[]).push(a)});
  const two=Object.values(day).find(l=>l.length===2&&Math.abs(+l[0].t.slice(0,2)-+l[1].t.slice(0,2))>=3).sort((a,b)=>a.t<b.t?-1:1), d=two[0].date, h=String(+two[1].t.slice(0,2)-1).padStart(2,'0')+':00';
  fresh(d,'00:00');const b=bike();A.gearDefaultSet('bike',b);const c1=A.gearAddPart(b,{kind:'chain'});go(d,h);const c2=A.gearReplace(c1,{});ride(two);go(d,'23:59');
  is([A.gearUsed(c1).n,A.gearUsed(c2).n,A.gearUsed(b).n],[1,1,2]);near(A.gearUsed(c1).km,two[0].dist);near(A.gearUsed(c2).km,two[1].dist)});
t('a wheel set moved to the other bike takes its distance along; each bike keeps its own',()=>{
  fresh('2024-01-01');const a=bike(), b=bike({name:'Гравійний'});A.gearDefaultSet('bike',a);const w=A.gearAddPart(a,{kind:'other',name:'Карбонові колеса',base:{km:300}});
  go('2024-06-01','00:00');is(A.gearMove(w,b),true);A.gearDefaultSet('bike',b);ride(REAL.filter(x=>x.date>='2024-01-01'));go('2026-05-01');
  const A1=by('bike','2024-01-01T12:00','2024-06-01'),B1=by('bike','2024-06-01');
  near(A.gearUsed(w).km,300+km(A1)+km(B1));near(A.gearUsedOn(w,a).km,km(A1));near(A.gearUsedOn(w,b).km,km(B1));near(A.gearUsed(a).km,km(A1));near(A.gearUsed(b).km,km(B1));
  is([A.gearParts(a).was.length,A.gearParts(b).now.length],[1,1])});
t('a part taken off and kept counts nothing while it lies on the shelf',()=>{
  fresh('2024-01-01');const b=bike();A.gearDefaultSet('bike',b);const s=A.gearAddPart(b,{kind:'saddle'});go('2024-05-01','00:00');A.gearMove(s,'');go('2024-09-01','00:00');is(A.gearShelf().map(x=>x.id),[s]);A.gearMove(s,b);
  ride(REAL.filter(x=>x.date>='2024-01-01'));go('2026-05-01');near(A.gearUsed(s).km,km(by('bike','2024-01-01T12:00','2024-05-01'))+km(by('bike','2024-09-01')));is(A.gearShelf().length,0)});
t('a bike deleted: its rides show no bike, and a part that had moved on keeps what it rode there',()=>{
  fresh();const a=bike(), b=bike({name:'Гравійний'}), R=by('bike');A.gearAssign(keys(R),a);const f=A.gearAddPart(a,{kind:'fork',from:''});A.gearMove(f,b);
  A.gearOff(a);is(A.gearOf(A.ST.activities.find(x=>x.type==='bike')),null);is(A.gearThings().map(x=>x.id),[b]);near(A.gearUsed(f).km,km(R));is(A.ST.activities.length,REAL.length)});
t('a change cannot be dated before the last one, in the future, or on a day that does not exist',()=>{
  fresh('2025-05-01');const b=bike(), c=A.gearAddPart(b,{kind:'chain',from:'2025-03-01'});
  is([A.gearReplace(c,{when:'2025-02-01'}),A.gearReplace(c,{when:'2025-06-01'}),A.gearReplace(c,{when:'2025-02-30'}),A.gearMove(c,b)],[null,null,null,false]);is(Object.keys(A.ST.gear.item).length,2);
  const d=bike({name:'Гравійний'});is([A.gearMove(c,d,'2025-02-01'),A.gearHost(A.gearGet(c))],[false,b])});
t('the distance before the app is typed again: the odometer follows',()=>{
  fresh();const b=bike({base:{km:100}});A.gearEdit(b,{base:{km:250}});is(A.gearUsed(b).km,250);is(A.gearEdit(b,{name:' '}),false)});

/* ---------- care and reminders ---------- */
t('waxing starts only its own counter again: the board and its other reminder go on',()=>{
  fresh('2024-06-01');const s=A.gearAdd({kind:'snowboard',name:'Дошка для схилу'});A.gearDefaultSet('snowboard',s);
  const wax=A.gearAddCare(s,{kind:'wax',every:{m:'days',v:5}}), edge=A.gearAddCare(s,{kind:'edge',every:{m:'h',v:1000}});ride(REAL.filter(a=>a.date>='2024-06-01'));
  const S=by('snowboard','2024-06-01T12:00');go('2024-08-20','22:00');const before=S.filter(a=>a.date<='2024-08-20');
  A.ST.activities=A.ST.activities.filter(a=>a.date<='2024-08-20');A.save();ok(before.length>5);
  is(A.gearDue().map(c=>c.id),[wax]);A.gearCareDone(wax);is(A.gearDue(),[]);is([A.gearUsed(s).n,A.gearUsed(s).days],[before.length,days(before)]);
  go('2026-05-01');A.ST.activities=[];ride(REAL);const W=A.gearCare(s).find(c=>c.id===wax), E=A.gearCare(s).find(c=>c.id===edge);
  is(W.used,days(S.filter(a=>a.date>'2024-08-20')));near(E.used,hours(S));is(E.due,false);near(E.left,1000-hours(S));
  is(A.gearCareUndo(wax,W.last),true);is(A.gearCare(s).find(c=>c.id===wax).used,days(S))});
t('the reminder comes at the number the person set, not a kilometre before',()=>{
  fresh();const b=bike(), R=by('bike');A.gearAssign(keys(R),b);const u=Math.round(km(R)*100)/100;
  const at=A.gearAddCare(b,{kind:'service',every:{m:'km',v:u}});is(A.gearDue().map(c=>c.id),[at]);A.gearEdit(at,{every:{m:'km',v:u+1}});is(A.gearDue(),[]);is(A.gearCare(b)[0].left,1)});
t('nothing is suggested: with no number there is a counter and no reminder',()=>{
  fresh();const b=bike();const c=A.gearAddCare(b,{kind:'lube'});is([A.gearCare(b)[0].every,A.gearCare(b)[0].due,A.gearCare(b)[0].left],[null,false,null]);
  is(A.gearAddCare(b,{kind:'lube',every:{m:'km',v:0}}),null);is(A.gearAddCare(b,{kind:'lube',every:{m:'miles',v:5}}),null)});
t('once a year over a change of the clocks: due on the 365th day, not on the 364th',()=>{
  fresh('2024-05-01');const b=bike({from:'2024-03-20'}), f=A.gearAddPart(b,{kind:'fork',from:''});A.gearAddCare(f,{kind:'service',every:{m:'cal',v:365}});
  go('2025-03-19');is([A.gearCare(f)[0].used,A.gearDue().length],[364,0]);go('2025-03-20');is([A.gearCare(f)[0].used,A.gearDue().length],[365,1]);
  const h=A.gearAddCare(b,{kind:'service',every:{m:'cal',v:180}});A.gearCareDone(h,'2025-01-10');go('2025-07-08');is(A.gearCare(b)[0].due,false);go('2025-07-09');is(A.gearCare(b)[0].used,180)});
t('what was ridden before the app counts towards the first reminder and not after it was done',()=>{
  fresh();const b=bike(), c=A.gearAddPart(b,{kind:'chain',base:{km:1900}}), k=A.gearAddCare(c,{kind:'check',every:{m:'km',v:1500}});
  is(A.gearDue().length,1);A.gearCareDone(k);is([A.gearDue().length,A.gearCare(c)[0].used,A.gearUsed(c).km],[0,0,1900])});

/* ---------- retired, names, other kinds ---------- */
t('retired shoes are offered no more and take no new run; their history stands; back in use, the runs between are not theirs',()=>{
  fresh('2024-04-01');const s=A.gearAdd({kind:'runshoes',name:'Сірі'});A.gearDefaultSet('treadmill',s);A.gearAddCare(s,{kind:'check',every:{m:'km',v:1}});
  go('2024-05-01','00:00');A.gearRetire(s);ride(REAL.filter(x=>x.date>='2024-04-01'));go('2026-05-01');const R=by('treadmill','2024-04-01T12:00','2024-05-01');ok(R.length>1);
  near(A.gearUsed(s).km,km(R));is([A.gearFor('treadmill').length,A.gearDefault('treadmill'),A.gearDue().length,A.gearThings({out:true}).length],[0,null,0,1]);
  is(A.gearDefaultSet('treadmill',s),false);A.gearBack(s);is([A.gearUsed(s).n,A.gearFor('treadmill').length],[R.length,1])});
t('a file names a bike: it is asked about, never given to the default; matched once, every ride of that name is on it',()=>{
  fresh('2024-01-01');const a=bike(), b=bike({name:'Гравійний'});A.gearDefaultSet('bike',a);
  const R=by('bike','2024-01-01T12:00'), named=R.filter((x,i)=>i%3===0);ride(R.map((x,i)=>i%3===0?Object.assign({},x,{gearN:i%2?'Gravel ':'gravel'}):x));go('2026-05-01');
  is(A.gearAsk().map(q=>[q.n,q.types]),[[named.length,['bike']]]);is(A.gearUsed(a).n,R.length-named.length);
  A.gearMatch('Gravel',b);is(A.gearAsk(),[]);near(A.gearUsed(b).km,km(named));A.gearMatch('GRAVEL','');is([A.gearAsk().length,A.gearUsed(b).n],[0,0]);A.gearMatch('gravel',null);is(A.gearAsk().length,1)});
t('lifting shoes: a gym session counts by its hours, and the watch\'s record of the same day is not a second one',()=>{
  fresh('2026-05-01');A.ST.activities=[];const w=REAL.find(a=>a.type==='strength');A.ST.sessions=[{id:'g1',date:w.date,started:w.date+'T'+w.t+':00',durationMin:70,entries:[]}];ride(w);
  const s=A.gearAdd({kind:'other',name:'Штангетки',sports:['strength','chess']});is(A.gearGet(s).sports,['strength']);A.gearAssign(['s:g1'],s);
  is([A.gearRides().length,A.gearUsed(s).n],[1,1]);near(A.gearUsed(s).h,70/60);is(A.gearOf(A.ST.sessions[0]).id,s);is(A.gearUsed(s).noKm,1)});
t('descent is said only where a record has it: the climb of a snow day is not passed off as one',()=>{
  fresh();const s=A.gearAdd({kind:'snowboard',name:'Дошка'}), R=by('snowboard');A.gearAssign(keys(R),s);is([A.gearUsed(s).down,A.gearUsed(s).days],[null,days(R)]);
  const a=A.ST.activities.find(x=>x.type==='snowboard');a.down=1840;A.save();is(A.gearUsed(s).down,1840)});
t('a thing needs a name and a known kind; a kind of sport taken off it ends its default there',()=>{
  fresh();is([A.gearAdd({kind:'bike',name:'  '}),A.gearAdd({kind:'constructor',name:'x'}),A.gearAdd({kind:'bike',name:'x',from:'2027-01-01'})],[null,null,null]);
  const b=bike({sports:['bike','spin']});A.gearDefaultSet('bike',b);A.gearDefaultSet('spin',b);A.gearEdit(b,{sports:['bike']});is([A.gearDefault('spin'),A.gearDefault('bike').id],[null,b])});

/* ---------- the state ---------- */
t('reading writes nothing, and a state that never had gear reads as empty',()=>{
  fresh();const was=JSON.stringify(A.ST);is([A.gearThings(),A.gearDue(),A.gearAsk(),A.gearShelf(),A.gearDefault('bike'),A.gearUsed('no').km],[[],[],[],[],null,0]);A.gearRides();is(JSON.stringify(A.ST)===was,true)});
t('two phones: a chain waxed on one and the bike renamed on the other are both kept, whichever is merged first',()=>{
  fresh('2025-05-01');const b=bike(), c=A.gearAddPart(b,{kind:'chain'}), l=A.gearAddCare(c,{kind:'lube',every:{m:'km',v:300}});const base=JSON.stringify(A.ST);
  A.gearCareDone(l);const one=JSON.parse(JSON.stringify(A.ST));A.ST=JSON.parse(base);NOW+=60000;A.gearEdit(b,{name:'Зимовий'});const two=JSON.parse(JSON.stringify(A.ST));
  [[one,two],[two,one]].forEach(([x,y])=>{const m=A.syncMerge(x.gear,y.gear);is([m.item[b].name,m.item[l].done.length],['Зимовий',1])})});
t('one pair of boots on two boards: each board keeps its own days, the boots have all of them, both by default',()=>{
  fresh('2024-06-01');const a=A.gearAdd({kind:'snowboard',name:'Дошка для схилу'}), b=A.gearAdd({kind:'snowboard',name:'Дошка для парку'}), f=A.gearAdd({kind:'snowboots',name:'Черевики'});
  A.gearDefaultSet('snowboard',a);A.gearDefaultSet('snowboard',f);ride(REAL.filter(x=>x.date>='2024-06-01'));go('2024-08-01','00:00');A.gearDefaultSet('snowboard',b);go('2026-05-01');
  const S=by('snowboard','2024-06-01T12:00'), A1=S.filter(x=>x.date<'2024-08-01'), B1=S.filter(x=>x.date>='2024-08-01');ok(A1.length&&B1.length);
  is([a,b,f].map(id=>A.gearUsed(id).n),[A1.length,B1.length,S.length]);near(A.gearUsed(f).h,hours(S));
  is([A.gearFor('snowboard').map(x=>x.id),A.gearFor('snowboard','foot').map(x=>x.id)],[[b,a],[f]]);
  const last=A.ST.activities.find(x=>x.ext===S[S.length-1].ext);is([A.gearOf(last).id,A.gearOf(last,'foot').id],[b,f])});
t('the shoes changed on one ride: the bike stays, and the other way round; undone, both are as they were',()=>{
  fresh('2025-01-01');const b=bike(), f=A.gearAdd({kind:'bikeshoes',name:'Літні'}), w=A.gearAdd({kind:'bikeshoes',name:'Зимові'});A.gearDefaultSet('bike',b);A.gearDefaultSet('bike',f);
  const a=ride(by('bike','2025-01-02')[0]);go('2026-05-01');const k=['e:'+a.ext], see=()=>[A.gearOf(a),A.gearOf(a,'foot')].map(x=>x&&x.id);
  is(see(),[b,f]);const u=A.gearAssign(k,w);is(see(),[b,w]);A.gearAssign(k,'');is(see(),[null,w]);A.gearAssignBack(u);is(see(),[null,f]);A.gearAssign(k,'','foot');is(see(),[null,null]);A.gearAssign(k,null);is(see(),[b,null])});
t('retired winter shoes end their own default and leave the bike\'s; insoles in them count with them',()=>{
  fresh('2025-01-01');const b=bike(), f=A.gearAdd({kind:'bikeshoes',name:'Зимові'}), i=A.gearAddPart(f,{kind:'insole',from:''});A.gearDefaultSet('bike',b);A.gearDefaultSet('bike',f);
  ride(by('bike','2025-01-02','2025-03-01'));go('2025-03-01','00:00');const R=by('bike','2025-01-02','2025-03-01');near(A.gearUsed(i).km,km(R));A.gearRetire(f);is([A.gearDefault('bike').id,A.gearDefault('bike','foot')],[b,null]);
  ride(by('bike','2025-03-01'));go('2026-05-01');is([A.gearUsed(f).n,A.gearUsed(b).n],[R.length,by('bike','2025-01-02').length])});
t('a file names the shoes: they are the footwear, and the bike of the ride stays the default one',()=>{
  fresh('2025-01-01');const b=bike(), f=A.gearAdd({kind:'bikeshoes',name:'Літні'});A.gearDefaultSet('bike',b);const a=ride(Object.assign({},by('bike','2025-01-02')[0],{gearN:'My shoes'}));go('2026-05-01');
  is(A.gearOf(a),null);A.gearMatch('My shoes',f);is([A.gearOf(a).id,A.gearOf(a,'foot').id],[b,f])});
t('the ready set of a new bike: only what was left ticked, with what the bike did before the app, and no number to check at',()=>{
  fresh('2025-01-01');const b=bike({base:{km:1200}});const l=A.gearAddSet(b,['chain','tyre','chain','wing'],true);is(l.length,2);is(l.map(x=>A.gearUsed(x).km),[1200,1200]);
  is([A.gearParts(b).now.map(x=>x.kind),l.flatMap(x=>A.gearCare(x)).length],[['chain','tyre'],0]);is(A.gearUsed(A.gearAddSet(b,['drive'],false)[0]).km,0);is(A.gearAddSet(b,[]),[])});
t('new shoes made the default in the evening: today\'s ride with no time of day keeps the old pair, and its bike',()=>{
  fresh('2025-01-01');const b=bike(), o=A.gearAdd({kind:'bikeshoes',name:'Старі'}), n=A.gearAdd({kind:'bikeshoes',name:'Нові'});A.gearDefaultSet('bike',b);A.gearDefaultSet('bike',o);
  const f=by('bike','2025-01-02')[0];go(f.date,'20:00');const a=ride(Object.assign({},f,{t:''}));is(A.gearRide(a).foot,o);
  A.gearDefaultSet('bike',n);const r=A.gearRide(a);is([r.foot,r.footHow,r.g,r.how],[o,'hand',b,'def'])});
t('the list keeps its order: time to check, then what new workouts take, then the last used, and the same however the state is stored',()=>{
  fresh('2025-01-01');const add=(k,n)=>A.gearAdd({kind:k,name:n}), old=add('bike','Б старий'), used=add('bike','А новіший'), never=add('bike','В'), def=add('bike','Я основний'), shoes=add('runshoes','Кросівки');A.gearDefaultSet('bike',def);
  const R=by('bike').slice(0,2);A.gearAssign(keys(R.slice(0,1)),old);A.gearAssign(keys(R.slice(1,2)),used);ok(R[0].date+R[0].t<R[1].date+R[1].t,'the file is not in order');
  A.gearAddCare(shoes,{kind:'check',every:{m:'km',v:1}});
  const seen=()=>A.gearThings().map(x=>x.id);is(seen(),[def,used,old,never,shoes],'nothing is due yet');
  ride(by('run').slice(0,1));A.gearAssign(keys(by('run').slice(0,1)),shoes);const want=[shoes,def,used,old,never];is(seen(),want);
  const m=A.ST.gear.item, o={};Object.keys(m).sort((a,b)=>m[a].name<m[b].name?1:-1).forEach(k=>{o[k]=m[k]});A.ST.gear.item=o;A.save();is(seen(),want,'the order came from how it is stored')});
t('care: time to check first, then the one done last',()=>{
  fresh('2025-01-01');const b=bike({base:{km:1200}}), c=(k,v)=>A.gearAddCare(b,{kind:k,every:{m:'km',v:v}}), lube=c('lube',9000), serv=c('service',9000), chk=c('check',500);
  A.gearCareDone(lube,'2024-10-01');A.gearCareDone(serv,'2024-12-01');is(A.gearCare(b).map(x=>x.id),[chk,serv,lube])});
t('a distance the person corrects on a workout moves the bike and its parts at once; the workout stays on them',()=>{
  fresh('2025-01-01');const b=bike(), a=ride(by('bike','2025-01-02')[0]);go('2026-05-01');A.gearAssign(['e:'+a.ext],b);near(A.gearUsed(b).km,a.dist);
  a.dist=a.dist+12.5;A.save();near(A.gearUsed(b).km,by('bike','2025-01-02')[0].dist+12.5);is(A.gearUsed(b).n,1)});
t('a bike picked by hand on today\'s ride does not let new shoes slip under it: the ride keeps the pair it was ridden in',()=>{
  fresh('2025-01-01');const b=bike(), c=bike({name:'Другий'}), o=A.gearAdd({kind:'bikeshoes',name:'Старі'}), n=A.gearAdd({kind:'bikeshoes',name:'Нові'});A.gearDefaultSet('bike',b);A.gearDefaultSet('bike',o);
  const f=by('bike','2025-01-02')[0];go(f.date,'20:00');const a=ride(Object.assign({},f,{t:''}));A.gearAssign(['e:'+a.ext],c);is([A.gearRide(a).how,A.gearRide(a).foot],['hand',o]);
  A.gearDefaultSet('bike',n);is([A.gearRide(a).g,A.gearRide(a).foot],[c,o])});
t('shoes chosen by hand, changed and undone: the pair chosen first is back, not the bike and not nothing',()=>{
  fresh();const b=bike(), x=A.gearAdd({kind:'bikeshoes',name:'Літні'}), y=A.gearAdd({kind:'bikeshoes',name:'Зимові'}), R=by('bike').slice(0,1);
  A.gearAssign(keys(R),x);const was=A.gearAssign(keys(R),y);is(A.gearUsed(y).n,1);A.gearAssignBack(was);
  is([A.gearUsed(x).n,A.gearUsed(y).n,A.gearUsed(b).n],[1,0,0])});
t('a service leaves with all it brought: what each thing loses is said before, and only that',()=>{
  fresh();const b=bike();go('2026-05-01','12:01');const f=A.gearAdd({kind:'bikeshoes',name:'Літні'}), idle=bike({name:'Другий'}), R=by('bike').slice(0,10);
  const live=x=>A.ST.activities.find(a=>a.ext===x.ext), whole=R.slice(0,3), part=R[3], pulse=R[4], time=R[5];
  whole.forEach(x=>{live(x).via='wahoo'});live(part).srcs=[{ext:'file:900',via:'wahoo',keys:['dist']}];live(pulse).srcs=[{ext:'file:901',via:'wahoo',keys:['hr']}];live(time).srcs=[{ext:'file:902',via:'wahoo',keys:['dur']}];A.save();
  A.gearAssign(keys(R),b);A.gearAssign(keys(R),f);
  const L=A.gearLoses('wahoo'), mins=whole.reduce((n,x)=>n+x.dur,0);is(L.map(x=>[x.id,x.n]).sort(),[[b,3],[f,3]].sort());ok(!L.some(x=>x.id===idle));
  near(L[0].km,km(whole.concat([part])));near(L[0].h,(mins+time.dur)/60);is(A.gearLoses('polar'),[])});
t('the choice made on a workout a service brought carries our id of it and goes with its tombstone; one on another workout stays',()=>{
  fresh();const b=bike();go('2026-05-01','12:01');const [w,g]=by('bike'), live=x=>A.ST.activities.find(a=>a.ext===x.ext);live(w).via='wahoo';A.save();
  A.gearAssign(keys([w,g]),b);const use=A.ST.gear.use;is([use['e:'+w.ext].act,'act' in use['e:'+g.ext]],[live(w).id,false]);
  is(A.gearSweep(A.ST),0,'the workout is still here');A.ST.gone={['act:'+live(w).id]:1,['act:'+live(g).id]:1};
  const dec={['gear.use.e:'+w.ext]:Object.assign({},use['e:'+w.ext]),['gear.use.e:'+g.ext]:Object.assign({},use['e:'+g.ext]),'food.phase':{at:1}};
  is(A.gearSweep(A.ST,dec),1);is(Object.keys(A.ST.gear.use),['e:'+g.ext]);is(Object.keys(dec),['gear.use.e:'+g.ext,'food.phase'])});
t('a ride typed by hand that a service added to: the bike chosen on it is not kept under the service\'s id, and stays when the service goes',()=>{
  fresh();const b=bike(), a={id:'hand1',date:'2026-04-20',t:'10:00',type:'bike',dur:60,dist:25,source:'manual',srcs:[{ext:'file:777',via:'wahoo',keys:['hr']}]};
  A.ST.activities.push(a);A.save();A.gearAssign(['e:file:777'],b);is(Object.keys(A.ST.gear.use),['i:hand1']);
  a.srcs=[];A.save();is(A.gearUsed(b).km,25)});
t('the default bike deleted: the next ride has no bike and nobody\'s name on it',()=>{
  fresh('2025-01-01');const b=bike();A.gearDefaultSet('bike',b);A.gearOff(b);const a=ride(by('bike','2025-01-02')[0]);go('2026-05-01');is([A.gearRide(a).g,A.gearRide(a).how],['',''])});
t('deleted on one phone stays deleted after the merge',()=>{
  fresh('2025-05-01');const b=bike(), old=JSON.parse(JSON.stringify(A.ST.gear));A.gearOff(b);[[A.ST.gear,old],[old,A.ST.gear]].forEach(([x,y])=>is(A.syncMerge(x,y).item[b].off,true))});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
