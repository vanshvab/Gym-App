/* OVERHUMAN — training days in Sport are a calm slate with white numbers, not saturated violet

   What Ivan saw (14 Dec, iPhone, light, English): Sport › Gym, the month calendar, the days he trained filled solid
   saturated violet with white numbers, the "Training" legend square the same violet, the Sport pill a violet tint.
   «Жахливий колір. Давай інший». Of four variants he picked B, then «в B не вистачає контрасту. Текст білим», then «B».

   The claim, in the Slate palette (the default), light and dark:
     - a trained day on the month calendar, its legend square and the week bars are the slate --trday,
       with a WHITE number on it;
     - white on that day clears 4.5:1 and the day clears 3:1 against its card (WCAG 2.x, worked out here from the
       painted pixels, not read off a constant);
     - the 3-month heat map steps through the slate ramp, its lightest step 3:1 on the card;
     - the Sport pill's name is --acc-train — purple since 21 Dec (Ivan: «Може тоді спорт зробити теж фіолетовим?»),
       #A98BFF dark / #6A45D9 light; the trained days and the heat map below keep their slate;
     - the body map keeps its violet (#8B5CF6) on the logger's exercise picture;
     - Sport and Classic keep the violet calendar they had (Sport is Ivan's other palette, Classic "the look before").

   Expected values are the hex values Ivan was shown on bd.png (OKLCH h 250; written out by hand there), and the
   violet ones are index.html before this change (main f2816d91: --heat-3 #af98fd dark, #662bc7 light). */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){if(a!==b)throw new Error(m+': got '+a+', expected '+b)}
const rgb=h=>'rgb('+[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')+')';
const nums=c=>c.match(/[\d.]+/g).map(Number);
/* WCAG 2.x relative luminance and contrast ratio */
const lum=a=>{const l=a.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};

const SLATE={light:{day:'#4A6076',heat:['#788FA7','#61778E','#4A6076','#2B3F54'],acc:'#6A45D9'},
             dark:{day:'#556B82',heat:['#556B82','#758CA4','#96AEC7','#BBD4EE'],acc:'#A98BFF'}};
const VIOLET={light:'#662BC7',dark:'#AF98FD'};
const BODY_MAP='#8B5CF6';

