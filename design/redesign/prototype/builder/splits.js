/* OVERHUMAN — splits to add to the library, and the block templates they can run in.
   Concept data for docs/redesign/program-builder.md, sections 3 and 3a (tasks T47, T48). Pure.

   Every week below is written in the app's own vocabulary — a day is [name, [role, sets, repLow, repHigh], …] and a
   role is one of ROLE in public/js/domain/programs.js — so it drops into programs.js as it stands. They are composed
   by the library's stated rules (start near MEV, at most 12 direct sets a muscle a session, at most 25 sets a session,
   heavy work first, every muscle twice a week), not copied from anyone's program. check-splits.js holds them to the
   same checks test/domain.test.js runs on the programs the app already has.

   `per` days a week, `freq` the headline: how often each of the eight big muscles is trained.
   `first` marks the templates Ivan chose to add first (10 Dec, 21:51): Upper/Lower on four or five days (four is the
   library's own ul4), PPL + Upper/Lower on five, Full Body on three with dumbbells at home, Full Body on four with an
   arms and weak-points day. PPL on three days is not written at all: every muscle once a week, under the project's
   floor of twice. The size of a five-day week follows the two reference programs (the project's private notes): about
   90 working sets, 15–21 a day, 5–8 movements a day, two or three sets a movement.
   `time` is minutes a day by the accepted time rule (flow.js TIME: 8 + 6 a compound set + 3 a single-joint set),
   warm-up sets not counted; check-splits.js computes it and fails on a label that says otherwise. */
