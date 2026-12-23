/* OVERHUMAN — first run: what a place to train actually has.
   Moved from the prototype (T44). Layer rule: domain/, never touches the DOM.

   The app records equipment in two grains today (domain/avoid.js): a whole class ("no machines") and one movement
   ("this machine is not here"). A person answers neither. They know their gym has a leg press and no hack squat.
   So the question is asked in STATIONS — a thing that stands on the floor — and every movement of the catalogue
   names the stations it needs. A movement is available when every station it needs is there.

   `stationNeed(ex)` is written as rules over the catalogue's own names and equipment classes, and check-stations.js runs
   it over the real catalogue: every movement resolves, every station is needed by something, and the list each
   station unlocks is printed to be read by eye.

   Globals are prefixed `station` / `STATION_` (ST is the state). `stationNeed(ex)` reads a catalogue entry's name and
   equipment class, so a movement the lifter made up themselves resolves by its class like any other. The gym says what
   it has in ST.profile.gym.have (a list of station ids, absent until answered); exBlocked() in avoid.js reads it. */
/* id, group, name (uk), name (en), rare, hint, where — a rare station is off in the "big gym" preset until ticked; a hint
   is one line for a name not everyone knows; where: 'h' is also offered at home and outdoors, 'H' only there.
   Loose plates are not a station: where there is a barbell there are plates (Ivan, 10 Dec), so a movement that needs a
   plate needs the barbell's. */
