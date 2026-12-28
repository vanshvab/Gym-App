/* OVERHUMAN — small faults the review of 28 Dec found on More, in Settings and on an exercise's page:
     - «1 тижнів поспіль», «3 тижнів поспіль»: a number and its word did not agree;
     - blocked notifications read "Blocked" in Settings and "Off" in Access and privacy;
     - two (i) texts on HRV disagreed, and one said the higher the better: only one's own usual counts;
     - an exercise's history was headed "12 sessions" under "All time: 14", the list being cut at 12;
     - the best estimated 1RM had one date in Records and another in Bests.

     node test/more-review-faults.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
function is(got,want,n){const a=JSON.stringify(got),b=JSON.stringify(want);if(a===b){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': got '+a+', want '+b)}}

/* Written by hand from the grammar of each language. */
const WEEKS={en:{0:'weeks in a row',1:'week in a row',3:'weeks in a row',5:'weeks in a row',21:'weeks in a row'},
  uk:{0:'тижнів поспіль',1:'тиждень поспіль',3:'тижні поспіль',5:'тижнів поспіль',21:'тиждень поспіль'}};
const WORKOUTS={en:{0:'workouts',1:'workout',3:'workouts',5:'workouts',21:'workouts'},
  uk:{0:'тренувань',1:'тренування',3:'тренування',5:'тренувань',21:'тренування'}};
const SAID={
  en:[['supp.card.low',{name:'X',n:1},'X: about 1 day left — time to buy more'],['supp.sched.every',{n:3},'every 3 days'],['sfree.soloSub',{n:8},'You pick the day, 8 weeks'],
    ['obn.vSets',{n:1},'≈ 1 set'],['prog.setsFromTo',{from:0,n:1},'0 → 1 set'],['year.b_long',{n:21,max:16},'The cut would last 21 weeks in a row, and the limit is 16. Shorten it or split it with maintenance.']],
  uk:[['supp.card.low',{name:'X',n:1},'X: лишилось приблизно на 1 день — час докупити'],['supp.card.low',{name:'X',n:3},'X: лишилось приблизно на 3 дні — час докупити'],
    ['supp.sched.every',{n:3},'раз на 3 дні'],['supp.sched.every',{n:7},'раз на 7 днів'],['sfree.soloSub',{n:22},'День обираєш ти, 22 тижні'],
    ['sfree.reps',{run:'1 хв',walk:'2 хв',n:3},'1 хв біг, 2 хв ходьба, 3 рази'],['sfree.reps',{run:'1 хв',walk:'2 хв',n:8},'1 хв біг, 2 хв ходьба, 8 разів'],
    ['obn.vSets',{n:22},'≈ 22 сети'],['prog.blockCalc',{n:4,plan:5},'Розрахункова довжина — 4 тижні; у плані — 5.'],['prog.setsFromTo',{from:8,n:12},'8 → 12 сетів'],
    ['prog.setsFromTo',{from:2,n:3},'2 → 3 сети'],['prog.noRirSets',{n:1},'Без RIR: 1 сет — він не оцінюється.'],['imp.undoWhat',{n:3},'Приберу 3 тренування з цього файлу.'],
    ['coach.dhvPlan',{muscle:'Груди',n:'12,5',over:'1,5'},'Груди: 12,5 сета, на 1,5 більше за межу.'],['year.b_long',{n:21,max:16},'Сушка триватиме 21 тиждень поспіль, а межа 16. Скороти її або розділи підтримкою.'],
    ['year.b_long',{n:23,max:16},'Сушка триватиме 23 тижні поспіль, а межа 16. Скороти її або розділи підтримкою.']]};
