/* OVERHUMAN — my gyms: which gyms a person has and what each of them lacks (docs/team/specs/my-gyms.md).
   Layer rule: domain/, never touches the DOM. The screens are ui/screen-gyms.js.

   Ivan, 22 Dec: «Ти обираєш, що там НЕМА, це легше», and of gym types: «не давай типу залу, просто давай один зал. І
   вибірка, що є, що нема». So every gym has the same full list below, everything on it is there, and the person marks what
   is missing. Only the household things (the last category) start absent: they are not gym equipment and are not counted.

   Where it is kept. The gym everybody already has is 'main', and its equipment stays where it was, ST.profile.gym — so
   nobody's answers move, and a phone with an older version keeps reading them. ST.profile.gyms holds the rest: for 'main'
   only its name, description and picture, for every other gym the whole record. Each is stamped `at` and merged whole by id
   (SYNC_DECISIONS); a deleted gym is `off:true`, a value, never a missing record.

   Reading creates nothing (CLAUDE.md, state). gymEdit() in avoid.js attaches what is about to be changed. */

/* The list, in the order it is drawn: a category is [id, items] or [id, null, [[subheading, items], …]]. Names are
   strings/gyms.js (gyms.c_<id>, gyms.s_<id>, gyms.i_<item>, or the station's own name); a picture is img/eq/gym/<item>.
   To add a thing: its id here, its name there, its two pictures. A new thing is there in every gym until marked. */
const GYM_CATS=[
  ['hand',['dumbbell','kettlebell']],
  ['bars',['barbell','ezbar','trapbar','ssb','fixedbar','plate','landmine']],
  ['racks',['rack','benchpress','bench','incline','decline','preacher','hyper','ghd','revhyper','nordic']],
  ['legs',['legpress','hack','legext','legcurl','calfstand','calfseat','abductor','hipthrust','glutekick','beltsquat','pendulum','squatmach']],
  ['upper',['chestpress','pecdeck','rowmach','pullmach','shouldermach','lateralmach','armmach','assist','pullover','abmach','neckmach']],
  ['cable',['latpull','lowrow','cable','crossover','smith']],
  ['grips',null,[
    ['lat',['latwide','latfour','latstraight','latmid','latfat','latneutral','latmulti','latladder','latslide','latswivel',
      'latspreader','magxwide','magwide','magneutral','magmedium']],
    ['row',['rowtriangle','rowknurl','rowplate','rowfat','magnarrow','magunder','rowdouble','rowbow','rowwide','rowmedium',
      'rowpair']],
    ['biceps',['shortbar','shortrubber','fatbar','ezcable','ezrubber','curlmulti','dualbar']],
    ['triceps',['triceprope','longrope','vbar','vwide','pressbar','tricepstrap','pulleygrips']],
    ['one',['singlehandle','straphandle','handlepair','stirruphandle','onerope','ballgrips']],
    ['core',['crunchharness','corebar','hipbelt','neckharness','wristcuffs','anklestrap','footstrap']]]],
  ['hang',['pullbar','doorbar','dipbars','rings','trx','parallettes','push']],
  ['bands',['bands','minibands']],
  ['cardio',['treadmill','bikeerg','elliptical','rower','stairs','airbike','skierg','jumprope']],
  ['other',['mat','box','step','ball','medball','battleropes','sled','abwheel','sliders','stick','foamroller','grip','wristroller','dipbelt','vest']],
  ['home',['chair','table','sofa','wall','doorway','stairs2','towel','backpack','bottles']]
].map(c=>({id:c[0],items:c[1]||[].concat.apply([],c[2].map(s=>s[1])),subs:c[2]?c[2].map(s=>({id:s[0],items:s[1]})):null}));
const gymCat=id=>GYM_CATS.find(c=>c.id===id);
const GYM_HOME=gymCat('home').items;
const GYM_GEAR=[].concat.apply([],GYM_CATS.filter(c=>c.id!=='home').map(c=>c.items));

/* Things that used to be one station (domain/stations.js) and are marked apart now. Somebody who had said the station is
   not there has none of its parts, until they mark them one by one. */
const GYM_PART={plate:'barbell',minibands:'bands',jumprope:'medball',battleropes:'medball',sliders:'ball',step:'box',wristroller:'grip'};
gymCat('grips').items.forEach(function(i){if(i!=='neckharness')GYM_PART[i]='cable'});   // a neck harness takes plates too
/* Named anew (strings/gyms.js, gyms.item.*): the household things, the parts above, and stations whose own name says two
   things at once. The rest keep the station's name. */