const STATIONS=[
 ['barbell','free','Штанга з дисками','Barbell and plates'],
 ['ezbar','free','EZ-гриф','EZ bar',0,'вигнутий гриф для згинань і розгинань рук'],
 ['trapbar','free','Трап-гриф','Trap bar',1,'шестикутний гриф, у середину якого стають'],
 ['ssb','free','Гриф для присідань із ручками','Safety squat bar',1,'гриф із мʼякими упорами на плечі й ручками попереду'],
 ['fixedbar','free','Фіксовані штанги','Fixed-weight barbells',1,'штанги з незмінною вагою на стійці, зазвичай до 40–50 кг'],
 ['dumbbell','free','Гантелі','Dumbbells'],
 ['kettlebell','free','Гирі','Kettlebells'],
 ['rack','frame','Силова рама або стійки','Power rack or squat stands'],
 ['benchpress','frame','Лава для жиму зі стійками','Bench press station'],
 ['bench','frame','Лава горизонтальна','Flat bench'],
 ['incline','frame','Лава з регульованим нахилом','Adjustable bench'],
 ['decline','frame','Лава з від’ємним нахилом','Decline bench',1],
 ['preacher','frame','Лава Скотта','Preacher bench',0,'похила підставка під руки для згинань на біцепс'],
 ['pullbar','frame','Турнік','Pull-up bar'],
 ['doorbar','frame','Турнік у дверний отвір','Doorway pull-up bar',1,'знімний турнік; без махових рухів','H'],
 ['dipbars','frame','Бруси','Dip bars'],
 ['hyper','frame','Гіперекстензія','Back extension bench',0,'лава з упором для стегон: розгинання спини'],
 ['ghd','frame','Тренажер GHD','Glute-ham developer',1,'лава для підйомів корпуса на біцепс стегна й сідниці'],
 ['revhyper','frame','Реверс-гіперекстензія','Reverse hyper',1,'лежиш грудьми на опорі й піднімаєш ноги з вагою'],
 ['nordic','frame','Упор для нордичних згинань','Nordic curl anchor',1,'валик або ремінь, що тримає гомілки, коли опускаєшся вперед'],
 ['landmine','frame','Т-тяга (упор для грифа)','T-bar row / landmine',0,'кріплення, в яке вставляють кінець грифа: тяга Т-грифа, жим під кутом'],
 ['box','frame','Тумба або степ','Plyo box or step'],
 ['legpress','legs','Жим ногами','Leg press'],
 ['hack','legs','Гак-машина','Hack squat'],
 ['legext','legs','Розгинання ніг','Leg extension'],
 ['legcurl','legs','Згинання ніг','Leg curl'],
 ['calfstand','legs','Литки стоячи','Standing calf raise'],
 ['calfseat','legs','Литки сидячи','Seated calf raise'],
 ['abductor','legs','Зведення й розведення стегон','Hip abduction / adduction'],
 ['hipthrust','legs','Сідничний міст у тренажері','Hip thrust machine',1],
 ['glutekick','legs','Махи ногою в тренажері','Glute kickback machine',1],
 ['beltsquat','legs','Присідання з поясом','Belt squat',1,'вага висить на поясі, спина не навантажена'],
 ['pendulum','legs','Маятникове присідання','Pendulum squat',1,'платформа під плечима ходить по дузі'],
 ['squatmach','legs','V-присід або інший тренажер для присідань','V squat or squat machine',1,'присідання між важелями з упором на плечі'],
 ['chestpress','upper','Жим від грудей у тренажері','Chest press machine'],
 ['pecdeck','upper','Метелик (пек-дек)','Pec deck / reverse fly',0,'зведення рук перед собою; у зворотний бік — задні дельти'],
 ['rowmach','upper','Тяга в тренажері','Row machine'],
 ['pullmach','upper','Важільна тяга зверху','Plate-loaded pulldown / high row'],
 ['shouldermach','upper','Жим над головою в тренажері','Shoulder press machine'],
 ['lateralmach','upper','Розведення на дельти в тренажері','Lateral raise machine',1],
 ['armmach','upper','Тренажери для біцепса й трицепса','Biceps / triceps machines'],
 ['assist','upper','Гравітрон','Assisted pull-up / dip',0,'підтягування й бруси з противагою'],
 ['pullover','upper','Пуловер у тренажері','Pullover machine',1],
 ['abmach','upper','Тренажери для преса','Ab / rotary torso machines'],
 ['neckmach','upper','Тренажери для шиї та шрагів','Neck / shrug machines',1],
 ['latpull','cable','Верхня тяга','Lat pulldown'],
 ['lowrow','cable','Нижня тяга','Seated cable row'],
 ['cable','cable','Регульований блок','Adjustable cable column',0,'один блок, що рухається вгору-вниз: тяги, розгинання, згинання'],
 ['crossover','cable','Кросовер','Cable crossover',0,'два блоки навпроти: зведення рук'],
 ['smith','smith','Машина Сміта','Smith machine'],
 ['treadmill','cardio','Бігова доріжка','Treadmill'],
 ['bikeerg','cardio','Велотренажер','Stationary bike'],
 ['elliptical','cardio','Еліпс','Elliptical'],
 ['rower','cardio','Гребний тренажер','Rowing machine'],
 ['stairs','cardio','Степер','Stair climber'],
 ['airbike','cardio','Аеробайк','Air bike',1,'велотренажер із вентилятором і рухомими ручками'],
 ['skierg','cardio','Лижний тренажер','SkiErg',1,'тяга двох рукояток згори донизу стоячи'],
 ['bands','small','Гуми','Bands'],
 ['trx','small','Петлі TRX','Suspension trainer'],
 ['rings','small','Кільця','Rings'],
 ['abwheel','small','Ролик для преса','Ab wheel'],
 ['ball','small','Фітбол, слайдери','Stability ball, sliders'],
 ['medball','small','Медбол, канати, скакалка','Med ball, ropes, jump rope'],
 ['sled','small','Сани','Sled',1],
 ['grip','small','Еспандер, ролик для передпліч','Gripper, wrist roller',1],
 ['foamroller','small','Масажний ролик','Foam roller',0,'циліндр, по якому прокочують мʼязи'],
 ['dipbelt','small','Пояс для обтяження','Dip belt',1,'пояс із ланцюгом: підтягування й бруси з вагою','h'],
 ['vest','small','Жилет з обтяженням','Weighted vest',1,'жилет із вагою: підтягування, бруси, віджимання','h'],
 ['parallettes','small','Паралетки','Parallettes',1,'низькі бруси для підлоги','h']
].map(x=>({id:x[0],group:x[1],uk:x[2],en:x[3],rare:!!x[4],hint:x[5]||'',home:!!x[6],homeOnly:x[6]==='H'}));
/* One line for every name a person might not know. Asked for by Ivan on the prototype: "що це?" */
const STATION_HINT={
 rack:'стійки, з яких знімають штангу для присідань і жимів',benchpress:'лава зі стійками для жиму лежачи',incline:'спинка піднімається: жими й тяги під кутом',
 decline:'голова нижче за таз: жим під від’ємним кутом',box:'для застрибувань, зашагувань і присідань на тумбу',
 legpress:'жим платформи ногами сидячи або лежачи',hack:'присідання під кутом зі спиною на рухомій платформі',legext:'розгинання колін сидячи: квадрицепс',
 legcurl:'згинання колін лежачи або сидячи: біцепс стегна',calfstand:'підйоми на носки з вагою на плечах',calfseat:'підйоми на носки сидячи, вага на колінах',
 abductor:'зведення й розведення стегон сидячи',hipthrust:'підйом таза з вагою: сідниці',glutekick:'відведення ноги назад з опором',
 chestpress:'жим від грудей сидячи',rowmach:'тяга до пояса сидячи, з упором у груди або без',pullmach:'тяга зверху на важелях, вага — дисками',
 shouldermach:'жим угору сидячи',lateralmach:'підйом рук у сторони з опором: середні дельти',armmach:'згинання на біцепс і розгинання на трицепс у тренажері',
 pullover:'рух рук згори донизу по дузі: найширші',abmach:'скручування й повороти корпуса з вагою',neckmach:'тренажери для шиї та шрагів',
 latpull:'тяга рукоятки зверху до грудей сидячи',lowrow:'тяга рукоятки до пояса сидячи',smith:'штанга, що ходить по напрямних',
 rower:'імітація веслування',stairs:'нескінченні сходи',
 trx:'ремені з ручками, що кріпляться вгорі: вправи з власною вагою',rings:'гімнастичні кільця на ременях',abwheel:'колесо з ручками для розкочувань',
 ball:'великий мʼяч і ковзні диски під стопи',medball:'набивний мʼяч, важкі канати, скакалка',sled:'платформа з вагою, яку штовхають або тягнуть по підлозі',
 grip:'кистьовий еспандер і ролик для намотування'};
