/* OVERHUMAN — the body-fat card on the body screen, drawn

   The arithmetic is test/bodyfat.test.js. This checks what a person sees:
     - with sex, height and the right tape, the newest estimate is on the card
       as a number with its error band, the change since the first day, and
       the line over time; the expected 18.9 % is worked by hand below;
     - with a piece missing the card asks for that piece — and only that one;
     - the (i) turns the number into a range, with the method named.
   Both languages, through the running app (test/probe.js).               */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* A man, 181 cm. 29 Nov: neck 40.5, abdomen 91.5.
     log10(91.5−40.5)=log10(51)=1.70757 → ×0.19077 = 0.32575
     log10(181)=2.25768 → ×0.15456 = 0.34895
     D = 1.0324 − 0.32575 + 0.34895 = 1.05560;  495/1.05560 − 450 = 18.93 → 18.9
   1 Nov: neck 40, abdomen 94 → log10(54)=1.73239 ×0.19077 = 0.33049;
     D = 1.05086;  495/1.05086 − 450 = 21.04 → 21.0.  Change: −2.1. */
const TAPE="ST.profile.ms=[{date:'2026-11-01',neck:40,abdomen:94},{date:'2026-11-15',waist:88},{date:'2026-11-29',neck:40.5,abdomen:91.5}];";
const WORDS={
  uk:{est:'оцінка ±3,5 %',chg:'−2,1 % з ',sex:'Вкажи стать у профілі',height:'Вкажи зріст у профілі',m:'виміряй шию і живіт на рівні пупка',f:'виміряй шию, талію і стегна',range:'Твої 18,9 % — це десь між 15,4 і 22,4 %.'},
  en:{est:'estimate ±3.5 %',chg:'−2.1 % since ',sex:'Set your sex in the profile',height:'Set your height in the profile',m:'measure the neck and the abdomen at the navel',f:'measure the neck, the waist and the hips',range:'Your 18.9 % means somewhere between 15.4 and 22.4 %.'}
};

