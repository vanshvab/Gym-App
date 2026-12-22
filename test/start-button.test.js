/* OVERHUMAN — the button that starts the workout is violet, not white

   What Ivan saw (22 Dec, his iPhone, dark): «кнопку Start можна було б зробити там фіолетовою чи ще якоюсь, на яку треба
   натиснути. От бо вона біла, вона зливається».

   The claim, in both themes and every palette: the start button on Sport's day card is filled with the training hue and
   its text clears 4.5:1 (WCAG 2.x, worked out here from the painted colours); the empty day's sheet and the "do the rest"
   card use the same button; pressed it keeps the hue; another primary button (End the week) stays white / black.
   Expected values are the approved palette hexes of --acc-train (test/area-accents.test.js: 21 Dec Slate, 14 Dec Sport);
   in Classic, the look before the hues, the button is the --fg it always was. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){if(a!==b)throw new Error(m+': got '+a+', expected '+b)}
const rgb=h=>'rgb('+[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')+')';
const nums=c=>c.match(/[\d.]+/g).map(Number);
const lum=a=>{const l=a.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};
/* [fill, text] */
const START={dark:{slate:['#A98BFF','#08080A'],sport:['#908FFE','#08080A'],classic:['#F5F5F7','#08080A']},
             light:{slate:['#6A45D9','#FFFFFF'],sport:['#4E3DBC','#FFFFFF'],classic:['#0B0B0D','#FFFFFF']}};
(async function(){
  for(const th of ['dark','light']){
    const P=await boot({lang:'uk',seed:'lifter',state:`ST.settings.theme='${th}';`,page:{viewport:{width:390,height:844},colorScheme:th}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    try{
      await pg.evaluate(()=>{applyTheme();viewSet('sport.scope','gym')});
      must(await pg.evaluate(()=>document.documentElement.getAttribute('data-theme'))===th,'theme is '+th);
      await P.screen("TAB='train';NAV=[]",'#view .hero .btn.primary[onclick^="startDay("]');await P.settled();
      for(const pal of ['slate','sport','classic'])
        await t(`${th}, ${pal}: Start is ${START[th][pal][0]} with its text at 4.5:1`,async()=>{
          await pg.evaluate(v=>{if(v==='slate')document.documentElement.removeAttribute('data-pal');else document.documentElement.setAttribute('data-pal',v)},pal);
          await pg.waitForTimeout(500);   // the button's colour transition
          const [bg,fg]=await pg.evaluate(()=>{const s=getComputedStyle(document.querySelector('#view .hero .btn.primary[onclick^="startDay("]'));return[s.backgroundColor,s.color]});
          eq(bg,rgb(START[th][pal][0]),'the button');eq(fg,rgb(START[th][pal][1]),'its text');
          const k=ratio(nums(bg),nums(fg));if(k<4.5)throw new Error('text at '+k.toFixed(2))});
      await pg.evaluate(()=>document.documentElement.removeAttribute('data-pal'));await pg.waitForTimeout(500);
      await t(`${th}: pressed, Start keeps its hue`,async()=>{
        const b=await pg.$('#view .hero .btn.primary[onclick^="startDay("]');await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();
        await pg.mouse.move(r.x+r.width/2,r.y+r.height/2);await pg.mouse.down();await pg.waitForTimeout(400);
        const got=await b.evaluate(e=>[e.matches(':active'),getComputedStyle(e).backgroundColor]);
        await pg.mouse.move(2,2);await pg.mouse.up();
        eq(got[0],true,'pressed');eq(got[1],rgb(START[th].slate[0]),'the button')});
      await t(`${th}: an empty day's sheet and the overdue card start with the same button; End the week stays plain`,async()=>{
        const r=await pg.evaluate(()=>{const m=ST.mesos.find(x=>x.active),w=mesoWeek(m),bg=e=>getComputedStyle(e).backgroundColor;
          emptyDay(m.id,0,w);const a=bg(document.querySelector('#scrim .btn.primary'));closeSheet();
          endWeekSheet(m.id);const b=bg(document.querySelector('#endweekok'));closeSheet();
          const keep=weekOverdue;weekOverdue=()=>8;const d=document.createElement('div');d.innerHTML=overdueCard(m,w);weekOverdue=keep;
          document.querySelector('#view').append(d);const c=bg(d.querySelector('.btn.primary'));d.remove();return[a,b,c]});
        eq(r[0],rgb(START[th].slate[0]),"the sheet's start");eq(r[2],rgb(START[th].slate[0]),'do the rest');eq(r[1],rgb(START[th].classic[0]),'End the week')});
      must(P.clean(),'page errors: '+P.errors.join(' | '));
    }finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