const WORD={en:{denied:'Blocked',off:'Off'},uk:{denied:'Заборонено',off:'Вимкнено'}};

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{serviceWorkers:'block'},wire:async p=>{
      await p.route('**/api/**',r=>r.abort());
      /* the phone's own answer about notifications, as the browser reports it */
      await p.addInitScript(()=>{window.__perm='default';Object.defineProperty(Notification,'permission',{configurable:true,get:()=>window.__perm})});
    }});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);

    for(const n of [0,1,3,5,21]){
      const got=await ev(n=>{weekStreak=function(){return n};const all=ST.sessions;ST.sessions=Array.from({length:n},(_,i)=>Object.assign({},all[i%all.length],{id:'p'+i}));
        NAV=[];TAB='me';render();const r=[...document.querySelectorAll('.mestats>div')].slice(0,2).map(d=>[d.querySelector('b').innerText,d.querySelector('span').innerText.toLowerCase()]);
        ST.sessions=all;return r},n);
      is(got,[[String(n),WORKOUTS[lang][n]],[String(n),WEEKS[lang][n]]],lang+' More: '+n+' and its words agree');
    }
    for(const [k,p,want] of SAID[lang])is(await ev(a=>t(a[0],a[1]),[k,p]),want,lang+' '+k+' with '+JSON.stringify(p.n));

    for(const perm of ['denied','default']){
      const got=await ev(async perm=>{window.__perm=perm;const val=sel=>{const e=document.querySelector(sel);return e?e.innerText.trim().split('\n').pop().trim():null};
        NAV=[];TAB='me';go('settings');const a=val('#p_notif');NAV=[];go('access');const b=val('[onclick="notifSheet()"]');return[a,b]},perm);
      const w=WORD[lang][perm==='denied'?'denied':'off'];
      is(got,[w,w],lang+' notifications, '+(perm==='denied'?'blocked by the phone':'not switched on')+': Settings and Access say one word');
    }

    const hrv=await ev(()=>{const read=()=>document.querySelector('#scrim').innerText;recInfo('hrv');const a=read();closeSheet();abbrSheet('HRV');const b=read();closeSheet();
      return{a,b,one:t('ready.hrvText')}});
    is([hrv.a.includes(hrv.one),hrv.b.includes(hrv.one)],[true,true],lang+' HRV: both (i) read one text');
    is(/higher is better|чим вище/i.test(hrv.a+hrv.b),false,lang+' HRV: nowhere "the higher the better"');

    /* the movement of the review, benched on 14 days; its best estimate, 100 kg × 9 (100 × (1 + 9/30) = 130 kg), done on two of them */
    const ex=await ev(()=>{
      const id='s_bench_press', day=i=>addDays(today(),-3*(i+1)), at=[4,5];
      ST.sessions=Array.from({length:14},(_,i)=>({id:'h'+i,date:day(i),dayName:'A',durationMin:60,entries:[{exId:id,sets:[at.includes(i)?{w:100,reps:9,done:true}:{w:90,reps:8,done:true}]}]}));
      if(!exById(id))return{no:id};
      NAV=[];go('ex',{id});
      const txt=s=>{const e=document.querySelector(s);return e?e.innerText:''};
      const out={first:exDay(day(5)),later:exDay(day(4)),rec:txt('.exbest [data-k="best1"]'),best:txt('.exbests [data-k="e1"]'),all:txt('.exlife [data-k="n"] b'),head:txt('#exhist')};
      exHistSet(1);out.rows=document.querySelectorAll('[onclick^="exHistOne("]').length;return out});
    is(ex.no,undefined,lang+' the bench press is in the catalogue');
    is([ex.rec.includes(ex.first),ex.best.includes(ex.first),ex.best.includes(ex.later)],[true,true,false],lang+' exercise: the best 1RM has one date in Records and in Bests, the day it was first done');
    is([ex.best.includes('130'),ex.rec.includes('130')],[true,true],lang+' exercise: and one figure, 130 kg');
    is([ex.all,ex.head.trim().split(/\s/)[0],ex.rows],['14','14',14],lang+' exercise: History is headed with every session, and opens to every one');
    /* A toast's detail stands on two lines and the rest is cut: a path that does not fit names no place. */
    await P.page.setViewportSize({width:375,height:667});
    const cut=await ev(()=>{const out=[];
      [[t('account.done'),{kind:'ok',sub:t('account.doneSub')}],[t('garmin.sendNoConn'),{kind:'warn'}],
       [tr('Тренувань з імпорту без назв вправ')+': 12',{kind:'warn',sub:t('nd.ioBroken'),action:{label:tr('Відкрити'),fn:()=>{}}}]].forEach(a=>{
        toast(a[0],a[1]);const b=document.querySelector('#island .ibody');
        if(!b||!b.clientHeight)out.push('no toast: '+a[0]);else if(b.scrollHeight>b.clientHeight+1)out.push(b.innerText)});
      return out});
    is(cut,[],lang+' toasts: the place they name is read whole on an iPhone SE');
    is(P.errors,[],lang+' no page errors');
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n'+pass+' passed, 1 failed');process.exit(1)});
