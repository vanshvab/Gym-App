/* OVERHUMAN — preparing for a bodybuilding or physique show: the prep, the peak week, the day, the way back
   Layer rule: files under domain/ and core/ never touch the DOM.

   The person's word (29 Dec 2026, voice): before the stage people reach a critical point, dehydration and so on; this
   belongs in the app with clear limits: watch the symptoms, warn of the dangerous signs, advise a doctor or a coach,
   and give no instructions for dehydrating or cutting water or salt. Then: «завантаження, розвантаження, оці всі фази
   на сцену також», «ти маєш подивитися, що роблять професійно… і додати це», «у межах рамок закону».

   What professionals do that is safe and legal is here; what they do that is dangerous is named as a danger and
   given no number and no step: cutting water or salt, water loading, potassium, diuretics (also "herbal"), laxatives,
   saunas and sweat suits, drugs. The cut's energy floor and its pace limits stay exactly as they are (dietTarget).

   The show is an entry of the calendar: sport 'gym', kind 'race' (domain/calendar.js), so it stands in the calendar,
   travels with the sync and never moves (calPause keeps a race where it is). race-fuel.js takes only the races of the
   other sports, so the two never prepare for the same day.

   What is stored is one decision, ST.food.stage (SYNC_DECISIONS, the newer `at` wins it whole):
     {at, on, cal, weeks, load, gkg, tried}
       on     preparing for this show (a value, false when switched off — never a missing field)
       cal    the calendar's show entry
       weeks  how long the prep runs (null: SG.WEEKS_DEF)
       load   the carbohydrate load of the last days is on
       gkg    g/kg a day the person chose for it (null: the default)
       tried  the g/kg of the practice run that looked best, 0 before one was done
   Everything else is worked out on every read and never written.

   The numbers (docs/science/sources.md S735):
     prep length    12–32 weeks, 20 by default (Chappell, Simper, Helms 2019: amateurs 21 ± 9, professionals 28 ± 8)
     pace           0.5–1 % of body weight a week (Helms, Aragon, Fitschen 2014); over 1 % is flagged
     carb load      3–12 g/kg a day (Homer, Cross, Helms 2024: individual, test it before); 5 untested, at most 8
                    untested and the tested amount + 2 after a practice run (our choice, D); front-loaded: the 3rd and
                    2nd day before at the amount, the last day at half, so the stomach has a day to settle
     practice run   4 weeks before (our choice inside 3–5, D)
     the way back   no deficit for 28 days after the show (our choice, D, on Hulmi 2017: months of non-restrictive
                    eating; most fat and lean mass back within weeks)
   Returns codes and numbers only; the words live in the screen's keys.                                          */

const SG={  // @source S735
  WEEKS_DEF:20, WEEKS:[12,32],
  PACE_HI:1,                       // % of body weight a week above which the prep is flagged
  GKG:[3,12], GKG_NEW:5, GKG_NEW_MAX:8, GKG_STEP:2,
  LOAD_FULL:[3,2], LOAD_HALF:1,    // days before the show at the full amount, and at half
  PEAK:7,                          // the last week
  TRY:28,                          // the practice run, days before the show
  BACK:28                          // days after the show without a deficit
};

const sgState=()=>{const f=ST.food;return f&&f.stage&&typeof f.stage==='object'?f.stage:null};
const sgOn=()=>{const r=sgState();return!!(r&&r.on&&sgShow())};
/* Writes the decision: the whole record with its `at`, so the newer device takes it whole. */
function sgEdit(patch){
  const old=sgState()||{on:false,cal:'',weeks:null,load:false,gkg:null,tried:0};
  ST.food.stage=Object.assign({},old,patch,{at:Math.max(stampAt(),(old.at||0)+1)});
  save();
  return ST.food.stage;
}

/* The shows of the calendar from today on, by date. */
function sgShows(){
  const T=today();
  return calList().filter(x=>x&&!x.off&&!x.skip&&x.kind==='race'&&x.sport==='gym'&&x.date>=addDays(T,-SG.BACK)).sort(calOrder);
}
/* The show the prep is for: {id, date, name}. null: none. A show that is behind still counts for the way back. */
function sgShow(){
  const r=sgState(); if(!r||!r.cal)return null;
  const x=calGet(r.cal); if(!x||x.off||x.kind!=='race'||x.sport!=='gym')return null;
  return{id:x.id,date:x.date,name:x.name||''};
}
const sgWeeks=r=>{const w=r&&+r.weeks;return w>=SG.WEEKS[0]&&w<=SG.WEEKS[1]?Math.round(w):SG.WEEKS_DEF};

/* The range of the carbohydrate load the person may pick, and the amount in force: {lo, hi, def, g}. */
function sgGkgBand(r){
  const tr=r&&+r.tried>0?+r.tried:0;
  const hi=tr?Math.min(SG.GKG[1],tr+SG.GKG_STEP):SG.GKG_NEW_MAX, def=tr?Math.min(hi,Math.max(SG.GKG[0],tr)):SG.GKG_NEW;
  const g=r&&r.gkg!=null&&isFinite(+r.gkg)?Math.max(SG.GKG[0],Math.min(hi,Math.round(+r.gkg))):def;
  return{lo:SG.GKG[0],hi:hi,def:def,g:g,tried:tr};
}

