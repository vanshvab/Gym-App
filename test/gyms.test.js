/* OVERHUMAN — my gyms (domain/gyms.js): what a gym lacks, what that blocks, and which gym it is now.
   The real catalogue. Expected values are written by hand from Ivan's words of 22 Dec, never read off the code.
     node test/gyms.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','core/gym-place.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js',
  'domain/stations.js','domain/gyms.js','domain/avoid.js','domain/onboard-flow.js'];
const mem={};
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,render:()=>{},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},Intl,navigator:{languages:['uk-UA']}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},here(v){GYM_HERE=v}};',ctx);
const A=ctx.__api;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const fresh=g=>{A.ST.profile.gym=Object.assign({eq:{},no:[],asked:false},g||{});delete A.ST.profile.gyms;delete A.ST.profile.gymCur;A.ST.draft=null;A.ST.sessions=[];A.here('')};
const ex=n=>A.CAT.find(e=>e.name===n)||ok(false,'no such movement '+n);
const lacks=()=>A.gymMissing(A.gymState('main'));

/* ---------- the list ---------- */
t('every station stands in the list once, and nothing stands twice',()=>{
  const all=A.GYM_GEAR.concat(A.GYM_HOME);
  is(all.length,new Set(all).size);
  is(A.STATION_ALL.filter(i=>all.indexOf(i)<0),[]);
});
t('a new gym has everything; the household things are absent and are not counted as missing',()=>{
  fresh();const id=A.gymAdd('Hotel','');
  is(A.gymMissing(A.gymState(id)),[]);
  is(A.GYM_HOME.filter(i=>A.gymHasItem(A.gymState(id),i)),[]);
  A.gymMark(id,['chair'],false);
  is([A.gymHasItem(A.gymState(id),'chair'),A.gymMissing(A.gymState(id)).length],[true,0]);
});

/* ---------- what people already said ---------- */
/* The answer before this change, straight from the station rules: with a saved list, a movement is out exactly when
   stationsMissing() of that list names something. Every movement, every kind of list the first run can save. */
t('the equipment a person saved blocks exactly the movements it blocked before, all of them',()=>{
  const P=A.STATION_PRESET, lists=Object.keys(P).map(k=>P[k]).concat([[],A.STATION_ALL,['dumbbell','bench'],A.STATION_ALL.filter(i=>i!=='barbell'),A.STATION_ALL.filter(i=>i!=='cable'),A.STATION_ALL.filter(i=>i!=='medball')]);
  ok(lists.length>=9,'only '+lists.length+' lists');
  lists.forEach(function(h,k){
    fresh({have:h.slice()});
    const g=A.gymState('main');
    const was=A.CAT.filter(e=>A.stationsMissing(e,h).length).map(e=>e.name), now=A.CAT.filter(e=>A.gymNeedMiss(e,g).length).map(e=>e.name);
    is(now.filter(n=>was.indexOf(n)<0),[],'list '+k+' newly blocked');is(was.filter(n=>now.indexOf(n)<0),[],'list '+k+' newly allowed');
  });
});
t('nobody who was never asked loses a movement',()=>{fresh();is(A.CAT.filter(e=>A.gymNeedMiss(e,A.gymState('main')).length).length,0)});
t('reading a gym writes nothing',()=>{
  delete A.ST.profile.gym;delete A.ST.profile.gyms;const b=JSON.stringify(A.ST);
  A.gymIds();A.gymFace('main');A.gymMissing(A.gymState('main'));A.gymChoice();A.gymNow();
  is(JSON.stringify(A.ST),b);
});