STATIONS.forEach(function(x){if(!x.hint&&STATION_HINT[x.id])x.hint=STATION_HINT[x.id]});
/* The same one line in English: a station that has a hint has its English beside it. */
const STATION_HINT_EN={
 ezbar:'a curved bar for curls and extensions',
 trapbar:'a hexagonal bar you stand inside',
 ssb:'a bar with padded rests on the shoulders and handles in front',
 fixedbar:'barbells with a set weight on a rack, usually up to 40–50 kg',
 rack:'uprights you take the bar from for squats and presses',
 benchpress:'a bench with uprights for the bench press',
 incline:'a back rest that lifts: presses and rows at an angle',
 decline:'head lower than hips: a press at a downward angle',
 preacher:'a sloped pad under the arms for biceps curls',
 doorbar:'a removable bar; no swinging moves',
 hyper:'a bench with a hip pad: back extensions',
 ghd:'a bench for lifting the trunk on hamstrings and glutes',
 revhyper:'you lie chest-down on a pad and lift the legs with weight',
 nordic:'a pad or strap that holds the shins as you lower forward',
 landmine:'a socket that takes the end of a bar: T-bar row, angled press',
 box:'for jumping, stepping up and box squats',
 legpress:'pushing a platform with the legs, seated or lying',
 hack:'squatting at an angle with the back on a moving platform',
 legext:'extending the knees seated: quadriceps',
 legcurl:'bending the knees lying or seated: hamstrings',
 calfstand:'heel raises with the weight on the shoulders',
 calfseat:'heel raises seated, weight on the knees',
 abductor:'moving the thighs apart and together, seated',
 hipthrust:'lifting the hips with weight: glutes',
 glutekick:'moving a leg back against resistance',
 beltsquat:'the weight hangs from a belt, the spine is not loaded',
 pendulum:'a platform under the shoulders that swings on an arc',
 squatmach:'squatting between levers with pads on the shoulders',
 chestpress:'pressing from the chest, seated',
 pecdeck:'bringing the arms together in front; the other way works the rear delts',
 rowmach:'rowing to the waist seated, with or without a chest pad',
 pullmach:'pulling from above on levers, weight in plates',
 shouldermach:'pressing overhead, seated',
 lateralmach:'raising the arms to the sides against resistance: side delts',
 armmach:'biceps curls and triceps extensions on a machine',
 assist:'pull-ups and dips with a counterweight',
 pullover:'moving the arms in an arc from above: lats',
 abmach:'crunches and trunk rotations with weight',
 neckmach:'machines for the neck and traps',
 latpull:'pulling a handle from above to the chest, seated',
 lowrow:'pulling a handle to the waist, seated',
 cable:'one pulley that moves up and down: rows, extensions, curls',
 crossover:'two pulleys facing each other: bringing the arms together',
 smith:'a bar that moves on guides',
 rower:'imitating rowing',
 stairs:'an endless staircase',
 airbike:'a bike with a fan and moving handles',
 skierg:'pulling two handles from above to below, standing',
 trx:'straps with handles hung from above: bodyweight exercises',
 rings:'gymnastic rings on straps',
 abwheel:'a wheel with handles for roll-outs',
 ball:'a large ball and sliding discs for the feet',
 medball:'a medicine ball, heavy ropes, a jump rope',
 sled:'a loaded platform you push or pull across the floor',
 grip:'a hand gripper and a roller for winding a weight',
 foamroller:'a cylinder you roll the muscles over',
 dipbelt:'a belt with a chain: weighted pull-ups and dips',
 vest:'a vest with weight: pull-ups, dips, push-ups',
 parallettes:'low bars for the floor'};
