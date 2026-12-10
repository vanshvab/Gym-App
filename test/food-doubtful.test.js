/* OVERHUMAN — a food whose energy its own macros cannot make says so

   Open Food Facts is typed by shoppers. A product whose kcal sits far from
   what its protein, fat and carbs can make (Freia milk chocolate with 900
   kcal: 4 x 7.6 + 4 x 55 + 9 x 33 = 547 kcal, about 545 with fibre at 2) is
   still offered, and its page says what the macros make. The sentence is the
   same at any amount, so it adds nothing that moves while typing.

     node test/food-doubtful.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const DOUBT={name:'Freia Melkesjokolade',src:'off',code:'7622202249785',per:{kcal:900,p:7.6,c:55,f:33},units:[],chk:{by:545,was:900}};
const SOUND={name:'Freia Melkesjokolade',src:'off',code:'7622202249785',per:{kcal:552,p:7.6,c:55,f:33},units:[]};
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-06T10:00:00',page:{viewport:{width:375,height:667},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const ev=(f,a)=>P.page.evaluate(f,a);
    await t(lang+': the page says what the macros make and what the database says',async()=>{
      await ev(f=>{NAV=[];openPortion(f)},DOUBT);await P.page.waitForTimeout(250);
      const txt=await ev(()=>{const e=document.getElementById('pf_chk');return e?e.textContent:''});
      eq(/545/.test(txt)&&/900/.test(txt),true,'text: '+txt);
      eq(lang==='en'?/[а-яіїєґ]/i.test(txt):/[a-z]{4}/i.test(txt.replace(/kcal/,'')),false,'one language: '+txt);
    });
    await t(lang+': a sound product says nothing',async()=>{
      await ev(f=>{NAV=[];openPortion(f)},SOUND);await P.page.waitForTimeout(250);
      eq(await ev(()=>!document.getElementById('pf_chk')),true);
    });
    await t(lang+': nothing threw',async()=>{eq(P.clean(),true,P.errors.join(' ; '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
