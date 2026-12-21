/* Area hues — the Slate palette (Ivan, 14 Dec: «Можна додати трошки кольорових фокусів у дизайн додатка, для
   спрощення навігації», then «Можна calm», then of three neutral variants «N1, Сланець»).

   The claim: each area sets --acc to its own token, and that token is the hue Ivan was shown; the live tab, the data
   blue (--hi), water (--wdf) and the rest timer (--rest-fg) read it; and the colours that judge — ok, warn, bad — and
   the ones kept on purpose (the body map violet, the primary button) are the same in every area as they were before.

   The expected values are written out by hand from the approved N1 "Slate" values (the coordinator's brief of 14 Dec,
   Ivan: «N1, Сланець») and from index.html as it was before this change (main at dde22ed7: --hi #5C9DFF /
   #1F62D6, ok #4FC08D / #276B48, warn #E0B15C / #7A5A1E, bad #FF6B6B / #8F2F2F, --bm-hi #8B5CF6), not read off the
   running page. Colours are compared as rgb() of a real element that paints var(--token). */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){if(a!==b)throw new Error(m+': got '+a+', expected '+b)}
const rgb=h=>'rgb('+[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')+')';

/* N1 Slate, dark / light (Ivan, 14 Dec); Training is the calm slate of variant B (Ivan, 14 Dec: «в B не вистачає контрасту. Текст білим», «B»):
   OKLCH L 0.80 C 0.035 / L 0.45 C 0.045, h 250; Health became black cherry K1 the same day (Ivan: «Треба до червонішого»,
   «Не рожевий», «Можна вишневий», «K1 поки») — before it, #EBBAD4 / #562B4E */
/* Training became purple on 21 Dec, the Gym mode's hue (Ivan: «спорт і food, вони майже однакові по кольорах. Може
   тоді спорт зробити теж фіолетовим? Знизу»), shown next to his 14 Dec answer: #A98BFF / #6A45D9 — before it, the
   slate #ADC0D4 / #42576E above */
const HUE={dark:{health:'#E46E8C',train:'#A98BFF',food:'#90C7DD',stats:'#85A6D7'},
           light:{health:'#6D1733',train:'#6A45D9',food:'#2C5E7A',stats:'#345284'}};
/* N3 Sport, dark / light (Ivan, 14 Dec: «Sport теж ок варіант») */
const SPORT={dark:{health:'#50D9EF',train:'#908FFE',food:'#C978E2',stats:'#319CFC'},
             light:{health:'#005C71',train:'#4E3DBC',food:'#832298',stats:'#0364B4'}};
/* Classic = main at dde22ed7: --zone-1/2, water (dark had no --wdf: the bar's own fallback #3590f0) and --rest-fg */
const CLASSIC_MAIN={dark:{z1:'rgba(92, 157, 255, 0.28)',z2:'rgba(92, 157, 255, 0.5)',wdf:'#3590F0',rest:'#FF9F0A'},
                    light:{z1:'rgba(31, 98, 214, 0.16)',z2:'rgba(31, 98, 214, 0.3)',wdf:'#2A82E6',rest:'#9A5200'}};
const FG={dark:'#F5F5F7',light:'#0B0B0D'};
const HI_BEFORE={dark:'#5C9DFF',light:'#1F62D6'};
const KEEP={dark:{'--ok':'#4FC08D','--warn':'#E0B15C','--bad':'#FF6B6B','--bm-hi':'#8B5CF6','--accent':'#F5F5F7'},
            light:{'--ok':'#276B48','--warn':'#7A5A1E','--bad':'#8F2F2F','--bm-hi':'#8B5CF6','--accent':'#0B0B0D'}};
/* the new design's tabs and the area each one is */
const ND={health:'health',train:'train',food:'food',prog:'stats',me:'more'};
/* the classic bar: Strategy and More span every area and have no hue */
const CLASSIC={train:'train',food:'food',strat:'more',prog:'stats',me:'more'};

