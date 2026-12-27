/* OVERHUMAN — energy availability: what is left for the body after training
   Layer rule: files under domain/ and core/ never touch the DOM.

   Spec: docs/brain-spec.md §5 (B3). Task P5 of the brain plan.

     available = (eaten − spent on training above rest) / fat-free mass
                 kcal per kg of fat-free mass per day; the mean of 7 days.

   EATEN — only complete diary days (loggedFood: dayCounted).
   TRAINING above rest, per activity, the best source first:
     power   a ride with average power: work in kJ ≈ kcal burned (the body's
             efficiency, about a quarter, all but cancels 4.184 kJ per kcal),
             minus the resting share;
     watch   the activity's calories minus the resting share;
     met     no sensor: (MET − 1) × weight × hours, MET from the 2011
             Compendium (Ainsworth et al., Med Sci Sports Exerc 43:1575), the
             five-digit code beside every value.
   The resting share is the resting rate the app already uses
   (Mifflin–St Jeor, bmrEstimate in nutrition.js) ÷ 1 440 × minutes.
   A gym session counts once: by the watch when the watch has it that day,
   otherwise by MET over its minutes (typed, or the model's estimate). The
   treadmill inside it is a run: its minutes leave the strength minutes and
   count by the run's own MET, or by the watch that recorded them, once
   (Ivan, 27 Dec). One whose sport has no MET here stays in the strength minutes.
   An activity with neither calories nor minutes cannot be counted, so its
   day is not complete.
   FAT-FREE MASS — leanMass(); without a body-fat figure the same assumption
   as dietFloor (FFM_ASSUME: 85 % men, 78 % women; sex not stated, the whole
   bodyweight, as dietFloor reads it — audit N21: this used 78 % there while
   the floor used 100 %), flagged.

   THRESHOLDS — DIET.SEX: men 25, women 30, sex not stated 30.
   STATES (§5.2):
     nodata  fewer than 5 complete days of the last 7, or no weight
     quiet   7-day mean at or above the threshold
     low     7-day mean under it
     long    under it over 14 days (≥ 10 complete), or low with ≥ 2 body
             signals: weight falling > 1 % a week; recovery worse (R, §3.2);
             strength held lower (S, §3.1)
   add.kcal = (threshold − mean) × fat-free mass; add.carbs = add.kcal ÷ 4.

   An estimate, not a measurement (IOC 2023; Sports Med 2024): it names no
   diagnosis and never says "eat less". Returns codes and numbers only.  */

const MET={  // @source S05
  run      :{met:8.0, code:'12150'},   // running (Taylor code 200)
  treadmill:{met:8.0, code:'12150'},   // running — the Compendium has no treadmill row of its own
  bike     :{met:7.5, code:'01015'},   // bicycling, general
  spin     :{met:7.0, code:'02010'},   // bicycling, stationary, general
  swim     :{met:5.8, code:'18240'},   // swimming laps, freestyle, slow, light or moderate effort
  hike     :{met:6.0, code:'17080'},   // hiking, cross country
  walk     :{met:3.5, code:'17190'},   // walking, 2.8–3.2 mph, level, moderate pace
  snowboard:{met:5.3, code:'19160'},   // skiing, downhill, alpine or snowboarding, moderate, active time only
  ski      :{met:5.3, code:'19160'},   // as snowboard (downhill) unless the watch says cross-country
  skiXC    :{met:9.0, code:'19090'},   // skiing, cross country, 4.0–4.9 mph, moderate, general
  strength :{met:3.5, code:'02054'}    // resistance training, multiple exercises, 8–15 reps
};
const EA={DAYS:7, NEED:5, LONG_DAYS:14, LONG_NEED:10, WEIGHT_PCT:1, POWER:{bike:1,spin:1}};  // @source S06

/* Weight on a date: the trend, else the latest weigh-in on or before it.
   `s` is a trend series the caller already holds (one per reading). */
const eaSeries=()=>trendSeries(60);
function eaWeight(d,s){
  const t=trendAt(s||eaSeries(),d);
  if(t>0)return t;
  const b=(ST.profile.bw||[]).filter(function(x){return x.date<=d}).sort(function(a,c){return a.date<c.date?1:-1})[0];
  return b&&b.kg>0?b.kg:null;
}
/* Fat-free mass for the date: measured, or assumed (flagged). */
function eaFfm(d,s){
  const lean=leanMass();
  if(lean&&lean.ffm>0)return{kg:lean.ffm,assumed:false};
  const w=eaWeight(d,s), a=FFM_ASSUME[SEX()];
  return w?{kg:Math.round(w*(a||1)*10)/10,assumed:true}:null;
}
const eaMetOf=a=>a.type==='ski'&&/cross_country|backcountry|skate/.test(String(a.gtype||''))?MET.skiXC:
  a.type==='other'?(MET_WORD.find(x=>x.re.test(String(a.gtype||'')))||null):MET[a.type];
