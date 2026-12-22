/* OVERHUMAN — the yearly recap (Ivan, 22 Dec: «Річну частину дуже гарно виглядає… прям капець як подобається»)

   One hand-made 2026 (with two days of 2025 behind it) read on 2 January 2027, every figure worked out on paper
   beside the data; then the same figures against the app's own selectors, a year begun in June, a year with little
   in it, no weight under 18, the cycle nowhere, the private screen never sent, and the story playing, held, paused.

     node test/recap-year.test.js                                                                        */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* By hand. Gym on the 5th and the 19th of every month of 2026, 24 workouts of 60 min = 24 h. Each: Bench 3 × 5 at the
   month's weight, Curl 2 × 10 at 20 kg, Back Squat 2 × 5 at 100 kg: 7 sets (168), 45 reps (1080).
     Bench by month: 60 60 62.5 65 65 67.5 70 70 72.5 75 75 80, their sum 822.5 → 15 × 2 × 822.5 = 24 675 kg;
     Curl 24 × 400 = 9 600, Squat 24 × 1000 = 24 000 → 58 275 kg. December 30 × 80 + 800 + 2000 = 5 200, the most.
     Bench 50 × 10 was done once in 2025, so its records are 60, 62.5, 65, 67.5, 70, 72.5, 75, 80 = 8, from 50 to 80:
     +30. Curl and Squat are first entries that never grew: no record. The exercise of the year: 60 → 80 = +20.
     Chest 72 sets, the most of all muscles.
   Start 18:10 for 22 of them (to the nearest quarter 18:15); 5 and 19 January came from a file, at noon sharp: not a
     time. The 5th and 19th fall on one weekday: Thursday in Feb, Mar and Nov = 6, more than any other.
   Other sport: runs of 10 km, 60 min on 5 Jan (a gym day), 1 Feb, 1 Mar; 40 km by bike and a 1.5 km swim on 4 Jul;
     yoga on 8 Aug. 71.5 km, 6 times. Days: 24 + 1 Feb + 1 Mar + 4 Jul + 8 Aug = 28; two sports on 5 Jan and 4 Jul.
     2025 had 2 days (15 Jan, 10 Mar) → 26 more; 1 500 kg.
   Weeks in a row: those of 19 Jan, 26 Jan (1 Feb is its Sunday), 2 Feb = 3; the week of 9 Feb is empty.
   Weight 80 kg every day to 30 June, 82 after → +2. Sleep: 40 nights from 1 Nov, 35 × 420 and 5 × 300 = 405 min = 6:45.
   Food: 30 days of March, 20 × (2000 kcal, 150 g) and 10 × (2300, 180) → 2100 kcal, 160 g. */
const SEED=`function ryS(d,w,noon){const x=(id,n,kg,r)=>({exId:id,note:'',rest:120,ss:null,sets:Array.from({length:n},()=>({w:kg,reps:r,rir:2,done:true,warm:false,fail:false}))});
  return{id:'s'+d,date:d,started:new Date(d+(noon?'T12:00:00':'T18:10:00')).getTime(),durationMin:60,dayName:'A',entries:[x('s_bench_press',3,w,5),x('s_barbell_curl',2,20,10),x('s_back_squat',2,100,5)]}}
function rySeed(){
  const W=[60,60,62.5,65,65,67.5,70,70,72.5,75,75,80], p=n=>String(n).padStart(2,'0');ST.sessions=[];
  W.forEach((w,m)=>['05','19'].forEach(d=>ST.sessions.unshift(ryS('2026-'+p(m+1)+'-'+d,w,m===0))));
  ST.sessions.push({id:'old',date:'2025-01-15',started:0,durationMin:60,dayName:'A',entries:[{exId:'s_bench_press',note:'',rest:120,ss:null,sets:[1,2,3].map(()=>({w:50,reps:10,rir:2,done:true,warm:false,fail:false}))}]});
  const A=(id,date,type,dist,dur)=>({id,date,type,dist,dur});
  ST.activities=[Object.assign(A('y','2026-08-08','other',0,30),{gtype:'yoga'}),A('b','2026-07-04','bike',40,100),A('w','2026-07-04','swim',1.5,40),A('r3','2026-03-01','run',10,60),A('r2','2026-02-01','run',10,60),A('r1','2026-01-05','run',10,60),A('r0','2025-03-10','run',5,30)];
  ST.profile.bw=[];for(let d='2026-01-01';d<='2026-12-31';d=addDays(d,1))ST.profile.bw.unshift({date:d,kg:d<'2026-07-01'?80:82});
  ST.food.log=[];ST.food.days={};for(let i=1;i<=30;i++)ST.food.log.push({id:'f'+i,date:'2026-03-'+p(i),t:720,name:'x',g:100,per:{kcal:i>20?2300:2000,p:i>20?180:150,c:100,f:50},nut:{},meal:'x'});
  ST.daily={};for(let i=0;i<40;i++)ST.daily[addDays('2026-11-01',i)]={sleep:{total:i<5?300:420}};
  delete ST.recap;ST.profile.born=1990;ST.cycle={has:{v:false}};
}`;
/* The things: 58 275 kg in the year, December's 5 200, a week never more than its one workout, so the day alone:
   30 × 40 + 400 + 1000 = 2 600; with 2025's 1 500 all time is 59 775. The sports, most time first: run 180 min, bike 100,
   swim 40, yoga 30. 30 km is over one half marathon (21.1) and under half as much again; 1.5 km is 30 lengths of 50 m;
   40 km by bike is near nothing in the list. All time 76.5 km, London to Brighton is 76. */
