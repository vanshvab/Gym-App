/* T44: equipment positions (domain/stations.js) — what a gym has, what each movement needs, and what the app does
   when something is missing. Real catalogue and real programme library. Expected values are written by hand.
     node test/stations.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/onboard-flow.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/session-time.js','domain/recovery.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,render:()=>{},openLog:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},Intl,navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;\n'+
    fs.readFileSync(path.join(__dirname,'fixture-lifter.js'),'utf8');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}



let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const A=boot();
const byName=n=>A.CAT.find(e=>e.name===n);
const fresh=have=>{A.ST.profile.gym={eq:{},no:[],asked:false};if(have)A.ST.profile.gym.have=have;A.ST.profile.inj=[];A.ST.profile.limb=[];A.ST.profile.swapRun=undefined};
const has=(n,list)=>A.stationsAvailable(byName(n)||ok(false,'no such movement '+n),list);

/* ---- 1. every movement says what it stands on ---- */
t('every catalogue movement resolves to known stations; a class that always stands on something names one',()=>{
  const ids=A.STATIONS.map(s=>s.id);
  A.CAT.forEach(e=>{
    const n=A.stationNeed(e);
    n.forEach(id=>ok(ids.indexOf(id)>=0,'unknown station '+id+' for '+e.name));
    if(['machine','smith','cable','band','kettlebell','plate'].indexOf(e.eq)>=0)ok(n.length>0,'nothing needed: '+e.name+' ('+e.eq+')');
  });
});
t('no station without a movement: each is needed by one, or stands in for another (ALT)',()=>{
  const used={};A.STATIONS.forEach(s=>used[s.id]=0);
  A.CAT.forEach(e=>{const n=A.stationNeed(e);n.forEach(id=>used[id]++);
    n.forEach(id=>(A.STATION_ALT[id]||[]).forEach(a=>{if(A.stationAltOk(id,e,n))used[a]++}))});
  A.STATIONS.forEach(s=>ok(used[s.id]>0,'station nobody needs: '+s.id));
});
t('69 stations, ids unique, both names filled',()=>{
  is(A.STATIONS.length,69);
  is(new Set(A.STATIONS.map(s=>s.id)).size,69);
  A.STATIONS.forEach(s=>ok(s.uk&&s.en&&A.STATION_GROUPS.some(g=>g[0]===s.group),'incomplete '+s.id));
});

t('every text a person reads has its English beside it: names, hints, groups, places',()=>{
  const cyr=/[А-Яа-яІіЇїЄєҐґ]/;
  A.STATIONS.forEach(x=>{ok(x.en&&!cyr.test(x.en),'name '+x.id);if(x.hint)ok(x.hintEn&&!cyr.test(x.hintEn),'hint '+x.id);else is(x.hintEn,'','hint en without hint '+x.id)});
  A.STATION_GROUPS.forEach(g=>ok(g[1]&&g[2]&&!cyr.test(g[2]),'group '+g[0]));
  is(A.STATION_PLACE.length,5);
  A.STATION_PLACE.forEach(q=>ok(q[1]&&q[2]&&q[3]&&q[4]&&!cyr.test(q[3]+q[4]),'place '+q[0]));
  is(A.STATIONS.filter(x=>x.hint).length,59);
});

