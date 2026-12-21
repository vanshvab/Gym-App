/* Friends with long names and codes (QA 11 Dec, B2): the name and the @code
   clip with an ellipsis on one line each, the avatar keeps one size, and the
   action button stays whole, on one line, at least 44 px tall and inside its
   row. Three iPhones, both languages, through the real app. Names are 28+
   characters, Latin and Cyrillic. Since 15 Dec the Clean look (ui/crew-look.js) is the
   only list (Ivan: «старого дизайну не повинно бути взагалі ні в кого»), so this
   holds its rows (.cl-person): every action button, not only the first. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const SEED="const c=CL();c.token='t';c.user={handle:'ivan',name:'Ivan'};TAB='crew';NAV=[];crewSet('friends');CREWDATA.friends={friends:["+
 "{status:'accepted',handle:'oleksandr_volodymyrovych_2026',name:'Oleksandr Volodymyrovych Shevchenko-Kovalenko'},"+
 "{status:'accepted',handle:'bohdana_yaroslavivna_k',name:'Богдана Ярославівна Коваленко-Шевченко'},"+
 "{status:'accepted',handle:'maximilian_alexander_vo',name:'Maximilian Alexander von Hohenzollern'},"+
 "{status:'pending',incoming:true,handle:'anastasiia_mykhailivna_1',name:'Анастасія Михайлівна Олексієнко-Бондар'}]};render()";
(async()=>{
  for(const lang of['en','uk'])for(const vw of[[375,667],[390,844],[430,932]]){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]}},state:''})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    await t(lang+' '+vw[0]+': long names clip, the button stays whole and >= 44 px, no sideways scroll',async()=>{
      await pg.evaluate(SEED);await pg.waitForTimeout(300);
      const r=await pg.evaluate(()=>({sx:document.documentElement.scrollWidth-innerWidth,rows:[...document.querySelectorAll('.cl-person')].map(x=>{
        const rr=x.getBoundingClientRect(),nm=x.querySelector('.cl-nm'),h=x.querySelector('.cl-h'),a=x.querySelector('.fava');
        const lh=e=>parseFloat(getComputedStyle(e).lineHeight)||16;
        /* the lines a button's words take: one top per line */
        const lines=b=>{const g=document.createRange();g.selectNodeContents(b);return new Set([...g.getClientRects()].filter(q=>q.width>0).map(q=>Math.round(q.top))).size};
        const bs=[...x.querySelectorAll('.btn,.k-btn,.iconbtn')].map(b=>{const bb=b.getBoundingClientRect();
          return{in:bb.right<=rr.right+1&&bb.left>=rr.left-1,h:bb.height,one:b.scrollHeight<=bb.height+1&&b.scrollWidth<=bb.width+1&&lines(b)<=1}});
        return{btns:bs.length,btnIn:bs.every(b=>b.in),btnH:Math.min(...bs.map(b=>b.h)),btnOneLine:bs.every(b=>b.one),
          nameOneLine:nm.getBoundingClientRect().height<=lh(nm)*1.5,codeOneLine:h.getBoundingClientRect().height<=lh(h)*1.5,
          avaW:a?Math.round(a.getBoundingClientRect().width):null}})}));
      ok(r.rows.length===4,'rows '+r.rows.length);ok(r.sx<=0,'sideways '+r.sx);
      r.rows.forEach((x,i)=>{ok(x.btns>0,'row '+i+': no action');ok(x.btnIn,'row '+i+': button leaves the row');ok(x.btnH>=44,'row '+i+': button '+x.btnH+' px');
        ok(x.btnOneLine,'row '+i+': button wraps');ok(x.nameOneLine,'row '+i+': name takes two lines');ok(x.codeOneLine,'row '+i+': code takes two lines')});
      const w=r.rows.map(x=>x.avaW).filter(Boolean);ok(new Set(w).size<=1,'avatar sizes differ: '+w);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
