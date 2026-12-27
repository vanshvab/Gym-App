/* OVERHUMAN — what a workout weighed, said as something people know
   (Ivan, 15 Dec: how much you lifted, as a car or a horse; true enough that
   nobody can dispute it, but fun; and a ready object for every weight range).

   The card's sentence is plain arithmetic: the session's tonnage divided by
   the mass of one object. Every mass below is a published figure, and each
   has its row in docs/science/sources.md that says what is counted (an empty
   airliner, an average adult male, the whole statue). Where the source gives
   a range, the row says which end and the card says "≈".

   Coverage, not novelty: from 100 kg to 50,000 t every total has at least
   three objects that fit 1 to 20 times (test/share-things.test.js walks the
   scale). The pick among them is decided by the workout's id, so the same
   workout always tells the same fact, and it steps past the object the
   previous workout told when there is another — worked out again from the
   history each time, so nothing new is stored.

   Layer: domain. Numbers and ids; the words and drawings are the UI's.      */

/* The masses, kg. One constant per object so each carries its own source. */
const THING_BARBELL=20;        // @source S77
const THING_PLATE=25;          // @source S78
const THING_LABRADOR=33;       // @source S79
const THING_GORILLA=180;       // @source S260
const THING_GRIZZLY=187;       // @source S80
const THING_LION=190;          // @source S261
const THING_MOOSE=480;         // @source S262
const THING_PIANO=483;         // @source S81
const THING_CAMEL=500;         // @source S263
const THING_POLARBEAR=500;     // @source S82
const THING_COW=680;           // @source S83
const THING_HELICOPTER=683;    // @source S84
const THING_CESSNA=762;        // @source S85
const THING_CURIOSITY=899;     // @source S86
const THING_LIBERTYBELL=940;   // @source S87
const THING_HORSE=950;         // @source S88
const THING_GIRAFFE=1192;      // @source S264
const THING_HIPPO=1546;        // @source S89
const THING_CAR=1540;          // @source S90
const THING_SHARK=2000;        // @source S265
const THING_RHINO=2300;        // @source S91
const THING_ELEPHANT=6000;     // @source S92
const THING_TREX=8200;         // @source S266
const THING_ORCA=10000;        // @source S267
const THING_HUBBLE=12200;      // @source S93
const THING_BUS=14000;         // @source S94
const THING_HUMPBACK=36000;    // @source S95
const THING_B737=41000;        // @source S96
const THING_LOCOMOTIVE=85000;  // @source S97
const THING_BLUEWHALE=150000;  // @source S98
const THING_B747=223850;       // @source S99
const THING_LIBERTY=254000;    // @source S100
const THING_A380=277000;       // @source S101
const THING_ISS=420000;        // @source S102
const THING_MRIYA=640000;      // @source S103
const THING_SHUTTLE=2041166;   // @source S110
const THING_SATURNV=2800000;   // @source S104
const THING_EIFFEL=10100000;   // @source S105
const THING_PISA=14500000;     // @source S106
const THING_TITANIC=53150000;  // @source S107
const THING_CARRIER=101605000; // @source S108

/* id, mass, family (the family picks the sentence the card leads with). */
const SHARE_THINGS=[
  ['barbell',THING_BARBELL,'gym'],['plate',THING_PLATE,'gym'],
  ['labrador',THING_LABRADOR,'animal'],['gorilla',THING_GORILLA,'animal'],
  ['grizzly',THING_GRIZZLY,'animal'],['lion',THING_LION,'animal'],
  ['moose',THING_MOOSE,'animal'],['piano',THING_PIANO,'thing'],
  ['camel',THING_CAMEL,'animal'],['polarbear',THING_POLARBEAR,'animal'],
  ['cow',THING_COW,'animal'],['helicopter',THING_HELICOPTER,'machine'],
  ['cessna',THING_CESSNA,'machine'],['curiosity',THING_CURIOSITY,'space'],
  ['libertybell',THING_LIBERTYBELL,'thing'],['horse',THING_HORSE,'animal'],
  ['giraffe',THING_GIRAFFE,'animal'],['hippo',THING_HIPPO,'animal'],
  ['car',THING_CAR,'machine'],['shark',THING_SHARK,'animal'],
  ['rhino',THING_RHINO,'animal'],['elephant',THING_ELEPHANT,'animal'],
  ['trex',THING_TREX,'animal'],['orca',THING_ORCA,'animal'],
  ['hubble',THING_HUBBLE,'space'],['bus',THING_BUS,'machine'],
  ['humpback',THING_HUMPBACK,'animal'],['b737',THING_B737,'machine'],
  ['locomotive',THING_LOCOMOTIVE,'machine'],['bluewhale',THING_BLUEWHALE,'animal'],
  ['b747',THING_B747,'machine'],['liberty',THING_LIBERTY,'place'],
  ['a380',THING_A380,'machine'],['iss',THING_ISS,'space'],
  ['mriya',THING_MRIYA,'machine'],['shuttle',THING_SHUTTLE,'space'],
  ['saturnv',THING_SATURNV,'space'],['eiffel',THING_EIFFEL,'place'],
  ['pisa',THING_PISA,'place'],['titanic',THING_TITANIC,'machine'],
  ['carrier',THING_CARRIER,'machine']
].map(r=>({id:r[0],kg:r[1],fam:r[2]}));
/* A count reads as a picture up to twenty: past that it is a crowd, below one
   it is a fraction nobody pictures. An app convention, not a finding.
   @source S109 */
const SHARE_FIT_MAX=20;
/* Sentences that lead into the fact: the card varies among them. */
const SHARE_LEADS=3;   // @source S109