const GYM_RENAMED=new Set(['plate','box','step','ball','sliders','medball','battleropes','jumprope','grip','wristroller','bands','minibands']);
/* The equipment classes (EQ_CLASSES, avoid.js) and the things of each. A class switched off in «Зал і стан» takes all
   of them away; its own weight has nothing to take. */
const GYM_CLASS={barbell:['barbell','ezbar','trapbar','ssb','fixedbar'],dumbbell:['dumbbell'],kettlebell:['kettlebell'],plate:['plate'],
  machine:gymCat('legs').items.concat(gymCat('upper').items),cable:['latpull','lowrow','cable','crossover'],smith:['smith'],band:['bands','minibands']};

/* What a gym's record says is missing, the classes aside: `lack` once the person has marked anything here; before that,
   what follows from the older answer `have` (the first run's list of stations); nothing when neither was asked. */
function gymLackRaw(g){
  if(Array.isArray(g.lack))return g.lack;
  if(!Array.isArray(g.have))return[];
  const h=g.have;
  return GYM_GEAR.filter(i=>GYM_PART[i]?h.indexOf(GYM_PART[i])<0:STATION_ALL.indexOf(i)>=0&&h.indexOf(i)<0);
}
/* Every thing this gym does not have, in the order of the list; the household things never count. */
function gymMissing(g){
  const l=gymLackRaw(g), off=Object.keys(GYM_CLASS).filter(k=>g.eq[k]===false);
  return GYM_GEAR.filter(i=>l.indexOf(i)>=0||off.some(k=>GYM_CLASS[k].indexOf(i)>=0));
}
const gymHasItem=(g,i,miss)=>GYM_HOME.indexOf(i)>=0?(g.own||[]).indexOf(i)>=0:(miss||gymMissing(g)).indexOf(i)<0;

/* Marks things missing (gone) or present. Whatever class of theirs was off is written out thing by thing, so the
   others of that class stay missing. `have` follows for a phone on the version before this one. */
function gymMark(id,items,gone){
  const g=gymEdit(id), was=gymMissing(gymState(id)), home=items.filter(i=>GYM_HOME.indexOf(i)>=0), gear=items.filter(i=>GYM_HOME.indexOf(i)<0);
  if(home.length)g.own=GYM_HOME.filter(i=>home.indexOf(i)>=0?!gone:(g.own||[]).indexOf(i)>=0);
  if(gear.length){
    const cls=Object.keys(GYM_CLASS).filter(k=>g.eq[k]===false&&GYM_CLASS[k].some(i=>gear.indexOf(i)>=0));
    const raw=gymLackRaw(g), apart=i=>cls.some(k=>GYM_CLASS[k].indexOf(i)>=0);
    g.lack=GYM_GEAR.filter(i=>gear.indexOf(i)>=0?gone:apart(i)?was.indexOf(i)>=0:raw.indexOf(i)>=0);
    cls.forEach(k=>{g.eq[k]=true});
    g.have=STATION_ALL.filter(i=>g.lack.indexOf(i)<0);
  }
  save();
}
/* The first run writes its own list of stations (screen-onboard-new.js): the marks follow it. */
function gymFromHave(g){g.lack=null;g.lack=gymLackRaw(g)}

/* ---------- what a movement cannot be done without ----------
   stationNeed() names stations; here the parts are told apart, and what a home has stands in where it really does:
   a chair or a sofa for a bench under one's own weight, a chair or stairs for a step-up, a backpack for a belt or a vest. */
const GYM_NEED=[[/Battle Ropes/,'battleropes'],[/Jump Rope/,'jumprope'],[/Wrist Roller/,'wristroller'],[/Neck Harness/,'neckharness']];
const GYM_NEED_CABLE=[[/^Rope |Rope Pushdown/,'triceprope'],[/^V Bar /,'vbar'],[/^Cable Hip (Ab|Ad)duction|Glute Kickback|^Cable Leg Curl/,'anklestrap']];
const GYM_ALT=[['bench',['chair','sofa'],e=>e.eq==='bodyweight'],['box',['chair','stairs2'],e=>/Step Up/.test(e.name)],
  ['dipbelt',['backpack'],()=>true],['vest',['backpack'],()=>true]];
