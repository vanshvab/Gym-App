/* OVERHUMAN — explaining a verdict without letting the model invent one.

   The rules decide: this muscle is under MEV, that lift has not moved in
   three sessions. The explanation is the only part a model writes, and the
   one thing it must not do is produce a number. A sentence like "you are
   about 40% below what you need" reads as a measurement, and nobody
   measured it — the rules counted sets, not percentages.

   So every number in the reply has to have been in the brief. The check
   lives in two places on purpose: in the client (domain/explain.js) so a
   bad answer never reaches the screen, and in the Worker so a modified
   client cannot skip it. This file tests the client half and the exact
   logic the Worker repeats.                                               */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','explain.js'),'utf8');
const A=new Function('return (function(){'+src+
  ';return{explainBrief,explainGiven,explainInvented,explainFallback,EXPLAIN_FREE}})()')();

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* A real verdict, in the shape coach() produces. */
const UNDER_MEV={k:'warn',code:'undermev',t:'Сетів менше за MEV',
  s:'2 групи · зроблене + план тижня',unit:'MEV',
  items:[{l:'Груди',k:'chest',v:4,of:10},{l:'Біцепс',k:'biceps',v:2,of:8}],
  p:'MEV — найменша кількість сетів на тиждень, від якої мʼяз росте.'};

t('the brief carries the verdict and its numbers, and nothing else',function(){
  const b=A.explainBrief(UNDER_MEV);
  ok(b,'no brief was built for a verdict that has one');
  is(b.code,'undermev');
  is(b.nums.length,2,'both muscles');
  is(b.nums[0].v,4); is(b.nums[0].of,10);
  ok(!/p:|MEV — найменша/.test(JSON.stringify(b)),'the rule\'s own prose went out with the brief');
});
t('a verdict with no code is not sent anywhere',function(){
  is(A.explainBrief({k:'warn',t:'щось'}),null,'a verdict with no code cannot be cached or validated');
  is(A.explainBrief(null),null);
});

/* The whole point. */
t('an answer may say the numbers it was given',function(){
  const b=A.explainBrief(UNDER_MEV);
  is(A.explainInvented('Груди отримують 4 сети на тиждень, а треба 10. Додай 2 сети.',b),'',
    'a reply using only the counted numbers was rejected');
});
t('and may not say one it was not',function(){
  const b=A.explainBrief(UNDER_MEV);
  is(A.explainInvented('Ти на 40% нижче за норму.',b),'40','an invented percentage passed');
  is(A.explainInvented('Додай 7 сетів на тиждень.',b),'7','an invented set count passed');
  is(A.explainInvented('За 12 тижнів це коштує тобі росту.',b),'12','an invented span passed');
});
t('small counts a sentence needs are free',function(){
  const b=A.explainBrief(UNDER_MEV);
  is(A.explainInvented('1. Додай сет. 2. Ще один. 3. Перевір через тиждень.',b),'',
    'a numbered list of three was read as invented data');
});
t('the numbers the rule already printed on screen count as given',function(){
  const b=A.explainBrief(UNDER_MEV);
  is(A.explainInvented('Обидві 2 групи під MEV.',b),'',
    'the line the person is already looking at was treated as invented');
});
t('a decimal is matched by value, not by spelling',function(){
  const b=A.explainBrief({code:'cutslow',t:'Вага майже не йде вниз',s:'-0,1% ваги на тиждень',items:[]});
  is(A.explainInvented('Втрата -0.1% на тиждень — це майже нічого.',b),'',
    'the same number written with a dot instead of a comma was called invented');
});

/* Without AI the screen keeps the rule's own explanation — which is what it
   has always shown, written for this exact verdict. */
t('with no AI the rule explains itself',function(){
  is(A.explainFallback(UNDER_MEV),UNDER_MEV.p);
});
t('and a verdict with no prose produces nothing rather than filler',function(){
  is(A.explainFallback({code:'x'}),'','an empty explanation must stay empty, not become a sentence about nothing');
});

/* Every verdict the rules can reach has a code, or it can be neither cached
   nor validated nor explained. */
t('every verdict the analysis produces carries a code',function(){
  const coach=fs.readFileSync(path.join(__dirname,'..','public','js','domain','coach.js'),'utf8');
  const says=coach.match(/say\(\{[^}]*/g)||[];
  ok(says.length>15,'only '+says.length+' verdicts found — the scan is reading the wrong file');
  const bare=says.filter(function(s){return s.indexOf('code:')<0});
  ok(!bare.length,bare.length+' verdict(s) with no code: '+bare.map(function(s){
    return (/t:'([^']{0,40})/.exec(s)||[])[1]||s.slice(0,40)}).join(' | '));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