/* ---------- marking ---------- */
t('the hack squat machine marked missing: hack squats go, the leg press stays; marked back, they return',()=>{
  fresh();A.gymMark('main',['hack'],true);
  is(lacks(),['hack']);
  ok(A.exBlocked(ex('Hack Squat').id),'hack squat still offered');ok(!A.exBlocked(ex('Leg Press').id),'leg press gone');
  A.gymMark('main',['hack'],false);is(lacks(),[]);ok(!A.exBlocked(ex('Hack Squat').id));
});
t('barbells off in «Зал і стан», then only the EZ bar marked present: the other bars stay missing',()=>{
  fresh({eq:{barbell:false}});
  is(lacks(),['barbell','ezbar','trapbar','ssb','fixedbar']);
  A.gymMark('main',['ezbar'],false);
  is(lacks(),['barbell','trapbar','ssb','fixedbar']);
  is(A.ST.profile.gym.eq.barbell,true);
});
t('a phone with the version before this one still reads the marks: the station list follows them',()=>{
  fresh();A.gymMark('main',['hack'],true);
  is(A.STATION_ALL.filter(i=>A.ST.profile.gym.have.indexOf(i)<0),['hack']);
});
t('no rope for the cable: the rope pushdown goes and other pushdowns stay',()=>{
  fresh();A.gymMark('main',['triceprope'],true);
  ok(A.gymNeedMiss(ex('Rope Pushdown'),A.gymState('main')).length,'rope pushdown still offered');
  is(A.CAT.filter(e=>/Pushdown/.test(e.name)&&!/Rope/.test(e.name)&&A.gymNeedMiss(e,A.gymState('main')).length).map(e=>e.name),[]);
});
t('marks of one gym are not marks of another',()=>{
  fresh();const id=A.gymAdd('Hotel','');A.gymMark(id,['rack'],true);
  is([A.gymMissing(A.gymState(id)),lacks()],[['rack'],[]]);
});

/* ---------- the list of gyms ---------- */
t('a deleted gym is a value, not a missing record, and the only gym cannot be deleted',()=>{
  fresh();is(A.gymDrop('main'),false);
  const id=A.gymAdd('Hotel','');ok(A.gymDrop(id));
  is([A.gymIds(),A.ST.profile.gyms[id].off],[['main'],true]);ok(A.ST.profile.gyms[id].at>0,'not stamped');
});
t('two phones that each deleted the other gym still leave one',()=>{fresh();const id=A.gymAdd('Hotel','');A.gymSet('main',{off:true});A.gymSet(id,{off:true});is(A.gymIds(),['main'])});

/* ---------- which gym it is now: never a question ---------- */
const three=()=>{fresh();const w=A.gymAdd('Work',''),h=A.gymAdd('Hotel','');return{w,h}};
/* a workout n days ago at the clock hour of now + dh */
const ses=(gym,n,dh)=>{const d=new Date(Date.now()+(dh||0)*3600000);d.setDate(d.getDate()-n);return{id:'s'+Math.random(),date:A.iso(d),started:d.getTime(),gym,entries:[]}};
t('one gym: it, with no reason to give',()=>{fresh();is(A.gymChoice(),{id:'main',why:'last'})});
t('several gyms and nothing known yet: the first, with no reason to give',()=>{three();is(A.gymChoice(),{id:'main',why:'last'})});
t('the last gym is remembered after its workout, and is not called a choice of today',()=>{
  const{w}=three();A.gymPick(w);A.gymBegin({});
  is(A.gymChoice(),{id:w,why:'last'});
});
t('the hotel on the last 3 same weekdays beats the last gym',()=>{
  const{w,h}=three();A.ST.sessions=[ses(h,7),ses(h,14),ses(h,21)];A.ST.profile.gymCur={id:w,by:'',at:1};
  is(A.gymChoice(),{id:h,why:'habit'});
});
t('one workout is not a habit; nor are workouts of nine weeks ago',()=>{
  const{w,h}=three();A.ST.profile.gymCur={id:w,by:'',at:1};
  A.ST.sessions=[ses(h,7)];is(A.gymHabit(),'');
  A.ST.sessions=[ses(h,63),ses(h,70)];is(A.gymHabit(),'');
});
t('another weekday counts only at this time of day: 1 hour off does, 5 hours off does not',()=>{
  const{h}=three();A.ST.sessions=[ses(h,2,1),ses(h,4,-1)];is(A.gymHabit(),h);
  A.ST.sessions=[ses(h,2,5),ses(h,4,5)];is(A.gymHabit(),'');
});
t('23:30 and 00:30 are the same time of day',()=>{
  const{h}=three(), now=new Date(2026,11,16,0,30).getTime(), at=(d,hh,mm)=>({id:d+'',date:'2026-12-'+d,started:new Date(2026,11,d,hh,mm).getTime(),gym:h});
  A.ST.sessions=[at(10,23,30),at(12,23,30)];is(A.gymHabit(now),h);
});
t('two gyms level: no habit',()=>{const{w,h}=three();A.ST.sessions=[ses(h,7),ses(h,14),ses(w,7),ses(w,14)];is(A.gymHabit(),'')});
t('standing in a linked gym beats the habit',()=>{const{w,h}=three();A.ST.sessions=[ses(h,7),ses(h,14)];A.here(w);is(A.gymChoice(),{id:w,why:'here'})});
t('a choice by hand beats the place, for that workout only',()=>{
  const{w,h}=three();A.here(w);A.gymPick(h);is(A.gymChoice(),{id:h,why:'hand'});
  const d={};A.gymBegin(d);is(d.gym,h);is(A.gymChoice(),{id:w,why:'here'},'the next workout');
});
t('a choice by hand of yesterday is no longer today\'s choice',()=>{const{h}=three();A.ST.profile.gymCur={id:h,by:'hand',at:Date.now()-86400000};is(A.gymChoice(),{id:h,why:'last'})});
t('the gym changed in the middle of a workout is the workout\'s gym',()=>{const{w,h}=three();A.ST.draft={gym:w};A.gymPick(h);is([A.ST.draft.gym,A.gymChoice()],[h,{id:h,why:'draft'}])});
t('the workout keeps to its own gym\'s equipment while the phone is elsewhere',()=>{const{w,h}=three();A.gymMark(w,['hack'],true);A.ST.draft={gym:w};A.here(h);ok(A.exBlocked(ex('Hack Squat').id))});
t('the rotating and the thick handle are gone (Ivan, 22 Dec: «Оце треба видалити»); a gym that marked them keeps its other marks',()=>{
  fresh();A.gymMark('main',['rack'],true);A.gymState('main').lack.push('steelhandle','thickhandle');
  is(lacks(),['rack']);is(A.GYM_CATS.some(c=>c.items.some(i=>/steelhandle|thickhandle/.test(i))),false);
  A.gymMark('main',['rack'],false);is(lacks(),[]);
});
t('a deleted gym is never chosen',()=>{const{h}=three();A.ST.sessions=[ses(h,7),ses(h,14)];A.gymPick(h);A.gymDrop(h);is(A.gymChoice().id,'main')});

