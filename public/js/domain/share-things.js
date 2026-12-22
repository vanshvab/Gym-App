/* OVERHUMAN — what a workout weighed, said as something people know
   (Ivan, 15 Dec: how much you lifted, as a car or a horse; true enough that
   nobody can dispute it, but fun; and a ready object for every weight range).

   Plain arithmetic: a total held against the mass of one object. Every mass
   below is a published figure, and each has its row in docs/science/sources.md
   that says what is counted (an empty airliner, an average adult male, the
   whole statue). Where the source gives a range, the row says which end.

   Ivan, 22 Dec: «не малювати 5 ведмедів… намалювати лише одного… по одному,
   але якісно і з цікавинкою»: always ONE picture, and the count only in the
   words. So the best comparison is exactly one object; then two or three;
   then a part of something bigger; then a handful; and only when nothing is
   within five per cent, the nearest one, marked as rough (`thingTiers`).

   An object may have several scenes (SHARE_SCENES): a cow, or the same cow
   over the moon. The object, the scene and so the line are worked out from
   the workout's or the period's own name: it always tells the same, steps
   past what the one before told, and nothing is stored. The workout card and
   the recap (domain/recap-facts.js) both ask `thingPick`.

   Layer: domain. Numbers and ids; the words and drawings are the UI's.      */

/* The masses, kg. One constant per object so each carries its own source. */
const THING_CARROT=10.17;      // @source S288
const THING_POUCH=10.9;        // @source S289
const THING_EGG=.0567;         // @source S290
const THING_BARBELL=120;       // @source S77
const THING_PLATE=25;          // @source S78
const THING_LABRADOR=33;       // @source S79
const THING_FRIDGE=69;         // @source S291
const THING_WASHER=74;         // @source S292
const THING_GORILLA=180;       // @source S260
const THING_GRIZZLY=187;       // @source S80
const THING_LION=190;          // @source S261
const THING_MOTORBIKE=201;     // @source S293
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
const THING_CARAVAN=1429;      // @source S294
const THING_HIPPO=1546;        // @source S89
const THING_CAR=1540;          // @source S90
const THING_SHARK=2000;        // @source S265
const THING_VAN=2155;          // @source S295
const THING_RHINO=2300;        // @source S91
const THING_YACHT=3515;        // @source S296
const THING_ANCHOR=4000;       // @source S297
const THING_TRACTOR=4057;      // @source S298
const THING_FOODTRUCK=5670;    // @source S299
const THING_ELEPHANT=6000;     // @source S92
const THING_GROOMER=6030;      // @source S300
const THING_TREX=8200;         // @source S266
const THING_ORCA=10000;        // @source S267
const THING_ROLLER=11555;      // @source S301
const THING_HUBBLE=12200;      // @source S93
const THING_BUS=14000;         // @source S94
const THING_TRAM=17000;        // @source S302
const THING_FIRETRUCK=29257;   // @source S303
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
const THING_LONDONEYE=2100000; // @source S304
const THING_SATURNV=2800000;   // @source S104
const THING_EIFFEL=10100000;   // @source S105
const THING_PISA=14500000;     // @source S106
const THING_TITANIC=53150000;  // @source S107
const THING_CARRIER=101605000; // @source S108
const THING_PYRAMID=6000000000; // @source S305

