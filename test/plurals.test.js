/* OVERHUMAN — numbers and the words after them.

   The app writes the counts itself, so it has to decline the words itself
   too. Ukrainian takes three forms and English two, and the two languages
   disagree about which number gets which: 21 is "21 вправа" and "21
   exercises". Getting it wrong is not cosmetic — "1 тренувань" on the main
   screen is the first thing a Ukrainian reader sees every morning, and it
   reads as machine output.

   Three labels were hardcoded in the plural-many form and showed "1
   тренувань", "1 активних днів" and "1 вправ · 1 сетів" — the last one
   directly under the comment in the source explaining the rule. */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','ui','screen-train.js'),'utf8');
let LANG='uk';
const A=new Function('LANGUAGE','return (function(){'+
  src.slice(src.indexOf('function wordSessions'),src.indexOf("const exWord="))+
  ';return{plural3,wordSessions}})()')(function(){return LANG});

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const UK=[[1,'вправа'],[2,'вправи'],[3,'вправи'],[4,'вправи'],[5,'вправ'],[11,'вправ'],[12,'вправ'],
  [14,'вправ'],[21,'вправа'],[22,'вправи'],[25,'вправ'],[101,'вправа'],[111,'вправ'],[0,'вправ']];
t('Ukrainian counts in threes, teens included',function(){
  LANG='uk';
  UK.forEach(function(r){
    is(A.plural3(r[0],'вправа','вправи','вправ'),r[1],r[0]+' exercises:');
  });
});
t('English has two forms and only 1 takes the singular',function(){
  LANG='en';
  is(A.plural3(1,'вправа','вправи','вправ'),'вправа','1 -> the singular the dictionary turns into "exercise"');
  [0,2,5,21,111].forEach(function(n){
    is(A.plural3(n,'вправа','вправи','вправ'),'вправ',n+' -> the plural, even 21');
  });
});
/* "тренування" is one workout and also two of them, so the dictionary cannot
   tell the English forms apart by the Ukrainian word: it would answer
   "1 workouts". That one word picks its English itself. */
t('the word the dictionary cannot decline picks its own English',function(){
  LANG='en';
  is(A.wordSessions(1),'workout'); is(A.wordSessions(2),'workouts'); is(A.wordSessions(0),'workouts');
  LANG='uk';
  is(A.wordSessions(1),'тренування'); is(A.wordSessions(3),'тренування');
  is(A.wordSessions(5),'тренувань'); is(A.wordSessions(21),'тренування');
});

/* The counts on the main screen go through it. A label welded to one form is
   how all three bugs looked, so the source is checked for the shape rather
   than for any particular wording. */
t('no count on the training screen is welded to one plural form',function(){
  const bad=[];
  /* A number interpolated straight into a bare plural-many noun. */
  [/\+' вправ ·/,/\+' сетів</,/<span>тренувань<\/span>/,/<span>активних днів<\/span>/].forEach(function(re){
    if(re.test(src))bad.push(String(re));
  });
  ok(!bad.length,'hardcoded plural label(s): '+bad.join(', '));
});
t('and the scan is not vacuous: it catches the shape it is looking for',function(){
  ok(/<span>тренувань<\/span>/.test('<span>тренувань</span>'),'the pattern itself no longer matches anything');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
