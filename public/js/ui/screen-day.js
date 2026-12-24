/* OVERHUMAN — Settings → My day: the one place the routine is set.

   Built from the kit (rule 12). Weekdays first; the weekend gets its own hours
   only once "Different hours at the weekend" is on. Each change is saved at
   once through dayEdit()/save() and then told to everything that hangs off
   the routine: supplement times are moved (suppReanchor), and the server gets
   the new supplement, training, water, meal and measurement schedules.

   Layer rule: UI only; the routine itself is domain/day.js. */

/* Which part is on screen: 'wk' | 'we'. Kept, not held in a variable —
   iOS stops the app in the background and the weekend tab was gone when it
   came back (core/view.js). */
const DAYPART=()=>viewOf('day.part','wk')==='we'?'we':'wk';
const DAY_WD=[0,1,2,3,4,5,6];
const dayWdShort=i=>new Date(2024,0,1+i).toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');

function viewDay(){
  const s=dayState(), we=DAYPART()==='we'&&s.we, part=we?s.we:s.wk, pk=we?'we':'wk';
  const time=(id,label,v,fn)=>'<div class="k-row">'+dtField(id,{kind:'time',value:dayHHMM(v),label:label,onpick:fn})+'</div>';
  const seg=s.we?'<div class="seg" role="group" aria-label="'+esc(t('day.weekend'))+'">'+
    [['wk',t('day.weekdays')],['we',t('day.weekend')]].map(o=>'<button type="button" aria-pressed="'+(pk===o[0])+'" onclick="dayPartS(\''+o[0]+'\')">'+esc(o[1])+'</button>').join('')+'</div>':'';
  /* The iPhone's Settings look (Ivan, 21 Dec: «Да, підходить тоді.»): the explanation under the switch it
     belongs to, the training days a row that opens their list (dayDays). */
  const hours=stGroup('',[switchRow(t('day.weekendDiff'),!!s.we,'dayWeekendS')],t('day.lead'));
  const day=stGroup('',[
    time('day_wake',t('day.wake'),part.wake,v=>dayTimeS('wake',v)),
    time('day_sleep',t('day.sleep'),part.sleep,v=>dayTimeS('sleep',v)),
  ]);
  /* A meal is called here what the diary calls it (domain/food.js mealSlots); its pencil opens the diary's own
     Rename, so a name given in one place is the name in both (Ivan, 23 Dec). */
  const named=mealsNamed(part.meals);
  const meals=stGroup(t('day.meals'),part.meals.map((m,i)=>'<div class="k-row dayml">'+
      dtField('day_m'+i,{kind:'time',value:dayHHMM(m),label:mealName(named[i]),onpick:v=>dayMealS(i,v)})+
      '<button type="button" class="k-icon" aria-label="'+esc(t('day.renameMeal',{meal:mealName(named[i])}))+'" onclick="dayMealName('+i+')">'+icon('edit',18)+'</button>'+
      (part.meals.length>1?'<button type="button" class="k-icon" aria-label="'+esc(t('day.removeMeal',{n:i+1}))+'" onclick="dayMealDrop('+i+')">'+icon('trash',18)+'</button>':'')+
    '</div>').concat(part.meals.length<DAY_MEALS_MAX?[uiRow({label:t('day.addMeal'),raw:true,pic:icon('plus',18),onclick:'dayMealAdd()'})]:[]));
  const train=stGroup(t('day.training'),[
    stRow({label:t('day.trainDays'),value:s.train.days.length?s.train.days.map(dayWdShort).join(' '):t('day.noTrainDays'),onclick:"go('dayDays')",attr:'id="day_wd"'}),
    time('day_tr',t('day.trainAt'),s.train.at,v=>dayTrainAtS(v)),
  ]);
  return uiScreen({title:t('day.title'),body:'<div class="daypg">'+stPage([hours,seg,day,meals,train].filter(Boolean))+'</div>'});
}
/* My day › Days: the training days, ticked, the iPhone's "Repeat" list. */
function viewDayDays(){
  const s=dayState();
  return uiScreen({title:t('day.trainDays'),body:stPage([stGroup('',DAY_WD.map(i=>stCheck(dayWdShort(i),s.train.days.indexOf(i)>=0,'dayWdS('+i+')'))),planDaysOfferHtml()].filter(Boolean))});
}
/* The wake-up to bedtime span, for the Settings row that opens My day. */
function dayHours(){const w=dayState().wk;return dayHHMM(w.wake)+'–'+dayHHMM(w.sleep)}