/* The machines the app keeps as «other»: the watch's word names them (domain/cardio.js). */
const MET_WORD=[  // @source S420
  {re:/^elliptical/,          met:5.0,  code:'02048'},   // elliptical trainer, moderate effort
  {re:/^stair_|^floor_climb/, met:9.3,  code:'02065'},   // stair-treadmill ergometer, general
  {re:/^indoor_rowing/,       met:5.0,  code:'02071'},   // rowing, stationary, under 100 W, moderate effort
  {re:/^ski_machine/,         met:6.8,  code:'02080'},   // ski machine, general
  {re:/^jump_rope/,           met:11.0, code:'02068'}    // rope skipping, general
];
/* Energy from the average pulse, sex, age and weight (Keytel 2005), above rest; null where the formula does not hold:
   steady foot, bike and machine cardio only, never strength, a stop-and-go game or the water, a grown person, and a
   pulse from LOW of the age's maximum (208 − 0.7 × age) up. Over HIGH, where its people were not measured, it counts HIGH.
   Ivan, 27 Dec: calories from the pulse when nothing more exact is there; a machine's own figure is never taken. */
const EA_HR={LOW:.57,HIGH:.9,m:[-55.0969,.6309,.1988,.2017],f:[-20.4022,.4472,-.1263,.074],KJ:4.184,ADULT:18};  // @source S421
const EA_HR_TYPES={run:1,treadmill:1,bike:1,spin:1,walk:1,hike:1};
function eaHrKcal(a,kg){
  const k=EA_HR[SEX()], age=ageNow(), min=+a.dur, hr=+a.hr;
  if(!k||!(age>=EA_HR.ADULT)||!(kg>0)||!(min>0)||!(hr>0))return null;
  if(!EA_HR_TYPES[a.type]&&!(a.type==='other'&&eaMetOf(a)))return null;
  const top=208-.7*age; if(hr<EA_HR.LOW*top)return null;
  const v=(k[0]+k[1]*Math.min(hr,EA_HR.HIGH*top)+k[2]*kg+k[3]*age)/EA_HR.KJ*min;
  return v>0?v:null;
}

/* One activity above rest: {kcal, src} or null when it cannot be counted. */
function eaActKcal(a,kg,restPerMin){
  const min=+a.dur>0?+a.dur:null;
  const rest=min?restPerMin*min:0;
  if(EA.POWER[a.type]&&+a.pw>0&&min)return{kcal:Math.max(0,+a.pw*min*60/1000-rest),src:'power'};
  if(+a.kcal>0&&min)return{kcal:Math.max(0,+a.kcal-rest),src:'watch'};
  /* Active energy from Garmin's push is already above rest (audit F4): nothing is taken off it. */
  if(+a.akcal>0&&min)return{kcal:+a.akcal,src:'watch'};
  const byHr=eaHrKcal(a,kg);
  if(byHr)return{kcal:Math.max(0,byHr-rest),src:'hr'};
  const m=eaMetOf(a);
  if(m&&min&&kg>0)return{kcal:(m.met-1)*kg*min/60,src:'met'};
  return null;
}
const EA_RANK={power:4,watch:3,hr:2,met:1};
/* Training above rest on a date: {kcal, src} — src the best source used,
   null for a day with no training (kcal 0). null when something done that day
   cannot be counted. */
function exerciseKcal(d,s){
  const kg=eaWeight(d,s); if(!kg)return null;
  const bmr=bmrEstimate(kg); if(!bmr)return null;
  const rpm=bmr/1440;
  const list=((ST.activities)||[]).filter(function(a){return a&&a.date===d});
  const watchGym=list.some(function(a){return a.type==='strength'});
  let kcal=0, src=null;
  const add=function(r){kcal+=r.kcal;if(!src||EA_RANK[r.src]>EA_RANK[src])src=r.src};
  for(let i=0;i<list.length;i++){const r=eaActKcal(list[i],kg,rpm);if(!r)return null;add(r)}
  if(!watchGym){
    const ss=(ST.sessions||[]).filter(function(s){return s&&s.date===d});
    for(let i=0;i<ss.length;i++){
      const s=ss[i];
      const all=typeof sessBlocks==='function'?sessBlocks(s):[], run=[];
      all.forEach(function(b){const r=b.seen?null:eaActKcal(b,kg,rpm);if(b.dur>0&&(r||b.seen))run.push({id:b.id,dur:b.dur,r:r})});
      const typed=+s.durationMin>0, off=run.reduce(function(n,x){return n+x.dur},0);
      /* With no typed length the model reads the workout without those blocks. */
      const rest={entries:(s.entries||[]).filter(function(e,i){return!run.some(function(x){return x.id==='sc:'+s.id+':'+i})})};
      let min=typed?+s.durationMin:(typeof sessionModelMinutes==='function'?sessionModelMinutes(rest):0);
      if(!(min>0))return null;
      if(typed)min=Math.max(0,min-off);
      run.forEach(function(x){if(x.r)add(x.r)});
      add({kcal:(MET.strength.met-1)*kg*min/60,src:'met'});
    }
  }
  return{kcal:Math.round(kcal),src};
}
/* Available energy on one finished, complete day, kcal per kg of fat-free
   mass; null when the day is today or later, not complete (diary or
   training), or there is no weight. Today is still being eaten. */