/* ---------- the 53 cable handles ---------- */
t('the cable handles are the 53 approved, each with its two pictures',()=>{
  const g=A.GYM_CATS.find(c=>c.id==='grips');
  is(g.subs.map(s=>s.items.length),[15,11,7,7,6,7]);
  is(g.items.filter(i=>['','-l'].some(x=>!fs.existsSync(path.join(ROOT,'..','img','eq','gym',i+x+'.webp')))),[]);
});
t('handles marked missing before the list grew stay missing, the neck harness too, and the new ones are there',()=>{
  const was=['latwide','latneutral','rowtriangle','neckharness','anklestrap'];
  fresh({lack:was.slice()});
  is(lacks().slice().sort(),was.slice().sort());
  ok(A.gymHasItem(A.gymState('main'),'magunder')&&A.gymHasItem(A.gymState('main'),'crunchharness'));
});
t('a gym whose cable machine was marked missing in the first run has none of the new handles, but keeps a neck harness',()=>{
  fresh({have:A.STATION_ALL.filter(i=>i!=='cable')});
  const g=A.gymState('main');
  is(['latwide','latfour','magunder','pulleygrips','footstrap','neckharness'].map(i=>A.gymHasItem(g,i)),[false,false,false,false,false,true]);
});

/* ---------- where it is: the phone only ---------- */
t('a place is kept apart from the state, removed in one go, and is not another owner\'s',()=>{
  fresh();const b=JSON.stringify(A.ST);
  A.gymSpotSet('main',{lat:59.9139,lon:10.7522});
  is(A.gymSpots(),{main:{lat:59.9139,lon:10.7522}});is(JSON.stringify(A.ST),b,'the state moved');
  A.gymSpotOwner('','acc1','');is(Object.keys(JSON.parse(mem['overhuman.gymplaces.v1'])),['acc1'],'signing in takes the phone\'s own along');
  A.gymSpotOwner('acc1','acc2','');is(Object.keys(JSON.parse(mem['overhuman.gymplaces.v1'])),['acc1'],'another account got them');
  A.gymSpotWipe();is(mem['overhuman.gymplaces.v1'],undefined);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