/* The objects a total fits, lightest first: {id, kg, fam, n}. */
/* An object is offered only when its picture is in the app
   (data/body-things-art.js, written by scripts/things-import.js): the card
   never draws a gap. `all` asks about the whole list, pictures or not — what
   the card will be able to say once every picture is there. */
function shareHasArt(id){
  return typeof THINGS_ART==='object'&&!!THINGS_ART&&!!THINGS_ART[id];
}
function shareFits(total,all){
  const t=+total||0;
  if(!(t>0))return[];
  return SHARE_THINGS.filter(x=>all||shareHasArt(x.id))
    .map(x=>Object.assign({n:t/x.kg},x)).filter(x=>x.n>=1&&x.n<=SHARE_FIT_MAX);
}
/* A count as the card says it: halves below ten (2.5 elephants), whole
   numbers from ten up. `exact` when the rounding changed nothing. */
function shareCount(n){
  const v=n<10?Math.round(n*2)/2:Math.round(n);
  return{v:Math.max(1,v),exact:Math.abs(v-n)<1e-9};
}
/* A small stable number from an id: the same workout, the same fact. */
function shareHash(s){
  let h=2166136261;
  s=String(s==null?'':s);
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0;
}
/* One object for a total: picked by the seed among those that fit, stepping
   past `avoid` when another fits. null when nothing fits (under 20 kg). */
function sharePick(total,seed,avoid){
  const f=shareFits(total);
  if(!f.length)return null;
  let i=shareHash(seed)%f.length;
  if(avoid&&f.length>1&&f[i].id===avoid)i=(i+1)%f.length;
  const x=f[i], c=shareCount(x.n);
  return{id:x.id,kg:x.kg,fam:x.fam,n:x.n,shown:c.v,exact:c.exact,total:Math.round(+total)};
}
/* The finished workout before this one (by date, then by id), from a sorted
   copy: a read never reorders the state it draws. */
function sharePrevSession(sess){
  const all=(ST.sessions||[]).filter(s=>s&&s.id!==sess.id&&s.date&&
    (s.date<sess.date||(s.date===sess.date&&String(s.id)<String(sess.id))));
  if(!all.length)return null;
  return all.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(String(a.id)<String(b.id)?1:-1))[0];
}
/* The fact for one workout, and one for its year so far. Recomputing the
   previous workout's pick (without its own previous) is what keeps two in a
   row from telling the same object, with nothing kept in the state. */
function shareFact(sess){
  if(!sess)return null;
  const vol=sessionStats(sess).vol, prev=sharePrevSession(sess);
  const before=prev?sharePick(sessionStats(prev).vol,prev.id,null):null;
  const day=sharePick(vol,sess.id,before&&before.id);
  const y=String(sess.date||'').slice(0,4);
  let year=vol;
  (ST.sessions||[]).forEach(s=>{if(s&&s.id!==sess.id&&s.date&&s.date.slice(0,4)===y&&s.date<=sess.date)year+=sessionStats(s).vol});
  const yr=year>vol?sharePick(year,'y'+sess.id,day&&day.id):null;
  /* Ivan, 27 Dec: a shared workout always says something interesting. A day
     with too little on the bar for any object (bodyweight, a light session)
     still has the year's total; day is then null and only the year is told. */
  if(!day&&!yr)return null;
  return{day:day,year:yr,yearKg:Math.round(year),lead:shareHash('l'+sess.id)%SHARE_LEADS};
}
/* What the photo card and the record card say about a workout: the numbers,
   the new real bests (an estimate is never a record), and for the record card
   the heaviest of them with what it beat, the estimate beside it and the line
   of that lift's top sets. */
function shareWorkout(sess,minutes){
  if(!sess)return null;
  const st=sessionStats(sess), bests=[], seen={};
  (sess.entries||[]).forEach(en=>{
    if(!en||seen[en.exId])return; seen[en.exId]=1;
    const nb=liftNewBests(en.exId,sess), top=nb.find(x=>x.kind==='top');
    const one=top||nb.sort((a,b)=>b.w-a.w)[0];
    if(one)bests.push({exId:en.exId,w:one.w,reps:one.kind==='top'?one.reps:one.n,top:!!top});
  });
  let hero=null;
  bests.filter(b=>b.top).forEach(b=>{
    const was=liftBests(b.exId,sess.date,{skip:sess.id}).real;
    if(!was)return;
    const gain=b.w-was.w;
    if(!hero||gain/Math.max(1,was.w)>hero.gain/Math.max(1,hero.was.w))hero={exId:b.exId,w:b.w,reps:b.reps,was:was,gain:gain};
  });
  if(hero){
    const B=liftBests(hero.exId,sess.date,{add:[sess],skip:sess.id});
    /* The estimate is drawn for outside weight only (Ivan, 25 Dec: «Особисті дані по дефолту закриті у всіх»). */
    hero.est=B.est&&!exBwf(hero.exId)?Math.round(B.est.kg):null;
    const line=[];
    (ST.sessions||[]).filter(s=>s&&s.id!==sess.id&&s.date&&s.date<=sess.date).concat([sess]).forEach(s=>{
      let w=0;(s.entries||[]).forEach(en=>{if(en&&en.exId===hero.exId)(en.sets||[]).forEach(x=>{if(isWork(x)&&x.reps>0&&(x.w||0)>w)w=x.w||0})});
      if(w>0)line.push({date:s.date,w:w});
    });
    line.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
    hero.line=line.slice(-12);
  }
  const min=minutes>0?minutes:(sess.durationMin>0?sess.durationMin:0);
  return{date:sess.date,title:sess.dayName||'',place:(sess.fin&&sess.fin.place)||sess.place||'',
    min:min,vol:st.vol,sets:st.sets,perMin:min>0?Math.round(st.vol/min):null,
    bests:bests,hero:hero};
}
