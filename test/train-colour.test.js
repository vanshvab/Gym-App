/* OVERHUMAN — the Activity card shows training days in Sport's violet, one flat mark under a plain date

   Until 22 Dec 2026 the trained days were filled slate squares with white numbers (Ivan, 14 Dec, «B»). On 22 Dec he
   changed it: «оцей календар знизу, його теж зробити фіолетовим… а не синім», and of the drawn directions: «я зробив би D1».

   The claim, in the default palette, light and dark:
     - a trained day is its plain date in the text colour with a mark in the gym's hue: #A98BFF dark, #6A45D9 light, no fill;
     - the date clears 4.5:1 and the mark 3:1 on the page they stand on (WCAG 2.x, worked out here from painted pixels);
     - a quiet day's date clears 4.5:1;
     - the Sport pill's name is the same violet; the year's columns too;
     - the body map keeps its violet (#8B5CF6) on the logger's exercise picture.
   Expected values are the hex values of the approved picture, written out by hand. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){if(a!==b)throw new Error(m+': got '+a+', expected '+b)}
const rgb=h=>'rgb('+[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')+')';
const nums=c=>c.match(/[\d.]+/g).map(Number);
/* WCAG 2.x relative luminance and contrast ratio */
const lum=a=>{const l=a.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)};

const GYM={light:'#6A45D9',dark:'#A98BFF'}, INK={light:'#0B0B0D',dark:'#F5F5F7'};
const BODY_MAP='#8B5CF6';

(async function(){
  for(const th of ['light','dark']){
    const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-14T15:00:00',
      state:`ST.settings.theme='${th}';ST.settings.newDesign=true;viewSet('act.range','m');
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
        await P.screen("viewSet('stats.scope','gym');TAB='prog';NAV=[];render();setActRange('m')",'.actcal .day.on[data-d="2026-12-07"]');await P.settled()};
      const day=()=>pg.evaluate(()=>{const c=(s,k)=>getComputedStyle(document.querySelector(s))[k], on='.actcal .day.on[data-d="2026-12-07"]';
        return{bg:c(on,'backgroundColor'),fg:c(on,'color'),mark:c(on+' .m i','backgroundColor'),card:c('.tile.act','backgroundColor'),
          page:c('body','backgroundColor'),quiet:c('.actcal .day:not(.on):not(.fut)','color')}});

      await gym();
      await t(`${th}: a trained day is a plain date with the gym's violet mark ${GYM[th]}, no fill`,async()=>{
        const r=await day();
        eq(r.bg,'rgba(0, 0, 0, 0)','the day');eq(r.fg,rgb(INK[th]),'its date');eq(r.mark,rgb(GYM[th]),'its mark')});
      await t(`${th}: dates clear 4.5:1 and the mark 3:1 on the page`,async()=>{
        const r=await day();eq(r.card,'rgba(0, 0, 0, 0)','the block has no ground of its own');
        const pgc=nums(r.page), d=ratio(nums(r.fg),pgc), q=ratio(nums(r.quiet),pgc), m=ratio(nums(r.mark),pgc);
        if(d<4.5||q<4.5||m<3)throw new Error([d,q,m].map(x=>x.toFixed(2)).join(', '))});
      await t(`${th}: the Sport pill's name is the same violet`,async()=>{
        await P.screen("TAB='train';NAV=[]",'.hero');await P.settled();
        eq(await pg.evaluate(()=>getComputedStyle(document.querySelector('#tabbar button[aria-current="page"] .tlbl')).color),rgb(GYM[th]),'pill name');
        await gym()});
      await t(`${th}: the year's columns are the same violet`,async()=>{
        await pg.evaluate(()=>setActRange('y'));await P.settled();
        eq(await pg.evaluate(()=>getComputedStyle(document.querySelector('.actcols .bar i.s')).backgroundColor),rgb(GYM[th]),'a column');
        await pg.evaluate(()=>setActRange('m'))});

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
