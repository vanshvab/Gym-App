/* OVERHUMAN — water, drawn
   One short card (Ivan, 13 Dec, variant A: «simpler, lower, more convenient» — the bottle and a big zero took
   ~570 px for one number): the figure against the goal with a slim bar, one row of taps where the first one is
   the whole job, and the week as one line of thin bars whose figures come on a tap.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

const waterUnitName=()=>t(waterUnit()==='floz'?'food.waterUnitOz':'food.waterUnitMl');

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. It follows the screen's
   open day (screen-food.js): water drunk yesterday is entered on yesterday, and
   nothing is drunk on a day ahead. */
function waterCard(){
  if(!waterOn())return'';
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), serve=waterState().serve, u=waterUnitName();
  const left=Math.max(0,goal-ml), over=goal>0?Math.max(0,ml-goal):0, v=n=>fmtNum(waterFrom(n));
  const status=left>0?t('food.waterLeft',{v:v(left),u:u}):over>0?t('food.waterOver',{v:v(over),u:u}):t('water.goalReached');
  const day=d===today()?'':new Date(d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short',day:'numeric',month:'short'});
  const pct=goal>0?Math.min(1,ml/goal):0;
  /* Four lines, one gap: the figure · the bar and what is left · the taps · the week. */
  let h='<div class="card wcard" id="wcard">'+
    '<div class="whead"><b class="wttl">'+esc(t('water.water'))+'</b>'+
      '<span class="wfig num"><b>'+v(ml)+'</b> / '+v(goal)+' '+esc(u)+'</span>'+
      '<button class="k-icon" aria-label="'+esc(t('water.setUp'))+'" onclick="waterSheet()">'+icon('settings',18)+'</button></div>'+
    /* the bar and, on the same line, what is left (and which day, when it is not today) */
    '<div class="wprog"><div class="wbar'+(left>0?'':' ok')+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct*100)+'" aria-label="'+esc(t('water.water'))+'"><i style="width:'+(pct*100).toFixed(1)+'%"></i></div>'+
      '<span class="wpill'+(left>0?'':' ok')+'">'+esc(day?day+' · '+status:status)+'</span></div>'+
    (waterGoalSource()==='default'?'<div class="wsub">'+esc(t('water.aRoughFigureUntil'))+'</div>':'');
  h+='<div class="wbtns">'+
    '<button class="btn primary" onclick="addWater('+serve+','+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(serve)+' '+esc(u)+'</button>'+
    '<button class="btn" onclick="addWater(500,'+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(500)+' '+esc(u)+'</button>'+
    '<button class="btn" onclick="waterCustom('+dq+')"'+(ahead?' disabled':'')+'>'+esc(t('water.custom'))+'</button>'+
    '<button class="btn wic" aria-label="'+esc(t('water.takeTheLastOne'))+'" onclick="addWater(-'+serve+','+dq+');render()" '+(ml>0&&!ahead?'':'disabled')+'>'+icon('undo',18)+'</button>'+
    '</div>';
  h+=waterWeekHtml(d,goal);
  return h+'</div>';
}

/* The week: seven thin bars in one line, the share of the goal drunk, a day at the goal full and in the ok tone.
   Today's bar is outlined. A bar is a button: a tap shows that day's figure in the line under the bars (kept as a
   view choice, water.day, so it survives iOS stopping the app), and that line opens the day on the food screen —
   which is what a bar did before. With no bar tapped the line is the average of the finished days and on how
   many of them the goal was reached (waterSummary). A day with no entry has an empty track: no data, not zero. */
