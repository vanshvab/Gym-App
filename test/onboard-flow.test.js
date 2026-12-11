/* The first run's branches in domain/ — redesign T36.

   domain/onboard-flow.js is the prototype's flow.js moved into the app under
   ob* names, with the questions in one registry (OB_Q). Nothing it decides
   may change: docs/redesign/onboarding.md is Ivan's decision. So:

     1. every combination of answers walks the same invariants the prototype's
        walk.js holds (design/redesign/prototype/onboarding/walk.js) — the path
        starts and ends right, never repeats a screen, Back is the inverse of
        Next, a week exists exactly when its question is asked, strength is in
        the plan exactly when it was promised, the program fits the place, an
        emphasis moves nothing but the program, the untouched proposal breaks
        no hard rule;
     2. with --parity, every combination gives the SAME path and plan as the
        prototype — the move changed names, not behaviour. Not in the default
        run: the prototype is still being worked on in its own zone, and its
        next change must not stop that chat's push; it is how a port is checked;
     3. the twenty people of onboarding.md 4.4 get the screens, week, program
        and food written in that table by hand (copied below from the doc, not
        from the code);
     4. the two emphasis lists are still the app's own (domain/programs.js).

   The week builder and the stations are the app's own (domain/week-build.js,
   T43, and domain/stations.js, T44); the prototype's copies only feed OLD,
   for --parity.

   Not here: the pairs of zones read off the program logic (walk.js --repo
   runs focus-table.js over the app, minutes long); those stay with the
   prototype's walker until T43.                                             */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), PROTO=path.join(ROOT,'design','redesign','prototype','onboarding');
const ctx=vm.createContext({console});
for(const f of ['week.js','stations.js','flow.js'])vm.runInContext(fs.readFileSync(path.join(PROTO,f),'utf8'),ctx,{filename:f});   // OLD: the prototype, for --parity
vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js','domain','stations.js'),'utf8'),ctx,{filename:'domain/stations.js'});
/* A week is built from its settings alone (no clock, no chance), and an
   emphasis or the prototype's own run asks for the same week again: each is
   built once. Both sides read the same builder, so the comparison stays fair.
   The builder is the app's own (domain/week-build.js, T43); the prototype's
   copy only feeds OLD, for --parity. */
vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js','domain','week-build.js'),'utf8'),ctx,{filename:'domain/week-build.js'});
vm.runInContext('(function(){const b=OBW.build,memo=new Map();OBW.build=function(cfg){const k=JSON.stringify(cfg);'+
  'if(!memo.has(k))memo.set(k,JSON.stringify(b(cfg)));return JSON.parse(memo.get(k))}})();',ctx);
