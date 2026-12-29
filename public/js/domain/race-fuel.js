/* OVERHUMAN — food for a start: the days before it, the morning, every hour on the way and every stop
   Layer rule: files under domain/ and core/ never touch the DOM.

   The person's word (29 Dec 2026, voice): beside cut and maintain, a goal "preparation for" a run or a ride, up to
   ultras of 100 km, 18 hours, several days in a row; the diet adapts before it, the plan says what to eat and drink
   each hour and at which stop, it can be written down beforehand and counts in that day's calories, and the stomach
   holds on the way.

   What is stored is one decision, ST.food.race (SYNC_DECISIONS, the newer `at` wins it whole):
     {at, on, cal, dur, t, gph, ml, gut, pre, kit:[{n, c}], stops:[{km, n}], wrote}
       on     the goal is on (a value, false when switched off — never a missing field)
       cal    the calendar's race entry it prepares for (kind 'race', domain/calendar.js)
       dur    minutes the person expects, when the entry has none; t the start's minute of the day, likewise
       gph    carbohydrate an hour the person chose (null: the default of the band)
       ml     fluid an hour chosen (null: default)
       gut    the person says the stomach has been trained at this rate on long sessions
       pre    hours before the start of the last meal (null: 3)
       kit    what will be eaten on the way: name and grams of carbohydrate in one piece
       stops  the feed stations, by km
       wrote  the date the plan was written into that day's diary, '' before
   Everything else is worked out on every read and never written.

   The numbers (docs/science/sources.md S730):
     the days before   over 90 min: 10–12 g/kg for 36–48 h; 60–90 min: 7–12 g/kg the day before
                       (Burke, Hawley, Wong, Jeukendrup 2011; Thomas, Erdman, Burke 2016, ACSM/AND/DC)
     the last meal     1–4 g/kg, 1–4 h before (same)
     on the way        fuelAdvice's bands (domain/fuel.js, Jeukendrup 2014) — one rule for a session and a start;
                       over 60 g an hour only with glucose + fructose and a trained stomach (Jeukendrup 2017,
                       "Training the gut"); an ultra run over 6 h starts at 50 (Tiller et al. 2019, ISSN: 30–50 g/h)
     fluid             400–800 ml an hour, no more than sweat takes (Sawka et al. 2007, ACSM)
     sodium            575 mg in a litre (Tiller 2019: more than most drinks carry, > 575 mg/L)
     no deficit        from 14 days before to the day after: a running cut is held at maintenance (our choice, D,
                       on Mountjoy 2023, low energy availability around competition)
   Returns codes and numbers only; the words live in the screens' keys.                                        */

const RFUEL={  // @source S730
  LOAD_LONG:90,           // minutes from which a start gets 36–48 h of loading
  LOAD_GKG:[10,12],       // g/kg a day, the 2 days before a start over 90 min
  LOAD_SHORT:60,          // minutes from which the day before is fed up
  SHORT_GKG:[7,12],       // g/kg the day before a start of 60–90 min
  PRE_GKG:[1,4], PRE_H:[1,4], PRE_DEF:{gkg:2,h:3},
  GUT_FREE:60,            // g an hour the stomach takes untrained
  ULTRA_RUN:360, ULTRA_DEF:50,   // an ultra run starts at 50 g an hour (Tiller 2019: 30–50)
  ML:[400,800], ML_DEF:500,
  NA_PER_L:575,
  CALM_BEFORE:14, CALM_AFTER:1,  // days without a deficit around the start
  GUT_WEEKS:4, GUT_MIN:120       // gut training: long sessions of 2 h and more in the last 4 weeks
};

const rfState=()=>{const f=ST.food;return f&&f.race&&typeof f.race==='object'?f.race:null};
const rfOn=()=>{const r=rfState();return!!(r&&r.on)};
/* Writes the decision: the whole record with its `at`, so the newer device takes it whole. */
function rfEdit(patch){
  const old=rfState()||{on:false,cal:'',dur:null,t:null,gph:null,ml:null,gut:false,pre:null,kit:[],stops:[],wrote:''};
  ST.food.race=Object.assign({},old,patch,{at:Math.max(stampAt(),(old.at||0)+1)});
  save();
  return ST.food.race;
}

