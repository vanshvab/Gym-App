/* OVERHUMAN — water, drawn
   A bottle that fills and a row of glasses, because the point of this
   tracker is to be looked at: a number alone does not tell you at a glance
   whether today is going well, and a column of millilitres is a spreadsheet.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* The bottle: a clear wide-mouth trail bottle drawn from scratch — a neck
   nearly as wide as the body, short shoulders, a wide cap on a loop, a straight
   cylinder. Own shapes, no maker's name or mark on it.
   The water inside rises in proportion to what was drunk against the goal (the
   full line = the goal, at the foot of the shoulders); past the goal it climbs a
   little way into the shoulders and the readout says by how much.
   One scale, printed on the glass like the marks on a real bottle, in the unit
   chosen in the water sheet (ml, or fl oz) and no other.
   When water has just been added the level rises from where it was and the
   surface splashes once; with reduced motion nothing moves (index.html).
   Units are pixels (viewBox = the size it is shown at), so the labels are a
   real 11px. */
const WB_Y1=166, WB_H=114, WB_OVER=.12;   /* floor, height of 100 %, headroom past it */
const WB_BODY='M20 31 L20 33 C20 38 14 40 14 48 L14 150 Q14 166 30 166 L82 166 Q98 166 98 150 L98 48 C98 40 92 38 92 33 L92 31 Z';
const wbY=f=>WB_Y1-WB_H*f;
function waterLevel(ml,goal){return goal>0?Math.max(0,Math.min(1+WB_OVER,ml/goal)):0}
function waterBottle(ml,goal,prev){
  const lv=waterLevel(ml,goal), done=goal>0&&ml>=goal;
  const id='wb'+(waterBottle.n=(waterBottle.n||0)+1);
  const top=wbY(lv), rise=prev!=null&&ml>prev?Math.max(0,wbY(waterLevel(prev,goal))-top):0;
  /* one period of the surface is 40 units; the path is drawn over twice the
     width so sliding it by one period loops seamlessly */
  let wave='M-40 '+top.toFixed(1);
  for(let x=-40;x<140;x+=40)wave+=' q10 -3.2 20 0 q10 3.2 20 0';
  wave+=' L140 180 L-40 180 Z';
  let sc='';
  waterMarks(goal,waterUnit()).forEach(function(m){const y=wbY(m.f).toFixed(1);
    sc+='<line class="wbtk" x1="90" x2="98" y1="'+y+'" y2="'+y+'"/><text class="wbt" x="85" y="'+(+y+4)+'">'+
      fmtNum(m.v,{useGrouping:false})+'</text>'});
  if(sc)sc+='<text class="wbt u" x="85" y="160">'+esc(waterUnitName())+'</text>';
  return'<svg class="wbot" viewBox="0 0 112 176" role="img" aria-label="'+esc(tr('Вода'))+' '+fmtNum(fnum(ml))+' / '+fmtNum(fnum(goal))+'">'+
    '<defs><clipPath id="'+id+'c"><path d="'+WB_BODY+'"/></clipPath>'+
      '<linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset="1" stop-color="#1f6fe5"/></linearGradient>'+
      '<linearGradient id="'+id+'s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".14" stop-color="#fff" stop-opacity=".30"/><stop offset=".26" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'+
    /* the loop the cap hangs on, behind the neck */
    '<path class="wbloop" d="M24 12 C6 12 6 32 23 32"/>'+
    /* wide cap, with grip ridges, and the neck thread under it */
    '<rect x="16" y="3" width="80" height="17" rx="6" class="wbcap"/>'+
    '<path d="M30 7v9M38 7v9M46 7v9M54 7v9M62 7v9M70 7v9M78 7v9" class="wbrid"/>'+
    '<rect x="20" y="19" width="72" height="12" rx="2" class="wbneck"/>'+
    '<path d="M20 25h72" class="wbrid2"/>'+
    /* empty glass */
    '<path d="'+WB_BODY+'" class="wbglass"/>'+
    /* water: clipped to the glass, rises from where it was */
    (lv>0?'<g clip-path="url(#'+id+'c)"><g'+(rise>0?' class="wbrise" style="--dy:'+rise.toFixed(1)+'px"':'')+'>'+
      '<g'+(rise>0?' class="wbsplash"':'')+'><path class="wbwave" d="'+wave+'" fill="url(#'+id+'g)"/>'+
      '<path class="wbwave b" d="'+wave+'" fill="url(#'+id+'g)" opacity=".45"/></g></g></g>':'')+
    /* shine over everything, the wall's inner edge, then the outline */
    '<path d="'+WB_BODY+'" fill="url(#'+id+'s)"/>'+
    '<path d="M19 56 V150" class="wbwall"/>'+
    '<path d="'+WB_BODY+'" class="wbline"/>'+
    '<g>'+sc+'</g>'+
    (done?'<g transform="translate(36 140)"><circle r="11" class="wbok"/><path d="M-5 0l3.5 3.5L5.5-4" class="wbokm"/></g>':'')+
    '</svg>';
}
/* What was drawn last per day, so a rise can start from it. A screen-only
   memory of the picture, not state: nothing here is stored or synced. */