/* Where a day stands against the show: build | prep | peak | day | back | null (after the way back). */
function sgPhaseOf(d,show,weeks){
  if(!show)return null;
  const n=dayGap(d,show.date);
  if(n>weeks*7)return'build';
  if(n>SG.PEAK)return'prep';
  if(n>0)return'peak';
  if(n===0)return'day';
  return n>=-SG.BACK?'back':null;
}
/* The five phases with their first and last day, for the timeline. */
function sgPhases(show,weeks){
  if(!show)return[];
  const D=show.date;
  return[
    {k:'build',to:addDays(D,-weeks*7-1)},
    {k:'prep',from:addDays(D,-weeks*7),to:addDays(D,-SG.PEAK-1)},
    {k:'peak',from:addDays(D,-SG.PEAK),to:addDays(D,-1)},
    {k:'day',from:D,to:D},
    {k:'back',from:addDays(D,1),to:addDays(D,SG.BACK)}];
}

/* The load days: [{date, n, gkg, g}] nearest day last; n days before the show. Empty when the load is off. */
function sgLoadDays(show,kg,r){
  if(!show||!r||!r.load)return[];
  const b=sgGkgBand(r), out=[];
  SG.LOAD_FULL.forEach(function(n){out.push({date:addDays(show.date,-n),n:n,gkg:b.g,g:kg>0?Math.round(kg*b.g):null})});
  const half=Math.round(b.g/2*10)/10;
  out.push({date:addDays(show.date,-SG.LOAD_HALF),n:SG.LOAD_HALF,gkg:half,g:kg>0?Math.round(kg*half):null});
  return out;
}

/* The day the practice run falls on. */
const sgTryDay=show=>show?addDays(show.date,-SG.TRY):null;

/* The pace of the last two weeks, % of body weight a week (negative is a loss), from the weight trend: null without two
   weeks of it. o: {now, then} trend values 14 days apart. */
function sgPace(o){
  if(!o||!(o.now>0)||!(o.then>0))return null;
  return Math.round((o.now-o.then)/o.then/2*1000)/10;
}
const sgPaceHigh=p=>p!=null&&-p>SG.PACE_HI;

/* What a day of the targets is: load | day | back | null (the rest of the prep and the peak keep the phase's targets). */
function sgDayKind(d){
  if(!sgOn())return null;
  const r=sgState(), S=sgShow(), ph=sgPhaseOf(d,S,sgWeeks(r));
  if(ph==='day'||ph==='back')return ph;
  if(sgLoadDays(S,1,r).some(x=>x.date===d))return'load';
  return null;
}
const sgKg=()=>{try{const w=trendAt(trendSeries(30),today());return w>0?w:null}catch(e){return null}};
/* The targets of a day with the show taken into account: no deficit on the load days, the day itself and the way back;
   carbohydrate up to the load on the load days. g: the day's targets {kcal, p, c, f}; maint: maintenance or null. */
function sgTargets(d,g,maint){
  const k=sgDayKind(d); if(!k||!(g&&g.kcal>0))return g;
  let b=g;
  if(maint&&maint.kcal>g.kcal)b=Object.assign({},g,{kcal:maint.kcal,c:g.c+Math.round((maint.kcal-g.kcal)/4)});
  let c=b.c;
  if(k==='load'){const kg=sgKg(), L=sgLoadDays(sgShow(),kg,sgState()).find(x=>x.date===d);if(L&&L.g)c=Math.max(c,L.g)}
  return Object.assign({},b,{c:c,kcal:b.kcal+(c-b.c)*4,sg:k});
}

/* The one reader the shared load rules use (docs/team/specs/load-rules.md, rule H: a preparation is a theme worn over
   the cut, bulk or maintenance): null, or the show being prepared for with the window it covers — from the start of
   the prep to the end of the way back. */
function stageTheme(){
  if(!sgOn())return null;
  const S=sgShow(), wk=sgWeeks(sgState());
  return{kind:'show',id:S.id,name:S.name,from:addDays(S.date,-wk*7),day:S.date,to:addDays(S.date,SG.BACK)};
}
/* Races of the other sports that fall in the show's last 4 weeks or the 2 weeks after (rule H3): the screen says so. */
const SG_CLASH=[28,14];   // @source S735
function sgClashes(S){
  if(!S)return[];
  const a=addDays(S.date,-SG_CLASH[0]), b=addDays(S.date,SG_CLASH[1]);
  return calList().filter(x=>x&&!x.off&&!x.skip&&x.kind==='race'&&x.sport!=='gym'&&x.date>=a&&x.date<=b).sort(calOrder);
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={SG,stageTheme,sgClashes,sgGkgBand,sgPhaseOf,sgPhases,sgLoadDays,sgPace,sgPaceHigh,sgTryDay};
