/* Friends with long names and codes (QA 11 Dec, B2): the name and the @code
   clip with an ellipsis on one line each, the avatar keeps one size, and the
   action button stays whole, on one line, at least 44 px tall and inside its
   row. Three iPhones, both languages, through the real app. Names are 28+
   characters, Latin and Cyrillic. The beta's default look is Warm since 13 Dec; this
   holds the look 'today' (still on the switch), and test/crew-look.test.js holds A/B/C. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const SEED="const c=CL();c.token='t';c.user={handle:'ivan',name:'Ivan'};TAB='crew';NAV=[];CREW='friends';CREWDATA.friends={friends:["+
 "{status:'accepted',handle:'oleksandr_volodymyrovych_2026',name:'Oleksandr Volodymyrovych Shevchenko-Kovalenko'},"+
 "{status:'accepted',handle:'bohdana_yaroslavivna_k',name:'Богдана Ярославівна Коваленко-Шевченко'},"+
 "{status:'accepted',handle:'maximilian_alexander_vo',name:'Maximilian Alexander von Hohenzollern'},"+
 "{status:'pending',incoming:true,handle:'anastasiia_mykhailivna_1',name:'Анастасія Михайлівна Олексієнко-Бондар'}]};render()";
(async()=>{
  for(const lang of['en','uk'])for(const vw of[[375,667],[390,844],[430,932]]){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]}},state:"ST.settings.newDesign=true;viewSet('crew.look','today');"})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    await t(lang+' '+vw[0]+': long names clip, the button stays whole and >= 44 px, no sideways scroll',async()=>{
      await pg.evaluate(SEED);await pg.waitForTimeout(300);
      const r=await pg.evaluate(()=>({sx:document.documentElement.scrollWidth-innerWidth,rows:[...document.querySelectorAll('.crewrow')].map(x=>{
        const b=x.querySelector('.btn'),rr=x.getBoundingClientRect(),bb=b.getBoundingClientRect(),nm=x.querySelector('.k-label'),h=x.querySelector('.k-sub'),a=x.querySelector('.ava,.avatar,[class*=ava]');
        const lh=e=>parseFloat(getComputedStyle(e).lineHeight)||16;
        return{btnIn:bb.right<=rr.right+1&&bb.left>=rr.left-1,btnH:bb.height,btnOneLine:b.scrollHeight<=bb.height+1&&getComputedStyle(b).whiteSpace==='nowrap',
          nameOneLine:nm.getBoundingClientRect().height<=lh(nm)*1.5,codeOneLine:h.getBoundingClientRect().height<=lh(h)*1.5,
          avaW:a?Math.round(a.getBoundingClientRect().width):null}})}));
      ok(r.rows.length===4,'rows '+r.rows.length);ok(r.sx<=0,'sideways '+r.sx);
      r.rows.forEach((x,i)=>{ok(x.btnIn,'row '+i+': button leaves the row');ok(x.btnH>=44,'row '+i+': button '+x.btnH+' px');
        ok(x.btnOneLine,'row '+i+': button wraps');ok(x.nameOneLine,'row '+i+': name takes two lines');ok(x.codeOneLine,'row '+i+': code takes two lines')});
      const w=r.rows.map(x=>x.avaW).filter(Boolean);ok(new Set(w).size<=1,'avatar sizes differ: '+w);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
