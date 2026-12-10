/* Walks every combination of answers through flow.js, and the named people one by one.
   node walk.js          the invariants over every combination, then the people
   node walk.js --md     the people as a markdown table for onboarding.md */
const F=require('./flow.js'),S=require('./stations.js');
const fail=[];const must=(c,m)=>{if(!c&&fail.length<30)fail.push(m)};
const subsets=xs=>xs.reduce((r,x)=>r.concat(r.map(s=>s.concat([x]))),[[]]).filter(s=>s.length);
const sportSets=subsets(['strength','run','bike','swim','other']).concat([['none']]);
/* which pairs of zones the app's program logic carries — read off the app by focus-table.js when --repo is given */
let PAIRS=null; const PROBE=[['chest','back'],['chest','arms'],['back','delts'],['arms','legs'],['necktraps','chest'],['legs','glutes']];
{const i=process.argv.indexOf('--repo'); if(i>0){PAIRS=JSON.parse(require('child_process').execFileSync('node',[require('path').join(__dirname,'focus-table.js'),'--repo',process.argv[i+1],'--json'],{maxBuffer:1<<26}).toString());
  F.useFits((l,per)=>{const k=F.FOCUS.filter(z=>l.indexOf(z)>=0).join('+');return !!(PAIRS.days[per]&&PAIRS.days[per].by[k]&&PAIRS.days[per].by[k].ok)})}}