(async function(){
  for(const th of ['light','dark']){
    const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-14T15:00:00',
      state:`ST.settings.theme='${th}';ST.settings.newDesign=true;ST.settings.actRange='m';
        const s0=ST.sessions[ST.sessions.length-1];['2026-12-02','2026-12-07','2026-12-08'].forEach((d,i)=>{const c=JSON.parse(JSON.stringify(s0));c.id='ivd'+i;c.date=d;ST.sessions.push(c)});`,
      page:{viewport:{width:390,height:844},colorScheme:th}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    try{
      await pg.evaluate(()=>{applyTheme();render()});
      must(await pg.evaluate(()=>document.documentElement.getAttribute('data-theme'))===th,'theme is '+th);
      must(await pg.evaluate(()=>!document.documentElement.getAttribute('data-pal')),'Slate, the default palette (no data-pal)');
      must(await P.value("TABS[0].id==='health'"),'the one design\'s bar');
      const gym=async()=>{await pg.evaluate(()=>viewSet('sport.scope','gym'));
        await P.screen("TAB='train';NAV=[];setActRange('m')",'.actcal .day.on[data-d="2026-12-07"]');await P.settled()};
      const day=()=>pg.evaluate(()=>{const d=document.querySelector('.actcal .day.on[data-d="2026-12-07"]'),card=d.closest('.tile');
        const L=document.querySelector('.actlegend u.onk');
        return{bg:getComputedStyle(d).backgroundColor,fg:getComputedStyle(d).color,card:getComputedStyle(card).backgroundColor,
          legend:L&&getComputedStyle(L).backgroundColor}});

      await gym();
      await t(`${th}: a trained day on the month calendar is the calm slate ${SLATE[th].day} with a white number`,async()=>{
        const r=await day();
        eq(r.bg,rgb(SLATE[th].day),'the day');eq(r.fg,rgb('#FFFFFF'),'its number');
        eq(r.legend,rgb(SLATE[th].day),'the Training legend square')});
      await t(`${th}: white on the day clears 4.5:1 and the day clears 3:1 on its card`,async()=>{
        const r=await day();const c=nums(r.card);must(c.length===3||c[3]===1,'the card is opaque: '+r.card);
        const w=ratio(nums(r.fg),nums(r.bg)),k=ratio(nums(r.bg),c);
        if(w<4.5)throw new Error('white on the day '+w.toFixed(2));
        if(k<3)throw new Error('the day on the card '+k.toFixed(2))});
      await t(`${th}: the day is not violet — blue over green over red, a slate`,async()=>{
        const [R,G,B]=nums((await day()).bg);if(!(B>G&&G>R))throw new Error('rgb '+[R,G,B])});
      await t(`${th}: the Sport pill's name is the slate ${SLATE[th].acc}`,async()=>{
        eq(await pg.evaluate(()=>getComputedStyle(document.querySelector('#tabbar button[aria-current="page"] .tlbl')).color),rgb(SLATE[th].acc),'pill name')});

      await t(`${th}: the 3-month heat map steps through the slate ramp, the lightest 3:1 on its card`,async()=>{
        await pg.evaluate(()=>setActRange('q'));await P.settled();
        const r=await pg.evaluate(()=>{const o={};for(const k of ['l1','l2','l3','l4']){const e=document.querySelector('.actlegend i.'+k);o[k]=e&&getComputedStyle(e).backgroundColor}
          o.card=getComputedStyle(document.querySelector('.tile.act')).backgroundColor;return o});
        SLATE[th].heat.forEach((h,i)=>eq(r['l'+(i+1)],rgb(h),'step l'+(i+1)));
        const low=Math.min(...['l1','l2','l3','l4'].map(k=>ratio(nums(r[k]),nums(r.card))));
        if(low<3)throw new Error('a step at '+low.toFixed(2)+' on the card');
        await pg.evaluate(()=>setActRange('m'))});

      for(const [pal,want] of [['sport',VIOLET[th]],['classic',VIOLET[th]]])
        await t(`${th}: ${pal} keeps its violet calendar`,async()=>{
          await pg.evaluate(v=>document.documentElement.setAttribute('data-pal',v),pal);
          try{await gym();eq((await day()).bg,rgb(want),pal+' day')}
          finally{await pg.evaluate(()=>document.documentElement.removeAttribute('data-pal'))}});

      await t(`${th}: the body map on the logger's exercise picture stays violet`,async()=>{
        await pg.evaluate(()=>{TAB='train';NAV=[];const nx=healthNextDay();if(nx)startDay(nx.m.id,nx.i,nx.w)});
        await pg.waitForTimeout(400);must(await P.value('!!ST.draft'),'a workout is running');
        await pg.evaluate(()=>{const s=document.querySelector('#scrim');if(s&&s.classList.contains('on')&&typeof closeSheet==='function')closeSheet();openLog()});
        await P.settled();
        eq(await pg.evaluate(()=>document.documentElement.getAttribute('data-area')),'train','data-area');
        /* the figure's pictures have light and shade, so its violet is read off the painted pixels: every coloured one
           of the bench press's tile has the hue of #8B5CF6, 258° (worked out by hand: max b 246, min g 92,
           60·(4+(139−92)/154)), give or take 8°, and there is a chest's worth of them */
        /* the question a workout opens with lies over the page and blurs it */
        await pg.waitForTimeout(600);await pg.evaluate(()=>{if(document.querySelector('#scrim'))closeSheet()});await P.settled();
        must(await pg.evaluate(()=>!document.querySelector('#scrim')),'nothing lies over the logger');
        await pg.waitForSelector('#view .exthumb .bpl-t');
        const png=(await pg.locator('#view .exthumb .bpl-t').first().screenshot()).toString('base64');
        const px=await pg.evaluate(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
          const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,i.width,i.height).data,o=[];for(let k=0;k<d.length;k+=4)o.push([d[k],d[k+1],d[k+2]]);return o},png);
        const hue=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;return 60*(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)};
        const lit=px.filter(q=>Math.max(...q)-Math.min(...q)>50), off=lit.filter(q=>Math.abs(hue(q)-258)>8);
        must(lit.length>px.length*0.08,'a figure with its target muscle lit is on the logger ('+lit.length+' of '+px.length+' pixels)');
        if(off.length>lit.length*0.02)throw new Error(off.length+' of '+lit.length+' lit pixels are not the body map\'s violet, e.g. rgb '+off[0]);
        /* the drawing that stands until the pictures load */
        await pg.evaluate(()=>{BODY_PLACES.workout=0;render()});
        const f=await pg.evaluate(()=>{const g=document.querySelector('#view use[fill="var(--pick)"], #view g[fill="var(--bm-hi)"]');return g&&getComputedStyle(g).fill});
        must(f,'a mannequin with its target muscle lit is on the logger');
        eq(f,rgb(BODY_MAP),'the target muscle')});
      must(P.clean(),'page errors: '+P.errors.join(' | '));
    }finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
