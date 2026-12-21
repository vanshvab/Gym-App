/* OVERHUMAN — shared corrections of a product's numbers: the rules
   (public/js/domain/food-crowd.js).

   Ivan, 20 Dec: «якщо… один користувач змінює… воно змінюється лише для неї.
   Якщо… 3 людини… це стає правилом»; «на етикетці вказано… 16 жирів, а…
   застосунок показує 21»; «Не повинна бути інформація, хто виправив, чому
   виправив». Expected values are worked out by hand in the comments, or are
   real packets read by a person (test/fixtures/labels/expected.json), never
   read off the code. */
const C=require('../public/js/domain/food-crowd.js');
const LABELS=require('./fixtures/labels/expected.json').products;
const OFF=require('./fixtures/real/off-products.json');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Ivan's example: the label says 16 g fat, the app shows 21. With protein 10
   and carbs 60 per 100 g and 420 kcal on the label:
   21 g → 4·10 + 4·60 + 9·21 = 469 kcal, 49 off, more than 10 % of 420 (42);
   16 g → 4·10 + 4·60 + 9·16 = 424 kcal, 4 off. */
t('Ivan’s 16-not-21 g fat: the label’s 16 adds up, the database’s 21 does not',()=>{
  is(C.fixEnergyOk({kcal:420,p:10,c:60,f:21}),false);
  is(C.fixEnergyOk({kcal:420,p:10,c:60,f:16}),true);
});
t('a macro still unknown cannot be checked (null, not a pass)',()=>{
  is(C.fixEnergyOk({kcal:87,p:null,c:13,f:1.9}),null);
});
/* Every real packet a person read off a photo is a correction the app accepts:
   the energy check must never turn away a true label. */
t('every real label read by a person passes the energy check',()=>{
  let n=0;
  for(const [k,x] of Object.entries(LABELS)){
    const p=x.per100; if(!p||[p.kcal,p.protein,p.carbs,p.fat].some(v=>v==null))continue;
    n++;
    ok(C.fixEnergyOk({kcal:p.kcal,p:p.protein,c:p.carbs,f:p.fat,fib:p.fiber}),k+' was refused');
  }
  ok(n>=15,'only '+n+' complete labels in the fixture');
});

/* Data minimisation: what leaves the phone is the product and four numbers. */
t('a correction sends only the barcode and the four numbers per 100 g — no name, reason, time or account',()=>{
  const yog=OFF['9300658410130'], prod=yog.product||yog;
  const food={name:'Yo plait · Yoghurt',code:prod.code||'9300658410130',src:'off',brand:'Yo plait',at:Date.now()};
  const s=C.fixSendable(food,{kcal:87,p:4.4,c:13,f:1.9,note:'my reason'});
  is(Object.keys(s).sort(),['c','f','kcal','p','product']);
  is(s,{product:'9300658410130',kcal:87,p:4.4,c:13,f:1.9});
});
t('an estimate is never sent: it stays in the person’s own account',()=>{
  is(C.fixSendable({code:'9300658410130'},{kcal:87,p:4.5,c:13,f:1.9},true),null);
});
t('a food with no shared identity (a dish, a name typed in) is never sent',()=>{
  is(C.fixSendable({name:'Борщ мамин',src:'recipe'},{kcal:60,p:3,c:7,f:2}),null);
  is(C.fixProduct({base:'rice-w-c'}),'b:rice-w-c');
  is(C.fixProduct({code:'123'}),null,'3 digits is no barcode');
});
t('numbers that cannot be a food are not sent (fat over 100 g, energy that does not add up)',()=>{
  is(C.fixSendable({code:'4000000000000'},{kcal:420,p:10,c:60,f:21}),null);
  is(C.fixSendable({code:'4000000000000'},{kcal:900,p:0,c:0,f:120}),null);
});