STATIONS.forEach(function(x){x.hintEn=x.hint?(STATION_HINT_EN[x.id]||''):''});
const STATION_GROUPS=[['free','Вільна вага','Free weights'],['frame','Стійки, лави, турнік','Racks, benches, bars'],['legs','Тренажери: ноги','Machines: legs'],
  ['upper','Тренажери: верх і прес','Machines: upper body and abs'],['cable','Блоки','Cables'],['smith','Сміт','Smith machine'],['cardio','Кардіо','Cardio'],['small','Дрібне','Small kit']];

/* The stations one movement needs. `ex` is a catalogue entry: {name, eq}. Rules read top to bottom; the first that
   matches wins inside its block, and blocks add up (a dumbbell preacher curl needs dumbbells AND a preacher bench). */
function stationNeed(ex){
  const n=ex.name, eq=ex.eq, has=r=>r.test(n), out=[];
  const add=function(){for(let i=0;i<arguments.length;i++)if(out.indexOf(arguments[i])<0)out.push(arguments[i])};
  if(eq==='machine'){
    if(has(/Treadmill/))add('treadmill'); else if(has(/Stationary bike/))add('bikeerg'); else if(has(/Elliptical/))add('elliptical');
    else if(has(/Rowing Machine/))add('rower'); else if(has(/Stair/))add('stairs'); else if(has(/Ski Erg/))add('skierg'); else if(has(/Assault|Air Bike/))add('airbike');
    else if(has(/Leg Press/))add('legpress');
    else if(has(/Hack Squat/))add('hack');
    else if(has(/Belt Squat/))add('beltsquat'); else if(has(/Pendulum/))add('pendulum');
    else if(has(/V Squat|Machine Squat/))add('squatmach');
    else if(has(/Leg Extension/))add('legext'); else if(has(/Leg Curl/))add('legcurl');
    else if(has(/Seated Calf/))add('calfseat'); else if(has(/Calf/))add('calfstand');
    else if(has(/Abduction|Adduction/))add('abductor'); else if(has(/Hip Thrust/))add('hipthrust'); else if(has(/Glute Kickback/))add('glutekick');
    else if(has(/Reverse Hyper/))add('revhyper'); else if(has(/Back Extension Machine/))add('hyper');
    else if(has(/Assisted/))add('assist');
    else if(has(/Pec Deck/))add('pecdeck');
    else if(has(/Pullover/))add('pullover');
    else if(has(/Lat Pulldown|High Row|Vertical Traction/))add('pullmach');
    else if(has(/Row/))add('rowmach');
    else if(has(/Shoulder Press/))add('shouldermach'); else if(has(/Lateral Raise/))add('lateralmach');
    else if(has(/Chest Press|Machine Press|Triceps Dip/))add(has(/Triceps Dip/)?'armmach':'chestpress');
    else if(has(/Curl|Triceps/))add('armmach');
    else if(has(/Neck|Shrug/))add('neckmach');
    else if(has(/Crunch|Rotary/))add('abmach');
    return out;
  }
  if(eq==='smith'){add('smith');if(has(/Bench|Incline|Decline|Shoulder Press|Hip Thrust/))add(has(/Incline|Shoulder/)?'incline':has(/Decline/)?'decline':'bench');return out}
  if(eq==='cable'){
    if(has(/Lat Pulldown|^Straight Arm Pulldown/))add(has(/Straight Arm/)?'cable':'latpull');
    else if(has(/Seated Cable Row|Cable Row|Underhand Cable Row/))add('lowrow');
    else if(has(/Fly|Crossover/)&&!has(/Single Arm|Rear Delt/))add('crossover');
    else add('cable');
    if(has(/Incline|Bench Press|Lying|Preacher|Skull/))add(has(/Preacher/)?'preacher':has(/Incline/)?'incline':'bench');
    return out;
  }
  if(eq==='band'){add('bands');if(has(/Assisted Pull Up/))add('pullbar');return out}
  if(eq==='kettlebell'){add('kettlebell');return out}
  if(eq==='plate'){add('barbell');if(has(/Back Extension/))add('hyper');return out}
  if(eq==='other'){
    if(has(/Suspension/))add('trx'); else if(has(/Sled/))add('sled'); else if(has(/Wrist Roller|Gripper/))add('grip');
    else if(has(/Ball Slam|Battle Ropes|Wall Ball|Jump Rope/))add('medball');
    else if(has(/Foam Roll/))add('foamroller');
    return out;                                  // partner work, warm-up, swimming: nothing that stands in a gym
  }
  if(eq==='barbell'){
    if(has(/Trap Bar/))add('trapbar'); else if(has(/EZ Bar/))add('ezbar'); else if(has(/Safety Bar/))add('ssb'); else add('barbell');
    if(has(/Landmine|T-Bar|Meadows/))add('landmine');
    if(has(/Preacher/))add('preacher');
    if(has(/Incline|Spider|Seated Overhead|Seal Row/))add('incline');
    else if(has(/Decline/))add('decline');
    else if(has(/Bench Press|Skull Crusher|JM Press|Hip Thrust|Seated Good Morning|Seated Barbell Wrist|^Wrist Curl|Barbell Wrist Curl|Barbell Reverse Wrist/))add(has(/Bench Press/)&&!has(/Close Grip|Feet Up|Pause|Wide Grip|Reverse Grip/)?'benchpress':'bench');
    if(has(/Bench Press/)&&out.indexOf('benchpress')<0&&out.indexOf('incline')<0&&out.indexOf('decline')<0){const i=out.indexOf('bench');if(i>=0)out.splice(i,1);add('benchpress')}
    if(has(/Squat|Good Morning|Overhead Press|Push Press|Z Press|Rack Pull|Lunge|Step Up|Calf Raise|Split Jerk|Press Under|Thruster/)&&!has(/Landmine|Hack|Zercher|Seated/))add('rack');
    if(has(/Box Squat|Step Up/))add('box');
    return out;
  }
  if(eq==='dumbbell'){
    add('dumbbell');
    if(has(/Stability Ball/)){add('ball');return out}     // the ball is the bench (T-GX 2, 22 Dec)
    if(has(/Preacher/))add('preacher');
    else if(has(/Incline|Chest Supported|Spider|Prone|Arnold|Seated/)&&!has(/Seated Dumbbell Calf|Seated Hammer|Seated Dumbbell Curl|Seated Lateral|Seated Rear/))add('incline');
    else if(has(/Decline/))add('decline');
    else if(has(/Bench Press|Fly|Squeeze Press|Pullover|Skull Crusher|Tate Press|Single Arm Dumbbell Row|Close Grip Dumbbell Press|Neutral Grip Dumbbell Press|Hip Thrust|Seated|Concentration|Wide-Elbow|Bulgarian|Step Up|Front Foot/)&&!has(/Floor/))add('bench');
    return out;
  }
  if(eq==='bodyweight'){
    if(has(/Ring /))add('rings');
    else if(has(/Pull Up|Chin Up|Hanging|Toes to Bar|Dead Hang|Front Lever|Muscle Up|Windshield/))add('pullbar');
    else if(has(/L Sit|L-Sit/))add('parallettes');             // low bars are enough; dip bars stand in for them (ALT)
    else if(has(/^Dip$|Weighted Dip|Triceps Dip$|Parallel Bars|Captains Chair/)&&!has(/Floor|Bench/))add('dipbars');
    /* an inverted row needs something to pull on, and the library's own bodyweight programme (bw3) already says
       so: loops, rings or the edge of a table. No station — and the feet-elevated version is the same row with the feet on a
       chair: no station either (T44 review: the rule had asked for a bench and the home programme lost a pull). */
    else if(has(/Glute Ham Raise|^GHD /))add('ghd');
    else if(has(/^Nordic Curl/))add('nordic');
    else if(has(/Back Extension/)&&!has(/Stability Ball/))add('hyper');
    else if(has(/Ab Wheel/))add('abwheel');
    /* The slider leg curl needs no kit: a towel or socks on a smooth floor slide as well as sliders do, and its own
       technique says so (Ivan's choice, 15 Dec: until then the home plan's hamstrings were a yoga stretch). */
    else if(has(/Slider|Stability Ball|Adductor Slide/)&&!has(/^Slider Leg Curl$/))add('ball');
    else if(has(/Box Jump|Bench Dip|Decline (Crunch|Sit Up|Push Up)|Incline Push Up|Foot Elevated Glute Bridge/))add(has(/Box Jump/)?'box':'bench');
    /* extra weight has to hang on something: a belt, a vest, a dumbbell between the feet (ALT) */
    if(has(/^Weighted (Pull Up|Chin Up|Dip)$/))add('dipbelt');
    if(has(/^Weighted Push Up$/))add('vest');
    return out;
  }
  return out;
}
/* What a place usually has. A preset is a starting set the person then corrects, never a claim about their gym. */
const STATION_ALL=STATIONS.map(s=>s.id);
const STATION_PRESET={
  big:   STATION_ALL.filter(id=>!STATIONS.find(s=>s.id===id).rare),
  small: ['dumbbell','bench','incline','latpull','lowrow','cable','smith','legpress','legext','legcurl','chestpress','treadmill','bikeerg','elliptical','bands','ball'],
  garage:['barbell','rack','benchpress','bench','incline','pullbar','dumbbell','bands'],
  home:  [],
  street:['pullbar','dipbars']
};
const STATION_PLACE=[['big','Великий зал','тренажери, блоки, вільна вага — є майже все','Big gym','machines, cables, free weights — nearly everything'],
  ['small','Невеликий зал','готель, офіс, будинок: гантелі, блок, кілька тренажерів','Small gym','hotel, office, building: dumbbells, a cable, a few machines'],
  ['garage','Домашній зал','стійка, штанга, лава','Home gym','a rack, a barbell, a bench'],
  ['home','Вдома','гантелі, гуми або нічого','At home','dumbbells, bands or nothing'],
  ['street','Вулиця','турнік і бруси','Outdoors','a pull-up bar and dip bars']];