(async function(){
  for(const th of ['dark','light']){
    const P=await boot({lang:'en',seed:'lifter',state:`ST.settings.theme='${th}';ST.settings.newDesign=true;`,
      page:{viewport:{width:390,height:844},colorScheme:th}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    try{
      await pg.evaluate(()=>{applyTheme();render()});
      must(await pg.evaluate(()=>document.documentElement.getAttribute('data-theme'))===th,'theme is '+th);
      must(await P.value('ndOn()'),'the new design is on');
      /* the colour a token paints, read off a real element */
      const paint=tok=>pg.evaluate(v=>{const d=document.createElement('i');d.style.color='var('+v+')';document.body.appendChild(d);
        const c=getComputedStyle(d).color;d.remove();return c},tok);
      const open=async(id,sel)=>{await P.screen(`TAB='${id}';NAV=[]`,sel||'#tabbar button[data-tab="'+id+'"][aria-current="page"]');await P.settled()};

      for(const [id,area] of Object.entries(ND)){
        await open(id);
        await t(`${th}: the ${id} tab marks <html> as the ${area} area`,async()=>{
          eq(await pg.evaluate(()=>document.documentElement.getAttribute('data-area')),area,'data-area')});
        const want=area==='more'?FG[th]:HUE[th][area];
        await t(`${th}: ${area} sets --acc to its own token (${want})`,async()=>{
          eq(await paint('--acc'),rgb(want),'--acc');
          if(area!=='more')eq(await paint('--acc-'+area),rgb(want),'--acc-'+area)});
        await t(`${th}: ${area} — the data blue is ${area==='more'?'kept':'the area hue'}`,async()=>{
          eq(await paint('--hi'),rgb(area==='more'?HI_BEFORE[th]:want),'--hi')});
        await t(`${th}: ${area} — the live tab's name is ${area==='more'?'the page colour on the black/white pill':'in the area hue'}`,async()=>{
          const c=await pg.evaluate(()=>getComputedStyle(document.querySelector('#tabbar button[aria-current="page"] .tlbl')).color);
          eq(c,area==='more'?await paint('--bg'):rgb(want),'pill label');
          const pill=await pg.evaluate(()=>getComputedStyle(document.querySelector('#tabbar .tpill')).backgroundColor);
          if(area==='more')eq(pill,rgb(FG[th]),'More keeps its pill');
          else if(pill===rgb(FG[th]))throw new Error('the pill is still the black/white one')});
        /* The name is aria-hidden (the button carries the label), so a11y-lint does not reach it: its contrast is
           measured here, against the pill as painted. The pill is opaque (a mix over the card), so it is the backdrop. */
        await t(`${th}: ${area} — the live tab's name clears 4.5:1 on its pill`,async()=>{
          const r=await pg.evaluate(()=>{const b=document.querySelector('#tabbar button[aria-current="page"]'),p=document.querySelector('#tabbar .tpill');
            const px=c=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data]};
            return{fg:px(getComputedStyle(b.querySelector('.tlbl')).color),bg:px(getComputedStyle(p).backgroundColor)}});
          if(r.bg[3]!==255)throw new Error('the pill is not opaque: alpha '+r.bg[3]);
          const L=a=>{const l=a.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2]};
          const x=L(r.fg),y=L(r.bg),c=(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
          if(c<4.5)throw new Error('contrast '+c.toFixed(2)+' ('+r.fg+' on '+r.bg+')')});
        await t(`${th}: ${area} — water is Food's hue and the rest timer Training's, in every area`,async()=>{
          eq(await paint('--wdf'),rgb(HUE[th].food),'--wdf');
          eq(await paint('--rest-fg'),rgb(HUE[th].train),'--rest-fg')});
        await t(`${th}: ${area} — ok, warn, bad, the body map violet and the primary button are unchanged`,async()=>{
          for(const [k,v] of Object.entries(KEEP[th]))eq(await paint(k),rgb(v),k)});
      }

      /* Sport, the second palette (Ivan, 14 Dec: «Sport теж ок варіант»), chosen by html[data-pal="sport"]: its four
         tokens are the N3 values, and the live area follows them */
      await t(`${th}: data-pal="sport" resolves the four area tokens to Sport's values, and --acc follows`,async()=>{
        await pg.evaluate(()=>document.documentElement.setAttribute('data-pal','sport'));
        try{
          for(const [a,v] of Object.entries(SPORT[th]))eq(await paint('--acc-'+a),rgb(v),'sport --acc-'+a);
          await open('food');eq(await paint('--acc'),rgb(SPORT[th].food),'sport --acc in Food');
          for(const [k,v] of Object.entries(KEEP[th]))eq(await paint(k),rgb(v),'sport '+k);
        }finally{await pg.evaluate(()=>document.documentElement.removeAttribute('data-pal'))}
      });
      /* Classic, the third palette (Ivan, 14 Dec: «Базову чорну тему, як зараз, з жовтими акцентами в тренуваннях теж
         лиши»): on every tab it is main as it was before the area hues (index.html at dde22ed7) */
      for(const [id,area] of Object.entries(ND))await t(`${th}: data-pal="classic" on ${id} is main's look: data blue, band, water, orange rest timer, black/white pill`,async()=>{
        await pg.evaluate(()=>document.documentElement.setAttribute('data-pal','classic'));
        try{
          await open(id);
          eq(await paint('--hi'),rgb(HI_BEFORE[th]),'--hi');
          eq(await paint('--zone-1'),CLASSIC_MAIN[th].z1,'--zone-1');eq(await paint('--zone-2'),CLASSIC_MAIN[th].z2,'--zone-2');
          eq(await paint('--wdf'),rgb(CLASSIC_MAIN[th].wdf),'--wdf');
          eq(await paint('--rest-fg'),rgb(CLASSIC_MAIN[th].rest),'--rest-fg');
          eq(await paint('--rest-hue'),rgb('#FF9F0A'),'the rest bar and figure');
          const r=await pg.evaluate(()=>({pill:getComputedStyle(document.querySelector('#tabbar .tpill')).backgroundColor,
            name:getComputedStyle(document.querySelector('#tabbar button[aria-current="page"] .tlbl')).color}));
          eq(r.pill,rgb(FG[th]),'the pill');eq(r.name,await paint('--bg'),'the name on the pill');
          for(const [k,v] of Object.entries(KEEP[th]))eq(await paint(k),rgb(v),'classic '+k);
        }finally{await pg.evaluate(()=>document.documentElement.removeAttribute('data-pal'))}
      });
      /* a state stays a state: a set marked done in the logger is ok green, not the Training hue */
      await t(`${th}: a done set in the logger stays ok green in the Training area`,async()=>{
        await pg.evaluate(()=>{TAB='train';NAV=[];const nx=healthNextDay();if(nx)startDay(nx.m.id,nx.i,nx.w)});
        await pg.waitForTimeout(400);
        must(await P.value('!!ST.draft'),'a workout is running');
        await pg.evaluate(()=>{doneSet(0,0);const s=document.querySelector('#scrim');if(s&&s.classList.contains('on')&&typeof closeSheet==='function')closeSheet();render()});
        await P.settled();
        eq(await pg.evaluate(()=>document.documentElement.getAttribute('data-area')),'train','data-area');
        const c=await pg.evaluate(()=>{const b=document.querySelector('.setrow.done .chk, .setrow.done button[aria-pressed="true"], .setrow.done .ck');
          return b?getComputedStyle(b).backgroundColor:null});
        must(c,'a done set\'s tick is on the page');
        eq(c,rgb(KEEP[th]['--ok']),'the done tick');
      });

      /* the classic bar */
      await pg.evaluate(()=>{ST.settings.newDesign=false;render()});
      must(!(await P.value('ndOn()')),'the classic design is on');
      for(const [id,area] of Object.entries(CLASSIC)){
        await open(id);
        await t(`${th}: classic ${id} — the live icon is ${area==='more'?'the text colour':'the '+area+' hue'}`,async()=>{
          eq(await pg.evaluate(()=>document.documentElement.getAttribute('data-area')),area,'data-area');
          const c=await pg.evaluate(()=>getComputedStyle(document.querySelector('#tabbar button[aria-current="page"]')).color);
          eq(c,rgb(area==='more'?FG[th]:HUE[th][area]),'live icon')});
      }
      must(P.clean(),'page errors: '+P.errors.join(' | '));
    }finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