function energyAvail(d,s){
  if(d>=today()||!loggedFood(d))return null;
  s=s||eaSeries();
  const ex=exerciseKcal(d,s); if(!ex)return null;
  const f=eaFfm(d,s); if(!f)return null;
  return (dayTotals(d).kcal-ex.kcal)/f.kg;
}
const eaThr=()=>dietSex(SEX()).ea;
const ea1=x=>x==null?null:Math.round(x*10)/10;
/* The complete days among the n days up to `to`: {mean (unrounded), days}. */
function eaMean(to,n,s){
  const v=[];for(let i=0;i<n;i++){const x=energyAvail(addDays(to,-i),s);if(x!=null)v.push(x)}
  return{mean:v.length?v.reduce(function(a,x){return a+x},0)/v.length:null,days:v.length};
}
/* Body signals that go with low availability (§5.2), each with its numbers. */
function eaSignals(to){
  const out=[];
  const s=trendSeries(30), now=trendAt(s,to), then=trendAt(s,addDays(to,-14));
  if(now>0&&then>0){
    const pct=Math.round((then-now)/then/2*1000)/10;
    if(pct>EA.WEIGHT_PCT)out.push({code:'weight',nums:{pctWeek:pct}});
  }
  if(typeof recoveryWeek==='function'){
    try{const r=recoveryWeek(to);if(r&&r.worse&&r.worse.length>=2)out.push({code:'recovery',nums:{worse:r.worse.length}})}catch(e){}
  }
  if(typeof strengthHeld==='function'){
    try{const h=strengthHeld(new Date(to+'T12:00:00').getTime());
      if(h&&h.K>=4&&h.down&&h.down.length>=3&&h.down.length>=h.K/3)out.push({code:'strength',nums:{down:h.down.length,of:h.K}})}catch(e){}
  }
  return out;
}
/* The reading for the 7 days up to `to` (default yesterday — today is
   still being eaten). Writes nothing. */
function energyWatch(to){
  to=to||addDays(today(),-1);
  const s=eaSeries(), thr=eaThr(), w7=eaMean(to,EA.DAYS,s), w14=eaMean(to,EA.LONG_DAYS,s), f=eaFfm(to,s);
  const base={state:'quiet',ea7:ea1(w7.mean),ea14:ea1(w14.mean),thr,days:w7.days,need:EA.NEED,add:{kcal:0,carbs:0},signals:[],assumed:!!(f&&f.assumed)};
  if(!f||w7.days<EA.NEED)return Object.assign(base,{state:'nodata'});
  if(w7.mean>=thr)return base;
  const kcal=Math.round((thr-w7.mean)*f.kg);
  const sig=eaSignals(to);
  const long=(w14.days>=EA.LONG_NEED&&w14.mean<thr)||sig.length>=2;
  return Object.assign(base,{state:long?'long':'low',add:{kcal,carbs:Math.round(kcal/4)},signals:sig});
}
/* Training above rest for the floor of calories (§5.3): the mean of the last
   7 finished days, once there are 14 days of record, each of them could be
   counted and some training in them was measured; null otherwise, and dietFloor keeps its
   allowance. Asked whenever a day's target is drawn, so it is remembered
   until the day, the weigh-ins, the activities or the sessions move. */
let EAX_K=null,EAX_V=null;
function measuredExKcal(){
  const acts=ST.activities||[], bw=ST.profile.bw||[];
  const k=today()+'|'+bw.length+'|'+(bw[0]&&bw[0].date)+'|'+acts.length+'|'+ST.sessions.length+'|'+(ST.sessions[0]&&ST.sessions[0].date)+'|'+SEX();
  if(k===EAX_K)return EAX_V;
  EAX_K=k; EAX_V=measuredExKcalRaw(); return EAX_V;
}
function measuredExKcalRaw(){
  /* fourteen days of record: something logged at least that long ago */
  const from=addDays(today(),-EA.LONG_DAYS);
  const old=(ST.activities||[]).some(function(a){return a&&a.date<=from})||ST.sessions.some(function(x){return x.date<=from});
  if(!old)return null;
  const s=eaSeries(); let any=false; const v=[];
  for(let i=1;i<=EA.LONG_DAYS;i++){
    const x=exerciseKcal(addDays(today(),-i),s); if(!x)return null;
    if(x.src)any=true;
    if(i<=EA.DAYS)v.push(x.kcal);
  }
  return any?Math.round(v.reduce(function(a,x){return a+x},0)/v.length):null;
}