const waterTapDay=()=>viewOf('water.day','');
function waterTap(d){viewSet('water.day',waterTapDay()===d?'':d);render()}
function waterWeekHtml(open,goal){
  const days=waterWeek(), u=waterUnitName(), tap=waterTapDay(), picked=days.find(x=>x.date===tap);
  let h='<div class="wwk"><div class="wweek">';
  days.forEach(function(x){
    const wd=new Date(x.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');
    const hit=goal>0&&x.ml>=goal;
    const lab=x.has?t('food.waterBarDay',{day:wd,v:fmtNum(waterFrom(x.ml)),u:u}):t('food.waterBarNone',{day:wd});
    h+='<button class="wd'+(x.today?' today':'')+(hit?' hit':'')+(x.date===tap?' on':'')+'" onclick="waterTap(\''+x.date+'\')" aria-label="'+esc(lab)+'" aria-pressed="'+(x.date===tap)+'"'+
       (x.date===open?' aria-current="date"':'')+'>'+
      '<span class="wdt">'+(x.has?'<span class="wdf'+(hit?' hit':'')+'" style="height:'+(goal>0?Math.min(1,x.ml/goal)*100:0).toFixed(0)+'%"></span>':'')+'</span>'+
      '<span class="wdn">'+esc(wd.slice(0,2))+'</span></button>';
  });
  h+='</div>';
  if(picked){
    const name=new Date(picked.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'long',day:'numeric',month:'short'});
    h+='<button class="wsum wopen" onclick="pickDay(\''+picked.date+'\')"><span>'+esc(name)+'</span>'+
      '<b class="num wdv">'+(picked.has?esc(fmtNum(waterFrom(picked.ml)))+' '+esc(u):'—')+'</b>'+icon('fwd',14)+'</button>';
  }else{
    const s=waterSummary();
    if(s)h+='<div class="wsum">'+esc(t('water.weekLine',{avg:fmtNum(waterFrom(s.avg)),u:u,hit:s.hit,n:s.n}))+'</div>';
  }
  return h+'</div>';
}
/* Custom: a choice of amounts, no typing (a popup takes no keyboard — CLAUDE.md, Search and sheets). */
const WATER_CUSTOM=[100,150,200,330,400,750,1000];
function waterCustom(d){
  const u=waterUnitName();
  sheet('<h3>'+esc(t('water.customTitle'))+'</h3><div class="k-chips">'+
    WATER_CUSTOM.map(function(ml){return'<button type="button" class="k-chip" onclick="addWater('+ml+',\''+d+'\');closeSheet();render()">+ '+esc(fmtNum(waterFrom(ml)))+' '+esc(u)+'</button>'}).join('')+'</div>');
}

/* Goal, serving and what the suggestion is based on. */
function waterSheet(){
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  sheet('<h3>'+t('water.water')+'</h3>'+
    pillRow(esc(t('food.waterUnits')),[['ml',esc(t('food.waterUnitMl'))],['floz',esc(t('food.waterUnitOz'))]],waterUnit(),'setWaterUnitS')+
    '<div class="row"><label class="field grow"><span>'+esc(t('food.waterGoalLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_goal" inputmode="numeric" min="0" step="1" oninput="uiDirty(this)" value="'+esc(w.goal?waterFrom(w.goal):'')+'" placeholder="'+(sug?waterFrom(sug):'')+'"></label>'+
    '<label class="field grow"><span>'+esc(t('food.waterServeLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_serve" inputmode="numeric" min="1" step="1" oninput="uiDirty(this)" value="'+esc(waterFrom(w.serve))+'"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
      (sug?t('water.hintFromWeight',{ml:fmtNum(fnum(sug))})
          :t('water.theReferenceIsWorked'))+'</p>'+
    (goal>0?'<p class="tiny dim" style="margin:8px 0 0">'+t(w.goal>0?'water.inForceYours':'water.inForceHint',{ml:fmtNum(fnum(goal))})+'</p>':'')+
    '<button class="btn block primary k-idle" data-save style="margin-top:14px" onclick="waterSave()">'+t('water.save')+'</button>'+
    '<button class="btn block ghost" style="margin-top:8px" onclick="waterOffAsk()">'+t('water.switchTheTrackerOff')+'</button>');
}
function setWaterUnitS(u){setWaterUnit(u);waterSheet();render()}
function waterSave(){
  setWaterGoal(waterToMl($('#w_goal').value));
  setWaterServe(waterToMl($('#w_serve').value));
  closeSheet();render();
}
function waterOffAsk(){
  confirmSheet(t('water.switchTheWaterTracker'),t('water.theRecordsStayThe'),
    t('water.switchOff'),function(){setWaterOn(false);closeSheet();render()});
}
