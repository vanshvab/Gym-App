/* OVERHUMAN — plates on each side of the bar, from the gym's own bar and plates

   Worked by hand (per side = (total − bar) / 2, heaviest plate first):
     90 kg on a 20 kg bar      → 35 a side = 25 + 10
     92.5 kg                   → 36.25     = 25 + 10 + 1.25
     91 kg                     → 35.5: no 0.5 kg plate in the default set →
                                 25 + 10, "nearest 90 kg"
     15 kg                     → under the bar
     90 kg, no 25s in the gym  → 20 + 15
     90 kg on a 15 kg bar      → 37.5      = 25 + 10 + 2.5
   Then a property check: 2000 loads built from random plates must come back
   exact, with the same total, and never more plates than were used.
   Then the running app: the bench in the lifter fixture's workout, its
   Plates chip, and the gym's plates kept after a reload.

     node test/plates.test.js                                             */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>{if(c){pass++;console.log('PASS '+what.split(':')[0])}else{fail++;console.log('FAIL '+what)}};

(async()=>{
  const a=await boot({lang:'uk',seed:'lifter',state:"beginDay(ST.mesos.find(m=>m.active),0,4);"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=a.page;
  const D="[25,20,15,10,5,2.5,1.25]";
  is(await a.value("platesFor(90,20,"+D+")"),{side:[25,10],exact:true,total:90,under:false},'90 kg on 20 → 25 + 10 a side');
  is(await a.value("platesFor(92.5,20,"+D+").side"),[25,10,1.25],'92.5 kg → 25 + 10 + 1.25');
  is(await a.value("(function(){const r=platesFor(91,20,"+D+");return[r.side,r.exact,r.total]})()"),[[25,10],false,90],'91 kg cannot be made exactly; nearest 90');
  is(await a.value("platesFor(15,20,"+D+").under"),true,'15 kg is under the bar');
  is(await a.value("platesFor(90,20,[20,15,10,5,2.5,1.25]).side"),[20,15],'no 25s → 20 + 15');
  is(await a.value("platesFor(90,15,"+D+").side"),[25,10,2.5],'a 15 kg bar → 25 + 10 + 2.5');

  /* Property: anything built from the plates is made back exactly. */
  const bad=await a.value("(function(){const P="+D+",bars=[20,15,10];let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};const out=[];"+
    "for(let i=0;i<2000;i++){const bar=bars[rnd(3)],k=rnd(8),side=[];for(let j=0;j<k;j++)side.push(P[rnd(P.length)]);"+
    "const total=Math.round((bar+2*side.reduce((x,y)=>x+y,0))*1000)/1000,r=platesFor(total,bar,P);"+
    "if(!r.exact||r.total!==total||r.side.length>side.length)out.push([total,bar,side,r])}return out.slice(0,3)})()");
  is(bad,[],'2000 loads built from real plates all come back exact, with no more plates than used');

  /* In the app: the Plates chip on the bench, and the gym's choices kept. */
  await a.screen('openLog()','[data-plates]');
  await a.value("(function(){const en=ST.draft.entries[0];en.sets.filter(s=>!s.warm).forEach(s=>{s.w=90});save();render();return 1})()");
  await p.click('[data-plates="0"]');await p.waitForTimeout(150);
  /* Ivan, 7 Dec: one row per weight, the sentence and which sets — not a
     bare "W 50 kg / 15" line per set. */
  const r90=await a.value("(function(){const e=document.querySelectorAll('#scrim [data-plate-w=\"90\"]');return{n:e.length,txt:e[0]?e[0].innerText:'',plates:e[0]?e[0].querySelectorAll('svg rect').length:0}})()");
  is(r90.n,1,'90 kg is one row for all its sets');
  ok(/90 кг = гриф 20 \+ на кожен бік 25 \+ 10|90 kg = bar 20 \+ 25 \+ 10 on each side/.test(r90.txt),'the row does not say how: '+r90.txt);
  ok(/Сети 1–|Sets 1–/.test(r90.txt),'the row does not say which sets: '+r90.txt);
  is(r90.plates,3+2,'the drawing has the bar (3 parts) and two plates on the end');
  await a.value("(function(){plateSheet(0,'gym');return 1})()");await p.waitForTimeout(120);
  await p.click('#platehave .k-chip[onclick*="\'25\'"]');await p.waitForTimeout(120);
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  is(await a.value("plateGym().plates.indexOf(25)"),-1,'taking the 25s out of the gym is kept after a reload');
  is(await a.value("platesFor(90,plateGym().bar,plateGym().plates).side"),[20,15],'and the bench is made from 20 + 15 then');
  is(a.clean(),true,'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
