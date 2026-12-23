/* OVERHUMAN — Fill the rest of the day: the arithmetic (domain/day-fill.js)

   Ivan, 21 Dec 2026, of picture v3: «Погоджую, подобається». His words on
   the way there: «хочу ще впливати на цифри… 130 замість 125» (the wheel and
   the recalculation), «чи треба доїсти 50 грам, які лишилися в баночці»
   (Finish the pack).

   Real data only: the foods are the USDA SR Legacy rows of data/foods.js, read
   here in Node from the file itself, and every expected number is worked out
   here from those rows or by hand (the worked examples are the v3 notes'):
     the starting set of the picture  147.5 + 57 + 106.8 + 330 + 325 + (52.5 + 88.4) = 1107.2 kcal, P 99.87
     yogurt 250 → 130 g               −70.8 kcal, P −12.24 → 1036.4 kcal, P 87.63: out of the band
     chicken 200 → 240 g             +66 kcal, P +12.4 → 1102.4 kcal, P 100.03: in it
     the pack                         500 g jar, 200 g logged since 19 Dec → 300 g left; after 250 g, 50 g:
                                      +29.5 kcal, P +5.1 → 1136.7 kcal

     node test/day-fill.test.js                                              */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const {DFILL_SEED,GOALS,MENU,TIMES,DAY22,DAY22_MENU,DAY22_SEED}=require('./day-fill-seed.js');

/* The catalogue, read independently of the app. */
const box={};vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','data','foods.js'),'utf8')+';this.ROWS=FOOD_ROWS',box);
const ROW={};box.ROWS.forEach(r=>{ROW[r[0]]={id:r[0],en:r[3],uk:r[4],per:{kcal:r[7][0],p:r[7][1],c:r[7][2],f:r[7][3]}}});
const BYNAME={};Object.values(ROW).forEach(r=>{BYNAME[r.uk]=r;BYNAME[r.en]=r});
const kcalOf=(id,g)=>ROW[id].per.kcal*g/100, pOf=(id,g)=>ROW[id].per.p*g/100;
/* A row's totals from the catalogue: the food and the fat cooked with it. */
function rowTot(r){
  const a=BYNAME[r.name], b=r.pair?BYNAME[r.pair.name]:null;
  if(!a||(r.pair&&!b))throw new Error('not a catalogue food: '+r.name);
  const t={kcal:a.per.kcal*r.g/100,p:a.per.p*r.g/100,c:a.per.c*r.g/100,f:a.per.f*r.g/100};
  if(b){t.kcal+=b.per.kcal*r.g2/100;t.p+=b.per.p*r.g2/100;t.c+=b.per.c*r.g2/100;t.f+=b.per.f*r.g2/100}
  return t;
}
const sumRows=rows=>rows.reduce((s,r)=>{const t=rowTot(r);return{kcal:s.kcal+t.kcal,p:s.p+t.p,c:s.c+t.c,f:s.f+t.f}},{kcal:0,p:0,c:0,f:0});
/* The role by the spec's rule (P7), from the catalogue: kcal from protein 4/g, carbohydrate 4/g, fat 9/g. */
function roleOf(per){const p=4*per.p,c=4*per.c,f=9*per.f,e=p+c+f;
  return p/e>=0.4?'protein':f/e>=0.6?'fat':per.kcal<80&&c>=p&&c>=f?'veg':'carb'}

let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function near(a,b,e,m){if(!(Math.abs(a-b)<=(e||1e-6)))throw new Error((m||'')+' expected '+b+', got '+a)}

/* A deterministic random number source for the property runs. */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}}

