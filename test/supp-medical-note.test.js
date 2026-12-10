/* OVERHUMAN — "not medical advice" wherever a supplement dose is shown or typed.

   Legal review, 10 Dec (docs/legal-questions.md, question 21; App Store and
   Play health policies): supplement information carries a plain note that it
   is not medical advice and that a doctor sets doses and checks them against
   medicines. Expected, from the sentence agreed with Ivan (not read off the
   code): the note is the LAST thing on each of the three places a dose
   appears — the supplement list, a catalogue entry, the "your own" form —
   in both languages, names a doctor, and stays inside its box.
   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* the note's own words, per language — a doctor, the dose, medicines */
const WANT={uk:/не медична порада[\s\S]*лікар[\s\S]*дозу[\s\S]*ліками/i,en:/not medical advice[\s\S]*doctor[\s\S]*dose[\s\S]*medicines/i};

async function run(lang){
  const p=await boot({lang,seed:'lifter',state:"ST.supps={stack:[],log:{},custom:[]};"});
  if(!p)return null;
  const read=root=>p.page.evaluate(function(r){
    const box=document.querySelector(r);if(!box)return null;
    const n=box.querySelector('.spmed');if(!n)return{found:false};
    /* the last visible element of the place it sits in */
    const all=[...box.querySelectorAll('*')].filter(e=>e.offsetParent!==null&&e.children.length===0&&e.textContent.trim());
    const b=n.getBoundingClientRect(),pb=n.parentElement.getBoundingClientRect();
    return{found:true,text:n.textContent,last:all[all.length-1]===n,inside:n.scrollWidth<=n.clientWidth+1&&b.left>=pb.left-1&&b.right<=pb.right+1};
  },root);
  const o={};
  await p.screen("closeSheet();NAV=[];TAB='food';render()",'#view');
  await p.sheet('suppPick()');
  o.list=await read('#scrim .sheetc');
  await p.sheet("suppAbout('creatine')");
  o.about=await read('#scrim .sheetc');
  await p.screen("closeSheet();suppOwn()",'.soform');
  o.own=await read('.soform');
  o.clean=p.clean();o.errors=p.errors;
  await p.close();
  return o;
}

(async function(){
  const r={uk:await run('uk'),en:await run('en')};
  if(!r.uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  ['uk','en'].forEach(function(lang){
    [['list','the supplement list'],['about','a catalogue entry'],['own','the "your own" form']].forEach(function(w){
      t(lang+': '+w[1]+' ends with the medical note naming a doctor',function(){
        const x=r[lang][w[0]];
        ok(x&&x.found,'no .spmed on '+w[1]);
        ok(WANT[lang].test(x.text),'wrong words: '+x.text);
        ok(x.last,'the note is not the last thing on '+w[1]);
        ok(x.inside,'the note leaves its box');
      });
    });
    t(lang+': no page errors',function(){ok(r[lang].clean,r[lang].errors.join(' | '))});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