(async function(){
  for(const lang of ['uk','en']){
    const W=WORDS[lang];
    /* The combined estimate below is worked by hand as asked on 6 Dec (test/bodyfat.test.js); the photo's weight decays with age, so the page runs from that day. */
    const p=await boot({lang,seed:'none',clockRun:'2026-12-06T12:00:00',state:"ST.profile.sex='m';ST.profile.height=181;"+TAPE});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await p.screen("NAV=[{screen:'body',params:{}}]",'#bfcard');
    const card=await p.textOf('#bfcard'), chart=await p.value("!!document.querySelector('#bfcard svg')");
    t(lang+': the card shows 18.9 %, its band, the change since the first day and the line',function(){
      ok(/18[,.]9/.test(card),'not the estimate worked by hand: '+card);
      ok(card.indexOf(W.est)>=0,'no error band: '+card);
      ok(card.indexOf(W.chg)>=0,'no change since the first day: '+card);
      ok(chart,'no line over time with three days of tape');
    });
    await p.page.evaluate('bfInfo()');await p.page.waitForTimeout(200);
    const info=await p.textOf('#scrim .sheetc');
    t(lang+': the (i) gives the range and names the method',function(){
      ok(info.indexOf(W.range)>=0,'no range: '+info);
      ok(/Hodgdon|Ходжсон/.test(info),'the method is not named: '+info);
    });
    const need=await p.page.evaluate(function(tape){
      const out={};
      const at=(sex,h,ms)=>{closeSheet();ST.profile.sex=sex;ST.profile.height=h;ST.profile.ms=ms;save();render();
        const c=document.getElementById('bfcard');return{txt:c.innerText,num:/\d+[,.]\d\s*%/.test(c.innerText)}};
      eval(tape);const ms=ST.profile.ms;
      out.sex=at('',181,ms); out.height=at('m',null,ms);
      out.m=at('m',181,[{date:'2026-11-29',waist:90}]); out.f=at('f',165,[{date:'2026-11-29',neck:32,waist:70}]);
      return out;
    },TAPE);
    t(lang+': with a piece missing the card asks for that piece and shows no number',function(){
      ['sex','height','m','f'].forEach(function(k){
        ok(need[k].txt.indexOf(W[k])>=0,k+': '+need[k].txt);
        ok(!need[k].num,k+' still shows a percentage');
      });
    });
    /* Tape + photo + weight: the combined estimate is the main number, each source under it, a line for each.
       The readings are carried along the weight TREND (14 Dec), not the weigh-ins. Weigh-ins 86 (1 Dec) and
       85 (6 Dec), a straight line between them, t += 0.25·(v − t) a day: 86, 85.95, 85.86, 85.75, 85.61, 85.46.
       Tape 21.0 % at 86 → 85.46: FM 18.06, fat share 18.06/28.46 = 0.6346, −0.54 kg → FM 17.717 → 20.73 %,
         se √(3.5² + (0.25·0.54/85.46·100)²) = 3.504.
       Photo 15 % at 85.61 → 85.46: FM 12.84, share 0.5525, −0.15 → 12.757 → 14.93 %, se 4.000.
       (20.73/3.504² + 14.93/4²)/(1/3.504² + 1/4²) = 2.622/0.14397 = 18.21 → 18.2 %; 5.8 apart → "6 points". */
    const comb=await p.page.evaluate(function(){
      closeSheet();ST.profile.sex='m';ST.profile.height=181;
      ST.profile.ms=[{date:'2026-11-01',neck:40,abdomen:94},{date:'2026-12-01',neck:40,abdomen:94}];
      ST.profile.bfAi=[{id:'p1',date:'2026-12-05',pose:'front',prev:null,lo:13,hi:17,conf:'medium',comparable:null,trend:null,notes:[],at:1}];
      ST.profile.bw=[{date:'2026-12-06',kg:85},{date:'2026-12-01',kg:86}];save();NAV=[{screen:'body',params:{}}];render();
      const c=document.getElementById('bfcard');
      return{main:c.querySelector('.bhead b.num').innerText,rows:[...c.querySelectorAll('.bfparts .k-row')].length,
        lines:c.querySelectorAll('.bfchart svg.chart path').length,keys:c.querySelectorAll('.bflegend .bfkey').length,txt:c.innerText};
    });
    t(lang+': tape + photo + weight: 18.2 % along the weight trend (worked by hand above) is the main number, both sources and the gap under it, three lines on the chart',function(){
      ok(/^18[,.]2/.test(comb.main),'main number '+comb.main);
      ok(comb.rows>=2,'rows '+comb.rows); is([comb.lines,comb.keys],[3,3]);
      ok(/13[–-]17/.test(comb.txt),'the photo range is not shown: '+comb.txt);
      ok(new RegExp(lang==='uk'?'розходяться на 6 пунктів':'disagree by 6 points').test(comb.txt),'the 5.8-point gap is not said: '+comb.txt);
    });
    /* Ivan, 7 Dec: last time's values in the new check-in's fields looked like typed ones. */
    await p.page.evaluate("msSheet()");await p.page.waitForSelector('#ms_waist');
    await p.page.fill('#ms_neck','41');
    const ph=await p.page.evaluate(function(){
      const typed=getComputedStyle(document.getElementById('ms_neck')), hint=getComputedStyle(document.getElementById('ms_abdomen'),'::placeholder');
      return{typedW:+typed.fontWeight,hintW:+hint.fontWeight,typedC:typed.color,hintC:hint.color,hasHint:!!document.getElementById('ms_abdomen').placeholder&&document.getElementById('ms_abdomen').placeholder!=='—'};
    });
    t(lang+': last check-in\'s values are a thin grey hint, clearly not the bold typed value',function(){
      ok(ph.hasHint,'no hint shown'); ok(ph.typedW-ph.hintW>=300,'weights '+ph.typedW+' vs '+ph.hintW); ok(ph.typedC!==ph.hintC,'same colour '+ph.typedC);
    });
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