vm.runInContext('(function(){const b=weekBuild,memo=new Map();weekBuild=function(cfg){const k=JSON.stringify(cfg);'+
  'if(!memo.has(k))memo.set(k,JSON.stringify(b(cfg)));return JSON.parse(memo.get(k))}})();'+
  'OBS={ST:STATIONS,PRESET:STATION_PRESET,need:stationNeed,available:stationsAvailable,ALT:STATION_ALT,altOk:stationAltOk};',ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js','domain','session-time.js'),'utf8'),ctx,{filename:'domain/session-time.js'});
vm.runInContext(fs.readFileSync(path.join(ROOT,'public','js','domain','onboard-flow.js'),'utf8'),ctx,{filename:'onboard-flow.js'});
const G=n=>vm.runInContext(n,ctx);
const OLD=G('OBF'), S=G('OBS');
const F={FOCUS:G('OB_FOCUS'),FOCUS_BASE:G('OB_FOCUS_BASE'),FOCUS_MAX:G('OB_FOCUS_MAX'),STYLE:G('OB_STYLE'),
  path:G('obPath'),next:G('obNext'),prev:G('obPrev'),plan:G('obPlan'),program:G('obProgram'),age:G('obAge'),
  endur:G('obEndur'),strengthIn:G('obStrengthIn'),grows:G('obGrows'),goalsFor:G('obGoalsFor'),goalGroups:G('obGoalGroups'),
  weekOf:G('obWeekOf'),Q:G('OB_Q'),styleOf:G('obStyleOf'),rirAt:G('obRirAt'),mobList:G('obMobList'),mobTap:G('obMobTap'),mobilityOf:G('obMobilityOf')};
const PARITY=process.argv.includes('--parity');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const TODAY='2026-12-10';
const subsets=xs=>xs.reduce((r,x)=>r.concat(r.map(s=>s.concat([x]))),[[]]).filter(s=>s.length);
const sportSets=subsets(['strength','run','bike','swim','other']).concat([['none']]);

t('sets a session holds come from the app\'s one time model: 3 · 6 · 9 · 14 · 20 for the five ranges (T59; audit A1, P1-8)',function(){
  /* What the first run would have shown: "up to 6 · 11 · 16 · 24 · 33 sets" from
     the old 2.75 min a set, against what the time model keeps of a real day.
     Expected numbers: docs/redesign/tasks.md T59 — the prototype's setsIn, the
     middle of each range less the 8 minutes of a start, over 4.5 minutes a set
     of a mixed day (claude/time-rule-t38.md): (25−8)/4.5 → 3, (37−8)/4.5 → 6,
     (52−8)/4.5 → 9, (75−8)/4.5 → 14, (100−8)/4.5 → 20. */
  const got=[20,30,45,60,90].map(m=>F.program({place:'big',mins:{strength:m}},4).cap);
  if(JSON.stringify(got)!=='[3,6,9,14,20]')throw new Error('sets per session '+JSON.stringify(got));
});
t('the registry: seven questions in order, each with its field and its condition',function(){
  const ids=F.Q.map(q=>q.id).join();
  if(ids!=='sports,goal,level,event,place,week,body')throw new Error('questions '+ids);
  const bad=F.Q.filter(q=>typeof q.field!=='string'||!q.field||typeof q.when!=='function');
  if(bad.length)throw new Error('incomplete: '+bad.map(q=>q.id));
});

t('every combination holds the invariants of walk.js'+(PARITY?', with the same path and plan as the prototype':''),function(){
  const fails=[];const must=(c,m)=>{if(!c&&fails.length<20)fails.push(m)};
  let n=0, same=0;
  for(const sports of sportSets)for(const goal of F.goalsFor({sports}))for(const lv of ['new','mid','adv'])for(const place of Object.keys(S.PRESET))for(const perDay of [undefined,1,2,3])for(const free of [undefined,[1,1,1,1,1,0,0],[1,0,1,0,1,1,0]]){
    const a={sports,goal,level:{strength:lv,endur:lv},place,have:S.PRESET[place],perDay,free};
    const p=F.path(a),pl=F.plan(a,TODAY);n++;
    const tag=JSON.stringify({sports,goal,lv,place,perDay,free});
    /* --parity: the move changed names, not what is decided */
    if(PARITY){if(p.join()===OLD.path(a).join()&&JSON.stringify(pl)===JSON.stringify(OLD.plan(a,TODAY)))same++;
      else must(false,'differs from the prototype: '+tag)}
    must(p[0]==='sports'&&p[1]==='goal'&&p[p.length-1]==='body','path ends: '+tag);
    must(p.length<=7,'more than seven screens: '+tag);must(new Set(p).size===p.length,'a screen twice: '+tag);
    let id='sports',steps=0;while(id!=='plan'&&steps<20){const nx=F.next(a,id);must(nx==='plan'||F.prev(a,nx)===id,'back is not the inverse at '+id+': '+tag);id=nx;steps++}
    must(id==='plan','never arrives: '+tag);
    {const strip=o=>JSON.stringify(o,(k,v)=>k==='focus'?undefined:v), W=x=>F.plan(Object.assign({},a,{focus:x}),TODAY);
     const f=W(['chest']), g=W('no-such'), h=W(['chest','arms','legs']), d=W(['chest','chest']), old=W('chest');
     must(strip(f)===strip(pl)&&F.path(Object.assign({},a,{focus:['chest']})).join()===p.join(),'an emphasis moved something besides the program: '+tag);
     must(!pl.program||pl.program.focus.length===0,'an emphasis nobody chose: '+tag);
     must(!f.program||(f.program.focus.join()==='chest')===f.program.focusable,'an emphasis offered and not taken, or taken where it is not written: '+tag);
     must(!g.program||g.program.focus.length===0,'an unknown emphasis kept: '+tag);
     must(!h.program||h.program.focus.length<=F.FOCUS_MAX,'more zones than an emphasis can hold: '+tag);
     must(!d.program||d.program.focus.length<=1,'the same zone twice: '+tag);
     must(!old.program||old.program.focus.join()===f.program.focus.join(),'a single key read differently from a list: '+tag);
     must(!pl.program||pl.program.focusable===(pl.program.style==='hypertrophy'&&F.FOCUS_BASE.indexOf(pl.program.id)>=0&&pl.program.per>=2),'emphasis offered on the wrong program: '+tag)}
    const asksWeek=p.indexOf('week')>=0;
    must(asksWeek===!!pl.week,'a week without its question, or the question without a week: '+tag);
    if(pl.week){
      const flat=[].concat.apply([],pl.week.days), sd=pl.week.days.filter(L=>L.some(s=>s.sport==='strength')).length;
      must(flat.length>0,'an empty week: '+tag);
      must(!F.strengthIn(a)||sd>0,'strength promised and given no day: '+tag);
      must(F.strengthIn(a)||sd===0,'strength nobody asked for: '+tag);
      must(!sd||!!pl.program,'strength days with no programme: '+tag);
      must(!pl.program||p.indexOf('place')>=0,'a programme without asking where: '+tag);
      {const room=pl.cfg.days.filter(Boolean).length*pl.cfg.perDay, kinds=F.endur(a).length+(F.strengthIn(a)?1:0)+(F.grows(a)||a.goal==='strong'?1:0);
       if(room>=kinds)F.endur(a).forEach(s=>must(flat.some(x=>x.sport===s),'a chosen sport with no session: '+s+' '+tag))}
      if(F.grows(a))must(sd>=2||(free&&free.filter(Boolean).length<2),'a muscle goal with fewer than two strength days: '+tag);
      if(perDay===undefined&&free===undefined){
        must(!pl.week.trimmed.length,'the proposal itself does not fit: '+tag);
        must(pl.week.days.some(L=>!L.length),'the proposal has no day off: '+tag);
        must(!pl.week.notes.some(x=>x.rule==='R2'||(x.rule==='R7'&&x.what==='two-key')),'the proposal breaks R2 or stacks two key sessions: '+tag);
        must(Math.max.apply(null,pl.week.days.map(L=>L.length))<=pl.cfg.advisedPerDay,'the proposal asks for more a day than the level is advised: '+tag);
      }
    }
    if(pl.program){const id=pl.program.id;
      must({big:/fb3|ul4|ppl6/,small:/fb3|ul4|ppl6/,garage:/fb3|ul4|ppl6/,home:/bw3/,street:/yard/}[place].test(id),'the wrong programme for the place: '+id+' '+tag)}
    must(['bulk','cut','maintain'].indexOf(pl.food.phase)>=0,'phase: '+tag);
  }
  /* 31 sets of sports × their goals × 3 levels × 5 places × 4 × 3, counted by walk.js on 10 Dec */
  if(n!==36540)fails.unshift('walked '+n+' combinations, walk.js walks 36540');
  if(fails.length)throw new Error(fails.length+' (of '+n+', '+same+' same as the prototype):\n    '+fails.join('\n    '));
});

t('the goals, styles, ages and home programs walk.js pins down',function(){
  const e=[];const must=(c,m)=>{if(!c)e.push(m)};
  must(F.goalsFor({sports:['strength']}).join()==='muscle,lose,recomp,keep,strong,health','goals for a lifter');
  must(F.goalsFor({sports:['run']}).indexOf('strong')<0,'strength offered to someone who does not lift');
  must(F.goalsFor({sports:['run','strength']}).join()==='muscle,lose,recomp,keep,strong,perform,health','both results for one who lifts and runs');
  const st=F.plan({sports:['strength'],goal:'strong',place:'big',focus:['chest']},TODAY), hy=F.plan({sports:['strength'],goal:'muscle',place:'big'},TODAY);
  must(st.program.style==='strength'&&hy.program.style==='hypertrophy','the style follows the goal');
  must(!st.program.focusable&&st.program.focus.length===0,'an emphasis offered in the strength style');
  must(st.program.id===hy.program.id,'the two styles do not share the program');
 must(st.food.phase==='maintain','strength does not ask for a cut or a surplus by itself');
 /* the accepted numbers (strength-style.md), written out by hand */
 const S=F.styleOf('strength','mid'), N=F.styleOf('strength','new'), epley=n=>1/(1+n/30);
 must(S.load===0.8&&S.reps.join()==='3,6'&&S.rir.join()==='1,3'&&S.rest.join()==='120,300'&&S.timer===180&&S.sets.join()==='2,4'&&S.first&&S.perWeek===2,'strength: the accepted numbers');
 must(N.reps.join()==='5,8'&&N.rir.join()==='2,3'&&N.rest.join()==='120,120'&&N.timer===120&&N.load===null,'strength for a beginner: lighter and further from failure');
 must(F.styleOf('hypertrophy','new').reps.join()==='6,15','a beginner growing muscle is not given the strength row');
 must(F.rirAt(6,S).join()==='1,2'&&F.rirAt(5,S).join()==='1,3'&&F.rirAt(4,S).join()==='1,3'&&F.rirAt(3,S).join()==='1,3','reserve by reps: 6 → 1–2, 5 and under → 1–3');
 /* the reason for the rule, by a published formula and not by the code: every allowed pair stays at about 80 %, and the
    pair the rule removes (six reps, three in reserve) does not */
 for(let r=S.reps[0];r<=S.reps[1];r++)for(let q=F.rirAt(r,S)[0];q<=F.rirAt(r,S)[1];q++)must(epley(r+q)>=0.785,'strength: '+r+' reps with '+q+' in reserve is under 80 %');
 must(epley(6+3)<0.785,'the rule "reps + reserve ≤ 8" removes nothing');
 must(F.rirAt(8,N).join()==='2,3','a beginner is not held to the 80 % rule');
 /* mobility: zones, not minutes "for everything" */
 const P=m=>F.plan({sports:['strength'],goal:'muscle',place:'big',mobility:m},TODAY);
 const mo=P(['hips','ankles']);
 must(hy.mobility===null&&P([]).mobility===null&&P(true).mobility===null&&P(['nose']).mobility===null,'mobility is there only when a zone is chosen');
 must(mo.mobility.zones.join()==='hips,ankles'&&mo.mobility.when==='after','mobility: the zones asked for, after the session');
 must(mo.program.per===3&&mo.mobility.each===4&&mo.mobility.mins===8&&mo.mobility.week===12,'three days (the default): 4 min a zone a session, 8 min a session, 12 min a zone a week');
 {const m4=F.plan({sports:['strength'],goal:'muscle',place:'big',n:{strength:4},mobility:['hips','ankles']},TODAY);
  must(m4.program.per===4&&m4.mobility.each===3&&m4.mobility.mins===6&&m4.mobility.week===12,'four days: 3 min a zone a session, 6 min a session, 12 min a zone a week')}
 must(F.mobilityOf(['hips'],2).each===4&&F.mobilityOf(['hips'],2).week===8,'two days: capped at 4 min a session');
 must(F.mobilityOf(['hips'],3).each===4&&F.mobilityOf(['hips'],6).each===2&&F.mobilityOf(['hips'],6).week===12,'three days 4 min, six days 2 min');
 must(F.mobList(['hips','ankles','hams']).join()==='hips,ankles'&&F.mobList(['hips','hips']).join()==='hips','two zones at most, each once');
 must(F.mobTap(['hips'],'hips').length===0&&F.mobTap(['hips','ankles'],'hams').join()==='hips,ankles'&&F.mobTap(['hips'],'').length===0,'a tap adds, removes, and never makes a third');
 must(JSON.stringify(Object.assign({},mo,{mobility:null}))===JSON.stringify(hy),'mobility changed something besides itself');
 must(F.plan({sports:['strength'],goal:'muscle',place:'home'},TODAY).program.mobSuggest===true&&hy.program.mobSuggest===false,'suggested to those who train with body weight alone, and only to them')
  must(F.goalsFor({sports:['none']}).join()==='muscle,lose,recomp,health','goals for a starter');
  must(F.goalGroups({sports:['run']}).map(g=>g.id).join()==='body,perform,health','three groups with an endurance sport');
  const m=g=>F.plan({sports:['strength'],goal:g,bday:'2010-03-01',place:'big'},TODAY).food;
  must(m('lose').phase==='maintain'&&m('lose').recomp&&m('lose').swapped,'a minor asking for a cut is not given a recomposition');
  must(m('muscle').phase==='bulk'&&!m('muscle').swapped,'a minor is kept from a bulk');
  must(m('recomp').recomp&&m('keep').phase==='maintain'&&!m('keep').recomp,'a minor: recomposition and maintenance as asked');
  must(F.goalsFor({sports:['strength'],bday:'2010-03-01'}).join()===F.goalsFor({sports:['strength']}).join(),'age changes which goals are offered');
  must(F.plan({sports:['strength'],goal:'lose',bday:'2008-12-10',place:'big'},TODAY).food.phase==='cut','eighteen today and still kept from a cut');
  /* age on the day before the birthday and on it: 11 Dec 1990 -> 35, 10 Dec 1990 -> 36, worked out on a calendar */
  must(F.age('1990-12-11','2026-12-10')===35&&F.age('1990-12-10','2026-12-10')===36,'age on the day before and on the birthday');
  must(F.program({place:'home',have:['dumbbell','bench']},3).id==='db4'&&F.program({place:'home',have:[]},3).id==='bw3'&&F.program({place:'street',have:['pullbar','dipbars']},4).id==='yard4','home programmes by what is there');
  if(e.length)throw new Error(e.join('; '));
});

t('the emphasis lists are still the app\'s own (domain/programs.js)',function(){
  const src=fs.readFileSync(path.join(ROOT,'public','js','domain','programs.js'),'utf8');
  const blk=src.slice(src.indexOf('const FOCUS={'),src.indexOf('const roleMuscle')), keys=(blk.match(/^  ([a-z]+):\{n:'/gm)||[]).map(x=>x.trim().split(':')[0]);
  const base=(src.match(/const SPEC_BASE=\{([^}]*)\}/)||['',''])[1].split(',').map(x=>x.split(':')[0].trim());
  if(keys.join()!==F.FOCUS.join())throw new Error('FOCUS '+keys.join()+' vs '+F.FOCUS.join());
  if(base.join()!==F.FOCUS_BASE.join())throw new Error('FOCUS_BASE '+base.join()+' vs '+F.FOCUS_BASE.join());
});

/* The people: their answers as walk.js gives them, and what onboarding.md 4.4 says they get —
   [who, screens, week, compromises, strength program, food], copied from the table by hand. */
const ANSWERS={
 'Новачок у залі, масонабір':{sports:['strength'],goal:'muscle',level:{strength:'new'},place:'big',mins:{strength:60},sex:'m',bday:'2001-05-14',height:180,weight:72},
 'Досвідчений, зал, сушка':{sports:['strength'],goal:'lose',level:{strength:'adv'},place:'big',mins:{strength:60},sex:'m',bday:'1991-03-02',height:182,weight:88},
 'Зал 4 + плавання 3, масонабір, двічі на день':{sports:['strength','swim'],goal:'muscle',level:{strength:'mid',endur:'mid'},place:'big',n:{strength:4,swim:3},perDay:2,sex:'m',bday:'1992-07-21',height:183,weight:84},
 'Зал 5 + вело 2, рекомпозиція':{sports:['strength','bike'],goal:'recomp',level:{strength:'adv',endur:'mid'},place:'big',n:{strength:5,bike:2},perDay:2,sex:'m',bday:'1990-01-30',height:178,weight:80},
 'Усього потроху: зал 3, біг 2, вело 1, плавання 1':{sports:['strength','run','bike','swim'],goal:'keep',level:{strength:'mid',endur:'mid'},place:'small',n:{strength:3,run:2,bike:1,swim:1},perDay:2},
 'Дім із гантелями, схуднення, 3 × до 30 хв':{sports:['strength'],goal:'lose',level:{strength:'new'},place:'home',have:['dumbbell','bench','bands'],n:{strength:3},mins:{strength:20},sex:'f',bday:'1994-08-20',height:166,weight:74},
 'Вдома без обладнання, підтримка':{sports:['strength'],goal:'keep',level:{strength:'mid'},place:'home',have:[],sex:'f',bday:'1988-01-09',height:170,weight:61},
 'Вулиця: турнік і бруси, рекомпозиція':{sports:['strength'],goal:'recomp',level:{strength:'mid'},place:'street',n:{strength:4}},
 'Бігунка, півмарафон, 4 бігові + 2 силові':{sports:['run','strength'],goal:'perform',level:{endur:'mid',strength:'new'},event:{kind:'half',date:'2027-04-18'},place:'big',n:{run:4,strength:2},sex:'f',bday:'1993-06-30',height:168,weight:58},
 'Велосипедист, результат, без силових':{sports:['bike'],goal:'perform',level:{endur:'adv'},event:null,sex:'m',bday:'1985-10-11',height:178,weight:71},
 'Тріатлет 3/3/3 + 2 силові, двічі на день':{sports:['swim','bike','run','strength'],goal:'perform',level:{endur:'adv',strength:'mid'},event:{kind:'703',date:'2027-06-12'},place:'big',n:{swim:3,bike:3,run:3,strength:2},perDay:2,sex:'m',bday:'1989-02-27',height:184,weight:77},
 'Довголіття, 54 роки, з нуля, дім із гантелями':{sports:['none'],goal:'health',place:'home',have:['dumbbell'],sex:'m',bday:'1972-04-03',height:176,weight:86},
 'Скинути вагу, з нуля, зал':{sports:['none'],goal:'lose',place:'big',sex:'f',bday:'1997-11-15',height:164,weight:82},
 'Пловчиня для здоровʼя':{sports:['swim'],goal:'health',level:{endur:'mid'},place:'home',have:['bands'],sex:'f',bday:'1979-07-07',height:171,weight:66},
 'Бігун, хоче ще й мʼязи':{sports:['run'],goal:'muscle',level:{endur:'mid'},place:'big',sex:'m',bday:'1996-09-09',height:181,weight:70},
 'Лише вихідні й середа: зал 3 + біг 3':{sports:['strength','run'],goal:'keep',level:{strength:'mid',endur:'mid'},place:'big',n:{strength:3,run:3},free:[0,0,1,0,0,1,1],perDay:2},
 'Лише йога й футбол («Інше»), схуднення':{sports:['other'],goal:'lose',sex:'m',bday:'1990-12-01',height:179,weight:95},
 'Зал 4 дні, масонабір, акцент на груди й спину':{sports:['strength'],goal:'muscle',level:{strength:'mid'},place:'big',n:{strength:4},focus:['chest','back'],sex:'m',bday:'1994-05-20',height:182,weight:80},
 'Зал 3 дні, сила, з мобільністю':{sports:['strength'],goal:'strong',level:{strength:'mid'},place:'big',n:{strength:3},mobility:['hips','ankles'],sex:'f',bday:'1990-08-02',height:168,weight:62},
 'Пропустив усе після першого екрана':{sports:['strength']},
 '16 років, хоче «сушку»':{sports:['strength'],goal:'lose',level:{strength:'new'},place:'big',sex:'m',bday:'2010-03-01',height:175,weight:70}};
const DOC=[
  ['Новачок у залі, масонабір','6','Пн сила Full Body; Чт сила Full Body; Сб сила Full Body','—','fb3 × 3 · до 14 сетів','масонабір'],
  ['Досвідчений, зал, сушка','6','Вт сила Upper; Чт сила Lower; Пт сила Upper; Нд сила Lower','—','ul4 × 4 · до 14 сетів','сушка'],
  ['Зал 4 + плавання 3, масонабір, двічі на день','6','Пн плав. довге; Вт сила Lower; Ср сила Upper; Чт плав. легке; Пт сила Lower → плав. легке; Нд сила Upper','—','ul4 × 4','масонабір'],
  ['Зал 5 + вело 2, рекомпозиція','6','Пн сила Lower; Вт сила Upper; Ср вело легке; Чт сила Lower; Пт сила Upper; Нд сила Upper → вело легке','—','ul4 × 5','рекомпозиція'],
  ['Усього потроху: зал 3, біг 2, вело 1, плавання 1','6','Пн сила Full Body → плав. легке; Вт біг легке; Ср вело легке; Чт сила Full Body; Пт біг легке; Сб сила Full Body','—','fb3 × 3','підтримка'],
  ['Дім із гантелями, схуднення, 3 × до 30 хв','6','Пн сила Full Body; Чт сила Full Body; Сб сила Full Body','—','db4 × 3 · до 3 сетів','сушка'],
  ['Вдома без обладнання, підтримка','6','Пн сила Full Body; Чт сила Full Body','—','bw3 × 2','підтримка'],
  ['Вулиця: турнік і бруси, рекомпозиція','6','Вт сила Upper; Чт сила Lower; Пт сила Upper; Нд сила Lower','—','yard4 × 4','рекомпозиція'],
  ['Бігунка, півмарафон, 4 бігові + 2 силові','7','Пн біг легке; Вт біг швидке; Ср сила Full Body; Чт біг легке; Сб біг довге; Нд сила Full Body','—','fb3 × 2','підтримка'],
  ['Велосипедист, результат, без силових','6','Пн вело легке; Вт вело швидке; Ср вело легке; Чт вело швидке; Сб вело довге','—','—','підтримка'],
  ['Тріатлет 3/3/3 + 2 силові, двічі на день','7','Пн плав. довге → вело легке; Вт біг швидке; Ср сила Full Body → плав. швидке; Чт вело швидке → біг легке; Сб вело довге → плав. легке; Нд біг довге → сила Full Body','R4 R7','fb3 × 2','підтримка'],
  ['Довголіття, 54 роки, з нуля, дім із гантелями','5','Пн сила Full Body; Чт сила Full Body','—','db4 × 2','підтримка'],
  ['Скинути вагу, з нуля, зал','5','Пн сила Full Body; Чт сила Full Body','—','fb3 × 2','сушка'],
  ['Пловчиня для здоровʼя','6','Пн сила Full Body; Вт плав. легке; Чт сила Full Body; Пт плав. легке','—','bw3 × 2','підтримка'],
  ['Бігун, хоче ще й мʼязи','6','Пн сила Full Body; Вт біг легке; Чт сила Full Body; Пт біг легке; Сб сила Full Body','—','fb3 × 3','масонабір'],
  ['Лише вихідні й середа: зал 3 + біг 3','6','Ср сила Full Body → біг легке; Сб сила Full Body → біг довге; Нд сила Full Body → біг легке','R4 R9 R2','fb3 × 3','підтримка'],
  ['Лише йога й футбол («Інше»), схуднення','3','без плану тренувань','—','—','сушка'],
  ['Зал 4 дні, масонабір, акцент на груди й спину','6','Вт сила Upper; Чт сила Lower; Пт сила Upper; Нд сила Lower','—','ul4 × 4 · акцент: груди + спина','масонабір'],
  ['Пропустив усе після першого екрана','6','Пн сила Full Body; Чт сила Full Body','—','fb3 × 2','підтримка'],
  ['16 років, хоче «сушку»','6','Пн сила Full Body; Чт сила Full Body; Сб сила Full Body','—','fb3 × 3','рекомпозиція (до 18 — замість сушки)']];/* The pairs that hold on four days (onboarding.md 5: "усі, крім тих, що нарізно"): chest + back is one. */
G("obUseFits((l,per)=>!(l.join()==='chest,arms'||l.join()==='back,arms'||l.join()==='back,delts'||l.join()==='legs,glutes'))");
t('the twenty people of onboarding.md 4.4 get what the table says',function(){
  const D=['Пн','Вт','Ср','Чт','Пт','Сб','Нд'],SN={strength:'сила',run:'біг',bike:'вело',swim:'плав.'},K={full:'Full Body',upper:'Upper',lower:'Lower',push:'Push',pull:'Pull',legs:'Legs',easy:'легке',hard:'швидке',long:'довге'};
  const Z={necktraps:'шия і трапеції',chest:'груди',back:'спина',delts:'дельти',arms:'руки',legs:'ноги',glutes:'сідничні'};
  const bad=[];
  for(const [who,screens,week,note,prog,food] of DOC){
    const a=ANSWERS[who]; if(!a){bad.push('no answers for '+who);continue}
    const p=F.path(a),pl=F.plan(a,TODAY);
    const wk=pl.week?pl.week.days.map((L,d)=>L.length?D[d]+' '+L.map(s=>SN[s.sport]+' '+K[s.kind]).join(' → '):'').filter(Boolean).join('; '):'без плану тренувань';
    const nt=pl.week?pl.week.notes.filter(n=>/^R/.test(n.rule)&&n.what!=='double').map(n=>n.rule).filter((v,i,A)=>A.indexOf(v)===i).join(' '):'';
    const pg=pl.program?pl.program.id+' × '+pl.program.per+(pl.program.cap?' · до '+pl.program.cap+' сетів':'')+(pl.program.style==='strength'?' · стиль: сила':'')+(pl.mobility?' · мобільність '+pl.mobility.mins+' хв':'')+(pl.program.focus.length?' · акцент: '+pl.program.focus.map(k=>Z[k]).join(' + '):''):'—';
    const fd=(pl.food.recomp?'рекомпозиція':{bulk:'масонабір',cut:'сушка',maintain:'підтримка'}[pl.food.phase])+(pl.food.swapped?' (до 18 — замість сушки)':'');
    const got=[String(p.length),wk,nt||'—',pg,fd], want=[screens,week,note,prog,food];
    ['screens','week','compromises','program','food'].forEach((k,i)=>{if(got[i]!==want[i])bad.push(who+' — '+k+': got "'+got[i]+'", the table says "'+want[i]+'"')});
  }
  if(bad.length)throw new Error(bad.length+':\n    '+bad.join('\n    '));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
