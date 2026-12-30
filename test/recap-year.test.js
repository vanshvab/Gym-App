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
/* By hand, the distances (Ivan, 28 Dec: each sport on its own screen): runs 3 × 10 = 30 km, no place within 5 %, 75 laps
   is past 60, so further than a half marathon (21.1 ≤ 30 ≤ 21.1 × 1.5); 1.5 km of swimming is 30 lengths of 50 m; 40 km
   by bike is near no line (London–Brighton 76) and further than none: no screen. Most kilometres first. */
const ALL=['ydays','yvol','fact','ylift','yrec','ymus','yhour','ysport','far','far1','far2','ynum','yme','yend'];

(async()=>{
  let slowThumbs=false;      // the figure's pictures arrive 700 ms late while it is on
  const P=await boot({wire:pg=>pg.route('**/img/body/thumb-*',async r=>{if(slowThumbs)await new Promise(z=>setTimeout(z,700));r.continue()}),
    lang:'en',seed:'lifter',clockRun:'2027-01-02T09:00:00Z',state:SEED+';window.ryS=ryS;rySeed()',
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
    await with_("ST.activities=[]",async()=>ok(!(await Y()).screens.includes('ysport')));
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
    /* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */
    await with_("window.ageBlocked=()=>false;ST.profile.born=2010",async()=>{must(await ev(()=>ageMinorNow()),'not read as a minor');is((await Y()).me.wt,null);ok(!/weight|\bkg\b/i.test(await show('yme')),await text());
      ok(!await ev(()=>recapYPoster(recapYear('2026'),['wt'],'post').items.some(x=>/weight/.test(x[1]))),'weight in the poster')});
  });
  await t('the cycle never appears: with it on, the year, its screens and its poster are the same to the letter',async()=>{
    const all=()=>ev(()=>{const r=recapYear('2026');return JSON.stringify(r)+r.screens.filter(k=>k!=='yend').map(k=>JSON.stringify(RECAP_SCREENS[k](r)).replace(/bm\d+|dzh\d+/g,'')).join('')+JSON.stringify(recapYPoster(r,['wt','sleep','food'],'post'))});
    /* asked for here and drawn as it stands: a figure whose file comes between the two readings is no word of the cycle */
    await all();await ev(async()=>{while(Object.keys(BPL_FILE).some(k=>BPL_FILE[k]===1))await new Promise(r=>setTimeout(r,50))});
    const a=await all();
    await with_("ST.cycle={has:{v:true,at:1},periods:[{id:'p1',from:'2026-12-03',to:'2026-12-07'}],days:[{id:'d1',date:'2026-12-04',flow:2}]}",async()=>is(await all()===a,true,'something moved'));
    const src=['domain/recap-year.js','ui/screen-recap-year.js'].map(f=>require('fs').readFileSync(require('path').join(__dirname,'..','public','js',f),'utf8')).join('').replace(/\/\*[\s\S]*?\*\//g,'');
    ok(!/cycle/i.test(src),'the year reads the cycle');
  });

  await t('the screen with weight, sleep and food has no Share and is in no set of pictures; every other one has it',async()=>{
    for(const k of ALL){await show(k);is(await ev(()=>!document.querySelector('.rc-shot').hidden),k!=='yme'&&k!=='yend',k)}
    await show('yme');
    is(await ev(async()=>{let n=0;const was=recapYGive;recapYGive=async f=>{n+=f.length;return'cancelled'};try{await recapYSend(document.querySelector('.rc-shot'));const one=n;await recapYSaveAll(document.querySelector('.rc-shot'),'2026');return[one,n]}finally{recapYGive=was}}),[0,12]);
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
    const old=await ev(()=>{window.__rdy=bplReady;bplReady=()=>false;return 1})&&await shades('ymus',60,215,240,225);await ev(()=>{bplReady=window.__rdy;ST.profile.sex='m';ST.settings.theme='dark';applyTheme()});
    ok(old[0]<500,'the measure tells the waiting silhouette from the figure: '+old);
    /* made ahead while the file was still on its way: not kept once it has come */
    is(await ev(()=>{const f=Object.assign({},BPL_FILE);Object.keys(BPL_FILE).forEach(k=>{BPL_FILE[k]=1});const N={R:recapYear('2026'),html:[]},i=N.R.screens.indexOf('ymus');viewSet('recap.look','body');const a=recapHtml(N,i);Object.assign(BPL_FILE,f);const b=recapHtml(N,i);return[a.indexOf('bplstill')>0&&a.indexOf('data-k')<0,b.indexOf('data-k')>0&&b.indexOf('bplstill')<0]}),[true,true],'the silhouette stayed after the figure had come');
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
    slowThumbs=true;await ev(()=>{Object.keys(BPL_FILE).forEach(k=>delete BPL_FILE[k])});
    good(await shot(),'on its way');slowThumbs=false;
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
    /* until 26 Dec 2026 the list left the running year out before 28 December; Ivan, 26 Dec: «Та й 2026 року немає» */
    await due('2026-12-27');is(await ev(()=>[recapYears(),recapYearNow()]),[['2026','2025'],null],'the running year is in the list, its card is not up');
    await due('2027-01-02');is(await ev(()=>recapYears()),['2026','2025']);
    await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render()});const n=await ev(()=>document.querySelectorAll('.rcopen').length);
    await pg.click('.rchide[aria-label="Hide the yearly recap"]');is(await ev(()=>[document.querySelectorAll('.rcopen').length,ST.recap['2026'].closed,typeof ST.recap['2026'].at]),[n-1,true,'number']);
    await ev(()=>{delete ST.recap;save()});
  });

  await t('on 28 December Statistics grew slow: to show the card it told the whole year on every draw; whether a year has a story is asked without telling it',async()=>{
    await pg.clock.setSystemTime(new Date('2026-12-28T09:00:00Z'));
    try{
      const told=await ev(()=>{const real=window.recapYear;let n=0;window.recapYear=y=>{n++;return real(y)};
        try{ST.profile.bw=ST.profile.bw.slice();save();TAB='prog';NAV=[];viewSet('stats.scope','all');render();return[n,!!document.querySelector('.rchide[aria-label="Hide the yearly recap"]')]}finally{window.recapYear=real}});
      is(told,[0,true]);
      /* the short answer is the long one, whatever is left of the year */
      for(const s of ['1','ST.sessions=[]','ST.activities=[]','ST.sessions=[];ST.activities=[]','ST.sessions=[];ST.activities=[];ST.food.log=[];ST.daily={}','ST.sessions=[];ST.activities=[];ST.food.log=[];ST.daily={};ST.profile.bw=[];ST.profile.ms=[]'])
        await with_(s,async()=>{const r=await ev(()=>['2025','2026'].map(y=>[recapYAny(y),recapYear(y).screens.length>0]));r.forEach(x=>is(x[0],x[1],s))});
    }finally{await pg.clock.setSystemTime(new Date('2027-01-02T09:00:00Z'))}
  });

  const day=d=>pg.clock.setSystemTime(new Date(d+'T09:00:00Z'));
  /* The page as a person reads it: the years of the switch, the one lit, the year's card (big number, mark, days, its
     name for VoiceOver, null when there is nothing to open) and the names of the months' tiles. */
  const read=()=>ev(()=>{const q=(e,s)=>{const x=e&&e.querySelector(s);return x?x.textContent.trim():''},v=document.querySelector('#view'),c=v.querySelector('.rl-yc');
    return{years:[...v.querySelectorAll('#seg-recap-year [role=tab]')].map(b=>b.textContent.trim()),lit:q(v,'#seg-recap-year [aria-selected=true]'),
      card:c&&[q(c,'.rl-big'),q(c,'small'),q(c,'.rl-end')],say:c&&c.getAttribute('aria-label'),going:(v.querySelector('.rl-m.going')||v).getAttribute('aria-label'),months:[...v.querySelectorAll('button.rl-m')].map(b=>b.getAttribute('aria-label').replace(/\u00a0/g,' '))}});
  const list=async()=>{await ev(()=>{TAB='prog';NAV=[{screen:'recapList'}];render()});return read()};
  const year=async y=>{await pg.click('#seg-recap-year [data-v="'+y+'"]');return read()};
  const YEAR0=()=>ev(()=>{viewSet('recap.year','');NAV=[];render()});
  for(const [lang,y26,y25,going] of[['en','2026','2025','Still going'],['uk','2026 рік','2025 рік','Ще триває']])
    await t(lang+': the year now running was missing from the list: it stands first, is the one shown, says it is still going, and a tap opens its story',async()=>{
      await ev(l=>setLang(l),lang);
      try{
        /* 28 and 2 days by hand (the note at the top). 10 September: 2 gym days × 8 months + the 5th of
           September + 1 Feb, 1 Mar, 4 Jul, 8 Aug = 21 */
        const d=n=>lang==='en'?n+' days':n+(n===21?' день':n<5?' дні':' днів');
        await day('2026-12-27');let L=await list();
        is([L.years,L.lit,L.card,L.say],[['2026','2025'],'2026',['2026',going,d(28)],[y26,d(28),going].join(', ')],'27 December');
        L=await year('2025');is([L.lit,L.card,L.say],['2025',['2025','',d(2)],[y25,d(2)].join(', ')],'a finished year carries no mark');await YEAR0();
        is(await ev(()=>[recapYearDue(),document.querySelectorAll('.rcopen').length]),[null,0],'the card waits for 28 December');
        await ev(()=>{NAV=[];viewSet('stats.scope','all');render()});ok(!await pg.$('.rchide[aria-label="Hide the yearly recap"],.rchide[aria-label="Прибрати підсумок року"]'),'the card of the year is up on 27 December');
        await day('2026-09-10');is((await list()).card,['2026',going,d(21)],'10 September');
        await pg.click('#view .rl-yc');await pg.waitForSelector('.rcs');
        is(await ev(()=>[RECAP_NOW.ym,RECAP_NOW.R.screens[RECAP_NOW.i],document.querySelector('.rc-num').textContent,document.querySelectorAll('.rc-mon span').length]),['2026','ydays','21',9],'the story of the year so far');
        await day('2027-01-02');is((await list()).card,['2026','',d(28)],'2026 is over');
      }finally{await ev(()=>{setLang('en');viewSet('recap.play','off');NAV=[];render()});await day('2027-01-02')}
    });
  await t('a year still going is held against the same days of the year before and says so, not against the whole of it',async()=>{
    /* two workouts at the end of December 2025: 28 against 4 when 2026 is over, against 2 on 27 December */
    await with_("['2025-12-29','2025-12-30'].forEach((d,i)=>ST.sessions.push(Object.assign(ryS(d,50),{id:'late'+i})))",async()=>{
      const both=async()=>{const a=await show('ydays');await ev(()=>setLang('uk'));try{return[a,await show('ydays')]}finally{await ev(()=>setLang('en'))}};
      let s=await both();ok(s[0].includes('24 more than in 2025.')&&s[1].includes('На 24 більше, ніж у 2025.'),'over: '+s);
      await day('2026-12-27');s=await both();ok(s[0].includes('26 more than by this day in 2025.')&&s[1].includes('На 26 більше, ніж на цей день у 2025.'),'going: '+s);
      is(await ev(()=>[recapYVs(3,5,{ym:'2026'},String),recapYVs(3,3,{ym:'2026'},String),recapYVs(3,5,{ym:'2025'},String)]),['It was 5 by this day in 2025.','The same as by this day in 2025.','It was 5 in 2024.']);
      await day('2027-01-02')});
  });
  /* Ivan, 27 Dec: «проблема в тому, що я не бачу, як можна переключити на 25-й чи 24-й рік». By hand, on 27 December: of 2026 the
     eleven months to November, two gym days each; 2025 is a workout on 15 January and a run on 10 March. Beside them, in each
     year from 2019 to 2024, gym on 7 and 21 February and 9 April: 3 days, two months, the February one with two workouts. */
  const OLD="for(let y=2019;y<=2024;y++)['02-07','02-21','04-09'].forEach(d=>ST.sessions.push(Object.assign(ryS(y+'-'+d,50),{id:'o'+y+d})))";
  await t('the years before could not be reached: each is a tap away on the switch, with its own card and its own months',async()=>{
    await day('2026-12-27');await YEAR0();
    await with_(OLD,async()=>{
      const M=['November','October','September','August','July','June','May','April','March','February','January'];
      let L=await list();is([L.years,L.lit,L.card],[['2026','2025','2024','2023','2022','2021','2020','2019'],'2026',['2026','Still going','28 days']]);
      const also={August:', 1 other activity',July:', 1 swim and 1 ride',March:', 1 run',February:', 1 run',January:', 1 run'};
      is(L.months.map(x=>x.replace('1 ride and 1 swim','1 swim and 1 ride')),M.map(m=>m+' 2026, 2 workouts'+(also[m]||'')),'2026');
      L=await year('2025');is([L.lit,L.card,L.months],['2025',['2025','','2 days'],['March 2025, 1 run','January 2025, 1 workout']]);
      for(const y of ['2024','2023','2022','2021','2020','2019']){L=await year(y);is([L.lit,L.card,L.months],[y,[y,'','3 days'],['April '+y+', 1 workout','February '+y+', 2 workouts']])}
    });
    await YEAR0();
  });
  await t('with eight years the switch scrolls inside itself, 44 px a year, whole names, and the chosen year stands in view',async()=>{
    await with_(OLD,async()=>{
      for(const y of ['2019','2022','2026']){
        await ev(y=>{viewSet('recap.year',y);NAV=[];render()},y);await list();await pg.waitForTimeout(500);
        const m=await ev(()=>{const s=document.querySelector('#seg-recap-year'),r=s.getBoundingClientRect(),b=s.querySelector('[aria-selected=true]'),x=b.getBoundingClientRect();
          return{y:b.textContent,inside:x.left>=r.left-1&&x.right<=r.right+1,small:[...s.querySelectorAll('button')].filter(e=>{const q=e.getBoundingClientRect(),l=e.querySelector('.k-slb').getBoundingClientRect();return q.height<44||q.width<44||l.width>q.width}).length,own:s.scrollWidth>s.clientWidth,page:document.documentElement.scrollWidth<=innerWidth}});
        is(m,{y,inside:true,small:0,own:true,page:true});
      }});
    await YEAR0();
  });
  await t('with more years than fit, the edge of the switch cuts a year, so it is seen that the strip slides; two stand whole',async()=>{
    /* cut: the names of the years that cross the strip's right edge, at least a third of a name still showing */
    const cut=()=>ev(()=>{const s=document.querySelector('#seg-recap-year'),r=s.getBoundingClientRect().right;return{more:s.scrollWidth>s.clientWidth+1,cut:[...s.querySelectorAll('button')].map(b=>b.querySelector('.k-slb')).filter(e=>{const x=e.getBoundingClientRect();return x.left+x.width/3<r&&x.right>r}).map(e=>e.textContent),small:[...s.querySelectorAll('button')].filter(b=>b.offsetWidth<44).length}});
    try{for(const w of [320,375,390,430]){await pg.setViewportSize({width:w,height:844});
      await with_(OLD,async()=>{await YEAR0();await list();is(await cut(),{more:true,cut:['2023'],small:0},w+' px, eight years')});
      await with_(OLD.replace('2019','2024'),async()=>{await list();is(await cut(),{more:true,cut:['2024'],small:0},w+' px, three years')});
      await with_(OLD.replace('2019','2025'),async()=>{await list();is(await cut(),{more:false,cut:[],small:0},w+' px, two years')})}
    }finally{await pg.setViewportSize({width:390,height:844});await YEAR0()}
  });
  await t('a look at an old year and back does not hold the page on last year after New Year; the year just begun is there from its first workout',async()=>{
    await day('2026-12-27');await list();await year('2025');await year('2026');
    await day('2027-01-20');is([(await list()).years,(await read()).lit],[['2026','2025'],'2026'],'nothing trained in 2027 yet');
    await with_("ST.sessions.push(Object.assign(ryS('2027-01-04',50),{id:'ny'}))",async()=>{
      const L=await list();is([L.years,L.lit,L.card,L.say,L.months],[['2027','2026','2025'],'2027',['2027','Still going','1 day'],null,[]]);
      is((await year('2026')).card,['2026','','28 days'])});
    await YEAR0();await day('2026-12-27');
  });
  await t('the month now running was missing from its year: it stands first with its own days, says it is still going and opens nothing; other years have none',async()=>{
    await with_("ST.sessions=ST.sessions.filter(s=>s.date<'2026-12-01');ST.activities=ST.activities.filter(a=>a.date<'2026-12-01');['2026-12-04','2026-12-11'].forEach((d,i)=>ST.sessions.push(Object.assign(ryS(d,50),{id:'go'+i})))",async()=>{
      const L=await list();ok(/^December 2026, .*2.*, Still going$/.test(L.going),L.going);
      is(await ev(()=>{const c=document.querySelector('.rl-g').firstElementChild;return[c.className,c.tagName,c.querySelector('.on').getAttribute('d').split('M').length-1]}),['card rl-m going','DIV',2]);
      await year('2025');ok(!await pg.$('.rl-m.going'),'last year has a month still going')});
    await with_("ST.sessions=ST.sessions.filter(s=>s.date<'2026-12-01');ST.activities=ST.activities.filter(a=>a.date<'2026-12-01')",async()=>{await list();ok(!await pg.$('.rl-m.going'),'a running month with nothing in it')});
    await YEAR0();
  });
  await t('the list of months scrolls again once a story is closed: the lock is the story\'s own, set and taken off by the draw',async()=>{
    /* Ivan, 28 Dec: «не можу свайпнути і побачити нижні місяці. Меню перекриває». On the iPhone the page lock, read off
       html:has(#view>.rcs), stayed after the story had gone. Now render() names it on html and takes it away by name. */
    const lock=()=>ev(()=>[document.documentElement.classList.contains('rc-on'),getComputedStyle(document.documentElement).overflowY,getComputedStyle(document.body).overflowY]);
    await list();is(await lock(),[false,'auto','visible'],'the list');
    await pg.click('#view button.rl-m');await pg.waitForSelector('.rcs');is(await lock(),[true,'hidden','hidden'],'the story');
    await ev(()=>navBack());await pg.waitForSelector('#view .rl-y');is(await lock(),[false,'auto','visible'],'back on the list');
    const end=await ev(()=>{scrollTo(0,1e6);const m=[...document.querySelectorAll('#view .rl-m')].pop().getBoundingClientRect(),b=document.querySelector('nav.tabbar').getBoundingClientRect();return[scrollY>0,m.bottom<=b.top]});
    is(end,[true,true],'scrolled down, the last month clears the menu');
    await ev(()=>scrollTo(0,0));await YEAR0();
  });
  await t('Back from a story, the year\'s or a month\'s, returns to the year that was chosen',async()=>{
    await list();await year('2025');
    for(const s of ['.rl-yc','button.rl-m']){await pg.click('#view '+s);await pg.waitForSelector('.rcs');ok(/2025/.test(await text()),'another year opened');
      await ev(()=>navBack());await pg.waitForSelector('#view .rl-y');const L=await read();is([L.lit,L.card[0]],['2025','2025'],s)}
    await YEAR0();
  });
  await t('one year has no switch, and a chosen year that is gone gives way to the newest',async()=>{
    await list();await year('2025');
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>='2026');ST.activities=ST.activities.filter(a=>a.date>='2026')",async()=>{const L=await list();is([L.years,L.card[0],L.months.length],[[],'2026',11])});
    await YEAR0();
  });
  await t('the squares of a month and of the year are its days: gym full, other sport quieter, the rest empty',async()=>{
    /* March 2026: gym on 5 and 19, a run on 1 March, 28 days of nothing. The year: 24 gym days; other sport alone on
       1 Feb, 1 Mar, 4 Jul and 8 Aug; 365 − 28 = 337 empty */
    await list();const n=s=>ev(s=>Object.fromEntries([...document.querySelector(s).querySelectorAll('.rl-map path')].map(p=>[p.getAttribute('class'),p.getAttribute('d').split('M').length-1]).sort()),s);
    is(await n('#view .rl-m[aria-label^="March 2026"]'),{off:28,on:2,oth:1});is(await n('#view .rl-yc'),{off:337,on:24,oth:4});
  });
  await t('a year of food alone, and one with a single month, say no number that is not there',async()=>{
    const food=(ym,n)=>"for(let i=1;i<="+n+";i++)ST.food.log.push(Object.assign({},ST.food.log[0],{id:'z"+ym+"'+i,date:'"+ym+"-'+String(i).padStart(2,'0')}))";
    const at24=async()=>{await list();const L=await year('2024');return[L.card,L.say,L.months,await ev(()=>[document.querySelector('#view .rl-yc').tagName,document.querySelector('#view .rl-ns').textContent,[...document.querySelectorAll('#view .rl-map path')].every(p=>p.getAttribute('class')==='off')])]};
    await with_('ST.sessions=[];ST.activities=[];'+food('2024-03',20)+';'+food('2024-05',20),async()=>is(await at24(),[['2024','',''],'2024',['May 2024','March 2024'],['BUTTON','',true]],'two months of food'));
    /* and with training only from 2025 on, which is where the years used to begin */
    await with_(food('2024-03',20)+';'+food('2024-05',20),async()=>is(await at24(),[['2024','',''],'2024',['May 2024','March 2024'],['BUTTON','',true]],'food before the first workout'));
    /* one month is a month's story and not a year's: the same card, with nothing to open */
    await with_(food('2024-03',20),async()=>is(await at24(),[['2024','',''],null,['March 2024'],['DIV','',true]],'one month'));
    await YEAR0();
  });
  await t('the name of the block and of its page covers the years too, not months alone',async()=>{
    const names=()=>ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render();const b=document.querySelector('[onclick="go(\'recapList\')"]');const r=[b.querySelector('.anth>span').textContent,b.querySelector('.ants').textContent];b.click();return r.concat(document.querySelector('#view .k-title').textContent.trim())});
    is(await names(),['Recaps','Months and years as short stories','Recaps']);
    await ev(()=>setLang('uk'));try{is(await names(),['Підсумки','Місяці й роки короткими історіями','Підсумки'])}finally{await ev(()=>{setLang('en');NAV=[];render()})}
  });
  await t('a year with a story is reachable even when no finished month has one',async()=>{
    /* one day of food in November is too little for a month's recap; with December's workouts it is a year of two months */
    await day('2026-12-27');
    await with_("ST.sessions=ST.sessions.filter(s=>s.date>='2026-12-01');ST.activities=[];ST.profile.bw=[];ST.daily={};ST.food.log=[Object.assign({},ST.food.log[0],{date:'2026-11-20'})]",async()=>{
      is(await ev(()=>[recapMonths(),recapYears()]),[[],['2026']]);
      ok(await ev(()=>{TAB='prog';NAV=[];viewSet('stats.scope','all');render();const b=document.querySelector('[onclick="go(\'recapList\')"]');return!!b&&!b.querySelector('.pgmon')&&!!b.querySelector('svg')}),'no way to the list, or no icon on it');
      const L=await list();is([L.years,L.card,L.months],[[],['2026','Still going','2 days'],[]])});
    await day('2027-01-02');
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
  /* Ivan, 28 Dec: the yearly report tells its weight as one of the drawn things too; 58,275 kg is worked out above. */
  await t('the year\'s 58,275 kg are one of the drawn things with its fact; each sport its own distance screen, worked out above',async()=>{
    const r=await ev(()=>recapYear('2026'));is(r.fact.total,58275);ok(Math.abs(r.fact.n-58275/r.fact.kg)<1e-9,r.fact.n+' for '+r.fact.kg);
    /* By hand, with the Øresund Bridge (7.845 km, S730): 40 km of riding is 5 crossings (39.2 km, 2 % off) and 30 km of running 4 (31.4 km, 4.4 % off), both inside the 5 % */
    is(r.fars.map(x=>[x.kind,x.km,x.f.id,x.f.n,x.f.how]),[['bike',40,'oresund',5,'times'],['run',30,'oresund',4,'times'],['swim',1.5,'pool',30,'times']]);
    is([await show('far'),await show('far1'),await show('far2')].map(x=>x.replace(/\u00a0/g,' ')).map(x=>[/Ridden in 2026/.test(x),/Run in 2026/.test(x),/Swum in 2026/.test(x)]),[[true,false,false],[false,true,false],[false,false,true]],'the sport and the year are said');
    await ev(id=>viewSet('recap.thing',id),r.fact.id);await show('fact');const q=await ev(()=>[document.querySelector('.rc-text').innerText.replace(/\s+/g,' '),document.querySelector('.rc-art').getAttribute('src'),(document.querySelector('.rc-fact')||{}).textContent]);
    ok(/58 t lifted in 2026/.test(q[0].replace(/\u00a0/g,' ')),q[0]);ok(q[1].indexOf('img/things/'+r.fact.scene+'.')===0,q[1]);ok(q[2]&&q[2].length>10,'no fact');
  });
  /* By hand: 58,275 ÷ 1,540 = 37.8 cars, ÷ 40,000 = 1.46 lorries (1.5), ÷ 6,000 = 9.7 elephants (9.5). */
  await t('the year\'s weight is beside several things, a strip chooses one, and the choice is what is shared (Ivan, 30 Dec)',async()=>{
    await ev(()=>viewSet('recap.thing','all'));const s=(await show('fact')).replace(/\s+/g,' ');
    ok(/58 ?t lifted in 2026/.test(s)&&/≈ 38 cars/.test(s)&&/≈ 1\.5 loaded lorries/.test(s)&&/≈ 9\.5 African elephants/.test(s),s);
    const top=()=>ev(()=>Math.round(document.querySelector('.rc-thp').getBoundingClientRect().top)), y0=await top();
    await pg.click('.rc-th[data-k="lorry"]');is(await ev(()=>[document.querySelector('.rc-art').getAttribute('src').split('.')[0],document.querySelector('.rc-num').textContent,viewOf('recap.thing','')]),['img/things/lorry','≈ 1.5','lorry']);
    is(await top(),y0,'the strip moved under the finger');
    await ev(()=>render());is(await ev(()=>document.querySelector('.rc-th.on').dataset.k),'lorry','the choice after a redraw');
    await pg.click('.rc-th[data-k="all"]');await pg.click('.rc-thg[data-k="elephant"]');is(await ev(()=>document.querySelector('.rc-th.on').dataset.k),'elephant','a tile opens its thing');
    await pg.click('.rc-shot');await pg.waitForSelector('#rcthimg[src]');const a=await ev(()=>document.querySelector('#rcthimg').src);
    await pg.click('.rc-th[data-k="car"]');await pg.waitForFunction(a=>document.querySelector('#rcthimg').src!==a,a);
    is(await ev(async()=>{const was=recapYGive;let f=[];recapYGive=async x=>{f=x;return'cancelled'};try{await recapThGo(document.querySelector('.cps-go'),'2026')}finally{recapYGive=was}return[f.length,f[0].type,viewOf('recap.thing','')]}),[1,'image/png','car']);
    is(await ev(async()=>{const o=[];for(const k of['all'].concat(recapThings(recapOf('2026')).map(x=>x.id))){viewSet('recap.thing',k);const R=recapOf('2026');o.push(...(await recapYShot(R,R.screens.indexOf('fact'))).shareOver)}viewSet('recap.thing','all');return o}),[],'words past the edge of the picture');
    await ev(()=>navBack());is(await ev(()=>[!!document.querySelector('.rcs'),document.querySelectorAll('.rc-thg').length]),[true,4],'Back to the story');
  });
  await t('it stops at the last screen',async()=>{
    await ev(()=>{viewSet('recap.at','2026:yend');render()});await pg.clock.runFor(20000);is(await at(),13);
  });
  await t('with reduce-motion nothing plays and there is no Pause to press',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'});await start();await pg.clock.runFor(30000);is(await at(),0);ok(!await pg.$('.rc-play'));await pg.emulateMedia({reducedMotion:'no-preference'});
  });
  await t('VoiceOver: every screen has its heading, its place and named buttons',async()=>{
    for(const k of ALL){await show(k);const a=await ev(()=>({h:document.querySelector('.rc-main h2').textContent.trim(),step:document.querySelector('.rc-text .vh').textContent,no:[...document.querySelectorAll('.rcs button')].filter(b=>!(b.getAttribute('aria-label')||b.innerText).trim()).length}));
      ok(a.h&&!/recap\./.test(a.h),k+': '+a.h);ok(/^Screen \d+ of 14$/.test(a.step),a.step);is(a.no,0,k)}
  });
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