/* id, mass, lightest first. */
const SHARE_THINGS=[
  ['egg',THING_EGG],['carrot',THING_CARROT],['pouch',THING_POUCH],['plate',THING_PLATE],
  ['labrador',THING_LABRADOR],['fridge',THING_FRIDGE],['washer',THING_WASHER],['barbell',THING_BARBELL],
  ['gorilla',THING_GORILLA],['grizzly',THING_GRIZZLY],['lion',THING_LION],['motorbike',THING_MOTORBIKE],
  ['moose',THING_MOOSE],['piano',THING_PIANO],['camel',THING_CAMEL],['polarbear',THING_POLARBEAR],
  ['cow',THING_COW],['helicopter',THING_HELICOPTER],['cessna',THING_CESSNA],['curiosity',THING_CURIOSITY],
  ['libertybell',THING_LIBERTYBELL],['horse',THING_HORSE],['giraffe',THING_GIRAFFE],['caravan',THING_CARAVAN],
  ['car',THING_CAR],['hippo',THING_HIPPO],['shark',THING_SHARK],['van',THING_VAN],['rhino',THING_RHINO],
  ['yacht',THING_YACHT],['anchor',THING_ANCHOR],['tractor',THING_TRACTOR],['foodtruck',THING_FOODTRUCK],
  ['elephant',THING_ELEPHANT],['groomer',THING_GROOMER],['trex',THING_TREX],['orca',THING_ORCA],
  ['roller',THING_ROLLER],['hubble',THING_HUBBLE],['bus',THING_BUS],['tram',THING_TRAM],
  ['firetruck',THING_FIRETRUCK],['humpback',THING_HUMPBACK],['b737',THING_B737],['locomotive',THING_LOCOMOTIVE],
  ['bluewhale',THING_BLUEWHALE],['b747',THING_B747],['liberty',THING_LIBERTY],['a380',THING_A380],
  ['iss',THING_ISS],['mriya',THING_MRIYA],['shuttle',THING_SHUTTLE],['londoneye',THING_LONDONEYE],
  ['saturnv',THING_SATURNV],['eiffel',THING_EIFFEL],['pisa',THING_PISA],['titanic',THING_TITANIC],
  ['carrier',THING_CARRIER],['pyramid',THING_PYRAMID]
].map(r=>({id:r[0],kg:r[1]}));
/* The scenes of an object: names of pictures in public/img/things/. One not listed has the one named after it. The
   plain picture, where there is one, comes first: the odd ones are told three times as often. */
const SHARE_SCENES={egg:['hen'],carrot:['rabbit'],pouch:['pelican'],fridge:['raccoonfridge'],washer:['kangaroo'],
  grizzly:['grizzly','grizzlylog','grizzlybag'],lion:['lion','liondips','lionpadel'],motorbike:['tortoise'],
  piano:['piano','catpiano'],polarbear:['polarbear','igloo'],cow:['cow','cowmoon'],
  helicopter:['helicopter','gorillaheli','raccoonheli'],cessna:['cessna','geese'],curiosity:['curiosity','raccoonrover'],
  libertybell:['libertybell','ram'],horse:['horse','trojan'],giraffe:['giraffe','giraffecrane','giraffebike'],
  caravan:['snail'],car:['car','rhinocar','panda'],hippo:['hippo','hippopool'],van:['frog'],yacht:['walrus'],
  anchor:['crab'],tractor:['mole'],foodtruck:['gulls'],elephant:['elephant','elephantpress','elephantrun'],
  groomer:['penguins'],trex:['trex','trexplank','trextennis'],roller:['squirrel'],hubble:['hubble','octopus'],
  bus:['bus','flamingo'],tram:['ostrich'],firetruck:['snake'],b737:['b737','croc'],a380:['a380','huskies'],
  iss:['iss','sloth'],londoneye:['hamster'],saturnv:['ants'],titanic:['titanic','mice'],carrier:['carrier','whales'],
  pyramid:['pyramid']};
/* How often an odd scene is told against the plain one. @source S109 */
const SHARE_ODD=3;
/* A comparison is true when it is within five per cent; two or three are said before a part of something bigger, up to
   twelve after it, twenty of the two heaviest ships. Rough, and marked so, up to an eighth
   away; up to a quarter only when one recap has told everything nearer. @source S109 */
const THING_OFF=.05, THING_FEW=3, THING_MANY=12, THING_SHIPS=20, THING_ROUGH=.125, THING_LAST=.25;
/* Parts are taken of things as big as a whale and up; a fifth and a tenth only of the pyramid. @source S109 */
const THING_PARTS=[['half',1/2],['third',1/3],['quarter',1/4],['twothirds',2/3],['threequarters',3/4]], THING_BITS=[['fifth',1/5],['tenth',1/10]];
/* Eggs are said by the hundred, to the nearest ten, and only for a small total. @source S109 */
const THING_EGGS=10, THING_EGGS_KG=120;
/* Sentences that lead into the fact: the card varies among them. */
const SHARE_LEADS=3;   // @source S109