(function(root){
const SPLITS=[
 {id:'ulppl5',n:'PPL + Upper/Lower · 5 дн.',en:'PPL + Upper/Lower · 5 days',per:5,freq:2,first:true,time:'70–100',
  why:'Пʼять днів без дня, де мʼяз працює раз на тиждень: кожна група двічі — раз у дні PPL і раз у дні Upper або Lower.',
  days:[
   ['Push', ['press',3,6,10],['ohp',3,8,12],['fly',2,12,20],['lateral',4,12,20],['tricep',4,10,15]],
   ['Pull', ['pull',3,8,12],['row',3,6,10],['rear',2,15,25],['bicep',3,10,15],['bicep',3,12,20],['shrug',2,10,15]],
   ['Legs', ['squat',3,6,10],['hinge',3,6,10],['legext',2,12,20],['legcurl',2,10,15],['calf',3,10,15],['abs',3,10,20]],
   ['Upper',['incline',3,8,12],['row',3,8,12],['pull',3,10,15],['lateral',4,15,25],['bicep',3,10,15],['bicep',2,12,20],['tricep',3,12,20]],
   ['Lower',['squat',3,10,15],['legcurl',3,10,15],['legext',2,15,25],['thrust',2,8,12],['calf',3,12,20],['abs',3,10,20]]]},
 {id:'ul5',n:'Upper/Lower + Arms · 5 дн.',en:'Upper/Lower + Arms · 5 days',per:5,freq:2,first:true,time:'55–90',
  why:'Upper/Lower із пʼятим коротким днем: руки й дельти отримують третє тренування свіжими, а дні Upper стають коротшими.',
  /* the fifth day carries two "weak point" slots; with no emphasis chosen they go to the delts */
  days:[
   ['Upper A',['press',4,6,10],['row',3,6,10],['pull',3,8,12],['lateral',3,12,20],['bicep',2,10,15],['tricep',2,10,15]],
   ['Lower A',['squat',3,6,10],['hinge',3,6,10],['legext',3,10,15],['legcurl',2,10,15],['calf',3,10,15],['abs',3,10,20]],
   ['Upper B',['incline',4,8,12],['pull',3,8,12],['row',3,10,15],['lateral',3,15,25],['bicep',2,10,15],['tricep',2,12,20]],
   ['Lower B',['squat',3,8,12],['legcurl',3,10,15],['legext',2,12,20],['thrust',2,8,12],['calf',3,12,20],['abs',3,10,20]],
   ['Arms',   ['bicep',3,10,15],['tricep',4,10,15],['bicep',3,12,20],['lateral',4,15,25],['rear',3,15,25]]]},
 {id:'ulf3',n:'Upper / Lower / Full Body · 3 дн.',en:'Upper / Lower / Full Body · 3 days',per:3,freq:2,time:'75–110',
  why:'Три дні, де ноги працюють двічі, а не тричі: легше поєднати з бігом чи велосипедом.',
  days:[
   ['Upper',    ['press',3,6,10],['row',3,6,10],['pull',4,8,12],['lateral',4,12,20],['bicep',3,10,15],['bicep',3,12,20],['tricep',3,10,15]],
   ['Lower',    ['squat',3,6,10],['hinge',3,6,10],['legext',2,10,15],['legcurl',2,10,15],['calf',4,10,15],['abs',3,10,20]],
   ['Full Body',['squat',3,10,15],['incline',3,8,12],['pull',3,8,12],['legcurl',2,12,20],['lateral',4,15,25],['bicep',4,10,15],['tricep',3,12,20],['calf',2,12,20]]]},
 {id:'fb4arms',n:'Full Body + Arms · 5 дн.',en:'Full Body + Arms · 5 days',per:5,freq:2,first:true,time:'55–90',
  why:'Чотири тренування на все тіло й короткий пʼятий день: руки й дельти окремо, тому дні Full Body коротші.',
  /* as in ul5, the last two slots of the fifth day are the weak-point slots; with no emphasis they go to the delts */
  days:[
   ['Full Body A',['squat',3,6,10],['press',3,6,10],['row',3,8,12],['legcurl',2,10,15],['lateral',3,12,20],['calf',3,10,15]],
   ['Full Body B',['hinge',3,6,10],['pull',3,8,12],['incline',3,8,12],['legext',2,12,20],['bicep',3,10,15],['tricep',3,10,15]],
   ['Full Body C',['squat',3,10,15],['row',3,10,15],['fly',2,12,20],['legcurl',3,10,15],['lateral',3,15,25],['abs',3,10,20]],
   ['Full Body D',['pull',3,10,15],['press',2,10,15],['legext',2,15,25],['thrust',2,8,12],['calf',3,12,20],['bicep',2,12,20],['tricep',2,12,20]],
   ['Arms',       ['bicep',3,10,15],['tricep',4,10,15],['bicep',3,12,20],['lateral',4,15,25],['rear',3,15,25]]]},
 {id:'fb4',n:'Full Body · 4 дн.',en:'Full Body · 4 days',per:4,freq:2,time:'80–95',
  why:'Чотири коротші тренування на все тіло: кожна група 3–4 рази на тиждень малими порціями.',
  days:[
   ['Full Body A',['squat',3,6,10],['press',3,6,10],['row',3,8,12],['lateral',3,12,20],['bicep',3,10,15],['tricep',2,10,15],['calf',2,10,15]],
   ['Full Body B',['hinge',3,6,10],['pull',3,8,12],['incline',3,8,12],['legext',2,12,20],['lateral',3,15,25],['bicep',2,12,20],['tricep',2,12,20]],
   ['Full Body C',['squat',3,10,15],['row',3,10,15],['fly',2,12,20],['legcurl',3,10,15],['lateral',2,12,20],['bicep',3,10,15],['calf',2,12,20],['abs',3,10,20]],
   ['Full Body D',['pull',3,10,15],['press',2,10,15],['legcurl',2,12,20],['legext',2,15,25],['lateral',3,15,25],['bicep',2,12,20],['tricep',3,10,15],['calf',2,15,25]]]},
 {id:'dbfb3',n:'Гантелі вдома · Full Body · 3 дн.',en:'Dumbbells at home · Full Body · 3 days',per:3,freq:2,home:1,first:true,time:'95–120',
  why:'Пара гантелей і лава або підлога, три дні. Для тих, кому чотири дні вдома забагато.',
  days:[
   ['Full Body A',['dsplit',3,8,12],['dpress',3,6,12],['drow',4,8,12],['drdl',3,8,12],['dlat',3,12,20],['dcurl',4,10,15],['dtri',2,10,15],['dcalf',2,10,15]],
   ['Full Body B',['dsplit',3,10,15],['hpush',3,8,15],['drow',4,10,15],['dlat',3,15,25],['dcurl',3,12,20],['dtri',2,12,20],['dcalf',2,12,20],['habs',3,10,20]],
   ['Full Body C',['dsplit',3,12,20],['drdl',2,10,15],['dpress',2,10,15],['drow',3,8,12],['dlat',3,12,20],['dcurl',3,10,15],['dtri',2,10,15],['dcalf',2,15,25]]]}
];
/* Blocks. The app's own block is the first: sets climb from week 1 towards the ceiling, effort from 3 reps in reserve to
   0, then a deload at half of week 1 (domain/draft.js, deload.js). The others are what a written program may ask for —
   an imported one that leads itself (program-import.md) or a chain a person chooses.
   `vol` says where the week's sets stand: 'ramp' climbs from week 1; 'w1' holds week 1; 'keep' is the larger of the
   muscle's maintenance volume and 0.55 of week 1 — a share alone will not do, because a week that starts near the
   minimum for growth falls under maintenance at 0.55 (check-splits.js showed it on all five splits).
   `rir` is the effort at the start and the end; a deload is its own short week. */
const DELOAD={full:{vol:0.5,rir:4,tech:false},semi:{vol:0.8,rir:3,tech:false}};
const KEEP=0.55;
const BLOCKS=[
 {id:'ramp',n:'Наростання',weeks:[4,6],vol:'ramp',rir:[3,0],deload:'full',own:true},
 {id:'steady',n:'Рівний блок',weeks:[4,5],vol:'w1',rir:[2,0],deload:'semi'},
 {id:'fresh',n:'Нові вправи',weeks:[4,5],vol:'w1',rir:[2,0],deload:'semi',swap:true},
 {id:'keep',n:'Мало сетів, важко',weeks:[3,4],vol:'keep',rir:[1,0],deload:null}
];
const keepSets=(w1,mv)=>Math.max(mv,Math.round(w1*KEEP));
/* Chains a person can pick. The first is what the app does today, again and again. */
const CHAINS=[
 {id:'app',n:'Блок за блоком',of:['ramp']},
 {id:'two',n:'Блок і оновлення вправ',of:['steady','fresh']},
 {id:'wave',n:'Наростання й пауза',of:['ramp','keep'],level:'adv'}
];
const api={SPLITS,BLOCKS,CHAINS,DELOAD,KEEP,keepSets};
if(typeof module!=='undefined'&&module.exports)module.exports=api; else root.OBB=api;
})(typeof window!=='undefined'?window:globalThis);