/* ---- 2. what can and cannot stand in — written by hand, not read off the code ---- */
t('stand-ins: what a doorway bar, fixed bars, a belt, a vest or a roller may and may not do',()=>{
  [['Pull Up',['doorbar'],true],['Kipping Pull Up',['doorbar'],false],['Muscle Up',['doorbar'],false],
   ['Barbell Curl',['fixedbar'],true],['Back Squat',['fixedbar','rack'],false],['Deadlift',['fixedbar'],false],
   ['Bench Press',['fixedbar','bench'],false],['Barbell Row',['fixedbar'],true],
   ['Weighted Pull Up',['pullbar','dumbbell'],true],['Weighted Dip',['dipbars','vest'],true],['Weighted Push Up',[],false],
   ['Weighted Push Up',['vest'],true],['Push Up',[],true],['L Sit',['parallettes'],true],['L Sit',['dipbars'],true],['L Sit',[],false],
   ['Nordic Curl',[],false],['Nordic Curl',['nordic'],true],['Nordic Curl',['ghd'],true],
   ['Reverse Hyperextension',['hyper'],false],['Reverse Hyperextension',['revhyper'],true],
   ['Belt Squat',['pendulum'],false],['Belt Squat',['beltsquat'],true],['Pendulum Squat',['squatmach'],false],
   ['Safety Bar Squat',['barbell','rack'],false],['Safety Bar Squat',['ssb','rack'],true],
   ['Foam Rolling',[],false],['Foam Rolling',['foamroller'],true]
  ].forEach(c=>is(has(c[0],c[1]),c[2],c[0]+' with ['+c[1]+']'));
});
t('a dumbbell press on an incline needs the dumbbells AND the bench with an angle',()=>{
  const n=A.stationNeed(byName('Incline Dumbbell Press'));
  ok(n.indexOf('dumbbell')>=0&&n.indexOf('incline')>=0,'got '+n);
  ok(!has('Incline Dumbbell Press',['dumbbell','bench']),'a flat bench is not an incline');
  ok(has('Incline Dumbbell Press',['dumbbell','incline']));
});
t('which station is missing is reported by name, in the order the movement needs them',()=>{
  const e=byName('Incline Dumbbell Press');
  is(A.stationsMissing(e,['dumbbell']),['incline']);
  is(A.stationsMissing(e,[]).sort(),['dumbbell','incline']);
  is(A.stationsMissing(e,['dumbbell','incline']),[]);
});

t('REGRESSION: at home the feet-elevated row is still there (the rule once asked for a bench and the home programme lost a pull)',()=>{
  ok(has('Feet Elevated Inverted Row',[]));ok(has('Inverted Row',[]));
  ok(!has('Bench Dip',[]),'a bench dip still needs the bench');
});

/* ---- 3. places ---- */
t('home-only stations are never in a gym preset; every preset names real stations',()=>{
  const ids=A.STATIONS.map(s=>s.id);
  A.STATIONS.filter(s=>s.homeOnly).forEach(s=>['big','small','garage'].forEach(k=>ok(A.STATION_PRESET[k].indexOf(s.id)<0,s.id+' in '+k)));
  Object.keys(A.STATION_PRESET).forEach(k=>A.STATION_PRESET[k].forEach(id=>ok(ids.indexOf(id)>=0,k+' names '+id)));
});
t('every place leaves a press, a pull and a leg movement',()=>{
  const REGION={push:/Push Up|Bench Press|Chest Press|Dip|Overhead Press|Shoulder Press/,pull:/Row|Pull Up|Chin Up|Pulldown/,legs:/Squat|Lunge|Leg Press|Deadlift|Hip Thrust|Glute Bridge/};
  Object.keys(A.STATION_PRESET).forEach(k=>{
    const can=A.CAT.filter(e=>A.stationsAvailable(e,A.STATION_PRESET[k]));
    Object.keys(REGION).forEach(r=>ok(can.some(e=>REGION[r].test(e.name)),'preset '+k+' has nothing for '+r));
  });
});
t('the counts the onboarding document quotes: big 46 stations, home 0 and still trainable',()=>{
  is(A.STATION_PRESET.big.length,46);is(A.STATION_PRESET.home.length,0);is(A.STATION_PRESET.street.length,2);
  ok(A.CAT.filter(e=>A.stationsAvailable(e,[])).length>=60,'a person with nothing still trains');
});

/* ---- 4. the gym says what it has: exBlocked ---- */
t('no answer about stations blocks nothing (an old account, a person who skipped it)',()=>{
  fresh();
  A.CAT.forEach(e=>ok(!A.exBlocked(e.id)||A.exBlocked(e.id).why!=='station',e.name));
});
t('a movement whose station is missing is blocked with the reason "station" and the station name',()=>{
  fresh(['dumbbell','bench']);
  const e=byName('Incline Dumbbell Press');
  const b=A.exBlocked(e.id);
  is(b&&b.why,'station');is(b.station,'incline');is(b.stations,['incline']);
  ok(!A.exBlocked(byName('Dumbbell Bench Press').id)||A.exBlocked(byName('Dumbbell Bench Press').id).why!=='station');
});
t('an empty answer ("I have nothing") is an answer: only bodyweight work is left',()=>{
  fresh([]);
  is(A.exBlocked(byName('Back Squat').id).why,'station');
  ok(!A.exBlocked(byName('Push Up').id),'push-ups need nothing');
});
t('the older answers still work beside it: a machine marked gone, a class switched off',()=>{
  fresh(['dumbbell','bench','legpress']);
  A.ST.profile.gym.no.push(byName('Leg Press').id);
  is(A.exBlocked(byName('Leg Press').id).why,'gone');
  fresh(['dumbbell','bench','legpress']);A.ST.profile.gym.eq.machine=false;
  is(A.exBlocked(byName('Leg Press').id).why,'eq');
});
t('gymState hands back the answer as given, null when there is none, and never writes',()=>{
  fresh();is(A.gymState().have,null);
  fresh(['barbell']);is(A.gymState().have,['barbell']);
  const before=JSON.stringify(A.ST.profile);A.gymState();is(JSON.stringify(A.ST.profile),before);
});

