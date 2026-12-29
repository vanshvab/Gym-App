/* OVERHUMAN — supplements without medicines: what ends, when, and what must not be lost.

   Ivan, 24 Dec 2026: «ДОБАВКИ БЕЗ ЛІКІВ», «Записи не видаляти», «попередити в додатку щонайменше за 30 днів і ще раз
   перед вимкненням», and the same day «Нагадування треба»: a reminder stays, for a medicine too.
   Expected, by hand from those words:
     - an entry added today never gets a class, a check, a diary or an injection form;
     - an entry that had them keeps them until BOTH notices were read AND 30 days have passed: first read on day 0,
       the second is offered from day 23 (30 − 7), the last day of work is day 29, off on day 30;
     - whoever never opens the app loses nothing: the check goes on until the second notice is read;
     - the reminders sent to the server are the same, to the letter, before, during and after;
     - the diary is still in the state, in the backup, and can be deleted day by day;
     - ashwagandha and TUDCA cannot be added; somebody's own entry of them reminds on the same days at the same times.
       Bedtime 23:00 and an hour before it: 22:00; waking 07:30 and 45 minutes after it: 08:15 (as before the change). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1))
  .concat(['data/strings/supp.js','domain/supplements.js','domain/supp-safety.js']);
function boot(){
  const mem={};
  const ctx={console,Math,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},SHIFT:0,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  /* the clock of the page, moved by whole days */
  ctx.Date=class extends Date{constructor(...a){if(a.length)super(...a);else super(Date.now()+ctx.SHIFT*864e5)}static now(){return Date.now()+ctx.SHIFT*864e5}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  ctx.__api.day=n=>{ctx.SHIFT=n};
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* an entry as the app wrote it before 24 Dec */
const add=(A,n,info,o)=>A.suppSaveCustom(Object.assign({n,amount:null,unit:'mg',form:'injection',sched:{kind:'daily',start:A.today()},times:['09:00'],info},o||{}));
const pair=A=>{const a=add(A,'Reta',{cls:'glp1',status:'investigational'},{rotate:true}),b=add(A,'Lantus',{cls:'insulin',status:'rx'});return[a,b]};

t('an entry added today: no class, no check, no diary, no notice, whatever its name',function(){
  const A=boot();
  ['Ozempic','Insulin'].forEach(n=>add(A,n,undefined,{form:'other'}));
  is(A.suppCustom().map(d=>d.info),[null,null]);
  is([A.suppStackNotes(),A.suppOldItems().length,A.suppOldOn(),A.suppOldDue()],[[],0,false,0]);
  ok(!A.SUPP_FORMS_NEW.includes('injection'),'the injection form is offered');
});
t('before the notice is read everything works as it did, however long it takes',function(){
  const A=boot();pair(A);
  [0,45,200].forEach(n=>{A.day(n);is([A.suppOldOn(),A.suppOldDue(),A.suppStackNotes().map(x=>x.k)],[true,1,['hypoMix']],'day '+n)});
  is(A.suppStackNotes()[0].names,['Reta','Lantus']);
});
t('two of one class are still said, and one alone is silent',function(){
  const A=boot();add(A,'Reta',{cls:'glp1',status:'investigational'});is(A.suppStackNotes(),[]);
  add(A,'Ozempic',{cls:'glp1',status:'rx'});is(A.suppStackNotes().map(x=>x.k),['dupGlp1']);
});
t('30 days from the first notice, the second one in the last week, and off only after both',function(){
  const A=boot(),d=pair(A)[0];
  A.suppOldRead();is(A.suppOldDue(),0,'read');is(A.suppOldEnd(),A.addDays(A.today(),30));
  A.day(22);is(A.suppOldDue(),0,'day 22');A.day(23);is(A.suppOldDue(),2,'day 23');
  A.suppOldRead();A.day(29);is([A.suppOldOn(),A.suppStackNotes().length,A.suppNextSite(d.id)],[true,1,'abdL'],'day 29');
  A.day(30);is([A.suppOldOn(),A.suppOldDue(),A.suppStackNotes(),A.suppNextSite(d.id)],[false,0,[],null],'day 30');
});
t('away for the last week: the check does not go before the second notice is read',function(){
  const A=boot();pair(A);A.suppOldRead();
  A.day(60);is([A.suppOldOn(),A.suppOldDue(),A.suppStackNotes().length],[true,2,1]);
  A.suppOldRead();is([A.suppOldOn(),A.suppStackNotes().length],[false,0]);
});
t('two devices: the first notice answered on the other one 20 days later moves the end, and the second is shown again before it',function(){
  const A=boot();pair(A);A.suppOldRead();                       // this phone: day 0, the end is day 30
  A.day(25);A.suppOldRead();is(A.suppOldDue(),0,'both read here');
  A.ST.supps.oldSeen=A.addDays(A.today(),-5);                    // the sync brings the later answer: day 20, the end is day 50
  A.day(30);is([A.suppOldOn(),A.suppOldDue(),A.suppStackNotes().length],[true,0,1],'day 30');
  A.day(50);is([A.suppOldOn(),A.suppOldDue()],[true,2],'day 50: not off before it is read');
  A.suppOldRead();is([A.suppOldOn(),A.suppOldDue()],[false,0]);
});
t('the reminder of a medicine is the same to the letter before, during and after the notice',function(){
  const A=boot();pair(A);add(A,'Weekly',{cls:'glp1',status:'rx'},{sched:{kind:'every',every:7,start:A.today()}});
  const plan=()=>JSON.stringify(A.suppSchedule());
  const P={};[0,30,60].forEach(n=>{A.day(n);P[n]=plan();ok(JSON.parse(P[n]).filter(x=>x.name==='Reta').length===35,'35 days of Reta, day '+n)});
  A.day(0);A.suppOldRead();is(plan(),P[0],'after the first notice');
  A.day(30);A.suppOldRead();ok(!A.suppOldOn());is(plan(),P[30],'on the day the check ends');
  A.day(60);is(plan(),P[60],'a month later');
});
t('an entry changed after the end keeps its class, its form and the turn of its site as recorded',function(){
  const A=boot(),d=pair(A)[0];A.suppMark(d.id,A.today(),true);is(A.suppCustom()[0].si,0);
  A.suppOldRead();A.day(30);A.suppOldRead();
  const e=A.suppSaveCustom({n:'Reta',amount:2,unit:'mg',form:'injection',sched:d.sched,times:['10:00']},d.id);
  is([e.info,e.form,e.rotate,e.si,e.amount],[{cls:'glp1',status:'investigational'},'injection',true,0,2]);
});
t('the diary: a sign for a doctor is said while it works; a tick taken off is kept as false',function(){
  const A=boot(),d=pair(A)[0];
  A.suppFxSet(d.id,A.today(),'abdpain',true);A.suppFxSet(d.id,A.today(),'nausea',true);
  is(A.suppFxRed(d.id,A.today()),['abdpain'],'nausea usually passes');
  A.suppFxSet(d.id,A.today(),'abdpain',false);
  is(A.suppFxRed(d.id,A.today()),[]);is(A.ST.supps.fx[A.today()][d.id].abdpain,false);
});
t('the old records stay after the end, older than a year too, with a deleted entry\'s own, and go one day at a time',function(){
  const A=boot(),[d,b]=pair(A),day=n=>A.addDays(A.today(),n);
  const old=day(-500),y=day(-1),now=A.today();
  A.suppFxSet(d.id,old,'nausea',true);A.suppFxSet(d.id,y,'gall',true);A.suppFxSet(b.id,now,'hypo',true);
  A.suppOldRead();A.day(30);A.suppOldRead();A.suppDropCustom(b.id);
  is(A.suppFxDays().map(x=>[x.d,x.name,x.codes]),[[now,null,['hypo']],[y,'Reta',['gall']],[old,'Reta',['nausea']]]);
  A.suppFxDrop(d.id,y);is(A.suppFxDays(d.id).map(x=>x.d),[old]);
  is(A.ST.supps.fx[y][d.id].gall,false,'a value, so the deletion reaches the other device');
});
t('ashwagandha and TUDCA: not in the list, not addable, and somebody\'s own entry goes on as it was',function(){
  const A=boot();
  ok(!A.SUPPS.some(x=>/ashwagandha|tudca/.test(x.id)),'still in the ready list');
  A.suppAdd('ashwagandha');is(A.suppMine().length,0,'added again');
  /* as suppAdd stored them before the change; 5 days of ticks */
  A.ST.supps={stack:[{id:'ashwagandha',dose:'300–600 мг',time:'22:00',days:'all',auto:true},{id:'tudca',dose:'250 мг (1 капсула)',time:'08:15',days:'all',auto:true}],log:{},remind:true};
  for(let i=1;i<6;i++)A.suppMark('ashwagandha',A.addDays(A.today(),-i),true);
  const p=A.suppSchedule(),of=id=>p.filter(x=>x.id===id);
  is([of('ashwagandha').length,of('tudca').length],[35,35]);
  const weekday=x=>{const w=new Date(x.date+'T12:00:00').getDay();return w>0&&w<6};
  is([...new Set(of('ashwagandha').filter(weekday).map(x=>x.time))],[A.hmStr(A.hm(A.suppState().bed)-60)]);
  is([...new Set(of('tudca').filter(weekday).map(x=>x.time))],[A.hmStr(A.hm(A.suppState().wake)+45)]);
  is([A.suppDoseText('ashwagandha'),A.suppPattern('ashwagandha').yes],['300–600 мг',5]);
  A.suppRemove('ashwagandha');is(A.suppMine().map(x=>x.id),['tudca'],'it can be deleted');
});
t('no advice about losing weight on a medicine, no names, no doses in the code that is left',function(){
  const A=boot();ok(!A.suppFastLoss&&!A.suppKnown&&!A.SUPP_KNOWN&&!A.suppSources&&!A.suppPrefillOk);
  const src=fs.readFileSync(path.join(ROOT,'domain/supp-safety.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  ok(!/\bdose\b|\bmg\b|titrat|ozempic|semaglut/i.test(src),'a dose or a medicine\'s name in the code');
});
/* docs/ground-rules.md, section 2: the words the app does not use, in every text of the ready list and its notes */
t('no text of the section says treats, prevents, deficiency or safe, in either language',function(){
  let S;vm.runInNewContext(fs.readFileSync(path.join(ROOT,'data/strings/supp.js'),'utf8'),{strings:(a,o)=>{if(a==='supp')S=o}});
  const src=fs.readFileSync(path.join(ROOT,'domain/supplements.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  const BAD=/\btreat(s|ed|ment)?\b|\bcures?\b|\bprevents?\b|\bdeficien|\bsafe\b|\bheal(s|ed)\b|лікує|лікува|запобіга|попереджає|нестач|дефіцит|безпечн|анемі|загоїл/i;
  const hits=[];
  Object.keys(S).forEach(k=>JSON.stringify(S[k]).replace(/"(en|uk)":/g,'')&&BAD.test(JSON.stringify(S[k]))&&hits.push(k+': '+JSON.stringify(S[k])));
  (src.match(/'[^'\n]*'/g)||[]).forEach(l=>BAD.test(l)&&hits.push(l));
  /* the notice says that a DANGEROUS combination will no longer be warned about: that word is about the check ending */
  is(hits.filter(h=>!/^old\.warn:/.test(h)),[]);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
