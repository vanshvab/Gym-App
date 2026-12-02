/* OVERHUMAN — nutrition engine
   Trend weight, measured expenditure, targets, check-in.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Nutrition engine — trend weight, adaptive expenditure, check-in
   Intake and weight change together give expenditure; expenditure
   and the goal rate give the targets. Nothing is assumed from
   height, age or an activity multiplier.
   ============================================================ */
const KCAL_PER_KG = 7700;     // energy in a kilogram of body mass

/* Exponentially weighted trend, the same idea as a smoothed scale weight:
   daily noise (water, food in the gut) is damped, direction survives. */
function trendSeries(days){
  const bw=ST.profile.bw.slice().reverse();                 // oldest first
  if(!bw.length)return [];
  const from=addDays(today(),-(days||120));
  const out=[]; let t=null;
  const a=0.25;                                             // ~9-day half life
  let cur=bw[0].date, guard=0;
  const byDate={}; bw.forEach(b=>byDate[b.date]=b.kg);
  while(cur<=today()&&guard++<2000){
    const v=byDate[cur];
    if(v!=null) t = t==null ? v : t+a*(v-t);
    if(t!=null&&cur>=from)out.push({date:cur,kg:v!=null?v:null,trend:Math.round(t*100)/100});
    cur=addDays(cur,1);
  }
  return out;
}
const trendAt=(s,d)=>{const r=s.filter(x=>x.date<=d);return r.length?r[r.length-1].trend:null};

/* Expenditure over a window: what you ate, corrected by what the trend did. */
function expenditure(days){
  days=days||14;
  const from=addDays(today(),-days), s=trendSeries(days+40);
  const t0=trendAt(s,from), t1=trendAt(s,today());
  if(t0==null||t1==null)return null;
  const fed=[]; for(let i=0;i<days;i++){const d=addDays(today(),-i);const k=dayTotals(d).kcal;if(k>0)fed.push(k)}
  if(fed.length<Math.max(5,Math.round(days*0.5)))return null;   // too sparse to mean anything
  const intake=avg(fed);
  const dKg=t1-t0;
  const tdee=intake-(dKg*KCAL_PER_KG)/days;
  return {tdee:Math.round(tdee),intake:Math.round(intake),dKg:Math.round(dKg*100)/100,
          days,logged:fed.length,rate:Math.round((dKg/days*7)*100)/100};
}
function energyBalance(days){
  const e=expenditure(days); if(!e)return null;
  return {diff:Math.round(e.intake-e.tdee),tdee:e.tdee,intake:e.intake};
}

/* Target rate of change per week, as a share of bodyweight. */
const GOAL_RATE={cut:-0.005,bulk:0.0025,maintain:0};
function goalRate(){ return GOAL_RATE[ST.profile.goal]!==undefined?GOAL_RATE[ST.profile.goal]:0 }

/* What to eat, given measured expenditure and the goal. */
function proposeTargets(){
  const e=expenditure(14); if(!e)return null;
  const s=trendSeries(30), w=trendAt(s,today());
  if(!w)return null;
  const perWeek=w*goalRate();                       // kg/week
  const kcal=Math.round((e.tdee+perWeek*KCAL_PER_KG/7)/10)*10;
  const p=Math.round(w*2.0);                        // 2 g/kg, the upper-middle of the evidence
  const f=Math.round(kcal*0.25/9);
  const c=Math.round((kcal-p*4-f*9)/4);
  return {kcal,p,c,f,tdee:e.tdee,perWeek:Math.round(perWeek*100)/100,w:Math.round(w*10)/10};
}

/* Logging habits — the grid of days actually recorded. */
function habit(days,fn){
  const out=[];for(let i=days-1;i>=0;i--){const d=addDays(today(),-i);out.push({date:d,hit:fn(d)})}
  return out;
}
const loggedFood=d=>dayTotals(d).kcal>0;
const loggedWeight=d=>ST.profile.bw.some(b=>b.date===d);

/* ============================================================
   Nutrition tied to training
   Expenditure already contains your training, because it is measured
   from intake and weight. What the plan adds is WHEN those calories
   land: carbohydrate follows the days you actually lift.
   ============================================================ */