/* ---- 5. every library programme survives every place ---- */
t('for every place and every number of days, the programme onboarding picks survives fixPlan(): no blocked movement, no muscle lost',()=>{
  const bad=[];
  Object.keys(A.STATION_PRESET).forEach(place=>{
    const have=A.STATION_PRESET[place].slice();
    [2,3,4,5,6].forEach(days=>{
      const pick=A.obProgram({place,have},days), p=A.PROGRAMS.find(x=>x.id===pick.id);
      ok(p,'no such programme '+pick.id);
      fresh(have.slice());
      const prog=A.programDays(p.id,'',pick.per), fixed=A.fixPlan(prog);
      const muscles=d=>{const m=new Set();d.forEach(x=>x.slots.forEach(s=>{const e=A.exById(s.exId);if(e)e.pri.forEach(k=>m.add(k))}));return m};
      fixed.days.forEach(d=>d.slots.forEach(s=>{const b=A.exBlocked(s.exId);if(b)bad.push(place+' '+days+'d '+p.id+' '+d.name+': '+s.exId+' still blocked, needs '+b.stations)}));
      const had=muscles(prog),got=muscles(fixed.days);
      had.forEach(k=>{if(!got.has(k))bad.push(place+' '+days+'d '+p.id+': lost '+k)});
    });
  });
  is(bad.slice(0,12),[]);
});

/* ---- 6. what the home plan's hamstring slot really trains (Ivan, 15 Dec: «Сам розберись, професійно») ----
   The Nordic Curl needs an anchor. With no equipment the only bodyweight isolation that named the hamstrings as its
   target used to be Downward Dog, so fixPlan() made a home plan "train" the hamstrings with a yoga stretch. The stretch
   is no longer a set (S24, P10); the slider leg curl stands on a towel or socks, so it is the stand-in, set for set.
   Expected by hand: every Nordic Curl slot of the programme becomes s_slider_leg_curl with the same sets, and the
   week's hamstring direct sets are the Nordic Curl sets the programme wrote. */
t('a home plan trains the hamstrings with a real hamstring movement, not a yoga stretch',()=>{
  const nordic=byName('Nordic Curl').id, slider=byName('Slider Leg Curl').id, dog=byName('Downward Dog').id;
  const cases=[['home',2],['home',3],['home',4],['home',5],['home',6],['street',2]];
  cases.forEach(([place,days])=>{
    const have=A.STATION_PRESET[place].slice();
    const pick=A.obProgram({place,have},days);
    fresh(have.slice());
    const prog=A.programDays(pick.id,'',pick.per), fixed=A.fixPlan(prog).days, tag=place+' '+days+'d '+pick.id+': ';
    let want=0,got=0;
    prog.forEach((d,di)=>d.slots.forEach((s,si)=>{
      if(s.exId!==nordic)return; want+=s.sets;
      const f=fixed[di].slots.find(x=>x.exId===slider);
      ok(f,tag+d.name+': the Nordic Curl was not replaced by the slider leg curl');
      is(f.sets,s.sets,tag+d.name+' sets: ');
    }));
    ok(want>0,'ASSUMPTION BROKEN: '+tag+'the programme has no Nordic Curl');
    fixed.forEach(d=>d.slots.forEach(s=>{
      ok(s.exId!==dog,tag+'Downward Dog is in the plan');
      const e=A.exById(s.exId); ok(e&&A.exCountsVolume(e),tag+s.exId+' is not a working set');
      if(e.pri.indexOf('hams')>=0)got+=s.sets;
    }));
    is(got,want,tag+'hamstring direct sets a week: ');
  });
  fresh(A.STATION_PRESET.garage.concat(['nordic']));
  is(A.exBlocked(nordic),null,'with an anchor the Nordic Curl stays: ');
});

(async()=>{
for(const [n,f] of T){try{await f();pass++;console.log('ok  ',n)}catch(e){fail++;console.log('FAIL',n,'—',e.message)}}
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
