/* Walks every combination of answers through flow.js and the named people through it one by one.
   node walk.js            — the invariants over every combination, then the people
   node walk.js --md       — the people as a markdown table for onboarding.md */
const F=require('./flow.js');
const fail=[];const must=(c,m)=>{if(!c)fail.push(m)};
const subsets=xs=>xs.reduce((r,x)=>r.concat(r.map(s=>s.concat([x]))),[[]]).filter(s=>s.length);
const sportSets=subsets(['strength','run','bike','swim','other']).concat([['none']]);
let n=0,maxLen=0,lens={};
for(const sports of sportSets)for(const goal of F.goalsFor({sports}))for(const days of [2,3,4,5,6])for(const place of ['gym','home','both'])
for(const has of [[],['dumbbell'],['pullbar'],['barbell','bench']])for(const minutes of [30,45,60,90]){
  const a={sports,goal,days,place,has,no:[],minutes,level:{strength:'mid',endur:'mid'}};
  const p=F.path(a), pl=F.plan(a,'2026-12-10'); n++;
  maxLen=Math.max(maxLen,p.length); lens[p.length]=(lens[p.length]||0)+1;
  const tag=JSON.stringify({sports,goal,days,place,has});
  must(p[0]==='sports'&&p[1]==='goal'&&p[p.length-1]==='body','path ends: '+tag);
  must(p.length<=7,'more than seven screens: '+tag);
  must(new Set(p).size===p.length,'a screen twice: '+tag);
  /* forward and back are inverses, and forward always arrives */
  let id='sports',steps=0;while(id!=='plan'&&steps<20){const nx=F.next(a,id);must(nx==='plan'||F.prev(a,nx)===id,'back is not the inverse at '+id+': '+tag);id=nx;steps++}
  must(id==='plan','never arrives: '+tag);
  const total=Object.values(pl.split).reduce((s,x)=>s+x,0), hasPlan=p.indexOf('sched')>=0;
  must(hasPlan?total===days:total===0,'days do not add up ('+total+' of '+days+'): '+tag);
  must(Object.values(pl.split).every(x=>x>=0),'a negative day: '+tag);
  must(!pl.split.strength||!!pl.program,'strength days with no programme: '+tag);
  must(!pl.program||p.indexOf('place')>=0,'a programme without asking where: '+tag);
  must(!F.strengthIn(a)||pl.split.strength>0||(goal==='perform'&&days<3),'strength promised and given no day: '+tag);
  if(F.endur(a).length&&goal==='perform')must(F.endur(a).some(s=>pl.split[s]>0),'a performance goal with no day of the sport: '+tag);
  {const ed=F.endur(a).map(s=>pl.split[s]);if(ed.length)must(Math.max.apply(null,ed)-Math.min.apply(null,ed)<=1,'one sport starved while another has two days more: '+tag)}
  must(['bulk','cut','maintain'].indexOf(pl.food.phase)>=0,'phase: '+tag);
}
/* a minor is never put on a cut */
must(F.goalsFor({sports:['strength']}).join()==='muscle,lose,recomp,keep,health'&&F.goalsFor({sports:['none']}).join()==='muscle,lose,recomp,health'&&F.goalsFor({sports:['run']}).indexOf('perform')>=0,'the goals offered');
must(F.strengthIn({sports:['run'],goal:'recomp'})&&F.plan({sports:['run'],goal:'recomp',days:4,place:'gym'},'2026-12-10').split.strength>=2,'a recomposition without two strength days');
must(F.plan({sports:['strength'],goal:'lose',bday:'2010-03-01',days:3,place:'gym'},'2026-12-10').food.phase==='maintain','a minor on a cut');
must(F.age('1990-12-11','2026-12-10')===35&&F.age('1990-12-10','2026-12-10')===36,'age on the day before and on the birthday');