let GYM_LEFT=null;                   // the stations left of the last list asked about: exBlocked() asks for the whole catalogue in a row
function gymStationsLeft(g){
  const l=gymLackRaw(g), k=l.join();
  if(!GYM_LEFT||GYM_LEFT.k!==k)GYM_LEFT={k:k,l:l,h:STATION_ALL.filter(i=>l.indexOf(i)<0)};
  return GYM_LEFT;
}
/* The things a movement needs that are not in this gym, [] when it can be done. */
function gymNeedMiss(e,g){
  if(!Array.isArray(g.lack)&&!Array.isArray(g.have))return[];
  const s=gymStationsLeft(g), own=g.own||[], out=[], part=GYM_NEED.concat(e.eq==='cable'?GYM_NEED_CABLE:[]).filter(x=>x[0].test(e.name)).map(x=>x[1]);
  if(e.eq==='plate')part.push('plate');
  const by=part.map(i=>GYM_PART[i]);
  stationsMissing(e,s.h).forEach(function(i){
    if(by.indexOf(i)>=0&&i!=='cable')return;                       // the part is asked for itself, below
    if(GYM_ALT.some(a=>a[0]===i&&a[2](e)&&a[1].some(x=>own.indexOf(x)>=0)))return;
    out.push(i);
  });
  part.forEach(function(i){if(s.l.indexOf(i)>=0&&out.indexOf(i)<0)out.push(i)});
  return out;
}

/* ---------- the list of gyms ---------- */
/* The pictures offered (Ivan, 22 Dec: «запропонованого мають бути саме заглушки, в нашому стилі, але не фото»; he chose these 21
   by number). A new gym takes the next one, so two gyms look different before anyone picks. */
const GYM_PICS=['gym','armchair','hotelgym','locker','rack','changing','machines','cardio','street','functional','boxing','cycle','pool','boulder','yoga','school','suitcase','toolbox','balcony','desk','beach'];
/* The photos offered before them («їх всі треба видалити»): a gym that kept one shows the nearest scene. */
const GYM_PIC_WAS={'eu-iron':'rack','eu-club':'gym','eu-power':'rack','eu-cardio':'cardio','eu-boxing':'boxing','eu-gymn':'street','eu-tramp':'school','eu-flat':'armchair','eu-garage':'toolbox',
  big:'gym',sky:'machines',basement:'rack',cross:'functional',office:'desk',hotel:'hotelgym',home:'armchair',garage:'toolbox'};
/* The picture before anyone chose one, for the gym the first run described. */
const GYM_PIC_OF={small:'locker',garage:'toolbox',home:'armchair',street:'street'};
const gymMap=()=>(ST.profile&&ST.profile.gyms)||{};
/* The gyms, 'main' first and the others as they were added. There is always one: two phones that each deleted the other's
   last gym still leave main. */
function gymIds(){
  const m=gymMap(), o=Object.keys(m).filter(k=>k!=='main'&&!m[k].off).sort((a,b)=>(m[a].made||0)-(m[b].made||0)||(a<b?-1:1));
  return m.main&&m.main.off&&o.length?o:['main'].concat(o);
}
/* One gym as a screen draws it. */
function gymFace(id){
  const r=gymMap()[id]||{}, place=id==='main'&&ST.profile&&ST.profile.gym&&ST.profile.gym.place, pic=GYM_PIC_WAS[r.pic]||r.pic;
  return{id:id,name:r.name||'',desc:r.desc||'',own:r.pic==='own',has:!!r.has,pic:GYM_PICS.indexOf(pic)>=0?pic:GYM_PIC_OF[place]||GYM_PICS[0]};
}
/* Name, description, picture: what is written on the gym itself. */
function gymSet(id,o){
  const p=ST.profile; if(!p.gyms)p.gyms={};
  p.gyms[id]=Object.assign({id:id,made:id==='main'?0:Date.now()},p.gyms[id]||{},o,{at:stampAt()});
  GYM_NOWC=null;
  save();
}
function gymAdd(name,desc){
  const id=uid();
  gymSet(id,{name:name,desc:desc||'',pic:GYM_PICS[gymIds().length%GYM_PICS.length],off:false,eq:{},no:[],lack:[],own:[],have:null});
  return id;
}
/* Deleted for good on every device; its workouts are untouched. The only gym cannot go. */
function gymDrop(id){
  if(gymIds().length<2||gymIds().indexOf(id)<0)return false;
  gymSet(id,{off:true});
  const c=ST.profile.gymCur;
  if(c&&c.id===id){ST.profile.gymCur={id:gymIds()[0],by:'',at:stampAt()};save()}
  return true;
}