(async()=>{
  let P;
  /* Monday 21 Dec 2026, 15:30: breakfast and lunch logged, the snack (16:40) and dinner (21:00) ahead. */
  try{P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-21T15:30:00',
    state:"ST.food.log=[];if(ST.supps)ST.supps.stack=[];ST.settings.cycleCarbs=false;"+DFILL_SEED+";ST.food.goals="+JSON.stringify(GOALS)+";save();"})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  const plan=()=>ev(()=>{DFILL_MEMO=null;const p=dfillPlan(today());return p&&JSON.parse(JSON.stringify(p))});

  await t('what is left is the day\'s target less breakfast and lunch, worked out from the catalogue',async()=>{
    const L=await ev(()=>dfillRemain(today()));
    let k=0,p=0;MENU.slice(0,2).forEach(m=>m.forEach(([id,g])=>{k+=kcalOf(id,g);p+=pOf(id,g)}));
    /* the diary rounds a day's totals to whole numbers (sumFood) */
    eq([L.kcal,L.p],[GOALS.kcal-Math.round(k),GOALS.p-Math.round(p)],'remainder');
  });

  await t('the card offers a set within ±10 % of the calories left and at least 90 % of the protein, from the catalogue',async()=>{
    const p=await plan();ok(p&&p.state==='ok','no set: '+JSON.stringify(p&&p.state));
    const T=sumRows(p.rows);
    ok(Math.abs(T.kcal-p.L.kcal)<=0.1*p.L.kcal,'calories '+T.kcal+' for '+p.L.kcal);
    ok(T.p>=0.9*p.L.p,'protein '+T.p+' for '+p.L.p);
    near(T.kcal,p.tot.kcal,1e-6,'the card\'s own total');
    ok(p.ok,'it does not say within target');
  });

  await t('only the meals still ahead get food, and a meal 31 min past its time gets none (29 min: it does)',async()=>{
    const r=await ev(()=>{DFILL_MEMO=null;const a=dfillPlan(today(),{now:1000+31});DFILL_MEMO=null;const b=dfillPlan(today(),{now:1000+29});
      return{a:a&&a.rows.map(x=>x.slot),b:b&&b.rows.map(x=>x.slot),as:a&&a.slots.map(s=>s.id),bs:b&&b.slots.map(s=>s.id)}});
    ok(r.as&&r.as.indexOf('s1')<0&&r.a.indexOf('s1')<0,'the snack at 16:40 still had food at 17:11: '+JSON.stringify(r));
    ok(r.bs&&r.bs.indexOf('s1')>=0,'the snack at 16:40 was dropped at 17:09');
    const p=await plan();
    ok(p.rows.every(x=>x.slot==='s1'||x.slot==='d'),'food went into a meal already logged: '+p.rows.map(x=>x.slot));
  });

  await t('at 08:11 nobody is told to finish the day: it is offered from five hours before the last meal (dinner 21:00 → 16:00)',async()=>{
    const r=await ev(()=>{const last=foodMeals(today()).slice(-1)[0].t;return[last].concat([491,959,960,1300].map(m=>dfillLate(today(),m)))});
    eq(r,[1260,false,false,true,true]);
  });

  await t('the same diary gives the same set every time',async()=>{
    const a=await plan(), b=await plan();
    eq(b.rows.map(r=>[r.name,r.g,r.slot]),a.rows.map(r=>[r.name,r.g,r.slot]));
  });

  await t('every portion is ½, 1 or 1½ of the usual amount (the median logged), in 10 g',async()=>{
    const p=await plan();
    /* the usual amounts of the seed, from its menu: every food is logged at one amount */
    const usual={};MENU.forEach(m=>m.forEach(([id,g])=>{usual[ROW[id].uk]=g}));
    p.rows.forEach(r=>{
      const u=Math.max(10,Math.round(usual[r.name]/10)*10);
      ok([0.5,1,1.5].some(m=>Math.max(10,Math.round(u*m/10)*10)===r.g),r.name+' '+r.g+' g is not a step of '+u);
      ok(r.g%10===0,r.name+' '+r.g+' g is not in 10 g');
    });
  });

  await t('the roles follow where the calories come from (P7), on the catalogue',async()=>{
    const r=await ev(()=>['gy-0','chk-cook','olive-oil','broc','blueb','rice-w-c','egg-boil','banana'].map(id=>[id,dfillRole(baseById(id).per)]));
    r.forEach(([id,role])=>eq(role,roleOf(ROW[id].per),id));
    eq(r.map(x=>x[1]),['protein','protein','fat','veg','veg','carb','fat','carb'],'by hand');
  });

  await t('a vegetable and the oil it is always cooked with are one row (broccoli + olive oil)',async()=>{
    const c=await ev(()=>dfillCands(today()).map(x=>[x.name,x.pair&&x.pair.name]));
    const b=c.find(x=>x[0]===ROW.broc.uk);
    eq(b[1],ROW['olive-oil'].uk,'broccoli\'s pair');
  });

  /* The worked example of the v3 notes, on the rows of the picture. */
  const PICT="(function(){var L={kcal:1185,p:101,c:142,f:24};var row=function(id,g,slot,id2,g2){var b=baseById(id),r={k:'b:'+id,name:b.name,per:b.per,usual:g,role:dfillRole(b.per),slot:slot,g:g,pair:null,g2:0};"+
    "if(id2){var o=baseById(id2);r.pair={k:'b:'+id2,name:o.name,per:o.per,usual:g2};r.g2=g2}return r};"+
    "return{L:L,rows:[row('gy-0',250,'s1'),row('blueb',100,'s1'),row('banana',120,'s1'),row('chk-cook',200,'d'),row('rice-w-c',250,'d'),row('broc',150,'d','olive-oil',10)]}})()";
  await t('the picture\'s set comes to 1107.2 kcal and P 99.87, and is within target',async()=>{
    const r=await ev(new Function('const x='+PICT+';const t=dfillTot(x.rows);return{t:t,ok:dfillInBand(t,x.L)}'));
    const hand=147.5+57+106.8+330+325+52.5+88.4;
    near(r.t.kcal,hand,1e-6,'kcal');near(r.t.p,25.5+0.7+1.32+62+6.75+3.6,1e-6,'protein');
    ok(r.ok,'not in the band');
  });

  await t('yogurt 250 → 130 g: the chicken moves 200 → 240 g, nothing else, 1102.4 kcal and P 100.03 (the notes\' example)',async()=>{
    const r=await ev(new Function('const x='+PICT+';x.rows[0].g=130;const a=dfillAdjust(x.rows,{"b:gy-0":1},x.L,"s1");return{a:a,t:dfillTot(a.rows)}'));
    ok(r.a.ok,'it did not fit');
    eq(r.a.moved,{'b:chk-cook':200},'what moved');
    eq(r.a.rows.map(x=>x.g),[130,100,120,240,250,150],'the grams');
    near(r.t.kcal,1107.2-70.8+66,1e-6,'kcal');near(r.t.p,99.87-12.24+12.4,1e-6,'protein');
  });

  await t('yogurt 250 → 260 g stays in the band: nothing else moves, the total grows by 5.9 kcal',async()=>{
    const r=await ev(new Function('const x='+PICT+';x.rows[0].g=260;const a=dfillAdjust(x.rows,{"b:gy-0":1},x.L,"s1");return{a:a,t:dfillTot(a.rows)}'));
    eq(r.a.moved,{},'something moved');near(r.t.kcal,1107.2+5.9,1e-6,'kcal');
  });

  await t('a row the person set is never moved, and nothing goes past ½–1½ of its usual amount',async()=>{
    const r=await ev(new Function('const x='+PICT+';x.rows[3].g=100;const a=dfillAdjust(x.rows,{"b:chk-cook":1},x.L,"d");return a'));
    eq(r.rows[3].g,100,'the chicken the person set');
    r.rows.forEach((x,i)=>{if(i!==3)ok(x.g>=x.usual*0.5&&x.g<=x.usual*1.5,x.name+' '+x.g)});
    if(r.ok){const T=sumRows(r.rows);ok(Math.abs(T.kcal-1185)<=118.5&&T.p>=90.9,'said it fits but '+T.kcal+' / '+T.p)}
  });

  await t('when no other row can make it up, it says so and moves nothing',async()=>{
    const r=await ev(new Function('const x='+PICT+';x.L={kcal:3000,p:250,c:300,f:80};x.rows[0].g=130;return dfillAdjust(x.rows,{"b:gy-0":1},x.L,"s1")'));
    ok(!r.ok,'3000 kcal cannot be reached from a 1100 kcal set');eq(r.moved,{});
  });

  await t('Remove for today: until Wednesday 23rd, back on Thursday 24th, and the set is made without it',async()=>{
    const y='n:'+ROW['gy-0'].uk.toLowerCase();
    const r=await ev(k=>{const was=JSON.stringify(ST.food.fillSkip||[]);dfillSkipAdd(k);DFILL_MEMO=null;const p=dfillPlan(today());
      const out={list:ST.food.fillSkip,back:dfillBackOn(),day:new Date(dfillBackOn()+'T00:00:00').getDay(),in:p&&p.rows.some(x=>x.k===k),
        wed:dfillSkipped(k,'2026-12-23'),thu:dfillSkipped(k,'2026-12-24')};
      dfillSkipSet(JSON.parse(was));return out},y);
    eq(r.list,[{k:y,until:'2026-12-23'}]);eq([r.back,r.day],['2026-12-24',4],'Thursday');
    ok(!r.in,'the yogurt is still offered');ok(r.wed,'already back on Wednesday');ok(!r.thu,'not back on Thursday');
  });

  await t('Replace with: only foods of the same role, from the same meal, not in the set, at most 3',async()=>{
    const r=await ev(()=>{const p=dfillPlan(today());return p.rows.map(x=>({k:x.k,slot:x.slot,role:x.role,sw:dfillSwaps(p,x.k).map(o=>({k:o.c.k,name:o.c.name,slot:o.c.slot,g:o.row.g})),set:p.rows.map(y=>y.k)}))});
    let any=0;
    r.forEach(x=>{ok(x.sw.length<=3,'more than 3');x.sw.forEach(o=>{any++;
      eq(roleOf(BYNAME[o.name].per),x.role,o.name+' for a '+x.role+' row');eq(o.slot,x.slot,o.name+' meal');
      ok(x.set.indexOf(o.k)<0,o.name+' is already in the set')})});
    ok(any>0,'no replacement offered for any row, so this proved nothing');
  });

  await t('a replacement and an amount are kept for today as view choices, and the row says so',async()=>{
    const r=await ev(()=>{const p=dfillPlan(today()), a=p.rows[0], sw=dfillSwaps(p,a.k)[0];
      dfillSetSwap(a.k,sw.c.k);const q=dfillPlan(today());const n=q.rows.find(x=>x.k===sw.c.k);
      dfillSetGrams(sw.c.k,n.g+10);const z=dfillPlan(today()), m=z.rows.find(x=>x.k===sw.c.k);
      const out={was:n.was,from:a.name,mine:!!z.mine[sw.c.k],g:m.g,want:n.g+10,tomorrow:dfillFixed(addDays(today(),1))[sw.c.k]};
      Object.keys(ST.settings.view).filter(k=>/^fill\./.test(k)).forEach(k=>viewSet(k,''));return out});
    eq(r.was,r.from,'instead of');ok(r.mine,'not marked as the person\'s');eq(r.g,r.want,'the grams');eq(r.tomorrow,undefined,'it carried into tomorrow');
  });

  await t('Finish the pack, Ivan\'s case: 500 g jar, 200 g logged since 19 Dec, 250 g suggested → 300 g, +29.5 kcal, P +5.1, 1136.7 kcal',async()=>{
    const r=await ev(new Function('return ('+String(function(x){
      const code='5701234567892', keep={log:ST.food.log,recent:ST.food.recent};
      ST.food.recent=[{name:'Greek yogurt',per:baseById('gy-0').per,code:code,pack:'500 g'}];
      ST.food.log=[{id:'p1',date:'2026-12-19',t:960,name:'Greek yogurt',g:200,per:baseById('gy-0').per,code:code}];
      const pl={L:x.L,tot:dfillTot(x.rows),rows:x.rows};pl.rows[0].code=code;
      const a=dfillPack(pl,'b:gy-0');
      pl.rows[0].g=300;const done=dfillPack(pl,'b:gy-0');pl.rows[0].g=250;
      ST.food.recent=[{name:'Greek yogurt',per:baseById('gy-0').per,code:code,pack:'4 x 125 g'}];const multi=dfillPack(pl,'b:gy-0');
      ST.food.recent=[];const none=dfillPack(pl,'b:gy-0');
      ST.food.recent=[{name:'Greek yogurt',per:baseById('gy-0').per,code:code,pack:'500 g'}];
      ST.food.recent[0].pack='400 g';ST.food.log[0].g=30;const big=dfillPack(pl,'b:gy-0');  // 370 left of 400: 120 g would stay, 30 % of the pack (under half a portion)
      ST.food.recent[0].pack='500 g';ST.food.log[0].g=200;
      pl.rows[0].usual=80;const scrap=dfillPack(pl,'b:gy-0');pl.rows[0].usual=250;       // 50 g is more than half of an 80 g portion
      pl.L={kcal:1000,p:101};const over=dfillPack(pl,'b:gy-0');pl.L=x.L;                  // 1136.7 is over 1000 + 10 %
      ST.food.log.push({id:'p2',date:'2026-12-20',t:960,name:'Greek yogurt',g:300,per:baseById('gy-0').per,code:code},
                       {id:'p3',date:'2026-12-21',t:600,name:'Greek yogurt',g:200,per:baseById('gy-0').per,code:code});
      const next=dfillPack(pl,'b:gy-0');                                                   // 200 + 300 = a pack; a new one from the 21st, 200 g in
      ST.food.log=keep.log;ST.food.recent=keep.recent;
      return{a:a,done:done,multi:multi,none:none,big:big,scrap:scrap,over:over,next:next};
    })+')('+PICT+')'));
    eq([r.a.pack,r.a.left,r.a.rest,r.a.since,r.a.done],[500,300,50,'2026-12-19',false]);
    near(r.a.add.kcal,29.5,1e-9,'kcal');near(r.a.add.p,5.1,1e-9,'protein');near(r.a.tot.kcal,1136.7,1e-9,'total');ok(r.a.ok,'not within target');
    eq(r.done&&[r.done.done,r.done.left],[true,300],'the row at 300 g is finishing the pack');
    eq([r.multi,r.none,r.big,r.scrap,r.over],[null,null,null,null,null],'a line where there must be silence');
    eq(r.next&&[r.next.left,r.next.since],[300,'2026-12-21'],'the next pack');
  });

  await t('Add all: ordinary entries at their meal\'s time, the oil of a pair as its own entry, the card\'s total exactly',async()=>{
    const r=await ev(()=>{const p=dfillPlan(today());return{e:dfillEntries(p),rows:p.rows,slots:p.slots}});
    const n=r.rows.reduce((s,x)=>s+(x.pair?2:1),0);eq(r.e.length,n,'entries');
    r.e.forEach(e=>{const s=r.slots.find(x=>x.id===e.mid);ok(s&&s.t===e.t,e.name+' not at its meal\'s time');eq(e.date,'2026-12-21')});
    const k=r.e.reduce((s,e)=>s+BYNAME[e.name].per.kcal*e.g/100,0);near(k,sumRows(r.rows).kcal,1e-6,'kcal');
  });

  await t('silence: another day, under 250 kcal left, under 18, fewer than 6 regular foods',async()=>{
    const r=await ev(()=>{const g=ST.food.goals, b=ST.profile.born, log=ST.food.log;
      const other=dfillPlan(addDays(today(),-1));
      ST.food.goals=Object.assign({},g,{kcal:dayTotals(today()).kcal+240});DFILL_MEMO=null;const low=dfillPlan(today());ST.food.goals=g;
      ST.profile.born=2010;const minor=dfillPlan(today());ST.profile.born=b;
      const keep={};ST.food.log=log.filter(e=>{if(e.date===today())return true;if(Object.keys(keep).length<5)keep[e.name]=1;return!!keep[e.name]});const few=dfillPlan(today());ST.food.log=log;
      DFILL_MEMO=null;return{other:other,low:low,minor:minor,few:few,still:!!dfillPlan(today())}});
    eq([r.other,r.low,r.minor,r.few],[null,null,null,null]);ok(r.still,'the card did not come back');
  });

  await t('nothing fits and nothing is put aside: the partial set only with half the protein, otherwise silence',async()=>{
    const r=await ev(()=>{const g=ST.food.goals,out=[];
      for(let p=120;p<=900;p+=20){ST.food.goals=Object.assign({},g,{p:p});DFILL_MEMO=null;const x=dfillPlan(today());
        out.push(x&&{s:x.state,rows:x.rows.map(r=>({name:r.name,g:r.g,g2:r.g2,pair:r.pair&&{name:r.pair.name}})),L:x.L})}
      ST.food.goals=g;DFILL_MEMO=null;return out});
    const off=r.filter(x=>x&&x.s==='off');
    ok(off.length,'no protein target made the set fail, so this proved nothing');
    off.forEach(x=>ok(x.rows.length&&sumRows(x.rows).p>=0.5*x.L.p,'a partial set under half the protein: '+sumRows(x.rows).p+' of '+x.L.p));
    ok(r[r.length-1]===null,'900 g of protein left: still a card');
  });

  await t('a food put aside that the day needed: the card says so, with Bring back',async()=>{
    const r=await ev(()=>{const g=ST.food.goals;ST.food.goals=Object.assign({},g,{p:900});
      const keys=dfillCands(today()).filter(c=>c.role==='protein').map(c=>({k:c.k,until:'2026-12-23'}));ST.food.fillSkip=keys;DFILL_MEMO=null;
      const x=dfillPlan(today());ST.food.goals=g;ST.food.fillSkip=[];DFILL_MEMO=null;return x&&{s:x.state,why:x.why,n:x.skips}});
    ok(r,'silence, so there is no way to bring the foods back');eq([r.s,r.why],['off','skip']);ok(r.n>0);
  });

  /* Rule E, on combined data: the list of foods put aside travels in the backup and between devices as one
     answer; what Add all writes is the diary every other module reads. */
  await t('rule E: "put aside" is in the backup and comes back from it as it was',async()=>{
    const r=await ev(()=>{ST.food.fillSkip=[{k:'n:a',until:'2026-12-23'},{k:'n:b',until:'2026-12-22'}];save();
      const o={};Object.keys(ST).forEach(k=>{if(k!=='cloud')o[k]=ST[k]});   // what exportData() writes
      const file=JSON.parse(JSON.stringify(o)), back=syncFill(blank(),JSON.parse(JSON.stringify(o)));ST.food.fillSkip=[];save();
      return{file:file.food.fillSkip,back:back.food.fillSkip}});
    eq(r.file,[{k:'n:a',until:'2026-12-23'},{k:'n:b',until:'2026-12-22'}],'the file');eq(r.back,r.file,'the restored state');
  });

  await t('rule E: the card turned off and the span chosen are in the backup, come back from it, and are synced per field',async()=>{
    const r=await ev(()=>{const was=ST.settings.cards,win=ST.settings.fillWin;cardSet('fill',false);dfillWinSet('14');
      const o={};Object.keys(ST).forEach(k=>{if(k!=='cloud')o[k]=ST[k]});   // what exportData() writes
      const file=JSON.parse(JSON.stringify(o)), back=syncFill(blank(),JSON.parse(JSON.stringify(o)));
      ST.settings.cards=was;ST.settings.fillWin=win;save();
      const f=SYNC_FIELDS.map(p=>[].concat(p).join('.'));
      return{file:[file.settings.cards.fill,file.settings.fillWin],back:[back.settings.cards.fill,back.settings.fillWin],tracked:f.includes('settings.cards')&&f.includes('settings')}});
    eq([r.file,r.back,r.tracked],[[false,'14'],[false,'14'],true]);
  });

  await t('rule E: phone A puts the yogurt aside, phone B later the chicken: the merge takes B\'s answer whole, not both',async()=>{
    const r=await ev(()=>{const rev=CL().rev;CL().rev=rev||5;
      const A={food:{fillSkip:[{k:'n:yogurt',until:'2026-12-23'}]},stamps:{'pick:food.fillSkip':1000}};
      const B={food:{fillSkip:[{k:'n:chicken',until:'2026-12-23'}]},stamps:{'pick:food.fillSkip':2000}};
      const joined={food:{fillSkip:A.food.fillSkip.concat(B.food.fillSkip)}};
      const out=syncSettlePicks(JSON.parse(JSON.stringify(joined)),A,B);
      const out2=syncSettlePicks(JSON.parse(JSON.stringify(joined)),B,A);
      CL().rev=rev;return{a:out.food.fillSkip,b:out2.food.fillSkip,listed:SYNC_PICKS.some(p=>p.join('.')==='food.fillSkip')}});
    ok(r.listed,'not in SYNC_PICKS');
    eq(r.a,[{k:'n:chicken',until:'2026-12-23'}],'the later answer, seen from A');eq(r.b,[{k:'n:chicken',until:'2026-12-23'}],'seen from B');
  });

  await t('rule E: what Add all writes is in the day\'s totals like any entry, and an undo takes it out with a tombstone',async()=>{
    const r=await ev(()=>{const p=dfillPlan(today()), t0=dayTotals(today()).kcal, n0=ST.food.log.length;
      const add=dfillEntries(p).map(o=>addFood(o));const t1=dayTotals(today()).kcal;
      const raw=ST.food.log.filter(e=>e.date===today()).reduce((s,e)=>s+e.per.kcal*e.g/100,0);
      add.forEach(undoAddFood);return{t0:t0,t1:t1,n:ST.food.log.length===n0,gone:add.every(e=>isGone('food',e.id)),
        raw:raw,card:!!dfillPlan(today())}});
    eq(r.t1,Math.round(r.raw),'the day\'s total, worked out from every entry of the day');ok(r.n&&r.gone,'undo');ok(r.card,'the card did not come back after the undo');
  });

  /* v4 (Ivan, 21 Dec: «більше треба, щоб туди йшло і favorites, і продукти, які я використовую, в принципі,
     дуже часто… а не просто те, що я використовую за останні 3 дні чи 4»). In-page, an entry the way the
     seed writes one; the yogurt is logged at 16:00 every day, so its meal is the snack's. */
  const POOL="var ent=function(id,date,t,g){var b=baseById(id);return{id:'v4-'+id+'-'+date+'-'+t,date:date,t:t,name:b.name,g:g,per:Object.assign({},b.per),nut:Object.assign({},b.nut||{}),meal:'x'}};"+
    "var cand=function(id){DFILL_MEMO=null;var n=baseById(id).name,ahead=dfillSlots(today(),930);return dfillCands(today(),ahead[0]&&ahead[0].id).find(function(c){return c.name===n})||null};"+
    "var snack=function(){return cand('gy-0').slot};";
  const pool=f=>ev(new Function('const log=ST.food.log.slice(),fav=ST.food.fav,win=ST.settings.fillWin;try{'+POOL+'return ('+f+')()}finally{ST.food.log=log;ST.food.fav=fav;ST.settings.fillWin=win;DFILL_MEMO=null}'));

  /* The span (Ivan, 21 Dec: «якщо дуже мало даних… використовувати всі дані, які є. Якщо часто і одне те саме,
     то можна робити вибірку останній там тиждень»). */
  const on=(id,dates,t,g)=>"["+dates.map(d=>"ent('"+id+"','"+d+"',"+t+","+g+")").join(',')+"]";
  const dec=(...n)=>n.map(x=>'2026-12-'+String(x).padStart(2,'0'));
  await t('a daily logger with the same foods: Auto takes the last 7 days',async()=>{
    /* the seed: 21 days logged; in the last 7 (15–21 Dec) each of its 20 foods is on 5 or 6 days, over 30 % of 7 */
    const r=await pool("function(){return dfillWindow(today())}");
    eq([r.win,r.auto,r.logged,r.foods,r.total],[7,true,7,20,21]);
  });

  await t('a sparse logger: Auto takes all time, because there are only 5 logged days',async()=>{
    const r=await pool("function(){ST.food.log="+on('oats-r',['2026-10-01','2026-11-01','2026-11-20'],480,80)+".concat("+on('chk-cook',dec(10,20),780,200)+");"+
      "var w=dfillWindow(today());return[w.win,w.auto,w.logged,w.total]}");
    eq(r,['all',true,5,5]);
  });

  await t('regular is on 30 % of the span\'s logged days: 3 of 10 is in, 2 of 10 is out',async()=>{
    /* 28 days chosen; rice on 1–10 Dec (10 logged days); tuna on 3 of them, cod on 2: 30 % of 10 is 3 */
    const r=await pool("function(){ST.food.log="+on('rice-w-c',dec(1,2,3,4,5,6,7,8,9,10),780,250)+".concat("+on('tuna-can',dec(1,2,3),960,120)+","+on('cod-c',dec(4,5),960,150)+");"+
      "ST.settings.fillWin='28';var w=dfillWindow(today());return{w:[w.win,w.auto,w.logged,w.foods],tuna:!!cand('tuna-can'),cod:!!cand('cod-c')}}");
    eq(r.w,[28,false,10,2]);eq([r.tuna,r.cod],[true,false]);
  });

  await t('and on 2 days at least: with 3 logged days (30 % is 0.9) a food on 2 days is in, on 1 day out',async()=>{
    const r=await pool("function(){ST.food.log="+on('rice-w-c',dec(1,2,3),780,250)+".concat("+on('tuna-can',dec(1,2),960,120)+","+on('cod-c',dec(3),960,150)+");"+
      "ST.settings.fillWin='28';return{logged:dfillWindow(today()).logged,tuna:!!cand('tuna-can'),cod:!!cand('cod-c')}}");
    eq([r.logged,r.tuna,r.cod],[3,true,false]);
  });

  await t('the amount and meal of the span win over older ones',async()=>{
    /* turkey: 300 g at 21:00 on 1–3 Nov; 100 g at 16:00 on 17–19 Dec, in the 7 days Auto takes → 100 g, the snack */
    const r=await pool("function(){ST.food.log=ST.food.log.concat("+on('turkey-c',['2026-11-01','2026-11-02','2026-11-03'],1260,300)+","+on('turkey-c',dec(17,18,19),960,100)+");"+
      "var c=cand('turkey-c');return c&&{usual:c.usual,slot:c.slot,snack:snack(),days:c.days}}");
    ok(r,'turkey is not offered');eq([r.usual,r.days],[100,3]);eq(r.slot,r.snack,'the meal');
  });

  await t('an imported day total with no food name is never suggested as a food to eat',async()=>{
    /* What an app that exports only totals leaves in the diary: one nameless entry a day. It is history, not a food,
       and its 40 days must not make a longer span or a count of logged days either. */
    const r=await pool("function(){var w0=dfillWindow(today()),n0=dfillCands(today(),'d').length;"+
      "var one=function(i,name){return{id:'nm-'+i,date:addDays(today(),-i),t:1260,name:name,g:100,per:{kcal:1900,p:150,c:180,f:60},nut:{},meal:'x',src:'import'}};"+
      "var nm=foodNoName('MyFitnessPal');for(var i=1;i<=40;i++)ST.food.log.push(one(i,nm));DFILL_MEMO=null;"+
      "var w=dfillWindow(today()),c=dfillCands(today(),'d'),p=dfillPlan(today());"+
      "return{is:foodNameless(ST.food.log[ST.food.log.length-1]),cand:c.some(function(x){return x.per.kcal===1900}),same:c.length===n0,"+
      "row:!!p&&p.rows.some(function(x){return x.per.kcal===1900}),w:[w0.total,w.total]}}");
    ok(r.is,'ASSUMPTION BROKEN — the entry is not a nameless one');
    eq([r.cand,r.same,r.row],[false,true,false],'the day total among the foods');eq(r.w[1],r.w[0],'logged days');
  });

  await t('a span the person chose overrides Auto: 28 days, read from all 21 logged days',async()=>{
    const r=await pool("function(){dfillWinSet('28');var w=dfillWindow(today());return[w.win,w.auto,w.logged,ST.settings.fillWin]}");
    eq(r,[28,false,21,'28']);
  });

  await t('a favourite counts after one day; one never logged takes its saved amount and the next meal ahead; a food eaten once does not',async()=>{
    const r=await pool("function(){var sh=baseById('shrimp-c'),q=baseById('quinoa-c');ST.food.log=ST.food.log.concat([ent('shrimp-c','2026-12-20',1140,90),ent('cod-c','2026-12-20',1140,150)]);"+
      "ST.food.fav=[{name:sh.name,per:sh.per,g:90},{name:q.name,per:q.per,g:150}];var s=cand('shrimp-c'),qq=cand('quinoa-c'),c=cand('cod-c');"+
      "return{s:s&&[s.fav,s.usual,s.days],q:qq&&[qq.fav,qq.usual,qq.days,qq.slot],next:dfillSlots(today(),930)[0].id,cod:!!c}}");
    eq(r.s,[true,90,1],'shrimp');ok(r.q,'quinoa, never logged, is not offered');eq(r.q.slice(0,3),[true,150,0],'quinoa');eq(r.q[3],r.next,'quinoa\'s meal');
    eq(r.cod,false,'cod, eaten once and not a favourite');
  });

  await t('in a meal the foods are tried favourite first, then by the days logged, then the most recent',async()=>{
    /* by hand: b is the favourite; of the rest d has 12 days; a and c 9 each, c more recent */
    const r=await ev(()=>[{k:'a',fav:false,days:9,lastD:'2026-12-20'},{k:'b',fav:true,days:1,lastD:'2026-11-01'},
      {k:'c',fav:false,days:9,lastD:'2026-12-21'},{k:'d',fav:false,days:12,lastD:'2026-10-01'}].sort(dfillRank).map(x=>x.k));
    eq(r,['b','d','c','a']);
  });

  await t('property, 200 random diaries of catalogue foods: every set is in the band, never over +10 %, in meals ahead, in steps',async()=>{
    const ids=Object.keys(ROW).filter(id=>ROW[id].per.kcal>20);
    const R=rng(20261221);let shown=0;const bad=[];
    for(let n=0;n<200;n++){
      const foods=[];for(let i=0;i<12;i++){const id=ids[Math.floor(R()*ids.length)];if(foods.some(f=>f.id===id))continue;
        foods.push({id:id,home:Math.floor(R()*4),g:10*Math.round((40+R()*260)/10)})}
      const MT=[480,740,1000,1260], now=600+Math.floor(R()*500);
      const log=[];let k=0;
      for(let d=27;d>=1;d--)foods.forEach(f=>{if(R()<0.55)log.push({id:'q'+(k++),back:d,t:MT[f.home],name:ROW[f.id].uk,g:f.g,per:ROW[f.id].per})});
      foods.forEach(f=>{if(MT[f.home]<now-30&&R()<0.7)log.push({id:'q'+(k++),back:0,t:MT[f.home],name:ROW[f.id].uk,g:f.g,per:ROW[f.id].per})});
      const goals={kcal:1800+Math.round(R()*1400),p:110+Math.round(R()*110),c:150+Math.round(R()*200),f:50+Math.round(R()*40)};
      const r=await ev(a=>{ST.food.log=a.log.map(e=>Object.assign({},e,{date:addDays(today(),-e.back)}));ST.food.goals=a.goals;ST.food.fillSkip=[];
        const p=dfillPlan(today(),{now:a.now});return p&&{s:p.state,mine:Object.keys(p.mine).length,rows:p.rows.map(r=>({name:r.name,g:r.g,g2:r.g2,slot:r.slot,usual:r.usual,pair:r.pair&&{name:r.pair.name}})),slots:p.slots}},{log,goals,now});
      if(!r||r.s!=='ok')continue;
      shown++;
      /* what is left, from the catalogue: the target less today's entries (the diary rounds a day's sums) */
      const td=log.filter(e=>e.back===0), Lk=goals.kcal-Math.round(td.reduce((s,e)=>s+e.per.kcal*e.g/100,0)), Lp=goals.p-Math.round(td.reduce((s,e)=>s+e.per.p*e.g/100,0));
      const T=sumRows(r.rows);
      if(!(Math.abs(T.kcal-Lk)<=0.1*Lk+1e-9))bad.push(n+': kcal '+T.kcal.toFixed(1)+' for '+Lk);
      if(!(T.kcal<=1.1*Lk+1e-9))bad.push(n+': over +10 %');
      if(Lp>0&&!(T.p>=0.9*Lp-1e-9))bad.push(n+': protein '+T.p.toFixed(1)+' for '+Lp);
      r.rows.forEach(x=>{
        const s=r.slots.find(y=>y.id===x.slot);
        if(!s||s.t<now-30||td.some(e=>e.t===s.t))bad.push(n+': '+x.name+' in a meal not ahead');
        if(x.g%10||x.g<0.5*x.usual-5||x.g>1.5*x.usual+5)bad.push(n+': '+x.name+' '+x.g+' g of '+x.usual);
      });
    }
    ok(!bad.length,bad.slice(0,5).join(' ; '));
    ok(shown>=40,'only '+shown+' of 200 diaries gave a set, so the property is barely tested');
    console.log('     ('+shown+' of 200 diaries gave a set)');
  });

  /* The meals (Ivan's screenshot, 22 Dec 08:11, nothing eaten: 1724 of 2305 kcal at lunch, 1465 of them one burger
     at 1½ of a portion, and a dinner of persimmon, mandarin and banana). The rule, written out again here from
     S220 and apart from the code: a meal's weight is the median of what it came to on the days it was logged in the
     span, a main meal's kept within ±25 % of the average main meal's; its limit is 1.3 × its share of what is left,
     250 kcal at least. */
  const med=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2};
  const isMain=id=>['b','l','d'].includes(id);
  function sharesOf(ids,usual){
    const m=ids.filter(isMain).map(i=>usual[i]).filter(x=>x>0), mean=m.length?m.reduce((a,b)=>a+b)/m.length:Math.max(...ids.map(i=>usual[i]||0));
    const w={};ids.forEach(i=>{const u=usual[i];w[i]=u==null?(isMain(i)?mean:0.4*mean):u===0?0:isMain(i)?Math.min(1.25*mean,Math.max(0.75*mean,u)):u});
    const sum=ids.reduce((s,i)=>s+w[i],0), out={};ids.forEach(i=>{out[i]=w[i]/sum});return out;
  }
  const limits=(ids,usual,Lk)=>{const h=sharesOf(ids,usual),out={};ids.forEach(i=>{out[i]=Math.max(250,1.3*h[i]*Lk)});return out};
  {
    const Q=await boot({lang:'en',seed:'lifter',clock:'2026-12-22T08:11:00',state:DAY22_SEED});
    const q=(f,a)=>Q.page.evaluate(f,a), F={};Object.entries(DAY22).forEach(([k,f])=>{F[f[0]]={k,kcal:f[2],p:f[3]}});
    const usualG={};DAY22_MENU.forEach(m=>m.slice(1).forEach(([k,g])=>{usualG[k]=g}));
    const plan22=await q(()=>{DFILL_MEMO=null;const p=dfillPlan(today());return JSON.parse(JSON.stringify(p))});
    const FRUIT=['persimmon','mandarin','banana'], PROT=['beef','tuna','burger'];
    const meal=id=>{const r=plan22.rows.filter(x=>x.slot===id).map(x=>Object.assign({g:x.g},F[x.name]));
      return{ks:r.map(x=>x.k),kcal:r.reduce((s,x)=>s+x.kcal*x.g/100,0),p:r.reduce((s,x)=>s+x.p*x.g/100,0)}};
    const M={b:meal('b'),l:meal('l'),d:meal('d')};
    await t('a morning with nothing eaten: lunch is not three quarters of the day, every meal stays within its limit',async()=>{
      /* by hand, the last 7 days: breakfast 187.5 + 200 + 21.6 = 409.1; dinner 162 + 43.2 + 106.8 = 312;
         lunch 1402, 434 or 1228 → median 1228. Average 649.7, so 487.3 / 812.1 / 487.3 → 27.3 / 45.5 / 27.3 % of
         2310 → limits 819, 1365, 819. */
      const lim=limits(['b','l','d'],{b:409.1,l:1228,d:312},2310);
      eq(['b','l','d'].map(i=>Math.round(lim[i])),[819,1365,819],'the limits by hand');
      Object.keys(M).forEach(i=>ok(M[i].kcal<=lim[i]+1,i+': '+Math.round(M[i].kcal)+' kcal, the limit is '+Math.round(lim[i])));
      ok(M.l.kcal<=0.5*2310,'lunch is '+Math.round(M.l.kcal)+' of 2310 kcal');
    });
    await t('a morning with nothing eaten: dinner is not fruit alone, and every main meal has a protein food',async()=>{
      ['b','l','d'].forEach(i=>{ok(M[i].ks.some(k=>!FRUIT.includes(k)),i+' is '+(M[i].ks.join(', ')||'empty'));
        ok(M[i].ks.some(k=>PROT.includes(k)),i+' has no protein food: '+M[i].ks);
        ok(M[i].p>=0.5*217/3,i+' has '+Math.round(M[i].p)+' g of protein, under half of an even third')});
    });
    await t('a morning with nothing eaten: the ready burger and the fruit are never above their usual portion, no food twice',async()=>{
      plan22.rows.forEach(r=>{const k=F[r.name].k;if(k==='burger'||FRUIT.includes(k))ok(r.g<=usualG[k],r.name+' '+r.g+' g of a usual '+usualG[k])});
      eq(new Set(plan22.rows.map(r=>r.k)).size,plan22.rows.length,'foods');
    });
    await t('a partial day says which meal is short and by how much, in one line',async()=>{
      eq(plan22.state,'off');
      const T=M.b.p+M.l.p+M.d.p;ok(T<0.9*217,'the foods do reach the protein ('+T+'), so nothing is short');
      /* 217 g over three main meals is 72 each; the one furthest under it is named */
      const low=['b','l','d'].sort((a,b)=>M[a].p-M[b].p)[0], name={b:'Breakfast',l:'Lunch',d:'Dinner'}[low];
      const txt=await q(()=>{return dfillWhy(dfillPlan(today()))});
      eq(txt,name+': '+Math.round(M[low].p)+' of 72 g of protein. Too few of your usual foods bring more there.');
    });
    await t('in a partial day the amount set on the wheel is kept, a food can be replaced, and the short meal is counted again',async()=>{
      const r=await q(()=>{const p=dfillPlan(today()),b=p.rows.find(x=>/Rice/.test(x.name)),u=p.rows.find(x=>/burger/.test(x.name));
        const pv=dfillPreview(b.k,100);dfillSetGrams(b.k,100);dfillSetGrams(u.k,110);const z=dfillPlan(today());
        const out={st:p.state,g:z.rows.find(x=>x.k===b.k).g,mine:!!z.mine[b.k],pv:!!pv&&Math.round(pv.d.kcal),from:b.g,gap:[z.gap.slot,Math.round(z.gap.has)],bg:z.rows.find(x=>x.k===u.k).g};
        Object.keys(ST.settings.view).filter(k=>/^fill\./.test(k)).forEach(k=>viewSet(k,''));return out});
      eq([r.st,r.g,r.mine,r.bg],['off',100,true,110]);eq(r.pv,Math.round(-1.3*(r.from-100)),'the live line');
      eq(r.gap,['l',Math.round(110*0.25)],'half the burger: lunch has 28 g');
    });
    await t('every meal wants the same few protein foods: a plan is still made, no main meal empty, no food in two meals',async()=>{
      /* whey only at breakfast, cod, chicken and fries only at lunch, evenings of fruit. The best sets of each meal all
         took the same foods, every combination clashed, and the card showed nothing on such a morning (22 Dec). */
      const LOG=[[10,500,"whey",20],[10,810,"chk-cook",140],[10,810,"cod-c",140],[10,810,"pasta-c",240],[10,990,"almond",30],[9,500,"whey",20],[9,810,"chk-cook",140],[9,810,"cod-c",140],[9,810,"fries-oven",230],[9,990,"almond",30],[9,1200,"pear",220],[9,1200,"banana",80],[8,500,"whey",20],[8,500,"cheddar",30],[8,810,"cod-c",140],[8,810,"pasta-c",240],[8,810,"cucumber",140],[8,990,"apple",220],[8,1200,"banana",80],[7,500,"whey",20],[7,500,"cheddar",30],[7,810,"chk-cook",140],[7,810,"cod-c",140],[7,810,"cucumber",140],[7,990,"apple",220],[7,990,"almond",30],[7,1200,"banana",80],[6,500,"whey",20],[6,500,"cheddar",30],[6,810,"cod-c",140],[6,810,"fries-oven",230],[6,810,"pasta-c",240],[6,990,"almond",30],[6,1200,"banana",80],[5,810,"chk-cook",140],[5,810,"cod-c",140],[5,810,"pasta-c",240],[5,810,"cucumber",140],[5,990,"apple",220],[5,990,"almond",30],[5,1200,"pear",220],[5,1200,"banana",80],[4,500,"cheddar",30],[4,810,"chk-cook",140],[4,810,"cod-c",140],[4,810,"cucumber",140],[4,990,"apple",220],[4,1200,"banana",80],[3,500,"whey",20],[3,500,"cheddar",30],[3,810,"chk-cook",140],[3,810,"cod-c",140],[3,810,"fries-oven",230],[3,990,"apple",220],[3,1200,"pear",220],[2,500,"cheddar",30],[2,810,"chk-cook",140],[2,810,"fries-oven",230],[2,990,"apple",220],[2,990,"almond",30],[2,1200,"banana",80],[1,810,"chk-cook",140],[1,810,"cod-c",140],[1,990,"apple",220],[1,990,"almond",30],[1,1200,"pear",220],[1,1200,"banana",80]];
      const r=await q(async log=>{const f0=dayFor,l0=ST.food.log,g0=ST.food.goals,v0=ST.food.fav;
        dayFor=function(){return Object.assign({},f0.apply(this,arguments),{meals:[500,810,990,1200]})};
        try{ST.food.fav=[];ST.food.goals={kcal:1913,p:114,c:230,f:65};
          ST.food.log=log.map((e,i)=>{const b=baseById(e[2]);return{id:'cl'+i,date:addDays(today(),-e[0]),t:e[1],name:b.en,g:e[3],per:b.per,nut:{},meal:'x'}});
          DFILL_MEMO=null;const p=dfillPlan(today(),{now:430});return p&&{state:p.state,rows:p.rows.map(x=>({slot:x.slot,name:x.name,g:x.g,g2:x.g2,pair:x.pair&&{name:x.pair.name}}))}}
        finally{dayFor=f0;ST.food.log=l0;ST.food.goals=g0;ST.food.fav=v0;DFILL_MEMO=null}},LOG);
      ok(r&&r.rows.length,'no plan');
      for(const m of ['b','l','d'])ok(r.rows.some(x=>x.slot===m),'nothing for '+m+': '+JSON.stringify(r.rows));
      const names=r.rows.map(x=>x.name).concat(r.rows.filter(x=>x.pair).map(x=>x.pair.name));eq(new Set(names).size,names.length,'a food in two meals');
      const T=sumRows(r.rows);
      if(r.state==='ok')ok(Math.abs(T.kcal/1913-1)<=0.1+1e-6&&T.p>=0.9*114-1e-6,'within target: '+JSON.stringify(T));
    });
    await t('an oats breakfast with no protein food is not lent chicken; a dinner of fruit is',async()=>{
      const r=await q(()=>{const E=(n,per)=>({name:n,per:per}),c=(k,n,slot,usual,per)=>({k,name:n,per,slot,usual,days:5,fav:false,lastD:'2026-12-20',role:dfillRole(per),pair:null,is:dfillPlate(n,per,usual)});
        const cs=[c('o','Oatmeal','b',300,{kcal:71,p:2.5,c:12,f:1.5}),c('c','Chicken breast','l',200,{kcal:165,p:31,c:0,f:3.6}),c('y','Greek yogurt','s1',250,{kcal:59,p:10.2,c:3.6,f:0.4}),c('b','Banana','d',120,{kcal:89,p:1.1,c:22.8,f:0.3})];
        const of=id=>dfillOffer(cs,id,{}).lent.map(x=>x.k);return{b:of('b'),d:of('d'),noY:dfillOffer(cs,'b',{y:1}).lent.length}});
      eq(r,{b:['y'],d:['c'],noY:0});
    });
    await t('fruit is told from what is only named after one, and a ready dish from its parts',async()=>{
      const r=await q(()=>[['Banana',{kcal:89,p:1.1,c:22.8,f:0.3}],['Хурма',{kcal:81,p:0.6,c:18.6,f:0.2}],['Protein bar banana',{kcal:350,p:33,c:35,f:9}],['Apple pie',{kcal:265,p:2.4,c:37,f:12.5}],
        ['Blackberries',{kcal:43,p:1.4,c:9.6,f:0.5}],['Tomato',{kcal:18,p:0.9,c:3.9,f:0.2}]].map(x=>dfillPlate(x[0],x[1],100).fruit).concat([dfillPlate('Курячий бургер, готовий',{kcal:440,p:25,c:31,f:24},220).ready,dfillPlate('Chicken breast',{kcal:165,p:31,c:0,f:3.6},200).ready]));
      eq(r,[true,true,false,false,true,false,true,false]);
    });
    await t('a food with a picture of its own keeps its place: an orange is a fruit, a boiled egg and mozzarella are breakfast, an eggplant is not',async()=>{
      const r=await q(()=>{const F={kcal:47,p:0.9,c:11.8,f:0.1},P={kcal:150,p:13,c:1,f:10};
        return{fruit:['Orange','Апельсин','Grapefruit','Lime','Green grapes','Green apple','Pomelo','Apricot','Raisins','Dates, Medjool'].filter(n=>!dfillPlate(n,F,120).fruit),
          morning:['Egg','Egg, hard-boiled','Яйце, смажене','Omelette','Egg white, raw','Quail egg','Mozzarella','Ricotta','Feta cheese','Parmesan','Brie','Brunost','Kefir'].filter(n=>!dfillPlate(n,P,100).morning),
          not:['Eggplant','Chicken breast','Tomato'].filter(n=>dfillPlate(n,F,100).morning||dfillPlate(n,F,100).fruit)}});
      eq(r,{fruit:[],morning:[],not:[]});
    });
    await Q.close();
  }

  await t('property, 300 random mornings of catalogue foods: no meal over its limit, no main meal of fruit alone or without protein where a food for it exists, the total in the band or named as short',async()=>{
    /* Three main meals and two snacks ahead (07:00). Every food is logged daily for 8 days, so its meal, its amount
       and its regularity are given, and the usual size of a meal is the sum of its foods. */
    const FR=/^(Banana|Apple|Orange|Blueberries|Strawberries|Raspberries|Mango|Pineapple|Kiwi|Pear|Grapes)$/;
    const pool={prot:[],side:[],fruit:[]};
    Object.values(ROW).forEach(r=>{const e=4*r.per.p+4*r.per.c+9*r.per.f;if(!(e>0)||/raw|dry|juice|flour/i.test(r.en))return;
      if(FR.test(r.en))pool.fruit.push(r);else if(4*r.per.p/e>=0.4&&r.per.kcal>60&&r.per.kcal<250)pool.prot.push(r);else if(r.per.kcal<270&&r.per.kcal>40&&4*r.per.c/e>0.6)pool.side.push(r)});
    ok(pool.prot.length>8&&pool.side.length>8&&pool.fruit.length>8,'the pools: '+[pool.prot.length,pool.side.length,pool.fruit.length]);
    const R=rng(20261222), pick=a=>a[Math.floor(R()*a.length)], T5={b:480,l:780,s1:960,s2:1140,d:1260};let full=0,part=0;const bad=[];
    const ids=await ev(()=>foodMeals(today()).map(m=>[m.id,m.t]));
    const at=Object.fromEntries(ids), order=ids.map(x=>x[0]);
    ok(['b','l','d'].every(i=>at[i]!=null),'the day has no three main meals: '+JSON.stringify(ids));
    for(let n=0;n<300;n++){
      const foods=[], put=(r,slot,g)=>{if(!foods.some(f=>f.r===r))foods.push({r,slot,g:10*Math.round(g/10)})};
      order.forEach(slot=>{
        if(!isMain(slot)){if(R()<0.7)put(pick(pool.fruit),slot,80+R()*120);return}
        const kind=R();   // a quarter of the main meals are fruit alone, a quarter have no protein
        if(kind<0.25){put(pick(pool.fruit),slot,100+R()*150);put(pick(pool.fruit),slot,100+R()*150);return}
        if(kind>0.5)put(pick(pool.prot),slot,120+R()*150);if(kind>0.75)put(pick(pool.prot),slot,120+R()*150);
        put(pick(pool.side),slot,120+R()*200);put(pick(pool.side),slot,120+R()*200);
      });
      if(foods.length<6)continue;
      const log=[];let k=0;for(let d=8;d>=1;d--)foods.forEach(f=>log.push({id:'m'+(k++),back:d,t:at[f.slot],mid:f.slot,name:f.r.uk,g:f.g,per:f.r.per}));
      const goals={kcal:1600+Math.round(R()*1400),p:90+Math.round(R()*110),c:200,f:60};
      const r=await ev(a=>{ST.food.log=a.log.map(e=>Object.assign({},e,{date:addDays(today(),-e.back)}));ST.food.fav=[];ST.food.fillSkip=[];ST.food.goals=a.goals;DFILL_MEMO=null;
        const p=dfillPlan(today(),{now:420});return p&&{s:p.state,gap:p.gap,rows:p.rows.map(x=>({name:x.name,g:x.g,g2:x.g2,slot:x.slot,usual:x.usual,pair:x.pair&&{name:x.pair.name}})),Lk:p.L.kcal,Lp:p.L.p}},{log,goals});
      if(!r)continue;
      r.s==='ok'?full++:part++;
      const usual={};order.forEach(s=>{const v=foods.filter(f=>f.slot===s).reduce((a,f)=>a+f.r.per.kcal*f.g/100,0);usual[s]=v||0});
      const lim=limits(order,usual,r.Lk), sh=sharesOf(order,usual), mm=order.filter(s=>isMain(s)&&sh[s]>0), evenP=mm.reduce((a,s)=>a+sh[s],0)/mm.length*r.Lp, tag='day '+n+' ('+r.s+') ';
      const isProt=f=>{const p=f.r.per;return 4*p.p/(4*p.p+4*p.c+9*p.f)>=0.2&&p.p*f.g/100>=15};
      order.forEach(s=>{
        const rows=r.rows.filter(x=>x.slot===s), kc=sumRows(rows).kcal;
        if(kc>lim[s]+0.5)bad.push(tag+s+': '+Math.round(kc)+' over '+Math.round(lim[s]));
        if(!isMain(s)||!rows.length)return;
        if(rows.every(x=>FR.test(BYNAME[x.name].en)))bad.push(tag+s+' is fruit alone: '+rows.map(x=>x.name));
        if(r.s==='ok'&&s!=='b'&&!rows.some(x=>isProt(foods.find(f=>f.r.uk===x.name)))&&sumRows(rows).p<0.9*evenP)bad.push(tag+s+' has no protein food');
      });
      r.rows.forEach(x=>{if(FR.test(BYNAME[x.name].en)&&x.g>x.usual)bad.push(tag+x.name+' '+x.g+' g of a usual '+x.usual)});
      if(new Set(r.rows.map(x=>x.name)).size!==r.rows.length)bad.push(tag+'a food twice');
      const T=sumRows(r.rows);
      if(r.s==='ok'&&!(Math.abs(T.kcal-r.Lk)<=0.1*r.Lk+1e-9&&T.p>=0.9*r.Lp-1e-9))bad.push(tag+'outside the band');
      if(T.kcal>1.1*r.Lk+1e-9)bad.push(tag+'over +10 %');
      if(r.s==='ok'&&order.filter(isMain).some(s=>usual[s]>0&&!r.rows.some(x=>x.slot===s)))bad.push(tag+'said whole with a main meal empty');
      if(r.s==='off'&&r.rows.length&&!(r.gap&&r.gap.has<r.gap.of))bad.push(tag+'short, and no meal named');
    }
    ok(!bad.length,bad.length+': '+bad.slice(0,5).join(' ; '));
    ok(full>=40&&part>=20,'whole '+full+', partial '+part+': the property is barely tested');
    console.log('     ('+full+' whole days, '+part+' partial)');
  });

  await t('the page drew no errors',async()=>{ok(P.clean(),P.errors.join(' ; '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