/* The starts that can be prepared for: races of the calendar from today on, by date. */
function rfRaces(){
  const T=today();
  return calList().filter(x=>x&&!x.off&&!x.skip&&x.kind==='race'&&x.sport!=='gym'&&x.date>=T).sort(calOrder);
}
/* The start the goal prepares for, with what the person added: {id, date, t, sport, name, dur, dist}. null: none. */
function rfRace(){
  const r=rfState(); if(!r||!r.cal)return null;
  const x=calGet(r.cal); if(!x||x.kind!=='race')return null;
  const dur=+x.dur>0?+x.dur:+r.dur>0?+r.dur:null, t=Number.isInteger(x.t)?x.t:Number.isInteger(r.t)?r.t:null;
  return{id:x.id,date:x.date,t:t,sport:x.sport,name:x.name||'',dur:dur,dist:+x.dist>0?+x.dist:null};
}

/* The band of carbohydrate an hour on the way for a start of `dur` minutes: {lo, hi, def}. */
function rfBand(dur,sport,gut){
  const a=fuelAdvice({durMin:dur,loadPerHour:FUEL.HARD_PER_H}); if(!a)return{lo:0,hi:0,def:0};
  let lo=a.during.gPerH[0], hi=a.during.gPerH[1];
  if(!gut)hi=Math.min(hi,RFUEL.GUT_FREE);
  if(dur>=90)lo=30;                                         // Thomas 2016: 30–60 g/h from 1 h to 2.5 h
  let def=dur<90?lo:Math.min(60,hi);
  if(sport==='run'&&dur>RFUEL.ULTRA_RUN&&!gut)def=RFUEL.ULTRA_DEF;
  return{lo:Math.min(lo,hi),hi:hi,def:def};
}
const rfClamp=(v,b)=>v==null||!isFinite(+v)?b.def:Math.max(b.lo,Math.min(b.hi,Math.round(+v)));

/* The days before: [{date, gkg:[lo,hi], g}] for weight kg, nearest day last. */
function rfLoadDays(race,kg){
  if(!race||!(race.dur>0))return[];
  const long=race.dur>RFUEL.LOAD_LONG, n=long?2:race.dur>=RFUEL.LOAD_SHORT?1:0, r=long?RFUEL.LOAD_GKG:RFUEL.SHORT_GKG, out=[];
  for(let i=n;i>=1;i--)out.push({date:addDays(race.date,-i),gkg:r,g:kg>0?Math.round(kg*r[0]):null});
  return out;
}

/* The plan for the day itself. o: {race, kg, gph, ml, gut, pre, kit, stops}. Times are minutes of the day (may pass
   1440 on a start that runs through the night). Rows:
     {k:'pre', t, g}                          the last meal
     {k:'hour', t, h, km, g, ml, na, items}   one hour on the way; the last one only its share of an hour
     {k:'stop', t, km, n, g, ml, carry}       a feed station: what to take on to the next one (or the finish)
   with totals {g, ml, na, kcal} for the way and the day's carbohydrate floor `dayG`. */