const P=[
 ['Новачок у залі, хоче мʼязи',{sports:['strength'],goal:'muscle',level:{strength:'new'},place:'gym',no:[],days:3,minutes:60,sex:'m',bday:'2001-05-14',height:180,weight:72}],
 ['Досвідчений, зал, сушка',{sports:['strength'],goal:'lose',level:{strength:'adv'},place:'gym',no:['smith'],days:4,minutes:60,sex:'m',bday:'1991-03-02',height:182,weight:88}],
 ['Вдома з гантелями, схуднення, 3 × 30 хв',{sports:['strength'],goal:'lose',level:{strength:'new'},place:'home',has:['dumbbell','band'],days:3,minutes:30,sex:'f',bday:'1994-08-20',height:166,weight:74}],
 ['Вдома без нічого, тримати форму',{sports:['strength'],goal:'keep',level:{strength:'mid'},place:'home',has:[],days:3,minutes:45,sex:'f',bday:'1988-01-09',height:170,weight:61}],
 ['Бігунка, півмарафон, + силові',{sports:['run','strength'],goal:'perform',level:{endur:'mid',strength:'new'},event:{kind:'half',date:'2027-04-18'},place:'gym',no:[],days:5,minutes:60,sex:'f',bday:'1993-06-30',height:168,weight:58}],
 ['Велосипедист, результат, без силових',{sports:['bike'],goal:'perform',level:{endur:'adv'},event:null,days:5,minutes:90,sex:'m',bday:'1985-10-11',height:178,weight:71}],
 ['Тріатлет',{sports:['swim','bike','run'],goal:'perform',level:{endur:'adv'},event:{kind:'703',date:'2027-06-12'},days:6,minutes:60,sex:'m',bday:'1989-02-27',height:184,weight:77}],
 ['Довголіття, 54 роки, нічим не займається',{sports:['none'],goal:'health',place:'home',has:['dumbbell'],days:4,minutes:30,sex:'m',bday:'1972-04-03',height:176,weight:86}],
 ['Просто скинути вагу, з нуля, зал',{sports:['none'],goal:'lose',place:'gym',no:[],days:3,minutes:45,sex:'f',bday:'1997-11-15',height:164,weight:82}],
 ['Пловчиня для здоровʼя',{sports:['swim'],goal:'health',level:{endur:'mid'},place:'home',has:[],days:4,minutes:45,sex:'f',bday:'1979-07-07',height:171,weight:66}],
 ['Бігун, хоче ще й мʼязи',{sports:['run'],goal:'muscle',level:{endur:'mid'},place:'gym',no:[],days:5,minutes:60,sex:'m',bday:'1996-09-09',height:181,weight:70}],
 ['Зал + вело, тримати форму, 2 дні',{sports:['strength','bike'],goal:'keep',level:{strength:'mid',endur:'new'},place:'gym',no:[],days:2,minutes:45}],
 ['Рекомпозиція: зал, середній рівень, вага на місці',{sports:['strength'],goal:'recomp',level:{strength:'mid'},place:'gym',no:[],days:4,minutes:60,sex:'m',bday:'1995-02-18',height:177,weight:79}],
 ['Підтримка: зал двічі на тиждень',{sports:['strength'],goal:'keep',level:{strength:'adv'},place:'gym',no:[],days:2,minutes:45,sex:'f',bday:'1986-05-05',height:169,weight:63}],
 ['Лише йога й футбол («Інше»), схуднення',{sports:['other'],goal:'lose',sex:'m',bday:'1990-12-01',height:179,weight:95}],
 ['Пропустив усе після першого екрана',{sports:['strength']}],
 ['Підліток, 16 років, хоче «сушку»',{sports:['strength'],goal:'lose',level:{strength:'new'},place:'gym',no:[],days:3,minutes:45,sex:'m',bday:'2010-03-01',height:175,weight:70}],
];
const N={strength:'сила',run:'біг',bike:'вело',swim:'плавання',walk:'ходьба'};
const rows=P.map(([who,a])=>{const p=F.path(a),pl=F.plan(a,'2026-12-10');
  const sp=Object.keys(pl.split).filter(k=>pl.split[k]).map(k=>N[k]+' '+pl.split[k]).join(' · ')||'без плану тренувань';
  must(p.length<=7,'person over seven: '+who);
  return{who,screens:p.length,path:p.join(' → '),week:sp,prog:pl.program?pl.program.id+(pl.program.per!==+pl.program.id.replace(/\D/g,'')?' на '+pl.program.per+' дн.':'')+(pl.program.swap.length?' (заміни: '+pl.program.swap.join(', ')+')':'')+(pl.program.cap?' · до '+pl.program.cap+' сетів':''):'—',food:(pl.food.recomp?'recomp (калорії підтримки)':pl.food.phase)+(pl.food.minor?' (до 18 — без дефіциту)':'')+(pl.food.need.length?' · бракує: '+pl.food.need.join(', '):''),open:pl.lead}});
if(process.argv.indexOf('--md')>=0){
  console.log('| Хто | Екранів | Шлях | Тиждень | Програма сили | Харчування | Відкривається |\n|---|---|---|---|---|---|---|');
  rows.forEach(r=>console.log('| '+[r.who,r.screens,r.path,r.week,r.prog,r.food,r.open].join(' | ')+' |'));
}else{
  console.log('combinations walked:',n,'· longest path:',maxLen,'screens · by length:',JSON.stringify(lens));
  rows.forEach(r=>console.log(String(r.screens),r.who,'|',r.week,'|',r.prog,'|',r.food,'|',r.open));
}
console.log(fail.length?('FAILED '+fail.length+'\n'+fail.slice(0,12).join('\n')):'0 failed');
process.exit(fail.length?1:0);