const ALL=['ydays','yvol','things','ylift','yrec','ymus','yhour','ysport','far','sp-run','sp-bike','sp-swim','sp-yoga','ynum','yme','yend'];

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clockRun:'2027-01-02T09:00:00Z',state:SEED+';window.ryS=ryS;rySeed()',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), js=s=>ev(s=>(0,eval)(s),s);
  const with_=async(s,f)=>{await js('window.__was=JSON.stringify(ST);'+s+';save()');try{return await f()}finally{await js('ST=JSON.parse(window.__was);save();NAV=[];render()')}};
  const Y=()=>ev(()=>recapYear('2026'));
  const text=()=>ev(()=>document.querySelector('.rcs').innerText.replace(/\s+/g,' '));
  const show=async k=>{await ev(k=>{viewSet('recap.play','off');viewSet('recap.day','all');viewSet('recap.look','body');viewSet('recap.at','2026:'+k);NAV=[{screen:'recap',params:{ym:'2026'}}];render()},k);await pg.waitForTimeout(60);return text()};
  const says=async(k,list)=>{const s=await show(k);list.forEach(w=>ok(s.includes(w),k+' does not say "'+w+'": '+s))};

  await t('every figure of the year is the one worked out by hand',async()=>{
    const r=await Y();
    is(r.screens,ALL,'the screens');
    is([r.days.n,r.days.mixed,r.days.prev],[28,2,2],'days');
    is([r.lifted.all,r.lifted.best,r.lifted.kg[11],r.lifted.prev],[58275,'2026-12',5200,1500],'lifted');
    is([r.lift.id,r.lift.was,r.lift.now,r.lift.gain,r.lift.v],['s_bench_press',60,80,20,[60,60,62.5,65,65,67.5,70,70,72.5,75,75,80]],'the exercise of the year');
    is([r.rec.n,r.rec.ex,r.rec.rows.map(x=>[x.id,x.was,x.now,x.gain])],[8,1,[['s_bench_press',50,80,30]]],'records');
    is([r.mus.sets,r.mus.all[0].m,r.mus.all[0].n],[168,'chest',72],'muscles');
    is([r.hour.n,r.hour.usual,r.hour.top],[22,18*60+15,{part:2,wd:3,n:6}],'the hour');is(r.hour.grid[2].reduce((a,b)=>a+b),22,'all in the evening');
    is([r.sport.km,r.sport.n,r.sport.rows.map(x=>[x.k,x.n,x.km]),r.sport.far.k],[71.5,6,[['bike',1,40],['run',3,30],['swim',1,1.5],['yoga',1,0]],'bike'],'other sport');
    is(r.num,{workouts:24,min:1440,sets:168,reps:1080,kg:58275,rec:8,run:3},'the numbers');
    is([r.me.wt.start,r.me.wt.end,r.me.wt.d,r.me.sleep.avg,r.me.food.kcal,r.me.food.p],[80,82,2,405,2100,160],'weight, sleep, food');
  });
  await t('each screen says them, in words',async()=>{
    await says('ydays',['28','days with training','26 more than in 2025']);await says('yvol',['58','in December','more than in 2025']);
    await says('ylift',['+20','Bench Press']);await says('yrec',['8','in 1 exercise','+30 kg','50 kg','80 kg × 5','first entry']);
    await says('yhour',['18:15','Most often on Thursday evenings: 6 workouts in 2026.','6 times','22 workouts','17–22']);await says('ysport',['71.5','Bike','40 km','Run','Swim','Also: Yoga 1']);
    await says('ynum',['58 t','24','168','1,080','8','3','weeks in a row']);await says('yme',['+2','6:45','160 g','cannot be shared']);
  });
  await t('the figures are the app’s own: Statistics, the distribution, the trend’s records',async()=>{
    const x=await ev(()=>{const r=recapYear('2026'),T=statsTotals('2026-01-01','2026-12-31'),D=distSets(statsSessions('2026-01-01','2026-12-31'),365/7),rec=trdRecords('2026-01-01');
      return[[r.num.workouts,T.workouts],[r.num.kg,T.volume],[r.lifted.kg.reduce((a,b)=>a+b),T.volume],[r.num.sets,T.sets],[JSON.stringify(r.mus.dist.dir),JSON.stringify(D.dir)],[r.rec.n,Object.values(rec).reduce((a,l)=>a+l.length,0)]]});
    x.forEach(p=>is(p[0],p[1]));
  });
  await t('a year begun in June is counted from June and says so; nothing is held against it',async()=>{
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>='2026-06-10');ST.activities=ST.activities.filter(a=>a.date>='2026-06-10')",async()=>{
      const r=await Y();is([r.range.part,r.range.since,r.range.months.length,r.range.days],[true,6,7,214]);is([r.days.prev,r.lifted.prev,r.lifted.kg.length],[null,null,7]);
      const s=await show('ydays');ok(s.includes('Counted since June.')&&!/2025/.test(s),s);is(await ev(()=>document.querySelectorAll('.rc-mon span').length),7,'columns');
      ok(await ev(()=>recapYPoster(recapYear('2026'),[],'post').since),'the poster does not say it')});
    await with_("ST.sessions=ST.sessions.filter(s=>s.id!=='old')",async()=>is((await Y()).days.prev,null,'2025 began in March, and it is compared'));
  });
  await t('what has too little behind it has no screen, and one month is not a year',async()=>{
    await with_("ST.sessions=[];ST.activities=[];ST.profile.bw=[];ST.daily={}",async()=>is([(await Y()).screens,await ev(()=>recapYHas('2026'))],[['yme','yend'],false]));
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>='2026-12-01');ST.activities=[];ST.food.log=[]",async()=>is(await ev(()=>[recapYHas('2026'),recapYearDue(),recapYears()]),[false,null,[]]));
    await with_("ST.activities=[]",async()=>ok(!(await Y()).screens.some(k=>/^sp-|^far$|^ysport$/.test(k))));
    await with_("ST.sessions.forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{x.w=20})))",async()=>{const s=(await Y()).screens;ok(!s.includes('yrec')&&!s.includes('ylift'),s.join())});
  });
  await t('the usual hour is told only from real starts: noon, midnight, a photo and another day’s clock are none',async()=>{
    const m=s=>ev(s=>recapYStart(Object.assign({date:'2026-05-05'},(0,eval)('('+s+')'))),s), at=(d,h)=>"{started:new Date('"+d+"T"+h+"').getTime()}";
    is([await m(at('2026-05-05','18:10:00')),await m(at('2026-05-05','12:00:00')),await m(at('2026-05-05','00:00:00')),await m(at('2026-05-06','01:10:00')),await m('{started:0}'),await m("{src:'photo',started:new Date('2026-05-05T18:10:00').getTime()}")],[1090,null,null,null,null,null]);
    await with_("ST.sessions.slice(0,3).forEach(s=>{s.started=0})",async()=>is((await Y()).hour,null,'19 starts'));
    await with_("ST.sessions=ST.sessions.concat(Array.from({length:21},(_,i)=>Object.assign(ryS(addDays('2026-05-20',i),60),{id:'n'+i,started:0})))",async()=>is((await Y()).hour,null,'22 of 45'));
    await with_("ST.sessions.forEach((s,i)=>{if(s.date>'2026-02')s.started=new Date((i%2?s.date+'T00:20:00':s.date+'T23:40:00')).getTime()})",async()=>{const u=(await Y()).hour.usual;ok(u===23*60+45||u===15,'around midnight became '+u)});
  });
  await t('someone under 18 sees no weight: not on the screen, not in the poster',async()=>{
    await with_("ST.profile.born=2010",async()=>{must(await ev(()=>ageMinorNow()),'not read as a minor');is((await Y()).me.wt,null);ok(!/weight|\bkg\b/i.test(await show('yme')),await text());
      ok(!await ev(()=>recapYPoster(recapYear('2026'),['wt'],'post').items.some(x=>/weight/.test(x[1]))),'weight in the poster')});
  });
  await t('the cycle never appears: with it on, the year, its screens and its poster are the same to the letter',async()=>{
    const all=()=>ev(()=>{const r=recapYear('2026');return JSON.stringify(r)+r.screens.filter(k=>k!=='yend').map(k=>JSON.stringify(RECAP_SCREENS[k](r)).replace(/bm\d+|dzh\d+/g,'')).join('')+JSON.stringify(recapYPoster(r,['wt','sleep','food'],'post'))});
    const a=await all();
    await with_("ST.cycle={has:{v:true,at:1},periods:[{id:'p1',from:'2026-12-03',to:'2026-12-07'}],days:[{id:'d1',date:'2026-12-04',flow:2}]}",async()=>is(await all()===a,true,'something moved'));
    const src=['domain/recap-year.js','ui/screen-recap-year.js','domain/recap-facts.js','ui/screen-recap-facts.js'].map(f=>require('fs').readFileSync(require('path').join(__dirname,'..','public','js',f),'utf8')).join('').replace(/\/\*[\s\S]*?\*\//g,'');
    ok(!/cycle/i.test(src),'the year reads the cycle');
  });

  await t('the screen with weight, sleep and food has no Share and is in no set of pictures; every other one has it',async()=>{
    for(const k of ALL){await show(k);is(await ev(()=>!document.querySelector('.rc-shot').hidden),k!=='yme'&&k!=='yend',k)}
    await show('yme');
    is(await ev(async()=>{let n=0;const was=recapYGive;recapYGive=async f=>{n+=f.length;return'cancelled'};try{await recapYSend(document.querySelector('.rc-shot'));const one=n;await recapYSaveAll(document.querySelector('.rc-shot'),'2026');return[one,n]}finally{recapYGive=was}}),[0,14]);
    ok(!await ev(()=>/6:45|2,100|weight over|sleep/.test(JSON.stringify(recapYPoster(recapYear('2026'),[],'post')))),'the poster gives them away');
    is(await ev(()=>{viewSet('share.mo.on','2026:sleep');return[recapShOn('2026'),recapShOn('2025')]}),[['sleep'],[]],'what is turned on is for this year alone');await ev(()=>viewSet('share.mo.on',''));
  });
  for(const lang of['en','uk'])await t(lang+': no picture has a word cut or past its frame: the poster in three shapes, every screen as a story',async()=>{
    const bad=await ev(async lang=>{const L=ST.settings.lang;ST.settings.lang=lang;await document.fonts.ready;const r=recapYear('2026'),out=[];
      for(const f of['story','post','square'])for(const on of[[],['wt','sleep','food']]){const c=shareCanvas(recapYPoster(r,on,f));if(c.shareOverflow.length||c.shareCut.length)out.push([f,on.length,c.shareOverflow,c.shareCut]);
        const B=c.shareBoxes,d=B.find(b=>b.b==='days'),lab=Math.max(...B.filter(b=>b.b==='lab').map(b=>b.y1)),it=Math.min(...B.filter(b=>b.b==='items').map(b=>b.y0));if(!(lab<d.y0&&d.y1<it&&d.y1-d.y0>60))out.push([f,on.length,'the days',lab,d.y0,d.y1,it])}
      for(let i=0;i<r.screens.length;i++)if(recapYCanShare(r,i)){const c=await recapYShot(r,i);if(c.shareOver.length||c.width*16!==c.height*9)out.push([r.screens[i],c.shareOver,c.width,c.height])}
      ST.settings.lang=L;return out},lang);
    is(bad,[]);is(await ev(()=>document.querySelectorAll('.rc-host').length),0,'the drawing stayed on the page');
  });
  await t('when it is most often: title, sentence and the one worded tile tell the same, and a draw claims no day',async()=>{
    /* the grids are written out here and their answers read off by eye */
    const z=[0,0,0,0,0,0,0], f=g=>ev(g=>recapYOften(g),g);
    is(await f([[10,0,8,0,8,5,0],z,[31,0,31,0,30,35,0],z]),{part:2,wd:5,n:35},'Saturday evening, though Monday has the most of all days');
    is(await f([[9,0,0,0,0,0,0],z,[9,0,9,0,0,0,0],z]),{part:2,wd:null,n:18},'three as full: the evening');
    is(await f([[9,0,0,0,0,0,0],z,[0,0,9,0,0,0,0],z]),null,'a draw');
    /* 12 of the 24 at 7:00, 10 at 18:10 (and two at noon with no clock): the usual is a real start, not 13:00 */
    await with_("ST.sessions.filter(s=>s.date>'2026-02').forEach((s,i)=>{if(i<12)s.started=new Date(s.date+'T07:00:00').getTime()})",async()=>{const h=(await Y()).hour;ok(h.usual===420&&h.top.part===0||h.usual===1095&&h.top.part===2,JSON.stringify([h.usual,h.top]))});
    await show('yhour');is(await ev(()=>[document.querySelectorAll('.y-hours .rc-t b').length,document.querySelector('.y-hours .rc-t.on').innerText.replace(/\s+/g,' '),Math.round(document.querySelectorAll('.y-hours .rc-t')[0].getBoundingClientRect().height)]),[1,'6 times',34],'one worded tile, thin empty rows');
  });
  await t('a picture holds what its screen shows: the hours’ tiles in their colour, the mannequin in a record',async()=>{
    const n=await ev(async()=>{const r=recapYear('2026'),hue=(cv,f)=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(f(d[i],d[i+1],d[i+2]))n++;return n/(cv.width*cv.height)};
      const violet=(a,b,c)=>c>200&&c-b>60, i=k=>r.screens.indexOf(k);const rec=await recapYShot(r,i('yrec')), c=rec.getContext('2d'), k=rec.width/360;
      let lit=0;const d=c.getImageData(28*k,200*k,44*k,360*k).data;for(let j=0;j<d.length;j+=4)if(violet(d[j],d[j+1],d[j+2]))lit++;
      return[hue(await recapYShot(r,i('yhour')),violet),lit]});
    ok(n[0]>.02,'violet in the hours '+n[0]);ok(n[1]>30,'the lit muscle of the record: '+n[1]+' px');
  });

  await t('the sculpted figure stands on the muscles and the records, his and hers, dark and light, and in the pictures sent; no old drawing',async()=>{
    /* The old drawing is flat paint: a body in a handful of colours. The figure is a photo-like relief: thousands. */
    const shades=(k,x,y,w,h)=>ev(async a=>{const [k,x,y,w,h]=a,R=recapYear('2026'),cv=await recapYShot(R,R.screens.indexOf(k)),z=cv.width/360,d=cv.getContext('2d').getImageData(x*z,y*z,w*z,h*z).data,c={};
      let v=0;for(let i=0;i<d.length;i+=4){c[d[i]>>2<<12|d[i+1]>>2<<6|d[i+2]>>2]=1;if(d[i+2]-d[i+1]>60)v++}return[Object.keys(c).length,v]},[k,x,y,w,h]);
    for(const sex of ['m','f'])for(const theme of ['dark','light']){
      await ev(a=>{ST.profile.sex=a[0];ST.settings.theme=a[1];applyTheme()},[sex,theme]);const who=(sex==='m'?'man':'woman')+'-'+theme;
      await show('ymus');await pg.waitForFunction(()=>!document.querySelector('.rc-body [data-bpl]'));
      is(await ev(()=>[...document.querySelectorAll('.rc-body .bplmap')].map(e=>'bplmap '+(e.innerHTML.match(/(wo)?man-(dark|light)/)||[])[0])),['bplmap '+who,'bplmap '+who],who);
      await show('yrec');await pg.waitForFunction(()=>!document.querySelector('.rc-recs [data-bpl]'));
      is(await ev(()=>[document.querySelectorAll('.rc-r2 .exthumb').length>0,[...document.querySelectorAll('.rc-r2 .exthumb')].every(e=>e.querySelector('.bpl-t')&&!e.querySelector('svg'))]),[true,true],who+' records');
      const b=await shades('ymus',60,215,240,225), r=await shades('yrec',28,280,44,300);
      ok(b[0]>600&&b[1]>500,'the picture of the muscles, '+who+': '+b);ok(r[0]>250&&r[1]>30,'the picture of the records, '+who+': '+r);
    }
    const old=await ev(()=>{BODY_PLACES.recap=0;return 1})&&await shades('ymus',60,215,240,225);await ev(()=>{BODY_PLACES.recap=1;ST.profile.sex='m';ST.settings.theme='dark';applyTheme()});
    ok(old[0]<500,'the measure tells the old drawing apart: '+old);
    /* made ahead while the file was still on its way: not kept once it has come */
    is(await ev(()=>{const f=Object.assign({},BPL_FILE);Object.keys(BPL_FILE).forEach(k=>{BPL_FILE[k]=1});const N={R:recapYear('2026'),html:[]},i=N.R.screens.indexOf('ymus');viewSet('recap.look','body');const a=recapHtml(N,i).indexOf('bplmap');Object.assign(BPL_FILE,f);return[a<0,recapHtml(N,i).indexOf('bplmap')>0]}),[true,true],'the drawing stayed after the figure had come');
  });

  await t('a shared record has the new figure on every tile, with its file loaded already or still on its way',async()=>{
    /* On main after the new figures the tiles were empty once their file had loaded: the canvas drew only svg. */
    const shot=()=>ev(async()=>{const R=recapYear('2026'),cv=await recapYShot(R,R.screens.indexOf('yrec')),k=cv.width/360,x=cv.getContext('2d'),host=document.createElement('div');
      host.className='rcs rc-host';host.innerHTML='<div class="rc-main">'+tr(recapInner(R,R.screens.indexOf('yrec')))+'</div>';document.body.appendChild(host);const o=host.getBoundingClientRect(),out=[];
      host.querySelectorAll('.rc-r2 .exthumb').forEach(e=>{const b=e.getBoundingClientRect();if(!b.width)return;const d=x.getImageData((b.left-o.left)*k,(b.top-o.top)*k,b.width*k,b.height*k).data,c={};let lit=0;
        for(let i=0;i<d.length;i+=4){c[d[i]>>3<<10|d[i+1]>>3<<5|d[i+2]>>3]=1;if(d[i+2]-d[i+1]>60&&d[i+2]>150)lit++}out.push([lit,Object.keys(c).length])});host.remove();return out});
    /* lit: the muscle's violet. shades: the figure is a relief of hundreds, the old flat drawing has under 120. */
    const good=(a,w)=>{ok(a.length>0,'no tiles');a.forEach((x,i)=>ok(x[0]>30&&x[1]>150,w+', tile '+i+': lit '+x[0]+' px, '+x[1]+' shades'))};
    await ev(async()=>{for(let i=0;i<200&&!bplReady('thumb');i++)await new Promise(r=>setTimeout(r,50))});good(await shot(),'loaded');
    await pg.route('**/img/body/thumb-*',async r=>{await new Promise(z=>setTimeout(z,700));r.continue()});await ev(()=>{Object.keys(BPL_FILE).forEach(k=>delete BPL_FILE[k])});
    good(await shot(),'on its way');await pg.unroute('**/img/body/thumb-*');
  });

  await t('the best month’s tonnes stand on one line, in the last column too, and inside the screen',async()=>{
    await pg.setViewportSize({width:375,height:667});await show('yvol');
    for(const lang of ['en','uk']){const r=await ev(l=>{setLang(l);const R=Object.assign({},recapYear('2026')), n=R.lifted.kg.length;R.lifted=Object.assign({},R.lifted,{kg:R.lifted.kg.map((v,i)=>i===n-1?160400:90000),best:R.range.months[n-1]});
      document.querySelector('#view .rc-main').innerHTML=tr(recapInner(R,R.screens.indexOf('yvol')));const e=document.querySelector('.rc-lab'),b=e.getBoundingClientRect();return[e.textContent,b.height,b.right<=innerWidth]},lang);
      ok(/160/.test(r[0])&&r[1]<=16.5&&r[2],lang+': '+r)}
    await ev(()=>setLang('en'));await pg.setViewportSize({width:390,height:844});
  });

  await t('the photos of the year: only the ones chosen, big first, a month at a time, and in no picture sent',async()=>{
    const had=await ev(()=>{const s=JSON.stringify({r:ST.recap||{},b:ST.profile.bp||[],n:ST.profile.born||0});window.ryScr=()=>recapYear('2026').screens.indexOf('yph')>=0;return s});
    /* real files in the phone's own store: one colour each, so what is on screen says which photo it is */
    await ev(async()=>{ST.recap={};ST.profile.bp=[];ST.profile.born=1990;const P=[['2026-01-20','front','#d02020'],['2026-01-20','back','#808080'],['2026-05-09','side','#20a020'],['2026-08-20','front','#2020d0']];
      for(const [d,p,c] of P){const v=document.createElement('canvas');v.width=300;v.height=400;const x=v.getContext('2d');x.fillStyle=c;x.fillRect(0,0,300,400);await bpStore(d,p,await new Promise(r=>v.toBlob(r,'image/png')))}});
    is(await ev(()=>[ryScr(),recapYear('2026').shots]),[false,4],'photos exist, none chosen: no screen');
    is(await ev(()=>recapYShots(recapYRange('2026')).map(s=>s.id)),await ev(()=>[bpId('2026-01-20','front'),bpId('2026-01-20','back'),bpId('2026-05-09','side'),bpId('2026-08-20','front')]),'the ids are the photo store’s');
    /* chosen by a tap on their own screen; a second one of the month takes the first one's place */
    await ev(()=>{TAB='prog';NAV=[{screen:'recap',params:{ym:'2026'}}];go('recapPhotos',{ym:'2026'})});
    is(await ev(()=>document.querySelectorAll('.rc-pgrid [aria-pressed="true"]').length),0,'nothing is chosen by itself');
    for(const id of ['bp-2026-01-20-back','bp-2026-01-20-front','bp-2026-05-09-side','bp-2026-08-20-front'])await pg.click('.rc-pgrid [data-id="'+id+'"]');
    is(await ev(()=>[...document.querySelectorAll('.rc-pgrid [aria-pressed="true"]')].map(b=>b.dataset.id)),['bp-2026-01-20-front','bp-2026-05-09-side','bp-2026-08-20-front']);
    is(await ev(()=>recapYear('2026').ph.map(x=>x.date)),['2026-01-20','2026-05-09','2026-08-20']);
    const big=()=>pg.waitForFunction(()=>{const i=document.querySelector('.rc-big img');return i&&i.naturalWidth}).then(()=>ev(()=>{const i=document.querySelector('.rc-big img'),c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.drawImage(i,0,0,1,1);const d=x.getImageData(0,0,1,1).data;return[['red','green','blue'][[0,1,2].sort((a,b)=>d[b]-d[a])[0]],document.querySelector('.rc-bigd').textContent.trim(),document.querySelector('.rc-phs .on').dataset.k]}));
    await show('yph');is(await big(),['red','20January','2026-01']);
    ok(await ev(()=>document.querySelector('.rc-shot').hidden),'a Share button on the photos');
    /* nothing to press lies on the photo; the pencil is a plain icon of the top row, there on this screen only */
    await pg.setViewportSize({width:320,height:568});
    is(await ev(()=>{const B=[...document.querySelectorAll('.rc-hd button')].filter(b=>!b.hidden).map(b=>b.getBoundingClientRect()),t=document.querySelector('.rc-hd span').getBoundingClientRect();
      return[document.querySelectorAll('.rc-big button').length,B.length,B.every(b=>b.width>=44&&b.height>=44&&b.right<=innerWidth),B.every((b,i)=>!i||b.left>=B[i-1].right-.5),t.right<=B[0].left]}),[0,3,true,true,true]);
    await pg.setViewportSize({width:390,height:844});
    await ev(()=>recapStep(-1));is(await ev(()=>document.querySelector('.rc-edit').hidden),true,'the pencil off its screen');await ev(()=>{RECAP_SWT=0;recapStep(1)});is(await ev(()=>document.querySelector('.rc-edit').hidden),false);
    is(await ev(()=>{const R=recapYear('2026');return R.screens.filter((k,i)=>recapYCanShare(R,i)).indexOf('yph')}),-1,'sent with "all screens"');
    /* a tap on a month, then a swipe over the photo: the next chosen one, and past the last one the next screen */
    await pg.click('.rc-phs [data-k="2026-05"]');is(await big(),['green','9May','2026-05']);
    const swipe=dx=>ev(dx=>{RECAP_SWT=0;const b=document.querySelector('.rc-big').getBoundingClientRect(),y=b.top+b.height/2,x=b.left+b.width/2,e=document.elementFromPoint(x,y),T=(k,X)=>e.dispatchEvent(new TouchEvent(k,{bubbles:true,touches:k==='touchend'?[]:[new Touch({identifier:1,target:e,clientX:X,clientY:y})],changedTouches:[]}));T('touchstart',x);T('touchmove',x+dx);T('touchend',x+dx)},dx);
    await swipe(-120);is(await big(),['blue','20August','2026-08']);is(await ev(()=>recapYHere()),'2026:yph','the swipe left the photos');
    await swipe(120);is((await big())[2],'2026-05');await swipe(-120);await swipe(-120);is(await ev(()=>recapYHere()),'2026:yend','past the last photo');
    /* taken off, deleted, another age: gone */
    is(await ev(()=>{recapYPick('2026','2026-01','bp-2026-01-20-front');const a=recapYear('2026').ph.map(x=>x.ym);bpDel('2026-05-09','side');const b=recapYear('2026').ph.map(x=>x.ym);const o=[];[0,2010].forEach(y=>{ST.profile.born=y;save();const R=recapYear('2026');o.push(ryScr(),R.shots)});return[a,b,o]}),[['2026-05','2026-08'],['2026-08'],[false,0,false,0]]);
    await ev(()=>{NAV=[{screen:'recapPhotos',params:{ym:'2026'}}];render()});is(await ev(()=>document.querySelectorAll('.rc-pgrid').length),0,'a minor was offered photos');
    await ev(h=>{h=JSON.parse(h);ST.recap=h.r;ST.profile.bp=h.b;ST.profile.born=h.n;save();RECAP_SWT=0},had);   // a later test sets the clock back, before this swipe
  });

  await t('the days light up for one sport in its own menu colour, the choice stays, and the days of two sports are told',async()=>{
    await show('ydays');
    /* gym 24, run 3, bike, swim and yoga 1 each: the counts by hand (the note at the top) */
    const chips=()=>ev(()=>[...document.querySelectorAll('.rc-chip')].map(b=>(b.getAttribute('aria-label')||b.textContent)+(b.getAttribute('aria-pressed')==='true'?' *':'')));
    const c=await chips();is(c.slice(0,3),['All *','Gym, 24 days','Run, 3 days']);is(c.slice(3).sort(),['Bike, 1 day','Swim, 1 day','Yoga, 1 day']);
    await pg.click('.rc-chip[data-k="run"]');
    ok(/^.*3 days with running 2? ?1 of them together/.test((await text()).replace('2026 ','')),await text());
    is(await ev(()=>[document.querySelectorAll('.rc-t.hue').length,document.querySelectorAll('.rc-t.quiet').length,viewOf('recap.day','')]),[3,25,'run']);
    is(await ev(()=>{const c=s=>{const e=document.createElement('i');e.style.color=s;document.querySelector('.rcs').append(e);const v=getComputedStyle(e).color;e.remove();return v};
      return[getComputedStyle(document.querySelector('.rc-t.hue')).backgroundColor===c('var(--mode-run)'),recapYHue('yoga')===sportHue('yoga'),getComputedStyle(document.querySelector('.rc-chip.on')).outlineStyle]}),[true,true,'none']);
    await ev(()=>render());is((await chips())[2],'Run, 3 days *','after a redraw');
    await pg.click('.rc-chip[data-k="run"]');is((await chips())[0],'All *','the second tap gives every day back');is(await ev(()=>[document.querySelectorAll('.rc-t.hue').length,document.querySelector('.rc-num').textContent]),[0,'28']);
  });

  await t('the card stands from 28 December to 14 January, and is put away for good',async()=>{
    const due=async d=>{await pg.clock.setSystemTime(new Date(d+'T09:00:00Z'));return ev(()=>recapYearDue())};
    is([await due('2026-12-27'),await due('2026-12-28'),await due('2026-12-31'),await due('2027-01-14'),await due('2027-01-15')],[null,'2026','2026','2026',null]);
    await due('2027-01-02');is(await ev(()=>recapYears()),['2026','2025']);
    await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render()});const n=await ev(()=>document.querySelectorAll('.rcopen').length);
    await pg.click('.rchide[aria-label="Hide the yearly recap"]');is(await ev(()=>[document.querySelectorAll('.rcopen').length,ST.recap['2026'].closed,typeof ST.recap['2026'].at]),[n-1,true,'number']);
    await ev(()=>{delete ST.recap;save()});
  });

  await t('the lifted weight as things: the totals by hand, a count that is true and only in the words, one picture whatever the count, no object twice',async()=>{
    const L=await ev(()=>recapThings({id:'2026',from:'2026-01-01',to:'2026-12-31'}));
    is(L.map(x=>[x.k,x.kg]),[['day',2600],['month',5200],['year',58275],['ever',59775]]);
    is(new Set(L.map(x=>x.id)).size,L.length,'an object twice');
    const mass=await ev(()=>SHARE_THINGS.reduce((o,x)=>(o[x.id]=x.kg,o),{}));
    for(const x of L){ok(Math.abs(x.n*mass[x.id]-x.kg)<=(x.rough?.125:.05)*x.kg,JSON.stringify(x));
      await show('things');await pg.click('.rc-chip[data-k="'+x.k+'"]');
      /* Ivan, 22 Dec: «не малювати 5 ведмедів… намалювати лише одного»: one, and most of the stage is its own */
      const g=await ev(async()=>{const im=document.querySelectorAll('.rc-stage img'),i=im[0];await i.decode();const b=i.getBoundingClientRect(),k=Math.min(b.width/i.naturalWidth,b.height/i.naturalHeight);
        return{n:im.length,src:new URL(i.src).pathname,big:Math.max(k*i.naturalWidth/innerWidth,k*i.naturalHeight/innerHeight),h:document.querySelector('.rc-text h2').textContent,p:document.querySelector('.rc-text p:not(.vh)').textContent}});
      is([g.n,g.src],[1,'/img/things/'+x.scene+'.webp'],x.k);ok(g.big>.33,x.k+' '+x.scene+' is small: '+g.big);
      is([g.h,g.p.endsWith(await ev(p=>shareWeighs(p),x))],[await ev(p=>shareTold(p),x),true],g.p);
      if(x.how==='many')ok(g.h.replace(/\D/g,'').includes(String(x.n)),'the count is not in the words: '+g.h);
      ok(g.p.replace(/\u00a0/g,' ').includes(await ev(kg=>recapKg(kg).replace(/\u00a0/g,' '),x.kg)),'the real number is not under it: '+g.p)}
    is(await ev(()=>{ST=JSON.parse(JSON.stringify(ST));return recapThings({id:'2026',from:'2026-01-01',to:'2026-12-31'})}),L,'the same period told something else');
    await ev(()=>viewSet('recap.things',''));
  });
  await t('from a small workout to several years: every amount has a true count of something, and years and months in a row differ',async()=>{
    const r=await ev(()=>{const bad=[];for(let kg=20;kg<2e9;kg=Math.ceil(kg*1.07)){const p=thingPick(kg,'x'+kg,[]);if(!p)bad.push(kg);else if(Math.abs(p.n*p.each-kg)>.125*kg||p.how!=='part'&&p.n%1)bad.push([kg,p])}
      const ids=['2026-09','2026-10','2026-11','2026-12'].map(m=>recapThingMain(m).id);return[bad,ids,thingPick(0,'x',[])]});
    is(r[0],[]);is(r[2],null);r[1].forEach((x,i)=>ok(!i||x!==r[1][i-1],r[1].join()));
  });
  await t('how far: each fact is true to its own number, and nothing is said when nothing is near',async()=>{
    const f=(k,v)=>ev(([k,v])=>{const f=farPick(k,v,'s',[]);return f&&[f.id,f.how,Math.round(f.n*1000)/1000]},[k,v]);
    is([await f('ever',3844),await f('ever',38440),await f('ever',500000)],[['moon','pct',.01],['moon','pct',.1],['equator','times',12]]);
    is([await f('swim',1.5),await f('swim',33.8),await f('sum',3),await f('sum',0)],[['pool','times',30],['channel','times',1],null,null]);
    /* 8 015 km is a fifth of the equator and, within five per cent, New York to Los Angeles and back (7 872) */
    is(await ev(()=>[...new Set(Array.from({length:40},(_,i)=>{const f=farPick('sum',8015,'s'+i,[]);return f.id+' '+Math.round(f.n*100)/100}))].sort()),['equator 0.2','newYorkLosAngeles 2']);
    is(await f('up',8849*3),['everest','times',3]);
    const bad=await ev(()=>{const o=[];['sum','ever','up','swim','run','hike','bike'].forEach(k=>{for(let v=k==='up'?100:.2;v<4e5;v*=1.05){const f=farPick(k,v,'z'+v,[]);if(!f)continue;const x=f.n*f.d/v;if(f.how==='times'?Math.abs(x-1)>.0501:f.how==='over'?x>1||x<.66:Math.abs(x-1)>1e-9||f.n>=1)o.push([k,v,f])}});return o.slice(0,3)});
    is(bad,[]);
  });
  await t('every distance has the picture of its place, one of them, and a part of a way has a line as long as the part',async()=>{
    const fs=require('fs'),path=require('path');
    const r=await ev(()=>{const all=['sum','ever','up','swim','run'].reduce((a,k)=>a.concat(farList(k)),[]), o={};
      all.forEach(x=>[1,3].forEach(n=>{const h=recapFarStage({id:x.id,d:x.d,g:x.g,n,how:'times'});o[x.id]=[(h.match(/<img /g)||[]).length,(h.match(/src="([^"]+)"/)||[])[1],/rc-way/.test(h)]}));
      const p=['equator','moon'].map(id=>{const h=recapFarStage({id,d:1,g:'pct',n:.25,how:'pct'});return[h.match(/src="([^"]+)"/)[1],h.match(/width:([\d.]+)%/)[1]]});return[o,p]});
    const used=new Set();Object.keys(r[0]).forEach(id=>{const x=r[0][id];is([x[0],x[2]],[1,false],id);ok(fs.existsSync(path.join(__dirname,'../public',x[1])),id+': '+x[1]);used.add(path.basename(x[1]))});
    is(r[1],[['/img/places/earth.webp','25.0'],['/img/places/earthmoon.webp','25.0']]);used.add('earthmoon.webp');
    is(fs.readdirSync(path.join(__dirname,'../public/img/places')).filter(f=>!used.has(f)),[],'a picture nothing shows');
  });
  await t('a page for each sport done, with its own numbers, and none for a sport not done',async()=>{
    const say=async(k,w)=>{const s=(await show(k)).replace(/\u00a0/g,' ').replace(/(\d)(km|m|min|h)\b/g,'$1 $2');w.forEach(x=>ok(s.includes(x),k+' does not say "'+x+'": '+s));ok(!/\b0 (km|m|min|h)\b/.test(s)&&!/NaN|undefined|recap\./.test(s),s)};
    await say('sp-run',['30 km','Run','Further than a half marathon','Times 3','Time 3 h','Longest 10 km','6:00 /km']);await say('sp-bike',['40 km','Bike','Times 1','1 h 40 min']);
    await say('sp-swim',['1,500 m','Swim','About 30 lengths of a 50 m pool','40 min']);await say('sp-yoga',['30 min','Yoga','Times 1']);
    await say('far',['77 km','About as far as from London to Brighton','since March 2025','76 km in a straight line'].map(x=>x==='77 km'?'76.5 km':x));
    /* a hike's page is its climb; a watch that lost its place sets no pace; a slope's lift is no climb */
    await with_("ST.activities.push({id:'h',date:'2026-09-05',type:'hike',dist:12,dur:300,elev:2469},{id:'r9',date:'2026-09-06',type:'run',dist:10,dur:20},{id:'sk',date:'2026-02-10',type:'snowboard',dist:40,dur:180,elev:5000})",async()=>{
      await say('sp-hike',['2,469 m','Hiking','Climbed in all. About as high as Galdhøpiggen, the top of Norway.','12 km']);await say('sp-run',['6:00 /km']);
      is((await Y()).far.map(x=>[x.k,Math.round(x.v)]).filter(x=>x[0]==='up'),[],'one sport that climbs, told on its own page');
      is(await ev(()=>recapSportRows('2026-01-01','2026-12-31').find(x=>x.k==='snow').up),0)});
  });
  await t('years of imported activities alone have the days, the distance and a page for each sport',async()=>{
    await with_("ST.sessions=[];ST.profile.bw=[];ST.daily={};ST.food.log=[]",async()=>{is((await Y()).screens,['ydays','ysport','far','sp-run','sp-bike','sp-swim','sp-yoga','yend']);
      is(await ev(()=>recapYears()),['2026'],'2025 has one month');
      for(const k of ['ydays','ysport','far','sp-run']){await show(k);is(await ev(()=>{const b=document.querySelector('.rc-shot'),r=b.getBoundingClientRect();return!b.hidden&&r.width>=44&&r.right<=innerWidth}),true,k+' has no Share')}});
  });
  /* 2025: 3 rides from May; 2026: 24 logged workouts, 2 only on the watch (7 and 8 Jan, 30 min), 1 on both (19 Jan).
     26 workouts, 24 × 60 + 60 = 1500 min, 28 + 2 = 30 days. */
  await t('the gym of the watch counts in the year, and the list says from which month a year is and what it was mostly made of',async()=>{
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>='2026');ST.activities=ST.activities.filter(a=>a.date>='2026').concat(['2026-01-07','2026-01-08','2026-01-19'].map((d,i)=>({id:'w'+i,date:d,type:'strength',dur:30})),['2025-05-03','2025-06-01','2025-07-01'].map((d,i)=>({id:'b'+i,date:d,type:'bike',dist:20,dur:60})),{id:'z',date:'2026-07-04',type:'run',multi:'garmin:1'})",async()=>{
      const r=await Y();is([r.num.workouts,r.num.min,r.num.sets,r.num.kg,r.days.n,r.days.on['2026-01-07'].gym,r.days.on['2026-01-19'].gym],[26,1500,168,58275,30,1,1]);
      is(r.sport.rows.find(x=>x.k==='run').n,3,'an empty piece of a triathlon is not a run');
      const list=async()=>{await ev(()=>{NAV=[{screen:'recapList'}];render()});return(await ev(()=>document.querySelector('#view').innerText)).replace(/\s+/g,' ')};
      const l=await list();ok(l.includes('2026 26 gym workouts 30 days'),l);ok(l.includes('2025 From May: 3 rides 3 days'),l);
    });
  });
  await t('on 22 December the year is there as the year so far, held against last year up to the same day; on the 28th it is the full one',async()=>{
    await pg.clock.setSystemTime(new Date('2026-12-22T19:00:00Z'));
    await with_("ST.sessions=ST.sessions.concat(ryS('2025-12-27',50)).sort((a,b)=>a.date<b.date?1:-1);ST.activities=ST.activities.concat({id:'q',date:'2025-01-02',type:'run',dist:5,dur:30})",async()=>{
      is(await ev(()=>[recapYears(),recapYearDue()]),[['2026','2025'],null]);
      const s=await show('ydays');ok(s.includes('2026 so far')&&/more than by this day in 2025/.test(s),s);
      is((await Y()).days.prev,3,'the day after the 22nd of 2025 was counted');
      await ev(()=>{NAV=[{screen:'recapList'}];render()});const l=(await ev(()=>document.querySelector('#view').innerText)).replace(/\s+/g,' ');
      ok(l.includes('2026 so far Full recap on 28 December')&&l.includes('December 2026 so far Full recap on 1 January'),l);
    });
    await pg.clock.setSystemTime(new Date('2026-12-28T09:00:00Z'));is(await ev(()=>recapTitle('2026')),'2026');await pg.clock.setSystemTime(new Date('2027-01-02T09:00:00Z'));
  });
  await t('Share on a page: the phone’s own sheet, a refused one asks for one more tap, no sheet at all saves the file',async()=>{
    const run=async(how,k)=>{await show(k||'things');return ev(async how=>{const log=[],was=Object.getOwnPropertyDescriptor(navigator,'share'),wc=Object.getOwnPropertyDescriptor(navigator,'canShare'),ck=HTMLAnchorElement.prototype.click;let n=0;
      const set=(k,v)=>Object.defineProperty(navigator,k,{value:v,configurable:true});
      set('share',how==='none'?undefined:async o=>{log.push('share '+o.files.length+' '+o.files[0].type);if(how==='refuse'&&!n++)throw new DOMException('no','NotAllowedError')});set('canShare',how==='none'?undefined:()=>true);
      HTMLAnchorElement.prototype.click=function(){this.download?log.push('file '+this.download):ck.call(this)};
      try{await recapYSend(document.querySelector('.rc-shot'));const b=document.querySelector('#island .iact');if(how==='refuse'){log.push(b?'ready':'nothing');if(b)b.click();await new Promise(r=>setTimeout(r,50))}}
      finally{HTMLAnchorElement.prototype.click=ck;was?Object.defineProperty(navigator,'share',was):delete navigator.share;wc?Object.defineProperty(navigator,'canShare',wc):delete navigator.canShare}
      return log},how)};
    is(await run('ok'),['share 1 image/png']);is(await run('refuse'),['share 1 image/png','ready','share 1 image/png']);
    const f=await run('none');is(f.length,1);ok(/^file .*\.png$/.test(f[0]),f[0]);is(await run('ok','sp-run'),['share 1 image/png']);
  });
  await t('a shared page has its pictures in it: the objects and the sport’s figure',async()=>{
    const dark=await ev(async()=>{const r=recapYear('2026'),out=[];for(const k of ['things','far','sp-run']){const cv=await recapYShot(r,r.screens.indexOf(k)),z=cv.width/360,d=cv.getContext('2d').getImageData(20*z,230*z,320*z,220*z).data,c={};for(let i=0;i<d.length;i+=16)c[d[i]>>3<<10|d[i+1]>>3<<5|d[i+2]>>3]=1;out.push(Object.keys(c).length)}return out});
    dark.forEach(n=>ok(n>60,'shades in the picture: '+dark));
  });

  const at=()=>ev(()=>RECAP_NOW.i), touch=(n)=>ev(n=>{const r=document.querySelector('.rcs'),T=new Touch({identifier:1,target:r,clientX:200,clientY:400}),l=n==='touchstart'?[T]:[];r.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:l,changedTouches:l}))},n);
  const start=()=>ev(()=>{viewSet('recap.play','on');NAV=[];recapOpen('2026')});
  await t('the story goes on by itself; a held finger and Pause stop it, and Pause is kept',async()=>{
    await pg.clock.install({time:new Date('2027-01-02T09:00:00Z')});await start();
    await pg.clock.runFor(100);is(await at(),0);await pg.clock.runFor(8100);is(await at(),1,'after eight seconds');
    await pg.clock.runFor(5000);await touch('touchstart');await pg.clock.runFor(20000);is(await at(),1,'held');await touch('touchend');
    await pg.clock.runFor(2000);is(await at(),1,'let go, it has three seconds left');await pg.clock.runFor(1500);is(await at(),2);
    await pg.click('.rc-play');is(await ev(()=>[document.querySelector('.rc-play').getAttribute('aria-label'),viewOf('recap.play','')]),['Play','off']);await pg.clock.runFor(30000);is(await at(),2,'paused');
    await ev(()=>render());await pg.clock.runFor(30000);is(await at(),2,'paused, after a redraw');
    await pg.click('.rc-play');await pg.clock.runFor(8200);is(await at(),3,'playing again');
  });
  /* a finger drawn sideways over what is at (x, y), the way the browser reports it */
  const slide=(q,dx)=>ev(([q,dx])=>{const e=document.querySelector(q),r=e.getBoundingClientRect(),T=x=>new Touch({identifier:1,target:e,clientX:x,clientY:r.top+20}),go=(n,x,on)=>e.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:on?[T(x)]:[],changedTouches:[T(x)]}));
    go('touchstart',300,1);go('touchmove',300+dx/2,1);go('touchmove',300+dx,1);go('touchend',300+dx,0)},[q,dx]);
  await t('the strip of sports slides without turning the page; a choice keeps the story standing until the person moves on',async()=>{
    await start();await pg.clock.runFor(100);
    await slide('.rc-pick',-160);is(await at(),0,'a finger on the strip turned the page');
    is(await ev(()=>{const p=document.querySelector('.rc-pick'),a=document.querySelectorAll('.rc-chip'),x=a[0].getBoundingClientRect(),y=a[1].getBoundingClientRect(),e=document.elementFromPoint((x.right+y.left)/2,x.top+20);p.scrollLeft=60;return[e===p,p.scrollLeft>0]}),[true,true],'the gap between two sports belongs to the strip, and it slides');
    const left=()=>ev(()=>document.querySelector('.rc-pick').scrollLeft), was=await left();
    await pg.click('.rc-chip[data-k="run"]');is(await left(),was,'the strip jumped under the finger');
    is(await ev(()=>document.querySelector('.rc-play').getAttribute('aria-label')),'Play','it stands and says so');
    await pg.clock.runFor(20000);is(await at(),0,'moved on after a sport was chosen');
    await slide('.rc-pick',60);await ev(()=>render());await pg.clock.runFor(20000);is(await at(),0,'moved on after another touch and a redraw');
    is(await ev(()=>viewOf('recap.play','on')),'on','Pause was not what the person chose');
    await ev(()=>recapStep(1));await pg.clock.runFor(8300);is(await at(),2,'the person moved on, the story goes on');
    await start();await pg.clock.runFor(100);await pg.click('.rc-chip[data-k="gym"]');await pg.click('.rc-play');await pg.clock.runFor(8300);is(await at(),1,'Play lets it go on');
    await ev(()=>viewSet('recap.day','all'));
    await slide('.rc-stage',-160);is(await at(),2,'the same slide outside the strip turns the page');
  });
  await t('it stops at the last screen',async()=>{
    await ev(()=>{viewSet('recap.at','2026:yend');render()});await pg.clock.runFor(20000);is(await at(),15);
  });
  await t('with reduce-motion nothing plays and there is no Pause to press',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'});await start();await pg.clock.runFor(30000);is(await at(),0);ok(!await pg.$('.rc-play'));await pg.emulateMedia({reducedMotion:'no-preference'});
  });
  await t('VoiceOver: every screen has its heading, its place and named buttons',async()=>{
    for(const k of ALL){await show(k);const a=await ev(()=>({h:document.querySelector('.rc-main h2').textContent.trim(),step:document.querySelector('.rc-text .vh').textContent,no:[...document.querySelectorAll('.rcs button')].filter(b=>!(b.getAttribute('aria-label')||b.innerText).trim()).length}));
      ok(a.h&&!/recap\./.test(a.h),k+': '+a.h);ok(/^Screen \d+ of 16$/.test(a.step),a.step);is(a.no,0,k)}
  });
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