let n=0,maxLen=0;const lens={};
for(const sports of sportSets)for(const goal of F.goalsFor({sports}))for(const lv of ['new','mid','adv'])for(const place of Object.keys(S.PRESET))for(const perDay of [undefined,1,2,3])for(const free of [undefined,[1,1,1,1,1,0,0],[1,0,1,0,1,1,0]]){
  const a={sports,goal,level:{strength:lv,endur:lv},place,have:S.PRESET[place],perDay,free};
  const p=F.path(a),pl=F.plan(a,'2026-12-10');n++;maxLen=Math.max(maxLen,p.length);lens[p.length]=(lens[p.length]||0)+1;
  const tag=JSON.stringify({sports,goal,lv,place,perDay,free});
  must(p[0]==='sports'&&p[1]==='goal'&&p[p.length-1]==='body','path ends: '+tag);
  must(p.length<=7,'more than seven screens: '+tag);must(new Set(p).size===p.length,'a screen twice: '+tag);
  let id='sports',steps=0;while(id!=='plan'&&steps<20){const nx=F.next(a,id);must(nx==='plan'||F.prev(a,nx)===id,'back is not the inverse at '+id+': '+tag);id=nx;steps++}
  must(id==='plan','never arrives: '+tag);
  /* an emphasis changes the program's focus and nothing else: not the path, the week, the food */
  {const strip=o=>JSON.stringify(o,(k,v)=>k==='focus'?undefined:v), W=x=>F.plan(Object.assign({},a,{focus:x}),'2026-12-10');
   const f=W(['chest']), g=W('no-such'), h=W(['chest','arms','legs']), d=W(['chest','chest']), old=W('chest');
   must(strip(f)===strip(pl)&&F.path(Object.assign({},a,{focus:['chest']})).join()===p.join(),'an emphasis moved something besides the program: '+tag);
   must(!pl.program||pl.program.focus.length===0,'an emphasis nobody chose: '+tag);
   must(!f.program||(f.program.focus.join()==='chest')===f.program.focusable,'an emphasis offered and not taken, or taken where it is not written: '+tag);
   must(!g.program||g.program.focus.length===0,'an unknown emphasis kept: '+tag);
   must(!h.program||h.program.focus.length<=F.FOCUS_MAX,'more zones than an emphasis can hold: '+tag);
   must(!d.program||d.program.focus.length<=1,'the same zone twice: '+tag);
   must(!old.program||old.program.focus.join()===f.program.focus.join(),'a single key (the earlier form of the answer) read differently from a list: '+tag);
   must(!pl.program||pl.program.focusable===(pl.program.style==='hypertrophy'&&F.FOCUS_BASE.indexOf(pl.program.id)>=0&&pl.program.per>=2),'emphasis offered on the wrong program: '+tag);
   if(PAIRS&&f.program&&f.program.focusable)for(const pr of PROBE){const q=W(pr).program.focus, fit=PAIRS.days[f.program.per].by[pr.join('+')].ok;
     must(fit?q.join()===pr.join():q.join()===pr[0],'a pair kept against the program logic, or dropped though it fits: '+pr.join('+')+' on '+f.program.per+' days')}}
  const asksWeek=p.indexOf('week')>=0;
  must(asksWeek===!!pl.week,'a week without its question, or the question without a week: '+tag);
  if(pl.week){
    const flat=[].concat.apply([],pl.week.days), sd=pl.week.days.filter(L=>L.some(s=>s.sport==='strength')).length;
    must(flat.length>0,'an empty week: '+tag);
    must(!F.strengthIn(a)||sd>0,'strength promised and given no day: '+tag);
    must(F.strengthIn(a)||sd===0,'strength nobody asked for: '+tag);
    must(!sd||!!pl.program,'strength days with no programme: '+tag);
    must(!pl.program||p.indexOf('place')>=0,'a programme without asking where: '+tag);
    {const room=pl.cfg.days.filter(Boolean).length*pl.cfg.perDay, kinds=F.endur(a).length+(F.strengthIn(a)?1:0)+(F.grows(a)||a.goal==='strong'?1:0);   // two strength days are kept for muscle, recomposition and strength
     if(room>=kinds)F.endur(a).forEach(s=>must(flat.some(x=>x.sport===s),'a chosen sport with no session: '+s+' '+tag))}
    if(F.grows(a))must(sd>=2||(free&&free.filter(Boolean).length<2),'a muscle goal with fewer than two strength days: '+tag);
    /* what is proposed untouched never breaks the hard rules */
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
must(F.goalsFor({sports:['strength']}).join()==='muscle,lose,recomp,keep,strong,health','goals for a lifter');
must(F.goalsFor({sports:['run']}).indexOf('strong')<0,'strength as a goal offered to someone who does not lift');
must(F.goalsFor({sports:['run','strength']}).join()==='muscle,lose,recomp,keep,strong,perform,health','both results for one who lifts and runs');
{const st=F.plan({sports:['strength'],goal:'strong',place:'big',focus:['chest']},'2026-12-10'), hy=F.plan({sports:['strength'],goal:'muscle',place:'big'},'2026-12-10');
 must(st.program.style==='strength'&&hy.program.style==='hypertrophy','the style follows the goal');
 must(!st.program.focusable&&st.program.focus.length===0,'an emphasis — a way to grow a zone — offered in the strength style');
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
 /* the accepted time rule, on the note's own worked examples (time-rule-t38) — numbers written from the note */
 must(F.setsIn(45)===8&&F.setsIn(60)===11&&F.setsIn(90)===18,'time: a mixed day holds 8 sets in 45 min, 11 in 60, 18 in 90');
 must(F.setsIn(30,F.TIME.isolation)===7&&F.setsIn(30,F.TIME.compound)===3,'time: 30 min is 7 single-joint sets or 3 compound ones');
 must(F.sessionMins({compound:9,isolation:9})===89,'time: nine compound and nine single-joint sets take 8 + 54 + 27 = 89 min');
 must(F.sessionMins({compound:3})-F.sessionMins({})===18&&F.sessionMins({isolation:3})-F.sessionMins({})===9,'time: three compound sets free 18 min, three single-joint sets 9');
 must(F.setsIn(8)===0&&F.setsIn(5)===0,'time: nothing fits in the warm-up');
 {const c=m=>F.plan({sports:['strength'],goal:'muscle',place:'big',mins:{strength:m}},'2026-12-10').program.cap;
  must(c(20)===3&&c(30)===6&&c(45)===9&&c(60)===14&&c(90)===20,'time: the caps by range are 3 · 6 · 9 · 14 · 20, got '+[20,30,45,60,90].map(c).join(' · '))}
 /* mobility: zones, not minutes "for everything" */
 const P=m=>F.plan({sports:['strength'],goal:'muscle',place:'big',mobility:m},'2026-12-10');
 const mo=P(['hips','ankles']);
 must(hy.mobility===null&&P([]).mobility===null&&P(true).mobility===null&&P(['nose']).mobility===null,'mobility is there only when a zone is chosen');
 must(mo.mobility.zones.join()==='hips,ankles'&&mo.mobility.when==='after','mobility: the zones asked for, after the session');
 must(mo.program.per===3&&mo.mobility.each===4&&mo.mobility.mins===8&&mo.mobility.week===12,'three days (the default): 4 min a zone a session, 8 min a session, 12 min a zone a week');
 {const m4=F.plan({sports:['strength'],goal:'muscle',place:'big',n:{strength:4},mobility:['hips','ankles']},'2026-12-10');
  must(m4.program.per===4&&m4.mobility.each===3&&m4.mobility.mins===6&&m4.mobility.week===12,'four days: 3 min a zone a session, 6 min a session, 12 min a zone a week')}
 must(F.mobilityOf(['hips'],2).each===4&&F.mobilityOf(['hips'],2).week===8,'two days: capped at 4 min a session');
 must(F.mobilityOf(['hips'],3).each===4&&F.mobilityOf(['hips'],6).each===2&&F.mobilityOf(['hips'],6).week===12,'three days 4 min, six days 2 min');
 must(F.mobList(['hips','ankles','hams']).join()==='hips,ankles'&&F.mobList(['hips','hips']).join()==='hips','two zones at most, each once');
 must(F.mobTap(['hips'],'hips').length===0&&F.mobTap(['hips','ankles'],'hams').join()==='hips,ankles'&&F.mobTap(['hips'],'').length===0,'a tap adds, removes, and never makes a third');
 must(JSON.stringify(Object.assign({},mo,{mobility:null}))===JSON.stringify(hy),'mobility changed something besides itself');
 must(F.plan({sports:['strength'],goal:'muscle',place:'home'},'2026-12-10').program.mobSuggest===true&&hy.program.mobSuggest===false,'suggested to those who train with body weight alone, and only to them')}
must(F.goalsFor({sports:['none']}).join()==='muscle,lose,recomp,health','goals for a starter');
must(F.goalGroups({sports:['run']}).map(g=>g.id).join()==='body,perform,health','three groups with an endurance sport');
must(F.plan({sports:['strength'],goal:'lose',bday:'2010-03-01',place:'big'},'2026-12-10').food.phase==='maintain','a minor on a cut');
/* the two lists flow.js keeps are the app's own: --repo reads them off domain/programs.js */
{const i=process.argv.indexOf('--repo'); if(i>0){const src=require('fs').readFileSync(require('path').join(process.argv[i+1],'public/js/domain/programs.js'),'utf8');
  const blk=src.slice(src.indexOf('const FOCUS={'),src.indexOf('const roleMuscle')), keys=(blk.match(/^  ([a-z]+):\{n:'/gm)||[]).map(x=>x.trim().split(':')[0]);
  const base=(src.match(/const SPEC_BASE=\{([^}]*)\}/)||['',''])[1].split(',').map(x=>x.split(':')[0].trim());
  must(keys.join()===F.FOCUS.join(),'FOCUS differs from the app: '+keys.join()+' vs '+F.FOCUS.join());
  must(base.join()===F.FOCUS_BASE.join(),'FOCUS_BASE differs from the app: '+base.join());
  console.log('emphasis lists match the app:',keys.length,'zones on',base.length,'programs')}}
{const m=g=>F.plan({sports:['strength'],goal:g,bday:'2010-03-01',place:'big'},'2026-12-10').food;
 must(m('lose').recomp&&m('lose').swapped,'a minor asking for a cut is not given a recomposition');
 must(m('muscle').phase==='bulk'&&!m('muscle').swapped,'a minor is kept from a bulk');
 must(m('recomp').recomp&&m('keep').phase==='maintain'&&!m('keep').recomp,'a minor: recomposition and maintenance as asked');
 must(F.goalsFor({sports:['strength'],bday:'2010-03-01'}).join()===F.goalsFor({sports:['strength']}).join(),'age changes which goals are offered');
 must(F.plan({sports:['strength'],goal:'lose',bday:'2008-12-10',place:'big'},'2026-12-10').food.phase==='cut','eighteen today and still kept from a cut')}
must(F.age('1990-12-11','2026-12-10')===35&&F.age('1990-12-10','2026-12-10')===36,'age on the day before and on the birthday');
must(F.program({place:'home',have:['dumbbell','bench']},3).id==='db4'&&F.program({place:'home',have:[]},3).id==='bw3'&&F.program({place:'street',have:['pullbar','dipbars']},4).id==='yard4','home programmes by what is there');

const P=[
 ['Новачок у залі, масонабір',{sports:['strength'],goal:'muscle',level:{strength:'new'},place:'big',mins:{strength:60},sex:'m',bday:'2001-05-14',height:180,weight:72}],
 ['Досвідчений, зал, сушка',{sports:['strength'],goal:'lose',level:{strength:'adv'},place:'big',mins:{strength:60},sex:'m',bday:'1991-03-02',height:182,weight:88}],
 ['Зал 4 + плавання 3, масонабір, двічі на день',{sports:['strength','swim'],goal:'muscle',level:{strength:'mid',endur:'mid'},place:'big',n:{strength:4,swim:3},perDay:2,sex:'m',bday:'1992-07-21',height:183,weight:84}],
 ['Зал 5 + вело 2, рекомпозиція',{sports:['strength','bike'],goal:'recomp',level:{strength:'adv',endur:'mid'},place:'big',n:{strength:5,bike:2},perDay:2,sex:'m',bday:'1990-01-30',height:178,weight:80}],
 ['Усього потроху: зал 3, біг 2, вело 1, плавання 1',{sports:['strength','run','bike','swim'],goal:'keep',level:{strength:'mid',endur:'mid'},place:'small',n:{strength:3,run:2,bike:1,swim:1},perDay:2}],
 ['Дім із гантелями, схуднення, 3 × до 30 хв',{sports:['strength'],goal:'lose',level:{strength:'new'},place:'home',have:['dumbbell','bench','bands'],n:{strength:3},mins:{strength:20},sex:'f',bday:'1994-08-20',height:166,weight:74}],
 ['Вдома без обладнання, підтримка',{sports:['strength'],goal:'keep',level:{strength:'mid'},place:'home',have:[],sex:'f',bday:'1988-01-09',height:170,weight:61}],
 ['Вулиця: турнік і бруси, рекомпозиція',{sports:['strength'],goal:'recomp',level:{strength:'mid'},place:'street',n:{strength:4}}],
 ['Бігунка, півмарафон, 4 бігові + 2 силові',{sports:['run','strength'],goal:'perform',level:{endur:'mid',strength:'new'},event:{kind:'half',date:'2027-04-18'},place:'big',n:{run:4,strength:2},sex:'f',bday:'1993-06-30',height:168,weight:58}],
 ['Велосипедист, результат, без силових',{sports:['bike'],goal:'perform',level:{endur:'adv'},event:null,sex:'m',bday:'1985-10-11',height:178,weight:71}],
 ['Тріатлет 3/3/3 + 2 силові, двічі на день',{sports:['swim','bike','run','strength'],goal:'perform',level:{endur:'adv',strength:'mid'},event:{kind:'703',date:'2027-06-12'},place:'big',n:{swim:3,bike:3,run:3,strength:2},perDay:2,sex:'m',bday:'1989-02-27',height:184,weight:77}],
 ['Довголіття, 54 роки, з нуля, дім із гантелями',{sports:['none'],goal:'health',place:'home',have:['dumbbell'],sex:'m',bday:'1972-04-03',height:176,weight:86}],
 ['Скинути вагу, з нуля, зал',{sports:['none'],goal:'lose',place:'big',sex:'f',bday:'1997-11-15',height:164,weight:82}],
 ['Пловчиня для здоровʼя',{sports:['swim'],goal:'health',level:{endur:'mid'},place:'home',have:['bands'],sex:'f',bday:'1979-07-07',height:171,weight:66}],
 ['Бігун, хоче ще й мʼязи',{sports:['run'],goal:'muscle',level:{endur:'mid'},place:'big',sex:'m',bday:'1996-09-09',height:181,weight:70}],
 ['Лише вихідні й середа: зал 3 + біг 3',{sports:['strength','run'],goal:'keep',level:{strength:'mid',endur:'mid'},place:'big',n:{strength:3,run:3},free:[0,0,1,0,0,1,1],perDay:2}],
 ['Лише йога й футбол («Інше»), схуднення',{sports:['other'],goal:'lose',sex:'m',bday:'1990-12-01',height:179,weight:95}],
 ['Зал 4 дні, масонабір, акцент на груди й спину',{sports:['strength'],goal:'muscle',level:{strength:'mid'},place:'big',n:{strength:4},focus:['chest','back'],sex:'m',bday:'1994-05-20',height:182,weight:80}],
 ['Зал 3 дні, сила, з мобільністю',{sports:['strength'],goal:'strong',level:{strength:'mid'},place:'big',n:{strength:3},mobility:['hips','ankles'],sex:'f',bday:'1990-08-02',height:168,weight:62}],
 ['Пропустив усе після першого екрана',{sports:['strength']}],
 ['16 років, хоче «сушку»',{sports:['strength'],goal:'lose',level:{strength:'new'},place:'big',sex:'m',bday:'2010-03-01',height:175,weight:70}]];
const D=['Пн','Вт','Ср','Чт','Пт','Сб','Нд'],SN={strength:'сила',run:'біг',bike:'вело',swim:'плав.'},K={full:'Full Body',upper:'Upper',lower:'Lower',push:'Push',pull:'Pull',legs:'Legs',easy:'легке',hard:'швидке',long:'довге'};
const rows=P.map(function(x){const a=x[1],p=F.path(a),pl=F.plan(a,'2026-12-10');must(p.length<=7,'person over seven: '+x[0]);
  const wk=pl.week?pl.week.days.map((L,d)=>L.length?D[d]+' '+L.map(s=>SN[s.sport]+' '+K[s.kind]).join(' → '):'').filter(Boolean).join('; '):'без плану тренувань';
  const broken=pl.week?pl.week.notes.filter(n=>/^R/.test(n.rule)&&n.what!=='double').map(n=>n.rule).filter((v,i,A)=>A.indexOf(v)===i).join(' '):'';
  return{who:x[0],screens:p.length,week:wk,note:broken||'—',prog:pl.program?pl.program.id+' × '+pl.program.per+(pl.program.cap?' · до '+pl.program.cap+' сетів':'')+(pl.program.style==='strength'?' · стиль: сила':'')+(pl.mobility?' · мобільність '+pl.mobility.mins+' хв':'')+(pl.program.focus.length?' · акцент: '+pl.program.focus.map(k=>({necktraps:'шия і трапеції',chest:'груди',back:'спина',delts:'дельти',arms:'руки',legs:'ноги',glutes:'сідничні'})[k]).join(' + '):''):'—',
    food:(pl.food.recomp?'рекомпозиція':{bulk:'масонабір',cut:'сушка',maintain:'підтримка'}[pl.food.phase])+(pl.food.swapped?' (до 18 — замість сушки)':''),open:pl.lead}});
if(process.argv.indexOf('--md')>=0){
  console.log('| Хто | Екранів | Тиждень | Компроміси | Програма сили | Харчування |\n|---|---|---|---|---|---|');
  rows.forEach(r=>console.log('| '+[r.who,r.screens,r.week,r.note,r.prog,r.food].join(' | ')+' |'));
}else{console.log('combinations walked:',n,'· longest path:',maxLen,'screens · by length:',JSON.stringify(lens));
  rows.forEach(r=>console.log(r.screens,r.who,'\n     ',r.week,'|',r.note,'|',r.prog,'|',r.food))}
console.log(fail.length?('FAILED '+fail.length+'\n'+fail.join('\n')):'0 failed');process.exit(fail.length?1:0);