function rfPlan(o){
  const R=o.race; if(!R||!(R.dur>0))return null;
  const kg=+o.kg>0?+o.kg:null, band=rfBand(R.dur,R.sport,!!o.gut), gph=rfClamp(o.gph,band);
  const ml=o.ml==null||!isFinite(+o.ml)?RFUEL.ML_DEF:Math.max(RFUEL.ML[0],Math.min(RFUEL.ML[1],Math.round(+o.ml)));
  const t0=Number.isInteger(R.t)?R.t:9*60, preH=o.pre>=RFUEL.PRE_H[0]&&o.pre<=RFUEL.PRE_H[1]?+o.pre:RFUEL.PRE_DEF.h;
  const na=Math.round(ml*RFUEL.NA_PER_L/1000), kmH=R.dist>0?R.dist/(R.dur/60):null;
  const rows=[], kit=(o.kit||[]).filter(x=>x&&+x.c>0);
  if(kg)rows.push({k:'pre',t:t0-Math.round(preH*60),g:Math.round(kg*RFUEL.PRE_DEF.gkg),gkg:RFUEL.PRE_GKG});
  let tot={g:0,ml:0,na:0}, turn=0, debt=0;
  const hours=Math.ceil(R.dur/60);
  for(let h=0;h<hours;h++){
    const part=Math.min(1,(R.dur-h*60)/60), g=Math.round(gph*part), w=Math.round(ml*part/10)*10, s=Math.round(na*part/10)*10;
    const items=[]; let got=0;
    if(kit.length&&g>0){
      /* whole pieces, the kit taken in turn so the hours vary; a piece goes in while it brings the hour nearer what it
         owes, and what one hour gives too much or too little the next one makes up, so the race adds up */
      const owe=g+debt;
      for(let guard=0;guard<kit.length*4;guard++){
        const it=kit[turn%kit.length];
        if(Math.abs(got+(+it.c)-owe)>=Math.abs(got-owe))break;
        turn++; got+=+it.c; const was=items.find(x=>x.n===it.n); if(was)was.q++;else items.push({n:it.n,c:+it.c,q:1});
      }
      debt=owe-got;
    }
    const gg=kit.length&&g>0?got:g;
    rows.push({k:'hour',t:t0+h*60,h:h,km:kmH?Math.round(kmH*h):null,g:gg,ml:w,na:s,items:items});
    tot.g+=gg;tot.ml+=w;tot.na+=s;
  }
  /* the stops, at their km on the expected pace, each with what to carry on to the next one */
  const st=(o.stops||[]).filter(x=>x&&+x.km>0&&(!R.dist||+x.km<R.dist)).map(x=>({km:+x.km,n:String(x.n||'')})).sort((a,b)=>a.km-b.km);
  if(kmH)st.forEach(function(x,i){
    const at=x.km/kmH*60, next=i+1<st.length?st[i+1].km/kmH*60:R.dur, span=(next-at)/60;
    rows.push({k:'stop',t:t0+Math.round(at),km:x.km,n:x.n,i:i+1,carry:{g:Math.round(gph*span),ml:Math.round(ml*span/50)*50,h:Math.round(span*10)/10}});
  });
  rows.sort((a,b)=>a.t-b.t||(a.k==='stop')-(b.k==='stop'));
  const pre=rows.find(r=>r.k==='pre');
  const dayG=Math.max(kg?Math.round(kg*FUEL.GKG[R.dur>FUEL.END_LONG?'long':'hard'][0]):0,(pre?pre.g:0)+tot.g);
  return{band:band,gph:gph,ml:ml,na:na,rows:rows,tot:{g:tot.g,ml:tot.ml,na:tot.na,kcal:tot.g*4},dayG:dayG,t0:t0,kmH:kmH};
}

/* The kind a day is fed as because of the start: 'load' | 'race' | 'calm' (no deficit) | null. */
function rfDayKind(d){
  if(!rfOn())return null;
  const R=rfRace(); if(!R)return null;
  if(d===R.date)return'race';
  if(rfLoadDays(R,1).some(x=>x.date===d))return'load';
  const g=dayGap(R.date,d);
  return g>=-RFUEL.CALM_BEFORE&&g<=RFUEL.CALM_AFTER?'calm':null;
}
const rfKg=()=>{const s=typeof trendSeries==='function'?trendSeries(30):[];const w=s.length?trendAt(s,today()):null;return w>0?w:null};
const rfPlanNow=()=>{const r=rfState(), R=rfRace();if(!r||!R)return null;return rfPlan({race:R,kg:rfKg(),gph:r.gph,ml:r.ml,gut:r.gut,pre:r.pre,kit:r.kit,stops:r.stops})};

/* A day's targets with the start taken into account (dayTargets calls it last). g: the day's targets as they stand;
   maint: the same day at maintenance, or null. Returns new targets with `rf` set, or g unchanged. */