/* A summary of the routine for the rows that lead here. */
function daySummary(){
  const s=dayState(), w=s.wk;
  return t('day.summary',{wake:dayHHMM(w.wake),sleep:dayHHMM(w.sleep),meals:t('day.mealsN',{n:w.meals.length})});
}
function dayTrainSummary(){
  const s=dayState();
  if(!s.train.days.length)return t('day.noTrainDays');
  return t('day.trainSummary',{days:s.train.days.map(dayWdShort).join(' '),at:dayHHMM(s.train.at)});
}
/* The row other screens (supplements, meals) show instead of their own hours. */
function dayLinkRow(bad){
  return'<button type="button" class="card idsum daylink'+(bad?' bad':'')+'" onclick="dayOpen()">'+icon(bad?'warn':'clock',18)+
    '<span class="grow" style="min-width:0"><b>'+esc(t('day.title'))+'</b><small>'+esc(daySummary())+' · '+esc(dayTrainSummary())+'</small></span>'+icon('fwd',16)+'</button>';
}
function dayOpen(){if(typeof closeSheet==='function')closeSheet();go('day')}

/* ---------- changes ---------- */
function dayChanged(){
  save();
  /* Everything that takes a time from the routine hears about it now. */
  try{if(typeof suppReanchor==='function'&&suppMine().length){suppReanchor();save();if(typeof suppSync==='function')suppSync()}}catch(e){}
  try{if(typeof planSync==='function')planSync()}catch(e){}
  try{if(typeof remindSync==='function')remindSync()}catch(e){}
  render();
}
const dayHm=v=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(v||''));return m?(+m[1])*60+(+m[2]):null};
function dayCur(r){return DAYPART()==='we'&&r.we?r.we:r.wk}
function dayPartS(k){viewSet('day.part',k==='we'?'we':'wk');render()}
function dayWeekendS(v){
  const r=dayEdit();
  r.we=v==='1'?dayClone(r.wk):null;
  viewSet('day.part',v==='1'?'we':'wk');
  dayChanged();
}
function dayTimeS(k,v){const m=dayHm(v);if(m==null)return;dayCur(dayEdit())[k]=m;dayChanged()}
const dayNames=p=>mealsNamed(p.meals).map(m=>Object.assign(m,{to:m.t}));
/* Rename takes typing, so it is the diary's screen for it (ui/screen-food.js). */
function dayMealName(i){const m=mealsNamed(dayCur(dayState()).meals)[i];if(m)mealEdit(m.id,m)}
function dayMealS(i,v){
  const m=dayHm(v);if(m==null)return;
  const r=dayEdit(), p=dayCur(r), was=dayNames(p);
  p.meals[i]=m;was[i].to=m;
  const s=dayPart(p);p.meals=s.meals;          // kept in the order of the day
  mealNamesKeep(was,p.meals);
  dayChanged();
}
function dayMealAdd(){
  const r=dayEdit(), p=dayCur(r);
  if(p.meals.length>=DAY_MEALS_MAX)return;
  const was=dayNames(p);
  /* The new one goes into the longest gap of the waking day. */
  const pts=[p.wake].concat(p.meals,[p.sleep]), rel=m=>((m-p.wake)%1440+1440)%1440;
  let best=0,at=dayMin(p.wake+60);
  for(let i=0;i+1<pts.length;i++){const g=rel(pts[i+1])-rel(pts[i]);if(g>best){best=g;at=dayMin(pts[i]+Math.round(g/2/15)*15)}}
  p.meals.push(at);p.meals=dayPart(p).meals;
  mealNamesKeep(was,p.meals);
  dayChanged();
}
function dayMealDrop(i){
  const r=dayEdit(), p=dayCur(r);
  if(p.meals.length<=1)return;
  const was=dayNames(p);was[i].to=null;
  p.meals.splice(i,1);
  mealNamesKeep(was,p.meals);
  dayChanged();
}
function dayWdS(i){
  const r=dayEdit(), k=r.train.days.indexOf(i);
  if(k>=0)r.train.days.splice(k,1);else{r.train.days.push(i);r.train.days.sort((a,b)=>a-b)}
  dayChanged();
}
function dayTrainAtS(v){const m=dayHm(v);if(m==null)return;dayEdit().train.at=m;dayChanged()}
