/* OVERHUMAN — the page behind a sheet steps back in place, however long it is.
   Ivan's recording of 22 Dec: "…" on a post in the Feed, and the whole Feed slid down out of sight, then climbed back
   when the sheet closed. The page behind a sheet is drawn at .94 of its size; CSS does that around the element's own
   middle, so what stood on the screen moved by 6 % of its distance from the middle of a page thousands of px long.
   Around the middle of the screen nothing on it can move further than 3 % of the screen's height, plus the 8 px step.
   The Friends title also stood 5 px higher on Chats than on the Feed. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=(n,c,m)=>{if(c){console.log('PASS '+n);pass++}else{console.log('FAIL '+n+': '+m);fail++}};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',
    wire:pg=>pg.route('**/api/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({feed:[],friends:[],threads:[],invites:[],messages:[]})}))});
  if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
  const p=P.page, H=await p.evaluate(()=>innerHeight), most=Math.ceil(H/2*.06)+8+1;
  await P.screen("TAB='train';NAV=[{screen:'exList',params:{}}]",'.exrow');
  await P.settled();
  for(const y of [0,2500]){
    const r=await p.evaluate(async y=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      window.scrollTo(0,y); await wait(150);
      const row=[...document.querySelectorAll('.exrow')].find(e=>{const b=e.getBoundingClientRect();return b.top>150&&b.bottom<innerHeight-150});
      const at=()=>Math.round(row.getBoundingClientRect().top), a=at(), long=document.querySelector('main').getBoundingClientRect().height;
      let far=0; const on=()=>{far=Math.max(far,Math.abs(at()-a))};
      sheet('<h3>Test</h3><button class="btn">Ok</button>');
      for(let i=0;i<14;i++){await wait(40);on()}
      const open=getComputedStyle(document.querySelector('main')).transform;
      closeSheet(); for(let i=0;i<14;i++){await wait(40);on()}
      /* On a busy machine the page's own way back (.38 s) can start late: the place is read once it has ended, and a
         page still on its way three seconds later is a fault like any other. */
      const m=document.querySelector('main'); for(let i=0;i<75&&m.getAnimations().length;i++){await wait(40);on()}
      return{a,far,end:at(),long,open,y:scrollY}},y);
    if(!(r.long>4000&&/matrix/.test(r.open)))throw new Error('ASSUMPTION BROKEN: '+JSON.stringify(r));
    t('a sheet opened and closed '+y+' px down a long list: what is on the screen stays there',r.far<=most,'it moved '+r.far+' px, at most '+most+' expected; the page is '+Math.round(r.long)+' px long');
    t('and is back exactly where it was · '+y,r.end===r.a&&r.y===y,JSON.stringify(r));
  }
  const tops={};
  for(const k of ['feed','chats','friends','invites']){
    await P.screen("closeSheet();CL().token='x';CL().user={handle:'a',name:'a'};ST.settings.feedVis={v:'all',at:1};TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;crewSet('"+k+"')",'.crewhd .ptitle');
    await p.evaluate(()=>closeSheet()); await p.waitForTimeout(350);
    tops[k]=await p.evaluate(()=>{const b=document.querySelector('.crewhd .ptitle').getBoundingClientRect();return Math.round(b.top*2)/2+' '+!!document.querySelector('.fa-head')});
  }
  t('the title «Friends» stands at one height on all four tabs, with its button on the Feed',new Set(Object.values(tops).map(x=>x.split(' ')[0])).size===1&&/true/.test(tops.feed),JSON.stringify(tops));
  /* the same friend was «Olena» in Chats and «olena0123456789ab» in the Feed; the warm-up was a flame among mannequins */
  const card=await p.evaluate(()=>{const w={id:'q',handle:'olena0123456789ab',name:'olena0123456789ab',friend:true,date:today(),at:Date.now(),title:'Push',duration_min:3,volume_kg:0,sets:4,likes:0,comments:0,exercises:[{id:'s_warm_up',name:'Warm Up',sets:1},{id:'s_push_up',name:'Push Up',sets:3}]};
    const d=document.createElement('div');d.innerHTML=feedCard(w);return[d.querySelector('.fname').textContent.replace(/[^\w]/g,''),(d.querySelector('.exthumb img')||{getAttribute(){}}).getAttribute('src')]});
  t('a friend has the same name in the Feed as in Chats',card[0]==='Olena',card[0]);
  t('the warm-up in a session is the mannequin, not a flame',/^\/img\/eq\/cardio\//.test(card[1]||''),String(card[1]));
  t('no page errors',!P.errors.length,P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