function rfTargets(d,g,maint){
  const k=rfDayKind(d); if(!k||!(g&&g.kcal>0))return g;   // no targets yet: nothing to move
  let b=g;
  /* a cut steps aside: the day is fed at maintenance (the person keeps their protein) */
  if(maint&&maint.kcal>g.kcal)b=Object.assign({},g,{kcal:maint.kcal,c:g.c+Math.round((maint.kcal-g.kcal)/4)});
  const kg=rfKg(), R=rfRace();
  let c=b.c;
  if(k==='load'&&kg){const L=rfLoadDays(R,kg).find(x=>x.date===d);if(L)c=Math.max(c,Math.round(kg*L.gkg[0]))}
  if(k==='race'){const P=rfPlanNow();if(P)c=Math.max(c,P.dayG)}
  return Object.assign({},b,{c:c,kcal:b.kcal+(c-b.c)*4,rf:k});
}

/* The long sessions (run, ride or swim of 90 min and more) before today, by date. */
function rfLongDays(){
  return stMemo('rfLongDays',[today()],function(){
    const o={};(ST.activities||[]).forEach(function(a){
      if(!a||!a.date||a.date>=today())return;
      const sp=typeof actSport==='function'?actSport(a.type):a.type;
      if(FUEL_ENDUR[sp]&&+a.dur>=RFUEL.LOAD_LONG)o[a.date]=Math.max(o[a.date]||0,+a.dur);
    });
    return o;
  });
}
const rfName=s=>String(s||'').trim().toLowerCase();
/* Gut training: the sessions of 2 h and more in the last 4 weeks, and on how many of them something of the kit was
   logged — the practice of eating on the way. {long, fed} */
function rfGut(kit){
  const from=addDays(today(),-7*RFUEL.GUT_WEEKS), L=rfLongDays(), names=(kit||[]).map(x=>rfName(x&&x.n)).filter(Boolean);
  const days=Object.keys(L).filter(d=>d>=from&&L[d]>=RFUEL.GUT_MIN);
  return{long:days.length,fed:days.filter(d=>(ST.food.log||[]).some(e=>e&&e.date===d&&names.indexOf(rfName(e.name))>=0)).length};
}
/* On how many days with a long session a food of the kit was eaten before: "tested N times". */
function rfTested(name){
  const n=rfName(name), L=rfLongDays(); if(!n)return 0;
  const days={};(ST.food.log||[]).forEach(function(e){if(e&&L[e.date]&&rfName(e.name)===n)days[e.date]=1});
  return Object.keys(days).length;
}
/* Maintenance for today's weight and expenditure, while a cut runs; null otherwise. Reads only. */
function rfMaint(){
  return stMemo('rfMaint',[today()],function(){
    const ph=curPhase(); if(ph.kind!=='cut')return null;
    const f=foodState(), w=trendAt(trendSeries(30),today()), tdee=f.plan&&f.plan.tdee>0?f.plan.tdee:f.estTdee;
    if(!(w>0)||!(tdee>0))return null;
    const m=targetsFor(tdee,{kind:'maintain',pct:0,preset:''},w,leanMass()).m;
    return m&&m.kcal>0?{kcal:m.kcal,p:m.p,c:m.c,f:m.f}:null;
  });
}

/* The plan into that day's diary: each hour's pieces as entries at their minute, marked `rf` with the race's id so
   they are found again and never written twice. o: {name(piece) → the entry's name, meal}, the words from the screen.
   A piece counts as its carbohydrate (4 kcal a gram). Returns how many were written. */
function rfWritten(id){return(ST.food.log||[]).filter(e=>e&&e.rf===id).length}
function rfWrite(o){
  const R=rfRace(), P=rfPlanNow(); if(!R||!P||rfWritten(R.id))return 0;
  let n=0;
  P.rows.filter(x=>x.k==='hour').forEach(function(h){
    const list=h.items.length?h.items:h.g>0?[{n:'',c:h.g,q:1}]:[];
    list.forEach(function(it){
      const e=addFood({date:R.date,t:Math.min(1439,h.t),name:o.name(it),g:it.c*it.q,per:{kcal:400,p:0,f:0,c:100},meal:o.meal});
      if(e){e.rf=R.id;n++}
    });
  });
  if(n)rfEdit({wrote:R.date});
  return n;
}