/* Who counts: adult, 14 days old, food on 3 days — checked at sending. */
t('only an adult account 14 days old with food on 3 days counts',()=>{
  is(C.fixEligible({cls:'adult',ageDays:14,foodDays:3}),true);
  is(C.fixEligible({cls:'adult',ageDays:13,foodDays:30}),false,'13 days');
  is(C.fixEligible({cls:'adult',ageDays:400,foodDays:2}),false,'2 food days');
  is(C.fixEligible({cls:'minor',ageDays:400,foodDays:300}),false,'a minor');
  is(C.fixEligible({cls:'unknown',ageDays:400,foodDays:300}),false,'age unknown is not an adult');
});

/* Agreement: 3 different contributors within ±5 % of their median. */
t('three people entering 4.3, 4.4 and 4.5 g agree on 4.4',()=>{
  is(C.fixAgree([{tok:'a',v:4.4},{tok:'b',v:4.5},{tok:'c',v:4.3}]),{v:4.4,n:3,toks:['a','b','c']});
});
t('two people are not enough',()=>{
  is(C.fixAgree([{tok:'a',v:4.4},{tok:'b',v:4.4}]),null);
});
t('one person sending three times is one contributor',()=>{
  is(C.fixAgree([{tok:'a',v:4.4},{tok:'a',v:4.4},{tok:'a',v:4.4}]),null);
});
/* 5.0 is 13.6 % above 4.4: outside ±5 %. */
t('a value 14 % away does not join the agreement',()=>{
  is(C.fixAgree([{tok:'a',v:4.4},{tok:'b',v:4.5},{tok:'c',v:5.0}]),null);
});
t('a contributor who corrects their own number counts with the latest one',()=>{
  is(C.fixAgree([{tok:'a',v:9},{tok:'b',v:4.4},{tok:'c',v:4.5},{tok:'a',v:4.3}]).v,4.4);
});

/* Review of a shared value. */
t('three new agreeing contributors replace a shared value',()=>{
  is(C.fixReview(4.4,[{tok:'d',v:6},{tok:'e',v:6.1},{tok:'f',v:6}]),{act:'set',v:6,n:3});
});
t('three contributors who disagree with the shared value roll it back',()=>{
  is(C.fixReview(4.4,[{tok:'d',v:6},{tok:'e',v:8},{tok:'f',v:10}]),{act:'drop',n:3});
});
t('contributors who confirm the shared value change nothing',()=>{
  is(C.fixReview(4.4,[{tok:'d',v:4.4},{tok:'e',v:4.5},{tok:'f',v:4.3}]),{act:'keep'});
});
t('two who disagree are not enough to roll back',()=>{
  is(C.fixReview(4.4,[{tok:'d',v:6},{tok:'e',v:8}]),{act:'keep'});
});

/* Tokens live 90 days: 21 Sep → 20 Dec is 90 days, 20 Sep is 91. */
t('a pending token is deleted after 90 days, not before',()=>{
  is(C.fixExpired('2026-09-21','2026-12-20'),false);
  is(C.fixExpired('2026-09-20','2026-12-20'),true);
});

/* Rule E, on combined data: a real OFF product with no protein, a shared
   value from the base and the person's own number — the person's wins, the
   shared fills what they did not set, the source keeps the rest. */
t('combined: own value beats the shared one, the shared fills a gap, the source keeps the rest',()=>{
  const prod=OFF['9300658410130'].product||OFF['9300658410130'];
  const n=prod.nutriments;
  const src={kcal:n['energy-kcal_100g'],p:n.proteins_100g==null?null:n.proteins_100g,c:n.carbohydrates_100g,f:n.fat_100g};
  is(src.p,null,'the fixture has no protein');
  const r=C.fixPer(src,{p:4.4,c:null,f:null,kcal:null},{f:2});
  is(r.per,{kcal:87,p:4.4,c:13,f:2});
  is(r.from,{kcal:'src',p:'shared',c:'src',f:'own'});
});

t('a shared number equal to the source’s is not marked as the community’s',()=>{
  /* the three who fixed the protein also sent kcal 87, carbs 13 and fat 1.9 unchanged */
  const r=C.fixPer({kcal:87,p:null,c:13,f:1.9},{kcal:87,p:4.4,c:13,f:1.9},null);
  is(r.from,{kcal:'src',p:'shared',c:'src',f:'src'});
  is(C.fixPer({f:21},{f:16},null).from.f,'shared','16 against 21 is a real fix');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