const waterDrawn={};
const waterUnitName=()=>t(waterUnit()==='floz'?'food.waterUnitOz':'food.waterUnitMl');

/* The card on the food tab. Absent entirely until the tracker is switched
   on: see domain/water.js for why it is off by default. */
function waterCard(){
  if(!waterOn())return'';
  /* The screen's open day (screen-food.js), not today: water drunk
     yesterday is entered on yesterday. Nothing is drunk on a day ahead. */
  const d=typeof foodDay==='function'?foodDay():today(), ahead=d>today(), dq="'"+d+"'";
  const goal=waterGoal(), ml=waterOf(d), serve=waterState().serve, u=waterUnitName();
  const left=Math.max(0,goal-ml), over=goal>0?Math.max(0,ml-goal):0, prev=waterDrawn[d];
  waterDrawn[d]=ml;
  const v=n=>fmtNum(waterFrom(n));
  /* drunk is the figure of the card; goal and what is left sit under it */
  let h='<div class="sectitle">Вода</div><div class="card"><div class="wrow">'+
    '<div class="wleft">'+waterBottle(ml,goal,prev)+'</div>'+
    '<div class="grow">'+
      '<div class="readout"><b class="num">'+v(ml)+'</b><span>/ '+v(goal)+' '+esc(u)+'</span></div>'+
      '<div class="tiny dim wsub">'+
        esc(left>0?t('food.waterLeft',{v:v(left),u:u}):over>0?t('food.waterOver',{v:v(over),u:u}):tr('ціль набрано'))+
        (waterGoalSource()==='default'?' · '+esc(tr('орієнтир, поки не зважишся')):'')+'</div>'+
    '</div></div>';
  h+='<div class="wbtns">'+
    '<button class="btn primary" onclick="addWater('+serve+','+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(serve)+' '+esc(u)+'</button>'+
    '<button class="btn" onclick="addWater(500,'+dq+');render()"'+(ahead?' disabled':'')+'>+ '+v(500)+' '+esc(u)+'</button>'+
    '<button class="btn wic" aria-label="'+esc(tr('Прибрати останнє'))+'" onclick="addWater(-'+serve+','+dq+');render()" '+(ml>0&&!ahead?'':'disabled')+'>'+icon('undo',18)+'</button>'+
    '<button class="btn wic" aria-label="'+esc(tr('Налаштувати'))+'" onclick="waterSheet()">'+icon('settings',18)+'</button>'+
    '</div>';
  h+=waterWeekHtml(d,goal);
  return h+'</div>';
}

/* The week under the card: one column per day, its height the share of the
   goal drunk (a column that reached it is full and carries a check — no line
   across the columns), the litres above each, the weekday below. A column is a button that opens its
   day on the whole food screen (pickDay, the same as the strip at the top),
   so a day's water, supplements and food can be put right there.
   - A day with no entry shows "—" and an empty column: no data, not zero.
   - Today is marked, and its column is lighter until the day is over (My
     day's bedtime): an evening still to come is not a shortfall.
   - The open day carries aria-current, so the column you are on is visible.
   The line below counts only days that have an entry and are over. */