/* ---------- the gym now ----------
   Never a question before a workout (Ivan, 22 Dec: «Це не повинен запитуватися кожен раз. Це дуже важливо… вона
   запам'ятовує, в якому залі ти займаєшся дуже часто… Але ти можеш обрати швидко інший»). The workout's own while it runs.
   Before it, in this order: what the person picked by hand today; the linked gym they are standing in (GYM_HERE, set by
   the start card); the gym of their habit at this weekday and hour; the last one. */
let GYM_HERE='';                     // the linked gym the phone was last seen in: memory only, never stored
/* A habit is read from the last eight weeks: older ones may be another job or another town. @source S256 */
const GYM_HABIT_DAYS=56;
/* "At this time": started within two hours of now, round midnight too. @source S256 */
const GYM_HABIT_HOURS=2;
/* Once is not a habit. @source S256 */
const GYM_HABIT_MIN=2;
/* The gym of the workouts on this weekday or at this hour, or ''. Each such workout gives its gym a point for the
   weekday and a point for the hour. No single first: no habit, and the last gym stands. */
function gymHabit(now){
  const at=now||Date.now(), d=new Date(at), from=addDays(iso(d),-GYM_HABIT_DAYS), ids=gymIds(), L={};
  if(ids.length<2)return'';
  const hour=x=>x.getHours()+x.getMinutes()/60, h=hour(d);
  (ST.sessions||[]).forEach(function(s){
    if(!s.gym||ids.indexOf(s.gym)<0||s.date<from||!(s.started>0))return;
    const x=new Date(s.started), gap=Math.abs(hour(x)-h);
    const p=(x.getDay()===d.getDay()?1:0)+(Math.min(gap,24-gap)<=GYM_HABIT_HOURS?1:0);
    if(p){const g=L[s.gym]||(L[s.gym]={n:0,p:0});g.n++;g.p+=p}
  });
  const T=Object.keys(L).filter(k=>L[k].n>=GYM_HABIT_MIN).sort((a,b)=>L[b].p-L[a].p);
  return T.length&&(T.length<2||L[T[0]].p>L[T[1]].p)?T[0]:'';
}
function gymHand(){const c=ST.profile&&ST.profile.gymCur;return c&&c.by==='hand'&&iso(new Date(c.at))===today()?c.id:''}
/* {id, why}: why is 'draft', 'hand', 'here', 'habit' or 'last'. */
function gymChoice(){
  const ids=gymIds(), live=i=>!!i&&ids.indexOf(i)>=0, d=ST.draft&&ST.draft.gym, c=ST.profile&&ST.profile.gymCur;
  if(live(d))return{id:d,why:'draft'};
  if(ids.length<2)return{id:ids[0],why:'last'};
  if(live(gymHand()))return{id:gymHand(),why:'hand'};
  if(live(GYM_HERE))return{id:GYM_HERE,why:'here'};
  const h=gymHabit();
  return h?{id:h,why:'habit'}:{id:live(c&&c.id)?c.id:ids[0],why:'last'};
}
/* exBlocked() asks for the gym once per movement of the catalogue: the answer is kept while nothing it reads
   from has changed (gymSet() clears it, the records change in place). */
let GYM_NOWC=null;
function gymNow(){
  const p=ST.profile||{}, S=ST.sessions||[], k=[p.gyms,p.gymCur,GYM_HERE,ST.draft&&ST.draft.gym,S,S.length,Math.floor(Date.now()/60000)];
  if(!GYM_NOWC||GYM_NOWC.k.some((x,i)=>x!==k[i]))GYM_NOWC={k:k,id:gymChoice().id};
  return GYM_NOWC.id;
}
function gymPick(id){ST.profile.gymCur={id:id,by:'hand',at:stampAt()};if(ST.draft)ST.draft.gym=id;save()}
/* A workout begins: it is in this gym until it ends, the finished workout keeps it (the habit reads it back), and a
   hand's pick was for this one, not for the next. The caller saves. */
function gymBegin(d){
  const id=gymNow(), c=ST.profile.gymCur;
  d.gym=id;
  if((c&&c.by)||(c?c.id:gymIds()[0])!==id)ST.profile.gymCur={id:id,by:'',at:stampAt()};
  return d;
}
