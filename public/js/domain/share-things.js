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
const THING_FRIDGE=69;         // @source S430
const THING_WASHER=74;         // @source S431
const THING_KOMODO=80;         // @source S731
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
const THING_CARAVAN=1429;      // @source S433
const THING_HIPPO=1546;        // @source S89
const THING_CAR=1540;          // @source S90
const THING_SHARK=2000;        // @source S265
const THING_VAN=2155;          // @source S434
const THING_RHINO=2300;        // @source S91
const THING_YACHT=3515;        // @source S435
const THING_ANCHOR=4000;       // @source S436
const THING_TRACTOR=4057;      // @source S437
const THING_FOODTRUCK=5670;    // @source S438
const THING_ELEPHANT=6000;     // @source S92
const THING_GROOMER=6030;      // @source S439
const THING_TREX=8200;         // @source S266
const THING_ORCA=10000;        // @source S267
const THING_ROLLER=11555;      // @source S440
const THING_HUBBLE=12200;      // @source S93
const THING_BUS=14000;         // @source S94
const THING_TRAM=17000;        // @source S441
const THING_STONEHENGE=20000;  // @source S742
const THING_EXCAVATOR=21300;   // @source S743
const THING_FIRETRUCK=29257;   // @source S442
const THING_LORRY=40000;       // @source S744
const THING_HUMPBACK=36000;    // @source S95
const THING_B737=41000;        // @source S96
const THING_LOCOMOTIVE=85000;  // @source S97
const THING_BLUEWHALE=150000;  // @source S98
const THING_B747=223850;       // @source S99
const THING_LIBERTY=254000;    // @source S100
const THING_A380=277000;       // @source S101
const THING_ISS=420000;        // @source S102
const THING_MRIYA=640000;      // @source S103
const THING_VASA=1210000;      // @source S732
const THING_SHUTTLE=2041166;   // @source S110
const THING_LONDONEYE=2100000; // @source S443
const THING_SATURNV=2800000;   // @source S104
const THING_EIFFEL=10100000;   // @source S105
const THING_PISA=14500000;     // @source S106
const THING_TITANIC=53150000;  // @source S107
const THING_CARRIER=101605000; // @source S108

/* id, mass, family (the family picks the sentence the card leads with). */
const SHARE_THINGS=[
  ['barbell',THING_BARBELL,'gym'],['plate',THING_PLATE,'gym'],
  ['labrador',THING_LABRADOR,'animal'],['fridge',THING_FRIDGE,'thing'],
  ['washer',THING_WASHER,'thing'],['komodo',THING_KOMODO,'animal'],['gorilla',THING_GORILLA,'animal'],
  ['grizzly',THING_GRIZZLY,'animal'],['lion',THING_LION,'animal'],
  ['moose',THING_MOOSE,'animal'],['piano',THING_PIANO,'thing'],
  ['camel',THING_CAMEL,'animal'],['polarbear',THING_POLARBEAR,'animal'],
  ['cow',THING_COW,'animal'],['helicopter',THING_HELICOPTER,'machine'],
  ['cessna',THING_CESSNA,'machine'],['curiosity',THING_CURIOSITY,'space'],
  ['libertybell',THING_LIBERTYBELL,'thing'],['horse',THING_HORSE,'animal'],
  ['giraffe',THING_GIRAFFE,'animal'],['caravan',THING_CARAVAN,'machine'],
  ['hippo',THING_HIPPO,'animal'],
  ['car',THING_CAR,'machine'],['shark',THING_SHARK,'animal'],
  ['van',THING_VAN,'machine'],['rhino',THING_RHINO,'animal'],
  ['yacht',THING_YACHT,'machine'],['anchor',THING_ANCHOR,'thing'],
  ['tractor',THING_TRACTOR,'machine'],['foodtruck',THING_FOODTRUCK,'machine'],
  ['elephant',THING_ELEPHANT,'animal'],['groomer',THING_GROOMER,'machine'],
  ['trex',THING_TREX,'animal'],['orca',THING_ORCA,'animal'],
  ['roller',THING_ROLLER,'machine'],
  ['hubble',THING_HUBBLE,'space'],['bus',THING_BUS,'machine'],
  ['tram',THING_TRAM,'machine'],['stonehenge',THING_STONEHENGE,'place'],['excavator',THING_EXCAVATOR,'machine'],['firetruck',THING_FIRETRUCK,'machine'],
  ['humpback',THING_HUMPBACK,'animal'],['lorry',THING_LORRY,'machine'],['b737',THING_B737,'machine'],
  ['locomotive',THING_LOCOMOTIVE,'machine'],['bluewhale',THING_BLUEWHALE,'animal'],
  ['b747',THING_B747,'machine'],['liberty',THING_LIBERTY,'place'],
  ['a380',THING_A380,'machine'],['iss',THING_ISS,'space'],
  ['mriya',THING_MRIYA,'machine'],['vasa',THING_VASA,'machine'],['shuttle',THING_SHUTTLE,'space'],
  ['londoneye',THING_LONDONEYE,'place'],
  ['saturnv',THING_SATURNV,'space'],['eiffel',THING_EIFFEL,'place'],
  ['pisa',THING_PISA,'place'],['titanic',THING_TITANIC,'machine'],
  ['carrier',THING_CARRIER,'machine']
].map(r=>({id:r[0],kg:r[1],fam:r[2]}));
/* The drawn scenes of an object besides its plain picture (Ivan, 27 Dec: «має бути все одно якась ізюминка з оцими
   персонажами», of the 22 Dec drawings): the elephant on the bench, the lion on the dip belt. The words stay the
   object's — "2.5 African elephants" — and the scene is only the picture. An object with no plain picture
   (a fridge) is drawn by its scene alone. The scenes in motion (the tortoise on a motorbike, the giraffe on a
   bike) are kept for distance and speed, not for lifted weight (Ivan, 28 Dec). Names of pictures in public/img/things/. */