/* A scene is told only when its picture is in the app (data/body-things-art.js, written by scripts/things-import.js):
   neither the card nor the recap ever draws a gap. */
function shareHasArt(scene){
  return typeof THINGS_ART==='object'&&!!THINGS_ART&&!!THINGS_ART[scene];
}
const thingScenes=id=>(SHARE_SCENES[id]||[id]).filter(shareHasArt);
/* Every way to say a total, the best kind first: [{id, kg, how:'one'|'many'|'part', n, part, off}]. `whole` leaves out
   the parts and the eggs, for a line that is a count and nothing else. */
function thingTiers(kg,whole){
  const all=SHARE_THINGS.filter(x=>thingScenes(x.id).length), most=x=>x.kg>=THING_TITANIC&&x.kg<THING_PYRAMID?THING_SHIPS:THING_MANY;
  const at=(x,n,how,part)=>({id:x.id,kg:x.kg,how,n,part:part||null,off:Math.abs(n*x.kg-kg)/kg});
  const count=all.filter(x=>x.id!=='egg').map(x=>{const n=Math.max(1,Math.round(kg/x.kg));return at(x,n,n===1?'one':'many')}).filter(x=>x.n<=most(x));
  const eggs=whole||kg>THING_EGGS_KG?[]:all.filter(x=>x.id==='egg').map(x=>at(x,Math.round(kg/x.kg/THING_EGGS)*THING_EGGS,'many')).filter(x=>x.n>0);
  const parts=whole?[]:[].concat(...all.filter(x=>x.kg>=THING_HUMPBACK).map(x=>THING_PARTS.concat(x.id==='pyramid'?THING_BITS:[]).map(p=>at(x,p[1],'part',p[0]))));
  const near=l=>l.filter(x=>x.off<=THING_OFF), rough=(l,m)=>l.filter(x=>x.off<=m).sort((a,b)=>a.off-b.off).slice(0,3);
  return[near(count.filter(x=>x.n===1)),near(count.filter(x=>x.n>1&&x.n<=THING_FEW)).concat(near(eggs)),near(parts),
    near(count.filter(x=>x.n>THING_FEW)),rough(count.filter(x=>x.n<=THING_FEW).concat(parts),THING_ROUGH),rough(count,THING_ROUGH),rough(count.concat(parts),THING_LAST)];
}
/* A small stable number from an id: the same workout, the same fact. */
function shareHash(s){
  let h=2166136261;
  s=String(s==null?'':s);
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0;
}
/* The scene of an object: the odd ones more often than the plain. */
function thingScene(id,seed){
  const l=[].concat(...thingScenes(id).map(s=>s===id?[s]:Array(SHARE_ODD).fill(s)));
  return l[shareHash('scene:'+id+':'+seed)%l.length];
}
/* One comparison for a total: {id, scene, each, how, n, part, rough, exact, total}, picked by the seed among the best
   kind there is, past the objects in `avoid`. null when nothing is near (under ten kilograms). */
function thingPick(total,seed,avoid,whole){
  const kg=+total||0, no=avoid||[];
  if(!(kg>0))return null;
  for(const tier of thingTiers(kg,whole)){
    const f=tier.filter(x=>no.indexOf(x.id)<0);
    if(!f.length)continue;
    const x=f[shareHash(seed)%f.length];
    return{id:x.id,scene:thingScene(x.id,seed),each:x.kg,how:x.how,n:x.n,part:x.part,rough:x.off>THING_OFF,exact:x.off<1e-9,total:Math.round(kg)};
  }
  return null;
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
  const before=prev?thingPick(sessionStats(prev).vol,prev.id):null;
  const day=thingPick(vol,sess.id,before?[before.id]:[]);
  if(!day)return null;
  const y=String(sess.date||'').slice(0,4);
  let year=vol;
  (ST.sessions||[]).forEach(s=>{if(s&&s.id!==sess.id&&s.date&&s.date.slice(0,4)===y&&s.date<=sess.date)year+=sessionStats(s).vol});
  const yr=year>vol?thingPick(year,'y'+sess.id,[day.id],true):null;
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
    hero.est=B.est?Math.round(B.est.kg):null;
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