function trainedOn(d){
  return ST.sessions.some(s=>s.date===d) || !!(ST.draft&&ST.draft.date===d);
}
function trainDaysPerWeek(){
  const h=weekHistory(4).filter(w=>w.n>0);
  if(!h.length)return 4;
  return clamp(Math.round(avg(h.map(w=>w.n))),1,6);
}
/* Targets for one day. The weekly total is unchanged — carbohydrate is
   moved off rest days onto training days, where it is of use. */
function dayTargets(d){
  const g=ST.food.goals;
  if(ST.settings.cycleCarbs===false)return Object.assign({},g,{kind:'flat'});
  const n=trainDaysPerWeek(), rest=7-n;
  if(n<=0||rest<=0)return Object.assign({},g,{kind:'flat'});

  const m=ST.mesos.find(x=>x.active);
  const deload=m&&isDeload(m,mesoWeek(m));
  const shift=Math.round(g.c*0.22);                  // carbs taken off each rest day
  const t=trainedOn(d);
  let c=t ? g.c+Math.round(shift*rest/n) : g.c-shift;
  if(deload)c=Math.round(c*0.92);                    // less work, less fuel
  const kcal=g.kcal+(c-g.c)*4;
  return {kcal,p:g.p,f:g.f,c,kind:deload?'deload':(t?'train':'rest')};
}
const DAYKIND={train:'день тренування',rest:'день відпочинку',deload:'делоад',flat:''};

/* ---------- coach rules that need both sides ---------- */
function nutritionCoach(){
  const out=[], e=expenditure(14), s=trendSeries(30), w=trendAt(s,today());
  const wk=weekStart(today()), v=weeklyVol(wk);
  const sets=sum(Object.values(v));
  const fd=foodDays(7).filter(x=>x.kcal>0);
  const g=ST.profile.goal;

  if(e&&g==='bulk'&&e.intake<=e.tdee+50)
    out.push({k:'bad',t:'Маса без профіциту',
      p:'Їси '+e.intake+' ккал при витратах '+e.tdee+'. Це підтримка, не набір. Тренування без надлишку енергії дають менше, ніж можуть.'});

  if(e&&g==='cut'&&sets>0){
    let over=0; Object.keys(MUS).forEach(k=>{if(volStatus(k,v[k]||0)==='over'||volStatus(k,v[k]||0)==='above')over++});
    if(over>=3&&e.intake<e.tdee-500)
      out.push({k:'bad',t:'Дефіцит плюс обʼєм вище MAV',
        p:over+' груп працюють вище MAV при дефіциті '+(e.tdee-e.intake)+' ккал. На сушці відновлення вже обмежене — або ріж обʼєм, або зменшуй дефіцит.'});
  }

  if(fd.length>=3&&w){
    const p=avg(fd.map(x=>x.p))/w;
    if(sets>60&&p<1.6)
      out.push({k:'warn',t:'Білок не тягне такий обʼєм',
        p:p.toFixed(1)+' г/кг при '+Math.round(sets)+' сетах на тиждень. Що більший обʼєм, то вище потреба — тримай 1.8–2.2 г/кг.'});
  }

  const m=ST.mesos.find(x=>x.active);
  if(m&&isDeload(m,mesoWeek(m))&&e&&e.intake>e.tdee+300&&g==='cut')
    out.push({k:'warn',t:'Делоад і профіцит одночасно',
      p:'На делоаді витрати падають. Якщо їси як на важкому тижні, тиждень відновлення коштуватиме жиру.'});

  const td=dayTargets(today());
  if(td.kind==='train'||td.kind==='rest')
    out.push({k:'cool',t:'Сьогодні '+DAYKIND[td.kind],
      p:'Ціль '+td.kcal+' ккал, вуглеводів '+td.c+' г. Тижнева сума та сама — вуглеводи просто стоять там, де ти працюєш.'});

  return out;
}

/* Whether a week has passed since the last check-in. */
function checkInDue(){
  const last=ST.food.lastCheckIn;
  return !last || last<addDays(today(),-7);
}