function waterWeekHtml(open,goal){
  const days=waterWeek();
  let h='<div class="wweek">';
  days.forEach(function(x){
    const wd=new Date(x.date+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,'');
    const hit=goal>0&&x.ml>=goal, live=x.today&&!x.closed;
    const lab=x.has?t('food.waterBarDay',{day:wd,v:waterFrom(x.ml),u:waterUnitName()}):t('food.waterBarNone',{day:wd});
    h+='<button class="wd'+(x.today?' today':'')+(hit?' hit':'')+'" onclick="pickDay(\''+x.date+'\')" aria-label="'+esc(lab)+'"'+
       (x.date===open?' aria-current="date"':'')+'>'+
      '<span class="wdv num">'+(x.has?fmtNum(waterFrom(x.ml),{useGrouping:false}):'—')+'</span>'+
      '<span class="wdt">'+(x.has?'<span class="wdf'+(hit?' hit':'')+(live?' live':'')+
        '" style="height:'+(goal>0?Math.min(1,x.ml/goal)*100:0).toFixed(0)+'%"></span>':'')+'</span>'+
      '<span class="wdn">'+esc(wd)+'</span></button>';
  });
  h+='</div>';
  const s=waterSummary();
  if(s)h+='<div class="tiny dim wsum">'+esc(t('food.waterAvg',{n:s.n,hit:s.hit,u:waterUnitName(),
    avg:fmtNum(waterFrom(s.avg)),goal:fmtNum(waterFrom(s.goal))}))+'</div>';
  return h;
}

/* Goal, serving and what the suggestion is based on. */
function waterSheet(){
  const w=waterState(), sug=waterSuggest(), goal=waterGoal();
  sheet('<h3>Вода</h3>'+
    pillRow(esc(t('food.waterUnits')),[['ml',esc(t('food.waterUnitMl'))],['floz',esc(t('food.waterUnitOz'))]],waterUnit(),'setWaterUnitS')+
    '<div class="row"><label class="field grow"><span>'+esc(t('food.waterGoalLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_goal" inputmode="numeric" min="0" step="1" oninput="uiDirty(this)" value="'+esc(w.goal?waterFrom(w.goal):'')+'" placeholder="'+(sug?waterFrom(sug):'')+'"></label>'+
    '<label class="field grow"><span>'+esc(t('food.waterServeLbl',{u:waterUnitName()}))+'</span>'+
      '<input type="number" id="w_serve" inputmode="numeric" min="1" step="1" oninput="uiDirty(this)" value="'+esc(waterFrom(w.serve))+'"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+
      (sug?'Орієнтир від ваги — '+fmtNum(fnum(sug))+' мл: 35 мл на кілограм. Це початкова точка, а не норма: у кожного вона своя, і поле вище важить більше за цю оцінку.'
          :'Орієнтир рахується від ваги, а ваги ще немає. Задай ціль вручну або зважся.')+'</p>'+
    (goal>0?'<p class="tiny dim" style="margin:8px 0 0">Зараз у силі: '+fmtNum(fnum(goal))+' мл'+(w.goal>0?' (твоя)':' (орієнтир)')+'</p>':'')+
    '<button class="btn block primary k-idle" data-save style="margin-top:14px" onclick="waterSave()">Зберегти</button>'+
    '<button class="btn block ghost" style="margin-top:8px" onclick="waterOffAsk()">Вимкнути трекер</button>');
}
function setWaterUnitS(u){setWaterUnit(u);waterSheet();render()}
function waterSave(){
  setWaterGoal(waterToMl($('#w_goal').value));
  setWaterServe(waterToMl($('#w_serve').value));
  closeSheet();render();
}
function waterOffAsk(){
  confirmSheet('Вимкнути трекер води?','Записи лишаться — картка просто зникне з екрана їжі. Увімкнути знову можна в профілі.',
    'Вимкнути',function(){setWaterOn(false);closeSheet();render()});
}