const SHARE_SCENES={fridge:['raccoonfridge'],washer:['kangaroo'],
  grizzly:['grizzlylog','grizzlybag'],lion:['liondips','lionpadel'],
  piano:['catpiano'],polarbear:['igloo'],cow:['cowmoon'],helicopter:['gorillaheli','raccoonheli'],
  cessna:['geese'],curiosity:['raccoonrover'],libertybell:['ram'],horse:['trojan'],
  giraffe:['giraffecrane'],caravan:['snail'],car:['rhinocar','panda'],hippo:['hippopool'],
  van:['frog'],yacht:['walrus'],anchor:['crab'],tractor:['mole'],foodtruck:['gulls'],
  elephant:['elephantpress'],groomer:['penguins'],trex:['trexplank','trextennis'],
  roller:['squirrel'],hubble:['octopus'],bus:['flamingo'],tram:['ostrich'],firetruck:['snake'],
  b737:['croc'],a380:['huskies'],iss:['sloth'],londoneye:['hamster'],titanic:['mice'],carrier:['whales']};
/* A scene is drawn three times as often as the plain picture. An app convention. @source S444 */
const SHARE_ODD=3;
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
/* The pictures an object can be drawn with, the plain one first: those in the app only. */
function shareScenes(id){
  return [id].concat(SHARE_SCENES[id]||[]).filter(shareHasArt);
}
/* The picture of one telling, from its seed: a scene SHARE_ODD times as often as the plain picture. */
function shareScene(id,seed){
  const l=[].concat(...shareScenes(id).map(s=>s===id?[s]:Array(SHARE_ODD).fill(s)));
  return l.length?l[shareHash('scene:'+id+':'+seed)%l.length]:null;
}
function shareFits(total,all){
  const t=+total||0;
  if(!(t>0))return[];
  return SHARE_THINGS.filter(x=>all||shareScenes(x.id).length)
    .map(x=>Object.assign({n:t/x.kg},x)).filter(x=>x.n>=1&&x.n<=SHARE_FIT_MAX);
}
/* A count as the card says it: halves below ten (2.5 elephants), whole
   numbers from ten up, tens from a hundred up (1,370 cars). `exact` when the rounding changed nothing. */
function shareCount(n){
  const v=n<10?Math.round(n*2)/2:n<100?Math.round(n):Math.round(n/10)*10;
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
  return{id:x.id,scene:shareScene(x.id,seed),kg:x.kg,fam:x.fam,n:x.n,shown:c.v,exact:c.exact,total:Math.round(+total)};
}
/* The same total beside several things at once (Ivan, 30 Dec: «Було б гарно мати кілька прикладів … а не один»): the ones
   everybody has stood next to first, then the rest of the list. Here a count may be a crowd — cars by the thousand —
   because the others stand beside it; past SHARE_MANY_MAX it is a figure nobody pictures. @source S745 */
const SHARE_KNOWN=['car','lorry','elephant','stonehenge','excavator','firetruck','bus','iss','locomotive','b737','piano','cow','gorilla','fridge','barbell'];
const SHARE_MANY_MAX=2000, SHARE_MANY=9, SHARE_TOGETHER=4;   // @source S745
/* `pick` (sharePick's answer for the same total and seed) is always among them, and among the first `lead`. */
function shareMany(total,seed,pick,lead){
  const kg=+total||0, one=x=>{const n=kg/x.kg, c=shareCount(n);return{id:x.id,scene:shareScene(x.id,seed),kg:x.kg,fam:x.fam,n,shown:c.v,exact:c.exact,total:Math.round(kg)}};
  const fit=SHARE_THINGS.filter(x=>shareScenes(x.id).length&&kg>=x.kg&&kg/x.kg<=SHARE_MANY_MAX);
  const at=x=>{const i=SHARE_KNOWN.indexOf(x.id);return i<0?SHARE_KNOWN.length:i};
  const out=fit.map((x,i)=>[at(x),-i,x]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(r=>r[2]).slice(0,SHARE_MANY).map(one);
  if(!pick)return out;
  const i=out.findIndex(x=>x.id===pick.id);if(i>=0)out.splice(i,1);
  out.splice(i>=0&&i<lead?i:Math.min(lead-1,out.length),0,pick);
  return out.slice(0,SHARE_MANY);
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
  if(!day)return null;
  const y=String(sess.date||'').slice(0,4);
  let year=vol;
  (ST.sessions||[]).forEach(s=>{if(s&&s.id!==sess.id&&s.date&&s.date.slice(0,4)===y&&s.date<=sess.date)year+=sessionStats(s).vol});
  const yr=year>vol?sharePick(year,'y'+sess.id,day.id):null;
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