/* One thing can stand in for another. A doorway bar is a pull-up bar without the swinging; a rack of fixed barbells is
   a barbell for what is lifted light and off the floor or a bench; a dumbbell between the feet is a dip belt. */
const STATION_ALT={pullbar:['doorbar'],barbell:['fixedbar'],ezbar:['fixedbar'],dipbelt:['vest','dumbbell'],vest:['barbell'],
  nordic:['ghd','smith','barbell','latpull'],parallettes:['dipbars']};
function stationAltOk(id,ex,list){
  if(id==='pullbar')return!/Muscle Up|Kipping|Toes to Bar|Windshield|Front Lever/.test(ex.name);
  /* fixed bars are short and light: arm work, rows and raises — never a press, a squat or a pull from the floor */
  if(id==='barbell')return ex.eq==='barbell'&&!list.some(x=>x==='rack'||x==='benchpress'||x==='landmine'||x==='box')&&
    /Curl|Skull Crusher|Extension|Row|Raise|Wrist/.test(ex.name)&&!/Press|Calf|Seal|Rollout/.test(ex.name);
  return true}
const stationMet=(id,ex,list,have)=>have.indexOf(id)>=0||(STATION_ALT[id]||[]).some(a=>have.indexOf(a)>=0&&stationAltOk(id,ex,list));
const stationsAvailable=(ex,have)=>stationsMissing(ex,have).length===0;
/* The stations a movement needs that the gym does not have. */
const stationsMissing=(ex,have)=>{const L=stationNeed(ex);return L.filter(id=>!stationMet(id,ex,L,have))};
